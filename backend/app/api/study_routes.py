from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from app.services.rag_service import RAGService, StudyContextService
from app.agents.study_agent import StudyAgent
from app.services.memory import MemoryManager

router = APIRouter(prefix="/study", tags=["study"])

rag_service = RAGService()
study_context_service = StudyContextService()
study_agent = StudyAgent()
memory_manager = MemoryManager()


# ======================
# Request/Response Models
# ======================

class DocumentUploadResponse(BaseModel):
    document_id: str
    filename: str
    chunk_count: int
    status: str


class StudyQueryRequest(BaseModel):
    session_id: str
    message: str
    user_id: str = "default_user"
    topic: Optional[str] = None


class StudyResponse(BaseModel):
    response: str
    agent: str
    model: str
    has_context: bool = False


class QuizRequest(BaseModel):
    topic: str
    user_id: str = "default_user"
    num_questions: int = 5


class SummaryRequest(BaseModel):
    topic: str
    user_id: str = "default_user"


# ======================
# Document Upload Endpoints
# ======================

@router.post("/upload", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    user_id: str = Form(default="default_user"),
    session_id: Optional[str] = Form(default=None)
) -> Dict[str, Any]:
    """
    Upload a syllabus or study document.
    Supports: PDF, TXT, MD, DOCX
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No filename provided")

    # Get file extension
    filename = file.filename
    file_ext = filename.split(".")[-1].lower() if "." in filename else "txt"

    # Read file content
    content = await file.read()

    # Parse content based on file type
    if file_ext == "txt" or file_ext == "md":
        text_content = content.decode("utf-8")
    elif file_ext == "pdf":
        # For PDF, we need PyPDF2 or similar
        try:
            import io
            from PyPDF2 import PdfReader
            pdf_reader = PdfReader(io.BytesIO(content))
            text_content = ""
            for page in pdf_reader.pages:
                text_content += page.extract_text() + "\n"
        except ImportError:
            raise HTTPException(
                status_code=500,
                detail="PDF support not installed. Run: pip install PyPDF2"
            )
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Failed to parse PDF: {str(e)}")
    else:
        # Try to decode as text
        try:
            text_content = content.decode("utf-8")
        except UnicodeDecodeError:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file_ext}"
            )

    if not text_content.strip():
        raise HTTPException(status_code=400, detail="Document is empty")

    # Ingest the document
    result = await rag_service.ingest_document(
        user_id=user_id,
        filename=filename,
        content=text_content,
        file_type=file_ext,
        session_id=session_id
    )

    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])

    return result


@router.get("/documents/{user_id}")
async def get_user_documents(user_id: str) -> List[Dict[str, Any]]:
    """Get all documents uploaded by a user"""
    return await rag_service.get_user_documents(user_id)


@router.delete("/documents/{document_id}")
async def delete_document(
    document_id: str,
    user_id: str = "default_user"
) -> Dict[str, bool]:
    """Delete a document and its embeddings"""
    success = await rag_service.delete_document(document_id, user_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"success": True}


# ======================
# Study Chat Endpoints
# ======================

@router.post("/chat", response_model=StudyResponse)
async def study_chat(request: StudyQueryRequest) -> Dict[str, Any]:
    """
    Chat with the study agent using RAG context from uploaded documents.
    """
    # Save user message to memory
    memory_manager.add_message(
        session_id=request.session_id,
        role="user",
        content=request.message,
        user_id=request.user_id,
        agent_type="STUDY"
    )

    messages = [{"role": "user", "content": request.message}]

    result = await study_agent.process(
        messages=messages,
        user_id=request.user_id,
        include_rag=True
    )

    # Save assistant response to memory
    memory_manager.add_message(
        session_id=request.session_id,
        role="assistant",
        content=result.get("response", ""),
        user_id=request.user_id,
        agent_type="STUDY",
        model_used=result.get("model")
    )

    return result


@router.post("/quiz")
async def generate_quiz(request: QuizRequest) -> Dict[str, Any]:
    """Generate a quiz on a topic based on uploaded materials"""
    result = await study_agent.generate_quiz(
        user_id=request.user_id,
        topic=request.topic,
        num_questions=request.num_questions
    )

    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])

    return result


@router.post("/summarize")
async def summarize_topic(request: SummaryRequest) -> Dict[str, Any]:
    """Generate a summary of a topic from uploaded materials"""
    result = await study_agent.summarize_topic(
        user_id=request.user_id,
        topic=request.topic
    )

    if "error" in result:
        raise HTTPException(status_code=404, detail=result["error"])

    return result


# ======================
# Study Context Endpoints
# ======================

@router.get("/contexts/{user_id}")
async def get_study_contexts(user_id: str) -> List[Dict[str, Any]]:
    """Get all study contexts for a user"""
    return await study_context_service.get_all_contexts(user_id)


@router.get("/contexts/{user_id}/{topic}")
async def get_study_context(user_id: str, topic: str) -> Dict[str, Any]:
    """Get or create a study context for a specific topic"""
    return await study_context_service.get_or_create_context(user_id, topic)


@router.put("/contexts/{user_id}/{topic}")
async def update_study_context(
    user_id: str,
    topic: str,
    summary: Optional[str] = None,
    key_concepts: Optional[List[str]] = None,
    weak_areas: Optional[List[str]] = None
) -> Dict[str, Any]:
    """Update a study context with learning progress"""
    return await study_context_service.update_context(
        user_id=user_id,
        topic=topic,
        summary=summary,
        key_concepts=key_concepts,
        weak_areas=weak_areas
    )


# ======================
# Search Endpoints
# ======================

@router.get("/search")
async def search_documents(
    query: str,
    user_id: str = "default_user",
    top_k: int = 5
) -> List[Dict[str, Any]]:
    """Search for relevant content in uploaded documents"""
    return await rag_service.search_relevant_chunks(
        user_id=user_id,
        query=query,
        top_k=top_k
    )

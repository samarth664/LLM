"""
rag_routes.py — File upload and document management (project-scoped RAG).

POST   /rag/upload/{project_id}      — upload a document to a project
GET    /rag/documents/{project_id}   — list project documents
DELETE /rag/documents/{document_id}  — delete a document
"""

import io
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from app.services.rag_service import RAGService

router = APIRouter()
rag_service = RAGService()


def _extract_text(content: bytes, filename: str) -> str:
    """Extract raw text from uploaded file bytes."""
    fname = filename.lower()

    if fname.endswith(".txt") or fname.endswith(".md"):
        return content.decode("utf-8", errors="ignore")

    if fname.endswith(".pdf"):
        try:
            import PyPDF2
            reader = PyPDF2.PdfReader(io.BytesIO(content))
            pages_text = []
            for page in reader.pages:
                text = page.extract_text()
                if text:
                    pages_text.append(text)
            extracted = "\n".join(pages_text)
            if extracted.strip():
                return extracted
        except Exception as e:
            print(f"[RAG] PyPDF2 extraction failed: {e}")
        # Fallback
        return content.decode("utf-8", errors="ignore")

    # Default: treat as plain text
    return content.decode("utf-8", errors="ignore")


@router.post("/rag/upload/{project_id}")
async def upload_document(
    project_id: str,
    file: UploadFile = File(...),
    user_id: str = Form(default="default_user"),
):
    content_bytes = await file.read()
    if not content_bytes:
        raise HTTPException(status_code=400, detail="Empty file")

    filename = file.filename or "document"
    file_type = filename.rsplit(".", 1)[-1].lower() if "." in filename else "txt"
    text = _extract_text(content_bytes, filename)

    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from file")

    result = await rag_service.ingest_document(
        user_id=user_id,
        project_id=project_id,
        filename=filename,
        content=text,
        file_type=file_type,
    )

    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])

    return result


@router.get("/rag/documents/{project_id}")
async def list_documents(project_id: str):
    return await rag_service.get_project_documents(project_id)


@router.delete("/rag/documents/{document_id}")
async def delete_document(document_id: str, project_id: str):
    ok = await rag_service.delete_document(document_id, project_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"success": True}

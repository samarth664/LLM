from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Any, Dict, List
from app.models.schemas import ChatRequest, ChatResponse, SessionResponse
from app.services.memory import MemoryManager
from app.agents.graph import AgentGraph
from app.api.deps import get_memory_manager

router = APIRouter()
agent_graph = AgentGraph()


@router.post("/chat", response_model=ChatResponse)
async def chat(
    request: ChatRequest,
    memory: MemoryManager = Depends(get_memory_manager)
) -> ChatResponse:
    """Send a message and get AI response"""
    try:
        # Fetch conversation history
        history = memory.get_history(request.session_id)

        # Add user message to memory
        memory.add_message(
            session_id=request.session_id,
            role="user",
            content=request.message
        )

        # Run agent graph
        result = await agent_graph.run(
            messages=history + [{"role": "user", "content": request.message}],
            session_id=request.session_id
        )

        # Save assistant response
        memory.add_message(
            session_id=request.session_id,
            role="assistant",
            content=result["response"],
            agent_type=result.get("agent_used"),
            model_used=result.get("model")
        )

        return ChatResponse(
            response=result["response"],
            agent_used=result.get("agent_used", "unknown"),
            session_id=request.session_id,
            model=result.get("model")
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/sessions/{user_id}", response_model=List[SessionResponse])
async def get_sessions(
    user_id: str,
    memory: MemoryManager = Depends(get_memory_manager)
) -> List[Dict[str, Any]]:
    """Get all sessions for a user"""
    return memory.get_user_sessions(user_id)


@router.post("/sessions", response_model=SessionResponse)
async def create_session(
    user_id: str = Query(...),
    title: str = Query(default="New Chat"),
    memory: MemoryManager = Depends(get_memory_manager)
) -> Dict[str, Any]:
    """Create a new chat session"""
    return memory.create_session(user_id, title)


@router.get("/history/{session_id}")
async def get_history(
    session_id: str,
    memory: MemoryManager = Depends(get_memory_manager)
) -> List[Dict[str, str]]:
    """Get conversation history for a session"""
    return memory.get_history(session_id)


@router.delete("/sessions/{session_id}")
async def delete_session(
    session_id: str,
    memory: MemoryManager = Depends(get_memory_manager)
) -> Dict[str, bool]:
    """Delete a chat session"""
    success = memory.delete_session(session_id)
    if not success:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"success": True}

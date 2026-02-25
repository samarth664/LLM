"""
routes.py — All API routes for the Universal Memory Agent.

Endpoints:
  Projects: GET/POST /projects, DELETE /projects/{id}
  Sessions: GET /projects/{project_id}/sessions, DELETE /sessions/{id}
  Chat:     POST /chat (project-scoped, triggers memory snapshot update)
  History:  GET /history/{session_id}
"""

import traceback
import asyncio
from fastapi import APIRouter, HTTPException
from app.models.schemas import (
    ChatRequest, ChatResponse,
    ProjectCreate, ProjectResponse,
    SessionCreate, SessionResponse,
)
from app.services.memory import MemoryManager
from app.agents.graph import AgentGraph

router = APIRouter()

# Module-level singletons (initialised once on startup)
memory_manager = MemoryManager()
agent_graph = AgentGraph()


# ── Projects ──────────────────────────────────────────────────────────────────

@router.get("/projects/{user_id}", response_model=list[ProjectResponse])
async def list_projects(user_id: str):
    return memory_manager.get_user_projects(user_id)


@router.post("/projects", response_model=ProjectResponse)
async def create_project(body: ProjectCreate):
    project = memory_manager.create_project(
        user_id=body.user_id,
        name=body.name,
        description=body.description,
    )
    if not project:
        raise HTTPException(status_code=500, detail="Failed to create project")
    return project


@router.delete("/projects/{project_id}")
async def delete_project(project_id: str):
    ok = memory_manager.delete_project(project_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"success": True}


# ── Sessions ──────────────────────────────────────────────────────────────────

@router.get("/projects/{project_id}/sessions", response_model=list[SessionResponse])
async def list_sessions(project_id: str):
    return memory_manager.get_project_sessions(project_id)


@router.delete("/sessions/{session_id}")
async def delete_session(session_id: str):
    ok = memory_manager.delete_session(session_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Session not found")
    return {"success": True}


# ── Chat ──────────────────────────────────────────────────────────────────────

@router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        # 1. Fetch conversation history for this session
        history = memory_manager.get_history(request.session_id)

        # 2. Build merged project memory prompt (from ALL other sessions in this project)
        project_context = memory_manager.get_project_context_prompt(
            project_id=request.project_id,
            exclude_session_id=request.session_id,
        )

        # 3. Append the new user message
        messages = history + [{"role": "user", "content": request.message}]

        # 4. Save the user message to DB
        memory_manager.add_message(
            session_id=request.session_id,
            role="user",
            content=request.message,
            project_id=request.project_id,
            user_id=request.user_id,
        )

        # 5. Run the agent graph
        result = await agent_graph.run(
            messages=messages,
            session_id=request.session_id,
            project_id=request.project_id,
            project_context=project_context,
        )

        # 6. Save the AI response to DB
        memory_manager.add_message(
            session_id=request.session_id,
            role="assistant",
            content=result["response"],
            project_id=request.project_id,
            agent_type=result["agent_used"],
            model_used=result["model"],
            user_id=request.user_id,
        )

        # 7. Trigger incremental memory snapshot update (fire-and-forget)
        asyncio.create_task(
            asyncio.to_thread(
                memory_manager.update_memory_snapshot,
                request.session_id,
                request.message,
                result["response"],
                result["agent_used"],
            )
        )

        return ChatResponse(
            response=result["response"],
            agent_used=result["agent_used"],
            model=result["model"],
            session_id=request.session_id,
        )

    except Exception as e:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ── History ───────────────────────────────────────────────────────────────────

@router.get("/history/{session_id}")
async def get_history(session_id: str):
    try:
        if not memory_manager._supabase:
            return []
        res = memory_manager._supabase.table("messages").select("*").eq(
            "session_id", session_id
        ).order("created_at").execute()
        return res.data or []
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── Sessions (legacy user-level, for sidebar fallback) ───────────────────────

@router.get("/sessions/{user_id}", response_model=list[SessionResponse])
async def list_all_sessions(user_id: str):
    return memory_manager.get_user_sessions(user_id)

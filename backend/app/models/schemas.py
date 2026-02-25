from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# ── Project ──────────────────────────────────────────────────────────────────

class ProjectCreate(BaseModel):
    user_id: str = "default_user"
    name: str
    description: str = ""


class ProjectResponse(BaseModel):
    id: str
    user_id: str
    name: str
    description: str
    created_at: str


# ── Session / Chat ────────────────────────────────────────────────────────────

class SessionCreate(BaseModel):
    user_id: str = "default_user"
    project_id: str
    title: str = "New Chat"


class SessionResponse(BaseModel):
    id: str
    user_id: str
    project_id: Optional[str] = None
    title: str
    created_at: str
    updated_at: str


# ── Chat ──────────────────────────────────────────────────────────────────────

class ChatRequest(BaseModel):
    session_id: str
    project_id: str
    message: str
    user_id: str = "default_user"


class ChatResponse(BaseModel):
    response: str
    agent_used: str
    model: str
    session_id: str


# ── Messages ──────────────────────────────────────────────────────────────────

class Message(BaseModel):
    role: str
    content: str
    agent_type: Optional[str] = None
    model_used: Optional[str] = None
    created_at: Optional[str] = None


# ── RAG / Documents ───────────────────────────────────────────────────────────

class DocumentResponse(BaseModel):
    id: str
    project_id: str
    filename: str
    file_type: str
    created_at: str


class UploadResponse(BaseModel):
    document_id: str
    filename: str
    chunk_count: int
    status: str

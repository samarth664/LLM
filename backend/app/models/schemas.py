from pydantic import BaseModel
from typing import Optional, Any
from datetime import datetime


class ChatRequest(BaseModel):
    session_id: str
    message: str
    user_id: str = "default_user"


class ChatResponse(BaseModel):
    response: str
    agent_used: str
    session_id: str
    model: Optional[str] = None


class SessionResponse(BaseModel):
    id: str
    user_id: str
    title: str
    created_at: Any  # Can be datetime or string
    updated_at: Any  # Can be datetime or string

    class Config:
        from_attributes = True


class Message(BaseModel):
    id: str
    session_id: str
    role: str
    content: str
    agent_type: Optional[str] = None
    model_used: Optional[str] = None
    created_at: Any  # Can be datetime or string

    class Config:
        from_attributes = True

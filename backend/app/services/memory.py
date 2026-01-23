from supabase import create_client, Client
from app.core.config import settings
from typing import List, Dict
import uuid


class MemoryManager:
    def __init__(self):
        self.supabase: Client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_KEY
        )
    
    def get_history(self, session_id: str) -> List[Dict]:
        """Fetch conversation history for a session"""
        result = self.supabase.table("messages").select("*").eq(
            "session_id", session_id
        ).order("created_at").execute()
        
        return [
            {"role": msg["role"], "content": msg["content"]} 
            for msg in result.data
        ]
    
    def add_message(
        self, 
        session_id: str, 
        role: str, 
        content: str,
        agent_type: str = None,
        model_used: str = None
    ):
        """Add a message to the conversation history"""
        self.supabase.table("messages").insert({
            "session_id": session_id,
            "role": role,
            "content": content,
            "agent_type": agent_type,
            "model_used": model_used
        }).execute()
    
    def get_user_sessions(self, user_id: str):
        """Get all sessions for a user"""
        result = self.supabase.table("sessions").select("*").eq(
            "user_id", user_id
        ).order("updated_at", desc=True).execute()
        
        return result.data
    
    def create_session(self, user_id: str, title: str = "New Chat"):
        """Create a new chat session"""
        session_id = str(uuid.uuid4())
        
        result = self.supabase.table("sessions").insert({
            "id": session_id,
            "user_id": user_id,
            "title": title
        }).execute()
        
        return result.data[0]

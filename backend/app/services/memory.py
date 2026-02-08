from typing import Any, Dict, List, Optional
from app.core.config import settings


def generate_chat_title(message: str) -> str:
    """Generate a short title from the first message using AI"""
    try:
        from langchain_groq import ChatGroq
        from langchain_core.messages import HumanMessage
        from pydantic import SecretStr

        if not settings.GROQ_API_KEY:
            # Fallback to truncated message
            return message[:50] + "..." if len(message) > 50 else message

        api_key = SecretStr(settings.GROQ_API_KEY)
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.1-8b-instant",
            temperature=0
        )

        prompt = f"""Generate a very short title (3-6 words max) for a chat that starts with this message.
Only respond with the title, nothing else. No quotes, no punctuation at the end.

Message: {message[:500]}

Title:"""

        response = llm.invoke([HumanMessage(content=prompt)])
        title = str(response.content).strip().strip('"').strip("'")
        # Limit length
        return title[:60] if title else message[:50]
    except Exception:
        # Fallback to truncated message
        return message[:50] + "..." if len(message) > 50 else message


class MemoryManager:
    def __init__(self):
        self._supabase: Any = None
        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            from supabase import create_client
            self._supabase = create_client(
                settings.SUPABASE_URL,
                settings.SUPABASE_KEY
            )

    def _ensure_session_exists(self, session_id: str, user_id: str = "default_user", first_message: str = None) -> bool:
        """Create session if it doesn't exist. Returns True if session was just created."""
        if not self._supabase:
            return False

        # Check if session exists
        result = self._supabase.table("sessions").select("id").eq("id", session_id).execute()

        if not result.data:
            # Generate title from first message if available
            title = "New Chat"
            if first_message:
                title = generate_chat_title(first_message)

            # Create the session
            self._supabase.table("sessions").insert({
                "id": session_id,
                "user_id": user_id,
                "title": title
            }).execute()
            return True
        return False

    def get_history(self, session_id: str) -> List[Dict[str, str]]:
        """Fetch conversation history for a session"""
        if not self._supabase:
            return []

        result = self._supabase.table("messages").select("*").eq(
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
        agent_type: Optional[str] = None,
        model_used: Optional[str] = None,
        user_id: str = "default_user"
    ) -> None:
        """Add a message to the conversation history"""
        if not self._supabase:
            return

        # Ensure session exists before adding message
        # Pass the content if this is a user message for title generation
        first_message = content if role == "user" else None
        self._ensure_session_exists(session_id, user_id, first_message)

        self._supabase.table("messages").insert({
            "session_id": session_id,
            "role": role,
            "content": content,
            "agent_type": agent_type,
            "model_used": model_used
        }).execute()

    def get_user_sessions(self, user_id: str) -> List[Dict[str, Any]]:
        """Get all sessions for a user"""
        if not self._supabase:
            return []

        result = self._supabase.table("sessions").select("*").eq(
            "user_id", user_id
        ).order("updated_at", desc=True).execute()

        return result.data

    def create_session(self, user_id: str, title: str = "New Chat") -> Dict[str, Any]:
        """Create a new chat session"""
        import uuid

        if not self._supabase:
            # Return a mock session for testing without database
            session_id = str(uuid.uuid4())
            return {
                "id": session_id,
                "user_id": user_id,
                "title": title,
                "created_at": "",
                "updated_at": ""
            }

        session_id = str(uuid.uuid4())

        result = self._supabase.table("sessions").insert({
            "id": session_id,
            "user_id": user_id,
            "title": title
        }).execute()

        return result.data[0]

    def delete_session(self, session_id: str) -> bool:
        """Delete a chat session and all its messages"""
        if not self._supabase:
            return False

        # Check if session exists
        result = self._supabase.table("sessions").select("id").eq("id", session_id).execute()

        if not result.data:
            return False

        # Delete session (messages will cascade delete due to foreign key)
        self._supabase.table("sessions").delete().eq("id", session_id).execute()
        return True

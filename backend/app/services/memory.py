from typing import Any, Dict, List, Optional
from app.core.config import settings


def _call_groq_llm(prompt: str, temperature: float = 0, max_tokens: int = None) -> str:
    """Helper to call Groq LLM"""
    try:
        from langchain_groq import ChatGroq
        from langchain_core.messages import HumanMessage
        from pydantic import SecretStr

        if not settings.GROQ_API_KEY:
            return ""

        api_key = SecretStr(settings.GROQ_API_KEY)
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.1-8b-instant",
            temperature=temperature
        )

        response = llm.invoke([HumanMessage(content=prompt)])
        return str(response.content)
    except Exception:
        return ""


def generate_chat_title(message: str) -> str:
    """Generate a short title from the first message using AI"""
    if not settings.GROQ_API_KEY:
         return message[:50] + "..." if len(message) > 50 else message

    prompt = f"""Generate a very short title (3-6 words max) for a chat that starts with this message.
Only respond with the title, nothing else. No quotes, no punctuation at the end.

Message: {message[:500]}

Title:"""

    title = _call_groq_llm(prompt)
    title = title.strip().strip('"').strip("'")
    return title[:60] if title else message[:50]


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

        # Context Carry-over: Fetch previous session and inject summary
        try:
            # Get user's sessions, excluding the one we just created
            sessions = self.get_user_sessions(user_id)
            # sessions are ordered by updated_at desc. 
            # The current one might be in the list if DB is fast enough, or not.
            # Filter out current session_id just in case
            previous_sessions = [s for s in sessions if s["id"] != session_id]
            
            if previous_sessions:
                last_session_id = previous_sessions[0]["id"]
                summary = self.generate_session_summary(last_session_id)
                
                if summary:
                    system_message = f"PREVIOUS CHAT CONTEXT: {summary}\n\nUse this context to inform your responses if relevant, but prioritize the current conversation."
                    self.add_message(
                        session_id=session_id,
                        role="system",
                        content=system_message,
                        user_id=user_id
                    )
        except Exception as e:
            print(f"Failed to carry over context: {e}")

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

    def generate_session_summary(self, session_id: str) -> str:
        """Generate a summary of a chat session"""
        history = self.get_history(session_id)
        if not history:
            return ""

        # Format history for LLM
        conversation_text = ""
        for msg in history[-10:]: # Limit to last 10 messages to fit context
            conversation_text += f"{msg['role'].upper()}: {msg['content']}\n"

        prompt = f"""Summarize the following conversation in 2-3 sentences. Capture the main topics discussed and any key user preferences or decisions.

Conversation:
{conversation_text}

Summary:"""

        return _call_groq_llm(prompt)

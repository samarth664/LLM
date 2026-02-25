"""
workers.py — CoderAgent (Groq) and ResearcherAgent (Gemini).

Each agent receives project_id and automatically pulls relevant RAG context
from the project's uploaded documents before generating a response.
VerifierAgent (Groq) also included.

LLM badge info is returned in every response:
  - CoderAgent    → model: "llama-3.3-70b-versatile"  (Groq)
  - ResearcherAgent → model: "gemini-2.5-flash"        (Google)
  - VerifierAgent   → model: "llama-3.3-70b-versatile" (Groq)
"""

import asyncio
from typing import Any, Dict, List, Optional
from pydantic import SecretStr
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
from app.core.config import settings

# Module-level RAGService singleton (EmbeddingService model loads ONCE)
_rag_service: Any = None

def _get_rag_service():
    global _rag_service
    if _rag_service is None:
        from app.services.rag_service import RAGService
        _rag_service = RAGService()
    return _rag_service


# ── Shared RAG helper ─────────────────────────────────────────────────────────

async def _get_rag_context(project_id: str, query: str) -> str:
    """Fetch relevant document context for this project + query."""
    if not project_id:
        return ""
    try:
        rag = _get_rag_service()
        ctx = await rag.get_context_for_query(project_id=project_id, query=query)
        if ctx:
            print(f"[Workers] ✅ RAG context injected: {len(ctx)} chars")
        else:
            print(f"[Workers] ⚠ No RAG context for project {project_id}")
        return ctx
    except Exception as e:
        print(f"[Workers] RAG context fetch failed: {e}")
        return ""


def _build_langchain_messages(
    system_prompt: str, history: List[Dict], user_message: str
) -> list:
    lc_messages = [SystemMessage(content=system_prompt)]
    for m in history:
        role = m.get("role", "user")
        content = m.get("content", "")
        if role == "user":
            lc_messages.append(HumanMessage(content=content))
        elif role == "assistant":
            lc_messages.append(AIMessage(content=content))
    lc_messages.append(HumanMessage(content=user_message))
    return lc_messages


# ── CoderAgent ────────────────────────────────────────────────────────────────

class CoderAgent:
    name = "CODER"
    model_id = "llama-3.3-70b-versatile"
    model_label = "llama-3.3-70b-versatile"

    SYSTEM = """You are an expert software engineer and coding assistant.
You write clean, efficient, well-commented code. You explain your reasoning clearly.
When given uploaded document context, use it to inform your code.
Always specify the language in code blocks. For bugs, explain what was wrong and why."""

    async def process(
        self,
        messages: List[Dict],
        project_id: str = "",
        project_context: str = "",
    ) -> Dict[str, Any]:
        try:
            from langchain_groq import ChatGroq
            api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
            llm = ChatGroq(api_key=api_key, model=self.model_id, temperature=0.2)

            user_message = messages[-1]["content"] if messages else ""

            # Fetch RAG context from project documents
            rag_context = await _get_rag_context(project_id, user_message)

            # Build system prompt with optional RAG + project memory
            system = self.SYSTEM
            if project_context:
                system = project_context + "\n\n" + system
            if rag_context:
                system = system + "\n\n" + rag_context

            history = messages[:-1]
            lc_messages = _build_langchain_messages(system, history, user_message)

            response = llm.invoke(lc_messages)
            return {
                "response": response.content,
                "agent": self.name,
                "model": self.model_label,
            }
        except Exception as e:
            return {
                "response": f"CoderAgent error: {str(e)}",
                "agent": self.name,
                "model": self.model_label,
            }


# ── ResearcherAgent ───────────────────────────────────────────────────────────

class ResearcherAgent:
    name = "RESEARCHER"
    model_id = "gemini-2.5-flash"
    model_label = "gemini-2.5-flash"

    SYSTEM = """You are a deep research analyst and knowledge expert.
You explain complex topics clearly with examples, analogies, and structured breakdowns.
When given uploaded document context, use it as primary source material for your answers.
Cite information from documents when relevant. Be thorough but avoid unnecessary padding."""

    async def process(
        self,
        messages: List[Dict],
        project_id: str = "",
        project_context: str = "",
    ) -> Dict[str, Any]:
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI
            llm = ChatGoogleGenerativeAI(
                model=self.model_id,
                google_api_key=settings.GOOGLE_API_KEY,
                temperature=0.3,
            )

            user_message = messages[-1]["content"] if messages else ""

            # Fetch RAG context from project documents
            rag_context = await _get_rag_context(project_id, user_message)

            system = self.SYSTEM
            if project_context:
                system = project_context + "\n\n" + system
            if rag_context:
                system = system + "\n\n" + rag_context

            history = messages[:-1]
            lc_messages = _build_langchain_messages(system, history, user_message)

            response = llm.invoke(lc_messages)
            return {
                "response": response.content,
                "agent": self.name,
                "model": self.model_label,
            }
        except Exception as e:
            # Fallback to Groq if Gemini fails
            print(f"[ResearcherAgent] Gemini failed, falling back to Groq: {e}")
            try:
                from langchain_groq import ChatGroq
                api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
                llm = ChatGroq(api_key=api_key, model="llama-3.3-70b-versatile", temperature=0.3)
                user_message = messages[-1]["content"] if messages else ""
                system = self.SYSTEM
                if project_context:
                    system = project_context + "\n\n" + system
                if rag_context:  # ← was missing: preserve rag_context in fallback
                    system = system + "\n\n" + rag_context
                lc_messages = _build_langchain_messages(system, messages[:-1], user_message)
                response = llm.invoke(lc_messages)
                return {
                    "response": response.content,
                    "agent": self.name,
                    "model": "llama-3.3-70b-versatile (fallback)",
                }
            except Exception as e2:
                return {
                    "response": f"ResearcherAgent error: {str(e2)}",
                    "agent": self.name,
                    "model": self.model_label,
                }


# ── VerifierAgent ─────────────────────────────────────────────────────────────

class VerifierAgent:
    name = "VERIFIER"
    model_id = "llama-3.3-70b-versatile"
    model_label = "llama-3.3-70b-versatile"

    SYSTEM = """You are a senior code reviewer focused on correctness, security, and quality.
When reviewing code:
1. List bugs and logic errors
2. Flag security vulnerabilities
3. Suggest performance improvements
4. Note style/maintainability issues
Be specific — reference exact line numbers or variable names when possible."""

    async def process(
        self,
        messages: List[Dict],
        project_id: str = "",
        project_context: str = "",
    ) -> Dict[str, Any]:
        try:
            from langchain_groq import ChatGroq
            api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
            llm = ChatGroq(api_key=api_key, model=self.model_id, temperature=0.1)

            user_message = messages[-1]["content"] if messages else ""

            # Fetch RAG context (was missing in VerifierAgent)
            rag_context = await _get_rag_context(project_id, user_message)

            system = self.SYSTEM
            if project_context:
                system = project_context + "\n\n" + system
            if rag_context:
                system = system + "\n\n" + rag_context

            lc_messages = _build_langchain_messages(system, messages[:-1], user_message)
            response = llm.invoke(lc_messages)
            return {
                "response": response.content,
                "agent": self.name,
                "model": self.model_label,
            }
        except Exception as e:
            return {
                "response": f"VerifierAgent error: {str(e)}",
                "agent": self.name,
                "model": self.model_label,
            }

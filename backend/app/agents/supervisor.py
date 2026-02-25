"""
supervisor.py — Routes each user message to the best specialist agent.
Uses Groq llama-3.3-70b.  Routes: CODER | RESEARCHER | VERIFIER | FINISH
"""

from pydantic import SecretStr
from app.core.config import settings


ROUTING_SYSTEM_PROMPT = """You are a routing supervisor for a multi-agent AI system.
Your ONLY job is to read the user's latest message and output ONE word: the name of the
best agent to handle it.

Agents available:
- CODER      → writing code, debugging, explaining code, algorithms, data structures
- RESEARCHER → explaining concepts, answering factual questions, summarizing documents,
               deep reasoning, research questions, document Q&A
- VERIFIER   → reviewing/auditing existing code for bugs, security, correctness
- FINISH     → greeting, thanks, simple chitchat that needs no specialist

Rules:
- Output ONLY one of: CODER, RESEARCHER, VERIFIER, FINISH
- No explanation, no punctuation, just the word.
"""


class SupervisorAgent:
    def __init__(self):
        self.model = "llama-3.3-70b-versatile"

    def route(self, messages: list) -> str:
        """Return the agent name to handle this conversation."""
        try:
            from langchain_groq import ChatGroq
            from langchain_core.messages import SystemMessage, HumanMessage

            api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
            llm = ChatGroq(api_key=api_key, model=self.model, temperature=0)

            # Build a compact view: last 4 exchanges + latest user message
            recent = messages[-8:] if len(messages) > 8 else messages
            history_text = "\n".join(
                f"{m['role'].upper()}: {m['content'][:200]}" for m in recent
            )

            response = llm.invoke([
                SystemMessage(content=ROUTING_SYSTEM_PROMPT),
                HumanMessage(content=f"Conversation so far:\n{history_text}\n\nRoute to:"),
            ])

            decision = response.content.strip().upper()
            valid = {"CODER", "RESEARCHER", "VERIFIER", "FINISH"}
            return decision if decision in valid else "RESEARCHER"

        except Exception as e:
            print(f"[Supervisor] routing error: {e}")
            return "RESEARCHER"

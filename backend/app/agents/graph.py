"""
graph.py — AgentGraph: routes messages through Supervisor → Specialist.

Every chat now passes project_id so that:
  1. Project memory context is injected as a system prompt prefix
  2. Both CoderAgent and ResearcherAgent can RAG-search project documents
"""

from typing import Any, Dict, List, Optional
from app.agents.supervisor import SupervisorAgent
from app.agents.workers import CoderAgent, ResearcherAgent, VerifierAgent


class AgentGraph:
    def __init__(self):
        self.supervisor = SupervisorAgent()
        self.coder = CoderAgent()
        self.researcher = ResearcherAgent()
        self.verifier = VerifierAgent()

    async def run(
        self,
        messages: List[Dict],
        session_id: str,
        project_id: str = "",
        project_context: str = "",
    ) -> Dict[str, Any]:
        """
        Route the conversation to the right agent and return:
          { response, agent_used, model, session_id }
        """
        # Supervisor decides which agent handles this message
        decision = self.supervisor.route(messages)

        kwargs = dict(
            messages=messages,
            project_id=project_id,
            project_context=project_context,
        )

        if decision == "CODER":
            result = await self.coder.process(**kwargs)
        elif decision == "VERIFIER":
            result = await self.verifier.process(**kwargs)
        elif decision == "FINISH":
            # Simple chitchat — use Coder (Groq) for speed
            result = await self.coder.process(**kwargs)
        else:
            # RESEARCHER (default)
            result = await self.researcher.process(**kwargs)

        return {
            "response": result["response"],
            "agent_used": result["agent"],
            "model": result["model"],
            "session_id": session_id,
        }

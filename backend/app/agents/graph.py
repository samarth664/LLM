from app.agents.supervisor import SupervisorAgent
from app.agents.workers import CoderAgent, ResearcherAgent, VerifierAgent
from app.agents.study_agent import StudyAgent
from typing import Any, Dict, List, Optional


class AgentGraph:
    def __init__(self):
        self.supervisor = SupervisorAgent()
        self.coder = CoderAgent()
        self.researcher = ResearcherAgent()
        self.verifier = VerifierAgent()
        self.study = StudyAgent()

    async def run(
        self,
        messages: List[Dict[str, str]],
        session_id: str,
        user_id: str = "default_user",
        max_iterations: int = 5,
        use_rag: bool = False
    ) -> Dict[str, Any]:
        """
        Execute the agent workflow.

        Args:
            messages: Conversation history
            session_id: Current session ID
            user_id: User ID for RAG context
            max_iterations: Max routing iterations
            use_rag: Whether to use RAG (study mode)
        """
        iteration = 0
        conversation = messages.copy()

        # If RAG is enabled, use study agent directly
        if use_rag:
            result = await self.study.process(
                messages=conversation,
                user_id=user_id,
                include_rag=True
            )
            return {
                "response": result["response"],
                "agent_used": result["agent"],
                "model": result["model"],
                "iterations": 1,
                "has_context": result.get("has_context", False)
            }

        while iteration < max_iterations:
            iteration += 1

            # Supervisor decides next action
            next_agent = await self.supervisor.route(conversation)

            print(f"Iteration {iteration}: Routing to {next_agent}")

            if next_agent == "FINISH":
                # Return the last assistant message
                for msg in reversed(conversation):
                    if msg["role"] == "assistant":
                        return {
                            "response": msg["content"],
                            "agent_used": "supervisor",
                            "model": "llama-3.3-70b",
                            "iterations": iteration
                        }
                break

            # Execute the selected agent
            result: Dict[str, Any]
            if next_agent == "CODER":
                result = await self.coder.process(conversation)
            elif next_agent == "RESEARCHER":
                result = await self.researcher.process(conversation)
            elif next_agent == "VERIFIER":
                result = await self.verifier.process(conversation)
            elif next_agent == "STUDY":
                result = await self.study.process(conversation, user_id, include_rag=True)
            else:
                break

            # Add agent response to conversation
            conversation.append({
                "role": "assistant",
                "content": str(result["response"])
            })

            # Return immediately after first agent response (simplified flow)
            return {
                "response": result["response"],
                "agent_used": result["agent"],
                "model": result["model"],
                "iterations": iteration
            }

        # Fallback: return last response
        for msg in reversed(conversation):
            if msg["role"] == "assistant":
                return {
                    "response": msg["content"],
                    "agent_used": "unknown",
                    "model": "unknown",
                    "iterations": iteration
                }

        return {
            "response": "I apologize, but I couldn't process your request.",
            "agent_used": "error",
            "model": "none",
            "iterations": iteration
        }

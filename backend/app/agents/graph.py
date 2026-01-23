from app.agents.supervisor import SupervisorAgent
from app.agents.workers import CoderAgent, ResearcherAgent, VerifierAgent
from typing import List, Dict


class AgentGraph:
    def __init__(self):
        self.supervisor = SupervisorAgent()
        self.coder = CoderAgent()
        self.researcher = ResearcherAgent()
        self.verifier = VerifierAgent()
        
    async def run(self, messages: List[Dict], session_id: str, max_iterations: int = 5) -> Dict:
        """Execute the agent workflow"""
        iteration = 0
        conversation = messages.copy()
        
        while iteration < max_iterations:
            iteration += 1
            
            # Supervisor decides next action
            next_agent = await self.supervisor.route(conversation)
            
            print(f"🔄 Iteration {iteration}: Routing to {next_agent}")
            
            if next_agent == "FINISH":
                # Return the last assistant message
                for msg in reversed(conversation):
                    if msg["role"] == "assistant":
                        return {
                            "response": msg["content"],
                            "agent_used": "supervisor",
                            "model": "gpt-4o",
                            "iterations": iteration
                        }
                break
            
            # Execute the selected agent
            if next_agent == "CODER":
                result = await self.coder.process(conversation)
            elif next_agent == "RESEARCHER":
                result = await self.researcher.process(conversation)
            elif next_agent == "VERIFIER":
                result = await self.verifier.process(conversation)
            else:
                break
            
            # Add agent response to conversation
            conversation.append({
                "role": "assistant",
                "content": result["response"]
            })
            
            # If verifier approves, we're done
            if next_agent == "VERIFIER" and "VERIFIED" in result["response"]:
                return {
                    "response": conversation[-2]["content"],  # Return verified response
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

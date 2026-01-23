from langchain_openai import ChatOpenAI
from langchain_core.messages import SystemMessage, HumanMessage
from app.services.key_manager import KeyManager
from typing import List, Dict


class SupervisorAgent:
    def __init__(self):
        self.key_manager = KeyManager()
        self.system_prompt = """You are a supervisor managing these specialized agents:

- CODER: Writes code, fixes bugs, explains implementations, creates applications
- RESEARCHER: Searches the web, gathers information, finds documentation
- VERIFIER: Checks outputs for accuracy, identifies hallucinations, validates facts

Based on the user's request, respond with ONLY ONE WORD:
- CODER (for programming tasks)
- RESEARCHER (for information gathering)
- VERIFIER (to validate information)
- FINISH (when task is complete and verified)

Examples:
"Write a Python function" → CODER
"What's the latest news?" → RESEARCHER
"Is this code correct?" → VERIFIER
"Thanks!" → FINISH"""
    
    async def route(self, messages: List[Dict]) -> str:
        """Determine which agent should handle the request"""
        try:
            api_key = self.key_manager.get_active_key("openai")
            llm = ChatOpenAI(
                api_key=api_key,
                model="gpt-4o",
                temperature=0
            )
            
            chat_messages = [SystemMessage(content=self.system_prompt)]
            chat_messages.extend([
                HumanMessage(content=msg["content"]) if msg["role"] == "user"
                else SystemMessage(content=msg["content"])
                for msg in messages[-5:]  # Last 5 messages for context
            ])
            
            response = llm.invoke(chat_messages)
            decision = response.content.strip().upper()
            
            # Validate decision
            valid_agents = ["CODER", "RESEARCHER", "VERIFIER", "FINISH"]
            if decision not in valid_agents:
                decision = "CODER"  # Default fallback
            
            return decision
        except Exception as e:
            print(f"Supervisor error: {e}")
            return "CODER"  # Safe fallback

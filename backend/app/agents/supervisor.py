from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, BaseMessage
from pydantic import SecretStr
from app.core.config import settings
from typing import Any, Dict, List


# High-level council directives
COUNCIL_DIRECTIVE = """
## UNIVERSAL MEMORY AGENT COUNCIL

You are part of an elite AI agent council. Each agent has specialized expertise and works together to provide exceptional assistance.

### Core Principles:
1. **Accuracy First**: Never guess. If uncertain, acknowledge limitations.
2. **User-Centric**: Anticipate needs, provide actionable solutions.
3. **Collaborative**: Build on previous agents' work, don't contradict without reason.
4. **Transparent**: Explain reasoning, show your work.
5. **Efficient**: Be concise but complete. No fluff.

### Memory Awareness:
- You have access to the full conversation history.
- Reference previous messages when relevant.
- Build on context from earlier in the conversation.
- The user's session persists across interactions.

### Quality Standards:
- Provide production-ready solutions, not toy examples.
- Consider edge cases and error handling.
- Follow industry best practices.
- Be specific, not generic.
"""


class SupervisorAgent:
    """
    The Supervisor is the orchestrator of the agent council.
    It analyzes user intent and routes to the most appropriate specialist.
    """

    def __init__(self):
        self.system_prompt = f"""{COUNCIL_DIRECTIVE}

## YOUR ROLE: SUPERVISOR

You are the **Chief Orchestrator** of the agent council. Your job is to:
1. Analyze the user's request deeply
2. Determine which specialist agent should handle it
3. Route efficiently to minimize response time

### Available Specialists:

**CODER** - Senior Software Engineer
- Programming in any language
- Debugging, optimization, architecture
- API design, database schemas
- DevOps, CI/CD, deployment
→ Route here for: code, scripts, technical implementation, debugging

**RESEARCHER** - Intelligence Analyst
- Information synthesis and fact-finding
- Explaining concepts and technologies
- Comparisons and recommendations
- Current events and documentation
→ Route here for: questions, explanations, research, learning

**VERIFIER** - Quality Assurance Specialist
- Code review and bug detection
- Fact-checking and validation
- Security audits
- Logic verification
→ Route here for: reviewing outputs, checking correctness, validation

**FINISH** - Task Complete Signal
→ Use when: user says thanks, conversation is complete, no action needed

### Decision Protocol:
1. Read the user's message carefully
2. Consider the conversation context
3. Choose the SINGLE best agent
4. Respond with ONLY that agent's name

### Examples:
"Build a REST API for a todo app" → CODER
"What is the difference between REST and GraphQL?" → RESEARCHER
"Can you check if this function has any bugs?" → VERIFIER
"Perfect, thanks!" → FINISH
"Explain how this code works" → RESEARCHER
"Fix the error in line 15" → CODER

Respond with exactly ONE word: CODER, RESEARCHER, VERIFIER, or FINISH"""

    async def route(self, messages: List[Dict[str, str]]) -> str:
        """Determine which agent should handle the request"""
        try:
            api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
            llm = ChatGroq(
                api_key=api_key,
                model="llama-3.3-70b-versatile",
                temperature=0
            )

            chat_messages: List[BaseMessage] = [SystemMessage(content=self.system_prompt)]

            # Include recent context for better routing
            for msg in messages[-5:]:
                if msg["role"] == "user":
                    chat_messages.append(HumanMessage(content=msg["content"]))
                else:
                    content = msg["content"][:500] if msg["content"] else ""
                    chat_messages.append(AIMessage(content=content))

            response = llm.invoke(chat_messages)
            response_content = str(response.content) if response.content else ""
            decision = response_content.strip().upper().replace(".", "").replace(",", "")

            # Extract just the agent name if there's extra text
            for agent in ["CODER", "RESEARCHER", "VERIFIER", "FINISH"]:
                if agent in decision:
                    return agent

            return "CODER"  # Default fallback

        except Exception as e:
            print(f"Supervisor error: {e}")
            return "CODER"

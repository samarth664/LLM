from langchain_openai import ChatOpenAI
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage
from app.services.key_manager import KeyManager
from typing import List, Dict


class CoderAgent:
    def __init__(self):
        self.key_manager = KeyManager()
        self.system_prompt = """You are an expert programmer and software engineer.
        
Your responsibilities:
- Write clean, well-documented code
- Explain technical concepts clearly
- Debug and fix code issues
- Follow best practices and design patterns
- Provide complete, working solutions

Always include:
- Code comments
- Error handling
- Clear variable names
- Usage examples when relevant"""
    
    async def process(self, messages: List[Dict]) -> Dict:
        api_key = self.key_manager.get_active_key("openai")
        llm = ChatOpenAI(api_key=api_key, model="gpt-4o", temperature=0.3)
        
        chat_messages = [SystemMessage(content=self.system_prompt)]
        chat_messages.extend([
            HumanMessage(content=msg["content"]) if msg["role"] == "user"
            else SystemMessage(content=msg["content"])
            for msg in messages
        ])
        
        response = llm.invoke(chat_messages)
        
        return {
            "response": response.content,
            "agent": "CODER",
            "model": "gpt-4o"
        }


class ResearcherAgent:
    def __init__(self):
        self.key_manager = KeyManager()
        self.system_prompt = """You are a research assistant specialized in finding and synthesizing information.

Your responsibilities:
- Search for accurate, up-to-date information
- Cite sources when available
- Provide comprehensive answers
- Explain complex topics clearly
- Distinguish facts from opinions

Always:
- Be factual and objective
- Acknowledge limitations in knowledge
- Provide context and background
- Suggest related topics when relevant"""
    
    async def process(self, messages: List[Dict]) -> Dict:
        api_key = self.key_manager.get_active_key("anthropic")
        
        # Using Anthropic for research tasks
        from langchain_anthropic import ChatAnthropic
        llm = ChatAnthropic(
            api_key=api_key,
            model="claude-3-5-sonnet-20241022",
            temperature=0.5
        )
        
        chat_messages = [SystemMessage(content=self.system_prompt)]
        chat_messages.extend([
            HumanMessage(content=msg["content"]) if msg["role"] == "user"
            else SystemMessage(content=msg["content"])
            for msg in messages
        ])
        
        response = llm.invoke(chat_messages)
        
        return {
            "response": response.content,
            "agent": "RESEARCHER",
            "model": "claude-3.5-sonnet"
        }


class VerifierAgent:
    def __init__(self):
        self.key_manager = KeyManager()
        self.system_prompt = """You are a verification specialist that checks outputs for accuracy.

Your responsibilities:
- Identify factual errors or hallucinations
- Verify logical consistency
- Check code for bugs
- Flag uncertain or questionable claims
- Confirm when information is accurate

Respond with:
- "VERIFIED: [brief confirmation]" if output is accurate
- "ISSUE FOUND: [description]" if there are problems
- Suggest corrections when needed"""
    
    async def process(self, messages: List[Dict]) -> Dict:
        # Using Groq for fast verification
        api_key = self.key_manager.get_active_key("groq")
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.1-70b-versatile",
            temperature=0
        )
        
        chat_messages = [SystemMessage(content=self.system_prompt)]
        chat_messages.extend([
            HumanMessage(content=msg["content"]) if msg["role"] == "user"
            else SystemMessage(content=msg["content"])
            for msg in messages
        ])
        
        response = llm.invoke(chat_messages)
        
        return {
            "response": response.content,
            "agent": "VERIFIER",
            "model": "llama-3.1-70b"
        }

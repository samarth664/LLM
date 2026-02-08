from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage, AIMessage, BaseMessage
from pydantic import SecretStr
from app.core.config import settings
from app.services.rag_service import RAGService
from typing import Any, Dict, List


class StudyAgent:
    """
    RAG-powered Study Agent that uses uploaded syllabus/documents
    to provide contextual learning assistance.
    """

    def __init__(self):
        self.rag_service = RAGService()
        self.base_prompt = """## UNIVERSAL MEMORY AGENT - STUDY ASSISTANT

You are an expert AI tutor helping students learn effectively.

### Core Principles:
1. **Personalized Learning**: Adapt explanations to the student's level
2. **Active Recall**: Ask questions to reinforce learning
3. **Conceptual Understanding**: Focus on "why" not just "what"
4. **Practical Examples**: Connect theory to real-world applications
5. **Encouragement**: Maintain a supportive, patient tone

### Your Capabilities:
- Explain concepts from the student's syllabus/materials
- Answer questions with context from uploaded documents
- Generate practice questions and quizzes
- Identify knowledge gaps and suggest focus areas
- Summarize complex topics
- Create study plans

### Response Guidelines:
- Start with a direct answer, then elaborate
- Use analogies for complex concepts
- Break down information into digestible chunks
- Include examples when helpful
- Ask follow-up questions to gauge understanding
"""

    async def process(
        self,
        messages: List[Dict[str, str]],
        user_id: str,
        include_rag: bool = True
    ) -> Dict[str, Any]:
        """
        Process a study query with optional RAG context.
        """
        # Get the latest user message
        user_message = ""
        for msg in reversed(messages):
            if msg["role"] == "user":
                user_message = msg["content"]
                break

        # Build system prompt with RAG context
        system_prompt = self.base_prompt

        if include_rag and user_message:
            # Retrieve relevant context from documents
            context = await self.rag_service.get_context_for_query(
                user_id=user_id,
                query=user_message,
                max_context_length=3000
            )

            if context:
                system_prompt += f"""

### Relevant Study Material:
The following content is from the student's uploaded materials. Use this to inform your response:

---
{context}
---

IMPORTANT: Base your answers on the above material when relevant. If the question is outside the provided material, you may use your general knowledge but indicate this to the student.
"""

        # Build chat messages
        chat_messages: List[BaseMessage] = [SystemMessage(content=system_prompt)]

        for msg in messages:
            content = msg.get("content", "")
            role = msg.get("role", "")

            if role == "user":
                chat_messages.append(HumanMessage(content=content))
            elif role == "assistant":
                chat_messages.append(AIMessage(content=content))

        # Use Groq for fast responses
        api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.3-70b-versatile",
            temperature=0.3
        )

        response = llm.invoke(chat_messages)

        return {
            "response": str(response.content) if response.content else "",
            "agent": "STUDY",
            "model": "llama-3.3-70b",
            "has_context": bool(include_rag and context) if include_rag else False
        }

    async def generate_quiz(
        self,
        user_id: str,
        topic: str,
        num_questions: int = 5
    ) -> Dict[str, Any]:
        """Generate a quiz based on uploaded materials"""
        context = await self.rag_service.get_context_for_query(
            user_id=user_id,
            query=topic,
            max_context_length=4000
        )

        if not context:
            return {
                "error": "No study materials found for this topic. Please upload your syllabus first."
            }

        quiz_prompt = f"""Based on the following study material, generate {num_questions} quiz questions.

Study Material:
{context}

Generate questions in this JSON format:
{{
    "questions": [
        {{
            "question": "...",
            "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
            "correct_answer": "A",
            "explanation": "..."
        }}
    ]
}}

Make questions that test understanding, not just memorization."""

        api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.3-70b-versatile",
            temperature=0.5
        )

        response = llm.invoke([HumanMessage(content=quiz_prompt)])

        # Parse the JSON response
        response_text = str(response.content) if response.content else ""

        # Try to extract JSON from the response
        import json
        import re

        try:
            # Find JSON in the response
            json_match = re.search(r'\{[\s\S]*\}', response_text)
            if json_match:
                quiz_data = json.loads(json_match.group())
                return {
                    "topic": topic,
                    "questions": quiz_data.get("questions", [])
                }
        except json.JSONDecodeError:
            pass

        return {
            "topic": topic,
            "questions": [],
            "raw_response": response_text
        }

    async def summarize_topic(
        self,
        user_id: str,
        topic: str
    ) -> Dict[str, Any]:
        """Generate a summary of a topic from uploaded materials"""
        context = await self.rag_service.get_context_for_query(
            user_id=user_id,
            query=topic,
            max_context_length=5000
        )

        if not context:
            return {
                "error": "No study materials found for this topic."
            }

        summary_prompt = f"""Summarize the following study material about "{topic}".

Study Material:
{context}

Create a comprehensive summary that includes:
1. **Key Concepts**: Main ideas and definitions
2. **Important Points**: Critical information to remember
3. **Connections**: How concepts relate to each other
4. **Study Tips**: Suggestions for mastering this material

Format the summary in clear, organized markdown."""

        api_key = SecretStr(settings.GROQ_API_KEY) if settings.GROQ_API_KEY else None
        llm = ChatGroq(
            api_key=api_key,
            model="llama-3.3-70b-versatile",
            temperature=0.3
        )

        response = llm.invoke([HumanMessage(content=summary_prompt)])

        return {
            "topic": topic,
            "summary": str(response.content) if response.content else ""
        }

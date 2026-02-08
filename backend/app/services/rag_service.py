from typing import Any, Dict, List, Optional
from app.core.config import settings
from app.services.embedding_service import EmbeddingService
import uuid


class RAGService:
    """
    RAG (Retrieval-Augmented Generation) service for study materials.
    Handles document ingestion, chunking, embedding, and retrieval.
    """

    def __init__(self):
        self._supabase: Any = None
        self._embedding_service = EmbeddingService()

        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            from supabase import create_client
            self._supabase = create_client(
                settings.SUPABASE_URL,
                settings.SUPABASE_KEY
            )

    async def ingest_document(
        self,
        user_id: str,
        filename: str,
        content: str,
        file_type: str = "txt",
        session_id: Optional[str] = None,
        metadata: Optional[Dict] = None
    ) -> Dict[str, Any]:
        """
        Ingest a document: chunk it, embed it, and store in database.
        Returns the document ID and chunk count.
        """
        if not self._supabase:
            return {"error": "Database not configured"}

        # Create document record
        doc_data = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "filename": filename,
            "file_type": file_type,
            "content": content,
            "metadata": metadata or {}
        }

        # Only add session_id if it exists in the sessions table
        # For now, we skip session linking to avoid foreign key errors
        # Documents work independently of chat sessions

        doc_result = self._supabase.table("documents").insert(doc_data).execute()
        document_id = doc_result.data[0]["id"]

        # Chunk the content
        chunks = self._embedding_service.chunk_text(content)

        # Generate embeddings for all chunks
        chunk_texts = [c["content"] for c in chunks]
        embeddings = self._embedding_service.embed_texts(chunk_texts)

        # Store chunks with embeddings
        chunk_records = []
        for chunk, embedding in zip(chunks, embeddings):
            chunk_records.append({
                "document_id": document_id,
                "user_id": user_id,
                "chunk_index": chunk["chunk_index"],
                "content": chunk["content"],
                "embedding": embedding,
                "token_count": chunk["token_count"],
                "metadata": {"filename": filename}
            })

        # Batch insert chunks
        self._supabase.table("document_chunks").insert(chunk_records).execute()

        return {
            "document_id": document_id,
            "filename": filename,
            "chunk_count": len(chunks),
            "status": "success"
        }

    async def search_relevant_chunks(
        self,
        user_id: str,
        query: str,
        top_k: int = 5,
        threshold: float = 0.5
    ) -> List[Dict[str, Any]]:
        """
        Search for relevant document chunks based on query similarity.
        """
        if not self._supabase:
            return []

        # Generate query embedding
        query_embedding = self._embedding_service.embed_text(query)

        # Use the search_chunks function we created in SQL
        # For now, we'll do it manually since RPC might not be set up
        result = self._supabase.table("document_chunks").select(
            "id, document_id, content, metadata"
        ).eq("user_id", user_id).execute()

        if not result.data:
            return []

        # Calculate similarities manually (for simplicity)
        # In production, use the SQL function for better performance
        import numpy as np

        query_vec = np.array(query_embedding, dtype=np.float32)
        scored_chunks = []

        for chunk in result.data:
            # Get embedding for this chunk
            chunk_result = self._supabase.table("document_chunks").select(
                "embedding"
            ).eq("id", chunk["id"]).execute()

            if chunk_result.data and chunk_result.data[0].get("embedding"):
                embedding_data = chunk_result.data[0]["embedding"]
                # Handle string format from Supabase (pgvector returns as string)
                if isinstance(embedding_data, str):
                    # Parse the string format "[0.1, 0.2, ...]"
                    import json
                    embedding_data = json.loads(embedding_data.replace("(", "[").replace(")", "]"))
                chunk_vec = np.array(embedding_data, dtype=np.float32)
                # Cosine similarity
                similarity = float(np.dot(query_vec, chunk_vec) / (
                    np.linalg.norm(query_vec) * np.linalg.norm(chunk_vec)
                ))

                if similarity >= threshold:
                    scored_chunks.append({
                        "id": chunk["id"],
                        "document_id": chunk["document_id"],
                        "content": chunk["content"],
                        "similarity": similarity,
                        "metadata": chunk.get("metadata", {})
                    })

        # Sort by similarity and return top_k
        scored_chunks.sort(key=lambda x: x["similarity"], reverse=True)
        return scored_chunks[:top_k]

    async def get_context_for_query(
        self,
        user_id: str,
        query: str,
        max_context_length: int = 2000
    ) -> str:
        """
        Get relevant context from documents for a query.
        Returns concatenated relevant chunks.
        """
        chunks = await self.search_relevant_chunks(user_id, query)

        if not chunks:
            return ""

        context_parts = []
        total_length = 0

        for chunk in chunks:
            chunk_content = chunk["content"]
            if total_length + len(chunk_content) > max_context_length:
                break
            context_parts.append(chunk_content)
            total_length += len(chunk_content)

        return "\n\n---\n\n".join(context_parts)

    async def get_user_documents(self, user_id: str) -> List[Dict[str, Any]]:
        """Get all documents for a user"""
        if not self._supabase:
            return []

        result = self._supabase.table("documents").select(
            "id, filename, file_type, created_at, metadata"
        ).eq("user_id", user_id).order("created_at", desc=True).execute()

        return result.data

    async def delete_document(self, document_id: str, user_id: str) -> bool:
        """Delete a document and its chunks"""
        if not self._supabase:
            return False

        # Verify ownership
        doc = self._supabase.table("documents").select("id").eq(
            "id", document_id
        ).eq("user_id", user_id).execute()

        if not doc.data:
            return False

        # Delete document (chunks will cascade)
        self._supabase.table("documents").delete().eq("id", document_id).execute()
        return True


class StudyContextService:
    """
    Manages persistent study context for users.
    Tracks learning progress, weak areas, and key concepts.
    """

    def __init__(self):
        self._supabase: Any = None

        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            from supabase import create_client
            self._supabase = create_client(
                settings.SUPABASE_URL,
                settings.SUPABASE_KEY
            )

    async def get_or_create_context(
        self,
        user_id: str,
        topic: str
    ) -> Dict[str, Any]:
        """Get or create a study context for a topic"""
        if not self._supabase:
            return {}

        result = self._supabase.table("study_contexts").select("*").eq(
            "user_id", user_id
        ).eq("topic", topic).execute()

        if result.data:
            return result.data[0]

        # Create new context
        new_context = {
            "user_id": user_id,
            "topic": topic,
            "summary": "",
            "key_concepts": [],
            "weak_areas": []
        }

        insert_result = self._supabase.table("study_contexts").insert(
            new_context
        ).execute()

        return insert_result.data[0]

    async def update_context(
        self,
        user_id: str,
        topic: str,
        summary: Optional[str] = None,
        key_concepts: Optional[List[str]] = None,
        weak_areas: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """Update a study context"""
        if not self._supabase:
            return {}

        updates: Dict[str, Any] = {"last_studied": "now()"}

        if summary is not None:
            updates["summary"] = summary
        if key_concepts is not None:
            updates["key_concepts"] = key_concepts
        if weak_areas is not None:
            updates["weak_areas"] = weak_areas

        result = self._supabase.table("study_contexts").update(updates).eq(
            "user_id", user_id
        ).eq("topic", topic).execute()

        return result.data[0] if result.data else {}

    async def get_all_contexts(self, user_id: str) -> List[Dict[str, Any]]:
        """Get all study contexts for a user"""
        if not self._supabase:
            return []

        result = self._supabase.table("study_contexts").select("*").eq(
            "user_id", user_id
        ).order("last_studied", desc=True).execute()

        return result.data

"""
rag_service.py — Project-scoped RAG with module-level singleton.

Key design decisions:
  - EmbeddingService is a module-level singleton (model loaded ONCE per process)
  - Embeddings stored as plain Python list (supabase-py REST API handles vector cast)
  - RPC search uses string format as pgvector text input
  - Threshold set to 0.2 (permissive) with no-threshold fallback
"""

from typing import Any, Dict, List, Optional
from app.core.config import settings
import uuid

# ── Module-level singletons (loaded once per uvicorn process) ─────────────────
_supabase_client: Any = None
_embedding_service: Any = None


def _get_supabase():
    global _supabase_client
    if _supabase_client is None and settings.SUPABASE_URL and settings.SUPABASE_KEY:
        try:
            from supabase import create_client
            _supabase_client = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            print("[RAGService] Supabase client initialised")
        except Exception as e:
            print(f"[RAGService] Supabase init failed: {e}")
    return _supabase_client


def _get_embedder():
    global _embedding_service
    if _embedding_service is None:
        from app.services.embedding_service import EmbeddingService
        _embedding_service = EmbeddingService()
        print("[RAGService] EmbeddingService ready")
    return _embedding_service


def _vec_to_str(vec: List[float]) -> str:
    """pgvector text format: '[v1,v2,...]'  (used for RPC params)"""
    return "[" + ",".join(repr(v) for v in vec) + "]"


# ── RAGService ────────────────────────────────────────────────────────────────

class RAGService:
    """Thin wrapper — delegates to module-level singletons."""

    @property
    def _sb(self):
        return _get_supabase()

    @property
    def _es(self):
        return _get_embedder()

    # ── Ingest ────────────────────────────────────────────────────────────────

    async def ingest_document(
        self,
        user_id: str,
        project_id: str,
        filename: str,
        content: str,
        file_type: str = "txt",
        metadata: Optional[Dict] = None,
    ) -> Dict[str, Any]:
        if not self._sb:
            return {"error": "Database not configured"}

        try:
            print(f"[RAGService] Ingesting '{filename}' ({len(content)} chars) → project {project_id}")

            # Insert document record
            doc_id = str(uuid.uuid4())
            doc_res = self._sb.table("documents").insert({
                "id": doc_id,
                "user_id": user_id,
                "project_id": project_id,
                "filename": filename,
                "file_type": file_type,
                "content": content,
                "metadata": metadata or {},
            }).execute()

            if not doc_res.data:
                return {"error": "Document insert failed — no data returned"}

            document_id = doc_res.data[0]["id"]
            print(f"[RAGService] Document stored: {document_id}")

            # Chunk text
            chunks = self._es.chunk_text(content)
            print(f"[RAGService] {len(chunks)} chunks created")

            # Embed all chunks in one batch call (faster than one-by-one)
            chunk_texts = [c["content"] for c in chunks]
            embeddings = self._es.embed_texts(chunk_texts)
            print(f"[RAGService] Embeddings done: {len(embeddings)} × dim {len(embeddings[0])}")

            # Build records — store embedding as PLAIN PYTHON LIST
            # supabase-py REST API correctly casts list → pgvector column
            records = [
                {
                    "document_id": document_id,
                    "project_id": project_id,
                    "user_id": user_id,
                    "chunk_index": c["chunk_index"],
                    "content": c["content"],
                    "embedding": emb,        # ← plain list, NOT _vec_to_str
                    "token_count": c["token_count"],
                    "metadata": {"filename": filename},
                }
                for c, emb in zip(chunks, embeddings)
            ]

            # Batch insert (50/batch to stay under payload limit)
            total = 0
            for i in range(0, len(records), 50):
                batch = records[i:i + 50]
                res = self._sb.table("document_chunks").insert(batch).execute()
                got = len(res.data) if res.data else 0
                total += got
                print(f"[RAGService] Batch {i//50 + 1}: inserted {got} chunks")

            print(f"[RAGService] ✅ Ingest complete: {total}/{len(chunks)} chunks stored")
            return {
                "document_id": document_id,
                "filename": filename,
                "chunk_count": total,
                "status": "success",
            }

        except Exception as e:
            import traceback; traceback.print_exc()
            return {"error": str(e)}

    # ── Retrieve ──────────────────────────────────────────────────────────────

    async def get_context_for_query(
        self,
        project_id: str,
        query: str,
        top_k: int = 6,
        threshold: float = 0.2,
        max_context_length: int = 3500,
    ) -> str:
        if not self._sb:
            return ""

        try:
            # 1. Quick check — any chunks at all?
            raw_check = self._sb.table("document_chunks").select("id").eq(
                "project_id", project_id
            ).limit(1).execute()
            if not raw_check.data:
                print(f"[RAGService] Project {project_id} has no chunks — skipping RAG")
                return ""

            # 2. Embed the query
            q_vec = self._es.embed_text(query)
            print(f"[RAGService] Searching chunks for: '{query[:60]}'")

            # 3a. Try RPC vector search — pass embedding as plain Python list
            # (Supabase REST API does NOT accept pgvector string format for RPC params)
            chunks: List[Dict] = []
            try:
                rpc_res = self._sb.rpc("search_chunks", {
                    "query_embedding": q_vec,           # plain list → pgvector
                    "match_project_id": project_id,
                    "match_count": top_k,
                    "match_threshold": threshold,
                }).execute()
                chunks = rpc_res.data or []
                print(f"[RAGService] RPC search: {len(chunks)} chunks at threshold {threshold}")
            except Exception as e:
                print(f"[RAGService] RPC search failed: {e}")

            # 3b. If no hits, retry with a more permissive threshold
            if not chunks:
                try:
                    rpc_res2 = self._sb.rpc("search_chunks", {
                        "query_embedding": q_vec,
                        "match_project_id": project_id,
                        "match_count": top_k,
                        "match_threshold": 0.0,         # accept anything
                    }).execute()
                    chunks = rpc_res2.data or []
                    print(f"[RAGService] RPC (no threshold): {len(chunks)} chunks")
                except Exception as e2:
                    print(f"[RAGService] RPC (no threshold) failed: {e2}")

            # 3c. Hard fallback — grab raw chunks without vector search
            if not chunks:
                print("[RAGService] Vector search failed — using raw text fallback")
                raw = self._sb.table("document_chunks").select(
                    "content, metadata"
                ).eq("project_id", project_id).limit(top_k).execute()
                chunks = raw.data or []
                print(f"[RAGService] Fallback: {len(chunks)} chunks")

            if not chunks:
                print("[RAGService] No chunks retrieved at all")
                return ""

            # 4. Assemble context (up to max_context_length chars)
            parts = []
            total = 0
            for c in chunks:
                text = c["content"]
                if total + len(text) > max_context_length:
                    break
                parts.append(text)
                total += len(text)

            print(f"[RAGService] ✅ Injecting {len(parts)} chunks ({total} chars) into prompt")
            return "[RELEVANT CONTEXT FROM PROJECT DOCUMENTS]\n\n" + "\n\n---\n\n".join(parts)

        except Exception as e:
            import traceback; traceback.print_exc()
            return ""

    # ── Document management ───────────────────────────────────────────────────

    async def get_project_documents(self, project_id: str) -> List[Dict[str, Any]]:
        if not self._sb:
            return []
        try:
            res = self._sb.table("documents").select(
                "id, filename, file_type, created_at, metadata"
            ).eq("project_id", project_id).order("created_at", desc=True).execute()
            return res.data or []
        except Exception as e:
            print(f"[RAGService] get_project_documents error: {e}")
            return []

    async def delete_document(self, document_id: str, project_id: str) -> bool:
        if not self._sb:
            return False
        try:
            check = self._sb.table("documents").select("id").eq("id", document_id).eq(
                "project_id", project_id
            ).execute()
            if not check.data:
                return False
            self._sb.table("documents").delete().eq("id", document_id).execute()
            return True
        except Exception as e:
            print(f"[RAGService] delete_document error: {e}")
            return False

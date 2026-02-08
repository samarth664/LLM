from typing import Any, Dict, List, Optional
from app.core.config import settings
import httpx


class EmbeddingService:
    """
    Embedding service using free models.
    Uses Groq or a local sentence-transformers model.
    """

    def __init__(self):
        self._model_name = "all-MiniLM-L6-v2"
        self._dimension = 384
        self._embedder = None

    def _get_embedder(self) -> Any:
        """Lazy load the embedding model"""
        if self._embedder is None:
            try:
                from sentence_transformers import SentenceTransformer
                self._embedder = SentenceTransformer(self._model_name)
            except ImportError:
                raise ImportError(
                    "sentence-transformers not installed. "
                    "Run: pip install sentence-transformers"
                )
        return self._embedder

    def embed_text(self, text: str) -> List[float]:
        """Generate embedding for a single text"""
        embedder = self._get_embedder()
        embedding = embedder.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    def embed_texts(self, texts: List[str]) -> List[List[float]]:
        """Generate embeddings for multiple texts"""
        embedder = self._get_embedder()
        embeddings = embedder.encode(texts, convert_to_numpy=True)
        return embeddings.tolist()

    def chunk_text(
        self,
        text: str,
        chunk_size: int = 500,
        chunk_overlap: int = 50
    ) -> List[Dict[str, Any]]:
        """Split text into overlapping chunks"""
        chunks = []
        words = text.split()

        if len(words) <= chunk_size:
            return [{
                "content": text,
                "chunk_index": 0,
                "token_count": len(words)
            }]

        start = 0
        chunk_index = 0

        while start < len(words):
            end = start + chunk_size
            chunk_words = words[start:end]
            chunk_text = " ".join(chunk_words)

            chunks.append({
                "content": chunk_text,
                "chunk_index": chunk_index,
                "token_count": len(chunk_words)
            })

            start = end - chunk_overlap
            chunk_index += 1

        return chunks

    @property
    def dimension(self) -> int:
        return self._dimension

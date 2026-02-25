from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import routes
from app.api import rag_routes

app = FastAPI(
    title="Universal Memory Agent",
    version="3.0.0",
    description="Multi-agent LLM (Groq + Gemini) with project-scoped persistent memory and universal RAG",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes.router, prefix="/api")
app.include_router(rag_routes.router, prefix="/api")


@app.get("/")
async def root():
    return {
        "message": "Universal Memory Agent v3",
        "status": "running",
        "features": [
            "Project-based memory (per-project context isolation)",
            "Incremental JSON memory snapshots",
            "Universal RAG (file upload in every chat)",
            "Multi-LLM routing: Groq llama-3.3-70b + Gemini 2.5 Flash",
        ],
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

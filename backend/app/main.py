from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api import routes
from app.api import study_routes

app = FastAPI(
    title="Universal Memory Agent System",
    version="2.0.0",
    description="Multi-agent LLM orchestration with persistent memory and RAG-based study assistant"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for simplicity; restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(routes.router, prefix="/api")
app.include_router(study_routes.router, prefix="/api")


@app.get("/")
async def root():
    return {
        "message": "Universal Memory Agent System API",
        "version": "2.0.0",
        "status": "running",
        "features": [
            "Multi-agent orchestration",
            "Persistent memory",
            "RAG-based study assistant",
            "Document upload and search"
        ]
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

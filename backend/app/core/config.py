from pydantic_settings import BaseSettings
from typing import List, Optional
from pathlib import Path

# Project root is two levels up from this file (backend/app/core/config.py)
ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    # Supabase
    SUPABASE_URL: str = ""
    SUPABASE_KEY: str = ""

    # Free API Keys (direct config - no database needed for simple setup)
    GROQ_API_KEY: Optional[str] = None
    GOOGLE_API_KEY: Optional[str] = None  # Google AI Studio (Gemini)
    COHERE_API_KEY: Optional[str] = None
    TOGETHER_API_KEY: Optional[str] = None
    OPENROUTER_API_KEY: Optional[str] = None

    # Server
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000

    # CORS - add your Vercel domain after deployment
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "https://*.vercel.app",
    ]

    # Security
    SECRET_KEY: str = "change-this-in-production"
    ALGORITHM: str = "HS256"

    class Config:
        env_file = str(ROOT_ENV)
        case_sensitive = True
        extra = "ignore"


settings = Settings()

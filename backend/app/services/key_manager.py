from typing import Any, Literal, Optional
from app.core.config import settings


class KeyManager:
    """
    Hybrid key manager that supports both:
    1. Direct environment variables (simple setup)
    2. Database-stored keys with rotation (advanced setup)
    """

    def __init__(self):
        self._supabase: Any = None
        self._use_database = False

        # Check if we should use database for key rotation
        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            try:
                from supabase import create_client
                self._supabase = create_client(
                    settings.SUPABASE_URL,
                    settings.SUPABASE_KEY
                )
                self._use_database = True
            except Exception:
                pass

    def get_active_key(self, provider: Literal["groq", "google", "cohere", "together", "openrouter"]) -> str:
        """
        Get an API key for the specified provider.
        First tries environment variables, then falls back to database.
        """
        # Try direct environment variable first (simple mode)
        env_key = self._get_env_key(provider)
        if env_key:
            return env_key

        # Fall back to database rotation (advanced mode)
        if self._use_database:
            return self._get_database_key(provider)

        raise Exception(f"No API key found for {provider}. Set {provider.upper()}_API_KEY in .env")

    def _get_env_key(self, provider: str) -> Optional[str]:
        """Get key from environment variables"""
        key_map: dict[str, Optional[str]] = {
            "groq": settings.GROQ_API_KEY,
            "google": settings.GOOGLE_API_KEY,
            "cohere": settings.COHERE_API_KEY,
            "together": settings.TOGETHER_API_KEY,
            "openrouter": settings.OPENROUTER_API_KEY,
        }
        return key_map.get(provider)

    def _get_database_key(self, provider: str) -> str:
        """Get and rotate keys from database"""
        if not self._supabase:
            raise Exception("Database not configured")

        result = self._supabase.table("api_keys").select("*").eq(
            "provider", provider
        ).eq("is_active", True).execute()

        if not result.data:
            raise Exception(f"No active {provider} keys found in database!")

        # Select key with lowest usage count
        keys = sorted(result.data, key=lambda x: x['usage_count'])
        selected_key = keys[0]

        # Increment usage counter
        self._supabase.table("api_keys").update({
            "usage_count": selected_key['usage_count'] + 1
        }).eq("id", selected_key['id']).execute()

        return str(selected_key['api_key'])

    def mark_key_failed(self, provider: str, api_key: str) -> None:
        """Deactivate a failed key (database mode only)"""
        if not self._use_database or not self._supabase:
            print("Warning: Cannot mark key as failed - database not configured")
            return

        self._supabase.table("api_keys").update({
            "is_active": False
        }).eq("provider", provider).eq("api_key", api_key).execute()

        print(f"Marked {provider} key as failed")

    def reset_usage_counts(self) -> None:
        """Reset usage counts (run daily via cron)"""
        if not self._use_database or not self._supabase:
            return

        self._supabase.table("api_keys").update({
            "usage_count": 0
        }).execute()

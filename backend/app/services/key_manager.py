from supabase import create_client, Client
from app.core.config import settings
from typing import Literal
import random


class KeyManager:
    def __init__(self):
        self.supabase: Client = create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_KEY
        )
    
    def get_active_key(self, provider: Literal["openai", "anthropic", "groq"]) -> str:
        """Fetch and rotate API keys to distribute load"""
        result = self.supabase.table("api_keys").select("*").eq(
            "provider", provider
        ).eq("is_active", True).execute()
        
        if not result.data:
            raise Exception(f"No active {provider} keys found in database!")
        
        # Select key with lowest usage count
        keys = sorted(result.data, key=lambda x: x['usage_count'])
        selected_key = keys[0]
        
        # Increment usage counter
        self.supabase.table("api_keys").update({
            "usage_count": selected_key['usage_count'] + 1
        }).eq("id", selected_key['id']).execute()
        
        return selected_key['api_key']
    
    def mark_key_failed(self, provider: str, api_key: str):
        """Deactivate a failed key"""
        self.supabase.table("api_keys").update({
            "is_active": False
        }).eq("provider", provider).eq("api_key", api_key).execute()
        
        print(f"⚠️  Marked {provider} key as failed")
    
    def reset_usage_counts(self):
        """Reset usage counts (run daily via cron)"""
        self.supabase.table("api_keys").update({
            "usage_count": 0
        }).execute()

from fastapi import Depends, HTTPException, status
from app.services.memory import MemoryManager
from app.services.key_manager import KeyManager


def get_memory_manager() -> MemoryManager:
    return MemoryManager()


def get_key_manager() -> KeyManager:
    return KeyManager()

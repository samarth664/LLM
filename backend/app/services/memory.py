"""
memory.py — Project-scoped persistent memory with incremental JSON snapshots.

How it works:
  - Each project has many sessions (chats).
  - Each session stores a `memory_snapshot` JSONB (entities, key_facts,
    decisions, code_solutions, preferences) updated after every AI reply.
  - When a NEW chat starts in a project, all snapshots from that project's
    previous sessions are merged and injected as a system prompt — instant,
    no re-summarisation needed.
  - New project = completely blank slate.
"""

import json
from typing import Any, Dict, List, Optional
from app.core.config import settings


# ── Helpers ───────────────────────────────────────────────────────────────────

EMPTY_SNAPSHOT = {
    "entities": [],
    "key_facts": [],
    "decisions": [],
    "code_solutions": [],
    "preferences": [],
}


def _merge_snapshots(snapshots: List[Dict]) -> Dict:
    """Merge multiple session memory snapshots into one unified context."""
    merged = {k: [] for k in EMPTY_SNAPSHOT}
    seen: Dict[str, set] = {k: set() for k in EMPTY_SNAPSHOT}

    for snap in snapshots:
        if not snap:
            continue
        for key in merged:
            for item in snap.get(key, []):
                if item not in seen[key]:
                    merged[key].append(item)
                    seen[key].add(item)

    return merged


def _snapshot_to_system_prompt(snapshot: Dict) -> str:
    """Convert a merged snapshot into a concise system prompt prefix."""
    lines = ["[PROJECT MEMORY — from previous chats in this project]"]

    if snapshot.get("entities"):
        lines.append("Topics/entities discussed: " + ", ".join(snapshot["entities"][:15]))
    if snapshot.get("key_facts"):
        lines.append("Key facts established:")
        for f in snapshot["key_facts"][:8]:
            lines.append(f"  • {f}")
    if snapshot.get("decisions"):
        lines.append("Decisions already made:")
        for d in snapshot["decisions"][:5]:
            lines.append(f"  • {d}")
    if snapshot.get("code_solutions"):
        lines.append("Code/solutions already provided:")
        for c in snapshot["code_solutions"][:5]:
            lines.append(f"  • {c}")
    if snapshot.get("preferences"):
        lines.append("User preferences: " + "; ".join(snapshot["preferences"][:5]))

    if len(lines) == 1:
        return ""  # nothing useful in snapshot

    return "\n".join(lines)


# ── MemoryManager ─────────────────────────────────────────────────────────────

class MemoryManager:
    """
    Project-scoped memory: projects → sessions → messages.
    Snapshots are updated after each AI reply via update_memory_snapshot().
    """

    def __init__(self):
        self._supabase: Any = None
        if settings.SUPABASE_URL and settings.SUPABASE_KEY:
            try:
                from supabase import create_client
                self._supabase = create_client(
                    settings.SUPABASE_URL,
                    settings.SUPABASE_KEY,
                )
                print("[MemoryManager] Supabase connected successfully")
            except Exception as e:
                print(f"[MemoryManager] WARNING: Supabase connection failed: {e}")
                print("[MemoryManager] Running in-memory mode (data won't persist)")

    # ── Projects ──────────────────────────────────────────────────────────────

    def create_project(
        self,
        user_id: str,
        name: str,
        description: str = "",
    ) -> Dict[str, Any]:
        if not self._supabase:
            return {}
        try:
            res = self._supabase.table("projects").insert({
                "user_id": user_id,
                "name": name,
                "description": description,
            }).execute()
            return res.data[0] if res.data else {}
        except Exception as e:
            print(f"[MemoryManager] create_project error: {e}")
            return {}

    def get_user_projects(self, user_id: str) -> List[Dict[str, Any]]:
        if not self._supabase:
            return []
        try:
            res = self._supabase.table("projects").select("*").eq(
                "user_id", user_id
            ).order("created_at", desc=True).execute()
            return res.data or []
        except Exception as e:
            print(f"[MemoryManager] get_user_projects error: {e}")
            return []

    def delete_project(self, project_id: str) -> bool:
        if not self._supabase:
            return False
        try:
            self._supabase.table("projects").delete().eq("id", project_id).execute()
            return True
        except Exception as e:
            print(f"[MemoryManager] delete_project error: {e}")
            return False

    # ── Sessions ──────────────────────────────────────────────────────────────

    def create_session(
        self,
        user_id: str,
        title: str = "New Chat",
        project_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        if not self._supabase:
            return {}
        try:
            res = self._supabase.table("sessions").insert({
                "user_id": user_id,
                "project_id": project_id,
                "title": title,
            }).execute()
            return res.data[0] if res.data else {}
        except Exception as e:
            print(f"[MemoryManager] create_session error: {e}")
            return {}

    def get_project_sessions(self, project_id: str) -> List[Dict[str, Any]]:
        """All sessions for a project (shown in sidebar)."""
        if not self._supabase:
            return []
        try:
            res = self._supabase.table("sessions").select(
                "id, user_id, project_id, title, created_at, updated_at"
            ).eq("project_id", project_id).order("updated_at", desc=True).execute()
            return res.data or []
        except Exception as e:
            print(f"[MemoryManager] get_project_sessions error: {e}")
            return []

    def get_user_sessions(self, user_id: str) -> List[Dict[str, Any]]:
        """All sessions for a user across projects (legacy compat)."""
        if not self._supabase:
            return []
        try:
            res = self._supabase.table("sessions").select(
                "id, user_id, project_id, title, created_at, updated_at"
            ).eq("user_id", user_id).order("updated_at", desc=True).execute()
            return res.data or []
        except Exception as e:
            print(f"[MemoryManager] get_user_sessions error: {e}")
            return []

    def delete_session(self, session_id: str) -> bool:
        if not self._supabase:
            return False
        try:
            self._supabase.table("sessions").delete().eq("id", session_id).execute()
            return True
        except Exception as e:
            print(f"[MemoryManager] delete_session error: {e}")
            return False

    # ── Messages ──────────────────────────────────────────────────────────────

    def _ensure_session(self, session_id: str, project_id: str, user_id: str) -> None:
        """Create session row if it doesn't exist yet."""
        if not self._supabase:
            return
        try:
            res = self._supabase.table("sessions").select("id").eq(
                "id", session_id
            ).execute()
            if not res.data:
                self._supabase.table("sessions").insert({
                    "id": session_id,
                    "user_id": user_id,
                    "project_id": project_id,
                    "title": "New Chat",
                }).execute()
        except Exception as e:
            print(f"[MemoryManager] _ensure_session error: {e}")

    def get_history(self, session_id: str) -> List[Dict[str, str]]:
        """Fetch full message history for a session."""
        if not self._supabase:
            return []
        try:
            res = self._supabase.table("messages").select("*").eq(
                "session_id", session_id
            ).order("created_at").execute()
            return [
                {"role": m["role"], "content": m["content"]}
                for m in (res.data or [])
                if m["role"] in ("user", "assistant")
            ]
        except Exception as e:
            print(f"[MemoryManager] get_history error: {e}")
            return []

    def add_message(
        self,
        session_id: str,
        role: str,
        content: str,
        project_id: str = "",
        agent_type: Optional[str] = None,
        model_used: Optional[str] = None,
        user_id: str = "default_user",
    ) -> None:
        if not self._supabase:
            return
        try:
            self._ensure_session(session_id, project_id, user_id)
            self._supabase.table("messages").insert({
                "session_id": session_id,
                "role": role,
                "content": content,
                "agent_type": agent_type,
                "model_used": model_used,
            }).execute()
        except Exception as e:
            print(f"[MemoryManager] add_message error: {e}")

    # ── Project memory injection ───────────────────────────────────────────────

    def get_project_context_prompt(
        self, project_id: str, exclude_session_id: Optional[str] = None
    ) -> str:
        """
        Merge memory_snapshots from all previous sessions in the project
        (excluding the current one) and return as a system prompt string.
        Returns empty string if no useful context.
        """
        if not self._supabase:
            return ""
        try:
            query = self._supabase.table("sessions").select(
                "id, memory_snapshot"
            ).eq("project_id", project_id)
            if exclude_session_id:
                query = query.neq("id", exclude_session_id)
            res = query.execute()

            snapshots = [
                row["memory_snapshot"]
                for row in (res.data or [])
                if row.get("memory_snapshot")
            ]
            merged = _merge_snapshots(snapshots)
            return _snapshot_to_system_prompt(merged)
        except Exception as e:
            print(f"[MemoryManager] get_project_context_prompt error: {e}")
            return ""

    def update_memory_snapshot(
        self,
        session_id: str,
        user_message: str,
        assistant_message: str,
        agent_type: str,
    ) -> None:
        """
        After each AI reply, call a lightweight Groq extraction to update
        the session's memory_snapshot with new entities/facts/decisions.
        Runs synchronously but is fire-and-forget from routes.py (no await).
        """
        if not self._supabase:
            return
        try:
            # Fetch current snapshot
            res = self._supabase.table("sessions").select(
                "memory_snapshot"
            ).eq("id", session_id).execute()
            current = (res.data[0].get("memory_snapshot") or {}) if res.data else {}

            # Use Groq to extract new structured knowledge
            from app.core.config import settings
            if not settings.GROQ_API_KEY:
                return

            from groq import Groq
            client = Groq(api_key=settings.GROQ_API_KEY)

            extraction_prompt = f"""Extract structured memory from this chat exchange. 
Return ONLY valid JSON (no markdown, no explanation):
{{
  "entities": ["list of tech names, tools, languages, project names mentioned"],
  "key_facts": ["list of factual statements established, max 3"],
  "decisions": ["list of decisions or choices the user made, max 3"],
  "code_solutions": ["brief description of code/solutions provided, max 3"],
  "preferences": ["user style/preference hints, max 2"]
}}

User said: {user_message[:400]}
Assistant replied: {assistant_message[:400]}"""

            resp = client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[{"role": "user", "content": extraction_prompt}],
                temperature=0,
                max_tokens=400,
            )
            raw = resp.choices[0].message.content.strip()

            # Strip markdown code fences if present
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
            new_facts = json.loads(raw)

            # Merge with current snapshot
            merged = _merge_snapshots([current, new_facts])

            # Cap list sizes to keep the snapshot lean
            for key in merged:
                merged[key] = merged[key][:20]

            self._supabase.table("sessions").update({
                "memory_snapshot": merged
            }).eq("id", session_id).execute()

        except Exception as e:
            # Non-critical — snapshot update failure should never break chat
            print(f"[MemoryManager] update_memory_snapshot error (non-fatal): {e}")

// useSessions is no longer used by App.tsx (replaced by per-project session loading).
// Kept as a utility hook for legacy compatibility.
import { useState, useCallback } from 'react';
import { api } from '../api/client';
import type { Session } from '../types';

export function useSessions(projectId: string) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async (): Promise<void> => {
    if (!projectId) return;
    try {
      setLoading(true);
      const data = await api.getProjectSessions(projectId);
      setSessions(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  return { sessions, loading, error, loadSessions };
}

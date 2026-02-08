import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';
import type { Session, UseSessionsReturn } from '../types';

export function useSessions(userId: string = 'default_user'): UseSessionsReturn {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadSessions = useCallback(async (): Promise<void> => {
    try {
      setLoading(true);
      const data = await api.getSessions(userId);
      setSessions(data);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const createSession = async (title?: string): Promise<Session> => {
    try {
      const newSession = await api.createSession(userId, title);
      setSessions(prev => [newSession, ...prev]);
      return newSession;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      throw err;
    }
  };

  return {
    sessions,
    loading,
    error,
    loadSessions,
    createSession
  };
}

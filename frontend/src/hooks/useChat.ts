import { useState, useCallback, useEffect } from 'react';
import { api } from '../api/client';
import type { Message, UseChatReturn } from '../types';

export function useChat(sessionId: string, projectId: string): UseChatReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Load history when sessionId changes
  useEffect(() => {
    const loadHistory = async () => {
      if (!sessionId) { setMessages([]); return; }
      try {
        const history = await api.getHistory(sessionId);
        if (history && history.length > 0) {
          const formatted: Message[] = history
            .filter((m: any) => m.role === 'user' || m.role === 'assistant')
            .map((m: any) => ({
              role: m.role as 'user' | 'assistant',
              content: m.content,
              agent: m.agent_type,
              model: m.model_used,
              timestamp: new Date(m.created_at || Date.now()),
            }));
          setMessages(formatted);
        } else {
          setMessages([]);
        }
      } catch {
        setMessages([]);
      }
    };
    loadHistory();
  }, [sessionId]);

  const sendMessage = useCallback(async (content: string): Promise<void> => {
    if (!content.trim() || !projectId) return;

    const userMessage: Message = { role: 'user', content, timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setLoading(true);
    setError(null);

    try {
      const response = await api.chat(sessionId, projectId, content);
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.response,
        agent: response.agent_used,
        model: response.model,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      setMessages(prev => [...prev, {
        role: 'error',
        content: `Error: ${errorMessage}. Please try again.`,
        timestamp: new Date(),
      }]);
    } finally {
      setLoading(false);
    }
  }, [sessionId, projectId]);

  const clearMessages = useCallback(() => setMessages([]), []);

  return { messages, loading, error, sendMessage, clearMessages };
}

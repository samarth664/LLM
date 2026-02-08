import { useState, useCallback, useEffect } from 'react';
import { api } from '../api/client';
import type { Message, UseChatReturn } from '../types';

export function useChat(sessionId: string): UseChatReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Load history when sessionId changes
  useEffect(() => {
    const loadHistory = async () => {
      try {
        const history = await api.getHistory(sessionId);
        if (history && history.length > 0) {
          const formattedMessages: Message[] = history.map((msg: { role: string; content: string }) => ({
            role: msg.role as 'user' | 'assistant',
            content: msg.content,
            timestamp: new Date()
          }));
          setMessages(formattedMessages);
        } else {
          setMessages([]);
        }
      } catch (err) {
        // Session might not exist yet, start fresh
        setMessages([]);
      }
    };

    loadHistory();
  }, [sessionId]);

  const sendMessage = useCallback(async (content: string): Promise<void> => {
    if (!content.trim()) return;

    const userMessage: Message = { role: 'user', content, timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setLoading(true);
    setError(null);

    try {
      const response = await api.chat(sessionId, content);

      const assistantMessage: Message = {
        role: 'assistant',
        content: response.response,
        agent: response.agent_used,
        model: response.model,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMessage);
      setMessages(prev => [...prev, {
        role: 'error',
        content: 'Failed to get response. Please try again.',
        timestamp: new Date()
      }]);
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  const clearMessages = useCallback((): void => {
    setMessages([]);
  }, []);

  return {
    messages,
    loading,
    error,
    sendMessage,
    clearMessages
  };
}

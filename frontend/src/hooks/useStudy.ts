import { useState, useCallback } from 'react';
import { api } from '../api/client';
import type { StudyDocument, StudyUploadResponse, StudyResponse, QuizResponse, SummaryResponse, UseStudyReturn } from '../types';

export function useStudy(sessionId: string, userId: string = 'default_user'): UseStudyReturn {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadDocuments = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);
    try {
      const docs = await api.getDocuments(userId);
      setDocuments(docs);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load documents';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const uploadDocument = useCallback(async (file: File): Promise<StudyUploadResponse | null> => {
    setUploading(true);
    setError(null);
    try {
      const result = await api.uploadDocument(file, userId, sessionId);
      await loadDocuments();
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to upload document';
      setError(errorMessage);
      return null;
    } finally {
      setUploading(false);
    }
  }, [userId, sessionId, loadDocuments]);

  const deleteDocument = useCallback(async (documentId: string): Promise<boolean> => {
    setError(null);
    try {
      await api.deleteDocument(documentId, userId);
      await loadDocuments();
      return true;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to delete document';
      setError(errorMessage);
      return false;
    }
  }, [userId, loadDocuments]);

  const studyChat = useCallback(async (message: string, topic?: string): Promise<StudyResponse | null> => {
    setError(null);
    try {
      return await api.studyChat(sessionId, message, userId, topic);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
      setError(errorMessage);
      return null;
    }
  }, [sessionId, userId]);

  const generateQuiz = useCallback(async (topic: string, numQuestions: number = 5): Promise<QuizResponse | null> => {
    setError(null);
    try {
      return await api.generateQuiz(topic, userId, numQuestions);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate quiz';
      setError(errorMessage);
      return null;
    }
  }, [userId]);

  const summarizeTopic = useCallback(async (topic: string): Promise<SummaryResponse | null> => {
    setError(null);
    try {
      return await api.summarizeTopic(topic, userId);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate summary';
      setError(errorMessage);
      return null;
    }
  }, [userId]);

  return {
    documents,
    loading,
    uploading,
    error,
    loadDocuments,
    uploadDocument,
    deleteDocument,
    studyChat,
    generateQuiz,
    summarizeTopic
  };
}

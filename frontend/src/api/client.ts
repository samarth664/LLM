import type { ChatResponse, Session, Message, StudyDocument, StudyUploadResponse, StudyResponse, QuizResponse, SummaryResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export const api = {
  async chat(sessionId: string, message: string, userId: string = 'default_user'): Promise<ChatResponse> {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId,
        message,
        user_id: userId
      })
    });

    if (!response.ok) {
      throw new Error('Failed to send message');
    }

    return response.json();
  },

  async getSessions(userId: string): Promise<Session[]> {
    const response = await fetch(`${API_BASE_URL}/sessions/${userId}`);

    if (!response.ok) {
      throw new Error('Failed to fetch sessions');
    }

    return response.json();
  },

  async getHistory(sessionId: string): Promise<Message[]> {
    const response = await fetch(`${API_BASE_URL}/history/${sessionId}`);

    if (!response.ok) {
      throw new Error('Failed to fetch history');
    }

    return response.json();
  },

  async createSession(userId: string, title: string = 'New Chat'): Promise<Session> {
    const response = await fetch(`${API_BASE_URL}/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_id: userId, title })
    });

    if (!response.ok) {
      throw new Error('Failed to create session');
    }

    return response.json();
  },

  async deleteSession(sessionId: string): Promise<boolean> {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error('Failed to delete session');
    }

    return true;
  },

  // Study Feature APIs
  async uploadDocument(file: File, userId: string = 'default_user', sessionId?: string): Promise<StudyUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_id', userId);
    if (sessionId) {
      formData.append('session_id', sessionId);
    }

    const response = await fetch(`${API_BASE_URL}/study/upload`, {
      method: 'POST',
      body: formData
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Upload failed' }));
      throw new Error(error.detail || 'Failed to upload document');
    }

    return response.json();
  },

  async getDocuments(userId: string): Promise<StudyDocument[]> {
    const response = await fetch(`${API_BASE_URL}/study/documents/${userId}`);

    if (!response.ok) {
      throw new Error('Failed to fetch documents');
    }

    return response.json();
  },

  async deleteDocument(documentId: string, userId: string = 'default_user'): Promise<boolean> {
    const response = await fetch(`${API_BASE_URL}/study/documents/${documentId}?user_id=${userId}`, {
      method: 'DELETE'
    });

    if (!response.ok) {
      throw new Error('Failed to delete document');
    }

    return true;
  },

  async studyChat(sessionId: string, message: string, userId: string = 'default_user', topic?: string): Promise<StudyResponse> {
    const response = await fetch(`${API_BASE_URL}/study/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId,
        message,
        user_id: userId,
        topic
      })
    });

    if (!response.ok) {
      throw new Error('Failed to send study message');
    }

    return response.json();
  },

  async generateQuiz(topic: string, userId: string = 'default_user', numQuestions: number = 5): Promise<QuizResponse> {
    const response = await fetch(`${API_BASE_URL}/study/quiz`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topic,
        user_id: userId,
        num_questions: numQuestions
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Quiz generation failed' }));
      throw new Error(error.detail || 'Failed to generate quiz');
    }

    return response.json();
  },

  async summarizeTopic(topic: string, userId: string = 'default_user'): Promise<SummaryResponse> {
    const response = await fetch(`${API_BASE_URL}/study/summarize`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        topic,
        user_id: userId
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Summary generation failed' }));
      throw new Error(error.detail || 'Failed to generate summary');
    }

    return response.json();
  }
};

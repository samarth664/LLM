import type { ChatResponse, Session, Message, Project, ProjectDocument, UploadResponse } from '../types';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export const api = {
  // ── Projects ──────────────────────────────────────────────────────────────
  async getProjects(userId: string = 'default_user'): Promise<Project[]> {
    const res = await fetch(`${API_BASE_URL}/projects/${userId}`);
    if (!res.ok) throw new Error('Failed to fetch projects');
    return res.json();
  },

  async createProject(userId: string, name: string, description: string = ''): Promise<Project> {
    const res = await fetch(`${API_BASE_URL}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, name, description }),
    });
    if (!res.ok) throw new Error('Failed to create project');
    return res.json();
  },

  async deleteProject(projectId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE_URL}/projects/${projectId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete project');
    return true;
  },

  // ── Sessions ──────────────────────────────────────────────────────────────
  async getProjectSessions(projectId: string): Promise<Session[]> {
    const res = await fetch(`${API_BASE_URL}/projects/${projectId}/sessions`);
    if (!res.ok) throw new Error('Failed to fetch sessions');
    return res.json();
  },

  async deleteSession(sessionId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE_URL}/sessions/${sessionId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete session');
    return true;
  },

  // ── Chat ──────────────────────────────────────────────────────────────────
  async chat(
    sessionId: string,
    projectId: string,
    message: string,
    userId: string = 'default_user'
  ): Promise<ChatResponse> {
    const res = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId, project_id: projectId, message, user_id: userId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Chat failed' }));
      throw new Error(err.detail || 'Failed to send message');
    }
    return res.json();
  },

  async getHistory(sessionId: string): Promise<Message[]> {
    const res = await fetch(`${API_BASE_URL}/history/${sessionId}`);
    if (!res.ok) throw new Error('Failed to fetch history');
    return res.json();
  },

  // ── RAG / Documents ───────────────────────────────────────────────────────
  async uploadDocument(file: File, projectId: string, userId: string = 'default_user'): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('user_id', userId);
    const res = await fetch(`${API_BASE_URL}/rag/upload/${projectId}`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
      throw new Error(err.detail || 'Upload failed');
    }
    return res.json();
  },

  async getDocuments(projectId: string): Promise<ProjectDocument[]> {
    const res = await fetch(`${API_BASE_URL}/rag/documents/${projectId}`);
    if (!res.ok) throw new Error('Failed to fetch documents');
    return res.json();
  },

  async deleteDocument(documentId: string, projectId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE_URL}/rag/documents/${documentId}?project_id=${projectId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete document');
    return true;
  },
};

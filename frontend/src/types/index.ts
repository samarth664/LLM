// API Response Types
export interface ChatResponse {
  response: string;
  agent_used: string;
  session_id: string;
  model: string;
}

// Project Types
export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string;
  created_at: string;
}

export interface Session {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

// Message Types
export type MessageRole = 'user' | 'assistant' | 'error';

export interface Message {
  role: MessageRole;
  content: string;
  timestamp?: Date;
  agent?: string;
  model?: string;
}

// Document / RAG Types
export interface ProjectDocument {
  id: string;
  project_id: string;
  filename: string;
  file_type: string;
  created_at: string;
}

export interface UploadResponse {
  document_id: string;
  filename: string;
  chunk_count: number;
  status: string;
}

// Hook Return Types
export interface UseChatReturn {
  messages: Message[];
  loading: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  clearMessages: () => void;
}

// Component Props
export interface HeaderProps {
  onNewChat: () => void;
  onToggleSidebar: () => void;
}

export interface SidebarProps {
  projects: Project[];
  currentProjectId: string;
  currentSessionId: string;
  sessions: Record<string, Session[]>;
  onProjectSelect: (projectId: string) => void;
  onSessionSelect: (sessionId: string, projectId: string) => void;
  onNewProject: (name: string, desc: string) => void;
  onNewChat: (projectId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onDeleteProject: (projectId: string) => void;
}

export interface MessageBubbleProps {
  message: Message;
}

export interface ChatInterfaceProps {
  sessionId: string;
  projectId: string;
  onNewMessage: () => void;
  onNewChat: () => void;
  onToggleSidebar: () => void;
}

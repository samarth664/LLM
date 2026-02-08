// API Response Types
export interface ChatResponse {
  response: string;
  agent_used: string;
  session_id: string;
  model?: string;
}

export interface Session {
  id: string;
  user_id: string;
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

// Hook Return Types
export interface UseChatReturn {
  messages: Message[];
  loading: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  clearMessages: () => void;
}

export interface UseSessionsReturn {
  sessions: Session[];
  loading: boolean;
  error: string | null;
  loadSessions: () => Promise<void>;
  createSession: (title?: string) => Promise<Session>;
}

// Component Props
export interface HeaderProps {
  onNewChat: () => void;
  onToggleSidebar: () => void;
}

export interface SidebarProps {
  sessions: Session[];
  currentSessionId: string;
  onSessionSelect: (sessionId: string) => void;
  onNewChat: () => void;
  onDeleteSession: (sessionId: string) => void;
  studyMode: boolean;
  onToggleStudyMode: () => void;
}

export interface MessageBubbleProps {
  message: Message;
}

export interface ChatInterfaceProps {
  sessionId: string;
  onNewMessage: () => void;
  onNewChat: () => void;
  onToggleSidebar: () => void;
  studyMode?: boolean;
}

// Study Feature Types
export interface StudyDocument {
  id: string;
  user_id: string;
  filename: string;
  file_type: string;
  created_at: string;
  metadata?: Record<string, unknown>;
}

export interface StudyUploadResponse {
  document_id: string;
  filename: string;
  chunk_count: number;
  status: string;
}

export interface StudyResponse {
  response: string;
  agent: string;
  model: string;
  has_context: boolean;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

export interface QuizResponse {
  topic: string;
  questions: QuizQuestion[];
}

export interface SummaryResponse {
  topic: string;
  summary: string;
}

export interface StudyContext {
  id: string;
  user_id: string;
  topic: string;
  summary: string;
  key_concepts: string[];
  weak_areas: string[];
  last_studied: string;
}

export interface UseStudyReturn {
  documents: StudyDocument[];
  loading: boolean;
  uploading: boolean;
  error: string | null;
  loadDocuments: () => Promise<void>;
  uploadDocument: (file: File) => Promise<StudyUploadResponse | null>;
  deleteDocument: (documentId: string) => Promise<boolean>;
  studyChat: (message: string, topic?: string) => Promise<StudyResponse | null>;
  generateQuiz: (topic: string, numQuestions?: number) => Promise<QuizResponse | null>;
  summarizeTopic: (topic: string) => Promise<SummaryResponse | null>;
}

export interface StudyPanelProps {
  sessionId: string;
  onNewMessage: () => void;
  onNewChat: () => void;
  onToggleSidebar: () => void;
}

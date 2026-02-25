-- ============================================================
-- Universal Memory Agent — Complete Database Schema (v2)
-- Run this FRESH in Supabase SQL Editor (drop & recreate)
-- ============================================================

-- Enable pgvector extension for RAG
CREATE EXTENSION IF NOT EXISTS vector;


-- ============================================================
-- PROJECTS TABLE
-- Top-level container. Each project has its own isolated
-- memory, chats, and uploaded documents.
-- ============================================================
CREATE TABLE IF NOT EXISTS projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     TEXT NOT NULL,
  name        TEXT NOT NULL,
  description TEXT DEFAULT '',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);


-- ============================================================
-- SESSIONS TABLE (Chats within a Project)
-- memory_snapshot: incremental JSON extracted after each
-- assistant reply — entities, decisions, facts, code solutions.
-- When a new chat starts in the same project, snapshots from
-- all previous sessions are merged and injected as context.
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         TEXT NOT NULL,
  project_id      UUID REFERENCES projects(id) ON DELETE CASCADE,
  title           TEXT DEFAULT 'New Chat',
  memory_snapshot JSONB DEFAULT '{
    "entities": [],
    "key_facts": [],
    "decisions": [],
    "code_solutions": [],
    "preferences": []
  }',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user    ON sessions(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_project ON sessions(project_id, updated_at DESC);


-- ============================================================
-- MESSAGES TABLE (Permanent Per-Session Memory)
-- agent_type: CODER | RESEARCHER | VERIFIER
-- model_used: llama-3.3-70b | gemini-2.5-flash — shown as
-- badge in the UI on every AI message.
-- ============================================================
CREATE TABLE IF NOT EXISTS messages (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content    TEXT NOT NULL,
  agent_type TEXT,
  model_used TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_messages_session ON messages(session_id, created_at);


-- ============================================================
-- API KEYS TABLE (Key Rotation & Load Balancing)
-- ============================================================
CREATE TABLE IF NOT EXISTS api_keys (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider    TEXT NOT NULL CHECK (provider IN ('openai', 'anthropic', 'groq')),
  api_key     TEXT NOT NULL,
  is_active   BOOLEAN DEFAULT TRUE,
  usage_count INT DEFAULT 0,
  rate_limit  INT DEFAULT 10000,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys(provider, is_active, usage_count);


-- ============================================================
-- DOCUMENTS TABLE (Uploaded files, scoped to a Project)
-- ============================================================
CREATE TABLE IF NOT EXISTS documents (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    TEXT NOT NULL,
  project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
  filename   TEXT NOT NULL,
  file_type  TEXT NOT NULL,   -- pdf | txt | md | docx
  content    TEXT,            -- raw extracted text
  metadata   JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_documents_user    ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_project ON documents(project_id);


-- ============================================================
-- DOCUMENT CHUNKS TABLE (Vector embeddings for RAG)
-- Uses all-MiniLM-L6-v2 (384-dim, free & fast)
-- Scoped by project_id for strict isolation.
-- ============================================================
CREATE TABLE IF NOT EXISTS document_chunks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content     TEXT NOT NULL,
  embedding   vector(384),
  token_count INTEGER,
  metadata    JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_project  ON document_chunks(project_id);
CREATE INDEX IF NOT EXISTS idx_chunks_user     ON document_chunks(user_id);

-- IVFFlat vector index for cosine similarity search
CREATE INDEX IF NOT EXISTS idx_chunks_embedding ON document_chunks
  USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);


-- ============================================================
-- FUNCTION: update updated_at timestamp on sessions
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER update_sessions_updated_at
  BEFORE UPDATE ON sessions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();


-- ============================================================
-- FUNCTION: search_chunks — project-scoped vector search
-- Uses project_id (NOT user_id) for strict RAG isolation:
-- documents from Project A can never leak into Project B.
-- ============================================================
CREATE OR REPLACE FUNCTION search_chunks(
  query_embedding  vector(384),
  match_project_id UUID,
  match_count      INT   DEFAULT 5,
  match_threshold  FLOAT DEFAULT 0.5
)
RETURNS TABLE (
  id          UUID,
  document_id UUID,
  content     TEXT,
  similarity  FLOAT,
  metadata    JSONB
)
LANGUAGE plpgsql AS $$
BEGIN
  RETURN QUERY
  SELECT
    dc.id,
    dc.document_id,
    dc.content,
    1 - (dc.embedding <=> query_embedding) AS similarity,
    dc.metadata
  FROM document_chunks dc
  WHERE dc.project_id = match_project_id
    AND 1 - (dc.embedding <=> query_embedding) > match_threshold
  ORDER BY dc.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;


-- ============================================================
-- FUNCTION: Auto-update session title from first user message
-- ============================================================
CREATE OR REPLACE FUNCTION update_session_title()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role = 'user' THEN
    UPDATE sessions
    SET title      = LEFT(NEW.content, 60),
        updated_at = NOW()
    WHERE id = NEW.session_id
      AND title = 'New Chat';
  END IF;
  UPDATE sessions SET updated_at = NOW() WHERE id = NEW.session_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_session_title ON messages;
CREATE TRIGGER trigger_update_session_title
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION update_session_title();

-- RAG Extension for Universal Memory Agent
-- Run this in Supabase SQL Editor AFTER the initial seed.sql

-- ======================
-- Enable pgvector extension
-- ======================
CREATE EXTENSION IF NOT EXISTS vector;

-- ======================
-- Documents Table (uploaded syllabi, notes, etc.)
-- ======================
CREATE TABLE IF NOT EXISTS documents (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    session_id UUID REFERENCES sessions(id) ON DELETE SET NULL,
    filename TEXT NOT NULL,
    file_type TEXT NOT NULL,  -- pdf, txt, docx, md
    content TEXT,  -- Raw text content
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ======================
-- Document Chunks Table (for RAG retrieval)
-- ======================
CREATE TABLE IF NOT EXISTS document_chunks (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding vector(384),  -- Using 384-dim for all-MiniLM-L6-v2 (free, fast)
    token_count INTEGER,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ======================
-- Study Context Table (persistent context per user/topic)
-- ======================
CREATE TABLE IF NOT EXISTS study_contexts (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    topic TEXT NOT NULL,  -- e.g., "Physics 101", "Data Structures"
    summary TEXT,  -- AI-generated summary of learning progress
    key_concepts JSONB DEFAULT '[]',  -- Important concepts identified
    weak_areas JSONB DEFAULT '[]',  -- Areas needing more study
    last_studied TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, topic)
);

-- ======================
-- Indexes for fast retrieval
-- ======================
CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
CREATE INDEX IF NOT EXISTS idx_chunks_document ON document_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_chunks_user ON document_chunks(user_id);
CREATE INDEX IF NOT EXISTS idx_study_contexts_user ON study_contexts(user_id);

-- ======================
-- Vector similarity search index (IVFFlat for speed)
-- ======================
CREATE INDEX IF NOT EXISTS idx_chunks_embedding ON document_chunks
USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);

-- ======================
-- Function: Search similar chunks
-- ======================
CREATE OR REPLACE FUNCTION search_chunks(
    query_embedding vector(384),
    match_user_id TEXT,
    match_count INT DEFAULT 5,
    match_threshold FLOAT DEFAULT 0.7
)
RETURNS TABLE (
    id UUID,
    document_id UUID,
    content TEXT,
    similarity FLOAT,
    metadata JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT
        dc.id,
        dc.document_id,
        dc.content,
        1 - (dc.embedding <=> query_embedding) AS similarity,
        dc.metadata
    FROM document_chunks dc
    WHERE dc.user_id = match_user_id
        AND 1 - (dc.embedding <=> query_embedding) > match_threshold
    ORDER BY dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ======================
-- Function: Update session title based on first message
-- ======================
CREATE OR REPLACE FUNCTION update_session_title()
RETURNS TRIGGER AS $$
BEGIN
    -- Only update if this is the first user message in the session
    IF NEW.role = 'user' THEN
        UPDATE sessions
        SET title = LEFT(NEW.content, 50),
            updated_at = NOW()
        WHERE id = NEW.session_id
        AND title = 'New Chat';
    END IF;

    -- Always update session's updated_at
    UPDATE sessions SET updated_at = NOW() WHERE id = NEW.session_id;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for auto-updating session title
DROP TRIGGER IF EXISTS trigger_update_session_title ON messages;
CREATE TRIGGER trigger_update_session_title
    AFTER INSERT ON messages
    FOR EACH ROW
    EXECUTE FUNCTION update_session_title();

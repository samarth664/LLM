-- Seed Data for Universal Memory Agent System (FREE TIER)
-- Run this in Supabase SQL Editor after creating the schema

-- ======================
-- API Keys Table Schema
-- ======================
CREATE TABLE IF NOT EXISTS api_keys (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    provider TEXT NOT NULL,
    api_key TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    usage_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ======================
-- Sessions Table Schema
-- ======================
CREATE TABLE IF NOT EXISTS sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT DEFAULT 'New Chat',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ======================
-- Messages Table Schema
-- ======================
CREATE TABLE IF NOT EXISTS messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id UUID REFERENCES sessions(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'error')),
    content TEXT NOT NULL,
    agent_type TEXT,
    model_used TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_provider ON api_keys(provider);

-- ======================
-- Sample API Keys (OPTIONAL - Replace with your real keys)
-- Only needed if you want database key rotation
-- ======================
-- INSERT INTO api_keys (provider, api_key, is_active) VALUES
--   ('groq', 'gsk_your-groq-key-1', TRUE),
--   ('groq', 'gsk_your-groq-key-2', TRUE),  -- Add multiple for rotation
--   ('google', 'your-google-key', TRUE);

-- ======================
-- Default Session for Testing
-- ======================
INSERT INTO sessions (id, user_id, title) VALUES
  ('00000000-0000-0000-0000-000000000001', 'default_user', 'Welcome Chat')
ON CONFLICT (id) DO NOTHING;

-- Add welcome message
INSERT INTO messages (session_id, role, content, agent_type, model_used) VALUES
  ('00000000-0000-0000-0000-000000000001', 'assistant',
   'Hello! I''m your Universal Memory Agent powered by FREE AI models. I can help you with:

• **Coding** (Llama 3.1 70B via Groq)
• **Research** (Gemini 1.5 Flash via Google)
• **Verification** (Llama 3.1 8B via Groq)

How can I assist you today?',
   'SYSTEM', 'system')
ON CONFLICT DO NOTHING;

-- ======================
-- Enable Row Level Security (Optional but recommended)
-- ======================
-- ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

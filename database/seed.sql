-- Seed Data for Universal Memory Agent System
-- Replace with your actual API keys

-- Insert sample API keys (REPLACE WITH YOUR REAL KEYS!)
INSERT INTO api_keys (provider, api_key, is_active) VALUES
  ('openai', 'sk-your-openai-key-here', TRUE),
  ('anthropic', 'sk-ant-your-anthropic-key-here', TRUE),
  ('groq', 'gsk_your-groq-key-here', TRUE);

-- Create a default session for testing
INSERT INTO sessions (id, user_id, title) VALUES
  ('00000000-0000-0000-0000-000000000001', 'default_user', 'Welcome Chat');

-- Add welcome message
INSERT INTO messages (session_id, role, content) VALUES
  ('00000000-0000-0000-0000-000000000001', 'assistant', 
   'Hello! I''m your Universal Memory Agent. I can help you with coding, research, and verification tasks. How can I assist you today?');

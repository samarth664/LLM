# Universal Memory Agent System

Multi-agent LLM orchestration with persistent memory and intelligent routing.

## Features

- 🤖 Multi-agent system (Supervisor, Coder, Researcher, Verifier)
- 💾 Persistent conversation memory with Supabase
- 🔑 Intelligent API key rotation and management
- ⚡ Fast responses with Groq for verification
- 🎨 Modern React UI with real-time updates

## Quick Start

### Prerequisites
- Python 3.9+
- Node.js 18+
- Supabase account

### Setup

1. Clone the repository
```bash
git clone https://github.com/yourusername/universal-memory-agent.git
cd universal-memory-agent
```

2. Setup Supabase
- Create a new project at supabase.com
- Run `database/schema.sql` in SQL Editor
- Run `database/seed.sql` to add sample API keys

3. Configure environment variables
```bash
cp .env.example .env
# Edit .env with your Supabase credentials
```

4. Start Backend
```bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

5. Start Frontend
```bash
cd frontend
npm install
npm run dev
```

Visit http://localhost:5173

## Architecture

```
User → React UI → FastAPI → LangGraph Orchestrator → LLM Providers
                      ↓
                  Supabase (Memory + Keys)
```

## API Endpoints

- `POST /api/chat` - Send message and get response
- `GET /api/sessions/{user_id}` - Get user's chat sessions
- `GET /api/history/{session_id}` - Get conversation history
- `POST /api/sessions` - Create new session

## License

MIT

import { MessageSquare, Trash2 } from 'lucide-react'
import { formatTimestamp } from '../utils/formatting'

export default function Sidebar({ 
  sessions, 
  currentSessionId, 
  onSessionSelect, 
  onNewChat 
}) {
  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col">
      <div className="p-4 border-b border-gray-800">
        <button
          onClick={onNewChat}
          className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
        >
          + New Chat
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto scrollbar-hide">
        <div className="p-4 space-y-2">
          {sessions.length === 0 ? (
            <p className="text-gray-400 text-sm text-center py-8">
              No conversations yet
            </p>
          ) : (
            sessions.map((session) => (
              <button
                key={session.id}
                onClick={() => onSessionSelect(session.id)}
                className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                  currentSessionId === session.id
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-300 hover:bg-gray-800'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <MessageSquare className="w-4 h-4 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{session.title}</p>
                    <p className="text-xs text-gray-400">
                      {formatTimestamp(session.updated_at)}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
      
      <div className="p-4 border-t border-gray-800">
        <div className="text-xs text-gray-400">
          <p>Powered by OpenAI, Anthropic & Groq</p>
          <p className="mt-1">v1.0.0</p>
        </div>
      </div>
    </aside>
  )
}

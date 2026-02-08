import { MessageSquare, BookOpen, Trash2 } from 'lucide-react';
import { formatTimestamp } from '../utils/formatting';
import type { SidebarProps } from '../types';

export default function Sidebar({
  sessions,
  currentSessionId,
  onSessionSelect,
  onNewChat,
  onDeleteSession,
  studyMode,
  onToggleStudyMode
}: SidebarProps) {
  const handleDelete = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (confirm('Delete this chat?')) {
      onDeleteSession(sessionId);
    }
  };

  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col">
      <div className="p-4 border-b border-gray-800 space-y-3">
        <button
          onClick={onNewChat}
          className="w-full px-4 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
        >
          + New Chat
        </button>

        {/* Study Mode Toggle */}
        <button
          onClick={onToggleStudyMode}
          className={`w-full px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center space-x-2 text-white ${
            studyMode
              ? 'bg-purple-600 hover:bg-purple-700'
              : 'bg-gray-700 hover:bg-gray-600'
          }`}
        >
          <BookOpen className="w-5 h-5" />
          <span>{studyMode ? 'Exit Study Mode' : 'Study Mode'}</span>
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
              <div
                key={session.id}
                className={`group relative w-full text-left px-4 py-3 rounded-lg transition-colors cursor-pointer ${
                  currentSessionId === session.id
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-300 hover:bg-gray-800'
                }`}
                onClick={() => onSessionSelect(session.id)}
              >
                <div className="flex items-start space-x-3">
                  <MessageSquare className="w-4 h-4 mt-1 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{session.title}</p>
                    <p className="text-xs text-gray-400">
                      {formatTimestamp(session.updated_at)}
                    </p>
                  </div>
                  <button
                    onClick={(e) => handleDelete(e, session.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-700 rounded transition-opacity"
                  >
                    <Trash2 className="w-4 h-4 text-gray-400 hover:text-red-400" />
                  </button>
                </div>
              </div>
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
  );
}

import { Menu, Plus } from 'lucide-react';
import type { HeaderProps } from '../types';

export default function Header({ onNewChat, onToggleSidebar }: HeaderProps) {
  return (
    <header className="bg-white border-b px-6 py-4 flex items-center justify-between">
      <div className="flex items-center space-x-4">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 hover:bg-gray-100 rounded-lg"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-xl font-bold text-gray-900">
            Universal Memory Agent
          </h1>
          <p className="text-sm text-gray-500">
            Multi-Agent AI Assistant
          </p>
        </div>
      </div>

      <button
        onClick={onNewChat}
        className="flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
      >
        <Plus className="w-4 h-4" />
        <span>New Chat</span>
      </button>
    </header>
  );
}

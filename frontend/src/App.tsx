import { useState } from 'react';
import ChatInterface from './components/ChatInterface';
import StudyPanel from './components/StudyPanel';
import Sidebar from './components/Sidebar';
import { useSessions } from './hooks/useSessions';
import { api } from './api/client';

function App() {
  const [currentSessionId, setCurrentSessionId] = useState<string>(crypto.randomUUID());
  const [studyMode, setStudyMode] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const { sessions, loadSessions } = useSessions();

  const handleToggleSidebar = (): void => {
    setSidebarOpen(prev => !prev);
  };

  const handleNewChat = (): void => {
    const newSessionId = crypto.randomUUID();
    setCurrentSessionId(newSessionId);
  };

  const handleNewMessage = (): void => {
    loadSessions();
  };

  const handleToggleStudyMode = (): void => {
    setStudyMode(prev => !prev);
  };

  const handleDeleteSession = async (sessionId: string): Promise<void> => {
    try {
      await api.deleteSession(sessionId);
      loadSessions();
      // If we deleted the current session, start a new one
      if (sessionId === currentSessionId) {
        handleNewChat();
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {sidebarOpen && (
        <Sidebar
          sessions={sessions}
          currentSessionId={currentSessionId}
          onSessionSelect={setCurrentSessionId}
          onNewChat={handleNewChat}
          onDeleteSession={handleDeleteSession}
          studyMode={studyMode}
          onToggleStudyMode={handleToggleStudyMode}
        />
      )}
      {studyMode ? (
        <StudyPanel
          sessionId={currentSessionId}
          onNewMessage={handleNewMessage}
          onNewChat={handleNewChat}
          onToggleSidebar={handleToggleSidebar}
        />
      ) : (
        <ChatInterface
          sessionId={currentSessionId}
          onNewMessage={handleNewMessage}
          onNewChat={handleNewChat}
          onToggleSidebar={handleToggleSidebar}
        />
      )}
    </div>
  );
}

export default App;

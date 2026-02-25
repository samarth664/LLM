import { useState, useEffect, useCallback } from 'react';
import ChatInterface from './components/ChatInterface';
import Sidebar from './components/Sidebar';
import { api } from './api/client';
import type { Project, Session } from './types';

const USER_ID = 'default_user';

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [sessions, setSessions] = useState<Record<string, Session[]>>({});
  const [currentProjectId, setCurrentProjectId] = useState<string>('');
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);

  // ── Load projects on mount ──────────────────────────────────────────────
  const loadProjects = useCallback(async () => {
    try {
      const ps = await api.getProjects(USER_ID);
      setProjects(ps);

      // Auto-select the first project
      if (ps.length > 0 && !currentProjectId) {
        const firstId = ps[0].id;
        setCurrentProjectId(firstId);
        await loadSessionsForProject(firstId);
      }
    } catch (err) {
      console.error('Failed to load projects:', err);
    }
  }, [currentProjectId]);

  useEffect(() => {
    loadProjects();
  }, []);

  // ── Load sessions for a project ─────────────────────────────────────────
  const loadSessionsForProject = async (projectId: string) => {
    try {
      const sess = await api.getProjectSessions(projectId);
      setSessions(prev => ({ ...prev, [projectId]: sess }));
    } catch (err) {
      console.error('Failed to load sessions:', err);
    }
  };

  // ── Project actions ─────────────────────────────────────────────────────
  const handleNewProject = async (name: string, desc: string) => {
    try {
      const project = await api.createProject(USER_ID, name, desc);
      setProjects(prev => [project, ...prev]);
      setCurrentProjectId(project.id);
      setSessions(prev => ({ ...prev, [project.id]: [] }));
      setCurrentSessionId(crypto.randomUUID());
    } catch (err) {
      console.error('Failed to create project:', err);
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      await api.deleteProject(projectId);
      const remaining = projects.filter(p => p.id !== projectId);
      setProjects(remaining);
      setSessions(prev => { const n = { ...prev }; delete n[projectId]; return n; });
      if (currentProjectId === projectId) {
        const next = remaining[0];
        if (next) {
          setCurrentProjectId(next.id);
          await loadSessionsForProject(next.id);
        } else {
          setCurrentProjectId('');
          setCurrentSessionId('');
        }
      }
    } catch (err) {
      console.error('Failed to delete project:', err);
    }
  };

  // ── Session actions ─────────────────────────────────────────────────────
  const handleNewChat = async (projectId?: string) => {
    const pid = projectId || currentProjectId;
    if (!pid) return;
    setCurrentProjectId(pid);
    if (!sessions[pid]) await loadSessionsForProject(pid);
    setCurrentSessionId(crypto.randomUUID());
  };

  const handleSessionSelect = async (sessionId: string, projectId: string) => {
    setCurrentProjectId(projectId);
    setCurrentSessionId(sessionId);
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await api.deleteSession(sessionId);
      // Refresh sessions for all projects
      for (const pid of Object.keys(sessions)) {
        await loadSessionsForProject(pid);
      }
      if (sessionId === currentSessionId) {
        setCurrentSessionId(crypto.randomUUID());
      }
    } catch (err) {
      console.error('Failed to delete session:', err);
    }
  };

  const handleNewMessage = async () => {
    if (currentProjectId) {
      await loadSessionsForProject(currentProjectId);
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {sidebarOpen && (
        <Sidebar
          projects={projects}
          currentProjectId={currentProjectId}
          currentSessionId={currentSessionId}
          sessions={sessions}
          onProjectSelect={async (pid) => {
            setCurrentProjectId(pid);
            if (!sessions[pid]) await loadSessionsForProject(pid);
            setCurrentSessionId(crypto.randomUUID());
          }}
          onSessionSelect={(sid, pid) => handleSessionSelect(sid, pid)}
          onNewProject={handleNewProject}
          onNewChat={handleNewChat}
          onDeleteSession={handleDeleteSession}
          onDeleteProject={handleDeleteProject}
        />
      )}
      <ChatInterface
        sessionId={currentSessionId}
        projectId={currentProjectId}
        onNewMessage={handleNewMessage}
        onNewChat={() => handleNewChat()}
        onToggleSidebar={() => setSidebarOpen(prev => !prev)}
      />
    </div>
  );
}

export default App;

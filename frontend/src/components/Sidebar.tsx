import { useState } from 'react';
import { MessageSquare, Trash2, ChevronDown, ChevronRight, Plus, FolderOpen, Folder } from 'lucide-react';
import type { SidebarProps } from '../types';

export default function Sidebar({
  projects,
  currentProjectId,
  currentSessionId,
  sessions,
  onProjectSelect,
  onSessionSelect,
  onNewProject,
  onNewChat,
  onDeleteSession,
  onDeleteProject,
}: SidebarProps) {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(
    new Set([currentProjectId])
  );
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');

  const toggleProject = (projectId: string) => {
    setExpandedProjects(prev => {
      const next = new Set(prev);
      next.has(projectId) ? next.delete(projectId) : next.add(projectId);
      return next;
    });
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    onNewProject(newProjectName.trim(), newProjectDesc.trim());
    setNewProjectName('');
    setNewProjectDesc('');
    setShowNewProjectForm(false);
  };

  const handleDeleteSession = (e: React.MouseEvent, sessionId: string) => {
    e.stopPropagation();
    if (confirm('Delete this chat?')) onDeleteSession(sessionId);
  };

  const handleDeleteProject = (e: React.MouseEvent, projectId: string) => {
    e.stopPropagation();
    if (confirm('Delete this project and ALL its chats?')) onDeleteProject(projectId);
  };

  return (
    <aside className="w-64 bg-gray-900 text-white flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-gray-800">
        <button
          onClick={() => setShowNewProjectForm(v => !v)}
          className="w-full px-4 py-2.5 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 text-sm"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>

        {showNewProjectForm && (
          <form onSubmit={handleCreateProject} className="mt-3 space-y-2">
            <input
              autoFocus
              type="text"
              placeholder="Project name *"
              value={newProjectName}
              onChange={e => setNewProjectName(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 text-white text-sm rounded-lg border border-gray-700 focus:outline-none focus:border-blue-500 placeholder-gray-500"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newProjectDesc}
              onChange={e => setNewProjectDesc(e.target.value)}
              className="w-full px-3 py-2 bg-gray-800 text-white text-sm rounded-lg border border-gray-700 focus:outline-none focus:border-blue-500 placeholder-gray-500"
            />
            <div className="flex gap-2">
              <button type="submit" className="flex-1 py-1.5 bg-blue-600 hover:bg-blue-700 rounded text-sm transition-colors">
                Create
              </button>
              <button type="button" onClick={() => setShowNewProjectForm(false)} className="flex-1 py-1.5 bg-gray-700 hover:bg-gray-600 rounded text-sm transition-colors">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Project + Session Tree */}
      <div className="flex-1 overflow-y-auto py-2 scrollbar-hide">
        {projects.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-10 px-4">
            No projects yet. Create one above!
          </p>
        ) : (
          projects.map(project => {
            const isExpanded = expandedProjects.has(project.id);
            const isActive = currentProjectId === project.id;
            const projectSessions = sessions[project.id] || [];

            return (
              <div key={project.id} className="mb-1">
                {/* Project Row */}
                <div className={`group flex items-center px-3 py-2 cursor-pointer transition-colors rounded-lg mx-2 ${isActive ? 'bg-gray-800' : 'hover:bg-gray-800/60'}`}>
                  <button
                    onClick={() => toggleProject(project.id)}
                    className="flex-shrink-0 mr-1 text-gray-400 hover:text-white"
                  >
                    {isExpanded
                      ? <ChevronDown className="w-3.5 h-3.5" />
                      : <ChevronRight className="w-3.5 h-3.5" />
                    }
                  </button>

                  <button
                    className="flex items-center gap-2 flex-1 min-w-0 text-left"
                    onClick={() => { onProjectSelect(project.id); toggleProject(project.id); }}
                  >
                    {isActive
                      ? <FolderOpen className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      : <Folder className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    }
                    <span className={`text-sm font-medium truncate ${isActive ? 'text-white' : 'text-gray-300'}`}>
                      {project.name}
                    </span>
                  </button>

                  <button
                    onClick={(e) => handleDeleteProject(e, project.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-700 rounded transition-opacity flex-shrink-0"
                    title="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-gray-400 hover:text-red-400" />
                  </button>
                </div>

                {/* Session List */}
                {isExpanded && (
                  <div className="ml-5 mt-1 mb-2 space-y-0.5">
                    {/* New Chat button */}
                    <button
                      onClick={() => onNewChat(project.id)}
                      className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-blue-400 hover:text-blue-300 hover:bg-gray-800/50 rounded transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                      New Chat
                    </button>

                    {projectSessions.length === 0 ? (
                      <p className="text-xs text-gray-500 px-3 py-1">No chats yet</p>
                    ) : (
                      projectSessions.map(session => (
                        <div
                          key={session.id}
                          onClick={() => onSessionSelect(session.id, project.id)}
                          className={`group relative flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer transition-colors text-xs ${currentSessionId === session.id
                            ? 'bg-gray-700 text-white'
                            : 'text-gray-400 hover:bg-gray-800/70 hover:text-gray-200'
                            }`}
                        >
                          <MessageSquare className="w-3 h-3 flex-shrink-0" />
                          <span className="truncate flex-1">{session.title}</span>
                          <button
                            onClick={(e) => handleDeleteSession(e, session.id)}
                            className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition-opacity flex-shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div className="p-3 border-t border-gray-800">
        <div className="flex items-center gap-1.5 text-xs text-gray-500">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-orange-900/40 text-orange-300 rounded-full">⚡ Groq</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-900/40 text-blue-300 rounded-full">✨ Gemini</span>
        </div>
      </div>
    </aside>
  );
}

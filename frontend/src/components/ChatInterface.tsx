import { useState, useRef, useEffect, FormEvent, KeyboardEvent } from 'react';
import { Send, Loader2, Mic, MicOff, Paperclip, X, FileText } from 'lucide-react';
import { useChat } from '../hooks/useChat';
import MessageBubble from './MessageBubble';
import Header from './Header';
import { Orb } from './Orb';
import { api } from '../api/client';
import type { ChatInterfaceProps } from '../types';

export default function ChatInterface({
  sessionId,
  projectId,
  onNewMessage,
  onNewChat,
  onToggleSidebar,
}: ChatInterfaceProps) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<{ id?: string; name: string; uploading: boolean }[]>([]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const { messages, loading, sendMessage } = useChat(sessionId, projectId);

  // ── Reset & reload documents whenever project switches ────────────────────
  useEffect(() => {
    if (!projectId) {
      setUploadedFiles([]);
      return;
    }
    // Clear immediately so old project's files don't flash
    setUploadedFiles([]);
    api.getDocuments(projectId)
      .then(docs => {
        setUploadedFiles(docs.map(d => ({ id: d.id, name: d.filename, uploading: false })));
      })
      .catch(() => setUploadedFiles([]));
  }, [projectId]);

  // Speech recognition
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SR) {
      setSpeechSupported(true);
      recognitionRef.current = new SR();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.onresult = (e) => {
        setInput(Array.from(e.results).map(r => r[0].transcript).join(''));
      };
      recognitionRef.current.onend = () => setIsListening(false);
      recognitionRef.current.onerror = () => setIsListening(false);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const toggleListening = () => {
    if (!recognitionRef.current) return;
    if (isListening) { recognitionRef.current.stop(); setIsListening(false); }
    else { recognitionRef.current.start(); setIsListening(true); }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading || !projectId) return;
    await sendMessage(input);
    setInput('');
    onNewMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent);
    }
  };

  // File upload — add to DB then reload the project's document list
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length || !projectId) return;

    for (const file of files) {
      setUploadedFiles(prev => [...prev, { name: file.name, uploading: true }]);
      try {
        await api.uploadDocument(file, projectId);
      } catch (err) {
        console.error('Upload failed:', err);
        setUploadedFiles(prev => prev.filter(f => f.name !== file.name));
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';

    // Re-fetch the canonical list so IDs are populated and order is fresh
    try {
      const docs = await api.getDocuments(projectId);
      setUploadedFiles(docs.map(d => ({ id: d.id, name: d.filename, uploading: false })));
    } catch { /* ignore */ }
  };

  // Delete a document from DB and remove its pill
  const removeUploadedFile = async (fileEntry: { id?: string; name: string }) => {
    if (fileEntry.id && projectId) {
      try {
        await api.deleteDocument(fileEntry.id, projectId);
      } catch (err) {
        console.error('Delete failed:', err);
      }
    }
    setUploadedFiles(prev => prev.filter(f => f.name !== fileEntry.name));
  };

  const examples = [
    { title: '⚡ Write Code', desc: 'Create a Python web scraper', hint: 'Groq' },
    { title: '✨ Research', desc: 'Explain transformer architecture', hint: 'Gemini' },
    { title: '⚡ Verify', desc: 'Review this code for bugs', hint: 'Groq' },
  ];

  const noProject = !projectId;

  return (
    <div className="flex-1 flex flex-col h-screen min-w-0">
      <Header onNewChat={onNewChat} onToggleSidebar={onToggleSidebar} />

      {/* Messages */}
      <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-8">
        <div className="max-w-4xl mx-auto">
          {noProject ? (
            <div className="text-center py-20">
              <div className="flex justify-center mb-6">
                <Orb hue={240} isAnimating={false} hoverIntensity={0.3} rotateOnHover />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Select or create a project</h2>
              <p className="text-gray-500">Use the sidebar to create a project, then start chatting.</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-16">
              <div className="flex justify-center mb-6">
                <Orb hue={240} isAnimating={loading} hoverIntensity={0.5} rotateOnHover />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">How can I help you today?</h2>
              <p className="text-gray-500 mb-2">
                Routing between <span className="font-semibold text-orange-500">⚡ Groq</span> and{' '}
                <span className="font-semibold text-indigo-500">✨ Gemini</span> automatically.
              </p>
              <p className="text-xs text-gray-400 mb-8">📎 Attach files to give agents project context</p>
              <div className="grid md:grid-cols-3 gap-4 mt-4 max-w-2xl mx-auto">
                {examples.map((ex, i) => (
                  <button
                    key={i}
                    onClick={() => setInput(ex.desc)}
                    className="p-4 bg-white rounded-xl border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all text-left"
                  >
                    <p className="font-semibold text-gray-900 mb-1">{ex.title}</p>
                    <p className="text-sm text-gray-500">{ex.desc}</p>
                    <p className="text-xs text-gray-400 mt-1">→ {ex.hint}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, i) => <MessageBubble key={i} message={msg} />)}
              {loading && (
                <div className="flex justify-start mb-4">
                  <div className="bg-white rounded-2xl px-6 py-4 border border-gray-200 shadow-sm">
                    <div className="flex items-center space-x-2 text-gray-500">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Routing to best agent…</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Uploaded files pills */}
      {uploadedFiles.length > 0 && (
        <div className="bg-white border-t px-6 pt-3 pb-0 flex flex-wrap gap-2">
          {uploadedFiles.map(f => (
            <div key={f.name} className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 border border-indigo-200 rounded-full text-xs text-indigo-700">
              {f.uploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <FileText className="w-3 h-3" />}
              <span className="max-w-[140px] truncate">{f.name}</span>
              {!f.uploading && (
                <button onClick={() => removeUploadedFile(f)} className="hover:text-red-500 transition-colors">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Input Area */}
      <div className="bg-white border-t px-6 py-4">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
          <div className="flex items-end space-x-2">
            {/* Attach file */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.txt,.md,.docx"
              multiple
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={!projectId}
              className="p-3 rounded-xl bg-gray-100 text-gray-500 hover:bg-indigo-100 hover:text-indigo-600 disabled:opacity-40 transition-colors"
              title="Attach documents (PDF, TXT, MD)"
            >
              <Paperclip className="w-5 h-5" />
            </button>

            {/* Voice */}
            {speechSupported && (
              <button
                type="button"
                onClick={toggleListening}
                className={`p-3 rounded-xl transition-colors ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
              >
                {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}

            {/* Text input */}
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  noProject
                    ? 'Select a project first…'
                    : isListening
                      ? 'Listening…'
                      : 'Ask anything… (Shift+Enter for new line)'
                }
                rows={1}
                disabled={loading || noProject}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none disabled:opacity-50"
                style={{ minHeight: '48px', maxHeight: '200px' }}
              />
            </div>

            {/* Send */}
            <button
              type="submit"
              disabled={!input.trim() || loading || noProject}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              <span>Send</span>
            </button>
          </div>

          <p className="text-xs text-gray-400 mt-2 text-center">
            ⚡ Groq · Llama 3.3 &nbsp;+&nbsp; ✨ Gemini · 2.5 Flash &nbsp;·&nbsp; Universal Memory Agent
          </p>
        </form>
      </div>
    </div>
  );
}

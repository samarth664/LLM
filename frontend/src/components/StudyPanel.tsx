import { useState, useRef, useEffect, FormEvent, KeyboardEvent, ChangeEvent } from 'react';
import { Send, Loader2, Upload, FileText, Trash2, BookOpen, HelpCircle, FileQuestion, X, Mic, MicOff } from 'lucide-react';
import { useStudy } from '../hooks/useStudy';
import MessageBubble from './MessageBubble';
import Header from './Header';
import { Orb } from './Orb';
import type { StudyPanelProps, Message, QuizQuestion } from '../types';

type StudyTab = 'chat' | 'documents' | 'quiz' | 'summary';

export default function StudyPanel({ sessionId, onNewMessage, onNewChat, onToggleSidebar }: StudyPanelProps) {
  const [input, setInput] = useState<string>('');
  const [activeTab, setActiveTab] = useState<StudyTab>('chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [quizTopic, setQuizTopic] = useState<string>('');
  const [summaryTopic, setSummaryTopic] = useState<string>('');
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [quizSubmitted, setQuizSubmitted] = useState<boolean>(false);
  const [summaryContent, setSummaryContent] = useState<string>('');
  const [quizLoading, setQuizLoading] = useState<boolean>(false);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(false);
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Check for speech recognition support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map(result => result[0].transcript)
          .join('');
        setInput(transcript);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const {
    documents,
    loading,
    uploading,
    error,
    loadDocuments,
    uploadDocument,
    deleteDocument,
    studyChat,
    generateQuiz,
    summarizeTopic
  } = useStudy(sessionId);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  const scrollToBottom = (): void => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = e.target.files?.[0];
    if (!file) return;

    const result = await uploadDocument(file);
    if (result) {
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `Successfully uploaded "${result.filename}". Created ${result.chunk_count} searchable chunks. You can now ask questions about this document!`,
        agent: 'Study Agent',
        timestamp: new Date()
      }]);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!input.trim() || chatLoading) return;

    const userMessage: Message = { role: 'user', content: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMessage]);
    setChatLoading(true);

    const response = await studyChat(input);

    if (response) {
      const assistantMessage: Message = {
        role: 'assistant',
        content: response.response,
        agent: response.agent,
        model: response.model,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, assistantMessage]);
    } else {
      setMessages(prev => [...prev, {
        role: 'error',
        content: error || 'Failed to get response. Make sure you have uploaded study materials.',
        timestamp: new Date()
      }]);
    }

    setInput('');
    setChatLoading(false);
    onNewMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent<HTMLFormElement>);
    }
  };

  const handleGenerateQuiz = async (): Promise<void> => {
    if (!quizTopic.trim()) return;
    setQuizLoading(true);
    setQuizQuestions([]);
    setQuizAnswers({});
    setQuizSubmitted(false);

    const result = await generateQuiz(quizTopic);
    if (result && result.questions) {
      setQuizQuestions(result.questions);
    }
    setQuizLoading(false);
  };

  const handleGenerateSummary = async (): Promise<void> => {
    if (!summaryTopic.trim()) return;
    setSummaryLoading(true);
    setSummaryContent('');

    const result = await summarizeTopic(summaryTopic);
    if (result && result.summary) {
      setSummaryContent(result.summary);
    }
    setSummaryLoading(false);
  };

  const handleQuizAnswer = (questionIndex: number, answer: string): void => {
    setQuizAnswers(prev => ({ ...prev, [questionIndex]: answer }));
  };

  const handleDeleteDoc = async (docId: string): Promise<void> => {
    await deleteDocument(docId);
  };

  const tabs: { id: StudyTab; label: string; icon: React.ReactNode }[] = [
    { id: 'chat', label: 'Study Chat', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'documents', label: 'Documents', icon: <FileText className="w-4 h-4" /> },
    { id: 'quiz', label: 'Quiz', icon: <HelpCircle className="w-4 h-4" /> },
    { id: 'summary', label: 'Summary', icon: <FileQuestion className="w-4 h-4" /> }
  ];

  return (
    <div className="flex-1 flex flex-col h-screen">
      <Header onNewChat={onNewChat} onToggleSidebar={onToggleSidebar} />

      {/* Study Mode Banner */}
      <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-4 py-2">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <BookOpen className="w-5 h-5" />
            <span className="font-medium">Study Mode</span>
            <span className="text-purple-200 text-sm">- Learn from your uploaded materials</span>
          </div>
          <span className="text-sm text-purple-200">{documents.length} document(s) uploaded</span>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white border-b">
        <div className="max-w-4xl mx-auto flex">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-6 py-3 border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-purple-600 text-purple-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-8">
        <div className="max-w-4xl mx-auto">

          {/* Chat Tab */}
          {activeTab === 'chat' && (
            <>
              {messages.length === 0 ? (
                <div className="text-center py-16">
                  <div className="flex justify-center mb-6">
                    <Orb hue={280} isAnimating={chatLoading} hoverIntensity={0.5} rotateOnHover={true} />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900 mb-2">
                    Study with your materials
                  </h2>
                  <p className="text-gray-600 mb-4">
                    Ask questions about your uploaded documents. I'll find relevant content and help you learn.
                  </p>
                  {documents.length === 0 && (
                    <p className="text-amber-600 text-sm">
                      No documents uploaded yet. Go to the Documents tab to upload study materials.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {messages.map((msg, idx) => (
                    <MessageBubble key={idx} message={msg} />
                  ))}
                  {chatLoading && (
                    <div className="flex justify-start mb-4">
                      <div className="flex items-center space-x-4">
                        <Orb hue={280} isAnimating={true} forceHoverState={true} />
                        <div className="bg-white rounded-2xl px-6 py-4 border border-gray-200 shadow-sm">
                          <div className="flex items-center space-x-2 text-gray-600">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span className="text-sm">Searching your materials...</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
              <div ref={messagesEndRef} />
            </>
          )}

          {/* Documents Tab */}
          {activeTab === 'documents' && (
            <div className="space-y-6">
              {/* Upload Area */}
              <div className="bg-white rounded-xl border-2 border-dashed border-gray-300 p-8 text-center hover:border-purple-400 transition-colors">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileUpload}
                  accept=".pdf,.txt,.md,.docx"
                  className="hidden"
                  disabled={uploading}
                />
                <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Upload Study Materials</h3>
                <p className="text-gray-600 mb-4">Supports PDF, TXT, MD, and DOCX files</p>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
                >
                  {uploading ? (
                    <span className="flex items-center space-x-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading...</span>
                    </span>
                  ) : (
                    'Choose File'
                  )}
                </button>
              </div>

              {/* Documents List */}
              <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h3 className="font-medium text-gray-900">Your Documents</h3>
                </div>
                {loading ? (
                  <div className="p-8 text-center text-gray-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Loading documents...
                  </div>
                ) : documents.length === 0 ? (
                  <div className="p-8 text-center text-gray-500">
                    No documents uploaded yet. Upload your first document above.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {documents.map(doc => (
                      <div key={doc.id} className="px-6 py-4 flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <FileText className="w-5 h-5 text-purple-600" />
                          <div>
                            <p className="font-medium text-gray-900">{doc.filename}</p>
                            <p className="text-sm text-gray-500">
                              {doc.file_type.toUpperCase()} - {new Date(doc.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Quiz Tab */}
          {activeTab === 'quiz' && (
            <div className="space-y-6">
              {/* Quiz Generator */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Generate Quiz</h3>
                <div className="flex space-x-4">
                  <input
                    type="text"
                    value={quizTopic}
                    onChange={(e) => setQuizTopic(e.target.value)}
                    placeholder="Enter a topic to quiz yourself on..."
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    onClick={handleGenerateQuiz}
                    disabled={!quizTopic.trim() || quizLoading}
                    className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
                  >
                    {quizLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      'Generate'
                    )}
                  </button>
                </div>
              </div>

              {/* Quiz Questions */}
              {quizQuestions.length > 0 && (
                <div className="space-y-4">
                  {quizQuestions.map((q, idx) => (
                    <div key={idx} className="bg-white rounded-xl border border-gray-200 p-6">
                      <p className="font-medium text-gray-900 mb-4">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="space-y-2">
                        {q.options.map((option, optIdx) => {
                          const isSelected = quizAnswers[idx] === option;
                          const isCorrect = option === q.correct_answer;
                          let optionStyle = 'border-gray-200 hover:border-purple-400';
                          if (quizSubmitted) {
                            if (isCorrect) optionStyle = 'border-green-500 bg-green-50';
                            else if (isSelected && !isCorrect) optionStyle = 'border-red-500 bg-red-50';
                          } else if (isSelected) {
                            optionStyle = 'border-purple-500 bg-purple-50';
                          }
                          return (
                            <button
                              key={optIdx}
                              onClick={() => !quizSubmitted && handleQuizAnswer(idx, option)}
                              disabled={quizSubmitted}
                              className={`w-full text-left px-4 py-3 border rounded-lg transition-colors ${optionStyle}`}
                            >
                              {option}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                          <p className="text-sm text-blue-800">
                            <strong>Explanation:</strong> {q.explanation}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => setQuizSubmitted(true)}
                    disabled={quizSubmitted || Object.keys(quizAnswers).length !== quizQuestions.length}
                    className="w-full py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
                  >
                    {quizSubmitted ? 'Quiz Submitted' : 'Submit Answers'}
                  </button>
                  {quizSubmitted && (
                    <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
                      <p className="text-2xl font-bold text-gray-900">
                        Score: {quizQuestions.filter((q, idx) => quizAnswers[idx] === q.correct_answer).length} / {quizQuestions.length}
                      </p>
                      <button
                        onClick={() => {
                          setQuizQuestions([]);
                          setQuizAnswers({});
                          setQuizSubmitted(false);
                        }}
                        className="mt-4 text-purple-600 hover:underline"
                      >
                        Try Another Quiz
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Summary Tab */}
          {activeTab === 'summary' && (
            <div className="space-y-6">
              {/* Summary Generator */}
              <div className="bg-white rounded-xl border border-gray-200 p-6">
                <h3 className="text-lg font-medium text-gray-900 mb-4">Generate Summary</h3>
                <div className="flex space-x-4">
                  <input
                    type="text"
                    value={summaryTopic}
                    onChange={(e) => setSummaryTopic(e.target.value)}
                    placeholder="Enter a topic to summarize..."
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  />
                  <button
                    onClick={handleGenerateSummary}
                    disabled={!summaryTopic.trim() || summaryLoading}
                    className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 transition-colors"
                  >
                    {summaryLoading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      'Summarize'
                    )}
                  </button>
                </div>
              </div>

              {/* Summary Content */}
              {summaryLoading && (
                <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-purple-600" />
                  <p className="text-gray-600">Generating summary from your documents...</p>
                </div>
              )}
              {summaryContent && !summaryLoading && (
                <div className="bg-white rounded-xl border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium text-gray-900">Summary: {summaryTopic}</h3>
                    <button
                      onClick={() => setSummaryContent('')}
                      className="p-1 text-gray-400 hover:text-gray-600"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="prose prose-sm max-w-none">
                    <p className="text-gray-700 whitespace-pre-wrap">{summaryContent}</p>
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* Input Area (only for chat tab) */}
      {activeTab === 'chat' && (
        <div className="bg-white border-t px-6 py-4">
          <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
            <div className="flex items-end space-x-3">
              {/* Speech-to-Text Button */}
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleListening}
                  className={`p-3 rounded-xl transition-colors ${
                    isListening
                      ? 'bg-red-500 text-white animate-pulse'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                  title={isListening ? 'Stop listening' : 'Start voice input'}
                >
                  {isListening ? (
                    <MicOff className="w-5 h-5" />
                  ) : (
                    <Mic className="w-5 h-5" />
                  )}
                </button>
              )}
              <div className="flex-1 relative">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isListening ? 'Listening...' : 'Ask about your study materials... (Shift+Enter for new line)'}
                  rows={1}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                  style={{ minHeight: '48px', maxHeight: '200px' }}
                  disabled={chatLoading}
                />
              </div>
              <button
                type="submit"
                disabled={!input.trim() || chatLoading}
                className="px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
              >
                {chatLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5" />
                )}
                <span>Send</span>
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2 text-center">
              Study Mode - Answers grounded in your uploaded documents
            </p>
          </form>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="absolute bottom-20 left-1/2 transform -translate-x-1/2 bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded-lg">
          {error}
        </div>
      )}
    </div>
  );
}

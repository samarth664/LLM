import { useState, useRef, useEffect, FormEvent, KeyboardEvent } from 'react';
import { Send, Loader2, Mic, MicOff } from 'lucide-react';
import { useChat } from '../hooks/useChat';
import MessageBubble from './MessageBubble';
import Header from './Header';
import { Orb } from './Orb';
import type { ChatInterfaceProps } from '../types';

interface ExamplePrompt {
  title: string;
  desc: string;
}

export default function ChatInterface({ sessionId, onNewMessage, onNewChat, onToggleSidebar }: ChatInterfaceProps) {
  const [input, setInput] = useState<string>('');
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const { messages, loading, sendMessage } = useChat(sessionId);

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

  const scrollToBottom = (): void => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    await sendMessage(input);
    setInput('');
    onNewMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e as unknown as FormEvent<HTMLFormElement>);
    }
  };

  const examples: ExamplePrompt[] = [
    { title: 'Write Code', desc: 'Create a Python web scraper' },
    { title: 'Research', desc: 'Latest AI developments in 2024' },
    { title: 'Verify', desc: 'Check this code for bugs' }
  ];

  return (
    <div className="flex-1 flex flex-col h-screen">
      <Header onNewChat={onNewChat} onToggleSidebar={onToggleSidebar} />

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-8">
        <div className="max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <div className="text-center py-16">
              {/* Orb as the main visual element */}
              <div className="flex justify-center mb-6">
                <Orb
                  hue={240}
                  isAnimating={loading}
                  hoverIntensity={0.5}
                  rotateOnHover={true}
                />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                How can I help you today?
              </h2>
              <p className="text-gray-600">
                I can write code, research information, and verify accuracy.
              </p>

              <div className="grid md:grid-cols-3 gap-4 mt-8 max-w-3xl mx-auto">
                {examples.map((example, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInput(example.desc)}
                    className="p-4 bg-white rounded-xl border border-gray-200 hover:border-blue-500 hover:shadow-md transition-all text-left"
                  >
                    <p className="font-semibold text-gray-900 mb-1">{example.title}</p>
                    <p className="text-sm text-gray-600">{example.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg, idx) => (
                <MessageBubble key={idx} message={msg} />
              ))}

              {loading && (
                <div className="flex justify-start mb-4">
                  <div className="bg-white rounded-2xl px-6 py-4 border border-gray-200 shadow-sm">
                    <div className="flex items-center space-x-2 text-gray-600">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">AI is thinking...</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Area */}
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
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isListening ? 'Listening...' : 'Type your message... (Shift+Enter for new line)'}
                rows={1}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                style={{ minHeight: '48px', maxHeight: '200px' }}
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="px-6 py-3 bg-blue-500 text-white rounded-xl hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center space-x-2"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
              <span>Send</span>
            </button>
          </div>

          <p className="text-xs text-gray-500 mt-2 text-center">
            Powered by GPT-4, Claude, and Llama 3 • Session: {sessionId.slice(0, 8)}
          </p>
        </form>
      </div>
    </div>
  );
}

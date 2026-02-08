import { useState, useEffect } from 'react';
import { User, AlertCircle, Volume2, VolumeX } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { formatTimestamp } from '../utils/formatting';
import { Orb } from './Orb';
import type { MessageBubbleProps } from '../types';

export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isError = message.role === 'error';
  const [isNew, setIsNew] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Brief animation when message first appears
  useEffect(() => {
    const timer = setTimeout(() => setIsNew(false), 1500);
    return () => clearTimeout(timer);
  }, []);

  // Map agent types to hue colors
  const getAgentHue = (agent?: string): number => {
    switch (agent?.toUpperCase()) {
      case 'CODER':
        return 200; // Blue
      case 'RESEARCHER':
        return 280; // Purple
      case 'VERIFIER':
        return 140; // Green
      case 'STUDY':
        return 280; // Purple
      default:
        return 240; // Default blue
    }
  };

  const speakMessage = () => {
    if (!('speechSynthesis' in window)) return;

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    // Strip markdown for cleaner speech
    const plainText = message.content
      .replace(/[#*`_~\[\]]/g, '')
      .replace(/\n+/g, '. ');

    const utterance = new SpeechSynthesisUtterance(plainText);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.lang = 'en-US';

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Stop speaking when component unmounts
  useEffect(() => {
    return () => {
      if (isSpeaking) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSpeaking]);

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`flex max-w-3xl ${isUser ? 'flex-row-reverse' : 'flex-row'} items-start gap-3`}>
        {/* Avatar */}
        <div className="flex-shrink-0">
          {isUser ? (
            <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
          ) : isError ? (
            <div className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-white" />
            </div>
          ) : (
            <div className="w-10 h-10 flex items-center justify-center">
              <div className="orb-container orb-sm">
                <Orb
                  hue={getAgentHue(message.agent)}
                  isAnimating={isNew}
                  hoverIntensity={0.3}
                />
              </div>
            </div>
          )}
        </div>

        {/* Message Content */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
          {!isUser && message.agent && (
            <div className="text-xs text-gray-500 mb-1 px-1 flex items-center gap-2">
              <span className="font-medium">{message.agent}</span>
              {message.model && (
                <span className="text-gray-400">• {message.model}</span>
              )}
            </div>
          )}

          <div className={`group relative px-4 py-3 rounded-2xl ${
            isUser
              ? 'bg-blue-500 text-white'
              : isError
              ? 'bg-red-100 text-red-800 border border-red-200'
              : 'bg-white text-gray-900 border border-gray-200 shadow-sm'
          }`}>
            {isUser ? (
              <div className="whitespace-pre-wrap break-words">
                {message.content}
              </div>
            ) : (
              <div className="prose prose-sm max-w-none prose-p:my-2 prose-headings:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0 prose-pre:bg-gray-100 prose-pre:p-3 prose-pre:rounded-lg prose-code:bg-gray-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-sm">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            )}

            {/* TTS Button for assistant messages */}
            {!isUser && !isError && 'speechSynthesis' in window && (
              <button
                onClick={speakMessage}
                className={`absolute -right-10 top-2 p-1.5 rounded-full transition-all ${
                  isSpeaking
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-500 opacity-0 group-hover:opacity-100 hover:bg-gray-200'
                }`}
                title={isSpeaking ? 'Stop speaking' : 'Read aloud'}
              >
                {isSpeaking ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {message.timestamp && (
            <div className="text-xs text-gray-400 mt-1 px-1">
              {formatTimestamp(message.timestamp)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

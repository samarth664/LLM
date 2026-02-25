import { useState } from 'react';
import { User, AlertCircle, Volume2, VolumeX } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { formatTimestamp } from '../utils/formatting';
import { Orb } from './Orb';
import type { MessageBubbleProps } from '../types';

// ── LLM Badge config ─────────────────────────────────────────────────────────
interface BadgeConfig {
  label: string;
  icon: string;
  bg: string;
  text: string;
  border: string;
}

function getLLMBadge(model?: string, agent?: string): BadgeConfig {
  const m = (model || '').toLowerCase();
  const a = (agent || '').toLowerCase();

  if (m.includes('gemini')) {
    return {
      label: `✨ Gemini · ${m.includes('2.5') ? '2.5 Flash' : 'AI'}`,
      icon: '✨',
      bg: 'bg-indigo-500/15',
      text: 'text-indigo-300',
      border: 'border-indigo-500/40',
    };
  }
  if (m.includes('llama') || m.includes('groq') || a === 'coder' || a === 'verifier') {
    return {
      label: `⚡ Groq · Llama 3.3`,
      icon: '⚡',
      bg: 'bg-orange-500/15',
      text: 'text-orange-300',
      border: 'border-orange-500/40',
    };
  }
  return {
    label: '🤖 AI',
    icon: '🤖',
    bg: 'bg-gray-500/20',
    text: 'text-gray-400',
    border: 'border-gray-500/30',
  };
}

function getAgentHue(agent?: string): number {
  switch (agent?.toUpperCase()) {
    case 'CODER': return 200;
    case 'RESEARCHER': return 280;
    case 'VERIFIER': return 140;
    default: return 240;
  }
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isError = message.role === 'error';
  const [isNew] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const badge = !isUser && !isError ? getLLMBadge(message.model, message.agent) : null;

  const speakMessage = () => {
    if (!('speechSynthesis' in window)) return;
    if (isSpeaking) { window.speechSynthesis.cancel(); setIsSpeaking(false); return; }
    const plain = message.content.replace(/[#*`_~\[\]]/g, '').replace(/\n+/g, '. ');
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-5`}>
      <div className={`flex max-w-3xl ${isUser ? 'flex-row-reverse' : 'flex-row'} items-start gap-3`}>
        {/* Avatar */}
        <div className="flex-shrink-0">
          {isUser ? (
            <div className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center">
              <User className="w-4 h-4 text-white" />
            </div>
          ) : isError ? (
            <div className="w-9 h-9 rounded-full bg-red-500 flex items-center justify-center">
              <AlertCircle className="w-4 h-4 text-white" />
            </div>
          ) : (
            <div className="w-9 h-9 flex items-center justify-center">
              <div className="orb-container orb-sm">
                <Orb hue={getAgentHue(message.agent)} isAnimating={isNew} hoverIntensity={0.3} />
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>

          {/* LLM Badge — prominent, always shown on AI messages */}
          {badge && (
            <div className={`flex items-center gap-2 mb-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${badge.bg} ${badge.text} ${badge.border}`}>
              <span>{badge.label}</span>
              {message.agent && (
                <span className="opacity-60 font-normal border-l border-current pl-2 ml-0.5">
                  via {message.agent}
                </span>
              )}
            </div>
          )}

          {/* Bubble */}
          <div className={`group relative px-4 py-3 rounded-2xl ${isUser
              ? 'bg-blue-500 text-white rounded-tr-sm'
              : isError
                ? 'bg-red-100 text-red-800 border border-red-200'
                : 'bg-white text-gray-900 border border-gray-200 shadow-sm rounded-tl-sm'
            }`}>
            {isUser ? (
              <div className="whitespace-pre-wrap break-words text-sm">{message.content}</div>
            ) : (
              <div className="prose prose-sm max-w-none prose-p:my-2 prose-headings:my-2 prose-ul:my-2 prose-ol:my-2 prose-li:my-0 prose-pre:bg-gray-100 prose-pre:p-3 prose-pre:rounded-lg prose-code:bg-gray-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-code:text-sm">
                <ReactMarkdown>{message.content}</ReactMarkdown>
              </div>
            )}

            {/* TTS Button */}
            {!isUser && !isError && 'speechSynthesis' in window && (
              <button
                onClick={speakMessage}
                className={`absolute -right-10 top-2 p-1.5 rounded-full transition-all ${isSpeaking
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-500 opacity-0 group-hover:opacity-100 hover:bg-gray-200'
                  }`}
              >
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
          </div>

          {message.timestamp && (
            <div className="text-xs text-gray-400 mt-1 px-1">{formatTimestamp(message.timestamp)}</div>
          )}
        </div>
      </div>
    </div>
  );
}

import { Bot, User, AlertCircle } from 'lucide-react'
import { formatTimestamp } from '../utils/formatting'

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user'
  const isError = message.role === 'error'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div className={`flex max-w-3xl ${isUser ? 'flex-row-reverse' : 'flex-row'} space-x-3`}>
        {/* Avatar */}
        <div className={`flex-shrink-0 ${isUser ? 'ml-3' : 'mr-3'}`}>
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
            isUser ? 'bg-blue-500' : isError ? 'bg-red-500' : 'bg-purple-500'
          }`}>
            {isUser ? <User className="w-4 h-4 text-white" /> : 
             isError ? <AlertCircle className="w-4 h-4 text-white" /> :
             <Bot className="w-4 h-4 text-white" />}
          </div>
        </div>

        {/* Message Content */}
        <div className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
          {!isUser && message.agent && (
            <div className="text-xs text-gray-500 mb-1 px-4">
              Agent: {message.agent} {message.model && `• ${message.model}`}
            </div>
          )}
          
          <div className={`px-4 py-3 rounded-2xl ${
            isUser 
              ? 'bg-blue-500 text-white' 
              : isError 
              ? 'bg-red-100 text-red-800 border border-red-200'
              : 'bg-white text-gray-900 border border-gray-200 shadow-sm'
          }`}>
            <div className="whitespace-pre-wrap break-words">
              {message.content}
            </div>
          </div>
          
          {message.timestamp && (
            <div className="text-xs text-gray-400 mt-1 px-4">
              {formatTimestamp(message.timestamp)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

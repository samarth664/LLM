import { useState, useRef, useEffect } from 'react'
import { Send, Loader2, Bot } from 'lucide-react'
import { useChat } from '../hooks/useChat'
import MessageBubble from './MessageBubble'
import Header from './Header'

export default function ChatInterface({ sessionId, onNewMessage }) {
  const [input, setInput] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  
  const { messages, loading, sendMessage } = useChat(sessionId)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!input.trim() || loading) return

    await sendMessage(input)
    setInput('')
    onNewMessage()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit(e)
    }
  }

  return (
    <div className="flex-1 flex flex-col h-screen">
      <Header onNewChat={() => {}} onToggleSidebar={() => {}} />
      
      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto bg-gray-50 px-6 py-8">
        <div className="max-w-4xl mx-auto">
          {messages.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl mx-auto mb-4 flex items-center justify-center">
                <Bot className="w-8 h-8 text-white" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                How can I help you today?
              </h2>
              <p className="text-gray-600">
                I can write code, research information, and verify accuracy.
              </p>
              
              <div className="grid md:grid-cols-3 gap-4 mt-8 max-w-3xl mx-auto">
                {[
                  { title: 'Write Code', desc: 'Create a Python web scraper' },
                  { title: 'Research', desc: 'Latest AI developments in 2024' },
                  { title: 'Verify', desc: 'Check this code for bugs' }
                ].map((example, idx) => (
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
          <div className="flex items-end space-x-4">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type your message... (Shift+Enter for new line)"
                rows={1}
                className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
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
  )
}

import { useState } from 'react'
import ChatInterface from './components/ChatInterface'
import Sidebar from './components/Sidebar'

function App() {
  const [currentSessionId, setCurrentSessionId] = useState(crypto.randomUUID())
  const [sessions, setSessions] = useState([])

  const handleNewChat = () => {
    const newSessionId = crypto.randomUUID()
    setCurrentSessionId(newSessionId)
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar 
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSessionSelect={setCurrentSessionId}
        onNewChat={handleNewChat}
      />
      <ChatInterface 
        sessionId={currentSessionId}
        onNewMessage={() => {}}
      />
    </div>
  )
}

export default App

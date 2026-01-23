const API_BASE_URL = 'http://localhost:8000/api'

export const api = {
  async chat(sessionId, message, userId = 'default_user') {
    const response = await fetch(`${API_BASE_URL}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        session_id: sessionId,
        message,
        user_id: userId
      })
    })
    
    if (!response.ok) {
      throw new Error('Failed to send message')
    }
    
    return response.json()
  },

  async getSessions(userId) {
    const response = await fetch(`${API_BASE_URL}/sessions/${userId}`)
    
    if (!response.ok) {
      throw new Error('Failed to fetch sessions')
    }
    
    return response.json()
  },

  async getHistory(sessionId) {
    const response = await fetch(`${API_BASE_URL}/history/${sessionId}`)
    
    if (!response.ok) {
      throw new Error('Failed to fetch history')
    }
    
    return response.json()
  },

  async createSession(userId, title = 'New Chat') {
    const response = await fetch(`${API_BASE_URL}/sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ user_id: userId, title })
    })
    
    if (!response.ok) {
      throw new Error('Failed to create session')
    }
    
    return response.json()
  }
}

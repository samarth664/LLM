import { useState, useEffect } from 'react'
import { api } from '../api/client'

export function useSessions(userId = 'default_user') {
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadSessions()
  }, [userId])

  const loadSessions = async () => {
    try {
      setLoading(true)
      const data = await api.getSessions(userId)
      setSessions(data)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const createSession = async (title) => {
    try {
      const newSession = await api.createSession(userId, title)
      setSessions(prev => [newSession, ...prev])
      return newSession
    } catch (err) {
      setError(err.message)
      throw err
    }
  }

  return {
    sessions,
    loading,
    error,
    loadSessions,
    createSession
  }
}

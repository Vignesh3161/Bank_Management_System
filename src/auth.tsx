import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, refreshAccessToken, setAccessToken } from './api'
import type { User } from './types'

interface AuthState {
  user: User | null
  loading: boolean
  login: (email: string, password: string, mfaCode?: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const token = await refreshAccessToken()
        if (token && active) {
          const me = await api.me()
          if (active) setUser(me)
        }
      } catch {
        setAccessToken(null)
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  async function login(email: string, password: string, mfaCode?: string) {
    const response = await api.login(email, password, mfaCode)
    setAccessToken(response.access_token)
    setUser(response.user)
  }

  async function logout() {
    try {
      await api.logout()
    } finally {
      setAccessToken(null)
      setUser(null)
    }
  }

  const value = useMemo<AuthState>(() => ({ user, loading, login, logout }), [user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useOptionalAuth(): AuthState | null {
  return useContext(AuthContext)
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}

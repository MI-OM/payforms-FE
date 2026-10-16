/**
 * Auth context for the Platform Admin console.
 *
 * Isolated from the tenant `AuthContext` (plan §9.2): separate token storage,
 * separate login surface, separate API client. Nothing in here reads or writes
 * tenant session state.
 */

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import {
  getPlatformAccessToken,
  clearPlatformTokens,
  setPlatformTokens,
  parseTtlMs,
} from './lib/platformAuth'
import platformService from './services/platformService'
import type { PlatformUser } from './services/platformService'
import { PlatformAuthContext, usePlatformAuth } from './platformAuthContextBase'

export function PlatformAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PlatformUser | null>(null)
  const [loading, setLoading] = useState<boolean>(() => !!getPlatformAccessToken())

  const refreshUser = useCallback(async (): Promise<PlatformUser | null> => {
    if (!getPlatformAccessToken()) {
      setUser(null)
      return null
    }
    const me = await platformService.me()
    setUser(me)
    return me
  }, [])

  useEffect(() => {
    let cancelled = false
    const hydrate = async () => {
      try {
        const me = await refreshUser()
        if (!cancelled) setUser(me)
      } catch {
        // 401 after a failed refresh clears tokens inside the API client.
        if (!cancelled) {
          clearPlatformTokens()
          setUser(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    if (getPlatformAccessToken()) {
      hydrate()
    } else {
      setLoading(false)
    }
    return () => {
      cancelled = true
    }
  }, [refreshUser])

  const login = useCallback(async (email: string, password: string): Promise<PlatformUser> => {
    const response = await platformService.login(email, password)
    setPlatformTokens(response.access_token, response.refresh_token, parseTtlMs(response.expires_in))
    setUser(response.user)
    return response.user
  }, [])

  const logout = useCallback(async () => {
    try {
      await platformService.logout()
    } catch {
      // Best effort — the local session is cleared regardless.
    } finally {
      clearPlatformTokens()
      setUser(null)
    }
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, logout, refreshUser }),
    [user, loading, login, logout, refreshUser]
  )

  return <PlatformAuthContext.Provider value={value}>{children}</PlatformAuthContext.Provider>
}

/**
 * Route guard for the /platform/* tree. Sends unauthenticated visitors to the
 * platform login — never to the tenant login.
 */
export function RequirePlatformAuth({ children }: { children: ReactNode }) {
  const { user, loading } = usePlatformAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f7f9fb]">
        <div className="text-sm text-slate-500 font-headline">Loading platform console…</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/platform/login" replace />
  }

  return children as React.ReactElement
}

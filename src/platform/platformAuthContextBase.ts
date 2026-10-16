/**
 * Context + hook for platform auth, split from the provider component so the
 * component file exports components only (fast-refresh clean).
 */

import { createContext, useContext } from 'react'
import type { PlatformUser } from './services/platformService'

export interface PlatformAuthContextValue {
  user: PlatformUser | null
  /** True while the initial /me hydration is in flight. */
  loading: boolean
  login: (email: string, password: string) => Promise<PlatformUser>
  logout: () => Promise<void>
  refreshUser: () => Promise<PlatformUser | null>
}

export const PlatformAuthContext = createContext<PlatformAuthContextValue | undefined>(undefined)

export function usePlatformAuth(): PlatformAuthContextValue {
  const context = useContext(PlatformAuthContext)
  if (!context) {
    throw new Error('usePlatformAuth must be used within a PlatformAuthProvider')
  }
  return context
}

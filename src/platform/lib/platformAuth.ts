/**
 * Token storage for the Platform Admin console.
 *
 * Deliberately separate from the tenant session (`src/lib/auth.ts`): different
 * keys and its own expiry, so a platform session never collides with a tenant
 * session in the same browser tab (plan §9.2 — "own token storage").
 */

const ACCESS_TOKEN_KEY = 'pf_platform_access_token'
const REFRESH_TOKEN_KEY = 'pf_platform_refresh_token'
const TOKEN_EXPIRY_KEY = 'pf_platform_token_expiry'

// Matches PLATFORM_ACCESS_TOKEN_TTL default on the backend ('15m').
const DEFAULT_TOKEN_EXPIRY_MS = 15 * 60 * 1000

/**
 * The backend returns `expires_in` as a duration string ('15m', '7d'), not
 * seconds. Parse it into milliseconds with a safe fallback.
 */
export function parseTtlMs(ttl: string | undefined | null, fallbackMs = DEFAULT_TOKEN_EXPIRY_MS): number {
  if (!ttl || typeof ttl !== 'string') return fallbackMs
  const match = /^(\d+)\s*(s|m|h|d)?$/i.exec(ttl.trim())
  if (!match) return fallbackMs
  const value = parseInt(match[1], 10)
  const unit = (match[2] || 's').toLowerCase()
  const multipliers: Record<string, number> = { s: 1000, m: 60 * 1000, h: 60 * 60 * 1000, d: 24 * 60 * 60 * 1000 }
  return value * (multipliers[unit] || 1000)
}

export function getPlatformAccessToken(): string | null {
  const token = sessionStorage.getItem(ACCESS_TOKEN_KEY)
  if (!token) return null

  const expiry = sessionStorage.getItem(TOKEN_EXPIRY_KEY)
  if (expiry && Date.now() > parseInt(expiry, 10)) {
    clearPlatformTokens()
    return null
  }

  return token
}

export function getPlatformRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_TOKEN_KEY)
}

export function setPlatformTokens(accessToken: string, refreshToken: string, ttlMs?: number): void {
  sessionStorage.setItem(ACCESS_TOKEN_KEY, accessToken)
  sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  const expiryMs = Date.now() + (ttlMs && ttlMs > 0 ? ttlMs : DEFAULT_TOKEN_EXPIRY_MS)
  sessionStorage.setItem(TOKEN_EXPIRY_KEY, expiryMs.toString())
}

export function clearPlatformTokens(): void {
  sessionStorage.removeItem(ACCESS_TOKEN_KEY)
  sessionStorage.removeItem(REFRESH_TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_EXPIRY_KEY)
}

export function isPlatformAuthenticated(): boolean {
  return !!getPlatformAccessToken()
}

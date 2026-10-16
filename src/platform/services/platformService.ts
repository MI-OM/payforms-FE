/**
 * Dedicated API client for the Platform Admin console (`/platform/*`).
 *
 * It never imports the tenant `apiClient` or its token storage — platform auth
 * is an independent surface (separate JWT secret on the backend, separate
 * storage keys here), so a tenant session can never authenticate platform
 * calls or vice versa.
 */

import {
  getPlatformAccessToken,
  getPlatformRefreshToken,
  setPlatformTokens,
  clearPlatformTokens,
  parseTtlMs,
} from '../lib/platformAuth'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export class PlatformApiError extends Error {
  status: number
  data?: unknown

  constructor(status: number, message: string, data?: unknown) {
    super(message)
    this.name = 'PlatformApiError'
    this.status = status
    this.data = data
  }
}

interface RequestOptions extends RequestInit {
  params?: Record<string, string | number | boolean | undefined>
}

export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { params, ...fetchOptions } = options

  let url = `${API_BASE_URL}${endpoint}`
  if (params) {
    const searchParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        searchParams.append(key, String(value))
      }
    })
    const queryString = searchParams.toString()
    if (queryString) url += `?${queryString}`
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  }

  const accessToken = getPlatformAccessToken()
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      headers,
      credentials: 'include',
    })

    if (response.status === 401 && !endpoint.startsWith('/platform/auth/')) {
      const refreshed = await tryRefresh()
      if (refreshed) {
        headers['Authorization'] = `Bearer ${getPlatformAccessToken()}`
        const retryResponse = await fetch(url, { ...fetchOptions, headers, credentials: 'include' })
        return await parseResponse<T>(retryResponse)
      }
      clearPlatformTokens()
      window.location.href = '/platform/login'
      throw new PlatformApiError(401, 'Session expired. Please sign in again.')
    }

    return await parseResponse<T>(response)
  } catch (error) {
    if (error instanceof PlatformApiError) throw error
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new PlatformApiError(0, 'Cannot connect to the platform API. Check your connection.')
    }
    throw new PlatformApiError(0, 'An unexpected error occurred.')
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T

  const contentType = response.headers.get('content-type')
  let errorData: Record<string, unknown> = {}
  let data: unknown = undefined

  if (contentType?.includes('application/json')) {
    data = await response.json().catch(() => undefined)
  } else {
    const text = await response.text().catch(() => '')
    data = text || undefined
  }

  if (!response.ok) {
    errorData = (data as Record<string, unknown>) || {}
    const message =
      (errorData.message as string) ||
      (response.status === 429
        ? 'Too many attempts. Please wait a minute and try again.'
        : `Request failed (${response.status})`)
    throw new PlatformApiError(response.status, Array.isArray(message) ? message.join(', ') : message, errorData)
  }

  return data as T
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getPlatformRefreshToken()
  if (!refreshToken) return false

  try {
    const refreshResponse = await fetch(`${API_BASE_URL}/platform/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
      credentials: 'include',
    })

    if (!refreshResponse.ok) return false

    const refreshData = await refreshResponse.json()
    setPlatformTokens(
      refreshData.access_token,
      refreshData.refresh_token || refreshToken,
      parseTtlMs(refreshData.expires_in)
    )
    return true
  } catch {
    return false
  }
}

// ---------------------------------------------------------------------------
// Platform user + auth types (mirror platform_users / mapPlatformUser)
// ---------------------------------------------------------------------------

export type PlatformRole = 'SUPER' | 'SUPPORT' | 'BILLING'

export interface PlatformUser {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: PlatformRole
  is_active: boolean
  last_login_at: string | null
  created_at: string
}

export interface PlatformAuthResponse {
  access_token: string
  refresh_token: string
  /** Duration string on this surface, e.g. '15m' — not seconds. */
  expires_in: string
  user: PlatformUser
}

export const platformService = {
  async login(email: string, password: string): Promise<PlatformAuthResponse> {
    return request<PlatformAuthResponse>('/platform/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
  },

  async logout(): Promise<{ success: boolean }> {
    return request<{ success: boolean }>('/platform/auth/logout', { method: 'POST' })
  },

  async me(): Promise<PlatformUser> {
    return request<PlatformUser>('/platform/auth/me')
  },
}

export default platformService

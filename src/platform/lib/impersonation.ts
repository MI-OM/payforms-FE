/**
 * Storage for an ACTIVE impersonation session on the Platform console.
 *
 * `POST /platform/organizations/:id/impersonate` returns a short-lived TENANT
 * access token. It must never be mixed with the operator's own platform tokens
 * (see `platformAuth.ts`) — they authenticate different surfaces, with different
 * signing secrets and different lifetimes. It lives in its own `sessionStorage`
 * entry so it dies with the tab and can be revoked on its own.
 *
 * The stored session is the single source of truth for the impersonation banner:
 * once it expires or is ended, `getActiveImpersonation()` returns null and the
 * banner disappears.
 */

const STORAGE_KEY = 'pf_active_impersonation'

export interface ActiveImpersonation {
  session_id: string
  organization_id: string
  organization_name: string
  reason: string
  platform_user_email: string | null
  expires_at: string
  access_token: string
}

type Listener = () => void

const listeners = new Set<Listener>()

function notify() {
  listeners.forEach((listener) => listener())
}

/** Subscribe to impersonation changes (used by the console shell banner). */
export function subscribeImpersonation(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The session currently in use, or null. An expired session is cleared on
 * read so a stale token can never be used.
 */
/**
 * Drop the stored session WITHOUT notifying listeners. The read path calls
 * this, and reading happens during render — notifying there would set state on
 * another component mid-render.
 */
function discardStored(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // sessionStorage can be unavailable (private mode); nothing to clean up.
  }
}

/**
 * The session currently in use, or null. An expired or malformed session is
 * discarded on read so a stale token can never be handed out.
 */
export function getActiveImpersonation(): ActiveImpersonation | null {
  let raw: string | null = null
  try {
    raw = sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as ActiveImpersonation
    if (!parsed?.access_token || !parsed.session_id || !parsed.expires_at) {
      discardStored()
      return null
    }
    if (new Date(parsed.expires_at).getTime() <= Date.now()) {
      discardStored()
      return null
    }
    return parsed
  } catch {
    discardStored()
    return null
  }
}

export function setActiveImpersonation(session: ActiveImpersonation): void {
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  notify()
}

export function clearActiveImpersonation(): void {
  discardStored()
  notify()
}

/** True while this tab holds a non-expired impersonation tenant token. */
export function isImpersonating(): boolean {
  return getActiveImpersonation() !== null
}

/**
 * Revoke the active session on the platform API (best-effort) and drop the
 * local tenant token. Returns the organization id so the caller can send the
 * operator back to that org's console page.
 */
export async function revokeActiveImpersonation(
  endSession: (sessionId: string) => Promise<unknown>,
): Promise<string | null> {
  const session = getActiveImpersonation()
  const organizationId = session?.organization_id ?? null
  if (session) {
    try {
      await endSession(session.session_id)
    } catch {
      // Always clear locally so the banner and token cannot outlive the attempt.
    }
  }
  clearActiveImpersonation()
  return organizationId
}

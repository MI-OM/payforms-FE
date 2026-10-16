/**
 * Console data layer — the single swap point between mock data and the real
 * `/platform/*` API.
 *
 * Every function mirrors a backend endpoint (noted above it). While
 * `USE_PLATFORM_MOCKS` is true they resolve in-memory data with simulated
 * latency. To integrate the real API: flip the flag to false and implement the
 * marked `Real API:` line — screens never change.
 */

import type {
  Paginated,
  PlatformOrgSummary,
  OrgCounts,
  OrgStatusEvent,
  OrgStatusView,
  PlatformOrgDetail,
  PlatformUserSummary,
  PlatformUserDetail,
  PlatformAuditRecord,
  PlatformNotificationSummary,
  PlatformNotificationDetailResponse,
  ImpersonationSessionView,
  ImpersonationStartResponse,
  StartImpersonationInput,
  PlatformSettingView,
  FeatureFlagView,
  FeatureFlagOverrideView,
  FeatureFlagDetailResponse,
  ResolvedFeatureFlag,
  OrganizationStatus,
  OrgEntitlementsView,
  OrgEntitlementLimits,
  SetOrgEntitlementsInput,
  PlanCatalogItem,
} from '../types'
import { request } from './platformService'
import {
  mockOrganizations,
  mockUsers,
  mockAudit,
  mockNotifications,
  mockSessions,
  mockSettings,
  mockFlags,
  mockFlagOverrides,
  orgDetail,
  mockId,
  simulateLatency,
  OPERATOR,
  mockEntitlementOverrides,
  mockPlanLimits,
} from '../mocks/mockDb'

export const USE_PLATFORM_MOCKS = false

function paginate<T>(rows: T[], page = 1, limit = 20): Paginated<T> {
  const safePage = Math.max(1, page)
  return {
    data: rows.slice((safePage - 1) * limit, safePage * limit),
    total: rows.length,
    page: safePage,
    limit,
  }
}

// --- organizations ----------------------------------------------------------
// GET /platform/organizations · GET /platform/organizations/:id
// PATCH /platform/organizations/:id/status

export interface ListOrgsParams {
  search?: string
  status?: OrganizationStatus | ''
  plan?: string
  page?: number
  limit?: number
}

export async function listOrganizations(params: ListOrgsParams = {}): Promise<Paginated<PlatformOrgSummary>> {
  if (!USE_PLATFORM_MOCKS) {
    return request('/platform/organizations', { params: params as unknown as Record<string, string | number | boolean | undefined> })
  }
  const { search = '', status = '', plan = '', page = 1, limit = 8 } = params
  const needle = search.trim().toLowerCase()
  const rows = mockOrganizations.filter((o) => {
    const matchesSearch =
      !needle ||
      o.name.toLowerCase().includes(needle) ||
      o.email.toLowerCase().includes(needle) ||
      (o.subdomain ?? '').toLowerCase().includes(needle)
    const matchesStatus = !status || o.status === status
    const matchesPlan = !plan || o.plan === plan
    return matchesSearch && matchesStatus && matchesPlan
  })
  return simulateLatency(paginate(rows, page, limit))
}

export interface OrgDetailResponse {
  organization: PlatformOrgDetail
  status: OrgStatusView
  counts: OrgCounts
  status_events: OrgStatusEvent[]
}

export async function getOrganizationDetail(id: string): Promise<OrgDetailResponse> {
  if (!USE_PLATFORM_MOCKS) {
    return request<OrgDetailResponse>(`/platform/organizations/${id}`)
  }
  const detail = orgDetail(id)
  if (!detail) throw new Error('Organization not found')
  return simulateLatency(detail as unknown as OrgDetailResponse)
}/**
 * GET /platform/organizations/:id/status-events
 *
 * The detail response embeds the most recent events; this endpoint is the
 * paginated history for an organization that has changed status many times.
 */
export async function listOrganizationStatusEvents(
  id: string,
  params: { page?: number; limit?: number } = {}
): Promise<Paginated<OrgStatusEvent>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<OrgStatusEvent>>(`/platform/organizations/${id}/status-events`, { params })
  }
  const detail = orgDetail(id)
  if (!detail) throw new Error('Organization not found')
  const rows = [...(detail.status_events ?? [])].reverse() as unknown as OrgStatusEvent[]
  return simulateLatency(paginate(rows, params.page ?? 1, params.limit ?? 20))
}

/**
 * POST /platform/organizations/:id/notify
 *
 * Single-organization message. Functionally equivalent to composing for an
 * audience of ONE, but it is the organization-scoped route the detail screen
 * uses so the send is attributed to the organization being viewed.
 */
export async function notifyOrganization(
  id: string,
  input: { subject: string; body: string; dry_run?: boolean }
): Promise<{ notification: PlatformNotificationSummary | null; recipients?: { organization_id: string; email: string }[] }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ notification: PlatformNotificationSummary | null; recipients?: { organization_id: string; email: string }[] }>(
      `/platform/organizations/${id}/notify`,
      { method: 'POST', body: JSON.stringify(input) }
    )
  }
  const created = await composeNotification({
    audience_type: 'ALL',
    subject: input.subject,
    body: input.body,
    dry_run: input.dry_run,
  })
  return { notification: created.notification, recipients: created.recipients }
}

/**
 * POST /platform/organizations/:id/impersonate
 *
 * Returns a short-lived TENANT access token. The console must store it apart
 * from the platform tokens — this is the only way to actually enter an
 * organization, and it is time-boxed, reason-required and audited.
 */
export async function startImpersonation(
  id: string,
  input: StartImpersonationInput
): Promise<ImpersonationStartResponse> {
  if (!USE_PLATFORM_MOCKS) {
    return request<ImpersonationStartResponse>(`/platform/organizations/${id}/impersonate`, {
      method: 'POST',
      body: JSON.stringify(input),
    })
  }
  const summary = mockOrganizations.find((o) => o.id === id)
  if (!summary) throw new Error('Organization not found')
  const admin = mockUsers.find((u) => u.organization_id === id && u.role === 'ADMIN')
  if (!admin) throw new Error('Organization has no active admin to impersonate')
  const expiresAt = new Date(Date.now() + (input.duration_minutes ?? 30) * 60 * 1000).toISOString()
  const session: ImpersonationSessionView = {
    id: mockId('imp'),
    status: 'ACTIVE',
    reason: input.reason,
    platform_user_id: OPERATOR.id,
    platform_user_email: OPERATOR.email,
    organization_id: id,
    target_user_id: admin.id,
    target_user_email: admin.email,
    expires_at: expiresAt,
    ended_at: null,
    ended_by_platform_user_id: null,
    ended_by_email: null,
    metadata: null,
    created_at: new Date().toISOString(),
  }
  mockSessions.push(session)
  return simulateLatency({
    session,
    access_token: mockId('tenant-token'),
    token_type: 'Bearer',
    expires_at: expiresAt,
    organization: { id: summary.id, name: summary.name, status: summary.status },
    user: { id: admin.id, email: admin.email },
    banner: {
      impersonation: true,
      session_id: session.id,
      reason: session.reason,
      platform_user_email: OPERATOR.email,
      expires_at: expiresAt,
    },
  } as ImpersonationStartResponse)
}

export async function changeOrganizationStatus(
  id: string,
  input: { status: OrganizationStatus; reason: string; expires_at?: string | null },
): Promise<{ organization_id: string; previous_status: string; changed: boolean }> {
  if (!USE_PLATFORM_MOCKS) {
    const body: { status: OrganizationStatus; reason: string; expires_at?: string } = {
      status: input.status,
      reason: input.reason,
    }
    if (input.status === 'suspended' && input.expires_at) {
      body.expires_at = input.expires_at
    }
    return request(`/platform/organizations/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) })
  }
  const summary = mockOrganizations.find((o) => o.id === id)
  if (!summary) throw new Error('Organization not found')
  const previous = summary.stored_status
  summary.stored_status = input.status
  summary.status = input.status
  summary.suspended_until = input.status === 'suspended' ? input.expires_at ?? null : null
  summary.is_blocked = input.status !== 'active'
  return simulateLatency({ organization_id: id, previous_status: previous, changed: previous !== input.status })
}

// --- users ------------------------------------------------------------------
// GET /platform/users · GET /platform/users/:id
// PATCH /platform/users/:id/status · POST /platform/users/:id/reset-2fa

export interface ListUsersParams {
  search?: string
  organization_id?: string
  role?: 'ADMIN' | 'STAFF' | ''
  status?: 'active' | 'disabled' | ''
  page?: number
  limit?: number
}

export async function listUsers(params: ListUsersParams = {}): Promise<Paginated<PlatformUserSummary>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<PlatformUserSummary>>('/platform/users', { params: params as unknown as Record<string, string | number | boolean | undefined> })
  }
  const { search = '', organization_id = '', role = '', status = '', page = 1, limit = 8 } = params
  const needle = search.trim().toLowerCase()
  const rows = mockUsers.filter((u) => {
    const matchesSearch =
      !needle ||
      u.email.toLowerCase().includes(needle) ||
      `${u.first_name ?? ''} ${u.last_name ?? ''}`.toLowerCase().includes(needle) ||
      u.id.toLowerCase().includes(needle)
    const matchesOrg = !organization_id || u.organization_id === organization_id
    const matchesRole = !role || u.role === role
    const matchesStatus = !status || (status === 'active' ? u.is_active : !u.is_active)
    return matchesSearch && matchesOrg && matchesRole && matchesStatus
  })
  return simulateLatency(paginate(rows, page, limit))
}

export async function getUserDetail(
  id: string
): Promise<{ user: PlatformUserDetail; organization: PlatformUserSummary['organization'] }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ user: PlatformUserDetail; organization: PlatformUserSummary['organization'] }>(`/platform/users/${id}`)
  }
  const summary = mockUsers.find((u) => u.id === id)
  if (!summary) throw new Error('User not found')
  const detail: PlatformUserDetail = {
    id: summary.id,
    email: summary.email,
    first_name: summary.first_name,
    middle_name: null,
    last_name: summary.last_name,
    title: null,
    designation: null,
    role: summary.role,
    is_active: summary.is_active,
    deactivated_at: summary.deactivated_at,
    two_factor_enabled: false,
    organization_id: summary.organization_id,
    created_at: summary.created_at,
  }
  return simulateLatency({ user: detail, organization: summary.organization })
}

export async function setUserStatus(id: string, input: { is_active: boolean; reason?: string }): Promise<{ id: string; is_active: boolean }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ id: string; is_active: boolean }>(`/platform/users/${id}/status`, { method: 'PATCH', body: JSON.stringify(input) })
  }
  const summary = mockUsers.find((u) => u.id === id)
  if (!summary) throw new Error('User not found')
  summary.is_active = input.is_active
  summary.deactivated_at = input.is_active ? null : new Date().toISOString()
  return simulateLatency({ id, is_active: input.is_active })
}

export async function resetUserTwoFactor(id: string): Promise<{ id: string; two_factor_enabled: boolean }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ id: string; two_factor_enabled: boolean }>(`/platform/users/${id}/reset-2fa`, { method: 'POST' })
  }
  return simulateLatency({ id, two_factor_enabled: false })
}

// --- notifications ----------------------------------------------------------
// POST /platform/notifications · GET /platform/notifications

export async function listNotifications(params: { page?: number; limit?: number } = {}): Promise<Paginated<PlatformNotificationSummary>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<PlatformNotificationSummary>>('/platform/notifications', { params })
  }
  return simulateLatency(paginate([...mockNotifications].reverse(), params.page ?? 1, params.limit ?? 6))
}

/**
 * GET /platform/notifications/:id
 *
 * Authoritative record plus its per-recipient delivery rows — the only way to
 * see who a broadcast actually reached and who failed.
 */
export async function getNotificationDetail(
  id: string,
  params: { status?: string; page?: number; limit?: number } = {}
): Promise<PlatformNotificationDetailResponse> {
  if (!USE_PLATFORM_MOCKS) {
    return request<PlatformNotificationDetailResponse>(`/platform/notifications/${id}`, { params })
  }
  const notification = mockNotifications.find((n) => n.id === id)
  if (!notification) throw new Error('Notification not found')
  return simulateLatency({
    notification,
    deliveries: paginate([], params.page ?? 1, params.limit ?? 50),
  })
}

export interface ComposeNotificationInput {
  audience_type: 'ALL' | 'SEGMENT'
  segment?: { plan?: string; status?: OrganizationStatus } | null
  subject: string
  body: string
  dry_run?: boolean
}

export async function composeNotification(
  input: ComposeNotificationInput
): Promise<{ notification: PlatformNotificationSummary | null; recipients: { organization_id: string; email: string }[] }> {
  if (!USE_PLATFORM_MOCKS) {
    const payload: Record<string, unknown> = {
      subject: input.subject,
      body: input.body,
      audience_type: input.audience_type,
      dry_run: input.dry_run === true,
    }
    if (input.audience_type === 'SEGMENT' && input.segment) {
      payload.segment = input.segment
    }
    return request<{ notification: PlatformNotificationSummary | null; recipients: { organization_id: string; email: string }[] }>(
      '/platform/notifications',
      { method: 'POST', body: JSON.stringify(payload) },
    )
  }
  const activeAdmins = mockUsers.filter((u) => u.role === 'ADMIN' && u.is_active)
  const recipients =
    input.audience_type === 'SEGMENT'
      ? activeAdmins.filter((u) => {
          const org = mockOrganizations.find((o) => o.id === u.organization_id)
          if (!org) return false
          if (input.segment?.plan && org.plan !== input.segment.plan) return false
          if (input.segment?.status && org.status !== input.segment.status) return false
          return true
        })
      : activeAdmins

  const preview = recipients.slice(0, 30).map((r) => ({ organization_id: r.organization_id, email: r.email }))

  if (input.dry_run) {
    return simulateLatency({ notification: null, recipients: preview })
  }

  const created: PlatformNotificationSummary = {
    id: mockId('ntf'),
    subject: input.subject,
    channel: 'EMAIL',
    audience_type: input.audience_type,
    segment: input.segment ?? null,
    organization_id: null,
    status: 'sent',
    total_recipients: recipients.length,
    sent_count: recipients.length,
    failed_count: 0,
    skipped_count: 0,
    created_by_platform_user_id: OPERATOR.id,
    created_by_email: OPERATOR.email,
    metadata: null,
    created_at: new Date().toISOString(),
  }
  mockNotifications.push(created)
  return simulateLatency({ notification: created, recipients: preview })
}

// --- audit ------------------------------------------------------------------
// GET /platform/audit-logs

export async function listAuditLogs(
  params: { keyword?: string; action?: string; page?: number; limit?: number } = {}
): Promise<Paginated<PlatformAuditRecord>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<PlatformAuditRecord>>('/platform/audit-logs', { params })
  }
  const { keyword = '', action = '', page = 1, limit = 8 } = params
  const needle = keyword.trim().toLowerCase()
  const rows = [...mockAudit]
    .reverse()
    .filter((a) => {
      const matchesKeyword =
        !needle ||
        a.action.toLowerCase().includes(needle) ||
        (a.actor_email ?? '').toLowerCase().includes(needle) ||
        (a.resource_id ?? '').toLowerCase().includes(needle) ||
        a.path.toLowerCase().includes(needle)
      const matchesAction = !action || a.action === action
      return matchesKeyword && matchesAction
    })
  return simulateLatency(paginate(rows, page, limit))
}

/**
 * GET /platform/audit-logs/actions
 *
 * Distinct action values that genuinely exist in the trail. The console's
 * action filter is built from this, so it can only offer filters that match
 * real records. (It previously read the mock fixtures unconditionally, which
 * filtered real records by action names that may not exist.)
 */
export async function listAuditActions(): Promise<string[]> {
  if (!USE_PLATFORM_MOCKS) {
    const result = await request<{ actions: string[] }>('/platform/audit-logs/actions')
    return result?.actions ?? []
  }
  return [...new Set(mockAudit.map((a) => a.action))].sort()
}

/** GET /platform/audit-logs/:id — authoritative single record. */
export async function getAuditLog(id: string): Promise<PlatformAuditRecord> {
  if (!USE_PLATFORM_MOCKS) {
    return request<PlatformAuditRecord>(`/platform/audit-logs/${id}`)
  }
  const record = mockAudit.find((a) => a.id === id)
  if (!record) throw new Error('Audit record not found')
  return simulateLatency(record)
}

// --- impersonation sessions ---------------------------------------------------
// GET /platform/impersonation-sessions · POST /platform/impersonation-sessions/:id/end

export async function listImpersonationSessions(
  params: { status?: string; page?: number; limit?: number } = {}
): Promise<Paginated<ImpersonationSessionView>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<ImpersonationSessionView>>('/platform/impersonation-sessions', { params })
  }
  const { status = '', page = 1, limit = 8 } = params
  const rows = [...mockSessions]
    .reverse()
    .filter((s) => {
      const effective = s.status === 'ACTIVE' && new Date(s.expires_at) < new Date() ? 'EXPIRED' : s.status
      return !status || effective === status
    })
    .map((s) => (s.status === 'ACTIVE' && new Date(s.expires_at) < new Date() ? { ...s, status: 'EXPIRED' } : s))
  return simulateLatency(paginate(rows, page, limit))
}

/**
 * GET /platform/impersonation-sessions/:id
 *
 * Authoritative session record — used to confirm a session was really ended
 * rather than trusting the optimistic row in the list.
 */
export async function getImpersonationSession(id: string): Promise<{ session: ImpersonationSessionView }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ session: ImpersonationSessionView }>(`/platform/impersonation-sessions/${id}`)
  }
  const session = mockSessions.find((s) => s.id === id)
  if (!session) throw new Error('Session not found')
  return simulateLatency({ session })
}

export async function endImpersonationSession(id: string): Promise<{ id: string; status: string }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ id: string; status: string }>(`/platform/impersonation-sessions/${id}/end`, { method: 'POST' })
  }
  const session = mockSessions.find((s) => s.id === id)
  if (!session) throw new Error('Session not found')
  session.status = 'ENDED'
  session.ended_at = new Date().toISOString()
  session.ended_by_platform_user_id = OPERATOR.id
  session.ended_by_email = OPERATOR.email
  return simulateLatency({ id, status: 'ENDED' })
}

// --- settings + feature flags -------------------------------------------------
// GET/PUT/DELETE /platform/settings(/:key)
// GET/PUT/DELETE /platform/feature-flags(/:key) + per-org overrides

export async function listSettings(
  params: { search?: string; category?: string; page?: number; limit?: number } = {}
): Promise<Paginated<PlatformSettingView>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<PlatformSettingView>>('/platform/settings', { params })
  }
  const { search = '', category = '', page = 1, limit = 20 } = params
  const needle = search.trim().toLowerCase()
  const rows = mockSettings.filter(
    (s) =>
      (!needle || s.key.toLowerCase().includes(needle) || (s.description ?? '').toLowerCase().includes(needle)) &&
      (!category || s.category === category)
  )
  return simulateLatency(paginate(rows, page, limit))
}

export async function setSetting(
  key: string, 
  value: any,
  options?: {
    value_type?: 'string' | 'number' | 'boolean' | 'json'
    category?: string
    description?: string
    is_secret?: boolean
  }
): Promise<PlatformSettingView> {
  if (!USE_PLATFORM_MOCKS) {
    const body: any = { value }
    
    // Infer value_type if not provided
    if (options?.value_type) {
      body.value_type = options.value_type
    } else if (typeof value === 'number') {
      body.value_type = 'number'
    } else if (typeof value === 'boolean') {
      body.value_type = 'boolean'
    } else if (typeof value === 'object' && value !== null) {
      body.value_type = 'json'
    } else {
      body.value_type = 'string'
    }
    
    if (options?.category) body.category = options.category
    if (options?.description) body.description = options.description
    if (options?.is_secret !== undefined) body.is_secret = options.is_secret
    
    return request<PlatformSettingView>(`/platform/settings/${key}`, { 
      method: 'PUT', 
      body: JSON.stringify(body)
    })
  }
  const setting = mockSettings.find((s) => s.key === key)
  if (!setting) throw new Error('Setting not found')
  if (!setting.is_secret) setting.value = value
  setting.has_value = true
  setting.updated_at = new Date().toISOString()
  setting.updated_by_email = OPERATOR.email
  return simulateLatency(setting)
}

export async function listFeatureFlags(): Promise<Paginated<FeatureFlagView>> {
  if (!USE_PLATFORM_MOCKS) {
    return request<Paginated<FeatureFlagView>>('/platform/feature-flags')
  }
  return simulateLatency(paginate(mockFlags, 1, 50))
}

/**
 * PUT /platform/feature-flags/:key
 *
 * The backend responds `{ flag }`; this unwraps to the flag itself so callers
 * receive the type they are promised.
 */
export async function setFeatureFlag(key: string, enabled: boolean, description?: string): Promise<FeatureFlagView> {
  if (!USE_PLATFORM_MOCKS) {
    const body: any = { enabled }
    if (description) body.description = description
    const result = await request<{ flag: FeatureFlagView }>(`/platform/feature-flags/${key}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
    return result.flag
  }
  let flag = mockFlags.find((f) => f.key === key)
  if (!flag) {
    flag = {
      id: mockId('flag'),
      key,
      enabled,
      description: description || null,
      metadata: null,
      updated_by_platform_user_id: OPERATOR.id,
      updated_by_email: OPERATOR.email,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    mockFlags.push(flag)
  } else {
    flag.enabled = enabled
    if (description) flag.description = description
    flag.updated_at = new Date().toISOString()
  }
  return simulateLatency(flag)
}

/**
 * Overrides for one flag.
 *
 * Reads the flag DETAIL endpoint, which returns `{ flag, overrides }`. There is
 * no `GET /platform/feature-flags/:key/organizations` route on the backend —
 * the previous call was hitting a 404.
 */
export async function listFlagOverrides(flagKey: string): Promise<FeatureFlagOverrideView[]> {
  if (!USE_PLATFORM_MOCKS) {
    const detail = await getFeatureFlag(flagKey)
    return detail.overrides ?? []
  }
  return simulateLatency(mockFlagOverrides.filter((o) => o.flag_key === flagKey))
}

/**
 * GET /platform/settings/:key — single setting (the list response is
 * paginated, so a deep link to one key needs this).
 */
export async function getSetting(key: string): Promise<PlatformSettingView> {
  if (!USE_PLATFORM_MOCKS) {
    return request<PlatformSettingView>(`/platform/settings/${key}`)
  }
  const setting = mockSettings.find((s) => s.key === key)
  if (!setting) throw new Error('Setting not found')
  return simulateLatency(setting)
}

/** DELETE /platform/settings/:key — removes the row; the key falls back to its default. */
export async function deleteSetting(key: string): Promise<{ key: string; deleted: boolean }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ key: string; deleted: boolean }>(`/platform/settings/${key}`, { method: 'DELETE' })
  }
  const index = mockSettings.findIndex((s) => s.key === key)
  if (index >= 0) mockSettings.splice(index, 1)
  return simulateLatency({ key, deleted: true })
}

/** GET /platform/feature-flags/:key — flag plus every per-org override. */
export async function getFeatureFlag(key: string): Promise<FeatureFlagDetailResponse> {
  if (!USE_PLATFORM_MOCKS) {
    return request<FeatureFlagDetailResponse>(`/platform/feature-flags/${key}`)
  }
  const flag = mockFlags.find((f) => f.key === key)
  if (!flag) throw new Error('Flag not found')
  return simulateLatency({
    flag,
    overrides: mockFlagOverrides.filter((o) => o.flag_key === key),
  })
}

/**
 * GET /platform/feature-flags/:key/resolve — the EFFECTIVE value for an
 * organization (override beats global) rather than the global default.
 */
export async function resolveFeatureFlag(
  key: string,
  organizationId?: string | null
): Promise<ResolvedFeatureFlag> {
  if (!USE_PLATFORM_MOCKS) {
    return request<ResolvedFeatureFlag>(`/platform/feature-flags/${key}/resolve`, {
      params: { organization_id: organizationId ?? undefined },
    })
  }
  const flag = mockFlags.find((f) => f.key === key)
  if (!flag) return simulateLatency({ key, enabled: false, source: 'missing', organization_id: organizationId ?? null })
  if (organizationId) {
    const override = mockFlagOverrides.find((o) => o.flag_key === key && o.organization_id === organizationId)
    if (override) {
      return simulateLatency({ key, enabled: override.enabled, source: 'override', organization_id: organizationId })
    }
  }
  return simulateLatency({ key, enabled: flag.enabled, source: 'global', organization_id: organizationId ?? null })
}

/** DELETE /platform/feature-flags/:key — removing a flag also drops its overrides. */
export async function deleteFeatureFlag(key: string): Promise<{ key: string; deleted: boolean }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ key: string; deleted: boolean }>(`/platform/feature-flags/${key}`, { method: 'DELETE' })
  }
  const index = mockFlags.findIndex((f) => f.key === key)
  if (index >= 0) mockFlags.splice(index, 1)
  return simulateLatency({ key, deleted: true })
}

export async function setFlagOverride(
  flagKey: string,
  organizationId: string,
  input: { enabled: boolean; reason?: string }
): Promise<FeatureFlagOverrideView> {
  if (!USE_PLATFORM_MOCKS) {
    // Backend responds `{ override }`; unwrap it (see setFeatureFlag).
    const result = await request<{ override: FeatureFlagOverrideView }>(
      `/platform/feature-flags/${flagKey}/organizations/${organizationId}`,
      { method: 'PUT', body: JSON.stringify(input) }
    )
    return result.override
  }
  const existing = mockFlagOverrides.find((o) => o.flag_key === flagKey && o.organization_id === organizationId)
  if (existing) {
    existing.enabled = input.enabled
    existing.reason = input.reason ?? existing.reason
    return simulateLatency(existing)
  }
  const created: FeatureFlagOverrideView = {
    id: mockId('ffo'),
    flag_key: flagKey,
    organization_id: organizationId,
    enabled: input.enabled,
    reason: input.reason ?? null,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
  }
  mockFlagOverrides.push(created)
  return simulateLatency(created)
}

// --- entitlements (Module 8 — backend is LIVE) ---------------------------------
// GET/PUT/DELETE /platform/organizations/:id/entitlements

const OVERRIDE_KEYS = [
  'contacts_limit',
  'forms_limit',
  'staff_users_limit',
  'monthly_submissions_limit',
  'monthly_email_sends_limit',
  'storage_gb_limit',
] as const

const OVERRIDE_TO_METRIC: Record<(typeof OVERRIDE_KEYS)[number], keyof OrgEntitlementLimits> = {
  contacts_limit: 'contacts',
  forms_limit: 'forms',
  staff_users_limit: 'staff_users',
  monthly_submissions_limit: 'monthly_submissions',
  monthly_email_sends_limit: 'monthly_email_sends',
  storage_gb_limit: 'storage_gb',
}

function buildEntitlementsView(orgId: string): OrgEntitlementsView | null {
  const org = mockOrganizations.find((o) => o.id === orgId)
  if (!org) return null
  const plan = mockPlanLimits[org.plan] ?? mockPlanLimits.free
  const override = mockEntitlementOverrides.find((o) => o.organization_id === orgId) ?? null

  const soft = { ...plan.soft }
  const hard = { ...plan.hard }
  if (override) {
    for (const key of OVERRIDE_KEYS) {
      const value = override[key]
      if (typeof value === 'number') {
        soft[OVERRIDE_TO_METRIC[key]] = value
        hard[OVERRIDE_TO_METRIC[key]] = value
      }
    }
  }

  return {
    organization_id: orgId,
    plan: org.plan,
    plan_name: plan.name,
    overrides: override
      ? {
          contacts_limit: override.contacts_limit,
          forms_limit: override.forms_limit,
          staff_users_limit: override.staff_users_limit,
          monthly_submissions_limit: override.monthly_submissions_limit,
          monthly_email_sends_limit: override.monthly_email_sends_limit,
          storage_gb_limit: override.storage_gb_limit,
          notes: override.notes,
        }
      : null,
    effective: { soft_limits: soft, hard_limits: hard },
    set_by_email: override?.set_by_email ?? null,
    updated_at: override?.updated_at ?? null,
  }
}

export async function getOrgEntitlements(orgId: string): Promise<OrgEntitlementsView> {
  if (!USE_PLATFORM_MOCKS) {
    return request<OrgEntitlementsView>(`/platform/organizations/${orgId}/entitlements`)
  }
  const view = buildEntitlementsView(orgId)
  if (!view) throw new Error('Organization not found')
  return simulateLatency(view)
}

export async function setOrgEntitlements(orgId: string, input: SetOrgEntitlementsInput): Promise<OrgEntitlementsView> {
  if (!USE_PLATFORM_MOCKS) {
    return request<OrgEntitlementsView>(`/platform/organizations/${orgId}/entitlements`, {
      method: 'PUT',
      body: JSON.stringify(input),
    })
  }
  const org = mockOrganizations.find((o) => o.id === orgId)
  if (!org) throw new Error('Organization not found')

  if (input.plan && mockPlanLimits[input.plan]) org.plan = input.plan

  let override = mockEntitlementOverrides.find((o) => o.organization_id === orgId)
  const hasLimitChange = OVERRIDE_KEYS.some((key) => key in input)
  if (hasLimitChange) {
    if (!override) {
      override = {
        organization_id: orgId,
        contacts_limit: null,
        forms_limit: null,
        staff_users_limit: null,
        monthly_submissions_limit: null,
        monthly_email_sends_limit: null,
        storage_gb_limit: null,
        notes: null,
        set_by_email: OPERATOR.email,
        updated_at: new Date().toISOString(),
      }
      mockEntitlementOverrides.push(override)
    }
    for (const key of OVERRIDE_KEYS) {
      if (key in input) override[key] = input[key] ?? null
    }
    if ('notes' in input) override.notes = input.notes ?? null
    override.set_by_email = OPERATOR.email
    override.updated_at = new Date().toISOString()
  }

  const view = buildEntitlementsView(orgId)
  if (!view) throw new Error('Organization not found')
  return simulateLatency(view)
}

export async function clearOrgEntitlements(orgId: string): Promise<void> {
  if (!USE_PLATFORM_MOCKS) {
    await request(`/platform/organizations/${orgId}/entitlements`, { method: 'DELETE' })
    return
  }
  const index = mockEntitlementOverrides.findIndex((o) => o.organization_id === orgId)
  if (index >= 0) mockEntitlementOverrides.splice(index, 1)
  await simulateLatency(undefined, 150)
}

export async function listPlans(): Promise<{ data: PlanCatalogItem[] }> {
  if (!USE_PLATFORM_MOCKS) {
    return request<{ data: PlanCatalogItem[] }>('/platform/plans')
  }
  const data = Object.entries(mockPlanLimits).map(([tier, plan]) => ({
    tier,
    name: plan.name,
    soft_limits: plan.soft,
    hard_limits: plan.hard,
  }))
  return simulateLatency({ data })
}

export async function clearFlagOverride(flagKey: string, organizationId: string): Promise<void> {
  if (!USE_PLATFORM_MOCKS) {
    await request(`/platform/feature-flags/${flagKey}/organizations/${organizationId}`, { method: 'DELETE' })
    return
  }
  const index = mockFlagOverrides.findIndex((o) => o.flag_key === flagKey && o.organization_id === organizationId)
  if (index >= 0) mockFlagOverrides.splice(index, 1)
  await simulateLatency(undefined, 150)
}

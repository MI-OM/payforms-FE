/**
 * Types mirroring the backend's platform projections 1:1 (verified against
 * `platform-*.service.ts` on branch feature/platform-admin-dashboard). Screens
 * and the mock layer both use these, so switching to the real API changes no
 * component code.
 */

export type OrganizationStatus = 'active' | 'suspended' | 'disabled'
export type PlatformRole = 'SUPER' | 'SUPPORT' | 'BILLING'

/** `PlatformOrganizationsService.toSummary` */
export interface PlatformOrgSummary {
  id: string
  name: string
  email: string
  subdomain: string | null
  custom_domain: string | null
  plan: string
  email_verified: boolean
  status: OrganizationStatus
  stored_status: OrganizationStatus
  suspended_until: string | null
  is_blocked: boolean
  created_at: string
}

/** `PlatformOrganizationsService.toDetail` (organization slice) */
export interface PlatformOrgDetail {
  id: string
  name: string
  email: string
  email_verified: boolean
  subdomain: string | null
  custom_domain: string | null
  logo_url: string | null
  plan: string
  created_at: string
  status: OrganizationStatus
  stored_status: OrganizationStatus
  status_reason: string | null
  suspended_until: string | null
  status_changed_at: string | null
  status_changed_by: string | null
  settings: Record<string, boolean | null>
}

export interface OrgStatusView {
  organization_id: string
  status: OrganizationStatus
  stored_status: OrganizationStatus
  reason: string | null
  suspended_until: string | null
  changed_at: string | null
  changed_by: string | null
  is_blocked: boolean
}

export interface OrgCounts {
  users: number
  contacts: number
  forms: number
  submissions: number
  payments: number
}

/** `OrganizationStatusEvent` entity */
export interface OrgStatusEvent {
  id: string
  organization_id: string
  previous_status: string
  new_status: string
  reason: string | null
  expires_at: string | null
  actor_platform_user_id: string | null
  actor_email: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

export interface OrgDetailResponse {
  organization: PlatformOrgDetail
  status: OrgStatusView
  counts: OrgCounts
  status_events: OrgStatusEvent[]
}

/** `PlatformUsersService.toSummary` */
export interface PlatformUserSummary {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: 'ADMIN' | 'STAFF'
  is_active: boolean
  deactivated_at: string | null
  organization_id: string
  created_at: string
  organization: {
    id: string
    name: string
    subdomain: string | null
    status: OrganizationStatus
    is_blocked: boolean
  } | null
}

/** `PlatformUsersService.toDetail` */
export interface PlatformUserDetail {
  id: string
  email: string
  first_name: string | null
  middle_name: string | null
  last_name: string | null
  title: string | null
  designation: string | null
  role: 'ADMIN' | 'STAFF'
  is_active: boolean
  deactivated_at: string | null
  two_factor_enabled: boolean
  organization_id: string
  created_at: string
}

/** `PlatformAuditLog` entity (live-verified shape) */
export interface PlatformAuditRecord {
  id: string
  actor_id: string | null
  actor_email: string | null
  actor_role: string | null
  action: string
  resource_type: string | null
  resource_id: string | null
  method: string
  path: string
  status_code: number | null
  ip_address: string | null
  user_agent: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

/** `PlatformNotificationSegmentDto` — nested filter when audience is SEGMENT. */
export interface PlatformNotificationSegment {
  plan?: string
  status?: OrganizationStatus
}

/** `PlatformNotificationsService.toSummary` */
export interface PlatformNotificationSummary {
  id: string
  subject: string
  channel: string
  audience_type: 'ALL' | 'SEGMENT' | 'ORGANIZATION'
  segment: PlatformNotificationSegment | string | null
  organization_id: string | null
  status: string
  total_recipients: number
  sent_count: number
  failed_count: number
  skipped_count: number
  created_by_platform_user_id: string | null
  created_by_email: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

/** `PlatformImpersonationService.toView` */
export interface ImpersonationSessionView {
  id: string
  status: string
  reason: string
  platform_user_id: string
  platform_user_email: string
  organization_id: string
  target_user_id: string
  target_user_email: string
  expires_at: string
  ended_at: string | null
  ended_by_platform_user_id: string | null
  ended_by_email: string | null
  metadata: Record<string, unknown> | null
  created_at: string
}

/** `PlatformSettingsService.toView` */
export interface PlatformSettingView {
  id: string
  key: string
  value: string | null
  has_value: boolean
  value_type: string
  category: string
  description: string | null
  is_secret: boolean
  updated_by_platform_user_id: string | null
  updated_by_email: string | null
  created_at: string
  updated_at: string
}

/** `PlatformFeatureFlagsService.toView` */
export interface FeatureFlagView {
  id: string
  key: string
  description: string | null
  enabled: boolean
  metadata: Record<string, unknown> | null
  updated_by_platform_user_id: string | null
  updated_by_email: string | null
  created_at: string
  updated_at: string
}

export interface FeatureFlagOverrideView {
  id: string
  flag_key: string
  organization_id: string
  enabled: boolean
  reason: string | null
  updated_by_platform_user_id: string | null
  updated_by_email: string | null
}

/** Every platform list endpoint returns this envelope. */
export interface Paginated<T> {
  data: T[]
  total: number
  page: number
  limit: number
}

/** GET/PUT /platform/organizations/:id/entitlements (Module 8). */
export interface OrgEntitlementLimits {
  forms: number
  contacts: number
  staff_users: number
  monthly_submissions: number
  monthly_email_sends: number
  storage_gb: number
}

/** GET /platform/plans - billing catalog item */
export interface PlanCatalogItem {
  tier: string
  name: string
  soft_limits: OrgEntitlementLimits
  hard_limits: OrgEntitlementLimits
}

export interface OrgEntitlementOverrides {
  contacts_limit: number | null
  forms_limit: number | null
  staff_users_limit: number | null
  monthly_submissions_limit: number | null
  monthly_email_sends_limit: number | null
  storage_gb_limit: number | null
  notes: string | null
}

export interface OrgEntitlementsView {
  organization_id: string
  plan: string
  plan_name: string
  overrides: OrgEntitlementOverrides | null
  effective: { soft_limits: OrgEntitlementLimits; hard_limits: OrgEntitlementLimits }
  set_by_email: string | null
  updated_at: string | null
}

export interface SetOrgEntitlementsInput {
  plan?: string
  contacts_limit?: number | null
  forms_limit?: number | null
  staff_users_limit?: number | null
  monthly_submissions_limit?: number | null
  monthly_email_sends_limit?: number | null
  storage_gb_limit?: number | null
  notes?: string | null
}

/** `StartImpersonationDto` — POST /platform/organizations/:id/impersonate */
export interface StartImpersonationInput {
  /** Mandatory justification, recorded on the session and in the audit trail. */
  reason: string
  /** Defaults to the organization's primary active ADMIN when omitted. */
  user_id?: string
  duration_minutes?: number
}

/** Response of POST /platform/organizations/:id/impersonate. */
export interface ImpersonationStartResponse {
  session: ImpersonationSessionView
  /** Short-lived TENANT access token. Store separately from platform tokens. */
  access_token: string
  token_type: string
  expires_at: string
  organization: { id: string; name: string; status: OrganizationStatus }
  user: Record<string, unknown>
  banner: {
    impersonation: true
    session_id: string
    reason: string
    platform_user_email: string | null
    expires_at: string
  }
}

/** `PlatformNotificationsService.toDelivery`. */
export interface PlatformNotificationDeliveryView {
  id: string
  notification_id: string
  organization_id: string | null
  recipient_email: string
  recipient_user_id: string | null
  status: string
  error: string | null
  sent_at: string | null
  created_at: string
}

/** GET /platform/notifications/:id */
export interface PlatformNotificationDetailResponse {
  notification: PlatformNotificationSummary
  deliveries: Paginated<PlatformNotificationDeliveryView>
}

/** GET /platform/feature-flags/:key */
export interface FeatureFlagDetailResponse {
  flag: FeatureFlagView
  overrides: FeatureFlagOverrideView[]
}

/** `PlatformFeatureFlagsService.resolve` — GET /platform/feature-flags/:key/resolve */
export interface ResolvedFeatureFlag {
  key: string
  enabled: boolean
  /** Where the effective value came from. */
  source: 'override' | 'global' | 'missing'
  organization_id: string | null
}

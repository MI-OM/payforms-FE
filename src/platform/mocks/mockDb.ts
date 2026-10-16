/**
 * In-memory mock store for the platform console screens.
 *
 * Shapes match the backend projections exactly (see ../types.ts). The store is
 * mutable so actions taken in the UI (suspend, disable, end session, toggle a
 * flag) reflect across screens — realistic behaviour ahead of API integration.
 */

import type {
  PlatformOrgSummary,
  PlatformOrgDetail,
  OrgStatusView,
  OrgStatusEvent,
  PlatformUserSummary,
  PlatformAuditRecord,
  PlatformNotificationSummary,
  ImpersonationSessionView,
  PlatformSettingView,
  FeatureFlagView,
  FeatureFlagOverrideView,
  OrgEntitlementLimits,
} from '../types'

// --- helpers ----------------------------------------------------------------

let idCounter = 100
export function mockId(prefix = 'mock'): string {
  idCounter += 1
  return `${prefix}-${idCounter.toString(36)}-${Date.now().toString(36)}`
}

export function simulateLatency<T>(value: T, ms = 350): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString()
const hoursFromNow = (n: number) => new Date(Date.now() + n * 60 * 60 * 1000).toISOString()

export const OPERATOR = {
  id: '64c8c350-67ea-47cc-bb7e-1abc11accb8e',
  email: 'ifebanks04@gmail.com',
  role: 'SUPER',
}

// --- organizations ----------------------------------------------------------

function org(
  id: string,
  name: string,
  email: string,
  subdomain: string,
  plan: string,
  createdDaysAgo: number,
  overrides: Partial<PlatformOrgSummary> = {}
): PlatformOrgSummary {
  return {
    id,
    name,
    email,
    subdomain,
    custom_domain: null,
    plan,
    email_verified: true,
    status: 'active',
    stored_status: 'active',
    suspended_until: null,
    is_blocked: false,
    created_at: daysAgo(createdDaysAgo),
    ...overrides,
  }
}

export const mockOrganizations: PlatformOrgSummary[] = [
  org('org-0001-greenfield', 'Greenfield Academy', 'admin@greenfield.edu.ng', 'greenfield', 'professional', 420),
  org('org-0002-citadel', 'Citadel Heights School', 'info@citadelheights.sch.ng', 'citadel-heights', 'business', 380),
  org('org-0003-lekki', 'Lekki Phase One Colleges', 'bursar@lekkip1.edu.ng', 'lekkip1', 'starter', 210),
  org('org-0004-abuja-intl', 'Abuja International School', 'admin@aisabuja.edu.ng', 'ais-abuja', 'enterprise', 500),
  org('org-0005-heritage', 'Heritage Polytechnic', 'ict@heritagepoly.edu.ng', 'heritage-poly', 'professional', 160, {
    status: 'suspended',
    stored_status: 'suspended',
    suspended_until: daysAgo(-3),
    is_blocked: true,
  }),
  org('org-0006-sunrise', 'Sunrise Montessori Group', 'hello@sunrisemont.org', 'sunrise-mont', 'free', 45),
  org('org-0007-delta', 'Delta Science Academy', 'admin@deltaschools.edu.ng', 'delta-science', 'free', 20, {
    email_verified: false,
  }),
  org('org-0008-primecrest', 'Primecrest College', 'fees@primecrest.edu.ng', 'primecrest', 'business', 300, {
    status: 'disabled',
    stored_status: 'disabled',
    is_blocked: true,
  }),
]

export function orgDetail(id: string): {
  organization: PlatformOrgDetail
  status: OrgStatusView
  counts: Record<string, number>
  status_events: OrgStatusEvent[]
} | null {
  const summary = mockOrganizations.find((o) => o.id === id)
  if (!summary) return null

  const detail: PlatformOrgDetail = {
    id: summary.id,
    name: summary.name,
    email: summary.email,
    email_verified: summary.email_verified,
    subdomain: summary.subdomain,
    custom_domain: summary.custom_domain,
    logo_url: null,
    plan: summary.plan,
    created_at: summary.created_at,
    status: summary.status,
    stored_status: summary.stored_status,
    status_reason: summary.stored_status === 'active' ? null : 'Unresolved chargeback dispute (mock)',
    suspended_until: summary.suspended_until,
    status_changed_at: summary.stored_status === 'active' ? null : daysAgo(6),
    status_changed_by: summary.stored_status === 'active' ? null : OPERATOR.id,
    settings: {
      require_contact_login: false,
      notify_submission_confirmation: true,
    },
  }

  const status: OrgStatusView = {
    organization_id: summary.id,
    status: summary.status,
    stored_status: summary.stored_status,
    reason: detail.status_reason,
    suspended_until: summary.suspended_until,
    changed_at: detail.status_changed_at,
    changed_by: detail.status_changed_by,
    is_blocked: summary.is_blocked,
  }

  const seedCounts: Record<string, Record<string, number>> = {
    'org-0001-greenfield': { users: 4, contacts: 812, forms: 12, submissions: 3410, payments: 2871 },
    'org-0002-citadel': { users: 9, contacts: 1544, forms: 21, submissions: 6890, payments: 6102 },
    'org-0003-lekki': { users: 3, contacts: 260, forms: 5, submissions: 702, payments: 588 },
    'org-0004-abuja-intl': { users: 12, contacts: 2210, forms: 30, submissions: 11204, payments: 9880 },
    'org-0005-heritage': { users: 6, contacts: 980, forms: 14, submissions: 2011, payments: 1650 },
    'org-0006-sunrise': { users: 2, contacts: 95, forms: 3, submissions: 140, payments: 96 },
    'org-0007-delta': { users: 1, contacts: 42, forms: 2, submissions: 61, payments: 30 },
    'org-0008-primecrest': { users: 5, contacts: 730, forms: 9, submissions: 1488, payments: 1102 },
  }

  const statusEvents: OrgStatusEvent[] = []
  if (summary.stored_status !== 'active') {
    statusEvents.push({
      id: mockId('evt'),
      organization_id: summary.id,
      previous_status: 'active',
      new_status: summary.stored_status,
      reason: detail.status_reason,
      expires_at: summary.suspended_until,
      actor_platform_user_id: OPERATOR.id,
      actor_email: OPERATOR.email,
      metadata: null,
      created_at: daysAgo(6),
    })
  }
  statusEvents.push({
    id: mockId('evt'),
    organization_id: summary.id,
    previous_status: 'active',
    new_status: 'active',
    reason: 'Onboarding verification completed',
    expires_at: null,
    actor_platform_user_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    metadata: null,
    created_at: summary.created_at,
  })

  return { organization: detail, status, counts: seedCounts[id] ?? { users: 1, contacts: 0, forms: 0, submissions: 0, payments: 0 }, status_events: statusEvents }
}

// --- users ------------------------------------------------------------------

function user(
  id: string,
  first: string,
  last: string,
  email: string,
  role: 'ADMIN' | 'STAFF',
  orgId: string,
  createdDaysAgo: number,
  overrides: Partial<PlatformUserSummary> = {}
): PlatformUserSummary {
  const organization = mockOrganizations.find((o) => o.id === orgId)
  return {
    id,
    email,
    first_name: first,
    last_name: last,
    role,
    is_active: true,
    deactivated_at: null,
    organization_id: orgId,
    created_at: daysAgo(createdDaysAgo),
    organization: organization
      ? {
          id: organization.id,
          name: organization.name,
          subdomain: organization.subdomain,
          status: organization.status,
          is_blocked: organization.is_blocked,
        }
      : null,
    ...overrides,
  }
}

export const mockUsers: PlatformUserSummary[] = [
  user('usr-0001', 'Adebayo', 'Ogundimu', 'bayo@greenfield.edu.ng', 'ADMIN', 'org-0001-greenfield', 400),
  user('usr-0002', 'Chiamaka', 'Eze', 'chiamaka@greenfield.edu.ng', 'STAFF', 'org-0001-greenfield', 300),
  user('usr-0003', 'Tunde', 'Bakare', 'tunde@greenfield.edu.ng', 'STAFF', 'org-0001-greenfield', 220, {
    is_active: false,
    deactivated_at: daysAgo(12),
  }),
  user('usr-0004', 'Ngozi', 'Achebe', 'ngozi@citadelheights.sch.ng', 'ADMIN', 'org-0002-citadel', 370),
  user('usr-0005', 'Ibrahim', 'Suleiman', 'ibrahim@citadelheights.sch.ng', 'STAFF', 'org-0002-citadel', 260),
  user('usr-0006', 'Funke', 'Adeyemi', 'funke@lekkip1.edu.ng', 'ADMIN', 'org-0003-lekki', 200),
  user('usr-0007', 'Emeka', 'Nwachukwu', 'emeka@aisabuja.edu.ng', 'ADMIN', 'org-0004-abuja-intl', 490),
  user('usr-0008', 'Zainab', 'Abdullahi', 'zainab@aisabuja.edu.ng', 'STAFF', 'org-0004-abuja-intl', 350),
  user('usr-0009', 'Grace', 'Ojo', 'grace@heritagepoly.edu.ng', 'ADMIN', 'org-0005-heritage', 155),
  user('usr-0010', 'Peter', 'Ogbeide', 'peter@heritagepoly.edu.ng', 'STAFF', 'org-0005-heritage', 100),
  user('usr-0011', 'Aisha', 'Bello', 'aisha@sunrisemont.org', 'ADMIN', 'org-0006-sunrise', 40),
  user('usr-0012', 'Daniel', 'Etim', 'admin@deltaschools.edu.ng', 'ADMIN', 'org-0007-delta', 18, {
    is_active: false,
    deactivated_at: daysAgo(2),
  }),
  user('usr-0013', 'Roland', 'Ibeh', 'roland@primecrest.edu.ng', 'ADMIN', 'org-0008-primecrest', 290),
]

// --- audit ------------------------------------------------------------------

export const mockAudit: PlatformAuditRecord[] = [
  {
    id: 'aud-0007',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'PLATFORM ADMIN LOGIN',
    resource_type: 'PlatformUser',
    resource_id: OPERATOR.id,
    method: 'POST',
    path: '/platform/auth/login',
    status_code: 201,
    ip_address: '102.89.34.12',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    metadata: null,
    created_at: daysAgo(0.02),
  },
  {
    id: 'aud-0006',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'UPDATE ORGANIZATION STATUS',
    resource_type: 'Organization',
    resource_id: 'org-0005-heritage',
    method: 'PATCH',
    path: '/platform/organizations/org-0005-heritage/status',
    status_code: 200,
    ip_address: '102.89.34.12',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    metadata: { previous_status: 'active', new_status: 'suspended' },
    created_at: daysAgo(6),
  },
  {
    id: 'aud-0005',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'UPDATE USER STATUS',
    resource_type: 'User',
    resource_id: 'usr-0012',
    method: 'PATCH',
    path: '/platform/users/usr-0012/status',
    status_code: 200,
    ip_address: '102.89.34.12',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    metadata: { reason: 'Reported account compromise' },
    created_at: daysAgo(2),
  },
  {
    id: 'aud-0004',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'SEND PLATFORM NOTIFICATION',
    resource_type: 'PlatformNotification',
    resource_id: 'ntf-0002',
    method: 'POST',
    path: '/platform/notifications',
    status_code: 201,
    ip_address: '102.89.34.12',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    metadata: { audience_type: 'SEGMENT', segment: 'FREE_NEAR_LIMIT' },
    created_at: daysAgo(9),
  },
  {
    id: 'aud-0003',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'START IMPERSONATION',
    resource_type: 'ImpersonationSession',
    resource_id: 'imp-0002',
    method: 'POST',
    path: '/platform/organizations/org-0002-citadel/impersonate',
    status_code: 201,
    ip_address: '102.89.34.12',
    user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    metadata: { reason: 'Investigating missing submissions report' },
    created_at: daysAgo(14),
  },
  {
    id: 'aud-0002',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'SET FEATURE FLAG OVERRIDE',
    resource_type: 'FeatureFlagOverride',
    resource_id: 'ffo-0001',
    method: 'PUT',
    path: '/platform/feature-flags/impersonation/organizations/org-0008-primecrest',
    status_code: 200,
    ip_address: '196.46.20.8',
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    metadata: { enabled: false, reason: 'Legal hold on tenant data' },
    created_at: daysAgo(11),
  },
  {
    id: 'aud-0001',
    actor_id: OPERATOR.id,
    actor_email: OPERATOR.email,
    actor_role: 'SUPER',
    action: 'SET PLATFORM SETTING',
    resource_type: 'PlatformSetting',
    resource_id: 'set-0001',
    method: 'PUT',
    path: '/platform/settings/maintenance_mode',
    status_code: 200,
    ip_address: '196.46.20.8',
    user_agent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    metadata: { previous_value: 'false', new_value: 'false' },
    created_at: daysAgo(21),
  },
]

// --- notifications ----------------------------------------------------------

export const mockNotifications: PlatformNotificationSummary[] = [
  {
    id: 'ntf-0003',
    subject: 'Scheduled maintenance — Sunday 2am WAT',
    channel: 'IN_APP',
    audience_type: 'ALL',
    segment: null,
    organization_id: null,
    status: 'SENT',
    total_recipients: 8,
    sent_count: 8,
    failed_count: 0,
    skipped_count: 0,
    created_by_platform_user_id: OPERATOR.id,
    created_by_email: OPERATOR.email,
    metadata: null,
    created_at: daysAgo(3),
  },
  {
    id: 'ntf-0002',
    subject: "You're approaching your contact limit",
    channel: 'IN_APP',
    audience_type: 'SEGMENT',
    segment: { plan: 'free' },
    organization_id: null,
    status: 'SENT',
    total_recipients: 2,
    sent_count: 2,
    failed_count: 0,
    skipped_count: 0,
    created_by_platform_user_id: OPERATOR.id,
    created_by_email: OPERATOR.email,
    metadata: null,
    created_at: daysAgo(9),
  },
  {
    id: 'ntf-0001',
    subject: 'Account suspension notice',
    channel: 'IN_APP',
    audience_type: 'ORGANIZATION',
    segment: null,
    organization_id: 'org-0005-heritage',
    status: 'SENT',
    total_recipients: 2,
    sent_count: 2,
    failed_count: 0,
    skipped_count: 0,
    created_by_platform_user_id: OPERATOR.id,
    created_by_email: OPERATOR.email,
    metadata: null,
    created_at: daysAgo(6),
  },
]

// --- impersonation sessions ---------------------------------------------------

export const mockSessions: ImpersonationSessionView[] = [
  {
    id: 'imp-0003',
    status: 'ACTIVE',
    reason: 'Reproducing submission export bug (mock)',
    platform_user_id: OPERATOR.id,
    platform_user_email: OPERATOR.email,
    organization_id: 'org-0001-greenfield',
    target_user_id: 'usr-0001',
    target_user_email: 'bayo@greenfield.edu.ng',
    expires_at: hoursFromNow(0.5),
    ended_at: null,
    ended_by_platform_user_id: null,
    ended_by_email: null,
    metadata: null,
    created_at: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
  },
  {
    id: 'imp-0002',
    status: 'ENDED',
    reason: 'Investigating missing submissions report',
    platform_user_id: OPERATOR.id,
    platform_user_email: OPERATOR.email,
    organization_id: 'org-0002-citadel',
    target_user_id: 'usr-0004',
    target_user_email: 'ngozi@citadelheights.sch.ng',
    expires_at: daysAgo(14),
    ended_at: daysAgo(13.9),
    ended_by_platform_user_id: OPERATOR.id,
    ended_by_email: OPERATOR.email,
    metadata: null,
    created_at: daysAgo(14),
  },
  {
    id: 'imp-0001',
    status: 'EXPIRED',
    reason: 'Verifying receipt rendering for offline payments',
    platform_user_id: OPERATOR.id,
    platform_user_email: OPERATOR.email,
    organization_id: 'org-0003-lekki',
    target_user_id: 'usr-0006',
    target_user_email: 'funke@lekkip1.edu.ng',
    expires_at: daysAgo(30),
    ended_at: daysAgo(30),
    ended_by_platform_user_id: null,
    ended_by_email: null,
    metadata: null,
    created_at: daysAgo(30),
  },
]

// --- settings + feature flags ----------------------------------------------

export const mockSettings: PlatformSettingView[] = [
  {
    id: 'set-0001',
    key: 'maintenance_mode',
    value: 'false',
    has_value: true,
    value_type: 'boolean',
    category: 'GENERAL',
    description: 'Globally blocks tenant logins and public forms while enabled',
    is_secret: false,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(21),
    updated_at: daysAgo(21),
  },
  {
    id: 'set-0002',
    key: 'support_email',
    value: 'support@payforms.com.ng',
    has_value: true,
    value_type: 'string',
    category: 'GENERAL',
    description: 'Reply-to address used on platform notifications',
    is_secret: false,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(21),
    updated_at: daysAgo(20),
  },
  {
    id: 'set-0003',
    key: 'default_email_provider',
    value: 'mailgun',
    has_value: true,
    value_type: 'string',
    category: 'INTEGRATIONS',
    description: 'Provider used when an organization has none configured',
    is_secret: false,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(21),
    updated_at: daysAgo(19),
  },
  {
    id: 'set-0004',
    key: 'platform_paystack_secret_key',
    value: null,
    has_value: true,
    value_type: 'string',
    category: 'PAYMENTS',
    description: 'Platform-owned Paystack secret (Part 1 billing)',
    is_secret: true,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(21),
    updated_at: daysAgo(18),
  },
  {
    id: 'set-0005',
    key: 'max_upload_mb',
    value: '25',
    has_value: true,
    value_type: 'number',
    category: 'GENERAL',
    description: 'Maximum file upload size for form attachments',
    is_secret: false,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(21),
    updated_at: daysAgo(15),
  },
]

export const mockFlags: FeatureFlagView[] = [
  {
    id: 'ff-0001',
    key: 'impersonation',
    description: 'Opt-out kill switch for platform impersonation sessions',
    enabled: true,
    metadata: null,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(16),
    updated_at: daysAgo(16),
  },
  {
    id: 'ff-0002',
    key: 'inline_checkout',
    description: 'Paystack inline/popup checkout instead of redirect',
    enabled: false,
    metadata: null,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(12),
    updated_at: daysAgo(4),
  },
  {
    id: 'ff-0003',
    key: 'offline_payments',
    description: 'Opt-in offline CASH/POS payment capture per organization',
    enabled: true,
    metadata: null,
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
    created_at: daysAgo(10),
    updated_at: daysAgo(10),
  },
]

export const mockFlagOverrides: FeatureFlagOverrideView[] = [
  {
    id: 'ffo-0001',
    flag_key: 'impersonation',
    organization_id: 'org-0008-primecrest',
    enabled: false,
    reason: 'Legal hold on tenant data',
    updated_by_platform_user_id: OPERATOR.id,
    updated_by_email: OPERATOR.email,
  },
]

// --- entitlements (Module 8) ----------------------------------------------

/** Mirrors BillingService.BILLING_PLANS limits (incl. the placeholder Business tier). */
export const mockPlanLimits: Record<string, { name: string; soft: OrgEntitlementLimits; hard: OrgEntitlementLimits }> = {
  free: {
    name: 'Free',
    soft: { forms: 5, contacts: 500, staff_users: 1, monthly_submissions: 1000, monthly_email_sends: 100, storage_gb: 1 },
    hard: { forms: 10, contacts: 1000, staff_users: 2, monthly_submissions: 2000, monthly_email_sends: 200, storage_gb: 2 },
  },
  starter: {
    name: 'Starter',
    soft: { forms: 50, contacts: 5000, staff_users: 5, monthly_submissions: 10000, monthly_email_sends: 5000, storage_gb: 10 },
    hard: { forms: 100, contacts: 10000, staff_users: 10, monthly_submissions: 20000, monthly_email_sends: 10000, storage_gb: 20 },
  },
  professional: {
    name: 'Professional',
    soft: { forms: 500, contacts: 50000, staff_users: 25, monthly_submissions: 100000, monthly_email_sends: 50000, storage_gb: 100 },
    hard: { forms: 1000, contacts: 100000, staff_users: 50, monthly_submissions: 200000, monthly_email_sends: 100000, storage_gb: 200 },
  },
  business: {
    name: 'Business',
    soft: { forms: 500, contacts: 10000, staff_users: 25, monthly_submissions: 500000, monthly_email_sends: 300000, storage_gb: 250 },
    hard: { forms: 2000, contacts: 20000, staff_users: 50, monthly_submissions: 1000000, monthly_email_sends: 500000, storage_gb: 500 },
  },
  enterprise: {
    name: 'Enterprise',
    soft: { forms: 10000, contacts: 1000000, staff_users: 500, monthly_submissions: 10000000, monthly_email_sends: 1000000, storage_gb: 1000 },
    hard: { forms: 100000, contacts: 10000000, staff_users: 5000, monthly_submissions: 100000000, monthly_email_sends: 10000000, storage_gb: 10000 },
  },
}

export interface MockEntitlementOverride {
  organization_id: string
  contacts_limit: number | null
  forms_limit: number | null
  staff_users_limit: number | null
  monthly_submissions_limit: number | null
  monthly_email_sends_limit: number | null
  storage_gb_limit: number | null
  notes: string | null
  set_by_email: string | null
  updated_at: string | null
}

/** One negotiated deal seeded for demo purposes. */
export const mockEntitlementOverrides: MockEntitlementOverride[] = [
  {
    organization_id: 'org-0002-citadel',
    contacts_limit: 2000,
    forms_limit: null,
    staff_users_limit: null,
    monthly_submissions_limit: null,
    monthly_email_sends_limit: 25000,
    storage_gb_limit: 50,
    notes: 'Annual deal signed Sept 2026 — priority support',
    set_by_email: OPERATOR.email,
    updated_at: daysAgo(12),
  },
]

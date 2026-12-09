import { apiClient } from '@/lib/apiClient'

export interface Organization {
  id: string
  name: string
  email?: string
  subdomain?: string
  custom_domain?: string
  logo_url?: string
  email_verified?: boolean
  require_contact_login?: boolean
  notify_submission_confirmation?: boolean
  notify_payment_confirmation?: boolean
  notify_payment_failure?: boolean
  partial_payment_limit?: number
  enabled_payment_methods?: ('ONLINE' | 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')[]
}

export interface OrganizationSettings {
  name: string
  email: string
  email_verified: boolean
  logo_url?: string
  subdomain?: string
  custom_domain?: string
  require_contact_login: boolean
  notify_submission_confirmation: boolean
  notify_payment_confirmation: boolean
  notify_payment_failure: boolean
  partial_payment_limit?: number
  enabled_payment_methods?: ('ONLINE' | 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')[]
}

export interface OrganizationUpdateRequest {
  name?: string
  email?: string
  subdomain?: string
  custom_domain?: string
  require_contact_login?: boolean
  notify_submission_confirmation?: boolean
  notify_payment_confirmation?: boolean
  notify_payment_failure?: boolean
  partial_payment_limit?: number
  enabled_payment_methods?: ('ONLINE' | 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')[]
}

export interface PaystackKeys {
  paystack_public_key?: string
  paystack_secret_key?: string
  paystack_webhook_url?: string
}

/** Non-secret Paystack configuration status from GET /organization/integrations. */
export interface IntegrationStatus {
  paystack: {
    configured: boolean
    public_key: string | null
    webhook_url: string | null
    mode: 'test' | 'live' | null
  }
}

/** Real metered usage for the caller's own organization (billing module). */
export interface PlanUsage {
  organization_id: string
  forms_created: number
  contacts_total: number
  staff_users_total: number
  submissions_this_month: number
  email_sends_this_month: number
  storage_used_gb: number
  storage_used_bytes: number
}

/** Effective limits after merging plan defaults with negotiated overrides. */
export interface OrganizationEntitlements {
  organization_id: string
  plan: string
  plan_name: string
  overrides: {
    contacts_limit: number | null
    forms_limit: number | null
    staff_users_limit: number | null
    monthly_submissions_limit: number | null
    monthly_email_sends_limit: number | null
    storage_gb_limit: number | null
    notes: string | null
  } | null
  effective: {
    soft_limits: Record<string, number>
    hard_limits: Record<string, number>
  }
}

export const organizationService = {
  getOrganization: async (): Promise<Organization> => {
    return apiClient.get('/organization')
  },

  /**
   * Tenant-scoped view of this org's effective plan limits (plan defaults +
   * any platform-negotiated overrides). Same shape as the platform console's
   * entitlements view, but readable by org admins/staff with their own JWT.
   */
  getEntitlements: async (): Promise<OrganizationEntitlements> => {
    return apiClient.get('/organization/entitlements')
  },

  /** Real metered usage; the backend rejects ids that aren't the caller's org. */
  getUsage: async (organizationId: string): Promise<{ usage: PlanUsage }> => {
    return apiClient.get(`/billing/usage/${organizationId}`)
  },

  updateOrganization: async (data: OrganizationUpdateRequest): Promise<Organization> => {
    return apiClient.patch('/organization', data)
  },

  getSettings: async (): Promise<OrganizationSettings> => {
    return apiClient.get('/organization/settings')
  },

  updateSettings: async (data: Partial<OrganizationSettings>): Promise<OrganizationSettings> => {
    return apiClient.patch('/organization/settings', data)
  },

  updateKeys: async (data: PaystackKeys): Promise<{ message: string }> => {
    return apiClient.patch('/organization/keys', data)
  },

  getIntegrations: async (): Promise<IntegrationStatus> => {
    return apiClient.get('/organization/integrations')
  },

  testPaystackConnection: async (): Promise<{ success: boolean; message: string }> => {
    return apiClient.post('/organization/paystack/test', {})
  },

  uploadLogo: async (logoUrl: string): Promise<{ message: string }> => {
    return apiClient.post('/organization/logo', { logo_url: logoUrl })
  },
}

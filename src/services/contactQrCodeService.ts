import { apiClient } from '@/lib/apiClient'

export interface QrCode {
  id: string
  organization_id: string
  contact_id: string
  qr_token: string
  is_active: boolean
  created_at: string
  regenerated_at: string | null
}

export interface QrCodeDisplayData {
  qr_code: QrCode
  qr_url: string
  last_scan: QrCodeScan | null
  scan_count_last_30_days: number
}

export interface QrCodeScan {
  id: string
  qr_code_id: string
  contact_id: string
  scanned_by_user_id: string | null
  access_mode: 'public' | 'authenticated' | 'staff'
  ip_address: string | null
  user_agent: string | null
  scanned_at: string
  scanned_by?: {
    id: string
    email?: string
    first_name?: string
    last_name?: string
  } | null
}

export interface PublicPaymentSummary {
  contact_name: string
  student_id?: string | null
  total_balance_due: number
  payment_summary: {
    total_payments: number
    paid: number
    pending: number
    partial: number
  }
}

export interface QrPaymentItem {
  id: string
  form_name: string
  amount: number
  amount_paid: number
  balance_due: number
  status: string
  created_at: string
  paid_at?: string | null
}

export interface ContactPaymentStatus {
  contact_id: string
  contact_name: string
  contact_email?: string | null
  student_id?: string | null
  total_balance_due: number
  total_paid: number
  payments: QrPaymentItem[]
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export const contactQrCodeService = {
  /**
   * Get or create the QR code for a contact (admin).
   * Backend: POST /qr/generate/:contactId
   */
  getOrCreateQrCode: async (contactId: string): Promise<QrCodeDisplayData> => {
    return apiClient.post<QrCodeDisplayData>(`/qr/generate/${contactId}`)
  },

  /**
   * Get QR code details for a contact (admin).
   * Backend: GET /qr/details/:contactId
   */
  getQrCodeDetails: async (contactId: string): Promise<QrCodeDisplayData> => {
    return apiClient.get<QrCodeDisplayData>(`/qr/details/${contactId}`)
  },

  /**
   * Regenerate the QR token (invalidates the old one).
   * Backend: POST /qr/regenerate/:contactId
   */
  regenerateQrCode: async (contactId: string): Promise<{ qr_code: QrCode; qr_url: string; message: string }> => {
    return apiClient.post(`/qr/regenerate/${contactId}`)
  },

  /**
   * Get scan history for a contact (admin).
   * Backend: GET /qr/scan-history/:contactId
   */
  getScanHistory: async (contactId: string): Promise<QrCodeScan[]> => {
    return apiClient.get<QrCodeScan[]>(`/qr/scan-history/${contactId}`)
  },

  /**
   * Disable a QR code (admin).
   * Backend: POST /qr/disable/:contactId
   */
  disableQrCode: async (contactId: string): Promise<void> => {
    return apiClient.post(`/qr/disable/${contactId}`)
  },

  /**
   * Re-enable a disabled QR code (admin).
   * Backend: POST /qr/enable/:contactId
   */
  enableQrCode: async (contactId: string): Promise<void> => {
    return apiClient.post(`/qr/enable/${contactId}`)
  },

  /**
   * Public payment summary — no auth.
   * Backend: GET /qr/view/public/:qr_token
   */
  getPublicSummary: async (token: string): Promise<PublicPaymentSummary> => {
    const response = await fetch(`${API_BASE_URL}/qr/view/public/${encodeURIComponent(token)}`)
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || 'Failed to fetch payment summary')
    }
    return response.json()
  },

  /**
   * Authenticated payment details — requires contact login.
   * Backend: GET /qr/view/authenticated/:qr_token
   */
  getAuthenticatedDetails: async (token: string): Promise<ContactPaymentStatus> => {
    const response = await fetch(`${API_BASE_URL}/qr/view/authenticated/${encodeURIComponent(token)}`, {
      credentials: 'include',
    })
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      throw new Error(errorData.message || 'Failed to fetch payment details')
    }
    return response.json()
  },

  /**
   * Staff payment view — requires staff JWT.
   * Backend: POST /qr/scan/:qr_token
   */
  getStaffDetails: async (token: string): Promise<ContactPaymentStatus> => {
    return apiClient.post<ContactPaymentStatus>(`/qr/scan/${encodeURIComponent(token)}`)
  },
}

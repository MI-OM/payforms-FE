import { apiClient } from '@/lib/apiClient'

export type GroupPaymentBatchMode = 'PER_CONTACT' | 'LUMP_SUM'
export type GroupPaymentBatchStatus = 'OPEN' | 'CANCELLED'
export type PaymentItemStatus = 'PENDING' | 'PAID' | 'PARTIAL' | 'FAILED'

export interface GroupPaymentBatch {
  id: string
  organization_id: string
  group_id: string
  form_id: string
  mode: GroupPaymentBatchMode
  status: GroupPaymentBatchStatus
  amount: number | null
  note: string | null
  due_date: string | null
  payer_contact_id: string | null
  payer_email: string | null
  created_by_user_id: string | null
  cancelled_at: string | null
  created_at: string
  group?: { id: string; name: string }
  form?: { id: string; title: string; slug?: string }
}

export interface BatchProgress {
  total: number
  paid: number
  partial: number
  pending: number
  failed: number
  collected: number
  expected: number
}

export interface BatchPaymentItem {
  payment_id: string
  reference: string
  amount: number
  total_amount: number | null
  amount_paid: number
  balance_due: number
  status: PaymentItemStatus
  paid_at: string | null
  created_at: string
  contact_id: string | null
  contact_name: string | null
  contact_email: string | null
  pay_url: string
}

export interface GroupPaymentBatchDetail extends GroupPaymentBatch {
  progress: BatchProgress
  items: BatchPaymentItem[]
}

export interface GroupPaymentBatchListItem extends GroupPaymentBatch {
  progress: BatchProgress
}

export interface ListBatchesResponse {
  data: GroupPaymentBatchListItem[]
  total: number
  page: number
  limit: number
}

export interface CreateBatchDTO {
  form_id: string
  mode?: GroupPaymentBatchMode
  amount?: number
  note?: string
  due_date?: string
  contact_ids?: string[]
  include_subgroups?: boolean
  payer_contact_id?: string
  payer_email?: string
}

export interface CreateBatchResponse {
  batch: GroupPaymentBatchDetail
  summary: {
    item_count: number
    skipped_count: number
    skipped_contact_ids: string[]
    total_amount: number
  }
}

export interface NotifyBatchResponse {
  batch_id: string
  attempted: number
  sent: number
  failed: number
  skipped_no_email: number
  errors: string[]
}

export const groupPaymentService = {
  /** POST /groups/:groupId/payment-batches */
  createBatch: (groupId: string, dto: CreateBatchDTO) =>
    apiClient.post<CreateBatchResponse>(`/groups/${groupId}/payment-batches`, dto),

  /** GET /groups/:groupId/payment-batches */
  listBatchesForGroup: (groupId: string, params?: { page?: number; limit?: number }) =>
    apiClient.get<ListBatchesResponse>(`/groups/${groupId}/payment-batches`, { params }),

  /** GET /group-payment-batches */
  listBatches: (params?: { group_id?: string; page?: number; limit?: number }) =>
    apiClient.get<ListBatchesResponse>('/group-payment-batches', { params }),

  /** GET /group-payment-batches/:id */
  getBatch: (batchId: string) =>
    apiClient.get<GroupPaymentBatchDetail>(`/group-payment-batches/${batchId}`),

  /** POST /group-payment-batches/:id/notify */
  notifyBatch: (batchId: string) =>
    apiClient.post<NotifyBatchResponse>(`/group-payment-batches/${batchId}/notify`),

  /** POST /group-payment-batches/:id/cancel */
  cancelBatch: (batchId: string) =>
    apiClient.post<GroupPaymentBatchDetail>(`/group-payment-batches/${batchId}/cancel`),
}

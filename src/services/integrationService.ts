import { apiClient } from '@/lib/apiClient'

export type IntegrationType = 'WEBHOOK' | 'SHEETS'
export type DeliveryStatus = 'QUEUED' | 'DELIVERED' | 'FAILED'

export interface IntegrationEndpoint {
  id: string
  organization_id: string
  type: IntegrationType
  /** The URL deliveries are POSTed to. */
  target: string
  name: string | null
  /** Subscribed event types; empty means all events. */
  events: string[]
  active: boolean
  config: Record<string, unknown> | null
  secret_preview?: string
  created_at: string
  updated_at: string
}

export interface IntegrationDelivery {
  id: string
  organization_id: string
  endpoint_id: string
  event_type: string
  payload_hash: string
  payload: Record<string, unknown> | null
  next_attempt_at: string | null
  last_attempt_at: string | null
  response_status: number | null
  response_body: string | null
  status: DeliveryStatus
  attempts: number
  last_error: string | null
  delivered_at: string | null
  created_at: string
  updated_at: string
}

export interface DeliveriesResponse {
  data: IntegrationDelivery[]
  total: number
  page: number
  limit: number
}

export interface EndpointStats {
  endpoint_id: string
  total_deliveries: number
  successful: number
  failed: number
  queued: number
  success_rate: number
}

export interface CreateEndpointDTO {
  type: IntegrationType
  target: string
  name?: string
  events?: string[]
  secret?: string
  active?: boolean
  config?: Record<string, unknown>
}

export type UpdateEndpointDTO = Partial<CreateEndpointDTO>

/** Event types the backend domain-event bus can emit. */
export const AVAILABLE_EVENTS = [
  'payment.completed',
  'payment.failed',
  'submission.created',
  'contact.created',
  'group_payment_batch.created',
]

export const integrationService = {
  /**
   * Create a new integration endpoint
   * POST /v1/market/integrations/endpoints
   */
  async createEndpoint(dto: CreateEndpointDTO): Promise<IntegrationEndpoint> {
    return apiClient.post<IntegrationEndpoint>('/v1/market/integrations/endpoints', dto)
  },

  /**
   * List all integration endpoints
   * GET /v1/market/integrations/endpoints
   */
  async listEndpoints(): Promise<IntegrationEndpoint[]> {
    return apiClient.get<IntegrationEndpoint[]>('/v1/market/integrations/endpoints')
  },

  /**
   * Get a specific endpoint
   * GET /v1/market/integrations/endpoints/:id
   */
  async getEndpoint(endpointId: string): Promise<IntegrationEndpoint> {
    return apiClient.get<IntegrationEndpoint>(`/v1/market/integrations/endpoints/${endpointId}`)
  },

  /**
   * Update an endpoint
   * PATCH /v1/market/integrations/endpoints/:id
   */
  async updateEndpoint(endpointId: string, dto: UpdateEndpointDTO): Promise<IntegrationEndpoint> {
    return apiClient.patch<IntegrationEndpoint>(`/v1/market/integrations/endpoints/${endpointId}`, dto)
  },

  /**
   * Delete an endpoint
   * DELETE /v1/market/integrations/endpoints/:id
   */
  async deleteEndpoint(endpointId: string): Promise<void> {
    await apiClient.delete(`/v1/market/integrations/endpoints/${endpointId}`)
  },

  /**
   * Test webhook endpoint (send test payload)
   * POST /v1/market/integrations/endpoints/:id/test
   */
  async testEndpoint(endpointId: string): Promise<{ success: boolean; message: string }> {
    return apiClient.post(`/v1/market/integrations/endpoints/${endpointId}/test`, {})
  },

  /**
   * Get delivery history (paginated)
   * GET /v1/market/integrations/deliveries
   */
  async getDeliveries(
    endpointId?: string,
    params?: {
      status?: DeliveryStatus
      page?: number
      limit?: number
    }
  ): Promise<DeliveriesResponse> {
    const queryParams = new URLSearchParams()
    if (endpointId) queryParams.append('endpoint_id', endpointId)
    if (params?.status) queryParams.append('status', params.status)
    if (params?.page) queryParams.append('page', params.page.toString())
    if (params?.limit) queryParams.append('limit', params.limit.toString())

    const query = queryParams.toString()
    return apiClient.get<DeliveriesResponse>(
      `/v1/market/integrations/deliveries${query ? `?${query}` : ''}`
    )
  },

  /**
   * Get delivery details
   * GET /v1/market/integrations/deliveries/:id
   */
  async getDelivery(deliveryId: string): Promise<IntegrationDelivery> {
    return apiClient.get<IntegrationDelivery>(`/v1/market/integrations/deliveries/${deliveryId}`)
  },

  /**
   * Retry a failed delivery
   * POST /v1/market/integrations/deliveries/:id/retry
   */
  async retryDelivery(deliveryId: string): Promise<IntegrationDelivery> {
    return apiClient.post<IntegrationDelivery>(`/v1/market/integrations/deliveries/${deliveryId}/retry`, {})
  },

  /**
   * Toggle endpoint active status
   * POST /v1/market/integrations/endpoints/:id/toggle
   */
  async toggleEndpoint(endpointId: string): Promise<IntegrationEndpoint> {
    return apiClient.post<IntegrationEndpoint>(`/v1/market/integrations/endpoints/${endpointId}/toggle`)
  },

  /**
   * Get webhook statistics
   * GET /v1/market/integrations/endpoints/:id/stats
   */
  async getEndpointStats(endpointId: string): Promise<EndpointStats> {
    return apiClient.get<EndpointStats>(`/v1/market/integrations/endpoints/${endpointId}/stats`)
  },
}

'use client'

import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  RefreshCw,
  Search,
  Filter,
  Copy,
  Check,
  AlertCircle,
  CheckCircle,
  Clock,
  Loader,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { integrationService, type IntegrationDelivery, type DeliveryStatus } from '@/services/integrationService'

export function WebhookDeliveryViewer() {
  const { id: endpointId } = useParams<{ id: string }>()
  const navigate = useNavigate()

  const [deliveries, setDeliveries] = useState<IntegrationDelivery[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<DeliveryStatus | 'all'>('all')
  const [selectedDelivery, setSelectedDelivery] = useState<IntegrationDelivery | null>(null)
  const [expandedDeliveries, setExpandedDeliveries] = useState<Set<string>>(new Set())
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    loadDeliveries()
    const interval = setInterval(() => loadDeliveries(true), 10000) // Auto-refresh every 10s
    return () => clearInterval(interval)
  }, [endpointId])

  const loadDeliveries = async (silent = false) => {
    if (!endpointId) return

    try {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      const response = await integrationService.getDeliveries(endpointId, { limit: 100 })
      setDeliveries(response.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load deliveries')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  const handleRefresh = async () => {
    setRefreshing(true)
    await loadDeliveries(true)
  }

  const handleRetry = async (deliveryId: string) => {
    try {
      setError(null)
      await integrationService.retryDelivery(deliveryId)
      await loadDeliveries(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to retry delivery')
    }
  }

  const handleCopyPayload = (payload: any) => {
    navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
    setCopied(payload.event)
    setTimeout(() => setCopied(null), 2000)
  }

  const toggleExpandDelivery = (deliveryId: string) => {
    const newSet = new Set(expandedDeliveries)
    if (newSet.has(deliveryId)) {
      newSet.delete(deliveryId)
    } else {
      newSet.add(deliveryId)
    }
    setExpandedDeliveries(newSet)
  }

  const filteredDeliveries = deliveries.filter(d => {
    const matchesSearch =
      d.event_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
      String(d.payload?.reference_id ?? '').toLowerCase().includes(searchTerm.toLowerCase())
    const matchesStatus = statusFilter === 'all' || d.status === statusFilter
    return matchesSearch && matchesStatus
  })

  const getStatusIcon = (status: DeliveryStatus) => {
    switch (status) {
      case 'DELIVERED':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      case 'FAILED':
        return <AlertCircle className="h-5 w-5 text-red-500" />
      case 'QUEUED':
        return <Clock className="h-5 w-5 text-blue-500" />
      default:
        return null
    }
  }

  const getStatusBadge = (status: DeliveryStatus) => {
    const variants: Record<DeliveryStatus, any> = {
      DELIVERED: 'default',
      FAILED: 'destructive',
      QUEUED: 'outline',
    }
    return variants[status] || 'default'
  }

  const stats = {
    total: deliveries.length,
    delivered: deliveries.filter(d => d.status === 'DELIVERED').length,
    failed: deliveries.filter(d => d.status === 'FAILED').length,
    queued: deliveries.filter(d => d.status === 'QUEUED').length,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => navigate('/settings/webhooks')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <h1 className="text-3xl font-bold text-gray-900">Webhook Deliveries</h1>
        </div>
        <Button onClick={handleRefresh} disabled={refreshing}>
          <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-gray-900">{stats.total}</div>
            <p className="text-sm text-gray-600 mt-1">Total Deliveries</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-green-600">{stats.delivered}</div>
            <p className="text-sm text-gray-600 mt-1">Successful</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-red-600">{stats.failed}</div>
            <p className="text-sm text-gray-600 mt-1">Failed</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6 text-center">
            <div className="text-3xl font-bold text-yellow-600">{stats.queued}</div>
            <p className="text-sm text-gray-600 mt-1">Queued</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search by event or reference..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="DELIVERED">Delivered</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
            <SelectItem value="QUEUED">Queued</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Deliveries List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader className="h-8 w-8 text-gray-400 animate-spin" />
        </div>
      ) : filteredDeliveries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-900">No Deliveries</h3>
            <p className="text-sm text-gray-600 mt-1">
              {deliveries.length === 0
                ? 'No webhook deliveries recorded yet'
                : 'No deliveries match your filters'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredDeliveries.map(delivery => {
            const isExpanded = expandedDeliveries.has(delivery.id)
            return (
              <Card key={delivery.id} className="hover:shadow-md transition-shadow">
                <div
                  className="p-4 cursor-pointer flex items-center justify-between hover:bg-gray-50"
                  onClick={() => toggleExpandDelivery(delivery.id)}
                >
                  <div className="flex items-center gap-3 flex-1">
                    {getStatusIcon(delivery.status)}
                    <div>
                      <p className="font-semibold text-gray-900">{delivery.event_type}</p>
                      <p className="text-sm text-gray-600">
                        {new Date(delivery.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant={getStatusBadge(delivery.status)}>
                      {delivery.status}
                    </Badge>
                    {delivery.response_status !== null && (
                      <span className="text-sm font-mono text-gray-600">
                        {delivery.response_status}
                      </span>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="h-4 w-4 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="border-t p-4 space-y-4 bg-gray-50">
                    {/* Payload */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold text-gray-900 text-sm">Payload</h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleCopyPayload(delivery.payload)}
                        >
                          {copied === delivery.event_type ? (
                            <Check className="h-4 w-4 text-green-500" />
                          ) : (
                            <Copy className="h-4 w-4 text-gray-400" />
                          )}
                        </Button>
                      </div>
                      <pre className="bg-white p-3 rounded border text-xs overflow-auto max-h-64">
                        {JSON.stringify(delivery.payload, null, 2)}
                      </pre>
                    </div>

                    {/* Error Details */}
                    {delivery.status === 'FAILED' && delivery.last_error && (
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">Error</h4>
                        <div className="bg-red-50 border border-red-200 p-3 rounded text-sm text-red-700">
                          {delivery.last_error}
                        </div>
                      </div>
                    )}
                    {delivery.response_body && (
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm mb-2">Response Body</h4>
                        <pre className="bg-white p-3 rounded border text-xs overflow-auto max-h-48">
                          {delivery.response_body}
                        </pre>
                      </div>
                    )}

                    {/* Metadata */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Retry Count</p>
                        <p className="font-semibold text-gray-900">{delivery.attempts}</p>
                      </div>
                      {delivery.next_attempt_at && (
                        <div>
                          <p className="text-gray-600">Next Attempt</p>
                          <p className="font-semibold text-gray-900">
                            {new Date(delivery.next_attempt_at).toLocaleString()}
                          </p>
                        </div>
                      )}
                      {delivery.last_attempt_at && (
                        <div>
                          <p className="text-gray-600">Last Attempt</p>
                          <p className="font-semibold text-gray-900">
                            {new Date(delivery.last_attempt_at).toLocaleString()}
                          </p>
                        </div>
                      )}
                      {delivery.delivered_at && (
                        <div>
                          <p className="text-gray-600">Delivered At</p>
                          <p className="font-semibold text-gray-900">
                            {new Date(delivery.delivered_at).toLocaleString()}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Actions */}
                    {delivery.status === 'FAILED' && (
                      <Button
                        onClick={() => handleRetry(delivery.id)}
                        className="w-full"
                        size="sm"
                      >
                        Retry Delivery
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default WebhookDeliveryViewer

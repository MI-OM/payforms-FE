'use client'

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Copy,
  Check,
  AlertCircle,
  CheckCircle,
  Loader,
  Webhook,
  Play,
  MoreVertical,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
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
import {
  integrationService,
  type IntegrationEndpoint,
} from '@/services/integrationService'

export function WebhookManagementPage() {
  const navigate = useNavigate()

  const [endpoints, setEndpoints] = useState<IntegrationEndpoint[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [visibleSecrets, setVisibleSecrets] = useState<Set<string>>(new Set())

  useEffect(() => {
    loadEndpoints()
  }, [])

  const loadEndpoints = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await integrationService.listEndpoints()
      setEndpoints(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load webhooks')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateEndpoint = () => {
    navigate('/settings/webhooks/new')
  }

  const handleEditEndpoint = (endpointId: string) => {
    navigate(`/settings/webhooks/${endpointId}/edit`)
  }

  const handleDeleteEndpoint = async (endpointId: string) => {
    try {
      setDeleting(true)
      setError(null)
      await integrationService.deleteEndpoint(endpointId)
      setEndpoints(endpoints.filter(e => e.id !== endpointId))
      setShowDeleteConfirm(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete webhook')
    } finally {
      setDeleting(false)
    }
  }

  const handleTestEndpoint = async (endpointId: string) => {
    try {
      setTesting(endpointId)
      setError(null)
      const result = await integrationService.testEndpoint(endpointId)
      if (result.success) {
        alert('✅ Webhook test successful! Your endpoint received the test payload.')
      } else {
        alert(`⚠️ ${result.message}`)
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Webhook test failed')
    } finally {
      setTesting(null)
    }
  }

  const handleToggleSecret = (endpointId: string) => {
    const newSet = new Set(visibleSecrets)
    if (newSet.has(endpointId)) {
      newSet.delete(endpointId)
    } else {
      newSet.add(endpointId)
    }
    setVisibleSecrets(newSet)
  }

  const handleCopySecret = (secret: string) => {
    navigator.clipboard.writeText(secret)
    setCopied(secret)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleToggleActive = async (endpointId: string) => {
    try {
      setError(null)
      const updated = await integrationService.toggleEndpoint(endpointId)
      setEndpoints(endpoints.map(e => e.id === endpointId ? { ...e, ...updated } : e))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle webhook')
    }
  }

  const filteredEndpoints = endpoints.filter(e =>
    (e.name ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.target.toLowerCase().includes(searchTerm.toLowerCase())
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Webhooks</h1>
          <p className="text-gray-600 mt-1">
            Receive real-time notifications about payments and submissions
          </p>
        </div>
        <Button onClick={handleCreateEndpoint} size="lg">
          <Plus className="h-4 w-4 mr-2" />
          New Webhook
        </Button>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-blue-900">About Webhooks</h3>
              <p className="text-sm text-blue-700 mt-1">
                Webhooks allow you to receive real-time updates about payments, submissions, and contacts.
                We'll send POST requests to your endpoint whenever events occur. Each webhook includes a HMAC signature
                that you can verify to ensure authenticity.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Search */}
      {endpoints.length > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search webhooks..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      )}

      {/* Webhooks List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader className="h-8 w-8 text-gray-400 animate-spin" />
        </div>
      ) : filteredEndpoints.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Webhook className="h-12 w-12 text-gray-300 mx-auto mb-3" />
            <h3 className="font-semibold text-gray-900">No Webhooks Configured</h3>
            <p className="text-sm text-gray-600 mt-1">
              {endpoints.length === 0
                ? 'Create your first webhook to receive real-time notifications'
                : 'No webhooks match your search'}
            </p>
            {endpoints.length === 0 && (
              <Button onClick={handleCreateEndpoint} className="mt-4">
                <Plus className="h-4 w-4 mr-2" />
                Create Webhook
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredEndpoints.map(endpoint => (
            <Card key={endpoint.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-3 h-3 rounded-full ${
                          endpoint.active ? 'bg-green-500' : 'bg-gray-300'
                        }`}
                      />
                      <div>
                        <h3 className="font-semibold text-gray-900 text-lg">
                          {endpoint.name ?? 'Unnamed webhook'}
                        </h3>
                        <p className="text-sm text-gray-600 break-all">{endpoint.target}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Badge variant={endpoint.active ? 'default' : 'secondary'}>
                        {endpoint.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Auth Type: </span>
                      <span className="font-semibold text-gray-900">
                        HMAC
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600">Events: </span>
                      <span className="font-semibold text-gray-900">
                        {endpoint.events.length > 0 ? `${endpoint.events.length} events` : 'All events'}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-600">Created: </span>
                      <span className="font-semibold text-gray-900">
                        {new Date(endpoint.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Events */}
                  {endpoint.events.length === 0 ? (
                    <div>
                      <p className="text-xs font-semibold text-gray-700 mb-2">Subscribed Events:</p>
                      <Badge variant="outline" className="text-xs">All events</Badge>
                    </div>
                  ) : (
                    <div>
                      <p className="text-xs font-semibold text-gray-700 mb-2">Subscribed Events:</p>
                      <div className="flex flex-wrap gap-2">
                        {endpoint.events.slice(0, 5).map(event => (
                          <Badge key={event} variant="outline" className="text-xs">
                            {event}
                          </Badge>
                        ))}
                        {endpoint.events.length > 5 && (
                          <Badge variant="outline" className="text-xs">
                            +{endpoint.events.length - 5} more
                          </Badge>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Secret */}
                  <div className="bg-gray-50 p-3 rounded-lg">
                    <p className="text-xs font-semibold text-gray-700 mb-2">HMAC Secret:</p>
                    <code className="block text-sm font-mono bg-white px-2 py-1 rounded border w-fit">
                      {endpoint.secret_preview ?? '—'}
                    </code>
                    <p className="text-xs text-gray-500 mt-1">
                      The full secret is only available when the webhook is created or rotated.
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 justify-end pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/settings/webhooks/${endpoint.id}/logs`)}
                    >
                      View Logs
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTestEndpoint(endpoint.id)}
                      disabled={testing === endpoint.id}
                    >
                      <Play className="h-4 w-4 mr-2" />
                      {testing === endpoint.id ? 'Testing...' : 'Test'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditEndpoint(endpoint.id)}
                    >
                      <Edit2 className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggleActive(endpoint.id)}
                    >
                      {endpoint.active ? 'Disable' : 'Enable'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowDeleteConfirm(endpoint.id)}
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>

                    {/* Delete Confirmation */}
                    {showDeleteConfirm === endpoint.id && (
                      <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center">
                        <Card className="w-full max-w-sm">
                          <CardHeader>
                            <CardTitle>Delete Webhook?</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <p className="text-sm text-gray-600">
                              Are you sure you want to delete "{endpoint.name ?? 'Unnamed webhook'}"?
                              This action cannot be undone. No more events will be sent to this endpoint.
                            </p>
                            <div className="flex gap-2 justify-end">
                              <Button
                                variant="outline"
                                onClick={() => setShowDeleteConfirm(null)}
                                disabled={deleting}
                              >
                                Cancel
                              </Button>
                              <Button
                                variant="destructive"
                                onClick={() => handleDeleteEndpoint(endpoint.id)}
                                disabled={deleting}
                              >
                                {deleting ? 'Deleting...' : 'Delete'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export default WebhookManagementPage

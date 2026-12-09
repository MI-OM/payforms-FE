'use client'

import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Save,
  AlertCircle,
  CheckCircle,
  Loader,
  Copy,
  Check,
  Eye,
  EyeOff,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import {
  integrationService,
  AVAILABLE_EVENTS,
} from '@/services/integrationService'

export function WebhookEditor() {
  const { webhookId } = useParams<{ webhookId: string }>()
  const navigate = useNavigate()

  const isNewWebhook = webhookId === 'new'

  const [loading, setLoading] = useState(!isNewWebhook)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [hmacSecret, setHmacSecret] = useState('')
  const [active, setActive] = useState(true)
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(new Set())
  const [showSecret, setShowSecret] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!isNewWebhook) {
      loadWebhook()
    }
  }, [webhookId])

  const loadWebhook = async () => {
    if (!webhookId || webhookId === 'new') return

    try {
      setLoading(true)
      setError(null)
      const endpoint = await integrationService.getEndpoint(webhookId)
      setName(endpoint.name ?? '')
      setUrl(endpoint.target)
      // Secrets are write-only on the backend — never sent back to the client.
      setHmacSecret('')
      setActive(endpoint.active)
      setSelectedEvents(new Set(endpoint.events))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load webhook')
    } finally {
      setLoading(false)
    }
  }

  const handleEventToggle = (event: string) => {
    const newSet = new Set(selectedEvents)
    if (newSet.has(event)) {
      newSet.delete(event)
    } else {
      newSet.add(event)
    }
    setSelectedEvents(newSet)
  }

  const handleSelectAllEvents = () => {
    if (selectedEvents.size === AVAILABLE_EVENTS.length) {
      setSelectedEvents(new Set())
    } else {
      setSelectedEvents(new Set(AVAILABLE_EVENTS))
    }
  }

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Webhook name is required')
      return
    }

    if (!url.trim()) {
      setError('Endpoint URL is required')
      return
    }

    try {
      setSaving(true)
      setError(null)

      // Backend semantics: an empty events list subscribes to ALL events.
      // Selecting every available event is equivalent, so normalize to [].
      const events =
        selectedEvents.size === 0 || selectedEvents.size === AVAILABLE_EVENTS.length
          ? []
          : Array.from(selectedEvents)

      const dto = {
        name: name.trim(),
        target: url.trim(),
        events,
        active,
        ...(hmacSecret.trim() ? { secret: hmacSecret.trim() } : {}),
      }

      if (isNewWebhook) {
        await integrationService.createEndpoint({
          type: 'WEBHOOK',
          ...dto,
        })
      } else {
        await integrationService.updateEndpoint(webhookId!, dto)
      }

      setSuccess(`Webhook ${isNewWebhook ? 'created' : 'updated'} successfully!`)
      setTimeout(() => navigate('/settings/webhooks'), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save webhook')
    } finally {
      setSaving(false)
    }
  }

  const handleCopySecret = () => {
    navigator.clipboard.writeText(hmacSecret)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader className="h-8 w-8 text-gray-400 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Button variant="ghost" onClick={() => navigate('/settings/webhooks')}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>
        <h1 className="text-3xl font-bold text-gray-900">
          {isNewWebhook ? 'Create Webhook' : 'Edit Webhook'}
        </h1>
      </div>

      {/* Alerts */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {success && (
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700">{success}</AlertDescription>
        </Alert>
      )}

      {/* Basic Info */}
      <Card>
        <CardHeader>
          <CardTitle>Webhook Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Webhook Name *
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Payment Processor, Analytics Service"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Endpoint URL *
            </label>
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-domain.com/webhooks/payforms"
              type="url"
            />
            <p className="text-xs text-gray-500 mt-1">
              We'll send POST requests with event data to this URL
            </p>
          </div>

          <label className="flex items-center gap-2">
            <Checkbox checked={active} onCheckedChange={(checked) => setActive(Boolean(checked))} />
            <span className="text-sm text-gray-700">Active - receive events</span>
          </label>
        </CardContent>
      </Card>

      {/* Authentication */}
      <Card>
        <CardHeader>
          <CardTitle>Authentication</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              HMAC Secret
            </label>
            <div className="flex items-center gap-2">
              <Input
                value={hmacSecret}
                onChange={(e) => setHmacSecret(e.target.value)}
                placeholder={isNewWebhook ? 'Generate or enter a secret' : 'Leave blank to keep current secret'}
                type={showSecret ? 'text' : 'password'}
                className="flex-1"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowSecret(!showSecret)}
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button variant="outline" size="icon" onClick={handleCopySecret} disabled={!hmacSecret}>
                {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Each webhook request includes an X-Payforms-Signature header with an HMAC-SHA256
              signature you can verify with this secret. Leave blank to keep the existing secret.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Event Selection */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Events to Subscribe</CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSelectAllEvents}
          >
            {selectedEvents.size === AVAILABLE_EVENTS.length ? 'Deselect All' : 'Select All'}
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {AVAILABLE_EVENTS.map(event => (
              <label key={event} className="flex items-center gap-2">
                <Checkbox
                  checked={selectedEvents.has(event)}
                  onCheckedChange={() => handleEventToggle(event)}
                />
                <span className="text-sm text-gray-700 flex-1">{event}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-4">
            {selectedEvents.size === 0 || selectedEvents.size === AVAILABLE_EVENTS.length
              ? 'All events will be delivered'
              : `Selected: ${selectedEvents.size} of ${AVAILABLE_EVENTS.length} events`}
          </p>
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <div className="space-y-2 text-sm text-blue-700">
            <p className="font-semibold text-blue-900">Webhook Payload Structure</p>
            <p>
              Each webhook includes an <code className="bg-white px-1 py-0.5 rounded">event</code> field,
              a <code className="bg-white px-1 py-0.5 rounded">timestamp</code>, and event-specific data.
            </p>
            <p>
              Example: <code className="bg-white px-1 py-0.5 rounded text-xs block mt-1 p-1">
                {'{'}
                "event": "payment.completed", "timestamp": "2026-04-02T10:30:00Z", "data": {'{'}..{'}'}
                {'}'}
              </code>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-2 justify-end">
        <Button
          variant="outline"
          onClick={() => navigate('/settings/webhooks')}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button onClick={handleSave} disabled={saving}>
          <Save className="h-4 w-4 mr-2" />
          {saving ? 'Saving...' : 'Save Webhook'}
        </Button>
      </div>
    </div>
  )
}

export default WebhookEditor

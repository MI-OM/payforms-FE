import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { composeNotification, getNotificationDetail, listNotifications, notifyOrganization } from '../services/consoleData'
import type {
  OrganizationStatus,
  Paginated,
  PlatformNotificationDetailResponse,
  PlatformNotificationSummary,
} from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDateTime, statusTone } from '../lib/format'
import { EmptyState, Pagination, TableSkeleton } from '../components/TableBits'

const selectClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300'

type Audience = 'ALL' | 'SEGMENT' | 'ORGANIZATION'

function audienceLabel(notification: PlatformNotificationSummary): string {
  if (notification.audience_type === 'ALL') return 'All organizations'
  if (notification.audience_type === 'ORGANIZATION') {
    return notification.organization_id ? `Org: ${notification.organization_id}` : 'One organization'
  }
  const segment = notification.segment
  if (segment && typeof segment === 'object') {
    const parts = [segment.plan, segment.status].filter(Boolean)
    return parts.length ? `Segment: ${parts.join(' · ')}` : 'Segment'
  }
  return typeof segment === 'string' && segment ? `Segment: ${segment}` : 'Segment'
}

export function NotificationsPage() {
  const [audience, setAudience] = useState<Audience>('ALL')
  const [segmentPlan, setSegmentPlan] = useState('')
  const [segmentStatus, setSegmentStatus] = useState<'' | OrganizationStatus>('')
  const [organizationId, setOrganizationId] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [preview, setPreview] = useState<{ organization_id: string; email: string }[] | null>(null)

  const [history, setHistory] = useState<Paginated<PlatformNotificationSummary> | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)

  const [detail, setDetail] = useState<PlatformNotificationDetailResponse | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // Per-recipient delivery rows are only available from the detail endpoint —
  // the list projection can only show aggregate counts.
  const openDetail = async (notification: PlatformNotificationSummary) => {
    setLoadingDetail(true)
    try {
      setDetail(await getNotificationDetail(notification.id, { limit: 50 }))
    } catch (err) {
      toast({ title: 'Failed to load delivery report', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setLoadingDetail(false)
    }
  }

  const loadHistory = useCallback(async () => {
    setLoading(true)
    setHistoryError(null)
    try {
      setHistory(await listNotifications({ page, limit: 6 }))
    } catch (err) {
      setHistory(null)
      setHistoryError(err instanceof Error ? err.message : 'Could not load notification history.')
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const segmentFilter = () => {
    const segment: { plan?: string; status?: OrganizationStatus } = {}
    if (segmentPlan) segment.plan = segmentPlan
    if (segmentStatus) segment.status = segmentStatus
    return segment
  }

  const dispatchNotification = async (dryRun: boolean) => {
    if (audience === 'ORGANIZATION') {
      return notifyOrganization(organizationId.trim(), {
        subject: subject.trim() || '(no subject)',
        body: message.trim(),
        dry_run: dryRun,
      })
    }
    return composeNotification({
      audience_type: audience,
      segment: audience === 'SEGMENT' ? segmentFilter() : null,
      subject: subject.trim() || '(no subject)',
      body: message.trim(),
      dry_run: dryRun,
    })
  }

  const runPreview = async () => {
    if (audience === 'ORGANIZATION' && !organizationId.trim()) {
      toast({ title: 'Organization required', description: 'Paste the organization UUID from the Organizations screen.' })
      return
    }
    if (audience === 'SEGMENT' && !segmentPlan && !segmentStatus) {
      toast({ title: 'Segment required', description: 'Choose a plan and/or status filter.' })
      return
    }
    try {
      const result = await dispatchNotification(true)
      setPreview(result.recipients ?? [])
    } catch (err) {
      toast({ title: 'Preview failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const send = async () => {
    if (!subject.trim() || message.trim().length < 5) {
      toast({ title: 'Subject and message required', variant: 'destructive' })
      return
    }
    if (audience === 'ORGANIZATION' && !organizationId.trim()) {
      toast({ title: 'Organization required', description: 'Paste the organization UUID from the Organizations screen.', variant: 'destructive' })
      return
    }
    if (audience === 'SEGMENT' && !segmentPlan && !segmentStatus) {
      toast({ title: 'Segment required', description: 'Choose a plan and/or status filter.', variant: 'destructive' })
      return
    }
    setSending(true)
    try {
      const result = await dispatchNotification(false)
      toast({ title: 'Sent', description: `${result.notification?.sent_count ?? 0} recipient(s).` })
      setSubject('')
      setMessage('')
      setPreview(null)
      await loadHistory()
    } catch (err) {
      toast({ title: 'Send failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Notifications" subtitle="Broadcast to everyone, target a segment, or notify a single organization." />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Composer */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-slate-100 shadow-sm p-6 space-y-4">
          <h3 className="font-headline font-bold text-slate-900">Compose</h3>

          <div className="space-y-2">
            <Label className="text-slate-700">Audience</Label>
            <div className="flex gap-2">
              {([
                { value: 'ALL', label: 'All orgs' },
                { value: 'SEGMENT', label: 'Segment' },
                { value: 'ORGANIZATION', label: 'One org' },
              ] as const).map((type) => (
                <button
                  key={type.value}
                  onClick={() => setAudience(type.value)}
                  className={`px-3 h-9 rounded-lg text-sm font-semibold border transition-colors ${
                    audience === type.value ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          {audience === 'SEGMENT' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="text-slate-700">Plan</Label>
                <select value={segmentPlan} onChange={(e) => setSegmentPlan(e.target.value)} className={`${selectClass} w-full`}>
                  <option value="">Any plan</option>
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="professional">Professional</option>
                  <option value="business">Business</option>
                  <option value="enterprise">Enterprise</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label className="text-slate-700">Status</Label>
                <select
                  value={segmentStatus}
                  onChange={(e) => setSegmentStatus(e.target.value as '' | OrganizationStatus)}
                  className={`${selectClass} w-full`}
                >
                  <option value="">Any status</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="disabled">Disabled</option>
                </select>
              </div>
            </div>
          )}

          {audience === 'ORGANIZATION' && (
            <div className="space-y-2">
              <Label className="text-slate-700">Organization ID</Label>
              <Input
                value={organizationId}
                onChange={(e) => setOrganizationId(e.target.value)}
                placeholder="Organization UUID"
              />
              <p className="text-xs text-slate-400">Copy the UUID from the organization URL on the Organizations screen.</p>
            </div>
          )}

          <div className="space-y-2">
            <Label className="text-slate-700">Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Scheduled maintenance — Sunday 2am WAT" />
          </div>

          <div className="space-y-2">
            <Label className="text-slate-700">Message</Label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              placeholder="Type the announcement…"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={runPreview}>
              Dry-run preview
            </Button>
            <Button onClick={send} disabled={sending || !subject.trim() || message.trim().length < 5}>
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </div>

        {/* History */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-100 shadow-sm p-6">
          <h3 className="font-headline font-bold text-slate-900 mb-4">History</h3>
          {loading ? (
            <TableSkeleton rows={4} />
          ) : historyError ? (
            <div role="alert" className="rounded-lg border border-red-100 bg-red-50 p-4">
              <p className="text-sm font-semibold text-red-800">Could not load notification history</p>
              <p className="mt-1 break-words text-xs text-red-700">{historyError}</p>
              <Button variant="secondary" size="sm" className="mt-3" onClick={() => void loadHistory()}>
                Try again
              </Button>
            </div>
          ) : !history || history.data.length === 0 ? (
            <EmptyState title="Nothing sent yet" />
          ) : (
            <div className="space-y-4">
              {history.data.map((n) => (
                <div key={n.id} className="border-b border-slate-50 last:border-0 pb-4 last:pb-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">{n.subject}</p>
                    <StatusBadge label={n.status} tone={statusTone(n.status)} />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">
                    {audienceLabel(n)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {n.sent_count}/{n.total_recipients} sent · {formatDateTime(n.created_at)}
                  </p>
                  {n.failed_count > 0 && (
                    <p className="mt-1 text-xs text-red-500">{n.failed_count} failed — open for the delivery report.</p>
                  )}
                  <button
                    onClick={() => openDetail(n)}
                    className="mt-1 text-xs font-semibold text-slate-600 underline underline-offset-2 hover:text-slate-900"
                  >
                    Delivery report
                  </button>
                </div>
              ))}
              <Pagination page={history.page} limit={history.limit} total={history.total} onPageChange={setPage} />
            </div>
          )}
        </div>
      </div>

      {/* Dry-run preview dialog */}
      <Dialog open={!!preview} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Dry-run preview</DialogTitle>
            <DialogDescription>Recipients who would receive this message. Nothing has been sent.</DialogDescription>
          </DialogHeader>
          <div className="max-h-64 overflow-y-auto rounded-lg border border-slate-100 divide-y divide-slate-50">
            {preview?.length ? (
              preview.map((r, i) => (
                <div key={i} className="px-3 py-2 text-sm">
                  <p className="text-slate-800">{r.email}</p>
                  <p className="text-xs text-slate-400">{r.organization_id}</p>
                </div>
              ))
            ) : (
              <p className="p-4 text-sm text-slate-400">No recipients match this audience.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setPreview(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delivery report for one send */}
      <Dialog
        open={loadingDetail || !!detail}
        onOpenChange={(open) => {
          if (!open) {
            setDetail(null)
            setLoadingDetail(false)
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{detail?.notification.subject ?? 'Delivery report'}</DialogTitle>
            <DialogDescription>
              {detail
                ? `${detail.notification.sent_count} sent · ${detail.notification.failed_count} failed · ${detail.notification.skipped_count} skipped of ${detail.notification.total_recipients}`
                : 'Loading per-recipient delivery results…'}
            </DialogDescription>
          </DialogHeader>
          {loadingDetail ? (
            <TableSkeleton rows={4} />
          ) : detail && detail.deliveries.data.length > 0 ? (
            <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-100 divide-y divide-slate-50">
              {detail.deliveries.data.map((delivery) => (
                <div key={delivery.id} className="px-3 py-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800 truncate">{delivery.recipient_email}</p>
                    <p className="text-xs text-slate-400 font-mono truncate">{delivery.organization_id ?? '—'}</p>
                    {delivery.error && <p className="text-xs text-red-500 mt-0.5">{delivery.error}</p>}
                  </div>
                  <StatusBadge label={delivery.status} tone={statusTone(delivery.status)} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-400">No per-recipient rows recorded for this send.</p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDetail(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

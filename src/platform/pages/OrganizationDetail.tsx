import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  changeOrganizationStatus,
  clearOrgEntitlements,
  getOrgEntitlements,
  getOrganizationDetail,
  listOrganizationStatusEvents,
  listUsers,
  notifyOrganization,
  setOrgEntitlements,
  startImpersonation,
  listPlans,
  type PlanCatalogItem,
} from '../services/consoleData'
import type { OrgDetailResponse, OrgEntitlementsView, OrgStatusEvent, PlatformUserSummary } from '../types'
import { setActiveImpersonation } from '../lib/impersonation'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDate, formatDateTime, formatNumber, planTone, statusTone } from '../lib/format'
import { TableSkeleton } from '../components/TableBits'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'

type TabKey = 'overview' | 'limits' | 'members' | 'history' | 'support'

const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'limits', label: 'Plan & Limits' },
  { key: 'members', label: 'Members' },
  { key: 'history', label: 'Status History' },
  { key: 'support', label: 'Support Tools' },
]

const LIMIT_METRICS: { key: keyof OrgEntitlementsView['effective']['soft_limits']; label: string; overrideKey: string }[] = [
  { key: 'contacts', label: 'Contacts', overrideKey: 'contacts_limit' },
  { key: 'monthly_submissions', label: 'Submissions / month', overrideKey: 'monthly_submissions_limit' },
  { key: 'monthly_email_sends', label: 'Emails / month', overrideKey: 'monthly_email_sends_limit' },
  { key: 'staff_users', label: 'Staff seats', overrideKey: 'staff_users_limit' },
  { key: 'forms', label: 'Forms', overrideKey: 'forms_limit' },
  { key: 'storage_gb', label: 'Storage (GB)', overrideKey: 'storage_gb_limit' },
]

const PLAN_CHOICES = ['free', 'starter', 'professional', 'business', 'enterprise']

export function OrganizationDetail() {
  const { organizationId } = useParams<{ organizationId: string }>()
  const navigate = useNavigate()
  const [detail, setDetail] = useState<OrgDetailResponse | null>(null)
  const [members, setMembers] = useState<PlatformUserSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<TabKey>('overview')

  const [statusDialogOpen, setStatusDialogOpen] = useState(false)
  const [nextStatus, setNextStatus] = useState<'active' | 'suspended' | 'disabled'>('suspended')
  const [statusReason, setStatusReason] = useState('')
  const [suspendDays, setSuspendDays] = useState('7')
  const [savingStatus, setSavingStatus] = useState(false)

  const [notifyOpen, setNotifyOpen] = useState(false)
  const [notifySubject, setNotifySubject] = useState('')
  const [notifyMessage, setNotifyMessage] = useState('')
  const [sendingNotify, setSendingNotify] = useState(false)

  const [impersonateOpen, setImpersonateOpen] = useState(false)
  const [impersonateReason, setImpersonateReason] = useState('')
  const [impersonateMinutes, setImpersonateMinutes] = useState('30')
  const [startingImpersonation, setStartingImpersonation] = useState(false)

  const [fullHistory, setFullHistory] = useState<OrgStatusEvent[] | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(false)

  const [entitlements, setEntitlements] = useState<OrgEntitlementsView | null>(null)
  const [entLoading, setEntLoading] = useState(false)
  const [entSaving, setEntSaving] = useState(false)
  const [entError, setEntError] = useState<string | null>(null)
  // Draft edits: metric key → string (empty = inherit plan default)
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({})
  const [draftPlan, setDraftPlan] = useState('')
  const [draftNotes, setDraftNotes] = useState('')
  // Plan catalog for preview
  const [plansCatalog, setPlansCatalog] = useState<PlanCatalogItem[]>([])
  const [plansLoading, setPlansLoading] = useState(false)

  const load = useCallback(async () => {
    if (!organizationId) return
    setLoading(true)
    setError(null)
    try {
      const [orgDetail, usersPage] = await Promise.all([
        getOrganizationDetail(organizationId),
        listUsers({ organization_id: organizationId, limit: 50 }),
      ])
      setDetail(orgDetail)
      setMembers(usersPage.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organization')
    } finally {
      setLoading(false)
    }
  }, [organizationId])

  const loadEntitlements = useCallback(async () => {
    if (!organizationId) return
    setEntLoading(true)
    setEntError(null)
    try {
      const view = await getOrgEntitlements(organizationId)
      setEntitlements(view)
      const draft: Record<string, string> = {}
      for (const metric of LIMIT_METRICS) {
        const value = view.overrides?.[metric.overrideKey as keyof typeof view.overrides]
        draft[metric.key] = typeof value === 'number' ? String(value) : ''
      }
      setDraftLimits(draft)
      setDraftPlan(view.plan)
      setDraftNotes(view.overrides?.notes ?? '')
    } catch (err) {
      setEntError(err instanceof Error ? err.message : 'Failed to load entitlements')
    } finally {
      setEntLoading(false)
    }
  }, [organizationId])

  const loadPlans = useCallback(async () => {
    if (plansCatalog.length > 0) return // Already loaded
    setPlansLoading(true)
    try {
      const result = await listPlans()
      setPlansCatalog(result.data)
    } catch (err) {
      console.error('Failed to load plans catalog:', err)
    } finally {
      setPlansLoading(false)
    }
  }, [plansCatalog.length])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (tab === 'limits' && !entitlements && !entLoading) {
      loadEntitlements()
    }
    if (tab === 'limits' && !plansLoading) {
      loadPlans()
    }
  }, [tab, organizationId, entitlements, entLoading, loadEntitlements, plansLoading, loadPlans])

  const saveEntitlements = async () => {
    if (!organizationId || !entitlements) return
    setEntSaving(true)
    try {
      const payload: Record<string, number | null | string> = {}
      if (draftPlan !== entitlements.plan) payload.plan = draftPlan
      for (const metric of LIMIT_METRICS) {
        const current = entitlements.overrides?.[metric.overrideKey as keyof typeof entitlements.overrides]
        const raw = (draftLimits[metric.key] ?? '').trim()
        if (raw === '') {
          if (typeof current === 'number') payload[metric.overrideKey] = null // clear
        } else {
          const num = parseInt(raw, 10)
          if (!Number.isFinite(num) || num < 1) {
            toast({ title: 'Invalid limit', description: `${metric.label} must be a positive number.`, variant: 'destructive' })
            setEntSaving(false)
            return
          }
          if (num !== current) payload[metric.overrideKey] = num
        }
      }
      if (draftNotes !== (entitlements.overrides?.notes ?? '')) payload.notes = draftNotes.trim() || null

      if (Object.keys(payload).length === 0) {
        toast({ title: 'No changes to save' })
        setEntSaving(false)
        return
      }

      const view = await setOrgEntitlements(organizationId, payload as never)
      setEntitlements(view)
      toast({ title: 'Entitlements saved', description: 'Effective limits updated. The action is in the audit trail.' })
      if (payload.plan) await load() // plan badge on header
    } catch (err) {
      toast({ title: 'Save failed', description: err instanceof Error ? err.message : 'Unknown error', variant: 'destructive' })
    } finally {
      setEntSaving(false)
    }
  }

  const clearEntitlements = async () => {
    if (!organizationId) return
    setEntSaving(true)
    try {
      await clearOrgEntitlements(organizationId)
      toast({ title: 'Overrides cleared', description: 'All limits fall back to the plan defaults.' })
      await loadEntitlements()
      await load()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setEntSaving(false)
    }
  }

  const openStatusDialog = (status: 'active' | 'suspended' | 'disabled') => {
    setNextStatus(status)
    setStatusReason('')
    setStatusDialogOpen(true)
  }

  const submitStatusChange = async () => {
    if (!organizationId || !detail) return
    if (statusReason.trim().length < 5) {
      toast({ title: 'Reason required', description: 'Give a reason of at least 5 characters.', variant: 'destructive' })
      return
    }
    setSavingStatus(true)
    try {
      const expiresAt =
        nextStatus === 'suspended' ? new Date(Date.now() + Number(suspendDays) * 24 * 60 * 60 * 1000).toISOString() : undefined
      await changeOrganizationStatus(organizationId, {
        status: nextStatus,
        reason: statusReason.trim(),
        expires_at: expiresAt,
      })
      toast({ title: 'Status updated', description: `${detail.organization.name} is now ${nextStatus}.` })
      setStatusDialogOpen(false)
      await load()
    } catch (err) {
      toast({
        title: 'Failed to update status',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      })
    } finally {
      setSavingStatus(false)
    }
  }

  const submitNotify = async () => {
    if (!organizationId || !detail) return
    if (!notifySubject.trim() || notifyMessage.trim().length < 5) {
      toast({ title: 'Subject and message required', variant: 'destructive' })
      return
    }
    setSendingNotify(true)
    try {
      // Organization-scoped route: the send is attributed to this org in the
      // audit trail rather than to a generic audience-of-one broadcast.
      const result = await notifyOrganization(organizationId, {
        subject: notifySubject.trim(),
        body: notifyMessage.trim(),
      })
      toast({
        title: 'Notification sent',
        description: `${result.notification?.sent_count ?? 0} admin recipient(s) at ${detail.organization.name}.`,
      })
      setNotifyOpen(false)
      setNotifySubject('')
      setNotifyMessage('')
    } catch (err) {
      toast({ title: 'Failed to send', description: err instanceof Error ? err.message : 'Unknown error', variant: 'destructive' })
    } finally {
      setSendingNotify(false)
    }
  }

  const submitImpersonate = async () => {
    if (!organizationId || !detail) return
    if (impersonateReason.trim().length < 5) {
      toast({ title: 'Reason required', description: 'Impersonation requires a reason (min 5 characters).', variant: 'destructive' })
      return
    }
    setStartingImpersonation(true)
    try {
      const result = await startImpersonation(organizationId, {
        reason: impersonateReason.trim(),
        duration_minutes: Number(impersonateMinutes) || 30,
      })

      // The tenant token is kept apart from the platform session and drives the
      // console-wide banner until it expires or an operator ends the session.
      setActiveImpersonation({
        session_id: result.session.id,
        organization_id: result.organization.id,
        organization_name: result.organization.name,
        reason: result.session.reason,
        platform_user_email: result.banner.platform_user_email,
        expires_at: result.session.expires_at,
        access_token: result.access_token,
      })

      toast({
        title: 'Impersonation started',
        description: `Acting as ${result.session.target_user_email} at ${result.organization.name} until ${formatDateTime(result.session.expires_at)}.`,
      })
      setImpersonateOpen(false)
      setImpersonateReason('')
      navigate('/dashboard')
    } catch (err) {
      toast({
        title: 'Failed to start impersonation',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'destructive',
      })
    } finally {
      setStartingImpersonation(false)
    }
  }

  const loadFullHistory = async () => {
    if (!organizationId) return
    setLoadingHistory(true)
    try {
      const page = await listOrganizationStatusEvents(organizationId, { page: 1, limit: 50 })
      setFullHistory(page.data)
    } catch (err) {
      toast({ title: 'Failed to load history', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setLoadingHistory(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <TableSkeleton rows={6} />
        </div>
      </div>
    )
  }

  if (error || !detail) {
    return (
      <div className="max-w-6xl mx-auto">
        <p className="text-sm text-red-600">{error ?? 'Organization not found'}</p>
        <Link to="/platform/organizations" className="text-sm text-blue-600 underline mt-2 inline-block">
          Back to organizations
        </Link>
      </div>
    )
  }

  const { organization, counts, status_events: statusEvents } = detail

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title={organization.name}
        subtitle={organization.email}
        actions={
          detail.status.is_blocked ? (
            <Button onClick={() => openStatusDialog('active')} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              Restore access
            </Button>
          ) : (
            <Button onClick={() => openStatusDialog('suspended')} variant="outline" className="text-red-600 border-red-200 hover:bg-red-50">
              Suspend
            </Button>
          )
        }
      />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        <StatusBadge label={organization.plan} tone={planTone(organization.plan)} />
        <StatusBadge label={detail.status.status} tone={statusTone(detail.status.status)} />
        {!organization.email_verified && <StatusBadge label="email unverified" tone="amber" />}
        <span className="text-xs text-slate-400">Created {formatDate(organization.created_at)}</span>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 mb-6">
        <nav className="flex gap-6">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`pb-3 text-sm font-headline font-semibold border-b-2 transition-colors ${
                tab === t.key
                  ? 'border-slate-900 text-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {Object.entries(counts).map(([key, value]) => (
              <div key={key} className="bg-white rounded-xl border border-slate-100 shadow-sm p-4">
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{key}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 font-headline">{formatNumber(value)}</p>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-4">Profile</p>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8 text-sm">
              <div>
                <dt className="text-slate-400">Subdomain</dt>
                <dd className="text-slate-800 font-medium">{organization.subdomain ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Custom domain</dt>
                <dd className="text-slate-800 font-medium">{organization.custom_domain ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Email verified</dt>
                <dd className="text-slate-800 font-medium">{organization.email_verified ? 'Yes' : 'No'}</dd>
              </div>
              <div>
                <dt className="text-slate-400">Plan</dt>
                <dd className="text-slate-800 font-medium capitalize">{organization.plan}</dd>
              </div>
              {detail.status.status !== 'active' && (
                <>
                  <div>
                    <dt className="text-slate-400">Status reason</dt>
                    <dd className="text-slate-800 font-medium">{detail.status.reason ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-400">Suspended until</dt>
                    <dd className="text-slate-800 font-medium">{formatDateTime(detail.status.suspended_until)}</dd>
                  </div>
                </>
              )}
            </dl>
          </div>
        </div>
      )}

      {tab === 'limits' && (
        <div className="space-y-6">
          {entLoading ? (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
              <TableSkeleton rows={6} />
            </div>
          ) : entError ? (
            <div className="p-6 text-sm text-red-600">{entError}</div>
          ) : entitlements ? (
            <>
              {/* Plan selector */}
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
                <div className="flex flex-col sm:flex-row sm:items-end gap-4">
                  <div className="space-y-2">
                    <Label className="text-slate-700">Billing plan (tier)</Label>
                    <select
                      value={draftPlan}
                      onChange={(e) => setDraftPlan(e.target.value)}
                      className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300"
                    >
                      {PLAN_CHOICES.map((p) => (
                        <option key={p} value={p}>
                          {p.charAt(0).toUpperCase() + p.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2 flex-1">
                    <Label className="text-slate-700">Deal notes (visible to operators)</Label>
                    <Input
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                      placeholder="e.g. Annual deal signed Oct 2026 — priority support"
                      maxLength={500}
                    />
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-400">
                  {entitlements.overrides
                    ? `Overrides active — set by ${entitlements.set_by_email ?? 'unknown'} · ${formatDateTime(entitlements.updated_at)}`
                    : 'No overrides — limits follow the plan defaults.'}
                </p>
              </div>

              {/* Limits editor */}
              <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="px-6 pt-5 pb-2">
                  <h3 className="font-headline font-bold text-slate-900">Negotiated limits</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Set a number to override that limit for this organization. Leave empty to inherit the plan default.
                    Overrides apply as both soft and hard limits.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                        <th className="px-6 py-3 font-semibold">Metric</th>
                        <th className="px-6 py-3 font-semibold">Current effective (soft / hard)</th>
                        <th className="px-6 py-3 font-semibold">Override</th>
                        <th className="px-6 py-3 font-semibold">After save</th>
                      </tr>
                    </thead>
                    <tbody>
                      {LIMIT_METRICS.map((metric) => {
                        const effSoft = entitlements.effective.soft_limits[metric.key]
                        const effHard = entitlements.effective.hard_limits[metric.key]
                        const overrideRaw = entitlements.overrides?.[metric.overrideKey as keyof typeof entitlements.overrides]
                        const isOverridden = typeof overrideRaw === 'number'
                        const draftRaw = (draftLimits[metric.key] ?? '').trim()
                        const draftNum = draftRaw ? parseInt(draftRaw, 10) : NaN
                        const dirty = draftRaw !== (isOverridden ? String(overrideRaw) : '')
                        
                        // Compute what the limit will be after save
                        let afterSaveLabel: string
                        let afterSaveSoft: number
                        let afterSaveHard: number
                        
                        if (draftRaw) {
                          // User entered a number
                          if (Number.isFinite(draftNum)) {
                            afterSaveLabel = formatNumber(draftNum)
                            afterSaveSoft = draftNum
                            afterSaveHard = draftNum
                          } else {
                            afterSaveLabel = '—'
                            afterSaveSoft = effSoft
                            afterSaveHard = effHard
                          }
                        } else {
                          // Empty = inherit plan default
                          const previewPlan = plansCatalog.find(p => p.tier === draftPlan)
                          if (previewPlan) {
                            afterSaveSoft = previewPlan.soft_limits[metric.key]
                            afterSaveHard = previewPlan.hard_limits[metric.key]
                            afterSaveLabel = `${formatNumber(afterSaveSoft)} / ${formatNumber(afterSaveHard)}`
                          } else {
                            // Fallback if plan not loaded yet
                            afterSaveLabel = isOverridden ? 'plan default' : formatNumber(effSoft)
                            afterSaveSoft = effSoft
                            afterSaveHard = effHard
                          }
                        }
                        
                        const planChanged = draftPlan !== entitlements.plan
                        const limitsWillChange = afterSaveSoft !== effSoft || afterSaveHard !== effHard

                        return (
                          <tr key={metric.key} className="border-b border-slate-50 last:border-0">
                            <td className="px-6 py-3 font-medium text-slate-800">
                              {metric.label}
                              {isOverridden && <span className="ml-2 text-[10px] font-bold text-amber-600 uppercase">overridden</span>}
                            </td>
                            <td className="px-6 py-3 text-slate-500 font-mono text-xs">
                              {formatNumber(effSoft)} / {formatNumber(effHard)}
                            </td>
                            <td className="px-6 py-3">
                              <input
                                type="number"
                                min={1}
                                value={draftLimits[metric.key] ?? ''}
                                onChange={(e) => setDraftLimits((prev) => ({ ...prev, [metric.key]: e.target.value }))}
                                placeholder="inherit plan"
                                className="w-36 h-9 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
                              />
                            </td>
                            <td className="px-6 py-3 font-semibold text-slate-900">
                              {afterSaveLabel}
                              {(dirty || planChanged) && limitsWillChange && (
                                <span className="ml-2 text-[10px] text-blue-600 font-bold uppercase">
                                  {planChanged && !draftRaw ? 'plan change' : 'draft'}
                                </span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex justify-end gap-2 p-4 border-t border-slate-100">
                  {entitlements.overrides && (
                    <Button variant="secondary" disabled={entSaving} onClick={clearEntitlements}>
                      Clear all overrides
                    </Button>
                  )}
                  <Button onClick={saveEntitlements} disabled={entSaving}>
                    {entSaving ? 'Saving…' : 'Save entitlements'}
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}

      {tab === 'members' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {member.first_name} {member.last_name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{member.email}</td>
                  <td className="px-4 py-3">
                    <StatusBadge label={member.role} tone={member.role === 'ADMIN' ? 'blue' : 'slate'} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge label={member.is_active ? 'active' : 'disabled'} tone={statusTone(member.is_active ? 'active' : 'disabled')} />
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(member.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {members.length === 0 && <p className="p-6 text-sm text-slate-400">No members found.</p>}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
            <p className="text-sm text-slate-500">
              {fullHistory
                ? `Full history — ${fullHistory.length} event(s) loaded from the paginated endpoint.`
                : 'The detail response embeds the 10 most recent events.'}
            </p>
            <Button size="sm" variant="secondary" onClick={loadFullHistory} disabled={loadingHistory}>
              {loadingHistory ? 'Loading…' : fullHistory ? 'Reload full history' : 'Load full history'}
            </Button>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Change</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
                <th className="px-4 py-3 font-semibold">Actor</th>
                <th className="px-4 py-3 font-semibold">Expires</th>
              </tr>
            </thead>
            <tbody>
              {(fullHistory ?? statusEvents).map((event) => (
                <tr key={event.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(event.created_at)}</td>
                  <td className="px-4 py-3">
                    <span className="text-slate-400 capitalize">{event.previous_status}</span>
                    <span className="mx-2 text-slate-300">→</span>
                    <span className="font-medium text-slate-800 capitalize">{event.new_status}</span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs truncate">{event.reason ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{event.actor_email ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(event.expires_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {(fullHistory ?? statusEvents).length === 0 && (
            <p className="p-6 text-sm text-slate-400">No status events.</p>
          )}
        </div>
      )}

      {tab === 'support' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-6">
            <h3 className="font-headline font-bold text-slate-900">Notify organization admins</h3>
            <p className="mt-1 text-sm text-slate-500">
              Send an in-app announcement to this organization's active admins. Every send is recorded in the audit trail.
            </p>
            <Button className="mt-4" onClick={() => setNotifyOpen(true)}>
              Compose notification
            </Button>
          </div>
          <div className="bg-white rounded-xl border border-red-100 shadow-sm p-6">
            <h3 className="font-headline font-bold text-slate-900">Impersonate an admin</h3>
            <p className="mt-1 text-sm text-slate-500">
              Open a time-boxed session (max 60 min) as this organization's primary admin. Reason-required, banner-visible
              and fully audited. A SUPER operator can end it at any time.
            </p>
            <Button
              className="mt-4 bg-red-600 hover:bg-red-700 text-white"
              onClick={() => setImpersonateOpen(true)}
              disabled={detail.status.is_blocked}
            >
              Start impersonation
            </Button>
            {detail.status.is_blocked && (
              <p className="mt-2 text-xs text-red-500">Unavailable while the organization is blocked.</p>
            )}
          </div>
        </div>
      )}

      {/* Status change dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {nextStatus === 'active' ? 'Restore organization' : nextStatus === 'suspended' ? 'Suspend organization' : 'Disable organization'}
            </DialogTitle>
            <DialogDescription>
              {nextStatus === 'active'
                ? 'Access is restored immediately for logins and public forms.'
                : 'A hard stop blocks tenant logins and public payment forms immediately.'}
            </DialogDescription>
          </DialogHeader>

            {nextStatus === 'suspended' && (
              <div className="space-y-2">
                <Label className="text-slate-700">Suspend for</Label>
                <select
                  value={suspendDays}
                  onChange={(e) => setSuspendDays(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
                >
                  <option value="1">1 day</option>
                  <option value="3">3 days</option>
                  <option value="7">7 days</option>
                  <option value="14">14 days</option>
                  <option value="30">30 days</option>
                </select>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-slate-700">Reason (recorded in the audit trail)</Label>
              <textarea
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                rows={3}
                placeholder="e.g. Unresolved chargeback dispute"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={submitStatusChange}
              disabled={savingStatus || statusReason.trim().length < 5}
              className={nextStatus === 'active' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-red-600 hover:bg-red-700 text-white'}
            >
              {savingStatus ? 'Saving…' : nextStatus === 'active' ? 'Restore' : nextStatus === 'suspended' ? 'Suspend' : 'Disable'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Notify dialog */}
      <Dialog open={notifyOpen} onOpenChange={setNotifyOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Notify {organization.name} admins</DialogTitle>
            <DialogDescription>Emailed to every active admin of this organization.</DialogDescription>
          </DialogHeader>
            <div className="space-y-2">
              <Label className="text-slate-700">Subject</Label>
              <Input value={notifySubject} onChange={(e) => setNotifySubject(e.target.value)} placeholder="Scheduled maintenance" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-700">Message</Label>
              <textarea
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
                rows={4}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setNotifyOpen(false)}>
              Cancel
            </Button>
            <Button onClick={submitNotify} disabled={sendingNotify || !notifySubject.trim() || notifyMessage.trim().length < 5}>
              {sendingNotify ? 'Sending…' : 'Send'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Impersonation dialog */}
      <Dialog open={impersonateOpen} onOpenChange={setImpersonateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Start impersonation</DialogTitle>
            <DialogDescription>
              You will act as this organization's primary admin. The session is time-boxed, shows a persistent banner and
              is fully audited.
            </DialogDescription>
          </DialogHeader>
            <div className="space-y-2">
              <Label className="text-slate-700">Reason (required, min 5 characters)</Label>
              <textarea
                value={impersonateReason}
                onChange={(e) => setImpersonateReason(e.target.value)}
                rows={3}
                placeholder="e.g. Investigating missing submissions report"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-700">Session length</Label>
              <select
                value={impersonateMinutes}
                onChange={(e) => setImpersonateMinutes(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
              >
                <option value="10">10 minutes</option>
                <option value="30">30 minutes</option>
                <option value="60">60 minutes</option>
              </select>
            </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setImpersonateOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={submitImpersonate}
              disabled={startingImpersonation || impersonateReason.trim().length < 5}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {startingImpersonation ? 'Starting…' : 'Start session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  clearFlagOverride,
  deleteFeatureFlag,
  deleteSetting,
  getSetting,
  listFeatureFlags,
  listFlagOverrides,
  listSettings,
  resolveFeatureFlag,
  setFeatureFlag,
  setFlagOverride,
  setSetting,
  getOrgEntitlements,
  setOrgEntitlements,
  clearOrgEntitlements,
} from '../services/consoleData'
import type {
  FeatureFlagOverrideView,
  FeatureFlagView,
  PlatformSettingView,
  ResolvedFeatureFlag,
  OrgEntitlementsView,
  OrgEntitlementLimits,
} from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDateTime, formatNumber } from '../lib/format'
import { EmptyState, TableSkeleton } from '../components/TableBits'

type TabKey = 'settings' | 'flags' | 'entitlements'

const LIMIT_METRICS: { key: keyof OrgEntitlementsView['effective']['soft_limits']; label: string; overrideKey: string }[] = [
  { key: 'contacts', label: 'Contacts', overrideKey: 'contacts_limit' },
  { key: 'monthly_submissions', label: 'Submissions / month', overrideKey: 'monthly_submissions_limit' },
  { key: 'monthly_email_sends', label: 'Emails / month', overrideKey: 'monthly_email_sends_limit' },
  { key: 'staff_users', label: 'Staff seats', overrideKey: 'staff_users_limit' },
  { key: 'forms', label: 'Forms', overrideKey: 'forms_limit' },
  { key: 'storage_gb', label: 'Storage (GB)', overrideKey: 'storage_gb_limit' },
]

const PLAN_CHOICES = ['free', 'starter', 'professional', 'business', 'enterprise']

export function PlatformSettingsPage() {
  const [tab, setTab] = useState<TabKey>('settings')
  const [search, setSearch] = useState('')

  const [settings, setSettings] = useState<PlatformSettingView[]>([])
  const [loadingSettings, setLoadingSettings] = useState(true)
  const [editTarget, setEditTarget] = useState<PlatformSettingView | null>(null)
  const [editValue, setEditValue] = useState('')

  const [flags, setFlags] = useState<FeatureFlagView[]>([])
  const [loadingFlags, setLoadingFlags] = useState(true)
  const [overridesFlag, setOverridesFlag] = useState<FeatureFlagView | null>(null)
  const [overrides, setOverrides] = useState<FeatureFlagOverrideView[]>([])
  const [newOverrideOrg, setNewOverrideOrg] = useState('')
  const [newOverrideEnabled, setNewOverrideEnabled] = useState(false)
  const [newOverrideReason, setNewOverrideReason] = useState('')

  const [resolveOrg, setResolveOrg] = useState('')
  const [resolved, setResolved] = useState<ResolvedFeatureFlag | null>(null)
  const [resolving, setResolving] = useState(false)

  const [organizationId, setOrganizationId] = useState('')
  const [entitlements, setEntitlements] = useState<OrgEntitlementsView | null>(null)
  const [entLoading, setEntLoading] = useState(false)
  const [entSaving, setEntSaving] = useState(false)
  const [entError, setEntError] = useState<string | null>(null)

  const [draftPlan, setDraftPlan] = useState('')
  const [draftNotes, setDraftNotes] = useState('')
  // Draft edits: metric key → string (empty = inherit plan default)
  const [draftLimits, setDraftLimits] = useState<Record<string, string>>({})

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true)
    try {
      const result = await listSettings({ search })
      setSettings(result.data)
    } finally {
      setLoadingSettings(false)
    }
  }, [search])

  const loadFlags = useCallback(async () => {
    setLoadingFlags(true)
    try {
      const result = await listFeatureFlags()
      setFlags(result.data)
    } finally {
      setLoadingFlags(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(loadSettings, search ? 350 : 0)
    return () => clearTimeout(timer)
  }, [loadSettings, search])

  useEffect(() => {
    loadFlags()
  }, [loadFlags])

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

  useEffect(() => {
    if (organizationId && !entLoading) {
      loadEntitlements()
    }
  }, [organizationId, entLoading, loadEntitlements])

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
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setEntSaving(false)
    }
  }

  const saveSetting = async () => {
    if (!editTarget) return
    try {
      await setSetting(editTarget.key, editValue)
      toast({ title: 'Setting saved', description: editTarget.key })
      setEditTarget(null)
      await loadSettings()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const toggleFlag = async (flag: FeatureFlagView) => {
    try {
      await setFeatureFlag(flag.key, !flag.enabled)
      toast({ title: `Flag ${flag.key} ${!flag.enabled ? 'enabled' : 'disabled'}` })
      await loadFlags()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const openOverrides = async (flag: FeatureFlagView) => {
    setOverridesFlag(flag)
    setOverrides(await listFlagOverrides(flag.key))
    setNewOverrideOrg('')
    setNewOverrideEnabled(false)
    setNewOverrideReason('')
    setResolveOrg('')
    setResolved(null)
  }

  const checkResolved = async () => {
    if (!overridesFlag) return
    setResolving(true)
    try {
      setResolved(await resolveFeatureFlag(overridesFlag.key, resolveOrg.trim() || null))
    } catch (err) {
      toast({ title: 'Resolve failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setResolving(false)
    }
  }

  // Open the editor with the value the API reports now, not the possibly stale
  // copy held by the list.
  const openSettingEditor = async (setting: PlatformSettingView) => {
    setEditTarget(setting)
    setEditValue(setting.value ?? '')
    try {
      const current = await getSetting(setting.key)
      setEditTarget(current)
      setEditValue(current.value ?? '')
    } catch {
      // Keep the list copy; the editor is still usable.
    }
  }

  const removeSetting = async (setting: PlatformSettingView) => {
    try {
      await deleteSetting(setting.key)
      toast({ title: 'Setting deleted', description: `${setting.key} will fall back to its default.` })
      await loadSettings()
    } catch (err) {
      toast({ title: 'Delete failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const removeFlag = async (flag: FeatureFlagView) => {
    try {
      await deleteFeatureFlag(flag.key)
      toast({ title: 'Flag deleted', description: `${flag.key} and its per-org overrides were removed.` })
      await loadFlags()
    } catch (err) {
      toast({ title: 'Delete failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const addOverride = async () => {
    if (!overridesFlag) return
    if (!newOverrideOrg.trim()) {
      toast({ title: 'Organization required', variant: 'destructive' })
      return
    }
    try {
      await setFlagOverride(overridesFlag.key, newOverrideOrg.trim(), { enabled: newOverrideEnabled, reason: newOverrideReason.trim() || undefined })
      toast({ title: 'Override saved' })
      setOverrides(await listFlagOverrides(overridesFlag.key))
      setNewOverrideOrg('')
      setNewOverrideReason('')
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const removeOverride = async (organizationId: string) => {
    if (!overridesFlag) return
    await clearFlagOverride(overridesFlag.key, organizationId)
    setOverrides(await listFlagOverrides(overridesFlag.key))
    toast({ title: 'Override cleared' })
  }

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Settings" subtitle="Global platform configuration, feature flags and per-organization overrides." />

      <div className="border-b border-slate-200 mb-6">
        <nav className="flex gap-6">
          {(
            [
              { key: 'settings', label: 'Settings' },
              { key: 'flags', label: 'Feature Flags' },
              { key: 'entitlements', label: 'Plan & Limits' },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`pb-3 text-sm font-headline font-semibold border-b-2 transition-colors ${
                tab === t.key ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'settings' && (
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="p-4 border-b border-slate-100">
            <Input
              placeholder="Search settings…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 sm:max-w-xs"
            />
          </div>
          {loadingSettings ? (
            <TableSkeleton rows={5} />
          ) : settings.length === 0 ? (
            <EmptyState title="No settings found" />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">Key</th>
                    <th className="px-4 py-3 font-semibold">Value</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Updated</th>
                    <th className="px-4 py-3 font-semibold"></th>
                  </tr>
                </thead>
                <tbody>
                  {settings.map((setting) => (
                    <tr key={setting.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-semibold text-slate-800">{setting.key}</p>
                        <p className="text-xs text-slate-400 mt-0.5 max-w-md truncate">{setting.description ?? ''}</p>
                      </td>
                      <td className="px-4 py-3">
                        {setting.is_secret ? (
                          <span className="inline-flex items-center gap-2">
                            <StatusBadge label="secret" tone="amber" />
                            <span className="text-xs text-slate-400">{setting.has_value ? 'value stored' : 'no value'}</span>
                          </span>
                        ) : (
                          <span className="font-mono text-xs text-slate-700">{setting.value ?? '—'}</span>
                        )
                        }
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={setting.category} tone="slate" />
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDateTime(setting.updated_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={setting.is_secret}
                            onClick={() => openSettingEditor(setting)}
                          >
                            Edit
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => removeSetting(setting)}>
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'flags' && (
        <div className="space-y-4">
          {loadingFlags ? (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
              <TableSkeleton rows={4} />
            </div>
          ) : flags.length === 0 ? (
            <EmptyState title="No feature flags defined" />
          ) : (
            flags.map((flag) => (
              <div key={flag.id} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-sm font-semibold text-slate-900">{flag.key}</p>
                    <StatusBadge label={flag.enabled ? 'enabled' : 'disabled'} tone={flag.enabled ? 'green' : 'slate'} />
                  </div>
                  <p className="text-sm text-slate-500 mt-1">{flag.description ?? '—'}</p>
                  <p className="text-xs text-slate-400 mt-1">Updated {formatDateTime(flag.updated_at)}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button variant="secondary" size="sm" onClick={() => removeFlag(flag)}>
                    Delete
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openOverrides(flag)}>
                    Overrides
                  </Button>
                  <button
                    onClick={() => toggleFlag(flag)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      flag.enabled ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                    role="switch"
                    aria-checked={flag.enabled}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        flag.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'entitlements' && (
        <div className="space-y-6">
          {organizationId ? (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
              {entLoading ? (
                <TableSkeleton rows={6} />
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
                            const draftRaw = (draftLimits?.[metric.key] ?? '').trim()
                            const draftNum = draftRaw ? parseInt(draftRaw, 10) : NaN
                            const dirty = draftRaw !== (isOverridden ? String(overrideRaw) : '')
                            const afterSaveLabel = draftRaw
                              ? Number.isFinite(draftNum)
                                ? formatNumber(draftNum)
                                : '—'
                              : isOverridden
                                ? 'plan default'
                                : formatNumber(effSoft)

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
                                    value={draftRaw ?? ''}
                                    onChange={(e) => setDraftLimits((prev) => ({ ...prev, [metric.key]: e.target.value }))}
                                    placeholder="inherit plan"
                                    className="w-36 h-9 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
                                  />
                                </td>
                                <td className="px-6 py-3 font-semibold text-slate-900">
                                  {afterSaveLabel}
                                  {dirty && <span className="ml-2 text-[10px] text-blue-600 font-bold uppercase">draft</span>}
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
          ) : (
            <EmptyState
              title="Select an organization first"
              hint="Choose an organization from the platform to view and edit its entitlements."
            />
          )}
        </div>
      )}

      {/* Edit setting dialog */}
      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-base">{editTarget?.key}</DialogTitle>
            <DialogDescription>{editTarget?.description}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label className="text-slate-700">Value ({editTarget?.value_type})</Label>
            <Input value={editValue} onChange={(e) => setEditValue(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={saveSetting}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overrides dialog */}
      <Dialog open={!!overridesFlag} onOpenChange={(open) => !open && setOverridesFlag(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Overrides — {overridesFlag?.key}</DialogTitle>
            <DialogDescription>Per-organization override of the global flag value.</DialogDescription>
          </DialogHeader>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {overrides.length === 0 ? (
              <p className="text-sm text-slate-400">No overrides. The global value applies everywhere.</p>
            ) : (
              overrides.map((override) => (
                <div key={override.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-mono text-slate-800 truncate">{override.organization_id}</p>
                    <p className="text-xs text-slate-400">
                      {override.enabled ? 'enabled' : 'disabled'}
                      {override.reason ? ` — ${override.reason}` : ''}
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => removeOverride(override.organization_id)}>
                    Remove
                  </Button>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Effective value</p>
            <p className="text-xs text-slate-400">
              What this flag resolves to for a given organization. An override beats the global default; leave the field
              blank to see the global value.
            </p>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Organization ID (blank = global)"
                value={resolveOrg}
                onChange={(e) => setResolveOrg(e.target.value)}
                className="h-9"
              />
              <Button size="sm" variant="secondary" onClick={checkResolved} disabled={resolving}>
                {resolving ? 'Resolving…' : 'Check'}
              </Button>
            </div>
            {resolved && (
              <div className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2">
                <StatusBadge label={resolved.enabled ? 'enabled' : 'disabled'} tone={resolved.enabled ? 'green' : 'slate'} />
                <span className="text-xs text-slate-500">
                  resolved from <span className="font-mono">{resolved.source}</span>
                  {resolved.organization_id ? ` for ${resolved.organization_id}` : ' (no organization)'}
                </span>
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Add override</p>
            <Input
              placeholder="Organization UUID"
              value={newOverrideOrg}
              onChange={(e) => setNewOverrideOrg(e.target.value)}
            />
            <div className="flex items-center gap-3">
              <select
                value={newOverrideEnabled ? 'enabled' : 'disabled'}
                onChange={(e) => setNewOverrideEnabled(e.target.value === 'enabled')}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
              >
                <option value="disabled">Disabled for this org</option>
                <option value="enabled">Enabled for this org</option>
              </select>
            </div>
            <Input
              placeholder="Reason (recorded in the audit trail)"
              value={newOverrideReason}
              onChange={(e) => setNewOverrideReason(e.target.value)}
            />
            <Button onClick={addOverride} className="w-full">
              Save override
            </Button>
          </div>

          <DialogFooter>
            <Button variant="secondary" onClick={() => setOverridesFlag(null)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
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
} from '../services/consoleData'
import type {
  FeatureFlagOverrideView,
  FeatureFlagView,
  PlatformSettingView,
  ResolvedFeatureFlag,
} from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDateTime } from '../lib/format'
import { EmptyState, TableSkeleton } from '../components/TableBits'

type TabKey = 'settings' | 'flags'

const SETTING_CATEGORIES = ['GENERAL', 'EMAIL', 'PAYMENTS', 'BILLING', 'SECURITY', 'INTEGRATIONS'] as const
const VALUE_TYPES = ['string', 'number', 'boolean', 'json'] as const

// Common settings that should be configured
const RECOMMENDED_SETTINGS: Record<string, { category: string; description: string; value_type: string; is_secret: boolean }> = {
  'support.email': { category: 'GENERAL', description: 'Support email address shown to users', value_type: 'string', is_secret: false },
  'support.phone': { category: 'GENERAL', description: 'Support phone number', value_type: 'string', is_secret: false },
  'platform.name': { category: 'GENERAL', description: 'Platform display name', value_type: 'string', is_secret: false },
  'platform.url': { category: 'GENERAL', description: 'Platform base URL', value_type: 'string', is_secret: false },
  'maintenance.enabled': { category: 'GENERAL', description: 'Maintenance mode flag', value_type: 'boolean', is_secret: false },
  'maintenance.message': { category: 'GENERAL', description: 'Message to show during maintenance', value_type: 'string', is_secret: false },
  
  'email.provider': { category: 'EMAIL', description: 'Email service provider (mailgun, sendgrid)', value_type: 'string', is_secret: false },
  'email.from.address': { category: 'EMAIL', description: 'Default from email address', value_type: 'string', is_secret: false },
  'email.from.name': { category: 'EMAIL', description: 'Default from name', value_type: 'string', is_secret: false },
  'mailgun.api.key': { category: 'EMAIL', description: 'Mailgun API key', value_type: 'string', is_secret: true },
  'mailgun.domain': { category: 'EMAIL', description: 'Mailgun sending domain', value_type: 'string', is_secret: false },
  
  'paystack.platform.public_key': { category: 'PAYMENTS', description: 'Platform Paystack public key (for subscription billing)', value_type: 'string', is_secret: false },
  'paystack.platform.secret_key': { category: 'PAYMENTS', description: 'Platform Paystack secret key', value_type: 'string', is_secret: true },
  'paystack.sandbox_mode': { category: 'PAYMENTS', description: 'Use Paystack test mode', value_type: 'boolean', is_secret: false },
  
  'billing.currency': { category: 'BILLING', description: 'Primary billing currency (NGN, USD)', value_type: 'string', is_secret: false },
  'billing.trial_days': { category: 'BILLING', description: 'Default trial period in days', value_type: 'number', is_secret: false },
  'billing.grace_days': { category: 'BILLING', description: 'Grace period after failed payment', value_type: 'number', is_secret: false },
  
  'security.session_timeout': { category: 'SECURITY', description: 'Session timeout in minutes', value_type: 'number', is_secret: false },
  'security.max_login_attempts': { category: 'SECURITY', description: 'Max failed login attempts before lockout', value_type: 'number', is_secret: false },
  'security.require_2fa': { category: 'SECURITY', description: 'Require 2FA for all platform admins', value_type: 'boolean', is_secret: false },
}

export function PlatformSettingsPage() {
  const [tab, setTab] = useState<TabKey>('settings')
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<string>('')

  const [settings, setSettings] = useState<PlatformSettingView[]>([])
  const [loadingSettings, setLoadingSettings] = useState(true)
  
  // Edit setting dialog
  const [editTarget, setEditTarget] = useState<PlatformSettingView | null>(null)
  const [editValue, setEditValue] = useState('')
  const [saving, setSaving] = useState(false)
  
  // Add new setting dialog
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [newKey, setNewKey] = useState('')
  const [newValue, setNewValue] = useState('')
  const [newValueType, setNewValueType] = useState<string>('string')
  const [newCategory, setNewCategory] = useState<string>('GENERAL')
  const [newDescription, setNewDescription] = useState('')
  const [newIsSecret, setNewIsSecret] = useState(false)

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
  
  // New flag dialog
  const [addFlagDialogOpen, setAddFlagDialogOpen] = useState(false)
  const [newFlagKey, setNewFlagKey] = useState('')
  const [newFlagDescription, setNewFlagDescription] = useState('')
  const [newFlagEnabled, setNewFlagEnabled] = useState(false)

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true)
    try {
      const result = await listSettings({ search, category: categoryFilter || undefined })
      setSettings(result.data)
    } finally {
      setLoadingSettings(false)
    }
  }, [search, categoryFilter])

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

  const saveSetting = async () => {
    if (!editTarget) return
    setSaving(true)
    try {
      let parsedValue: any = editValue
      
      // Parse value based on type
      if (editTarget.value_type === 'number') {
        parsedValue = parseFloat(editValue)
        if (isNaN(parsedValue)) {
          toast({ title: 'Invalid number', variant: 'destructive' })
          setSaving(false)
          return
        }
      } else if (editTarget.value_type === 'boolean') {
        parsedValue = editValue === 'true' || editValue === '1'
      } else if (editTarget.value_type === 'json') {
        try {
          parsedValue = JSON.parse(editValue)
        } catch {
          toast({ title: 'Invalid JSON', variant: 'destructive' })
          setSaving(false)
          return
        }
      }
      
      await setSetting(editTarget.key, parsedValue)
      toast({ title: 'Setting saved', description: editTarget.key })
      setEditTarget(null)
      await loadSettings()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }
  
  const addNewSetting = async () => {
    if (!newKey.trim()) {
      toast({ title: 'Key required', variant: 'destructive' })
      return
    }
    
    setSaving(true)
    try {
      let parsedValue: any = newValue
      
      // Parse value based on type
      if (newValueType === 'number') {
        parsedValue = parseFloat(newValue)
        if (isNaN(parsedValue)) {
          toast({ title: 'Invalid number', variant: 'destructive' })
          setSaving(false)
          return
        }
      } else if (newValueType === 'boolean') {
        parsedValue = newValue === 'true' || newValue === '1' || newValue.toLowerCase() === 'yes'
      } else if (newValueType === 'json') {
        try {
          parsedValue = JSON.parse(newValue)
        } catch {
          toast({ title: 'Invalid JSON', variant: 'destructive' })
          setSaving(false)
          return
        }
      }
      
      await setSetting(newKey.trim().toLowerCase(), parsedValue, {
        value_type: newValueType as any,
        category: newCategory as any,
        description: newDescription.trim() || undefined,
        is_secret: newIsSecret,
      })
      
      toast({ title: 'Setting created', description: newKey })
      setAddDialogOpen(false)
      setNewKey('')
      setNewValue('')
      setNewValueType('string')
      setNewCategory('GENERAL')
      setNewDescription('')
      setNewIsSecret(false)
      await loadSettings()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }
  
  const addNewFlag = async () => {
    if (!newFlagKey.trim()) {
      toast({ title: 'Key required', variant: 'destructive' })
      return
    }
    
    setSaving(true)
    try {
      await setFeatureFlag(newFlagKey.trim().toLowerCase(), newFlagEnabled, newFlagDescription.trim() || undefined)
      toast({ title: 'Feature flag created', description: newFlagKey })
      setAddFlagDialogOpen(false)
      setNewFlagKey('')
      setNewFlagDescription('')
      setNewFlagEnabled(false)
      await loadFlags()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setSaving(false)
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

  const openSettingEditor = async (setting: PlatformSettingView) => {
    setEditTarget(setting)
    // Convert value to string for editing
    let valueStr = ''
    if (setting.value !== null && setting.value !== undefined) {
      if (setting.value_type === 'json') {
        valueStr = JSON.stringify(setting.value, null, 2)
      } else if (setting.value_type === 'boolean') {
        valueStr = setting.value ? 'true' : 'false'
      } else {
        valueStr = String(setting.value)
      }
    }
    setEditValue(valueStr)
    
    try {
      const current = await getSetting(setting.key)
      setEditTarget(current)
      if (current.value !== null && current.value !== undefined) {
        if (current.value_type === 'json') {
          setEditValue(JSON.stringify(current.value, null, 2))
        } else if (current.value_type === 'boolean') {
          setEditValue(current.value ? 'true' : 'false')
        } else {
          setEditValue(String(current.value))
        }
      }
    } catch {
      // Keep the list copy
    }
  }

  const removeSetting = async (setting: PlatformSettingView) => {
    if (!confirm(`Delete setting "${setting.key}"? This will remove it from the database.`)) return
    
    try {
      await deleteSetting(setting.key)
      toast({ title: 'Setting deleted', description: `${setting.key} has been removed.` })
      await loadSettings()
    } catch (err) {
      toast({ title: 'Delete failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    }
  }

  const removeFlag = async (flag: FeatureFlagView) => {
    if (!confirm(`Delete flag "${flag.key}"? This will remove it and all organization overrides.`)) return
    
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
      toast({ title: 'Organization ID required', variant: 'destructive' })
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
  
  const quickAddSetting = (key: string) => {
    const template = RECOMMENDED_SETTINGS[key]
    setNewKey(key)
    setNewCategory(template.category)
    setNewDescription(template.description)
    setNewValueType(template.value_type)
    setNewIsSecret(template.is_secret)
    setNewValue('')
    setAddDialogOpen(true)
  }
  
  const missingSettings = Object.keys(RECOMMENDED_SETTINGS).filter(
    key => !settings.some(s => s.key === key)
  )

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader 
        title="Platform Settings" 
        subtitle="Global platform configuration, feature flags and provider integration settings."
        actions={
          <div className="flex gap-2">
            {tab === 'settings' && (
              <Button onClick={() => setAddDialogOpen(true)}>
                Add Setting
              </Button>
            )}
            {tab === 'flags' && (
              <Button onClick={() => setAddFlagDialogOpen(true)}>
                Add Feature Flag
              </Button>
            )}
          </div>
        }
      />

      <div className="border-b border-slate-200 mb-6">
        <nav className="flex gap-6">
          {(['settings', 'flags'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`pb-3 text-sm font-headline font-semibold border-b-2 transition-colors ${
                tab === t ? 'border-slate-900 text-slate-900' : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              {t === 'settings' ? 'Settings' : 'Feature Flags'}
            </button>
          ))}
        </nav>
      </div>

      {tab === 'settings' && (
        <div className="space-y-4">
          {missingSettings.length > 0 && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
              <p className="text-sm font-semibold text-blue-900 mb-2">Recommended settings not configured:</p>
              <div className="flex flex-wrap gap-2">
                {missingSettings.slice(0, 10).map(key => (
                  <button
                    key={key}
                    onClick={() => quickAddSetting(key)}
                    className="text-xs bg-white border border-blue-200 hover:border-blue-300 rounded px-2 py-1 text-blue-700 font-mono"
                  >
                    {key}
                  </button>
                ))}
                {missingSettings.length > 10 && (
                  <span className="text-xs text-blue-600 px-2 py-1">+{missingSettings.length - 10} more</span>
                )}
              </div>
            </div>
          )}
          
          <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
            <div className="p-4 border-b border-slate-100 flex gap-3">
              <Input
                placeholder="Search settings…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 flex-1"
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
              >
                <option value="">All Categories</option>
                {SETTING_CATEGORIES.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            {loadingSettings ? (
              <TableSkeleton rows={5} />
            ) : settings.length === 0 ? (
              <EmptyState title="No settings found" hint="Click 'Add Setting' to create your first platform configuration." />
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
                          {setting.description && (
                            <p className="text-xs text-slate-400 mt-0.5 max-w-md">{setting.description}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {setting.is_secret ? (
                            <span className="inline-flex items-center gap-2">
                              <StatusBadge label="secret" tone="amber" />
                              <span className="text-xs text-slate-400">{setting.has_value ? 'value stored' : 'no value'}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-xs text-slate-700 break-all max-w-xs inline-block">
                              {setting.value !== null && setting.value !== undefined
                                ? typeof setting.value === 'object'
                                  ? JSON.stringify(setting.value)
                                  : String(setting.value)
                                : '—'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge label={setting.category} tone="slate" />
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDateTime(setting.updated_at)}
                          {setting.updated_by_email && (
                            <div className="text-xs text-slate-400 mt-0.5">{setting.updated_by_email}</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="secondary"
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
        </div>
      )}

      {tab === 'flags' && (
        <div className="space-y-4">
          {loadingFlags ? (
            <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
              <TableSkeleton rows={4} />
            </div>
          ) : flags.length === 0 ? (
            <EmptyState title="No feature flags defined" hint="Click 'Add Feature Flag' to create your first flag." />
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

      {/* Edit setting dialog */}
      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-mono text-base">{editTarget?.key}</DialogTitle>
            <DialogDescription>{editTarget?.description || 'Edit the setting value'}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label className="text-slate-700">
              Value ({editTarget?.value_type})
              {editTarget?.is_secret && <span className="ml-2 text-amber-600 text-xs">(secret)</span>}
            </Label>
            {editTarget?.value_type === 'json' ? (
              <textarea
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                rows={6}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            ) : editTarget?.value_type === 'boolean' ? (
              <select
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="true">true</option>
                <option value="false">false</option>
              </select>
            ) : (
              <Input
                type={editTarget?.value_type === 'number' ? 'number' : 'text'}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button onClick={saveSetting} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Add new setting dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Platform Setting</DialogTitle>
            <DialogDescription>Create a new platform configuration value. Use lowercase letters, dots, dashes or underscores for the key.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Key *</Label>
              <Input
                placeholder="e.g. support.email"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="font-mono"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Value Type *</Label>
                <select
                  value={newValueType}
                  onChange={(e) => setNewValueType(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {VALUE_TYPES.map(type => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>
              
              <div className="space-y-2">
                <Label>Category *</Label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  {SETTING_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
            
            <div className="space-y-2">
              <Label>Value *</Label>
              {newValueType === 'json' ? (
                <textarea
                  placeholder='{"key": "value"}'
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  rows={4}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-slate-300"
                />
              ) : newValueType === 'boolean' ? (
                <select
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
                >
                  <option value="">Select…</option>
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              ) : (
                <Input
                  type={newValueType === 'number' ? 'number' : 'text'}
                  placeholder={newValueType === 'number' ? '0' : 'Enter value'}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                />
              )}
            </div>
            
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea
                placeholder="What this setting controls"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>
            
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="is-secret"
                checked={newIsSecret}
                onChange={(e) => setNewIsSecret(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Label htmlFor="is-secret" className="cursor-pointer">
                Secret (value will be hidden in the UI)
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAddDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addNewSetting} disabled={saving}>
              {saving ? 'Creating…' : 'Create Setting'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Add new flag dialog */}
      <Dialog open={addFlagDialogOpen} onOpenChange={setAddFlagDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Feature Flag</DialogTitle>
            <DialogDescription>Create a new feature flag with per-organization override support.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Key *</Label>
              <Input
                placeholder="e.g. impersonation"
                value={newFlagKey}
                onChange={(e) => setNewFlagKey(e.target.value)}
                className="font-mono"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Description</Label>
              <textarea
                placeholder="What this flag controls"
                value={newFlagDescription}
                onChange={(e) => setNewFlagDescription(e.target.value)}
                rows={2}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-slate-300"
              />
            </div>
            
            <div className="space-y-2">
              <Label>Default State *</Label>
              <select
                value={newFlagEnabled ? 'enabled' : 'disabled'}
                onChange={(e) => setNewFlagEnabled(e.target.value === 'enabled')}
                className="w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="disabled">Disabled (deny by default)</option>
                <option value="enabled">Enabled (allow by default)</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setAddFlagDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addNewFlag} disabled={saving}>
              {saving ? 'Creating…' : 'Create Flag'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overrides dialog */}
      <Dialog open={!!overridesFlag} onOpenChange={(open) => !open && setOverridesFlag(null)}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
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
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm"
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
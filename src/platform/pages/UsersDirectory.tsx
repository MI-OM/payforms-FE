import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { getUserDetail, listUsers, resetUserTwoFactor, setUserStatus } from '../services/consoleData'
import type { Paginated, PlatformUserDetail, PlatformUserSummary } from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDate, statusTone } from '../lib/format'
import { EmptyState, Pagination, TableSkeleton } from '../components/TableBits'

const selectClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300'

export function UsersDirectory() {
  const [search, setSearch] = useState('')
  const [role, setRole] = useState<'' | 'ADMIN' | 'STAFF'>('')
  const [status, setStatus] = useState<'' | 'active' | 'disabled'>('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<PlatformUserSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [selectedDetail, setSelectedDetail] = useState<{ user: PlatformUserDetail; organization: PlatformUserSummary['organization'] } | null>(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [disableReasonOpen, setDisableReasonOpen] = useState(false)
  const [disableReason, setDisableReason] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await listUsers({ search, role, status, page, limit: 8 })
      setResult(response)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [search, role, status, page])

  useEffect(() => {
    const timer = setTimeout(load, search ? 350 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  useEffect(() => {
    setPage(1)
  }, [search, role, status])

  const openDetail = async (id: string) => {
    setSelectedId(id)
    try {
      const detail = await getUserDetail(id)
      setSelectedDetail(detail)
    } catch (err) {
      toast({ title: 'Failed to load user', description: err instanceof Error ? err.message : '', variant: 'destructive' })
      setSelectedId(null)
    }
  }

  const closeDetail = () => {
    setSelectedId(null)
    setSelectedDetail(null)
    setDisableReason('')
    setDisableReasonOpen(false)
  }

  const confirmDisable = async () => {
    if (!selectedDetail) return
    if (disableReason.trim().length < 5) {
      toast({ title: 'Reason required', description: 'Disabling a user requires a reason (min 5 characters).', variant: 'destructive' })
      return
    }
    setActionBusy(true)
    try {
      await setUserStatus(selectedDetail.user.id, { is_active: false, reason: disableReason.trim() })
      toast({ title: 'User disabled', description: 'Sessions are revoked immediately.' })
      setDisableReasonOpen(false)
      setDisableReason('')
      setSelectedDetail(await getUserDetail(selectedDetail.user.id))
      await load()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setActionBusy(false)
    }
  }

  const enableUser = async () => {
    if (!selectedDetail) return
    setActionBusy(true)
    try {
      await setUserStatus(selectedDetail.user.id, { is_active: true })
      toast({ title: 'User enabled' })
      setSelectedDetail(await getUserDetail(selectedDetail.user.id))
      await load()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setActionBusy(false)
    }
  }

  const reset2fa = async () => {
    if (!selectedDetail) return
    setActionBusy(true)
    try {
      await resetUserTwoFactor(selectedDetail.user.id)
      toast({ title: '2FA reset', description: 'The user must set up two-factor authentication again at next login.' })
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Users" subtitle="Find any user across every organization. Support tooling — disable, unblock, reset 2FA." />

      <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <Input
            placeholder="Search by email, name or user id…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 sm:max-w-xs"
          />
          <select value={role} onChange={(e) => setRole(e.target.value as '' | 'ADMIN' | 'STAFF')} className={selectClass}>
            <option value="">All roles</option>
            <option value="ADMIN">Admin</option>
            <option value="STAFF">Staff</option>
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as '' | 'active' | 'disabled')} className={selectClass}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="p-6 text-sm text-red-600">{error}</div>
        ) : !result || result.data.length === 0 ? (
          <EmptyState title="No users match your filters" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((user) => (
                  <tr
                    key={user.id}
                    onClick={() => openDetail(user.id)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">
                        {user.first_name} {user.last_name}
                      </p>
                      <p className="text-xs text-slate-400">{user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {user.organization?.name ?? '—'}
                      {user.organization?.is_blocked && (
                        <span className="ml-2 text-[11px] text-red-500 font-medium">org blocked</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={user.role} tone={user.role === 'ADMIN' ? 'blue' : 'slate'} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={user.is_active ? 'active' : 'disabled'} tone={statusTone(user.is_active ? 'active' : 'disabled')} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(user.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result && !loading && !error && result.data.length > 0 && (
          <div className="px-4 pb-3">
            <Pagination page={result.page} limit={result.limit} total={result.total} onPageChange={setPage} />
          </div>
        )}
      </div>

      {/* User detail dialog */}
      <Dialog open={!!selectedId} onOpenChange={(open) => !open && closeDetail()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedDetail ? `${selectedDetail.user.first_name ?? ''} ${selectedDetail.user.last_name ?? ''}`.trim() || selectedDetail.user.email : 'User'}</DialogTitle>
            <DialogDescription>{selectedDetail?.user.email}</DialogDescription>
          </DialogHeader>

          {!selectedDetail ? (
            <TableSkeleton rows={3} />
          ) : (
            <div className="space-y-4">
              <dl className="grid grid-cols-2 gap-y-3 text-sm">
                <div>
                  <dt className="text-slate-400">Organization</dt>
                  <dd className="text-slate-800 font-medium">{selectedDetail.organization?.name ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Role</dt>
                  <dd className="text-slate-800 font-medium">{selectedDetail.user.role}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Status</dt>
                  <dd>
                    <StatusBadge
                      label={selectedDetail.user.is_active ? 'active' : 'disabled'}
                      tone={statusTone(selectedDetail.user.is_active ? 'active' : 'disabled')}
                    />
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">2FA</dt>
                  <dd className="text-slate-800 font-medium">{selectedDetail.user.two_factor_enabled ? 'Enabled' : 'Not set up'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Joined</dt>
                  <dd className="text-slate-800 font-medium">{formatDate(selectedDetail.user.created_at)}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">User ID</dt>
                  <dd className="text-slate-500 text-xs font-mono">{selectedDetail.user.id}</dd>
                </div>
              </dl>

              {disableReasonOpen ? (
                <div className="rounded-lg border border-red-100 bg-red-50/50 p-4 space-y-3">
                  <p className="text-sm font-semibold text-red-700">Disable {selectedDetail.user.email}?</p>
                  <p className="text-xs text-red-600">Sessions are revoked immediately. A reason is recorded in the audit trail.</p>
                  <textarea
                    value={disableReason}
                    onChange={(e) => setDisableReason(e.target.value)}
                    rows={2}
                    placeholder="e.g. Reported account compromise"
                    className="w-full rounded-lg border border-red-100 px-3 py-2 text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setDisableReasonOpen(false)}>
                      Cancel
                    </Button>
                    <Button size="sm" disabled={actionBusy || disableReason.trim().length < 5} onClick={confirmDisable} className="bg-red-600 hover:bg-red-700 text-white">
                      {actionBusy ? 'Disabling…' : 'Confirm disable'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selectedDetail.user.is_active ? (
                    <Button variant="secondary" size="sm" disabled={actionBusy} onClick={() => setDisableReasonOpen(true)}>
                      Disable user
                    </Button>
                  ) : (
                    <Button size="sm" disabled={actionBusy} onClick={enableUser} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                      Enable user
                    </Button>
                  )}
                  <Button variant="secondary" size="sm" disabled={actionBusy} onClick={reset2fa}>
                    Reset 2FA
                  </Button>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="secondary" onClick={closeDetail}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

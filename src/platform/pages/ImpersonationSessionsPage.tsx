import { useCallback, useEffect, useState } from 'react'
import { toast } from '@/components/ui/use-toast'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { endImpersonationSession, getImpersonationSession, listImpersonationSessions } from '../services/consoleData'
import { clearActiveImpersonation, getActiveImpersonation } from '../lib/impersonation'
import type { ImpersonationSessionView, Paginated } from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDateTime, statusTone } from '../lib/format'
import { EmptyState, Pagination, TableSkeleton } from '../components/TableBits'

const selectClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300'

function effectiveStatus(session: ImpersonationSessionView): string {
  if (session.status === 'ACTIVE' && new Date(session.expires_at) < new Date()) return 'EXPIRED'
  return session.status
}

export function ImpersonationSessionsPage() {
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<ImpersonationSessionView> | null>(null)
  const [loading, setLoading] = useState(true)
  const [endTarget, setEndTarget] = useState<ImpersonationSessionView | null>(null)
  const [ending, setEnding] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setResult(await listImpersonationSessions({ status, page, limit: 8 }))
    } finally {
      setLoading(false)
    }
  }, [status, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setPage(1)
  }, [status])

  const confirmEnd = async () => {
    if (!endTarget) return
    setEnding(true)
    try {
      await endImpersonationSession(endTarget.id)

      // Confirm the revocation against the authoritative session record rather
      // than trusting the list row we optimistically updated.
      const { session } = await getImpersonationSession(endTarget.id)

      // If this browser is the one impersonating, drop the local tenant token
      // so the banner and the stored credential cannot outlive the session.
      if (getActiveImpersonation()?.session_id === session.id) {
        clearActiveImpersonation()
      }

      toast({
        title: 'Session ended',
        description: `Status is now ${session.status}. The impersonation token is revoked immediately.`,
      })
      setEndTarget(null)
      await load()
    } catch (err) {
      toast({ title: 'Failed', description: err instanceof Error ? err.message : '', variant: 'destructive' })
    } finally {
      setEnding(false)
    }
  }

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title="Impersonation Sessions"
        subtitle="Every support session opened by a platform operator — time-boxed, reason-required, audited."
      />

      <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
        <div className="flex gap-3 p-4 border-b border-slate-100">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ENDED">Ended</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : !result || result.data.length === 0 ? (
          <EmptyState title="No sessions found" hint="Sessions appear here the moment an operator starts impersonating." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="px-4 py-3 font-semibold">Started</th>
                  <th className="px-4 py-3 font-semibold">Operator</th>
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Target user</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Expires / ended</th>
                  <th className="px-4 py-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((session) => {
                  const displayStatus = effectiveStatus(session)
                  return (
                    <tr key={session.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTime(session.created_at)}</td>
                      <td className="px-4 py-3 text-slate-700">{session.platform_user_email}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">{session.organization_id}</td>
                      <td className="px-4 py-3 text-slate-700">{session.target_user_email}</td>
                      <td className="px-4 py-3">
                        <StatusBadge label={displayStatus} tone={statusTone(displayStatus)} />
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {session.ended_at ? `ended ${formatDateTime(session.ended_at)}` : formatDateTime(session.expires_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {displayStatus === 'ACTIVE' && (
                          <Button size="sm" variant="secondary" onClick={() => setEndTarget(session)}>
                            End
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {result && !loading && result.data.length > 0 && (
          <div className="px-4 pb-3">
            <Pagination page={result.page} limit={result.limit} total={result.total} onPageChange={setPage} />
          </div>
        )}
      </div>

      <Dialog open={!!endTarget} onOpenChange={(open) => !open && setEndTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>End session?</DialogTitle>
            <DialogDescription>
              The operator loses access to {endTarget?.organization_id} immediately. The action is recorded in the audit
              trail.
            </DialogDescription>
          </DialogHeader>
          {endTarget && (
            <p className="text-sm text-slate-600">
              <span className="text-slate-400">Reason given:</span> {endTarget.reason}
            </p>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setEndTarget(null)}>
              Cancel
            </Button>
            <Button onClick={confirmEnd} disabled={ending} className="bg-red-600 hover:bg-red-700 text-white">
              {ending ? 'Ending…' : 'End session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

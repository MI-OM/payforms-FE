import { useCallback, useEffect, useState } from 'react'
import { getAuditLog, listAuditActions, listAuditLogs } from '../services/consoleData'
import type { Paginated, PlatformAuditRecord } from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDateTime } from '../lib/format'
import { EmptyState, Pagination, TableSkeleton } from '../components/TableBits'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

const selectClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300'

export function AuditLogPage() {
  const [keyword, setKeyword] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<PlatformAuditRecord> | null>(null)
  const [loading, setLoading] = useState(true)
  const [actions, setActions] = useState<string[]>([])
  const [selected, setSelected] = useState<PlatformAuditRecord | null>(null)
  const [detail, setDetail] = useState<PlatformAuditRecord | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)

  // The filter options come from the actions that genuinely exist in the trail,
  // not from fixtures — otherwise real records get filtered by action names
  // that no longer exist and genuine actions are missing from the list.
  useEffect(() => {
    let cancelled = false
    listAuditActions()
      .then((next) => {
        if (!cancelled) setActions(next)
      })
      .catch(() => {
        if (!cancelled) setActions([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Opening a record fetches its authoritative copy instead of trusting the
  // row rendered from the list projection.
  const openRecord = async (record: PlatformAuditRecord) => {
    setSelected(record)
    setDetail(null)
    setLoadingDetail(true)
    try {
      setDetail(await getAuditLog(record.id))
    } catch {
      // Fall back to the list row; the dialog still shows something useful.
      setDetail(record)
    } finally {
      setLoadingDetail(false)
    }
  }

  const closeRecord = () => {
    setSelected(null)
    setDetail(null)
  }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setResult(await listAuditLogs({ keyword, action, page, limit: 8 }))
    } finally {
      setLoading(false)
    }
  }, [keyword, action, page])

  useEffect(() => {
    const timer = setTimeout(load, keyword ? 350 : 0)
    return () => clearTimeout(timer)
  }, [load, keyword])

  useEffect(() => {
    setPage(1)
  }, [keyword, action])

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Audit Log" subtitle="Every platform action — attributable, searchable, append-only." />

      <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <Input
            placeholder="Search action, actor, resource or path…"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            className="h-9 sm:max-w-xs"
          />
          <select value={action} onChange={(e) => setAction(e.target.value)} className={selectClass}>
            <option value="">All actions</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <TableSkeleton rows={6} />
        ) : !result || result.data.length === 0 ? (
          <EmptyState title="No audit records match" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="px-4 py-3 font-semibold">When</th>
                  <th className="px-4 py-3 font-semibold">Actor</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Resource</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((record) => (
                  <tr
                    key={record.id}
                    onClick={() => openRecord(record)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDateTime(record.created_at)}</td>
                    <td className="px-4 py-3 text-slate-700">{record.actor_email ?? '—'}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{record.action}</td>
                    <td className="px-4 py-3">
                      <p className="text-slate-600">{record.resource_type ?? '—'}</p>
                      <p className="text-xs text-slate-400 font-mono truncate max-w-[160px]">{record.resource_id ?? ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        label={record.status_code ? String(record.status_code) : '—'}
                        tone={record.status_code && record.status_code < 400 ? 'green' : 'red'}
                      />
                    </td>
                    <td className="px-4 py-3 text-slate-500 font-mono text-xs">{record.ip_address ?? '—'}</td>
                  </tr>
                ))}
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

      {/* Record detail */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && closeRecord()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{selected?.action}</DialogTitle>
            <DialogDescription>{selected ? formatDateTime(selected.created_at) : ''}</DialogDescription>
          </DialogHeader>
          {selected && loadingDetail && (
            <p className="text-sm text-slate-400">Loading record…</p>
          )}
          {selected && !loadingDetail && (
            <div className="space-y-3 text-sm">
              <dl className="grid grid-cols-2 gap-y-3">
                <div>
                  <dt className="text-slate-400">Actor</dt>
                  <dd className="text-slate-800 font-medium">{(detail ?? selected).actor_email ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Role</dt>
                  <dd className="text-slate-800 font-medium">{(detail ?? selected).actor_role ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Method</dt>
                  <dd className="text-slate-800 font-medium">{(detail ?? selected).method}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Status</dt>
                  <dd className="text-slate-800 font-medium">{(detail ?? selected).status_code ?? '—'}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Path</dt>
                  <dd className="text-slate-800 font-mono text-xs break-all">{(detail ?? selected).path}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Resource</dt>
                  <dd className="text-slate-800 font-mono text-xs break-all">
                    {(detail ?? selected).resource_type} {(detail ?? selected).resource_id}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">User agent</dt>
                  <dd className="text-slate-600 text-xs">{(detail ?? selected).user_agent ?? '—'}</dd>
                </div>
              </dl>
              {(detail ?? selected).metadata && (
                <div>
                  <p className="text-slate-400 text-xs mb-1">Metadata</p>
                  <pre className="bg-slate-50 rounded-lg p-3 text-xs overflow-x-auto max-h-40">
                    {JSON.stringify((detail ?? selected).metadata, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={closeRecord}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

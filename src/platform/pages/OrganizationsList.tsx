import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { listOrganizations } from '../services/consoleData'
import type { OrganizationStatus, Paginated, PlatformOrgSummary } from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDate, planTone, statusTone } from '../lib/format'
import { EmptyState, Pagination, TableSkeleton } from '../components/TableBits'

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'disabled', label: 'Disabled' },
]

const PLAN_OPTIONS = [
  { value: '', label: 'All plans' },
  { value: 'free', label: 'Free' },
  { value: 'starter', label: 'Starter' },
  { value: 'professional', label: 'Professional' },
  { value: 'business', label: 'Business' },
  { value: 'enterprise', label: 'Enterprise' },
]

const selectClass =
  'h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-300'

export function OrganizationsList() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<'' | OrganizationStatus>('')
  const [plan, setPlan] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<Paginated<PlatformOrgSummary> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const response = await listOrganizations({ search, status, plan, page, limit: 8 })
      setResult(response)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations')
    } finally {
      setLoading(false)
    }
  }, [search, status, plan, page])

  useEffect(() => {
    const timer = setTimeout(load, search ? 350 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  useEffect(() => {
    setPage(1)
  }, [search, status, plan])

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader title="Organizations" subtitle="Every tenant on Payforms — search, inspect and manage access." />

      <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 p-4 border-b border-slate-100">
          <Input
            placeholder="Search name, email or subdomain…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-9 sm:max-w-xs"
          />
          <select value={status} onChange={(e) => setStatus(e.target.value as '' | OrganizationStatus)} className={selectClass}>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} className={selectClass}>
            {PLAN_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {/* Table */}
        {loading ? (
          <TableSkeleton rows={6} />
        ) : error ? (
          <div className="p-6 text-sm text-red-600">{error}</div>
        ) : !result || result.data.length === 0 ? (
          <EmptyState title="No organizations match your filters" hint="Try a different search or clear the filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody>
                {result.data.map((org) => (
                  <tr
                    key={org.id}
                    onClick={() => navigate(`/platform/organizations/${org.id}`)}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 font-headline">{org.name}</p>
                      <p className="text-xs text-slate-400">{org.subdomain ? `${org.subdomain}.payforms…` : 'no subdomain'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{org.email}</td>
                    <td className="px-4 py-3">
                      <StatusBadge label={org.plan} tone={planTone(org.plan)} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge label={org.status} tone={statusTone(org.status)} />
                        {org.is_blocked && org.status !== 'disabled' && (
                          <span className="text-[11px] text-red-500 font-medium">blocked</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(org.created_at)}</td>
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
    </div>
  )
}

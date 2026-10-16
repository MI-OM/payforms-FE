/**
 * Platform Admin dashboard — live KPIs and the most recent organizations,
 * both sourced from the real `/platform/organizations` endpoint.
 *
 * Counts come from the endpoint's `total` for each status filter (the API
 * paginates, so `total` is the authoritative number, not the page length).
 */

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { listOrganizations } from '../services/consoleData'
import type { PlatformOrgSummary } from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDate, formatNumber, planTone, statusTone } from '../lib/format'
import { EmptyState, TableSkeleton } from '../components/TableBits'

interface DashboardSummary {
  total: number
  active: number
  suspended: number
  disabled: number
}

const TILES: { key: keyof DashboardSummary; label: string; hint: string; valueClass: string }[] = [
  {
    key: 'total',
    label: 'Total Organizations',
    hint: 'Every tenant on the platform',
    valueClass: 'text-slate-900',
  },
  {
    key: 'active',
    label: 'Active',
    hint: 'status = active',
    valueClass: 'text-emerald-600',
  },
  {
    key: 'suspended',
    label: 'Suspended',
    hint: 'Temporary hard stop',
    valueClass: 'text-amber-600',
  },
  {
    key: 'disabled',
    label: 'Disabled',
    hint: 'Indefinite hard stop',
    valueClass: 'text-red-600',
  },
]

export function PlatformDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [recent, setRecent] = useState<PlatformOrgSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [all, active, suspended, disabled] = await Promise.all([
        listOrganizations({ page: 1, limit: 5 }),
        listOrganizations({ page: 1, limit: 1, status: 'active' }),
        listOrganizations({ page: 1, limit: 1, status: 'suspended' }),
        listOrganizations({ page: 1, limit: 1, status: 'disabled' }),
      ])
      setSummary({
        total: all.total,
        active: active.total,
        suspended: suspended.total,
        disabled: disabled.total,
      })
      setRecent(all.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="max-w-6xl mx-auto">
      <PageHeader
        title="Dashboard"
        subtitle="Platform-wide overview, live from the platform API."
        actions={
          <button
            onClick={() => void load()}
            disabled={loading}
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        }
      />

      {error && (
        <div className="mb-6 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* KPI tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {TILES.map((tile) => (
          <div key={tile.key} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{tile.label}</p>
            {loading || !summary ? (
              <div className="mt-3 h-9 w-20 animate-pulse rounded bg-slate-100" />
            ) : (
              <p className={`mt-3 text-3xl font-bold font-headline ${tile.valueClass}`}>
                {formatNumber(summary[tile.key])}
              </p>
            )}
            <p className="mt-2 text-[11px] text-slate-400">{tile.hint}</p>
          </div>
        ))}
      </div>

      {/* Recent organizations */}
      <div className="mt-8 bg-white rounded-xl border border-slate-100 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
          <div>
            <p className="text-sm font-semibold text-slate-900 font-headline">Recent organizations</p>
            <p className="text-xs text-slate-400">The five most recently created tenants.</p>
          </div>
          <Link
            to="/platform/organizations"
            className="text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            View all →
          </Link>
        </div>

        {loading ? (
          <TableSkeleton rows={5} />
        ) : error ? (
          <EmptyState title="Could not load organizations" hint="Use Refresh to try again." />
        ) : recent.length === 0 ? (
          <EmptyState title="No organizations yet" hint="Tenants appear here as they sign up." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                  <th className="px-4 py-3 font-semibold">Organization</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((org) => (
                  <tr
                    key={org.id}
                    className="border-b border-slate-50 last:border-0 hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link to={`/platform/organizations/${org.id}`} className="block">
                        <p className="font-semibold text-slate-900 font-headline">{org.name}</p>
                        <p className="text-xs text-slate-400">{org.email}</p>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={org.plan} tone={planTone(org.plan)} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge label={org.status} tone={statusTone(org.status)} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDate(org.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default PlatformDashboard

/**
 * Platform Admin dashboard — comprehensive overview with live KPIs, activity
 * feed, charts, and quick actions. All data sourced from real platform APIs.
 */

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  listOrganizations,
  listUsers,
  listAuditLogs,
  listImpersonationSessions,
  listNotifications,
} from '../services/consoleData'
import type {
  PlatformOrgSummary,
  PlatformAuditRecord,
  ImpersonationSessionView,
  PlatformNotificationSummary,
} from '../types'
import { PageHeader, StatusBadge } from '../components/StatusBadge'
import { formatDate, formatNumber, planTone, statusTone } from '../lib/format'
import { EmptyState, TableSkeleton } from '../components/TableBits'
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts'

interface DashboardSummary {
  organizations: {
    total: number
    active: number
    suspended: number
    disabled: number
  }
  users: {
    total: number
    admins: number
    staff: number
    active: number
  }
  activity: {
    activeSessions: number
    recentNotifications: number
  }
}

const ORG_TILES: { key: keyof DashboardSummary['organizations']; label: string; hint: string; valueClass: string }[] = [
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

const USER_TILES: { key: keyof DashboardSummary['users']; label: string; hint: string; valueClass: string }[] = [
  {
    key: 'total',
    label: 'Total Users',
    hint: 'All users across tenants',
    valueClass: 'text-slate-900',
  },
  {
    key: 'admins',
    label: 'Admins',
    hint: 'Organization admins',
    valueClass: 'text-purple-600',
  },
  {
    key: 'staff',
    label: 'Staff',
    hint: 'Staff members',
    valueClass: 'text-blue-600',
  },
  {
    key: 'active',
    label: 'Active Users',
    hint: 'Currently active',
    valueClass: 'text-emerald-600',
  },
]

const STATUS_COLORS: Record<string, string> = {
  active: '#10b981',
  suspended: '#f59e0b',
  disabled: '#ef4444',
}

const QUICK_ACTIONS = [
  { label: 'Organizations', icon: 'business', to: '/platform/organizations', desc: 'View all tenants' },
  { label: 'Users', icon: 'people', to: '/platform/users', desc: 'Manage users' },
  { label: 'Feature Flags', icon: 'flag', to: '/platform/settings?tab=flags', desc: 'Toggle features' },
  { label: 'Notifications', icon: 'campaign', to: '/platform/notifications', desc: 'Send broadcasts' },
  { label: 'Audit Logs', icon: 'history', to: '/platform/audit', desc: 'View activity' },
  { label: 'Settings', icon: 'settings', to: '/platform/settings', desc: 'Platform config' },
]

export function PlatformDashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null)
  const [recent, setRecent] = useState<PlatformOrgSummary[]>([])
  const [recentAudit, setRecentAudit] = useState<PlatformAuditRecord[]>([])
  const [activeSessions, setActiveSessions] = useState<ImpersonationSessionView[]>([])
  const [recentNotifications, setRecentNotifications] = useState<PlatformNotificationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [
        allOrgs,
        activeOrgs,
        suspendedOrgs,
        disabledOrgs,
        allUsers,
        adminUsers,
        staffUsers,
        activeUsers,
        audit,
        sessions,
        notifications,
      ] = await Promise.all([
        listOrganizations({ page: 1, limit: 5 }),
        listOrganizations({ page: 1, limit: 1, status: 'active' }),
        listOrganizations({ page: 1, limit: 1, status: 'suspended' }),
        listOrganizations({ page: 1, limit: 1, status: 'disabled' }),
        listUsers({ page: 1, limit: 1 }),
        listUsers({ page: 1, limit: 1, role: 'ADMIN' }),
        listUsers({ page: 1, limit: 1, role: 'STAFF' }),
        listUsers({ page: 1, limit: 1, status: 'active' }),
        listAuditLogs({ page: 1, limit: 10 }),
        listImpersonationSessions({ page: 1, limit: 5, status: 'active' }),
        listNotifications({ page: 1, limit: 3 }),
      ])

      setSummary({
        organizations: {
          total: allOrgs.total,
          active: activeOrgs.total,
          suspended: suspendedOrgs.total,
          disabled: disabledOrgs.total,
        },
        users: {
          total: allUsers.total,
          admins: adminUsers.total,
          staff: staffUsers.total,
          active: activeUsers.total,
        },
        activity: {
          activeSessions: sessions.total,
          recentNotifications: notifications.total,
        },
      })
      setRecent(allOrgs.data)
      setRecentAudit(audit.data)
      setActiveSessions(sessions.data)
      setRecentNotifications(notifications.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const chartData = summary
    ? [
        { name: 'Active', value: summary.organizations.active, color: STATUS_COLORS.active },
        { name: 'Suspended', value: summary.organizations.suspended, color: STATUS_COLORS.suspended },
        { name: 'Disabled', value: summary.organizations.disabled, color: STATUS_COLORS.disabled },
      ]
    : []

  return (
    <div className="max-w-7xl mx-auto">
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

      {/* Organization KPI tiles */}
      <div>
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Organizations</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {ORG_TILES.map((tile) => (
            <div key={tile.key} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{tile.label}</p>
              {loading || !summary ? (
                <div className="mt-3 h-9 w-20 animate-pulse rounded bg-slate-100" />
              ) : (
                <p className={`mt-3 text-3xl font-bold font-headline ${tile.valueClass}`}>
                  {formatNumber(summary.organizations[tile.key])}
                </p>
              )}
              <p className="mt-2 text-[11px] text-slate-400">{tile.hint}</p>
            </div>
          ))}
        </div>
      </div>

      {/* User KPI tiles */}
      <div className="mt-8">
        <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Users</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {USER_TILES.map((tile) => (
            <div key={tile.key} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{tile.label}</p>
              {loading || !summary ? (
                <div className="mt-3 h-9 w-20 animate-pulse rounded bg-slate-100" />
              ) : (
                <p className={`mt-3 text-3xl font-bold font-headline ${tile.valueClass}`}>
                  {formatNumber(summary.users[tile.key])}
                </p>
              )}
              <p className="mt-2 text-[11px] text-slate-400">{tile.hint}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Two column layout for charts and activity */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Organization Status Chart */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
          <div className="mb-4">
            <p className="text-sm font-semibold text-slate-900 font-headline">Organization Status Distribution</p>
            <p className="text-xs text-slate-400">Visual breakdown of tenant statuses</p>
          </div>
          {loading ? (
            <div className="h-64 flex items-center justify-center">
              <div className="animate-pulse text-slate-400">Loading chart...</div>
            </div>
          ) : chartData.every((d) => d.value === 0) ? (
            <div className="h-64 flex items-center justify-center text-slate-400 text-sm">
              No organizations yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={chartData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${((percent ?? 0) * 100).toFixed(0)}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
          <div className="mb-4">
            <p className="text-sm font-semibold text-slate-900 font-headline">Quick Actions</p>
            <p className="text-xs text-slate-400">Common admin tasks</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {QUICK_ACTIONS.map((action) => (
              <Link
                key={action.to}
                to={action.to}
                className="flex items-start gap-3 p-3 rounded-lg border border-slate-100 hover:border-slate-200 hover:bg-slate-50 transition-colors group"
              >
                <span className="material-icons text-slate-400 group-hover:text-slate-600 text-[20px] mt-0.5">
                  {action.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 font-headline">{action.label}</p>
                  <p className="text-xs text-slate-400">{action.desc}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Feed and Active Sessions */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900 font-headline">Recent Activity</p>
              <p className="text-xs text-slate-400">Latest platform actions</p>
            </div>
            <Link to="/platform/audit" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-slate-100 rounded w-3/4" />
                    <div className="h-2 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : recentAudit.length === 0 ? (
            <div className="p-8">
              <EmptyState title="No activity yet" hint="Platform actions will appear here." />
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {recentAudit.map((log) => (
                <Link
                  key={log.id}
                  to={`/platform/audit`}
                  className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors"
                >
                  <span className="material-icons text-slate-400 text-[18px] mt-0.5">history</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-900 font-medium truncate">{log.action}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                      <span>{log.actor_email ?? 'System'}</span>
                      <span>•</span>
                      <span>{formatDate(log.created_at)}</span>
                      {log.resource_type && (
                        <>
                          <span>•</span>
                          <span className="truncate">{log.resource_type}</span>
                        </>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Active Impersonation Sessions */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900 font-headline">Active Impersonation</p>
              <p className="text-xs text-slate-400">
                {summary ? `${summary.activity.activeSessions} active session${summary.activity.activeSessions !== 1 ? 's' : ''}` : 'Loading...'}
              </p>
            </div>
            <Link to="/platform/impersonation" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="h-8 w-8 rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-slate-100 rounded w-3/4" />
                    <div className="h-2 bg-slate-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : activeSessions.length === 0 ? (
            <div className="p-8">
              <EmptyState title="No active sessions" hint="Impersonation sessions will appear here." />
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {activeSessions.map((session) => (
                <div key={session.id} className="flex items-start gap-3 p-4">
                  <span className="material-icons text-amber-500 text-[18px] mt-0.5">person_pin</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-900 font-medium truncate">{session.platform_user_email}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                      <span>→ {session.target_user_email}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 truncate">{session.reason}</p>
                    <p className="text-[10px] text-slate-400 mt-1">
                      Expires {formatDate(session.expires_at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Organizations + Recent Notifications */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Organizations */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900 font-headline">Recent Organizations</p>
              <p className="text-xs text-slate-400">The five most recently created tenants</p>
            </div>
            <Link to="/platform/organizations" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all →
            </Link>
          </div>

          {loading ? (
            <TableSkeleton rows={5} />
          ) : error ? (
            <div className="p-8">
              <EmptyState title="Could not load organizations" hint="Use Refresh to try again." />
            </div>
          ) : recent.length === 0 ? (
            <div className="p-8">
              <EmptyState title="No organizations yet" hint="Tenants appear here as they sign up." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <th className="px-4 py-3 font-semibold">Organization</th>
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
                          <p className="font-semibold text-slate-900 font-headline truncate">{org.name}</p>
                          <p className="text-xs text-slate-400 truncate">{org.email}</p>
                        </Link>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge label={org.status} tone={statusTone(org.status)} />
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{formatDate(org.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Recent Notifications */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div>
              <p className="text-sm font-semibold text-slate-900 font-headline">Recent Notifications</p>
              <p className="text-xs text-slate-400">Latest platform broadcasts</p>
            </div>
            <Link to="/platform/notifications" className="text-xs font-semibold text-slate-600 hover:text-slate-900">
              View all →
            </Link>
          </div>

          {loading ? (
            <div className="p-4 space-y-3">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="animate-pulse space-y-2">
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-3 bg-slate-100 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : recentNotifications.length === 0 ? (
            <div className="p-8">
              <EmptyState title="No notifications yet" hint="Broadcast messages will appear here." />
            </div>
          ) : (
            <div className="divide-y divide-slate-50">
              {recentNotifications.map((notif) => (
                <Link
                  key={notif.id}
                  to={`/platform/notifications/${notif.id}`}
                  className="flex items-start gap-3 p-4 hover:bg-slate-50 transition-colors"
                >
                  <span className="material-icons text-blue-500 text-[18px] mt-0.5">campaign</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-900 font-medium truncate">{notif.subject}</p>
                    <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
                      <span>{notif.audience_type}</span>
                      <span>•</span>
                      <span>{formatNumber(notif.total_recipients)} recipients</span>
                      <span>•</span>
                      <StatusBadge label={notif.status} tone={notif.status === 'sent' ? 'success' : 'neutral'} />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">{formatDate(notif.created_at)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default PlatformDashboard

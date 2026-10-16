import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { LogoIcon } from '@/components/Logo'
import { toast } from '@/components/ui/use-toast'
import { usePlatformAuth } from '../platformAuthContextBase'
import {
  clearActiveImpersonation,
  getActiveImpersonation,
  revokeActiveImpersonation,
  subscribeImpersonation,
  type ActiveImpersonation,
} from '../lib/impersonation'
import { endImpersonationSession } from '../services/consoleData'
import { ImpersonationBanner } from './ImpersonationBanner'

/**
 * Shell for the Platform Admin console (plan §9.2 — hidden route).
 *
 * Visually mirrors the tenant `DashboardLayout` (collapsible slate sidebar,
 * blurred top nav, `#f7f9fb` content area) but is fully standalone: it never
 * imports tenant contexts or tenant chrome.
 */

const navItems = [
  { label: 'Dashboard', path: '/platform/dashboard', iconKey: 'dashboard', exact: true },
  { label: 'Organizations', path: '/platform/organizations', iconKey: 'business' },
  { label: 'Users', path: '/platform/users', iconKey: 'group' },
  { label: 'Notifications', path: '/platform/notifications', iconKey: 'notifications' },
  { label: 'Impersonation', path: '/platform/impersonation-sessions', iconKey: 'visibility' },
  { label: 'Audit Log', path: '/platform/audit', iconKey: 'history' },
  { label: 'Settings', path: '/platform/settings', iconKey: 'settings' },
]

function MaterialIcon({ name, className = '' }: { name: string; className?: string }) {
  const icons: Record<string, string> = {
    dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
    business:
      'M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10zm-2-8h-2v2h2v-2zm0 4h-2v2h2v-2z',
    group:
      'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
    notifications:
      'M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z',
    visibility:
      'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z',
    history:
      'M13 3c-4.97 0-9 4.03-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42C8.27 19.99 10.51 21 13 21c4.97 0 9-4.03 9-9s-4.03-9-9-9zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z',
    settings:
      'M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
    logout: 'M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5-5-5zM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5z',
    menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
    close: 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    chevron_right: 'M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z',
    chevron_left: 'M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z',
  }

  const d = icons[name]
  if (!d) return null

  return (
    <svg viewBox="0 0 24 24" className={cn('material-symbols-outlined', className)} style={{ width: '1.5rem', height: '1.5rem' }}>
      <path d={d} fill="currentColor" />
    </svg>
  )
}

export function PlatformLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = usePlatformAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [impersonation, setImpersonation] = useState<ActiveImpersonation | null>(() => getActiveImpersonation())
  const [endingImpersonation, setEndingImpersonation] = useState(false)

  // The banner reflects whatever session is actually stored — it disappears the
  // moment the session is ended here, expired, or revoked from the sessions page.
  useEffect(() => subscribeImpersonation(() => setImpersonation(getActiveImpersonation())), [])

  const handleLogout = async () => {
    // Signing out of the console must also drop any impersonation token.
    clearActiveImpersonation()
    await logout()
    navigate('/platform/login')
  }

  const endImpersonation = useCallback(async () => {
    if (!impersonation) return
    setEndingImpersonation(true)
    try {
      await revokeActiveImpersonation(endImpersonationSession)
      toast({ title: 'Impersonation ended', description: 'The tenant token has been revoked.' })
    } finally {
      setEndingImpersonation(false)
    }
  }, [impersonation])

  const isActive = (item: (typeof navItems)[number]) =>
    item.exact ? location.pathname === item.path : location.pathname.startsWith(item.path)

  return (
    <div className="min-h-screen bg-[#f7f9fb]">
      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'h-screen fixed left-0 top-0 bg-slate-50 flex flex-col z-50 transition-all duration-300',
          sidebarCollapsed ? 'w-20' : 'w-64',
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <button
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden absolute top-4 right-4 p-1 text-slate-500 hover:text-slate-900 z-10"
        >
          <MaterialIcon name="close" />
        </button>

        {/* Brand */}
        <div className="flex items-center gap-3 px-4 pt-4 pb-6 border-b border-slate-100 shrink-0">
          <LogoIcon size="md" asLink={false} />
          {!sidebarCollapsed && (
            <div className="min-w-0">
              <h1 className="text-lg font-bold tracking-tighter text-slate-900 leading-tight font-headline truncate">
                Payforms
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">Platform Console</p>
            </div>
          )}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="ml-auto p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors hidden lg:flex"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <MaterialIcon name={sidebarCollapsed ? 'chevron_right' : 'chevron_left'} className="text-xl" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              onClick={() => setMobileMenuOpen(false)}
              className={cn(
                'flex items-center gap-3 px-3 py-2 rounded-lg transition-all',
                isActive(item)
                  ? 'bg-white text-slate-950 font-semibold shadow-sm opacity-90'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/50'
              )}
            >
              <MaterialIcon name={item.iconKey} className="text-lg shrink-0" />
              {!sidebarCollapsed && (
                <span className="font-headline text-sm font-medium tracking-tight">{item.label}</span>
              )}
            </Link>
          ))}
        </nav>

        {/* Operator footer */}
        {!sidebarCollapsed && (
          <div className="p-4 border-t border-slate-100 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center shrink-0">
                <span className="text-sm font-bold text-slate-600">
                  {(user?.first_name || user?.email || 'P').charAt(0).toUpperCase()}
                </span>
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 truncate">
                  {user?.first_name ? `${user.first_name} ${user.last_name ?? ''}`.trim() : user?.email}
                </p>
                <p className="text-[10px] text-slate-500 uppercase tracking-tighter">{user?.role} Operator</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main */}
      <main
        className={cn(
          'min-h-screen bg-[#f7f9fb] flex flex-col transition-all duration-300',
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        )}
      >
        {/* Top nav */}
        <header className="sticky top-0 z-40 h-16 bg-white/80 backdrop-blur-md border-b border-slate-100 flex items-center justify-between px-4 lg:px-8">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
          >
            <MaterialIcon name="menu" />
          </button>

          <div className="hidden lg:block">
            <p className="text-sm font-headline font-semibold text-slate-900 tracking-tight">Platform Admin</p>
            <p className="text-[10px] uppercase tracking-widest text-slate-400 font-semibold">Internal use only</p>
          </div>

          <div className="lg:hidden flex-1" />

          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-3 hover:bg-slate-100 rounded-lg px-2 py-1.5 transition-colors"
            >
              <div className="text-right hidden lg:block">
                <p className="text-xs font-bold text-slate-900">
                  {user?.first_name ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Operator'}
                </p>
                <p className="text-[10px] text-slate-500 uppercase tracking-tighter">{user?.role}</p>
              </div>
              <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center">
                <span className="text-sm font-bold text-slate-600">
                  {(user?.first_name || user?.email || 'P').charAt(0).toUpperCase()}
                </span>
              </div>
            </button>

            {showUserMenu && (
              <div
                className="absolute right-0 top-full mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-100 py-2 z-50"
                onMouseLeave={() => setShowUserMenu(false)}
              >
                <div className="px-4 py-3 border-b border-slate-100">
                  <p className="text-sm font-bold text-slate-900">
                    {user?.first_name ? `${user.first_name} ${user.last_name ?? ''}`.trim() : 'Operator'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">{user?.email}</p>
                  <p className="text-[10px] text-slate-400 uppercase mt-1">{user?.role} Operator</p>
                </div>
                <button
                  onClick={() => {
                    setShowUserMenu(false)
                    handleLogout()
                  }}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 text-red-600 text-sm w-full"
                >
                  <MaterialIcon name="logout" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Impersonation banner — visible for the whole session, not dismissible */}
        {impersonation && (
          <ImpersonationBanner session={impersonation} ending={endingImpersonation} onEnd={() => void endImpersonation()} />
        )}

        {/* Page content */}
        <section className="flex-1 px-4 sm:px-6 py-6">
          <Outlet />
        </section>
      </main>
    </div>
  )
}

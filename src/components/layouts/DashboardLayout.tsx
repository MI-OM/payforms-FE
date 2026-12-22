import { useCallback, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Sidebar } from './Sidebar'
import { TopNav } from './TopNav'
import { organizationService } from '@/services/organizationService'
import { ImpersonationBanner } from '@/platform/components/ImpersonationBanner'
import {
  getActiveImpersonation,
  revokeActiveImpersonation,
  subscribeImpersonation,
  type ActiveImpersonation,
} from '@/platform/lib/impersonation'
import { endImpersonationSession } from '@/platform/services/consoleData'
import { toast } from '@/components/ui/use-toast'

export function DashboardLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const isContactsListPage = location.pathname === '/contacts'
  const { user, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [orgLogo, setOrgLogo] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [impersonation, setImpersonation] = useState<ActiveImpersonation | null>(() => getActiveImpersonation())
  const [endingImpersonation, setEndingImpersonation] = useState(false)

  useEffect(() => subscribeImpersonation(() => setImpersonation(getActiveImpersonation())), [])

  useEffect(() => {
    const fetchOrgLogo = async () => {
      try {
        const org = await organizationService.getOrganization()
        if (org.logo_url) {
          setOrgLogo(org.logo_url)
        }
      } catch (err) {
        console.error('Failed to fetch organization logo:', err)
      }
    }
    fetchOrgLogo()
  }, [])

  const endImpersonation = useCallback(async () => {
    if (!impersonation) return
    setEndingImpersonation(true)
    try {
      const organizationId = await revokeActiveImpersonation(endImpersonationSession)
      toast({ title: 'Impersonation ended', description: 'The tenant token has been revoked.' })
      navigate(organizationId ? `/platform/organizations/${organizationId}` : '/platform')
    } finally {
      setEndingImpersonation(false)
    }
  }, [impersonation, navigate])

  const handleLogout = async () => {
    if (getActiveImpersonation()) {
      await endImpersonation()
      return
    }
    await logout()
    navigate('/login')
  }

  const toggleMobileMenu = () => setMobileMenuOpen(!mobileMenuOpen)
  const closeMobileMenu = () => setMobileMenuOpen(false)

  return (
    <div className={`bg-[#f7f9fb] ${isContactsListPage ? 'h-dvh overflow-hidden' : 'min-h-screen'}`}>
      {/* Sidebar */}
      <Sidebar 
        organizationName={user?.organization_name || 'Payforms'}
        organizationLogo={orgLogo}
        userRole={user?.role as 'ADMIN' | 'STAFF' | undefined}
        onLogout={handleLogout}
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobileMenu={closeMobileMenu}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content */}
      <main className={`bg-[#f7f9fb] flex flex-col transition-all duration-300 ${isContactsListPage ? 'h-full min-h-0 overflow-hidden' : 'min-h-screen'} ${sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'}`}>
        {/* Top Navigation */}
        <TopNav 
          user={user ?? undefined}
          onLogout={handleLogout}
          onToggleMobileMenu={toggleMobileMenu}
        />

        {impersonation && (
          <ImpersonationBanner session={impersonation} ending={endingImpersonation} onEnd={() => void endImpersonation()} />
        )}

        {/* Page Content */}
        <section className={`flex-1 px-4 sm:px-6 ${isContactsListPage ? 'min-h-0 overflow-hidden' : ''}`}>
          <Outlet />
        </section>
      </main>
    </div>
  )
}

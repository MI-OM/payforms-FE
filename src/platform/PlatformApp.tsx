import { Navigate, Route, Routes } from 'react-router-dom'
import { PlatformAuthProvider, RequirePlatformAuth } from './PlatformAuthContext'
import { PlatformLayout } from './components/PlatformLayout'
import { PlatformLogin } from './pages/PlatformLogin'
import { PlatformDashboard } from './pages/PlatformDashboard'
import { OrganizationsList } from './pages/OrganizationsList'
import { OrganizationDetail } from './pages/OrganizationDetail'
import { UsersDirectory } from './pages/UsersDirectory'
import { NotificationsPage } from './pages/NotificationsPage'
import { ImpersonationSessionsPage } from './pages/ImpersonationSessionsPage'
import { AuditLogPage } from './pages/AuditLogPage'
import { PlatformSettingsPage } from './pages/PlatformSettingsPage'

/**
 * Isolated `/platform/*` route tree (plan §9.2 — locked decision 2026-10-15:
 * a hidden route in the existing Vite SPA, not a separate app).
 *
 * Mounted from `App.tsx`. It owns its auth (PlatformAuthProvider), its own
 * layout (no tenant chrome) and never renders inside the tenant route guards.
 */
export function PlatformApp() {
  return (
    <PlatformAuthProvider>
      <Routes>
        <Route path="login" element={<PlatformLogin />} />

        <Route
          element={
            <RequirePlatformAuth>
              <PlatformLayout />
            </RequirePlatformAuth>
          }
        >
          <Route index element={<Navigate to="/platform/dashboard" replace />} />
          <Route path="dashboard" element={<PlatformDashboard />} />
          <Route path="organizations" element={<OrganizationsList />} />
          <Route path="organizations/:organizationId" element={<OrganizationDetail />} />
          <Route path="users" element={<UsersDirectory />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="impersonation-sessions" element={<ImpersonationSessionsPage />} />
          <Route path="audit" element={<AuditLogPage />} />
          <Route path="settings" element={<PlatformSettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/platform" replace />} />
      </Routes>
    </PlatformAuthProvider>
  )
}

export default PlatformApp

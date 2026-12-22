import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { PayformsLandingPage } from '@/pages/LandingPages'
import { UnifiedLoginScreen } from '@/pages/UnifiedLoginScreen'
import { OrganizationSignUp } from '@/pages/OrganizationSignUp'
import { EmailVerifiedSuccess, EmailVerifiedSuccessView, EmailVerificationErrorView, EmailVerificationExpired, EmailVerificationAlreadyUsed, VerifyYourEmailPrompt } from '@/pages/EmailVerification'
import { VerifyOrganizationEmail } from '@/pages/VerifyOrganizationEmail'
import { AdminDashboardContent } from '@/pages/AdminDashboard'
import { AdminProfileManagement } from '@/pages/AdminProfileManagement'
import { TwoFactorSettings } from '@/pages/TwoFactorSettings'
import { AllActivityLogs } from '@/pages/AllActivityLogs'
import { ActivityDetailsActions } from '@/pages/ActivityDetailsActions'
import { AllFormsManagement } from '@/pages/AllFormsManagement'
import { FormBuilder, FormBuilderRefinedFlow, FormBuilderPublishStep, FormBuilderAssignAudience } from '@/pages/FormBuilder'
import { FormSettings } from '@/pages/FormSettings'
import { FormAssignGroupsPage } from '@/pages/FormAssignGroupsPage'
import { FormTargetsPage } from '@/pages/FormTargetsPage'
import { SendReminderPage, SendGroupReminderPage } from '@/pages/SendReminderPage'
import { useNavigate } from 'react-router-dom'
import { FormWidgetTemplatesShowcase } from '@/pages/ContactAndFormsPages'
import { AddNewContactForm } from '@/pages/AddNewContactForm'
import { EditContactView } from '@/pages/ContactAndFormsPages'
import { ContactProfileManagement } from '@/pages/ContactProfileManagement'
import { ContactsGroupsManagement } from '@/pages/GroupsManagement'
import { GroupEditorView } from '@/pages/GroupsManagement'
import { GroupPaymentsPage } from '@/pages/GroupPaymentsPage'
import { GroupPayCheckoutPage } from '@/pages/GroupPayCheckoutPage'
import { PrivacyPage, TermsPage, SupportPage } from '@/pages/LegalPages'
import { SubgroupManagementView } from '@/pages/GroupsManagement'
import { MoveContactToGroupView } from '@/pages/MoveContact'
import { MoveContactSuccessFailureStates } from '@/pages/MoveContact'
import { AllTransactionsLedger } from '@/pages/AllTransactionsLedger'
import { PendingTransactions } from '@/pages/PendingTransactions'
import { OfflinePaymentsPage } from '@/pages/OfflinePaymentsPage'
import { IndividualTransactionDetail } from '@/pages/TransactionDetail'
import { ConfirmPaymentCheckout } from '@/pages/PaymentPages'
import { PaymentSuccessState } from '@/pages/PaymentPages'
import { PaymentFailureState } from '@/pages/PaymentPages'
import { OfficialPaymentReceipt } from '@/pages/PaymentPages'
import { PublicPaymentPage } from '@/pages/PaymentPages'
import { PaymentReminderEmailTemplate } from '@/pages/PaymentPages'
import { ImportContacts } from '@/pages/ImportContacts'
import { AllImportActivities } from '@/pages/AllImportActivities'
import { InviteStaff } from '@/pages/InviteStaff'
import { InviteStaffSuccessState } from '@/pages/InviteStaff'
import { InviteStaffErrorState } from '@/pages/InviteStaff'
import { AcceptInvite, PasswordResetRequest, PasswordResetConfirm } from '@/pages/AuthPages'
import { ContactLoginPage, ContactSetPassword, ContactResetPasswordRequest, ContactResetPasswordConfirm, ContactDashboard } from '@/pages/ContactAuthPages'
import { ContactTwoFactorAuthPage } from '@/pages/ContactTwoFactorAuthPage'
import { ContactFormsPage } from '@/pages/ContactFormsPage'
import { ContactTransactionsPage } from '@/pages/ContactTransactionsPage'
import { ContactPaymentDetailPage } from '@/pages/ContactPaymentDetailPage'
import { ContactProfilePage } from '@/pages/ContactProfilePage'
import { ContactNotificationsPage } from '@/pages/ContactNotificationsPage'
import { ContactQrCodePage } from '@/pages/ContactQrCodePage'
import { QrCodeScanAuditPage } from '@/pages/QrCodeScanAuditPage'
import { QrScanPage } from '@/pages/QrScanPage'
import { PublicQrPaymentPage } from '@/pages/PublicQrPaymentPage'
import { ImportTemplateManagement } from '@/pages/ImportTemplateManagement'
import { ImportTemplateEditor } from '@/pages/ImportTemplateEditor'
import { WebhookManagementPage } from '@/pages/WebhookManagementPage'
import { WebhookEditor } from '@/pages/WebhookEditor'
import { WebhookDeliveryViewer } from '@/pages/WebhookDeliveryViewer'
import { ReportsAnalytics } from '@/pages/ReportsAnalytics'
import { OrganizationSettings } from '@/pages/OrganizationSettings'
import { FormFieldsManagement, FormDeleteConfirmation } from '@/pages/FormScreens'
import { FormSubmissionsPage } from '@/pages/FormSubmissionsPage'
import { AllSubmissionsPage } from '@/pages/AllSubmissionsPage'
import { GroupTreeView, GroupContactsManagement } from '@/pages/GroupScreens'
import { ContactExport, ContactDetailsView, AssignGroupsToContact, ImportValidationReview, ContactsList } from '@/pages/ContactScreens'
import { ContactsManagement } from '@/pages/ContactsManagement'
import { AddNewContactPage } from '@/pages/AddNewContactPage'
import { ImportContactsPage, BulkContactImportsPage } from '@/pages/ImportContactsPage'
import { TransactionHistory, TransactionExport } from '@/pages/TransactionScreens'
import { WebhookManagement, WebhookLogs, WidgetConfiguration } from '@/pages/WebhookAndWidgetScreens'
import { ScheduledNotifications, NotificationHistory, AuditLogs, PaymentAuditTrail, ReportsExport } from '@/pages/NotificationAuditReportScreens'
import { FormCreationSuccessModal } from '@/pages/SuccessErrorModals'
import { FormCreationErrorModal } from '@/pages/SuccessErrorModals'
import { UserSignUpSuccessModal } from '@/pages/SuccessErrorModals'
import { UserSignUpErrorModal } from '@/pages/SuccessErrorModals'
import { DeleteContactConfirmationModal } from '@/pages/DeleteContactModals'
import { DeleteContactSuccessModal } from '@/pages/DeleteContactModals'
import { DeleteContactErrorModal } from '@/pages/DeleteContactModals'
import { DeleteContactConfirmationStates } from '@/pages/DeleteContactModals'
import { FullStatementTemplateContact } from '@/pages/ContactAndFormsPages'
import { FullTransactionHistoryContact } from '@/pages/ContactAndFormsPages'
import { ForgeProtocol } from '@/pages/LandingPages'
import { ArchitecturalLedgerAdminPaymentFlow } from '@/pages/LandingPages'
import { DashboardLayout } from '@/components/layouts/DashboardLayout'
import { ContactLayout } from '@/components/layouts/ContactLayout'
import { AuthProvider, useAuth, useRequireAuth, useIsAdmin } from '@/contexts/AuthContext'
import { ContactAuthProvider } from '@/contexts/ContactAuthContext'
import PlatformApp from '@/platform/PlatformApp'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const status = useRequireAuth(['ADMIN', 'STAFF'])
  
  if (status === 'loading') {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }
  
  if (status === 'unauthenticated' || status === 'unauthorized') {
    return <Navigate to="/login" replace />
  }
  
  return children as React.ReactElement
}

function AdminLayout() {
  const status = useRequireAuth(['ADMIN', 'STAFF'])
  
  if (status === 'loading') {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>
  }
  
  if (status === 'unauthenticated' || status === 'unauthorized') {
    return <Navigate to="/login" replace />
  }
  
  return <DashboardLayout />
}

function FormBuilderAssignAudienceWrapper() {
  const navigate = useNavigate()
  return <FormBuilderAssignAudience onBack={() => navigate('/forms/builder')} onNext={() => navigate('/forms/builder/publish')} />
}

function AdminOnlyRoute({ children }: { children: React.ReactNode }) {
  const isAdmin = useIsAdmin()
  if (!isAdmin) {
    return <Navigate to="/dashboard" replace />
  }
  return children as React.ReactElement
}

function App() {
  return (
    <>
    <ErrorBoundary>
    <AuthProvider>
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<PayformsLandingPage />} />
        {/* Platform Admin console — hidden route with isolated auth/layout (plan §9.2) */}
        <Route path="/platform/*" element={<PlatformApp />} />
        <Route path="/login" element={<UnifiedLoginScreen />} />
        <Route path="/signup" element={<OrganizationSignUp />} />
        <Route path="/pay/:formId" element={<PublicPaymentPage />} />
        <Route path="/pay/:formId/checkout" element={<ConfirmPaymentCheckout />} />
        
        {/* QR Code Public Routes */}
        <Route path="/qr/:token" element={<PublicQrPaymentPage />} />
        <Route path="/group-pay/:reference" element={<GroupPayCheckoutPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/support" element={<SupportPage />} />
        
        {/* Email Verification */}
        <Route path="/email/verified" element={<EmailVerifiedSuccess />} />
        <Route path="/email/verified/view" element={<EmailVerifiedSuccessView />} />
        <Route path="/email/verification/error" element={<EmailVerificationErrorView />} />
        <Route path="/email/verification/expired" element={<EmailVerificationExpired />} />
        <Route path="/email/verification/already-used" element={<EmailVerificationAlreadyUsed />} />
        <Route path="/email/verify-prompt" element={<VerifyYourEmailPrompt />} />
        <Route path="/verify-organization-email" element={<VerifyOrganizationEmail />} />
        
        {/* Modals (accessible from dashboard) */}
        <Route path="/modal/form-success" element={<FormCreationSuccessModal />} />
        <Route path="/modal/form-error" element={<FormCreationErrorModal />} />
        <Route path="/modal/signup-success" element={<UserSignUpSuccessModal />} />
        <Route path="/modal/signup-error" element={<UserSignUpErrorModal />} />
        <Route path="/modal/delete-contact" element={<DeleteContactConfirmationModal />} />
        <Route path="/modal/delete-contact/success" element={<DeleteContactSuccessModal />} />
        <Route path="/modal/delete-contact/error" element={<DeleteContactErrorModal />} />
        <Route path="/modal/delete-contact/states" element={<DeleteContactConfirmationStates />} />
        
        {/* Auth Success/Error */}
        <Route path="/invite/success" element={<InviteStaffSuccessState />} />
        <Route path="/invite/error" element={<InviteStaffErrorState />} />
        <Route path="/accept-invite" element={<AcceptInvite />} />
        <Route path="/password-reset" element={<PasswordResetRequest />} />
        <Route path="/password-reset/confirm/:token" element={<PasswordResetConfirm />} />
        <Route path="/move/success" element={<MoveContactSuccessFailureStates />} />
        
        {/* Contact Auth Routes - Public (no layout) */}
        <Route path="/contact/login" element={<ContactLoginPage />} />
        <Route path="/contact/set-password" element={<ContactSetPassword />} />
        <Route path="/contact-reset" element={<ContactSetPassword />} />
        <Route path="/contact/reset-password" element={<ContactResetPasswordRequest />} />
        <Route path="/contact/reset-password/:token" element={<ContactResetPasswordConfirm />} />
        
        {/* Contact Auth Routes - Authenticated (with layout) */}
        <Route element={<ContactAuthProvider />}>
          <Route element={<ContactLayout />}>
            <Route path="/contact/dashboard" element={<ContactDashboard />} />
            <Route path="/contact/forms" element={<ContactFormsPage />} />
            <Route path="/contact/transactions" element={<ContactTransactionsPage />} />
            <Route path="/contact/payment/:id" element={<ContactPaymentDetailPage />} />
            <Route path="/contact/profile" element={<ContactProfilePage />} />
            <Route path="/contact/notifications" element={<ContactNotificationsPage />} />
            <Route path="/contact/2fa" element={<ContactTwoFactorAuthPage />} />
          </Route>
        </Route>
        
        {/* Payment Flows */}
        <Route path="/payment/success" element={<PaymentSuccessState />} />
        <Route path="/paystack/callback" element={<PaymentSuccessState />} />
        <Route path="/payment/failure" element={<PaymentFailureState />} />
        <Route path="/payment/receipt/:id" element={<OfficialPaymentReceipt />} />
        <Route path="/email-template/reminder" element={<PaymentReminderEmailTemplate />} />
        
        {/* Documentation */}
        <Route path="/protocol/forge" element={<ForgeProtocol />} />
        <Route path="/architecture/payment-flow" element={<ArchitecturalLedgerAdminPaymentFlow />} />
        
        {/* Admin Dashboard Layout with nested routes */}
        <Route element={<AdminLayout />}>
          <Route path="/dashboard" element={<AdminDashboardContent />} />
          
          {/* Forms */}
          <Route path="/forms" element={<AllFormsManagement />} />
          <Route path="/forms/templates" element={<FormWidgetTemplatesShowcase />} />
          <Route path="/forms/new" element={<FormBuilder />} />
          <Route path="/forms/builder" element={<FormBuilder />} />
          <Route path="/forms/builder/refined" element={<FormBuilderRefinedFlow />} />
          <Route path="/forms/builder/publish" element={<FormBuilderPublishStep />} />
          <Route path="/forms/builder/audience" element={<FormBuilderAssignAudienceWrapper />} />
          <Route path="/forms/:id/fields" element={<FormFieldsManagement />} />
          <Route path="/forms/:id/submissions" element={<FormSubmissionsPage />} />
          <Route path="/submissions" element={<AllSubmissionsPage />} />
          <Route path="/forms/:id/settings" element={<FormSettings />} />
          <Route path="/forms/:id/groups" element={<FormAssignGroupsPage />} />
          <Route path="/forms/:id/targets" element={<FormTargetsPage />} />
          <Route path="/forms/:id/delete" element={<FormDeleteConfirmation />} />
          <Route path="/forms/:id/widget" element={<WidgetConfiguration />} />
          
          {/* Contacts */}
          <Route path="/contacts" element={<ContactsManagement />} />
          <Route path="/contacts/export" element={<ContactExport />} />
          <Route path="/contacts/new" element={<AddNewContactPage />} />
          <Route path="/contacts/import" element={<ImportContactsPage />} />
          <Route path="/contacts/imports" element={<BulkContactImportsPage />} />
          <Route path="/contacts/:id" element={<ContactProfileManagement />} />
          <Route path="/contacts/:id/details" element={<ContactDetailsView />} />
          <Route path="/contacts/:id/edit" element={<EditContactView />} />
          <Route path="/contacts/:id/statement" element={<FullStatementTemplateContact />} />
          <Route path="/contacts/:id/transactions" element={<FullTransactionHistoryContact />} />
          <Route path="/contacts/:id/move" element={<MoveContactToGroupView />} />
          <Route path="/contacts/move" element={<MoveContactToGroupView />} />
          <Route path="/contacts/:id/groups" element={<AssignGroupsToContact />} />
          <Route path="/contacts/:id/delete" element={<DeleteContactConfirmationModal />} />
          <Route path="/contacts/:id/qr" element={<ContactQrCodePage />} />
          <Route path="/contacts/:id/qr/scans" element={<QrCodeScanAuditPage />} />
          <Route path="/qr-scan" element={<QrScanPage />} />
          <Route path="/contacts/reminder" element={<SendReminderPage />} />
          <Route path="/groups/reminder" element={<SendGroupReminderPage />} />
          
          {/* Groups */}
          <Route path="/groups" element={<GroupTreeView />} />
          <Route path="/groups/tree" element={<GroupTreeView />} />
          <Route path="/groups/new" element={<GroupEditorView />} />
          <Route path="/groups/:id" element={<GroupEditorView />} />
          <Route path="/groups/:id/payments" element={<GroupPaymentsPage />} />
          <Route path="/groups/:id/subgroups" element={<SubgroupManagementView />} />
          <Route path="/groups/:id/contacts" element={<GroupContactsManagement />} />
          
          {/* Transactions */}
          <Route path="/transactions" element={<AllTransactionsLedger />} />
          <Route path="/transactions/export" element={<TransactionExport />} />
          <Route path="/transactions/:id" element={<IndividualTransactionDetail />} />
          <Route path="/transactions/:id/history" element={<TransactionHistory />} />
          
          {/* Pending Transactions */}
          <Route path="/pending-transactions" element={<PendingTransactions />} />

          {/* Payments alias for /transactions */}
          <Route path="/payments" element={<AllTransactionsLedger />} />
          <Route path="/payments/offline" element={<OfflinePaymentsPage />} />
          <Route path="/payments/export" element={<TransactionExport />} />
          <Route path="/payments/:id" element={<IndividualTransactionDetail />} />
          <Route path="/payments/:id/history" element={<TransactionHistory />} />
          
          {/* Activity - Admin only */}
          <Route path="/activity" element={<AdminOnlyRoute><AuditLogs /></AdminOnlyRoute>} />
          <Route path="/activity/:id" element={<AdminOnlyRoute><ActivityDetailsActions /></AdminOnlyRoute>} />
          <Route path="/activity/payment/:paymentId" element={<AdminOnlyRoute><PaymentAuditTrail /></AdminOnlyRoute>} />
          
          {/* Reports */}
          <Route path="/reports" element={<ReportsAnalytics />} />
          <Route path="/reports/export" element={<ReportsExport />} />
          
          {/* Import */}
          <Route path="/import" element={<ImportContacts />} />
          <Route path="/import/validate" element={<ImportValidationReview />} />
          <Route path="/import/activities" element={<AllImportActivities />} />
          
          {/* Settings - Admin only */}
          <Route path="/settings" element={<AdminOnlyRoute><OrganizationSettings /></AdminOnlyRoute>} />
          <Route path="/settings/2fa" element={<AdminOnlyRoute><TwoFactorSettings /></AdminOnlyRoute>} />
          <Route path="/settings/webhooks" element={<AdminOnlyRoute><WebhookManagementPage /></AdminOnlyRoute>} />
          <Route path="/settings/webhooks/new" element={<AdminOnlyRoute><WebhookEditor /></AdminOnlyRoute>} />
          <Route path="/settings/webhooks/:webhookId/edit" element={<AdminOnlyRoute><WebhookEditor /></AdminOnlyRoute>} />
          <Route path="/settings/webhooks/:id/logs" element={<AdminOnlyRoute><WebhookLogs /></AdminOnlyRoute>} />
          <Route path="/settings/webhooks/:id/deliveries" element={<AdminOnlyRoute><WebhookDeliveryViewer /></AdminOnlyRoute>} />
          <Route path="/settings/import-templates" element={<AdminOnlyRoute><ImportTemplateManagement /></AdminOnlyRoute>} />
          <Route path="/settings/import-templates/new" element={<AdminOnlyRoute><ImportTemplateEditor /></AdminOnlyRoute>} />
          <Route path="/settings/import-templates/:templateId/edit" element={<AdminOnlyRoute><ImportTemplateEditor /></AdminOnlyRoute>} />
          <Route path="/settings/notifications/scheduled" element={<AdminOnlyRoute><ScheduledNotifications /></AdminOnlyRoute>} />
          <Route path="/settings/notifications/history" element={<AdminOnlyRoute><NotificationHistory /></AdminOnlyRoute>} />
          <Route path="/settings/widgets/:id" element={<AdminOnlyRoute><WidgetConfiguration /></AdminOnlyRoute>} />
          <Route path="/profile" element={<AdminOnlyRoute><AdminProfileManagement /></AdminOnlyRoute>} />
          
          {/* Team - Admin only */}
          <Route path="/team/invite" element={<AdminOnlyRoute><InviteStaff /></AdminOnlyRoute>} />
        </Route>

        {/* Catch all - redirect to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
    <Toaster />
    </>
  )
}

export default App

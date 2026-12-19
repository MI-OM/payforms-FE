import { Link } from 'react-router-dom'

function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="text-xl font-extrabold tracking-tight text-slate-900">Payforms</Link>
          <Link to="/" className="text-sm text-slate-500 hover:text-slate-900">← Back to home</Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-6 py-12">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mb-8">{title}</h1>
        <div className="prose prose-slate max-w-none space-y-6 text-slate-600 leading-relaxed">
          {children}
        </div>
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-3xl mx-auto px-6 py-6 text-xs text-slate-400">
          © {new Date().getFullYear()} Payforms Inc. All rights reserved. Built by{' '}
          <a href="https://ifebanks.vercel.app" target="_blank" rel="noopener noreferrer" className="hover:text-slate-600 hover:underline underline-offset-2 transition-colors">Ifeoluwa Bankole (Ifebanks)</a>.
        </div>
      </footer>
    </div>
  )
}

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>Payforms is a payment collection platform for schools and institutions. This policy describes how we handle data submitted through the platform.</p>
      <h2 className="text-lg font-bold text-slate-900">Data we collect</h2>
      <p>We store the contact and payment information that organizations enter into the platform — names, email addresses, phone numbers, payment amounts, and transaction records — solely to provide payment collection, receipts, reporting, and related services to that organization.</p>
      <h2 className="text-lg font-bold text-slate-900">How we use it</h2>
      <p>Data is used to process payments via our payment processor (Paystack), send transactional emails (receipts, invitations, reminders), and give the organization visibility into its own records. We do not sell personal data.</p>
      <h2 className="text-lg font-bold text-slate-900">Data retention & security</h2>
      <p>Organizations control their own contact data and may delete it at any time. Payment credentials are handled exclusively by Paystack; Payforms never stores card numbers. Access is restricted by role-based permissions and encrypted in transit.</p>
      <h2 className="text-lg font-bold text-slate-900">Contact</h2>
      <p>Questions about this policy? Email <a href="mailto:support@payforms.com.ng" className="text-blue-600 hover:underline">support@payforms.com.ng</a>.</p>
    </LegalLayout>
  )
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>By using Payforms, you agree to these terms on behalf of your organization.</p>
      <h2 className="text-lg font-bold text-slate-900">The service</h2>
      <p>Payforms provides tools for creating payment forms, collecting payments online and offline, managing contacts and groups, and reporting on transactions. Payment processing is provided by Paystack and is subject to Paystack's own terms.</p>
      <h2 className="text-lg font-bold text-slate-900">Accounts & responsibilities</h2>
      <p>Organizations are responsible for the accuracy of the data they enter, for having the right to collect payments from their contacts, and for complying with applicable financial and data-protection regulations in their jurisdiction.</p>
      <h2 className="text-lg font-bold text-slate-900">Acceptable use</h2>
      <p>You may not use the platform for unlawful purposes, to send unsolicited messages, or to attempt to access other organizations' data.</p>
      <h2 className="text-lg font-bold text-slate-900">Availability & liability</h2>
      <p>We work to keep the service reliable but do not guarantee uninterrupted availability. To the extent permitted by law, Payforms is not liable for indirect or consequential damages arising from use of the service.</p>
      <h2 className="text-lg font-bold text-slate-900">Contact</h2>
      <p>Questions about these terms? Email <a href="mailto:support@payforms.com.ng" className="text-blue-600 hover:underline">support@payforms.com.ng</a>.</p>
    </LegalLayout>
  )
}

export function SupportPage() {
  return (
    <LegalLayout title="Support">
      <p>We're here to help. Reach us by email and we'll get back to you as soon as possible.</p>
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="font-semibold text-slate-900">Email support</p>
        <p className="mt-1"><a href="mailto:support@payforms.com.ng" className="text-blue-600 hover:underline">support@payforms.com.ng</a></p>
        <p className="mt-4 text-sm text-slate-500">When contacting us, include your organization name and a description of the issue — screenshots help.</p>
      </div>
      <h2 className="text-lg font-bold text-slate-900">Common topics</h2>
      <ul className="list-disc pl-6 space-y-2">
        <li>Payment not reflecting — include the payment reference</li>
        <li>Contact invite emails not arriving — check spam folder first</li>
        <li>Form or webhook configuration questions</li>
        <li>Billing and plan changes</li>
      </ul>
    </LegalLayout>
  )
}

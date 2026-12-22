import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { UserPlus, Check, X, ArrowLeft, ShieldCheck, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authService } from '@/services/authService'
import { ApiError } from '@/lib/apiClient'

export function InviteStaff() {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      await authService.invite({
        first_name: formData.first_name,
        last_name: formData.last_name,
        email: formData.email,
      })
      navigate('/invite/success', { state: { email: formData.email } })
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message || 'Failed to send invitation')
      } else {
        setError('An unexpected error occurred')
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center">
      <div className="bg-white rounded-xl p-8 max-w-md w-full shadow-sm">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-gray-500 hover:text-gray-700 mb-4 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="text-sm">Back</span>
        </button>

        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <UserPlus className="h-8 w-8 text-blue-600" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-gray-900">Invite Team Member</h1>
          <p className="text-gray-500 mt-2">Add a new staff member to your organization</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name</Label>
              <Input 
                id="firstName" 
                placeholder="John" 
                required
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                disabled={isLoading}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name</Label>
              <Input 
                id="lastName" 
                placeholder="Doe" 
                required
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                disabled={isLoading}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email Address</Label>
            <Input 
              id="email" 
              type="email" 
              placeholder="colleague@company.com" 
              required
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              disabled={isLoading}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-100 rounded-lg">
              <p className="text-sm text-red-600">{error}</p>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <Button 
              type="button" 
              variant="secondary" 
              className="flex-1"
              onClick={() => navigate('/dashboard')}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button type="submit" className="flex-1" disabled={isLoading}>
              {isLoading ? 'Sending...' : 'Send Invite'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function InviteStaffSuccessState() {
  const navigate = useNavigate()
  const location = useLocation()
  const invitedEmail = (location.state as { email?: string } | null)?.email
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f1f4f7] px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none blur-[5px] opacity-40">
        <div className="h-14 border-b border-slate-300 bg-white px-8 py-4 text-sm font-semibold text-slate-600">Payforms Management　　Dashboard　 Transactions　 Staff　 Settings</div>
        <div className="mx-auto max-w-5xl p-10"><p className="text-xs uppercase tracking-widest">Team settings</p><h1 className="mt-2 text-4xl font-bold">Invite New Staff</h1><div className="mt-10 h-44 rounded-xl bg-white shadow" /></div>
      </div>
      <div className="relative z-10 w-full max-w-md rounded-lg border border-white bg-white px-7 py-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.16)] sm:px-9 sm:py-9">
        <div className="mx-auto mb-6 flex h-[70px] w-[70px] items-center justify-center rounded-xl bg-[#063b2b]"><Check className="h-8 w-8 rounded-full bg-emerald-500 p-1 text-[#063b2b]" strokeWidth={3} /></div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Invitation Sent Successfully</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-5 text-slate-500">We’ve sent an invitation link to {invitedEmail ? <strong className="break-all font-semibold text-slate-800">{invitedEmail}</strong> : 'your teammate'}. The link expires in 7 days.</p>
        <div className="mt-7 space-y-3">
          <button onClick={() => navigate('/team/invite')} className="w-full rounded-md bg-black px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-slate-800">Send Another</button>
          <button onClick={() => navigate('/dashboard')} className="w-full rounded-md bg-indigo-100 px-4 py-3.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 transition-colors hover:bg-indigo-200">Return to Dashboard</button>
        </div>
        <div className="mt-7 inline-flex items-center gap-2 rounded-full bg-slate-100 px-4 py-2 text-[9px] font-bold uppercase tracking-wider text-emerald-600"><ShieldCheck className="h-3.5 w-3.5" />Secure delivery confirmed</div>
      </div>
      <div className="absolute bottom-5 right-5 hidden w-64 items-center gap-3 rounded-md bg-[#06263b] p-4 text-sky-400 shadow-xl sm:flex"><span className="flex h-9 w-9 items-center justify-center rounded bg-sky-900/60"><Mail className="h-4 w-4" /></span><div><p className="text-[9px] font-bold uppercase tracking-wider">Email service</p><p className="text-[10px] text-sky-300">Invitation delivery processed</p></div><X className="ml-auto h-3 w-3 text-sky-700" /></div>
    </div>
  )
}

export function InviteStaffErrorState() {
  const navigate = useNavigate()
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-red-50 to-orange-100 relative overflow-hidden">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        body { font-family: 'Plus Jakarta Sans', sans-serif; }
      `}</style>

      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-red-400/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-orange-400/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative z-10 w-full max-w-md px-6">
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl p-10 shadow-xl shadow-slate-200/50 border border-white/50 text-center">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="h-10 w-10 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-3">Invitation Failed</h2>
          <p className="text-slate-500 mb-8">There was an error sending the invitation. Please try again.</p>
          
          <div className="space-y-3">
            <button
              onClick={() => navigate('/team/invite')}
              className="w-full py-3.5 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700 text-white rounded-xl font-semibold text-sm tracking-wide shadow-lg shadow-red-500/30 hover:shadow-red-500/40 active:scale-[0.98] transition-all flex justify-center items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Try Again
            </button>
            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-semibold text-sm tracking-wide active:scale-[0.98] transition-all flex justify-center items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              Go to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

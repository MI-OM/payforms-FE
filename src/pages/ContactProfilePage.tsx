import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { contactAuthService } from '@/services/contactAuthService'
import { Loader2, Key, X } from 'lucide-react'

interface ContactProfile {
  id: string
  first_name: string
  middle_name?: string
  last_name: string
  email: string
  phone?: string
  gender?: string
  student_id?: string
  external_id?: string
  guardian_name?: string
  guardian_email?: string
  guardian_phone?: string
  is_active: boolean
  require_login: boolean
}

export function ContactProfilePage() {
  const navigate = useNavigate()
  const [contact, setContact] = useState<ContactProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [formData, setFormData] = useState({
    first_name: '',
    middle_name: '',
    last_name: '',
    phone: '',
  })
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const data = await contactAuthService.getMe()
        setContact(data)
        setFormData({
          first_name: data.first_name || '',
          middle_name: data.middle_name || '',
          last_name: data.last_name || '',
          phone: data.phone || '',
        })
      } catch (err) {
        console.error('Failed to fetch profile:', err)
        setError('Failed to load profile. Please try again.')
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const handleLogout = async () => {
    setIsLoggingOut(true)
    try {
      await contactAuthService.logout()
    } catch (err) {
      console.error('Logout error:', err)
    } finally {
      localStorage.removeItem('contact_data')
      localStorage.removeItem('payforms_access_token')
      localStorage.removeItem('payforms_refresh_token')
      localStorage.removeItem('pf_contact_token')
      localStorage.removeItem('pf_contact')
      navigate('/contact/login')
    }
  }

  const handleSave = async () => {
    if (!contact) return false
    
    setSaving(true)
    setSaved(false)
    setError(null)
    
    try {
      await contactAuthService.updateProfile({
        first_name: formData.first_name,
        middle_name: formData.middle_name || undefined,
        last_name: formData.last_name,
        phone: formData.phone || undefined,
      })
      // Refresh contact data after update
      const updatedContact = await contactAuthService.getMe()
      setContact(updatedContact)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
      return true
    } catch (err) {
      console.error('Failed to update profile:', err)
      setError('Failed to save changes. Please try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError('')
    
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match')
      return
    }
    
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters')
      return
    }
    
    setChangingPassword(true)
    try {
      await contactAuthService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      alert('Password changed successfully!')
      setShowPasswordModal(false)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password')
    } finally {
      setChangingPassword(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading profile...</p>
        </div>
      </div>
    )
  }

  const contactName = contact ? [contact.first_name, contact.middle_name, contact.last_name].filter(Boolean).join(' ') : 'Student'
  const assignedGroups = (contact as (ContactProfile & { groups?: { id: string; name: string }[] }) | null)?.groups ?? []

  return (
    <main className="min-h-screen bg-[#f6f8fa] px-4 py-6 text-[#111827] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <header className="mb-7">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#188ace]">My account</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Welcome back, {contact?.first_name || 'there'}.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Manage your personal information, security credentials, and assigned groups.</p>
        </header>
        {error && <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
        <div className="grid gap-5 lg:grid-cols-3">
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-sm sm:p-6 lg:col-span-2">
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="font-semibold">Personal Details</h2>
              {editing ? <div className="flex gap-2"><button type="button" onClick={() => { setEditing(false); setFormData({ first_name: contact?.first_name || '', middle_name: contact?.middle_name || '', last_name: contact?.last_name || '', phone: contact?.phone || '' }) }} className="rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Cancel</button><button type="button" onClick={async () => { if (await handleSave()) setEditing(false) }} disabled={saving} className="rounded-md bg-black px-4 py-1.5 text-sm font-semibold text-white disabled:opacity-50">{saving ? 'Saving…' : saved ? 'Saved' : 'Save Profile'}</button></div> : <button type="button" onClick={() => setEditing(true)} className="text-sm font-semibold text-[#188ace] hover:underline">Edit Profile</button>}
            </div>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              <ProfileField label="Full name" value={editing ? [formData.first_name, formData.last_name].filter(Boolean).join(' ') : contactName} editing={editing} onChange={(value) => { const parts = value.trim().split(/\s+/); handleChange('first_name', parts[0] || ''); handleChange('last_name', parts.slice(1).join(' ')) }} />
              <ProfileField label="Email address" value={contact?.email || '—'} />
              <ProfileField label="Phone number" value={editing ? formData.phone : contact?.phone || 'Not provided'} editing={editing} onChange={(value) => handleChange('phone', value)} />
              <ProfileField label="Student ID" value={contact?.student_id || contact?.external_id || 'Not provided'} />
            </div>
            {(contact?.guardian_name || contact?.guardian_email || contact?.guardian_phone) && <div className="mt-6 rounded-lg bg-slate-50 p-4"><p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Guardian</p><p className="text-sm">{[contact.guardian_name, contact.guardian_email, contact.guardian_phone].filter(Boolean).join(' · ')}</p></div>}
          </section>
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-sm sm:p-6"><h2 className="mb-5 font-semibold">Assigned Groups</h2>{assignedGroups.length ? <ul className="space-y-4">{assignedGroups.map((group, index) => <li key={group.id} className="flex items-center gap-3"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${index % 2 ? 'bg-indigo-100 text-indigo-700' : 'bg-emerald-100 text-emerald-700'}`}>{group.name.slice(0, 1).toUpperCase()}</span><span className="text-sm font-medium">{group.name}</span></li>)}</ul> : <p className="text-sm text-slate-500">No groups assigned yet.</p>}<div className="mt-6 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Verified enrollment</div></section>
        </div>
        <section className="mt-5 rounded-xl bg-[#eef1f3] p-5 sm:p-6"><div className="grid gap-5 lg:grid-cols-[1fr_2fr] lg:items-center"><div><h2 className="font-semibold">Security Credentials</h2><p className="mt-2 max-w-sm text-xs leading-5 text-slate-600">Keep your account secure with a strong unique password. We recommend updating it regularly.</p></div><button type="button" onClick={() => setShowPasswordModal(true)} className="justify-self-start rounded-md bg-black px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 lg:justify-self-end">Update Password</button></div></section>
        <section aria-label="Payforms message" className="relative mt-5 flex min-h-40 items-end overflow-hidden rounded-lg bg-gradient-to-br from-[#12394a] via-[#287b9d] to-[#b3d4dd] p-6 sm:min-h-52 sm:p-8"><div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(145deg, transparent 35%, rgba(255,255,255,.8) 35.2%, transparent 35.8%), linear-gradient(8deg, rgba(10,30,40,.7) 0 18%, transparent 18.2%)' }} /><p className="relative max-w-sm text-xl font-bold leading-tight text-white drop-shadow sm:text-2xl">The space between precision and intent.</p></section>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4"><button type="button" onClick={() => navigate('/contact/2fa')} className="text-sm font-medium text-slate-600 hover:text-[#188ace]">Manage two-factor authentication</button><button type="button" onClick={handleLogout} disabled={isLoggingOut} className="text-sm font-medium text-red-600 hover:underline disabled:opacity-50">{isLoggingOut ? 'Logging out…' : 'Log out'}</button></div>
      </div>
      {showPasswordModal && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold">Update password</h3><button type="button" onClick={() => setShowPasswordModal(false)} aria-label="Close" className="text-slate-400 hover:text-slate-700"><X className="h-5 w-5" /></button></div><form onSubmit={handleChangePassword} className="space-y-4">{passwordError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600">{passwordError}</div>}{[['Current password', currentPassword, setCurrentPassword], ['New password', newPassword, setNewPassword], ['Confirm new password', confirmPassword, setConfirmPassword]].map(([label, value, setter]) => <label key={label as string} className="block text-xs font-semibold uppercase tracking-wide text-slate-600">{label as string}<input type="password" value={value as string} onChange={(event) => (setter as (value: string) => void)(event.target.value)} required className="mt-1.5 w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm normal-case tracking-normal outline-none focus:border-[#188ace]" /></label>)}<button type="submit" disabled={changingPassword} className="w-full rounded-md bg-black px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{changingPassword ? 'Updating…' : 'Update Password'}</button></form></div></div>}
    </main>
  )
}

function ProfileField({ label, value, editing = false, onChange }: { label: string; value: string; editing?: boolean; onChange?: (value: string) => void }) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-[9px] font-bold uppercase tracking-wider text-slate-500">{label}</span>{editing && onChange ? <input value={value} onChange={(event) => onChange(event.target.value)} className="w-full border-0 border-b border-slate-200 bg-transparent px-0 py-1 text-sm font-medium outline-none focus:border-[#188ace]" /> : <span className="block truncate text-sm font-medium text-slate-800">{value}</span>}</label>
}

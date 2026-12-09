import { useState, useEffect, type ReactNode } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Mail, Key, AlertCircle, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { contactService, type CreateContactRequest } from '@/services/contactService'
import { groupService, type GroupTreeNode } from '@/services/groupService'
import { toast } from '@/components/ui/use-toast'

interface GroupOption {
  id: string
  name: string
  depth: number
}

function flattenGroups(nodes: GroupTreeNode[], depth = 0): GroupOption[] {
  const result: GroupOption[] = []
  for (const node of nodes) {
    result.push({ id: node.id, name: node.name, depth })
    if (node.children?.length) {
      result.push(...flattenGroups(node.children, depth + 1))
    }
  }
  return result
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <div className="relative inline-flex items-center cursor-pointer mt-0.5">
        <input
          type="checkbox"
          className="sr-only peer"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div className="w-11 h-6 bg-[#e0e3e5] peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#006398]/20 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#006398]"></div>
      </div>
      <span className="text-sm text-[#191c1e]">{label}</span>
    </label>
  )
}

export function AddNewContactPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const groupParam = searchParams.get('group') || ''
  const [loading, setLoading] = useState(false)
  const [groupOptions, setGroupOptions] = useState<GroupOption[]>([])
  const [selectedGroupId, setSelectedGroupId] = useState<string>(groupParam)
  const [formData, setFormData] = useState<CreateContactRequest>({
    first_name: '',
    middle_name: '',
    last_name: '',
    email: '',
    phone: '',
    gender: '',
    student_id: '',
    guardian_name: '',
    guardian_email: '',
    guardian_phone: '',
    require_login: true,
  })

  useEffect(() => {
    let active = true
    groupService.getGroupTree()
      .then(tree => {
        if (!active) return
        const options = flattenGroups(tree)
        setGroupOptions(options)
        if (groupParam && !options.some(group => group.id === groupParam)) {
          setSelectedGroupId('')
        }
      })
      .catch(err => console.error('Failed to load groups:', err))
    return () => { active = false }
  }, [groupParam])

  const handleChange = (field: keyof CreateContactRequest, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.email || !formData.first_name || !formData.last_name) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      })
      return
    }

    setLoading(true)
    try {
      const result = await contactService.createContact({
        ...formData,
        group_ids: selectedGroupId ? [selectedGroupId] : undefined,
      })
      const invites = result.invite_emails
      if (invites && invites.failed > 0) {
        toast({
          title: 'Contact created — invite email failed',
          description: `The password setup email could not be sent (${invites.failed} failed). Check your email provider settings, then resend the invite from the contact page.`,
          variant: 'destructive',
        })
      } else {
        toast({
          title: 'Success',
          description: formData.require_login
            ? 'Contact created successfully. They will receive a password setup email shortly.'
            : 'Contact created successfully',
        })
      }
      navigate('/contacts')
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to create contact. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen py-4 lg:py-8">
      <div className="max-w-5xl mx-auto">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#45464d] font-medium mb-4">
          <Link to="/contacts" className="hover:text-[#006398] flex items-center gap-1">
            <ArrowLeft className="h-4 w-4" />
            Back to Contacts
          </Link>
        </nav>

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl lg:text-4xl font-extrabold text-[#191c1e] tracking-tight mb-2">
            Add New Contact
          </h1>
          <p className="text-[#45464d] max-w-2xl">
            Create a permanent ledger entry for a new student and their corresponding guardian information.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Student Information */}
          <div className="bg-white rounded-xl p-6 lg:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-[#001d31] flex items-center justify-center text-[#93ccff]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#006398] uppercase tracking-wide">Student Information</h3>
                <p className="text-xs text-[#45464d]">Primary identification and personal details</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-4 lg:gap-6">
              {/* Student ID */}
              <div className="md:col-span-6">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Student Identification Number or USER ID
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4 text-[#191c1e]"
                  placeholder="e.g. STU-2024-001"
                  value={formData.student_id || ''}
                  onChange={(e) => handleChange('student_id', e.target.value)}
                />
              </div>

              {/* Names */}
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  First Name <span className="text-[#ba1a1a]">*</span>
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="First name"
                  value={formData.first_name || ''}
                  onChange={(e) => handleChange('first_name', e.target.value)}
                  required
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Middle Name
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="Middle name"
                  value={formData.middle_name || ''}
                  onChange={(e) => handleChange('middle_name', e.target.value)}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Last Name <span className="text-[#ba1a1a]">*</span>
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="Last name"
                  value={formData.last_name || ''}
                  onChange={(e) => handleChange('last_name', e.target.value)}
                  required
                />
              </div>

              {/* Contact Details */}
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Email Address <span className="text-[#ba1a1a]">*</span>
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="student@institution.edu"
                  type="email"
                  value={formData.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  required
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Phone Number
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="+1 (555) 000-0000"
                  type="tel"
                  value={formData.phone || ''}
                  onChange={(e) => handleChange('phone', e.target.value)}
                />
              </div>

              {/* Gender */}
              <div className="md:col-span-3">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Gender
                </label>
                <select
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4 text-sm"
                  value={formData.gender || ''}
                  onChange={(e) => handleChange('gender', e.target.value)}
                >
                  <option value="">Select option</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
          </div>

          {/* Guardian Information */}
          <div className="bg-white rounded-xl p-6 lg:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-[#e6e8ea] flex items-center justify-center text-[#191c1e]">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M16.5 12c1.38 0 2.49-1.12 2.49-2.5S17.88 7 16.5 7C15.12 7 14 8.12 14 9.5s1.12 2.5 2.5 2.5zM9 11c1.66 0 2.99-1.34 2.99-3S10.66 5 9 5C7.34 5 6 6.34 6 8s1.34 3 3 3zm7.5 3c-1.83 0-5.5.92-5.5 2.75V19h11v-2.25c0-1.83-3.67-2.75-5.5-2.75zM9 13c-2.33 0-7 1.17-7 3.5V19h7v-2.25c0-.85.33-2.34 2.37-3.47C10.5 13.1 9.66 13 9 13z"/>
                </svg>
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#191c1e] uppercase tracking-wide">Guardian Information</h3>
                <p className="text-xs text-[#45464d]">Secondary contact details for emergency or billing use</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Guardian Full Name
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="Guardian's full name"
                  value={formData.guardian_name || ''}
                  onChange={(e) => handleChange('guardian_name', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Guardian Email
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="guardian@email.com"
                  type="email"
                  value={formData.guardian_email || ''}
                  onChange={(e) => handleChange('guardian_email', e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Guardian Phone
                </label>
                <Input
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4"
                  placeholder="+1 (555) 000-0000"
                  type="tel"
                  value={formData.guardian_phone || ''}
                  onChange={(e) => handleChange('guardian_phone', e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Group Assignment */}
          <div className="bg-white rounded-xl p-6 lg:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-[#e6e8ea] flex items-center justify-center text-[#191c1e]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#191c1e] uppercase tracking-wide">Group Assignment</h3>
                <p className="text-xs text-[#45464d]">Optionally assign the contact to a group</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6">
              <div className="md:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-[#45464d] mb-2">
                  Group
                </label>
                <select
                  className="w-full bg-[#f2f4f6] border-none rounded-lg p-3 lg:p-4 text-sm"
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                >
                  <option value="">No group</option>
                  {groupOptions.map(group => (
                    <option key={group.id} value={group.id}>
                      {'\u00A0'.repeat(group.depth * 2)}
                      {group.depth > 0 ? '— ' : ''}
                      {group.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-[#45464d] mt-2">
                  {selectedGroupId
                    ? 'The new contact will be added to this group.'
                    : 'You can assign the contact to a group later from the contacts list.'}
                </p>
              </div>
            </div>
          </div>

          {/* Login Settings */}
          <div className="bg-white rounded-xl p-6 lg:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-[#002113] flex items-center justify-center text-[#009668]">
                <Key className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#009668] uppercase tracking-wide">Login Settings</h3>
                <p className="text-xs text-[#45464d]">Configure portal access and authentication</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="flex items-start gap-3 p-4 bg-[#f2f4f6] rounded-xl">
                <div className="w-8 h-8 rounded-full bg-[#006398]/10 flex items-center justify-center flex-shrink-0">
                  <Mail className="h-4 w-4 text-[#006398]" />
                </div>
                <div className="flex-1">
                  <Toggle
                    checked={formData.require_login ?? true}
                    onChange={(v) => setFormData(prev => ({ ...prev, require_login: v }))}
                    label={
                      <div>
                        <span className="font-semibold">Require portal login</span>
                        <p className="text-xs text-[#45464d] mt-1">
                          Contact will receive a password setup email and can log in to the student portal
                        </p>
                      </div>
                    }
                  />
                </div>
              </div>

              {formData.require_login && (
                <div className="flex items-start gap-3 p-4 bg-[#f2f4f6] rounded-xl">
                  <div className="w-8 h-8 rounded-full bg-[#006398]/10 flex items-center justify-center flex-shrink-0">
                    <Mail className="h-4 w-4 text-[#006398]" />
                  </div>
                  <div className="flex-1">
                    <Toggle
                      checked={formData.require_login ?? true}
                      onChange={(v) => setFormData(prev => ({ ...prev, require_login: v }))}
                      label={
                        <div>
                          <span className="font-semibold">Require portal login</span>
                          <p className="text-xs text-[#45464d] mt-1">
                            Contact will receive a password setup email and can log in to the student portal
                          </p>
                        </div>
                      }
                    />
                  </div>
                </div>
              )}

              {formData.require_login && (
                <div className="flex items-start gap-3 p-4 bg-[#002113]/5 rounded-xl border border-[#009668]/20">
                  <div className="w-8 h-8 rounded-full bg-[#009668]/10 flex items-center justify-center flex-shrink-0">
                    <AlertCircle className="h-4 w-4 text-[#009668]" />
                  </div>
                  <div>
                    <p className="text-sm text-[#009668] font-medium">Automatic email notification</p>
                    <p className="text-xs text-[#45464d] mt-1">
                      Contact will receive a password setup email immediately after creation.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Sticky Action Bar */}
          <div className="flex items-center justify-between pt-6 border-t border-[#e0e3e5]">
            <div className="flex items-center gap-2 text-[#45464d]">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z"/>
              </svg>
              <span className="text-xs font-medium">Secure Entry Protocol Active</span>
            </div>
            <div className="flex items-center gap-4">
              <Button
                type="button"
                variant="secondary"
                onClick={() => navigate('/contacts')}
                className="px-6 lg:px-8 py-3 rounded-md font-bold text-xs uppercase tracking-widest border border-[#c6c6cd]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="px-6 lg:px-8 py-3 rounded-md font-bold text-xs uppercase tracking-widest bg-black text-white hover:bg-slate-800"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : (
                  'Save Contact'
                )}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

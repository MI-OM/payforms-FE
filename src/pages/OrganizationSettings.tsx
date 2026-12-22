import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building, Users, Shield, Bell, Palette, CreditCard, Key, Upload, Eye, EyeOff, Check, AlertCircle, Image, Loader2, Copy, CheckCheck, X, Wallet, UserPlus, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { organizationService, type OrganizationEntitlements, type PlanUsage } from '@/services/organizationService'
import { authService } from '@/services/authService'
import { toast } from '@/components/ui/use-toast'

const tabs = [
  { id: 'general', label: 'General', icon: Building },
  { id: 'integrations', label: 'Integrations', icon: Key },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'team', label: 'Team', icon: Users },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'payments', label: 'Payments', icon: Wallet },
  { id: 'billing', label: 'Billing', icon: CreditCard },
]

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
        checked ? 'bg-blue-600' : 'bg-gray-200'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

function GeneralSettings() {
  const [loading, setLoading] = useState(true)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subdomain: '',
    custom_domain: '',
  })
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)

  const getFrontendDomain = () => {
    return window.location.host
  }
  const frontendDomain = getFrontendDomain()
  const portalUrl = formData.subdomain ? `${formData.subdomain}.${frontendDomain}` : ''

  const handleCopyPortalUrl = async () => {
    if (!portalUrl) return
    try {
      await navigator.clipboard.writeText(portalUrl)
      setCopied(true)
      toast({ description: 'Copied to clipboard!' })
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const fetchOrg = useCallback(async () => {
    setLoading(true)
    try {
      const org = await organizationService.getOrganization()
      setFormData({
        name: org.name,
        email: org.email || '',
        subdomain: org.subdomain || '',
        custom_domain: org.custom_domain || '',
      })
    } catch (err) {
      console.error('Failed to load organization', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrg()
  }, [fetchOrg])

  const handleSave = async () => {
    setIsSaving(true)
    setSaved(false)
    try {
      await organizationService.updateOrganization({
        name: formData.name,
        email: formData.email,
        subdomain: formData.subdomain,
        custom_domain: formData.custom_domain,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err: any) {
      console.error('Failed to save settings:', err)
      let errorMessage = 'Failed to save settings'
      
      if (err?.message) {
        if (err.message.includes('enabled_payment_methods')) {
          errorMessage = 'Payment methods feature is not yet available. Please contact support.'
        } else if (err.message.includes('partial_payment_limit')) {
          errorMessage = 'Partial payment feature is not yet available. Please contact support.'
        } else {
          errorMessage = err.message
        }
      }
      
      toast({ 
        title: 'Error', 
        description: errorMessage, 
        variant: 'destructive' 
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Organization Information</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-gray-700">Organization Name</Label>
            <Input 
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              placeholder="Enter organization name"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-gray-700">Contact Email</Label>
            <Input 
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({...formData, email: e.target.value})}
              placeholder="admin@example.com"
            />
          </div>
            <div className="space-y-2">
            <Label className="text-gray-700">Subdomain</Label>
            <Input 
              value={formData.subdomain}
              onChange={(e) => setFormData({...formData, subdomain: e.target.value})}
              placeholder="school"
            />
            <div className="flex items-center gap-2">
              <p className="text-xs text-gray-500">Your portal will be at: {formData.subdomain || 'subdomain'}.{frontendDomain}</p>
              {formData.subdomain && (
                <button
                  onClick={handleCopyPortalUrl}
                  className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 transition-colors"
                >
                  {copied ? <CheckCheck className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <Label className="text-gray-700">Custom Domain</Label>
            <Input 
              value={formData.custom_domain}
              onChange={(e) => setFormData({...formData, custom_domain: e.target.value})}
              placeholder="pay.myuni.com"
            />
            <p className="text-xs text-gray-500">Point your domain CNAME to payforms.com.ng</p>
          </div>
        </div>
      </div>

      <div className="flex justify-end items-center gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-green-600 text-sm">
            <Check className="h-4 w-4" />
            Changes saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  )
}

function IntegrationsSettings() {
  const [loading, setLoading] = useState(true)
  const [keys, setKeys] = useState({
    paystack_public_key: '',
    paystack_secret_key: '',
    paystack_webhook_url: '',
  })
  const [secretConfigured, setSecretConfigured] = useState(false)
  const [keyMode, setKeyMode] = useState<'test' | 'live' | null>(null)
  const [showSecret, setShowSecret] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle')
  const [testMessage, setTestMessage] = useState('')

  const fetchOrg = useCallback(async () => {
    setLoading(true)
    try {
      const status = await organizationService.getIntegrations()
      setKeys({
        paystack_public_key: status.paystack.public_key ?? '',
        paystack_secret_key: '',
        paystack_webhook_url: status.paystack.webhook_url ?? '',
      })
      setSecretConfigured(status.paystack.configured)
      setKeyMode(status.paystack.mode)
    } catch (err) {
      console.error('Failed to load integration status', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrg()
  }, [fetchOrg])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await organizationService.updateKeys({
        paystack_public_key: keys.paystack_public_key,
        // Only send the secret when the admin typed a new one — blank means
        // "keep the stored key".
        paystack_secret_key: keys.paystack_secret_key || undefined,
        paystack_webhook_url: keys.paystack_webhook_url,
      })
      setSecretConfigured(prev => prev || Boolean(keys.paystack_secret_key))
      setKeys(prev => ({ ...prev, paystack_secret_key: '' }))
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      toast({ title: 'Success', description: 'Keys saved successfully' })
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save keys', variant: 'destructive' })
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  const handleTestConnection = async () => {
    setTestStatus('testing')
    setTestMessage('')
    try {
      const result = await organizationService.testPaystackConnection()
      setTestStatus(result.success ? 'success' : 'error')
      setTestMessage(result.message)
    } catch (err: any) {
      setTestStatus('error')
      setTestMessage(err?.message || 'Connection test failed')
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex items-start gap-3">
        <Key className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-blue-900">Paystack Integration</p>
          <p className="text-sm text-blue-700 mt-1">
            Connect your Paystack account to accept payments. Get your API keys from your Paystack dashboard.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-gray-900">API Keys</h3>
          {secretConfigured ? (
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
              keyMode === 'test'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-green-100 text-green-800'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${keyMode === 'test' ? 'bg-amber-500' : 'bg-green-500'}`} />
              {keyMode === 'test' ? 'Test mode' : 'Live mode'} · Secret key saved
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
              <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
              Not configured
            </span>
          )}
        </div>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label className="text-gray-700">Public Key</Label>
            <Input 
              value={keys.paystack_public_key}
              onChange={(e) => setKeys({...keys, paystack_public_key: e.target.value})}
              placeholder="pk_live_xxxxxxxxxxxxxx"
            />
            <p className="text-xs text-gray-500">Found in your Paystack Dashboard → Settings → API Keys</p>
          </div>
          <div className="space-y-2">
            <Label className="text-gray-700">Secret Key</Label>
            <div className="relative">
              <Input 
                type={showSecret ? 'text' : 'password'}
                value={keys.paystack_secret_key}
                onChange={(e) => setKeys({...keys, paystack_secret_key: e.target.value})}
                placeholder={secretConfigured ? '••••••••••••  (saved — enter a new key to replace)' : 'sk_live_xxxxxxxxxxxxxx'}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShowSecret(!showSecret)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <p className="text-xs text-gray-500">Keep your secret key secure. Never expose it in client-side code.</p>
            {secretConfigured && (
              <p className="text-xs text-green-600">A secret key is already saved. Leave this field blank to keep it.</p>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Webhook URL</h3>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label className="text-gray-700">Paystack Webhook URL</Label>
            <Input 
              type="url"
              value={keys.paystack_webhook_url}
              onChange={(e) => setKeys({...keys, paystack_webhook_url: e.target.value})}
              placeholder="https://yourdomain.com/webhooks/paystack"
            />
            <p className="text-xs text-gray-500">Optional: Custom webhook URL for Paystack events</p>
          </div>
          <div className="flex items-center gap-2 break-all p-3 bg-gray-50 rounded-lg font-mono text-xs text-gray-600 sm:text-sm">
            {import.meta.env.VITE_API_URL}/webhooks/paystack
          </div>
          <p className="text-xs text-gray-500">
            Add this URL to your Paystack dashboard under Settings → Webhooks to receive payment notifications.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-gray-900">Test Connection</h3>
            <p className="text-sm text-gray-500">Verify your API keys are working correctly</p>
          </div>
          <Button
            variant="secondary"
            onClick={handleTestConnection}
            disabled={testStatus === 'testing' || (!keys.paystack_public_key && !secretConfigured)}
          >
            {testStatus === 'testing' ? (
              <span className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-gray-500 border-t-transparent rounded-full animate-spin" />
                Testing...
              </span>
            ) : testStatus === 'success' ? (
              <span className="flex items-center gap-2 text-green-600">
                <Check className="h-4 w-4" />
                Connected
              </span>
            ) : testStatus === 'error' ? (
              <span className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-4 w-4" />
                Failed
              </span>
            ) : (
              'Test Connection'
            )}
          </Button>
        </div>
        {testMessage && (
          <p className={`mt-3 text-sm ${testStatus === 'success' ? 'text-green-600' : 'text-red-600'}`}>
            {testMessage}
          </p>
        )}
      </div>

      <div className="flex justify-end items-center gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-green-600 text-sm">
            <Check className="h-4 w-4" />
            Keys saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Keys'}
        </Button>
      </div>
    </div>
  )
}

function AppearanceSettings() {
  const [loading, setLoading] = useState(true)
  const [logoUrl, setLogoUrl] = useState<string>('')
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const fetchOrg = useCallback(async () => {
    setLoading(true)
    try {
      const org = await organizationService.getOrganization()
      if (org.logo_url) {
        setLogoUrl(org.logo_url)
        setLogoPreview(org.logo_url)
      }
    } catch (err) {
      console.error('Failed to load organization', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOrg()
  }, [fetchOrg])

  const handleUrlChange = (url: string) => {
    setLogoUrl(url)
    if (url) {
      setLogoPreview(url)
    } else {
      setLogoPreview(null)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result as string
        setLogoPreview(result)
        setLogoUrl(result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader()
      reader.onloadend = () => {
        const result = reader.result as string
        setLogoPreview(result)
        setLogoUrl(result)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSave = async () => {
    if (!logoUrl) return
    setIsSaving(true)
    try {
      await organizationService.uploadLogo(logoUrl)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      toast({ title: 'Success', description: 'Logo saved successfully' })
    } catch (err: any) {
      let description = 'Failed to save logo'
      if (err?.status === 0) {
        description = 'Cannot connect to server. Please check your internet connection or try again.'
      } else if (err?.status === 413) {
        description = 'File too large. Please use a smaller image (max 2MB).'
      } else if (err?.status === 500) {
        description = 'Server error. Please try again later.'
      } else if (err?.message?.includes('CORS')) {
        description = 'Network error. Please try again or contact support.'
      } else if (err?.message) {
        description = err.message
      }
      toast({ title: 'Error', description, variant: 'destructive' })
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Organization Logo</h3>
        <p className="text-sm text-gray-500 mb-4">
          Upload your organization's logo. This will appear on payment receipts and email notifications.
        </p>
        
        <div 
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            isDragging ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-gray-300'
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          {logoPreview ? (
            <div className="flex flex-col items-center">
              <div className="w-32 h-32 rounded-xl overflow-hidden bg-gray-50 flex items-center justify-center mb-4">
                <img src={logoPreview} alt="Logo preview" className="max-w-full max-h-full object-contain" />
              </div>
              <div className="flex gap-2">
                <label className="inline-flex items-center px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium cursor-pointer transition-colors">
                  Change Logo
                  <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
                </label>
                <Button variant="ghost" onClick={() => { setLogoPreview(null); setLogoUrl('') }}>Remove</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Image className="h-8 w-8 text-gray-400" />
              </div>
              <p className="text-sm text-gray-600 mb-2">
                Drag and drop your logo here, or
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-sm font-medium cursor-pointer transition-colors">
                <Upload className="h-4 w-4" />
                Browse Files
                <input type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
              </label>
              <p className="text-xs text-gray-400 mt-3">
                PNG, JPG, or SVG. Max 2MB. Recommended: 200x200px
              </p>
            </>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Logo Preview</h3>
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="w-16 h-16 bg-blue-600 rounded-lg flex items-center justify-center">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="max-w-full max-h-full object-contain" />
              ) : (
                <span className="text-white font-bold text-xl">AL</span>
              )}
            </div>
            <p className="text-xs text-gray-500 text-center mt-2">Receipt</p>
          </div>
          <div className="p-4 bg-gray-50 rounded-xl">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                {logoPreview ? (
                  <img src={logoPreview} alt="Logo" className="max-w-full max-h-full object-contain" />
                ) : (
                  <span className="text-white font-bold text-sm">AL</span>
                )}
              </div>
              <span className="font-bold text-gray-900">Payforms</span>
            </div>
            <p className="text-xs text-gray-500 text-center mt-2">Email Header</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Logo URL</h3>
        <p className="text-sm text-gray-500 mb-4">
          Alternatively, enter a URL to your logo image.
        </p>
        <div className="flex gap-2">
          <Input 
            type="url"
            placeholder="https://example.com/logo.png"
            value={logoUrl}
            onChange={(e) => handleUrlChange(e.target.value)}
            className="flex-1"
          />
          <Button onClick={handleSave} disabled={isSaving || !logoUrl}>
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save'}
          </Button>
        </div>
        {saved && <p className="text-green-600 text-sm mt-2">Logo saved!</p>}
      </div>

      <div className="flex justify-end items-center gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-green-600 text-sm">
            <Check className="h-4 w-4" />
            Logo saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving || !logoUrl}>
          {isSaving ? 'Saving...' : 'Save Logo'}
        </Button>
      </div>
    </div>
  )
}

function NotificationsSettings() {
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState({
    require_contact_login: false,
    notify_submission_confirmation: true,
    notify_payment_confirmation: true,
    notify_payment_failure: true,
  })
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const fetchSettings = useCallback(async () => {
    setLoading(true)
    try {
      const org = await organizationService.getSettings()
      setSettings({
        require_contact_login: org.require_contact_login || false,
        notify_submission_confirmation: org.notify_submission_confirmation ?? true,
        notify_payment_confirmation: org.notify_payment_confirmation ?? true,
        notify_payment_failure: org.notify_payment_failure ?? true,
      })
    } catch (err) {
      console.error('Failed to load settings', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      await organizationService.updateSettings(settings)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      toast({ title: 'Error', description: 'Failed to save settings', variant: 'destructive' })
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Payment Notifications</h3>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-900">Submission Confirmations</p>
              <p className="text-sm text-gray-500">Get notified when a form is submitted</p>
            </div>
            <Toggle 
              checked={settings.notify_submission_confirmation}
              onChange={(checked) => setSettings({...settings, notify_submission_confirmation: checked})}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-900">Payment Confirmations</p>
              <p className="text-sm text-gray-500">Get notified when a payment is successful</p>
            </div>
            <Toggle 
              checked={settings.notify_payment_confirmation}
              onChange={(checked) => setSettings({...settings, notify_payment_confirmation: checked})}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-900">Payment Failures</p>
              <p className="text-sm text-gray-500">Get notified when a payment fails</p>
            </div>
            <Toggle 
              checked={settings.notify_payment_failure}
              onChange={(checked) => setSettings({...settings, notify_payment_failure: checked})}
            />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Contact Login</h3>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-900">Require Contact Login</p>
              <p className="text-sm text-gray-500">Contacts must log in to access payment forms</p>
            </div>
            <Toggle 
              checked={settings.require_contact_login}
              onChange={(checked) => setSettings({...settings, require_contact_login: checked})}
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end items-center gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-green-600 text-sm">
            <Check className="h-4 w-4" />
            Preferences saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Preferences'}
        </Button>
      </div>
    </div>
  )
}

function TeamSettings() {
  const [form, setForm] = useState({ name: '', email: '' })
  const [inviting, setInviting] = useState(false)
  const [pendingInvites, setPendingInvites] = useState<Awaited<ReturnType<typeof authService.getPendingInvitations>>['data']>([])

  const loadPendingInvitations = async () => {
    try {
      const result = await authService.getPendingInvitations()
      setPendingInvites(result.data || [])
    } catch (error) {
      toast({ title: 'Could not load pending invites', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' })
    }
  }

  useEffect(() => { void loadPendingInvitations() }, [])

  const sendInvitation = async (event: React.FormEvent) => {
    event.preventDefault()
    const parts = form.name.trim().split(/\s+/)
    if (!parts[0] || !form.email.trim()) return
    setInviting(true)
    try {
      await authService.invite({ first_name: parts[0], last_name: parts.slice(1).join(' ') || parts[0], email: form.email.trim() })
      await loadPendingInvitations()
      setForm({ name: '', email: '' })
      toast({ title: 'Invitation sent', description: `An invitation was sent to ${form.email.trim()}.` })
    } catch (error) {
      toast({ title: 'Invitation failed', description: error instanceof Error ? error.message : 'Please try again.', variant: 'destructive' })
    } finally {
      setInviting(false)
    }
  }

  return (
    <div className="space-y-7 text-[#17212b]">
      <header>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#2585d4]">Organization access</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight">Invite Team Member</h2>
        <p className="text-sm text-slate-500">Grant a teammate access to your organization’s administrative workspace.</p>
      </header>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(230px,1fr)]">
        <form onSubmit={sendInvitation} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Full name
              <Input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Julian Sterling" className="mt-2 h-10 bg-slate-50 text-sm normal-case tracking-normal" />
            </label>
            <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Email address
              <Input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="julianne@company.com" className="mt-2 h-10 bg-slate-50 text-sm normal-case tracking-normal" />
            </label>
          </div>
          <div className="mt-6">
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">Assign role</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex min-h-[76px] items-start gap-3 rounded-lg border-2 border-slate-900 bg-slate-950 p-4 text-white">
                <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <div><p className="text-sm font-semibold">Staff</p><p className="mt-1 text-[11px] leading-4 text-slate-300">Create forms, manage contacts, and view analytics.</p></div>
              </div>
              <div className="flex min-h-[76px] items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-slate-500" title="The current invitation service provisions Staff access.">
                <Shield className="mt-0.5 h-4 w-4 shrink-0" />
                <div><p className="text-sm font-semibold">Admin</p><p className="mt-1 text-[11px] leading-4">Admin role invitations are not available here yet.</p></div>
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end"><Button type="submit" disabled={inviting} className="min-w-40 bg-black hover:bg-slate-800"><UserPlus className="mr-2 h-4 w-4" />{inviting ? 'Sending…' : 'Send Invitation'}</Button></div>
        </form>

        <aside className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <div className="rounded-xl bg-[#061a2b] p-5 text-white shadow-sm"><ShieldCheck className="mb-4 h-5 w-5 text-sky-400" /><h3 className="font-semibold text-sky-400">Security Standards</h3><p className="mt-2 text-xs leading-5 text-slate-300">Invited members receive a unique link in encrypted transport. Their access follows your organization’s security policies.</p></div>
          <div className="rounded-xl bg-slate-100 p-5"><div className="flex items-center gap-2 text-emerald-700"><ShieldCheck className="h-4 w-4" /><span className="text-[10px] font-bold uppercase tracking-wider">Trust badge</span></div><p className="mt-3 text-xs leading-5 text-slate-600">All administrative actions are logged in the immutable system ledger.</p></div>
        </aside>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Pending Invites</h3><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">{pendingInvites.length} outstanding</span></div>
        {pendingInvites.length ? <ul className="space-y-2">{pendingInvites.map((invite) => { const sentDaysAgo = Math.floor((Date.now() - new Date(invite.created_at).getTime()) / 86400000); return <li key={invite.id} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 sm:px-4"><div className="flex min-w-0 items-center gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-indigo-700"><Users className="h-4 w-4" /></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{[invite.first_name, invite.last_name].filter(Boolean).join(' ') || invite.email}</p><p className="truncate text-xs text-slate-500">{invite.email} · {invite.role}</p></div></div><div className="flex shrink-0 items-center gap-3 text-right"><span className="text-[9px] font-bold uppercase tracking-wide text-slate-500">Sent<br />{sentDaysAgo < 1 ? 'Today' : `${sentDaysAgo} days ago`}</span><span title={invite.expires_at ? `Expires ${new Date(invite.expires_at).toLocaleDateString()}` : 'Invitation pending'} className="h-2 w-2 rounded-full bg-rose-500" /></div></li> })}</ul> : <div className="rounded-lg border border-dashed border-slate-200 bg-white px-4 py-7 text-center text-sm text-slate-500">No pending invitations.</div>}
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[10px] text-slate-500"><span className="inline-flex items-center gap-2"><i className="h-2 w-2 rounded-full bg-emerald-500" />Ledger status: syncing</span><span>Invitations are recorded in the organization audit log</span></footer>
    </div>
  )
}

function SecuritySettings() {
  const navigate = useNavigate()
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false)
  const [loading, setLoading] = useState(true)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  useEffect(() => {
    load2FAStatus()
  }, [])

  const load2FAStatus = async () => {
    try {
      const { authService } = await import('@/services/authService')
      const status = await authService.get2FAStatus()
      setTwoFactorEnabled(status.enabled)
    } catch (err) {
      console.error('Failed to load 2FA status:', err)
    } finally {
      setLoading(false)
    }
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
      await authService.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      })
      toast({ title: 'Success', description: 'Password changed successfully' })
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

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Two-Factor Authentication</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-gray-900">Enable 2FA</p>
            <p className="text-sm text-gray-500">Add an extra layer of security to your account</p>
          </div>
          {loading ? (
            <Loader2 className="h-5 w-5 animate-spin text-gray-400" />
          ) : (
            <Toggle 
              checked={twoFactorEnabled}
              onChange={() => navigate('/settings/2fa')}
            />
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Password</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium text-gray-900">Change Password</p>
            <p className="text-sm text-gray-500">Update your account password</p>
          </div>
          <Button variant="secondary" onClick={() => setShowPasswordModal(true)}>Change</Button>
        </div>
      </div>

      {/* Password Change Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4">
          <div className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl bg-white p-4 sm:p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">Change Password</h3>
              <button onClick={() => setShowPasswordModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-600 text-sm rounded-lg">
                  {passwordError}
                </div>
              )}
              <div>
                <Label htmlFor="currentPassword">Current Password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="newPassword">New Password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="confirmPassword">Confirm New Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="mt-1"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <Button type="button" variant="secondary" className="flex-1" onClick={() => setShowPasswordModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="flex-1" disabled={changingPassword}>
                  {changingPassword ? 'Changing...' : 'Change Password'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Sessions</h3>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-gray-900">Current Session</p>
              <p className="text-sm text-gray-500">Chrome on macOS • 192.168.1.1</p>
            </div>
            <span className="px-2 py-1 bg-green-100 text-green-700 text-xs font-medium rounded">
              Active
            </span>
          </div>
        </div>
        <Button variant="ghost" className="mt-4 text-red-600 hover:text-red-700 hover:bg-red-50">
          Sign out all other sessions
        </Button>
      </div>
    </div>
  )
}

function PaymentsSettings() {
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState({
    partial_payment_limit: null as number | null,
    enabled_payment_methods: ['ONLINE'] as ('ONLINE' | 'CASH' | 'BANK_TRANSFER' | 'POS' | 'CHEQUE')[],
  })
  const [isSaving, setIsSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const fetchSettings = useCallback(async () => {
    setLoading(true)
    try {
      const org = await organizationService.getSettings()
      setSettings({
        partial_payment_limit: org.partial_payment_limit ?? null,
        enabled_payment_methods: org.enabled_payment_methods && org.enabled_payment_methods.length > 0 
          ? org.enabled_payment_methods 
          : ['ONLINE'],
      })
    } catch (err) {
      console.error('Failed to load settings', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSettings()
  }, [fetchSettings])

  const handleSave = async () => {
    if (settings.enabled_payment_methods.length === 0) {
      toast({ 
        title: 'Error', 
        description: 'At least one payment method must be enabled', 
        variant: 'destructive' 
      })
      return
    }

    setIsSaving(true)
    try {
      // Convert null to undefined for API compatibility
      const settingsPayload = {
        ...settings,
        partial_payment_limit: settings.partial_payment_limit ?? undefined
      }
      await organizationService.updateSettings(settingsPayload)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      toast({ title: 'Success', description: 'Payment settings saved successfully' })
    } catch (err: any) {
      const description = err?.message || 'Failed to save payment settings'
      toast({ title: 'Error', description, variant: 'destructive' })
      console.error(err)
    } finally {
      setIsSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
        <AlertCircle className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-blue-900">Payment Methods Configuration</p>
          <p className="text-sm text-blue-700 mt-1">
            Configure which payment methods your contacts can use during checkout. Offline methods create pending 
            payments that require manual confirmation by your staff.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Partial Payments</h3>
        <p className="text-sm text-gray-500 mb-4">
          Set a minimum amount required for partial payments. Leave empty to require full payment only.
        </p>
        <div className="space-y-2">
          <Label className="text-gray-700">Minimum Partial Payment Amount (₦)</Label>
          <Input 
            type="number"
            min="0"
            step="0.01"
            value={settings.partial_payment_limit ?? ''}
            onChange={(e) => setSettings({
              ...settings, 
              partial_payment_limit: e.target.value ? parseFloat(e.target.value) : null
            })}
            placeholder="Leave empty to disable partial payments"
            className="w-full sm:max-w-xs"
          />
          <p className="text-xs text-gray-500">
            If set, contacts must pay at least this amount as their first payment. Leave empty to require full payment.
          </p>
        </div>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Enabled Payment Methods</h3>
        <p className="text-sm text-gray-500 mb-4">
          Select which payment methods your contacts can use during checkout.
        </p>
        <div className="space-y-3">
          {(['ONLINE', 'CASH', 'BANK_TRANSFER', 'POS', 'CHEQUE'] as const).map((method) => (
            <div key={method} className="flex items-center gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
              <input
                type="checkbox"
                id={`payment-method-${method}`}
                checked={settings.enabled_payment_methods?.includes(method) ?? false}
                onChange={(e) => {
                  const current = settings.enabled_payment_methods || ['ONLINE']
                  const updated = e.target.checked
                    ? [...current, method]
                    : current.filter(m => m !== method)
                  setSettings({
                    ...settings,
                    enabled_payment_methods: updated.length > 0 ? updated : ['ONLINE']
                  })
                }}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor={`payment-method-${method}`} className="flex-1 cursor-pointer">
                <p className="font-medium text-gray-900">
                  {method === 'ONLINE' ? '💳 Online Payment (Paystack)' : 
                   method === 'CASH' ? '💵 Cash Payment' :
                   method === 'BANK_TRANSFER' ? '🏦 Bank Transfer' : 
                   method === 'POS' ? '💳 POS Terminal' : 
                   '📝 Cheque'}
                </p>
                <p className="text-sm text-gray-500">
                  {method === 'ONLINE' ? 'Card payments and bank transfers processed through Paystack' :
                   method === 'CASH' ? 'Cash payments confirmed manually by staff' :
                   method === 'BANK_TRANSFER' ? 'Direct bank transfers confirmed manually by staff' :
                   method === 'POS' ? 'Point of sale terminal payments confirmed manually' :
                   'Cheque payments confirmed manually by staff'}
                </p>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end items-center gap-3">
        {saved && (
          <span className="flex items-center gap-1 text-green-600 text-sm">
            <Check className="h-4 w-4" />
            Settings saved
          </span>
        )}
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Payment Settings'}
        </Button>
      </div>
    </div>
  )
}

function BillingSettings() {
  const [entitlements, setEntitlements] = useState<OrganizationEntitlements | null>(null)
  const [usage, setUsage] = useState<PlanUsage | null>(null)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        // Same source of truth as the platform console's entitlements view —
        // plan defaults merged with any negotiated overrides.
        const [org, ents] = await Promise.all([
          organizationService.getOrganization(),
          organizationService.getEntitlements(),
        ])
        if (cancelled) return
        setEntitlements(ents)

        try {
          const { usage: orgUsage } = await organizationService.getUsage(org.id)
          if (!cancelled) setUsage(orgUsage)
        } catch (error) {
          console.error('Failed to load usage:', error)
        }
      } catch (error) {
        console.error('Failed to load billing settings:', error)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const hardLimits = entitlements?.effective?.hard_limits ?? {}

  const usageMetrics = [
    { label: 'Contacts', used: usage?.contacts_total ?? 0, limit: hardLimits.contacts },
    { label: 'Forms', used: usage?.forms_created ?? 0, limit: hardLimits.forms },
    { label: 'Staff Seats', used: usage?.staff_users_total ?? 0, limit: hardLimits.staff_users },
    { label: 'Submissions (this month)', used: usage?.submissions_this_month ?? 0, limit: hardLimits.monthly_submissions },
    { label: 'Emails (this month)', used: usage?.email_sends_this_month ?? 0, limit: hardLimits.monthly_email_sends },
    { label: 'Storage (GB)', used: usage?.storage_used_gb ?? 0, limit: hardLimits.storage_gb },
  ]

  const percentOf = (metric: { used: number; limit: number | undefined }) =>
    metric.limit && metric.limit > 0 ? (metric.used / metric.limit) * 100 : 0

  const atLimitMetrics = usageMetrics.filter((m) => percentOf(m) >= 100)
  const nearLimitMetrics = usageMetrics.filter((m) => {
    const p = percentOf(m)
    return p >= 80 && p < 100
  })

  const usageRow = (label: string, used: number, limit: number | undefined) => {
    const percent = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0
    const barColor = percent >= 100 ? 'bg-red-600' : percent >= 80 ? 'bg-amber-500' : 'bg-blue-600'
    return (
      <div>
        <div className="flex justify-between text-sm mb-1">
          <span className="text-gray-600">{label}</span>
          <span className="font-medium">
            {used.toLocaleString()} / {limit !== undefined ? limit.toLocaleString() : 'Unlimited'}
          </span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className={`h-full ${barColor} rounded-full transition-all`} style={{ width: `${percent}%` }} />
        </div>
      </div>
    )
  }

  if (!entitlements) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
          </div>
        </div>
        <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
          <h3 className="font-bold mb-4 text-gray-900">Usage</h3>
          <p className="text-gray-600">Loading usage data...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-gray-900">Current Plan</h3>
          <span className="px-3 py-1 bg-blue-100 text-blue-700 text-sm font-medium rounded-full">
            {entitlements?.plan_name ? `${entitlements.plan_name} Plan` : '...'}
          </span>
        </div>
        <p className="text-gray-600 mb-4">
          Plans are managed by Payforms. Contact support to upgrade or change your plan.
        </p>
        <Button
          variant="secondary"
          onClick={() => {
            window.location.href =
              'mailto:support@payforms.com.ng?subject=' +
              encodeURIComponent(`Plan change request — ${entitlements?.plan_name ?? 'current'} plan`)
          }}
        >
          Request Plan Change
        </Button>
      </div>

      <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm">
        <h3 className="font-bold mb-4 text-gray-900">Usage</h3>
        {(atLimitMetrics.length > 0 || nearLimitMetrics.length > 0) && (
          <div className="mb-4 space-y-2">
            {atLimitMetrics.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                <span className="font-semibold">Plan limit reached:</span>{' '}
                {atLimitMetrics.map((m) => m.label).join(', ')} — new usage will be blocked until you upgrade or the monthly counter resets.
              </div>
            )}
            {nearLimitMetrics.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                <span className="font-semibold">Approaching plan limit:</span>{' '}
                {nearLimitMetrics.map((m) => `${m.label} (${Math.round(percentOf(m))}%)`).join(', ')}. Consider upgrading before you hit the cap.
              </div>
            )}
          </div>
        )}
        <div className="space-y-4">
          {usageMetrics.map((m) => usageRow(m.label, m.used, m.limit))}
        </div>
      </div>
    </div>
  )
}
export function OrganizationSettings() {
  const [activeTab, setActiveTab] = useState('general')

  const renderTabContent = () => {
    switch (activeTab) {
      case 'general': return <GeneralSettings />
      case 'integrations': return <IntegrationsSettings />
      case 'appearance': return <AppearanceSettings />
      case 'team': return <TeamSettings />
      case 'security': return <SecuritySettings />
      case 'notifications': return <NotificationsSettings />
      case 'payments': return <PaymentsSettings />
      case 'billing': return <BillingSettings />
      default: return <GeneralSettings />
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-5 lg:flex-row lg:gap-8">
      <div className="min-w-0 lg:w-64 lg:shrink-0">
        <h2 className="mb-3 text-lg font-bold text-gray-900 lg:mb-6">Settings</h2>
        <nav aria-label="Settings sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:block lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors lg:w-full lg:gap-3 lg:text-base ${
                activeTab === tab.id
                  ? 'bg-blue-50 text-blue-600 font-bold'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <tab.icon className="h-4 w-4 shrink-0 lg:h-5 lg:w-5" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      <div className="min-w-0 flex-1">
        <div className="max-w-3xl">
          <h1 className="mb-4 text-xl font-extrabold tracking-tight text-gray-900 capitalize sm:mb-6 sm:text-2xl">
            {activeTab === 'integrations' ? 'Integrations & Keys' : activeTab} Settings
          </h1>
          {renderTabContent()}
        </div>
      </div>
    </div>
  )
}

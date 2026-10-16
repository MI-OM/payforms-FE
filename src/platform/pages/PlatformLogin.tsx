import { useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { LogoIcon } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { usePlatformAuth } from '../platformAuthContextBase'
import { PlatformApiError } from '../services/platformService'

/**
 * Platform admin sign-in (plan §9.2.2). Separate surface from the tenant
 * login: posts to `/platform/auth/login` with platform credentials only.
 */
export function PlatformLogin() {
  const { user, loading: authLoading, login } = usePlatformAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (!authLoading && user) {
    return <Navigate to="/platform" replace />
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    setSubmitting(true)
    try {
      await login(email.trim(), password)
      navigate('/platform', { replace: true })
    } catch (err) {
      if (err instanceof PlatformApiError) {
        setError(
          err.status === 401
            ? 'Invalid email or password.'
            : err.status === 429
              ? 'Too many attempts. Please wait a minute and try again.'
              : err.message
        )
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f9fb] flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="flex flex-col items-center mb-6">
          <LogoIcon size="lg" asLink={false} />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 font-headline">Platform Console</h1>
          <p className="mt-1 text-sm text-slate-500">Payforms operator access — internal use only</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-xl border border-slate-100 shadow-sm p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="platform-email" className="text-slate-700">
                Email
              </Label>
              <Input
                id="platform-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@payforms.com.ng"
                className="border-slate-200"
                disabled={submitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="platform-password" className="text-slate-700">
                Password
              </Label>
              <Input
                id="platform-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="border-slate-200"
                disabled={submitting}
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <Button
              type="submit"
              disabled={submitting || !email || !password}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white font-headline"
            >
              {submitting ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          Platform access is audited. Every action is recorded.
        </p>
      </div>
    </div>
  )
}

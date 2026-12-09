import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { CheckCircle2, AlertTriangle, Loader2, CreditCard } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

interface CheckoutResponse {
  reference: string
  status: string
  already_settled?: boolean
  authorization_url?: string | null
  access_code?: string | null
}

export function GroupPayCheckoutPage() {
  const { reference } = useParams<{ reference: string }>()
  const [state, setState] = useState<'loading' | 'redirecting' | 'settled' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (!reference) {
      setState('error')
      setMessage('No payment reference provided')
      return
    }

    let cancelled = false

    const checkout = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/public/payments/${encodeURIComponent(reference)}/checkout`,
        )
        const data: CheckoutResponse & { message?: string } = await response.json().catch(() => ({}))

        if (cancelled) return

        if (!response.ok) {
          setState('error')
          setMessage(data.message || 'This payment link is invalid or no longer payable')
          return
        }

        setStatus(data.status ?? '')

        if (data.already_settled) {
          setState('settled')
          return
        }

        if (data.authorization_url) {
          setState('redirecting')
          window.location.assign(data.authorization_url)
          return
        }

        setState('error')
        setMessage('Payment could not be initialized. Please try again later.')
      } catch {
        if (!cancelled) {
          setState('error')
          setMessage('Could not reach the payment server. Check your connection and try again.')
        }
      }
    }

    checkout()
    return () => {
      cancelled = true
    }
  }, [reference])

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md border-0 shadow-lg">
        <CardContent className="pt-8 pb-8 text-center space-y-4">
          {state === 'loading' && (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto" />
              <p className="text-gray-600">Loading your payment…</p>
            </>
          )}

          {state === 'redirecting' && (
            <>
              <CreditCard className="h-10 w-10 text-blue-600 mx-auto" />
              <p className="text-gray-600">Redirecting to secure checkout…</p>
              <p className="text-xs text-gray-400">
                If you are not redirected automatically,{' '}
                <button
                  className="text-blue-600 underline"
                  onClick={() => {
                    // Re-trigger by reloading — the checkout endpoint is idempotent
                    // for PENDING payments and returns a fresh authorization_url.
                    window.location.reload()
                  }}
                >
                  click here
                </button>
                .
              </p>
            </>
          )}

          {state === 'settled' && (
            <>
              <CheckCircle2 className="h-12 w-12 text-green-600 mx-auto" />
              <h1 className="text-xl font-bold text-gray-900">Payment already received</h1>
              <p className="text-sm text-gray-600">
                This payment{status ? ` (${status.toLowerCase()})` : ''} has already been settled.
                No further action is needed.
              </p>
              {reference && (
                <p className="text-xs font-mono text-gray-400">Ref: {reference}</p>
              )}
            </>
          )}

          {state === 'error' && (
            <>
              <AlertTriangle className="h-10 w-10 text-red-500 mx-auto" />
              <h1 className="text-xl font-bold text-gray-900">Payment unavailable</h1>
              <Alert variant="destructive">
                <AlertDescription>{message}</AlertDescription>
              </Alert>
              <p className="text-xs text-gray-400">
                If you believe this is a mistake, contact the organization that sent this link.
              </p>
            </>
          )}

          <div className="pt-2">
            <Link to="/">
              <Button variant="outline" size="sm">Back to Payforms</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default GroupPayCheckoutPage

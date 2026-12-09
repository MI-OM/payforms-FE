export function formatCurrency(amount: number | string | undefined | null): string {
  const value = typeof amount === 'string' ? parseFloat(amount) : amount
  if (value === undefined || value === null || Number.isNaN(value)) {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(0)
  }
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(value)
}

export function formatDate(value: Date | string | undefined | null): string {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function formatTime(value: Date | string | undefined | null): string {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

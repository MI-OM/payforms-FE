/** Pure helpers for the platform console — kept out of component files. */

const toneClasses: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  red: 'bg-red-50 text-red-700 border-red-100',
  slate: 'bg-slate-100 text-slate-600 border-slate-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-100',
  purple: 'bg-purple-50 text-purple-700 border-purple-100',
}

export type BadgeTone = keyof typeof toneClasses

export function badgeToneClasses(tone: BadgeTone): string {
  return toneClasses[tone]
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case 'active':
    case 'SENT':
    case 'ENDED':
      return 'green'
    case 'suspended':
    case 'ACTIVE':
    case 'PENDING':
      return 'amber'
    case 'disabled':
    case 'EXPIRED':
    case 'FAILED':
      return 'red'
    default:
      return 'slate'
  }
}

export function planTone(plan: string): BadgeTone {
  switch (plan) {
    case 'free':
      return 'slate'
    case 'starter':
      return 'blue'
    case 'professional':
      return 'purple'
    case 'business':
    case 'enterprise':
      return 'green'
    default:
      return 'slate'
  }
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-NG', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-NG')
}

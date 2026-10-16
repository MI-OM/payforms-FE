import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { badgeToneClasses, type BadgeTone } from '../lib/format'

export function StatusBadge({ label, tone = 'slate' }: { label: string; tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border',
        badgeToneClasses(tone)
      )}
    >
      {label}
    </span>
  )
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 font-headline">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  )
}

import { formatDateTime } from '../lib/format'
import type { ActiveImpersonation } from '../lib/impersonation'

interface ImpersonationBannerProps {
  session: ActiveImpersonation
  ending: boolean
  onEnd: () => void
}

export function ImpersonationBanner({ session, ending, onEnd }: ImpersonationBannerProps) {
  return (
    <div className="sticky top-0 z-30 bg-red-600 text-white px-4 lg:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 lg:top-16">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate">Impersonating {session.organization_name}</p>
        <p className="text-xs text-red-100 truncate">
          {session.reason} · started by {session.platform_user_email ?? 'operator'} · expires{' '}
          {formatDateTime(session.expires_at)}
        </p>
      </div>
      <button
        onClick={onEnd}
        disabled={ending}
        className="shrink-0 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
      >
        {ending ? 'Ending…' : 'End impersonation'}
      </button>
    </div>
  )
}

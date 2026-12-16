import { cn } from './button'

const TONE_MAP: Record<string, { wrap: string; dot: string }> = {
  posted: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  active: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  approved: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  verified: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  balanced: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  disbursed: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },
  paid: { wrap: 'bg-brand-soft text-brand-text', dot: 'bg-brand' },

  pending: { wrap: 'bg-accent-amber-soft text-accent-amber', dot: 'bg-accent-amber' },
  pending_otp: { wrap: 'bg-accent-amber-soft text-accent-amber', dot: 'bg-accent-amber' },
  pending_approval: { wrap: 'bg-accent-amber-soft text-accent-amber', dot: 'bg-accent-amber' },
  document_submitted: { wrap: 'bg-accent-blue-soft text-accent-blue', dot: 'bg-accent-blue' },
  under_review: { wrap: 'bg-accent-blue-soft text-accent-blue', dot: 'bg-accent-blue' },
  dormant: { wrap: 'bg-accent-amber-soft text-accent-amber', dot: 'bg-accent-amber' },
  inactive: { wrap: 'bg-surface-2 text-ink-2 border border-line', dot: 'bg-muted' },

  rejected: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  frozen: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  suspended: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  blocked: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  exception: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  defaulted: { wrap: 'bg-accent-coral-soft text-accent-coral', dot: 'bg-accent-coral' },
  closed: { wrap: 'bg-surface-2 text-muted border border-line', dot: 'bg-muted' },
}

export function StatusPill({ status, className }: { status: string; className?: string }) {
  const key = status.toLowerCase()
  const tone = TONE_MAP[key] ?? { wrap: 'bg-surface-2 text-ink-2 border border-line', dot: 'bg-muted' }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap',
        tone.wrap,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} aria-hidden="true" />
      {status.replaceAll('_', ' ').toLowerCase()}
    </span>
  )
}

export function RiskChip({ score }: { score: number | null }) {
  if (score === null) return <span className="text-xs text-muted">—</span>
  const cls =
    score >= 70
      ? 'bg-accent-coral-soft text-accent-coral'
      : score >= 40
        ? 'bg-accent-amber-soft text-accent-amber'
        : 'bg-brand-soft text-brand-text'
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-lg px-2 py-0.5 font-mono text-xs font-semibold tabular-nums',
        cls,
      )}
    >
      {score}
    </span>
  )
}

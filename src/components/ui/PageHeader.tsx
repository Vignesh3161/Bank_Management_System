import type { ReactNode } from 'react'

interface PageHeaderProps {
  kicker: string
  title: string
  subtitle?: string
  badge?: ReactNode
  actions?: ReactNode
}

export function PageHeader({ kicker, title, subtitle, badge, actions }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-brand-text">
            <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
            {kicker}
          </span>
          {badge}
        </div>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}

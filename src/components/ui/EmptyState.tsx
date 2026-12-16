import type { ReactNode } from 'react'

export function EmptyState({
  icon,
  title,
  description,
  action,
  imageBase = '/images/empty-vault',
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
  imageBase?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line prism-surface px-6 py-10 text-center">
      <div className="relative mb-4 flex items-center justify-center">
        <div
          aria-hidden="true"
          className="overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-card"
        >
          <picture>
            <source srcSet={`${imageBase}.webp`} type="image/webp" />
            <img
              src={`${imageBase}.jpg`}
              alt=""
              width={96}
              height={96}
              loading="lazy"
              decoding="async"
              className="h-24 w-24 rounded-xl object-cover"
            />
          </picture>
        </div>
        <span
          aria-hidden="true"
          className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-xl border border-surface bg-gradient-to-br from-brand to-accent-cyan text-white shadow-soft"
        >
          {icon}
        </span>
      </div>
      <h3 className="font-display text-base font-bold text-ink">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

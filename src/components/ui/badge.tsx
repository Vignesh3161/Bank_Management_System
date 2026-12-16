import * as React from 'react'
import { cn } from './button'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning'
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => {
    const variants: Record<NonNullable<BadgeProps['variant']>, string> = {
      default: 'bg-surface-2 text-ink-2 border-line',
      secondary: 'bg-accent-blue-soft text-accent-blue border-transparent',
      destructive: 'bg-accent-coral-soft text-accent-coral border-transparent',
      outline: 'border-line bg-transparent text-ink-2',
      success: 'bg-brand-soft text-brand-text border-transparent',
      warning: 'bg-accent-amber-soft text-accent-amber border-transparent',
    }
    return (
      <span
        ref={ref}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
          variants[variant],
          className,
        )}
        {...props}
      />
    )
  },
)
Badge.displayName = 'Badge'

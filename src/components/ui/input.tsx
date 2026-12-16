import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from './button'

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-11 min-h-[44px] w-full rounded-xl border border-line bg-surface px-3.5 py-2 text-base sm:text-sm text-ink placeholder:text-muted shadow-soft transition-colors hover:border-brand/50 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  selectSize?: 'sm' | 'md'
  wrapperClassName?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, selectSize = 'md', wrapperClassName, ...props }, ref) => (
    <div className={cn('group relative flex w-full items-center', wrapperClassName)}>
      <select
        ref={ref}
        className={cn(
          'dbi-select w-full cursor-pointer appearance-none truncate rounded-xl border border-line bg-surface font-medium text-ink shadow-soft transition-colors hover:border-brand/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:opacity-50',
          selectSize === 'sm'
            ? 'h-9 min-h-[36px] rounded-lg pl-3 pr-9 text-xs'
            : 'h-11 min-h-[44px] pl-3.5 pr-10 text-base sm:text-sm',
          className,
        )}
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted transition-colors group-hover:text-ink group-focus-within:text-brand',
          selectSize === 'sm' ? 'right-2.5 h-3.5 w-3.5' : 'right-3 h-4 w-4',
        )}
      />
    </div>
  ),
)
Select.displayName = 'Select'

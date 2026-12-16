import type { FormEvent, ReactNode } from 'react'
import { Loader2, Search, X } from 'lucide-react'
import { Button, cn } from './button'

interface SearchBarProps {
  id?: string
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onClear?: () => void
  placeholder: string
  ariaLabel: string
  loading?: boolean
  submitLabel?: string
  submitVariant?: 'default' | 'secondary'
  minLength?: number
  required?: boolean
  className?: string
  trailingAction?: ReactNode
}

/**
 * Unified, single-pill search bar combining leading icon badge, borderless search input,
 * clear button, and flush submit button with aligned height.
 */
export function SearchBar({
  id,
  value,
  onChange,
  onSubmit,
  onClear,
  placeholder,
  ariaLabel,
  loading = false,
  submitLabel = 'Search',
  submitVariant = 'default',
  minLength,
  required,
  className,
  trailingAction,
}: SearchBarProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }

  return (
    <search className={cn('w-full', className)}>
      <form onSubmit={handleSubmit} className="flex items-stretch gap-2">
        <div className="group flex min-h-[50px] flex-1 items-center gap-2.5 rounded-full border border-[#dad2c4] bg-[#f2ede4]/85 p-1.5 shadow-[inset_0_1px_2px_rgba(22,23,29,0.04)] transition-all hover:border-brand/60 hover:bg-surface focus-within:border-brand focus-within:bg-surface focus-within:shadow-[0_0_0_4px_rgba(217,72,38,0.12),0_10px_24px_-10px_rgba(22,23,29,0.12)]">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d94826] to-[#ea580c] text-white shadow-soft transition-transform group-focus-within:scale-105"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </span>

          <input
            id={id}
            type="search"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            aria-label={ariaLabel}
            minLength={minLength}
            required={required}
            className="dbi-search-input min-w-0 flex-1 bg-transparent px-1.5 text-sm font-medium text-ink placeholder:font-normal placeholder:text-muted focus:outline-none"
          />

          {value.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChange('')
                onClear?.()
              }}
              aria-label="Clear search"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}

          <Button
            type="submit"
            size="sm"
            variant={submitVariant}
            disabled={loading}
            className="h-9 shrink-0 rounded-full px-4"
          >
            {loading ? 'Searching…' : submitLabel}
          </Button>
        </div>

        {trailingAction && <div className="flex items-stretch">{trailingAction}</div>}
      </form>
    </search>
  )
}

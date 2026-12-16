import { AlertCircle, CheckCircle2, X } from 'lucide-react'

export function AlertBanner({
  tone,
  message,
  onDismiss,
}: {
  tone: 'error' | 'success'
  message: string
  onDismiss?: () => void
}) {
  if (!message) return null
  const isError = tone === 'error'
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
        isError
          ? 'border-accent-coral/25 bg-accent-coral-soft text-accent-coral'
          : 'border-brand/40 bg-brand-soft text-brand-text'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-text" />
        )}
        <span className="break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={isError ? 'Dismiss error' : 'Dismiss notice'}
          className="rounded-lg p-1 opacity-75 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

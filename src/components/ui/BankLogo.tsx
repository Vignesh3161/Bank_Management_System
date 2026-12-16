import { useId } from 'react'

interface BankLogoProps {
  /** Emblem dimensions. */
  size?: 'sm' | 'md' | 'lg'
  /** Controls text color contrast against light or dark surfaces. */
  tone?: 'light' | 'dark'
  /** Render the "dbi" wordmark and subtitle alongside the emblem. */
  showWordmark?: boolean
  /** Optional subtitle next to the wordmark. */
  subtitle?: string
  className?: string
}

const ICON_SIZE: Record<NonNullable<BankLogoProps['size']>, string> = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
}

/**
 * Custom architectural vault monogram for Digital Bank of India.
 */
export function BankLogo({
  size = 'md',
  tone = 'light',
  showWordmark = true,
  subtitle = 'Digital Bank',
  className = '',
}: BankLogoProps) {
  const gradId = useId()
  const titleTone = tone === 'dark' ? 'text-white' : 'text-ink'
  const subtitleTone = tone === 'dark' ? 'text-white/80' : 'text-muted'

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        aria-hidden="true"
        className={`${ICON_SIZE[size]} shrink-0 drop-shadow-[0_4px_12px_rgba(22,23,29,0.16)] transition-transform duration-150 group-hover:scale-105`}
      >
        <defs>
          <linearGradient id={gradId} x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#d94826" />
            <stop offset="52%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
        </defs>
        <rect width="40" height="40" rx="11" fill={`url(#${gradId})`} />
        <rect x="1" y="1" width="38" height="38" rx="10" stroke="#ffffff" strokeOpacity="0.24" />
        {/* Split ledger anchor bar */}
        <path
          d="M10 11.25C10 10.28 10.78 9.5 11.75 9.5H13.5V18.4H10V11.25ZM10 21.6H13.5V30.5H11.75C10.78 30.5 10 29.72 10 28.75V21.6Z"
          fill="#ffffff"
          fillOpacity="0.92"
        />
        {/* Faceted vault arch forming the D monogram */}
        <path
          d="M15.8 9.5H20.4C26.35 9.5 30.4 13.75 30.4 20C30.4 26.25 26.35 30.5 20.4 30.5H15.8V26.8H20.2C24.05 26.8 26.6 24.1 26.6 20C26.6 15.9 24.05 13.2 20.2 13.2H15.8V9.5Z"
          fill="#ffffff"
        />
        {/* Vault keystone diamond */}
        <path d="M20.3 16.3L23.9 20L20.3 23.7L16.7 20L20.3 16.3Z" fill="#fef3c7" />
      </svg>
      {showWordmark && (
        <span className="leading-none">
          <strong
            className={`block font-display ${size === 'lg' ? 'text-xl' : 'text-base'} font-extrabold tracking-tight ${titleTone}`}
          >
            dbi
          </strong>
          {subtitle && (
            <span
              className={`block font-medium tracking-wide ${
                size === 'lg' ? 'mt-1 text-[11px]' : 'hidden sm:block text-[10px]'
              } ${subtitleTone}`}
            >
              {subtitle}
            </span>
          )}
        </span>
      )}
    </span>
  )
}

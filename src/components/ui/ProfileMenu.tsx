import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BadgeCheck,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  LogOut,
  Mail,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  User as UserIcon,
  Wallet,
} from 'lucide-react'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { fmtDate, initials, masked, money, roleLabel } from '../../lib'
import type { Account, KycRecordOut, UpiProfileQrOut } from '../../types'
import { Button } from './button'
import { ModalDialog } from './ModalDialog'
import { QrCodeBox } from './QrCodeBox'
import { StatusPill } from './StatusPill'

/**
 * Interactive topbar user profile pill with dropdown menu and full Profile modal.
 */
export function ProfileMenu({ onSignOut }: { onSignOut: () => void }) {
  const { user } = useAuth()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [kycRecords, setKycRecords] = useState<KycRecordOut[]>([])
  const [upiProfiles, setUpiProfiles] = useState<UpiProfileQrOut[]>([])
  const [selectedUpiAccountId, setSelectedUpiAccountId] = useState('')
  const [copiedUpiId, setCopiedUpiId] = useState(false)
  const [loadingDetails, setLoadingDetails] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!profileOpen || !user) return
    let active = true
    setLoadingDetails(true)
    Promise.all([
      user.role === 'customer' ? api.accounts().catch(() => []) : Promise.resolve([]),
      user.role === 'customer' ? api.myKyc().catch(() => []) : Promise.resolve([]),
      user.role === 'customer' ? api.myUpiQr().catch(() => []) : Promise.resolve([]),
    ])
      .then(([accts, kycs, upis]) => {
        if (!active) return
        setAccounts(accts)
        setKycRecords(kycs)
        setUpiProfiles(upis)
        setSelectedUpiAccountId((current) => current || upis[0]?.account_id || '')
      })
      .finally(() => {
        if (active) setLoadingDetails(false)
      })
    return () => {
      active = false
    }
  }, [profileOpen, user])

  if (!user) return null

  const verifiedKycCount = kycRecords.filter((k) => k.status === 'VERIFIED').length
  const canAccessKyc = ['customer', 'compliance', 'admin'].includes(user.role)
  const kycLinkLabel =
    user.role === 'customer' ? 'KYC & verification' : 'KYC review queue'

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          aria-label="Open user profile menu"
          className={`flex items-center gap-2.5 rounded-full border bg-surface pl-1.5 pr-3 py-1 shadow-soft transition-all ${
            menuOpen
              ? 'border-brand ring-2 ring-brand/15'
              : 'border-line hover:border-brand/50 hover:bg-surface-2/60'
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d94826] to-[#0369a1] font-display text-xs font-extrabold text-white shadow-soft">
            {initials(user.full_name)}
          </span>
          <div className="hidden md:block text-left leading-tight">
            <p className="text-xs font-bold text-ink max-w-[120px] truncate">{user.full_name}</p>
            <p className="text-[10px] font-medium text-muted">
              {roleLabel[user.role] ?? user.role}
            </p>
          </div>
          <ChevronDown
            aria-hidden="true"
            className={`hidden md:block h-3.5 w-3.5 text-muted transition-transform duration-150 ${
              menuOpen ? 'rotate-180 text-brand-text' : ''
            }`}
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-[calc(100%+0.5rem)] z-30 w-72 overflow-hidden rounded-2xl border border-[#dad2c4] bg-surface shadow-float"
          >
            <div className="h-0.5 w-full prism-gradient-bar" aria-hidden="true" />
            <div className="border-b border-line p-4 prism-surface">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#d94826] to-[#0369a1] font-display text-sm font-extrabold text-white shadow-soft">
                  {initials(user.full_name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{user.full_name}</p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[10px] font-bold text-brand-text">
                  {roleLabel[user.role] ?? user.role}
                </span>
                <StatusPill status={user.status} />
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    user.mfa_enrolled
                      ? 'bg-accent-cyan-soft text-accent-cyan'
                      : 'bg-accent-amber-soft text-accent-amber'
                  }`}
                >
                  {user.mfa_enrolled ? '2FA On' : '2FA Off'}
                </span>
              </div>
            </div>

            <div className="p-2 space-y-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  setProfileOpen(true)
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                <UserIcon className="h-4 w-4 text-brand-text" />
                View full profile
              </button>
              {canAccessKyc && (
                <Link
                  to="/kyc"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <BadgeCheck className="h-4 w-4 text-accent-cyan" />
                  {kycLinkLabel}
                </Link>
              )}
              <Link
                to="/security"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <ShieldCheck className="h-4 w-4 text-accent-amber" />
                Security &amp; 2-step auth
              </Link>
            </div>

            <div className="border-t border-line p-2">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false)
                  onSignOut()
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-accent-coral transition-colors hover:bg-accent-coral-soft"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Full Profile Modal */}
      <ModalDialog
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        kicker="USER PROFILE"
        title={user.full_name}
        subtitle={`${roleLabel[user.role] ?? user.role} · Digital Bank of India`}
      >
        <div className="space-y-5">
          <div className="flex items-center gap-4 rounded-2xl border border-line prism-surface p-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d94826] to-[#0369a1] font-display text-lg font-extrabold text-white shadow-card">
              {initials(user.full_name)}
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="font-display text-base font-bold text-ink">
                  {user.full_name}
                </strong>
                <StatusPill status={user.status} />
              </div>
              <p className="flex items-center gap-1.5 text-xs text-muted truncate">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {user.email}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 text-xs">
            <div className="flex items-center justify-between py-3">
              <dt className="text-muted">Role</dt>
              <dd className="font-semibold text-ink">{roleLabel[user.role] ?? user.role}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-1.5 text-muted">
                <Calendar className="h-3.5 w-3.5" /> Member since
              </dt>
              <dd className="font-medium text-ink">{fmtDate(user.created_at)}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="flex items-center gap-1.5 text-muted">
                <Building2 className="h-3.5 w-3.5" /> Branch scope
              </dt>
              <dd className="font-mono text-ink">{user.branch_id ?? 'Global / Digital'}</dd>
            </div>
            <div className="flex items-center justify-between py-3">
              <dt className="text-muted">Two-step authenticator</dt>
              <dd>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    user.mfa_enrolled
                      ? 'bg-accent-cyan-soft text-accent-cyan'
                      : 'bg-accent-amber-soft text-accent-amber'
                  }`}
                >
                  {user.mfa_enrolled ? (
                    <>
                      <ShieldCheck className="h-3 w-3" /> Enabled
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="h-3 w-3" /> Not enrolled
                    </>
                  )}
                </span>
              </dd>
            </div>
            {user.role === 'customer' && (
              <div className="flex items-center justify-between py-3">
                <dt className="text-muted">Verified KYC records</dt>
                <dd className="font-semibold text-ink">
                  {loadingDetails ? 'Loading…' : `${verifiedKycCount} verified`}
                </dd>
              </div>
            )}
          </dl>

          {user.role === 'customer' && (
            <>
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Linked accounts
                </p>
                {loadingDetails ? (
                  <p className="text-xs text-muted">Loading accounts…</p>
                ) : accounts.length === 0 ? (
                  <p className="text-xs text-muted">No accounts linked yet.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {accounts.map((acc) => (
                      <div
                        key={acc.id}
                        className="flex items-center justify-between rounded-xl border border-line bg-surface-2/60 p-3 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Wallet className="h-4 w-4 text-brand-text shrink-0" />
                          <div className="min-w-0">
                            <p className="capitalize font-semibold text-ink">{acc.account_type}</p>
                            <p className="font-mono text-[10px] text-muted">{masked(acc.number)}</p>
                          </div>
                        </div>
                        <strong className="font-mono text-ink tabular-nums">
                          {money(acc.available_paise)}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {upiProfiles.length > 0 && (() => {
                const activeUpi =
                  upiProfiles.find((item) => item.account_id === selectedUpiAccountId) ??
                  upiProfiles[0]
                return (
                  <div className="space-y-3 rounded-2xl border border-line bg-surface-2/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <QrCode className="h-4 w-4 text-brand-text" />
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink">
                          Receive payment QR (UPI)
                        </p>
                      </div>
                      {upiProfiles.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {upiProfiles.map((profile) => (
                            <button
                              key={profile.account_id}
                              type="button"
                              onClick={() => setSelectedUpiAccountId(profile.account_id)}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                                profile.account_id === activeUpi.account_id
                                  ? 'bg-brand text-white'
                                  : 'border border-line bg-surface text-ink-2 hover:border-brand/50'
                              }`}
                            >
                              {profile.account_type} · ••{profile.account_number.slice(-4)}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                      <QrCodeBox
                        value={activeUpi.upi_uri}
                        label={`${activeUpi.holder_name} (${activeUpi.account_type})`}
                        caption={activeUpi.upi_id}
                        size={156}
                        allowDownload
                        downloadFilename={`dbi-upi-${activeUpi.account_number.slice(-4)}.png`}
                      />
                      <div className="flex-1 space-y-2.5 w-full min-w-0">
                        <div>
                          <p className="text-[11px] font-semibold text-muted">Dynamic UPI handle</p>
                          <div className="mt-1 flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                            <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-ink">
                              {activeUpi.upi_id}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={async () => {
                                await navigator.clipboard.writeText(activeUpi.upi_id)
                                setCopiedUpiId(true)
                                window.setTimeout(() => setCopiedUpiId(false), 1800)
                              }}
                            >
                              {copiedUpiId ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-brand-text" />
                                  Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy UPI
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                        <p className="text-xs text-muted leading-relaxed">
                          Anyone on Digital Bank of India can scan this QR or enter your UPI ID to credit{' '}
                          <span className="font-semibold capitalize text-ink">
                            {activeUpi.account_type} ({masked(activeUpi.account_number)})
                          </span>{' '}
                          instantly.
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })()}
            </>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            {canAccessKyc && (
              <Link to="/kyc" onClick={() => setProfileOpen(false)}>
                <Button variant="outline" size="sm">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {kycLinkLabel}
                </Button>
              </Link>
            )}
            <Link to="/security" onClick={() => setProfileOpen(false)}>
              <Button variant="secondary" size="sm">
                <ShieldCheck className="h-3.5 w-3.5" />
                Security settings
              </Button>
            </Link>
          </div>
        </div>
      </ModalDialog>
    </>
  )
}

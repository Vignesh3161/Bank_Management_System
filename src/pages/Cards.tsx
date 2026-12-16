import { useEffect, useId, useState, type FormEvent } from 'react'
import { CreditCard, KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusPill } from '../components/ui/StatusPill'
import { masked, money } from '../lib'
import type { Account, CardOut } from '../types'

export default function Cards() {
  const [cards, setCards] = useState<CardOut[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [requesting, setRequesting] = useState(false)
  const [accountId, setAccountId] = useState('')
  const [cardType, setCardType] = useState<'debit' | 'credit'>('debit')

  const [activatingCard, setActivatingCard] = useState<CardOut | null>(null)
  const [pin, setPin] = useState('')
  const [blockingCard, setBlockingCard] = useState<CardOut | null>(null)
  const [blockReason, setBlockReason] = useState('User requested')
  const [busyAction, setBusyAction] = useState(false)

  const accSelectId = useId()
  const typeSelectId = useId()
  const pinInputId = useId()
  const reasonInputId = useId()

  async function loadAll() {
    setLoading(true)
    setError('')
    try {
      const [cardsRes, accountsRes] = await Promise.all([api.myCards(), api.accounts()])
      setCards(cardsRes)
      setAccounts(accountsRes)
      setAccountId((curr) => curr || accountsRes[0]?.id || '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load cards')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadAll()
  }, [])

  async function handleRequest(event: FormEvent) {
    event.preventDefault()
    if (!accountId) return
    setError('')
    setNotice('')
    setRequesting(true)
    try {
      const created = await api.requestCard({ account_id: accountId, card_type: cardType })
      setCards((prev) => [created, ...prev])
      setNotice('Card issued in inactive state. Set a PIN to activate it.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to request card')
    } finally {
      setRequesting(false)
    }
  }

  async function handleActivate(event: FormEvent) {
    event.preventDefault()
    if (!activatingCard) return
    setBusyAction(true)
    setError('')
    try {
      const updated = await api.activateCard(activatingCard.id, pin)
      setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setActivatingCard(null)
      setPin('')
      setNotice('Card activated and ready to use.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to activate card')
    } finally {
      setBusyAction(false)
    }
  }

  async function handleBlock(event: FormEvent) {
    event.preventDefault()
    if (!blockingCard) return
    setBusyAction(true)
    setError('')
    try {
      const updated = await api.blockCard(blockingCard.id, blockReason.trim() || undefined)
      setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
      setBlockingCard(null)
      setNotice('Card has been blocked.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to block card')
    } finally {
      setBusyAction(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Card Controls"
        title="Debit & Credit Cards"
        subtitle="Issue new cards linked to your accounts, activate with a PIN, or freeze immediately."
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {/* 2-Column Card Studio Split: Vault Gallery Left + Issue Panel Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8 space-y-5">
          {loading ? (
            <p className="py-12 text-center text-sm text-muted">Loading cards…</p>
          ) : cards.length === 0 ? (
            <EmptyState
              icon={<CreditCard className="h-5 w-5" />}
              title="No cards issued yet"
              description="Issue a debit or credit card from the studio panel to manage PIN and card locks."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {cards.map((c) => {
                const isCredit = c.card_type === 'credit'
                const isBlocked = c.card_status === 'blocked'
                return (
                  <div key={c.id} className="space-y-3">
                    <article
                      className={`relative overflow-hidden rounded-3xl p-6 text-white shadow-card transition-transform hover:-translate-y-0.5 ${
                        isBlocked
                          ? 'bg-gradient-to-br from-slate-600 to-slate-900 opacity-85'
                          : isCredit
                            ? 'bg-gradient-to-br from-[#1e293b] via-[#334155] to-[#0f172a]'
                            : 'bg-[#16171d]'
                      }`}
                    >
                      {!isBlocked && (
                        <>
                          <picture aria-hidden="true" className="pointer-events-none absolute inset-0">
                            <source srcSet="/images/wealth-banner.webp" type="image/webp" />
                            <img
                              src="/images/wealth-banner.jpg"
                              alt=""
                              width={1376}
                              height={768}
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover opacity-35 mix-blend-screen"
                            />
                          </picture>
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background: isCredit
                                ? 'linear-gradient(135deg, rgba(30, 41, 59, 0.78) 0%, rgba(180, 83, 9, 0.38) 100%)'
                                : 'linear-gradient(135deg, rgba(22, 23, 29, 0.85) 0%, rgba(3, 105, 161, 0.35) 100%)',
                            }}
                          />
                        </>
                      )}
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-widest text-orange-200/90">
                          dbi · {c.card_type}
                        </span>
                        <StatusPill
                          status={c.card_status}
                          className="bg-white/15 text-white border-transparent"
                        />
                      </div>

                      <div className="relative z-10 mt-6 flex items-center gap-3">
                        <span className="h-7 w-10 rounded-md bg-gradient-to-br from-orange-200/90 via-amber-200/80 to-sky-200/80 border border-white/50" />
                        <ShieldCheck className="h-4 w-4 text-sky-200" />
                      </div>

                      <p className="relative z-10 mt-5 font-mono text-lg tracking-[0.2em] tabular-nums">
                        •••• •••• •••• {c.card_number.slice(-4)}
                      </p>

                      <div className="relative z-10 mt-5 flex items-end justify-between text-xs text-white/80">
                        <div>
                          <span className="block text-[10px] uppercase tracking-wider text-white/60">
                            Daily Limit
                          </span>
                          <strong className="font-mono text-white tabular-nums">
                            {money(c.daily_limit_paise)}
                          </strong>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] uppercase tracking-wider text-white/60">
                            Valid Thru
                          </span>
                          <strong className="font-mono text-white tabular-nums">
                            {String(c.expiry_month).padStart(2, '0')}/{c.expiry_year}
                          </strong>
                        </div>
                      </div>
                      <div
                        aria-hidden="true"
                        className="relative z-10 mt-4 h-1 w-full overflow-hidden rounded-full bg-white/15"
                      >
                        <div className="h-full w-3/4 rounded-full prism-gradient-bar" />
                      </div>
                    </article>

                    <div className="flex items-center gap-2">
                      {c.card_status === 'inactive' && (
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => {
                            setPin('')
                            setActivatingCard(c)
                          }}
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Activate with PIN
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        disabled={isBlocked}
                        onClick={() => {
                          setBlockReason('User requested')
                          setBlockingCard(c)
                        }}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {isBlocked ? 'Blocked' : 'Block card'}
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Sticky Vertical Card Studio Panel */}
        <Card className="lg:col-span-4 lg:sticky lg:top-32 prism-surface">
          <CardHeader>
            <CardTitle>Issue a new card</CardTitle>
            <CardDescription>Link a funding account and choose debit or credit tier.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRequest} className="space-y-4">
              <div>
                <label htmlFor={accSelectId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Linked account
                </label>
                <Select
                  id={accSelectId}
                  value={accountId}
                  onChange={(e) => setAccountId(e.target.value)}
                  required
                >
                  {accounts.length === 0 && <option value="">No accounts available</option>}
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.account_type.replace(/^\w/, (c) => c.toUpperCase())} · {masked(acc.number)} ·{' '}
                      {money(acc.available_paise)}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label htmlFor={typeSelectId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Card type
                </label>
                <Select
                  id={typeSelectId}
                  value={cardType}
                  onChange={(e) => setCardType(e.target.value as 'debit' | 'credit')}
                >
                  <option value="debit">Debit Card</option>
                  <option value="credit">Credit Card</option>
                </Select>
              </div>
              <Button type="submit" className="w-full" disabled={requesting || !accountId}>
                <Plus className="h-4 w-4" />
                {requesting ? 'Issuing…' : 'Request card'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Activate Card Dialog */}
      <ModalDialog
        open={Boolean(activatingCard)}
        onClose={() => setActivatingCard(null)}
        kicker="CARD ACTIVATION"
        title="Set 4-digit card PIN"
        subtitle={
          activatingCard ? `Card ending in ${activatingCard.card_number.slice(-4)}` : undefined
        }
      >
        <form onSubmit={handleActivate} className="space-y-4">
          <div>
            <label htmlFor={pinInputId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              4-digit PIN
            </label>
            <Input
              id={pinInputId}
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              autoFocus
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={busyAction}>
            {busyAction ? 'Activating…' : 'Activate card'}
          </Button>
        </form>
      </ModalDialog>

      {/* Block Card Dialog */}
      <ModalDialog
        open={Boolean(blockingCard)}
        onClose={() => setBlockingCard(null)}
        kicker="SECURITY CONTROL"
        title="Block this card?"
        subtitle={
          blockingCard
            ? `Card ending in ${blockingCard.card_number.slice(-4)} will be permanently blocked.`
            : undefined
        }
      >
        <form onSubmit={handleBlock} className="space-y-4">
          <div>
            <label htmlFor={reasonInputId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              Reason
            </label>
            <Input
              id={reasonInputId}
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Lost, stolen, or precautionary"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBlockingCard(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="destructive" disabled={busyAction}>
              {busyAction ? 'Blocking…' : 'Confirm block'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  )
}

import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  QrCode,
  ReceiptText,
  ScanLine,
  ShieldCheck,
  Users,
  Wallet,
  WalletCards,
} from 'lucide-react'
import { api } from '../api'
import InsightsView from '../components/InsightsView'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { QrCodeBox } from '../components/ui/QrCodeBox'
import { QrScannerModal } from '../components/ui/QrScannerModal'
import { RiskChip, StatusPill } from '../components/ui/StatusPill'
import { compactMoney, fmtDate, fmtDateTime, masked, money, rupeeToPaise } from '../lib'
import type {
  Account,
  BankTransaction,
  Insights,
  Payee,
  TransferResponse,
  UpiProfileQrOut,
} from '../types'

const ACCOUNT_CARD_STYLES = [
  'brand-pattern-card text-white border-transparent',
  'bg-gradient-to-br from-[#eff8ff] via-white to-[#eef2ff] text-ink border-accent-cyan/25',
  'bg-gradient-to-br from-[#fff7ed] via-white to-[#fef3c7]/50 text-ink border-accent-amber/25',
]

export default function Customer() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [accounts, setAccounts] = useState<Account[]>([])
  const [payees, setPayees] = useState<Payee[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [transactions, setTransactions] = useState<BankTransaction[]>([])
  const [insights, setInsights] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showBalances, setShowBalances] = useState(true)

  const [transferOpen, setTransferOpen] = useState(false)
  const [pending, setPending] = useState<TransferResponse | null>(null)
  const [destination, setDestination] = useState('')
  const [amount, setAmount] = useState('')
  const [narration, setNarration] = useState('')
  const [otp, setOtp] = useState('')
  const [busy, setBusy] = useState(false)
  const [activeTxn, setActiveTxn] = useState<BankTransaction | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [receiveQrOpen, setReceiveQrOpen] = useState(false)
  const [receiveQrProfiles, setReceiveQrProfiles] = useState<UpiProfileQrOut[]>([])
  const [receiveQrAccountId, setReceiveQrAccountId] = useState('')
  const [receiveAmount, setReceiveAmount] = useState('')
  const [receiveNote, setReceiveNote] = useState('')
  const [receiveQrLoading, setReceiveQrLoading] = useState(false)
  const [copiedUpi, setCopiedUpi] = useState(false)
  const [channelFilter, setChannelFilter] = useState<'all' | 'upi_qr' | 'transfer'>('all')
  const idemRef = useRef('')

  const fromAccId = useId()
  const destId = useId()
  const amountId = useId()
  const narrationId = useId()
  const otpId = useId()
  const txnCaptionId = useId()
  const receiveAmountId = useId()
  const receiveNoteId = useId()

  const selected = accounts.find((account) => account.id === selectedId) ?? accounts[0]
  const totalBalance = accounts.reduce((sum, account) => sum + account.balance_paise, 0)
  const totalAvailable = accounts.reduce((sum, account) => sum + account.available_paise, 0)
  const heldPaise = Math.max(0, totalBalance - totalAvailable)
  const inflow = transactions
    .filter((item) => item.direction === 'C')
    .reduce((sum, item) => sum + item.amount_paise, 0)
  const outflow = transactions
    .filter((item) => item.direction === 'D')
    .reduce((sum, item) => sum + item.amount_paise, 0)

  function flash(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4500)
  }

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [nextAccounts, nextPayees] = await Promise.all([api.accounts(), api.payees()])
      setAccounts(nextAccounts)
      setPayees(nextPayees)
      setSelectedId((current) =>
        current && nextAccounts.some((account) => account.id === current)
          ? current
          : (nextAccounts[0]?.id ?? null),
      )
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load banking data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  useEffect(() => {
    const targetTo = searchParams.get('to')
    if (!targetTo || accounts.length === 0) return
    setPending(null)
    setOtp('')
    setDestination(targetTo)
    setAmount('')
    setNarration('')
    setError('')
    idemRef.current = crypto.randomUUID()
    setTransferOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('to')
    setSearchParams(next, { replace: true })
  }, [searchParams, accounts.length, setSearchParams])

  useEffect(() => {
    if (!selectedId) {
      setTransactions([])
      return
    }
    api
      .transactions(selectedId)
      .then(setTransactions)
      .catch((reason: Error) => setError(reason.message))
  }, [selectedId])

  useEffect(() => {
    if (!selectedId) {
      setInsights(null)
      return
    }
    let active = true
    api
      .insights(selectedId, 30)
      .then((result) => {
        if (active) setInsights(result)
      })
      .catch(() => {
        if (active) setInsights(null)
      })
    return () => {
      active = false
    }
  }, [selectedId])

  useEffect(() => {
    if (!receiveQrOpen) return
    let active = true
    const targetAccId = receiveQrAccountId || selectedId || undefined
    const parsedAmount = receiveAmount.trim() ? rupeeToPaise(receiveAmount) : undefined
    const amountPaise =
      parsedAmount && Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined
    setReceiveQrLoading(true)
    api
      .myUpiQr({
        accountId: targetAccId,
        amountPaise,
        note: receiveNote.trim() || undefined,
      })
      .then((list) => {
        if (!active) return
        setReceiveQrProfiles(list)
        if (!receiveQrAccountId && list[0]) {
          setReceiveQrAccountId(list[0].account_id)
        }
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message)
      })
      .finally(() => {
        if (active) setReceiveQrLoading(false)
      })
    return () => {
      active = false
    }
  }, [receiveQrOpen, receiveQrAccountId, selectedId, receiveAmount, receiveNote])

  function openReceiveQr() {
    setReceiveQrAccountId(selected?.id ?? accounts[0]?.id ?? '')
    setReceiveAmount('')
    setReceiveNote('')
    setCopiedUpi(false)
    setReceiveQrOpen(true)
  }

  function openTransfer() {
    setPending(null)
    setOtp('')
    setDestination('')
    setAmount('')
    setNarration('')
    setError('')
    idemRef.current = crypto.randomUUID()
    setTransferOpen(true)
  }

  async function afterSuccess(result: TransferResponse) {
    setTransferOpen(false)
    setPending(null)
    setOtp('')
    idemRef.current = ''
    flash(result.status === 'pending_approval' ? 'Submitted for manager approval' : result.message)
    await refresh()
    if (selected) setTransactions(await api.transactions(selected.id))
  }

  async function submitTransfer(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    const paise = rupeeToPaise(amount)
    if (!Number.isFinite(paise) || paise <= 0) {
      setError('Enter a valid amount')
      return
    }
    if (!idemRef.current) idemRef.current = crypto.randomUUID()
    setBusy(true)
    setError('')
    try {
      const result = await api.transfer(
        {
          source_account_id: selected.id,
          destination_account_number: destination.trim(),
          amount_paise: paise,
          narration: narration.trim() || 'Account transfer',
        },
        idemRef.current,
      )
      if (result.status === 'pending_otp') {
        setPending(result)
      } else {
        await afterSuccess(result)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Transfer could not be completed')
    } finally {
      setBusy(false)
    }
  }

  async function confirmOtp(event: FormEvent) {
    event.preventDefault()
    if (!pending) return
    setBusy(true)
    setError('')
    try {
      const result = await api.confirmOtp(pending.transaction_id, otp.trim())
      await afterSuccess(result)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'OTP verification failed')
    } finally {
      setBusy(false)
    }
  }

  const firstName = accounts[0]?.holder_name.split(' ')[0] ?? 'there'
  const filteredTransactions = transactions.filter((txn) => {
    if (channelFilter === 'upi_qr') return txn.kind === 'upi_qr'
    if (channelFilter === 'transfer') return txn.kind !== 'upi_qr'
    return true
  })
  const activeReceiveQr =
    receiveQrProfiles.find((item) => item.account_id === receiveQrAccountId) ?? receiveQrProfiles[0]

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Personal Banking"
        title={`Good day, ${firstName}`}
        subtitle="Your live balances, recent transfers, and account activity at a glance."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setShowBalances((v) => !v)}>
              {showBalances ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showBalances ? 'Hide balances' : 'Show balances'}
            </Button>
            <Button variant="outline" size="sm" onClick={openReceiveQr} disabled={!selected}>
              <QrCode className="h-4 w-4" />
              Receive QR
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setScanOpen(true)} disabled={!selected}>
              <ScanLine className="h-4 w-4" />
              Scan & Pay
            </Button>
            <Button size="sm" onClick={openTransfer} disabled={!selected}>
              <ArrowLeftRight className="h-4 w-4" />
              Send money
            </Button>
          </>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {/* Asymmetric 2-Column Executive Layout: Portfolio Canvas (8) + Sticky Action & Feed Rail (4) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Unified Portfolio & Cashflow Banner */}
          <article className="relative overflow-hidden rounded-3xl bg-[#16171d] p-6 sm:p-7 text-white shadow-card">
            <picture aria-hidden="true" className="pointer-events-none absolute inset-0">
              <source srcSet="/images/wealth-banner.webp" type="image/webp" />
              <img
                src="/images/wealth-banner.jpg"
                alt=""
                width={1376}
                height={768}
                fetchPriority="high"
                decoding="async"
                className="h-full w-full object-cover opacity-70"
              />
            </picture>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(125deg, rgba(22, 23, 29, 0.93) 0%, rgba(22, 23, 29, 0.72) 55%, rgba(22, 23, 29, 0.5) 100%)',
              }}
            />

            <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr] items-end">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-sky-200">
                    Total Relationship Balance
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                    Live balance
                  </span>
                </div>

                <p className="mt-3 font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums drop-shadow-sm">
                  {loading ? 'Loading…' : showBalances ? money(totalBalance) : '••••••••'}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-white/85">
                  <span>
                    Available:{' '}
                    <strong className="font-mono text-white tabular-nums">
                      {showBalances ? money(totalAvailable) : '••••••'}
                    </strong>
                  </span>
                  {heldPaise > 0 && (
                    <span className="rounded-full bg-amber-400/20 border border-amber-300/30 px-2.5 py-0.5 font-mono text-[11px] text-amber-100">
                      {showBalances ? `${money(heldPaise)} on hold` : 'Holds active'}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-white/75">
                    <Landmark className="h-3.5 w-3.5 text-sky-300" />
                    {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-200">
                    <span>Inflow</span>
                    <ArrowDownLeft className="h-3.5 w-3.5" />
                  </div>
                  <p className="mt-2 font-display text-lg font-extrabold text-white tabular-nums">
                    {showBalances ? compactMoney(inflow) : '••••'}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-orange-200">
                    <span>Outflow</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </div>
                  <p className="mt-2 font-display text-lg font-extrabold text-white tabular-nums">
                    {showBalances ? compactMoney(outflow) : '••••'}
                  </p>
                </div>
              </div>
            </div>
          </article>

          {/* Accounts Selector Grid */}
          <section aria-label="Accounts" className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                  Your accounts
                </p>
                <h2 className="font-display text-lg font-bold text-ink">
                  Select an account to inspect activity
                </h2>
              </div>
              <Button variant="ghost" size="sm" onClick={openTransfer} disabled={!selected}>
                <Plus className="h-4 w-4" /> New transfer
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {accounts.map((account, idx) => {
                const isSelected = selected?.id === account.id
                const tone = ACCOUNT_CARD_STYLES[idx % ACCOUNT_CARD_STYLES.length]
                const isHeroTone = idx % ACCOUNT_CARD_STYLES.length === 0
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => setSelectedId(account.id)}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-150 hover:-translate-y-0.5 ${tone} ${
                      isSelected
                        ? 'ring-2 ring-brand ring-offset-2 ring-offset-canvas shadow-card'
                        : 'shadow-soft hover:border-brand'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                          isHeroTone ? 'bg-orange-400/20 text-orange-200' : 'bg-brand-soft text-brand-text'
                        }`}
                      >
                        <Wallet className="h-4 w-4" />
                      </span>
                      <StatusPill
                        status={account.status}
                        className={isHeroTone ? 'bg-orange-400/20 text-orange-100' : undefined}
                      />
                    </div>

                    <div className="mt-5">
                      <p
                        className={`text-xs font-semibold capitalize ${
                          isHeroTone ? 'text-orange-100/90' : 'text-muted'
                        }`}
                      >
                        {account.account_type} account
                      </p>
                      <p
                        className={`mt-0.5 font-mono text-xs tabular-nums ${
                          isHeroTone ? 'text-white/80' : 'text-ink-2'
                        }`}
                      >
                        {masked(account.number)}
                      </p>
                      <p
                        className={`mt-3 font-display text-2xl font-extrabold tabular-nums ${
                          isHeroTone ? 'text-white' : 'text-ink'
                        }`}
                      >
                        {showBalances ? money(account.available_paise) : '••••••••'}
                      </p>
                    </div>

                    <div
                      className={`mt-4 flex items-center justify-between border-t pt-3 text-[11px] font-mono ${
                        isHeroTone
                          ? 'border-white/15 text-orange-100/80'
                          : 'border-line text-muted'
                      }`}
                    >
                      <span>
                        {account.currency} · {account.kyc_tier.toUpperCase()} KYC
                      </span>
                      <span className="font-sans font-semibold">
                        {isSelected ? 'Viewing →' : 'Select'}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </section>

          {insights && <InsightsView insights={insights} compact accountId={selected?.id} />}
        </div>

        {/* Sticky Right Rail: Quick Actions + Live Activity Stream */}
        <aside className="xl:col-span-4 xl:sticky xl:top-32 space-y-5">
          <Card className="prism-surface">
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                  Quick actions
                </p>
                <span className="text-[11px] font-semibold text-brand-text">Instant banking</span>
              </div>

              <Button onClick={openTransfer} disabled={!selected} className="w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <ArrowLeftRight className="h-4 w-4" />
                  Send money
                </span>
                <span className="font-mono text-[11px] opacity-85">INR</span>
              </Button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setScanOpen(true)}
                  disabled={!selected}
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 text-left transition-all hover:border-brand hover:shadow-soft disabled:opacity-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <ScanLine className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Scan & Pay</strong>
                    <span className="block truncate text-[10px] text-muted">UPI / QR</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={openReceiveQr}
                  disabled={!selected}
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 text-left transition-all hover:border-accent-amber hover:shadow-soft disabled:opacity-50"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-amber-soft text-accent-amber">
                    <QrCode className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Receive QR</strong>
                    <span className="block truncate text-[10px] text-muted">Profile handle</span>
                  </div>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/activity"
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 transition-all hover:border-accent-cyan hover:shadow-soft"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-cyan-soft text-accent-cyan">
                    <ReceiptText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Statements</strong>
                    <span className="block truncate text-[10px] text-muted">CSV export</span>
                  </div>
                </Link>

                <Link
                  to="/payees"
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 transition-all hover:border-accent-indigo hover:shadow-soft"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-indigo-soft text-accent-indigo">
                    <Users className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Payees</strong>
                    <span className="block truncate text-[10px] text-muted">{payees.length} saved</span>
                  </div>
                </Link>

                <Link
                  to="/cards"
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 transition-all hover:border-accent-rose hover:shadow-soft"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-rose-soft text-accent-rose">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Cards</strong>
                    <span className="block truncate text-[10px] text-muted">PIN &amp; locks</span>
                  </div>
                </Link>

                <Link
                  to="/loans"
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-surface p-3 transition-all hover:border-accent-amber hover:shadow-soft"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-amber-soft text-accent-amber">
                    <WalletCards className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-bold text-ink">Loans</strong>
                    <span className="block truncate text-[10px] text-muted">EMI &amp; repay</span>
                  </div>
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Live Activity Feed Rail */}
          <Card className="overflow-hidden">
            <div className="border-b border-line px-5 py-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                    Live feed
                  </p>
                  <h2 id={txnCaptionId} className="font-display text-sm font-bold text-ink">
                    Recent activity {selected ? `· ${masked(selected.number)}` : ''}
                  </h2>
                </div>
                <Link to="/activity" className="text-xs font-semibold text-brand-text hover:underline">
                  Full view →
                </Link>
              </div>
              <div className="flex gap-1.5 rounded-xl border border-line bg-surface-2/60 p-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'upi_qr', label: 'UPI / QR' },
                    { id: 'transfer', label: 'Transfers' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChannelFilter(tab.id)}
                    className={`flex-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      channelFilter === tab.id
                        ? 'bg-surface text-ink shadow-soft'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredTransactions.length === 0 && !loading ? (
              <div className="p-4">
                <EmptyState
                  icon={<ReceiptText className="h-5 w-5" />}
                  title="No activity yet"
                  description={
                    channelFilter === 'upi_qr'
                      ? 'Scan & Pay or Receive QR transactions will appear here.'
                      : 'Transfers and credits will appear here.'
                  }
                />
              </div>
            ) : (
              <div aria-labelledby={txnCaptionId} className="divide-y divide-line max-h-[540px] overflow-y-auto">
                {filteredTransactions.slice(0, 8).map((txn) => (
                  <button
                    key={txn.id}
                    type="button"
                    onClick={() => setActiveTxn(txn)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/70"
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        txn.direction === 'C'
                          ? 'bg-accent-cyan-soft text-accent-cyan'
                          : 'bg-accent-rose-soft text-accent-rose'
                      }`}
                    >
                      {txn.direction === 'C' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-bold text-ink">{txn.narration}</p>
                        {txn.kind === 'upi_qr' && (
                          <span className="inline-flex shrink-0 items-center rounded-full bg-brand-soft px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-brand-text">
                            UPI / QR
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-muted">
                        {fmtDate(txn.created_at)} · {txn.category}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          txn.direction === 'C' ? 'text-accent-cyan' : 'text-ink'
                        }`}
                      >
                        {txn.direction === 'C' ? '+' : '−'}
                        {money(txn.amount_paise)}
                      </p>
                      <span className="mt-0.5 inline-block font-mono text-[10px] capitalize text-muted">
                        {txn.status.replaceAll('_', ' ')}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </aside>
      </div>

      {/* Transaction Detail Drawer */}
      <ModalDialog
        open={Boolean(activeTxn)}
        onClose={() => setActiveTxn(null)}
        variant="drawer"
        kicker="LEDGER ENTRY RECEIPT"
        title={activeTxn?.narration ?? 'Transaction'}
        subtitle={activeTxn ? fmtDateTime(activeTxn.created_at) : undefined}
      >
        {activeTxn && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-line bg-surface-2 p-5 text-center">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                {activeTxn.direction === 'C' ? 'Credit received' : 'Debit sent'}
              </p>
              <p
                className={`mt-2 font-display text-3xl font-extrabold tabular-nums ${
                  activeTxn.direction === 'C' ? 'text-brand-text' : 'text-ink'
                }`}
              >
                {activeTxn.direction === 'C' ? '+' : '−'}
                {money(activeTxn.amount_paise)}
              </p>
              <div className="mt-3 flex justify-center">
                <StatusPill status={activeTxn.status} />
              </div>
            </div>

            <dl className="divide-y divide-line rounded-2xl border border-line bg-surface px-4 text-sm">
              <div className="flex justify-between py-3">
                <dt className="text-muted">Entry ID</dt>
                <dd className="font-mono text-xs text-ink">{activeTxn.id}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">Channel</dt>
                <dd className="font-medium text-ink">
                  {activeTxn.kind === 'upi_qr' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand-text">
                      <QrCode className="h-3 w-3" />
                      UPI / QR Payment
                    </span>
                  ) : (
                    <span className="capitalize">{activeTxn.kind.replaceAll('_', ' ')}</span>
                  )}
                </dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">Category</dt>
                <dd className="font-medium text-ink">{activeTxn.category}</dd>
              </div>
              <div className="flex justify-between py-3">
                <dt className="text-muted">Fraud Risk Score</dt>
                <dd>
                  <RiskChip score={activeTxn.risk_score} />
                </dd>
              </div>
            </dl>
          </div>
        )}
      </ModalDialog>

      {/* Transfer & OTP Dialog */}
      <ModalDialog
        open={transferOpen}
        onClose={() => setTransferOpen(false)}
        kicker={pending ? 'STEP-UP VERIFICATION' : 'MOVE MONEY'}
        title={pending ? 'Confirm with OTP' : 'New transfer'}
        subtitle={
          pending
            ? 'Enter your one-time verification code to complete this transfer.'
            : 'Send funds instantly. High-value transfers of ₹2,00,000+ may require manager review.'
        }
      >
        {pending ? (
          <form onSubmit={confirmOtp} className="space-y-4">
            <div className="rounded-xl border border-accent-amber/30 bg-accent-amber-soft p-3.5 text-xs text-accent-amber">
              Funds are held until OTP verification completes. Verification code:{' '}
              <strong className="font-mono">123456</strong>.
            </div>
            <div>
              <label htmlFor={otpId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                One-time verification code
              </label>
              <Input
                id={otpId}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                maxLength={8}
                autoFocus
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Verifying…' : 'Confirm transfer'}
              <Check className="h-4 w-4" />
            </Button>
          </form>
        ) : (
          <form onSubmit={submitTransfer} className="space-y-4">
            <div>
              <label htmlFor={fromAccId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                From account
              </label>
              <Select id={fromAccId} value={selected?.id ?? ''} onChange={(e) => setSelectedId(e.target.value)}>
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.account_type.replace(/^\w/, (c) => c.toUpperCase())} ·{' '}
                    {masked(account.number)} ·{' '}
                    {showBalances ? money(account.available_paise) : '••••••'}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor={destId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                To account number
              </label>
              <Input
                id={destId}
                list="payee-numbers"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="12-digit account number"
                autoFocus
                required
              />
              <datalist id="payee-numbers">
                {payees.map((payee) => (
                  <option key={payee.id} value={payee.account_number}>
                    {payee.name}
                  </option>
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor={amountId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Amount (INR)
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-mono text-sm text-muted">
                  ₹
                </span>
                <Input
                  id={amountId}
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="pl-8 font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor={narrationId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Narration
              </label>
              <Input
                id={narrationId}
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                maxLength={240}
                placeholder="What is this transfer for?"
              />
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2.5 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 text-brand-text shrink-0" />
              <span>Real-time transfer protection enabled.</span>
            </div>

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Submitting…' : 'Review & transfer'}
              <ArrowLeftRight className="h-4 w-4" />
            </Button>
          </form>
        )}
      </ModalDialog>

      {/* Scan & Pay QR Modal */}
      <QrScannerModal
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        accounts={accounts}
        defaultAccountId={selected?.id}
        onCompleted={async (result) => {
          await afterSuccess(result)
        }}
      />

      {/* Dynamic Receive Payment QR Modal */}
      <ModalDialog
        open={receiveQrOpen}
        onClose={() => setReceiveQrOpen(false)}
        kicker="PROFILE UPI HANDLE"
        title="Receive payment QR"
        subtitle="Share your profile-linked QR or customize an optional payment request amount."
      >
        <div className="space-y-4">
          {receiveQrProfiles.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {receiveQrProfiles.map((profile) => (
                <button
                  key={profile.account_id}
                  type="button"
                  onClick={() => setReceiveQrAccountId(profile.account_id)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                    profile.account_id === activeReceiveQr?.account_id
                      ? 'bg-brand text-white'
                      : 'border border-line bg-surface-2 text-ink-2 hover:border-brand/50'
                  }`}
                >
                  {profile.account_type} · ••{profile.account_number.slice(-4)}
                </button>
              ))}
            </div>
          )}

          {receiveQrLoading && !activeReceiveQr ? (
            <p className="py-8 text-center text-sm text-muted">Generating profile QR…</p>
          ) : activeReceiveQr ? (
            <div className="flex flex-col items-center gap-4">
              <QrCodeBox
                value={activeReceiveQr.upi_uri}
                label={`${activeReceiveQr.holder_name} (${activeReceiveQr.account_type})`}
                caption={activeReceiveQr.upi_id}
                size={192}
                allowDownload
                downloadFilename={`dbi-upi-${activeReceiveQr.account_number.slice(-4)}.png`}
              />

              <div className="w-full flex items-center gap-2 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                <span className="min-w-0 flex-1 truncate font-mono text-xs font-semibold text-ink">
                  {activeReceiveQr.upi_id}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={async () => {
                    await navigator.clipboard.writeText(activeReceiveQr.upi_id)
                    setCopiedUpi(true)
                    window.setTimeout(() => setCopiedUpi(false), 1800)
                  }}
                >
                  {copiedUpi ? (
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
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-line pt-4">
            <div>
              <label htmlFor={receiveAmountId} className="mb-1 block text-xs font-semibold text-ink-2">
                Request amount (optional INR)
              </label>
              <Input
                id={receiveAmountId}
                type="number"
                min="1"
                step="0.01"
                value={receiveAmount}
                onChange={(e) => setReceiveAmount(e.target.value)}
                placeholder="Any amount"
                className="font-mono"
              />
            </div>
            <div>
              <label htmlFor={receiveNoteId} className="mb-1 block text-xs font-semibold text-ink-2">
                Request note (optional)
              </label>
              <Input
                id={receiveNoteId}
                value={receiveNote}
                onChange={(e) => setReceiveNote(e.target.value)}
                maxLength={120}
                placeholder="Dinner split, rent…"
              />
            </div>
          </div>
        </div>
      </ModalDialog>
    </div>
  )
}

import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  Check,
  ReceiptText,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { SearchBar } from '../components/ui/SearchBar'
import { StatusPill } from '../components/ui/StatusPill'
import { compactMoney, fmtDateTime, masked, money, rupeeToPaise } from '../lib'
import type { Account, StatementRow, TransferResponse } from '../types'

const QUICK_AMOUNTS = ['5000', '25000', '50000']

export default function Teller() {
  const [query, setQuery] = useState('')
  const [branchAccounts, setBranchAccounts] = useState<Account[]>([])
  const [results, setResults] = useState<Account[]>([])
  const [selected, setSelected] = useState<Account | null>(null)
  const [action, setAction] = useState<'deposit' | 'withdraw'>('deposit')
  const [amount, setAmount] = useState('')
  const [narration, setNarration] = useState('')
  const [result, setResult] = useState<TransferResponse | null>(null)
  const [statementOpen, setStatementOpen] = useState(false)
  const [statementRows, setStatementRows] = useState<StatementRow[]>([])
  const [statementLoading, setStatementLoading] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const searchId = useId()
  const amountId = useId()
  const narrationId = useId()

  useEffect(() => {
    api
      .accounts()
      .then((list) => {
        setBranchAccounts(list)
        setResults(list)
        setSelected((curr) => curr ?? list[0] ?? null)
      })
      .catch((reason: Error) => setError(reason.message))
  }, [])

  async function search() {
    setError('')
    const q = query.trim()
    if (q.length < 2) {
      setResults(branchAccounts)
      return
    }
    try {
      setResults(await api.tellerSearch(q))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Search failed')
    }
  }

  async function openStatement() {
    if (!selected) return
    setStatementOpen(true)
    setStatementLoading(true)
    setError('')
    try {
      setStatementRows(await api.statement(selected.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load account statement')
    } finally {
      setStatementLoading(false)
    }
  }

  function reset() {
    setAmount('')
    setNarration('')
    setResult(null)
    setError('')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!selected) return
    const paise = rupeeToPaise(amount)
    if (!Number.isFinite(paise) || paise <= 0) {
      setError('Enter a valid amount')
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = {
        account_number: selected.number,
        amount_paise: paise,
        narration: narration.trim() || `Cash ${action}`,
      }
      const key = crypto.randomUUID()
      const response =
        action === 'deposit' ? await api.deposit(payload, key) : await api.withdraw(payload, key)
      setResult(response)
      setAmount('')
      setNarration('')
      const refreshedAll = await api.accounts().catch(() => branchAccounts)
      setBranchAccounts(refreshedAll)
      const q = query.trim()
      const refreshed = q.length >= 2 ? await api.tellerSearch(q) : refreshedAll
      setResults(refreshed)
      const updatedSel = refreshed.find((a) => a.id === selected.id)
      if (updatedSel) setSelected(updatedSel)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Cash transaction failed')
    } finally {
      setBusy(false)
    }
  }

  const branchLiquidity = branchAccounts.reduce((sum, a) => sum + a.balance_paise, 0)
  const restrictedCount = branchAccounts.filter((a) => a.status !== 'active').length

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Branch Cash Desk"
        title="Teller Counter"
        subtitle="Browse branch customers, inspect live statements, and post cash deposits or withdrawals (₹50,000+ escalates to manager)."
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

      {/* Branch Overview Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Branch Accounts
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
              {branchAccounts.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-text">
              Branch Cash Pool
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-brand-text tabular-nums">
              {compactMoney(branchLiquidity)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-amber">
              Frozen / Restricted
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
              {restrictedCount}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Branch customer directory</CardTitle>
          <CardDescription>
            Select any branch customer below or filter by name or account number.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <SearchBar
            id={searchId}
            value={query}
            onChange={(val) => {
              setQuery(val)
              if (!val.trim()) setResults(branchAccounts)
            }}
            onSubmit={() => void search()}
            onClear={() => {
              setQuery('')
              setResults(branchAccounts)
            }}
            placeholder="Filter by customer name or account number (min 2 chars)"
            ariaLabel="Search branch customer"
            minLength={2}
          />

          {results.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((account) => {
                const isSelected = selected?.id === account.id
                return (
                  <button
                    key={account.id}
                    type="button"
                    onClick={() => {
                      setSelected(account)
                      setResult(null)
                    }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                      isSelected
                        ? 'border-brand bg-brand-soft/60 ring-2 ring-brand/25'
                        : 'border-line bg-surface-2/60 hover:border-brand/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ink">{account.holder_name}</p>
                      <p className="mt-0.5 font-mono text-xs text-muted">
                        {masked(account.number)} · {account.account_type}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <StatusPill status={account.status} />
                      <strong className="mt-1 block font-mono text-xs font-bold text-ink tabular-nums">
                        {money(account.available_paise)}
                      </strong>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.3fr] items-start">
          <Card>
            <CardHeader>
              <CardTitle>{selected.holder_name}</CardTitle>
              <CardDescription className="font-mono">
                {masked(selected.number)} · KYC {selected.kyc_tier}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-2xl border border-line bg-surface-2/70 p-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">Ledger balance</span>
                <strong className="font-mono text-base font-bold text-ink tabular-nums">
                  {money(selected.balance_paise)}
                </strong>
              </div>
              <div className="rounded-2xl border border-line bg-surface-2/70 p-4 flex items-center justify-between">
                <span className="text-xs font-semibold text-muted">Available balance</span>
                <strong className="font-mono text-base font-bold text-brand-text tabular-nums">
                  {money(selected.available_paise)}
                </strong>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted">Status</span>
                <StatusPill status={selected.status} />
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => void openStatement()}
                >
                  <ReceiptText className="h-3.5 w-3.5" />
                  Statement
                </Button>
                <Link to={`/insights?account=${selected.id}`} className="flex-1">
                  <Button type="button" size="sm" variant="secondary" className="w-full">
                    <Sparkles className="h-3.5 w-3.5" />
                    Insights
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="inline-flex rounded-xl border border-line bg-surface-2 p-1 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setAction('deposit')}
                  className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    action === 'deposit' ? 'bg-brand text-brand-ink shadow-soft' : 'text-ink-2'
                  }`}
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" /> Deposit
                </button>
                <button
                  type="button"
                  onClick={() => setAction('withdraw')}
                  className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                    action === 'withdraw' ? 'bg-brand text-brand-ink shadow-soft' : 'text-ink-2'
                  }`}
                >
                  <ArrowUpFromLine className="h-3.5 w-3.5" /> Withdraw
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={submit} className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor={amountId} className="text-xs font-semibold text-ink-2">
                      Amount (INR)
                    </label>
                    <div className="flex gap-1.5">
                      {QUICK_AMOUNTS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setAmount(val)}
                          className="rounded-lg border border-line bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-2 hover:border-brand"
                        >
                          ₹{Number(val).toLocaleString('en-IN')}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Input
                    id={amountId}
                    type="number"
                    min="1"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="font-mono tabular-nums"
                    required
                  />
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
                    placeholder={`Cash ${action}`}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Button type="submit" className="flex-1" disabled={busy || selected.status !== 'active'}>
                    <Banknote className="h-4 w-4" />
                    {busy ? 'Posting…' : `Post ${action}`}
                  </Button>
                  <Button type="button" variant="outline" onClick={reset}>
                    Clear
                  </Button>
                </div>

                <p className="flex items-center gap-2 text-xs text-muted pt-1">
                  <ShieldCheck className="h-4 w-4 text-brand-text shrink-0" />
                  Teller actions are audited with your identity, branch scope, and request ID.
                </p>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {result && (
        <Card className="border-brand/40 bg-brand-soft/40">
          <CardContent className="flex items-center gap-4 p-5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-brand-ink">
              <Check className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{result.message}</p>
              <p className="text-xs text-ink-2">
                Transaction <span className="font-mono">{result.transaction_id.slice(0, 8)}…</span>
                {result.approval_id ? ' · queued for manager approval' : ''}
              </p>
            </div>
            <StatusPill status={result.status} />
          </CardContent>
        </Card>
      )}

      <ModalDialog
        open={statementOpen}
        onClose={() => setStatementOpen(false)}
        variant="drawer"
        kicker="BRANCH COUNTER STATEMENT"
        title={selected?.holder_name ?? 'Account Statement'}
        subtitle={selected ? `${masked(selected.number)} · ${selected.account_type}` : undefined}
      >
        {statementLoading ? (
          <p className="py-8 text-center text-sm text-muted">Loading statement entries…</p>
        ) : statementRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No posted entries yet.</p>
        ) : (
          <div className="space-y-2.5">
            {statementRows.slice(0, 25).map((row) => (
              <div
                key={`${row.id}-${row.direction}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{row.narration}</p>
                  <p className="text-[11px] text-muted">{fmtDateTime(row.created_at)}</p>
                </div>
                <div className="text-right shrink-0">
                  <strong
                    className={`font-mono tabular-nums ${
                      row.direction === 'C' ? 'text-accent-cyan' : 'text-ink'
                    }`}
                  >
                    {row.direction === 'C' ? '+' : '−'}
                    {money(row.amount_paise)}
                  </strong>
                  <p className="font-mono text-[10px] text-muted">
                    Bal {money(row.running_balance_paise)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  )
}

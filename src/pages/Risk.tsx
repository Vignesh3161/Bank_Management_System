import { useEffect, useId, useState, type FormEvent } from 'react'
import { Activity, Ban, CheckCircle2, ClipboardCheck, Gauge, RotateCcw, ShieldAlert } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { RiskChip, StatusPill } from '../components/ui/StatusPill'
import { detailNumber, fmtDateTime, money } from '../lib'
import type { Account, EodRun, HighRisk, Reconciliation } from '../types'

export default function Risk() {
  const { user } = useAuth()
  const [rows, setRows] = useState<HighRisk[]>([])
  const [minScore, setMinScore] = useState(40)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountId, setAccountId] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)
  const [accountNotice, setAccountNotice] = useState('')

  const [reconciliation, setReconciliation] = useState<Reconciliation | null>(null)
  const [eodRuns, setEodRuns] = useState<EodRun[]>([])
  const [eodBusy, setEodBusy] = useState(false)

  const [reversalTarget, setReversalTarget] = useState<HighRisk | null>(null)
  const [reversalReason, setReversalReason] = useState('')
  const [reversingId, setReversingId] = useState<string | null>(null)

  const minScoreId = useId()
  const accountSelectId = useId()
  const reasonId = useId()

  async function refresh(threshold = minScore) {
    setLoading(true)
    setError('')
    try {
      setRows(await api.highRisk(threshold))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load risk data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh(minScore)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minScore])

  useEffect(() => {
    if (!user || user.role === 'auditor') return
    api
      .accounts()
      .then((next) => {
        setAccounts(next)
        setAccountId((current) => current || next[0]?.id || '')
      })
      .catch((reason: Error) => setError(reason.message))
  }, [user])

  useEffect(() => {
    if (!user || (user.role !== 'compliance' && user.role !== 'auditor')) return
    Promise.all([
      api.opsReconciliation().catch(() => null),
      api.opsEodRuns(5).catch(() => []),
    ]).then(([recon, runs]) => {
      setReconciliation(recon)
      setEodRuns(runs)
    })
  }, [user])

  async function runComplianceEod() {
    setEodBusy(true)
    setError('')
    try {
      const run = await api.opsRunEod()
      setNotice(`EOD ${run.business_date} completed: ${run.status}.`)
      setEodRuns(await api.opsEodRuns(5))
      setReconciliation(await api.opsReconciliation())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not run EOD reconciliation')
    } finally {
      setEodBusy(false)
    }
  }

  const selectedAccount = accounts.find((account) => account.id === accountId) ?? accounts[0]

  async function toggleAccount() {
    if (!selectedAccount) return
    const nextStatus = selectedAccount.status === 'active' ? 'frozen' : 'active'
    if (
      nextStatus === 'frozen' &&
      !window.confirm(`Freeze account ${selectedAccount.number}? New debits will be blocked.`)
    ) {
      return
    }
    setAccountBusy(true)
    setError('')
    try {
      const updated = await api.updateAccountStatus(selectedAccount.id, nextStatus)
      setAccounts((current) =>
        current.map((account) => (account.id === updated.id ? updated : account)),
      )
      setAccountNotice(
        `${updated.account_type} ${updated.number.slice(-4)} is now ${updated.status}.`,
      )
      window.setTimeout(() => setAccountNotice(''), 5000)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update account status')
    } finally {
      setAccountBusy(false)
    }
  }

  async function confirmReversal(event: FormEvent) {
    event.preventDefault()
    if (!reversalTarget || reversalReason.trim().length < 3) return
    setReversingId(reversalTarget.transaction_id)
    setError('')
    try {
      const key = `reverse-${reversalTarget.transaction_id.slice(0, 8)}-${Date.now()}`
      const result = await api.reverseTransfer(
        reversalTarget.transaction_id,
        reversalReason.trim(),
        key,
      )
      setNotice(
        `Reversal ${result.transaction_id.slice(0, 8)}… posted for ${reversalTarget.transaction_id.slice(0, 8)}…`,
      )
      setReversalTarget(null)
      setReversalReason('')
      window.setTimeout(() => setNotice(''), 6000)
      await refresh(minScore)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reverse transaction')
    } finally {
      setReversingId(null)
    }
  }

  const held = rows.filter((row) => row.action === 'hold').length
  const stepped = rows.filter((row) => row.action === 'step_up').length
  const highest = rows.reduce((max, row) => Math.max(max, row.score), 0)

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Transaction Risk & Controls"
        title="Risk Monitor"
        subtitle="Real-time risk monitoring flags unusual transfers, explains alerts, and supports reversals."
        actions={
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-surface pl-3 pr-1.5 py-1 shadow-soft">
            <label
              htmlFor={minScoreId}
              className="whitespace-nowrap text-xs font-semibold text-ink-2"
            >
              Min score
            </label>
            <Select
              id={minScoreId}
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              selectSize="sm"
              wrapperClassName="w-24"
            >
              {[0, 20, 40, 50, 70].map((value) => (
                <option key={value} value={value}>
                  {value}+
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {/* 4 KPI Tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="overflow-hidden border-t-2 border-t-brand bg-gradient-to-br from-[#fff5f0] via-white to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
              <span>Flagged</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <Activity className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {rows.length}
            </p>
            <p className="mt-1 text-xs text-muted">Score ≥ {minScore}</p>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-t-2 border-t-accent-rose bg-gradient-to-br from-[#fff7ed] via-white to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
              <span>Held</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-rose-soft text-accent-rose">
                <ShieldAlert className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {held}
            </p>
            <p className="mt-1 text-xs text-muted">Queued for approval</p>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-t-2 border-t-accent-amber bg-gradient-to-br from-[#fffbeb] via-white to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
              <span>Step-Up</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-amber-soft text-accent-amber">
                <Gauge className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {stepped}
            </p>
            <p className="mt-1 text-xs text-muted">OTP confirmation</p>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-t-2 border-t-accent-cyan bg-gradient-to-br from-[#f0f9ff] via-white to-white">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted">
              <span>Highest</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-cyan-soft text-accent-cyan">
                <Gauge className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {highest}
            </p>
            <p className="mt-1 text-xs text-muted">Out of 100</p>
          </CardContent>
        </Card>
      </div>

      {/* Account Controls */}
      {user && (user.role === 'manager' || user.role === 'compliance') && (
        <Card>
          <CardHeader>
            <CardTitle>Freeze or reactivate an account</CardTitle>
            <CardDescription>Status transitions are audited and block new debits immediately.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1 min-w-0">
                <label
                  htmlFor={accountSelectId}
                  className="mb-1.5 block text-xs font-semibold text-ink-2"
                >
                  Account
                </label>
                <Select
                  id={accountSelectId}
                  value={selectedAccount?.id ?? ''}
                  onChange={(e) => setAccountId(e.target.value)}
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.holder_name} · {account.account_type.replace(/^\w/, (c) => c.toUpperCase())} ·{' '}
                      {account.number.slice(-4)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex h-11 shrink-0 items-center gap-2.5">
                {selectedAccount && <StatusPill status={selectedAccount.status} />}
                <Button
                  variant={selectedAccount?.status === 'active' ? 'destructive' : 'default'}
                  onClick={toggleAccount}
                  disabled={accountBusy || !selectedAccount}
                >
                {selectedAccount?.status === 'active' ? (
                  <Ban className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {accountBusy
                  ? 'Updating…'
                  : selectedAccount?.status === 'active'
                    ? 'Freeze account'
                    : 'Reactivate account'}
                </Button>
              </div>
            </div>
            <AlertBanner
              tone="success"
              message={accountNotice}
              onDismiss={() => setAccountNotice('')}
            />
          </CardContent>
        </Card>
      )}

      {/* Compliance & Auditor Trial Balance & EOD Control */}
      {user && (user.role === 'compliance' || user.role === 'auditor') && reconciliation && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-accent-cyan" />
                Trial Balance &amp; EOD Reconciliation
              </CardTitle>
              <CardDescription>
                Cross-check posted debit/credit parity and end-of-day batch runs ({reconciliation.business_date}).
              </CardDescription>
            </div>
            {user.role === 'compliance' && (
              <Button size="sm" onClick={() => void runComplianceEod()} disabled={eodBusy}>
                {eodBusy ? 'Running EOD…' : 'Run EOD check'}
              </Button>
            )}
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
            <div className="rounded-xl border border-line bg-surface-2/70 p-3">
              <span className="block text-[10px] font-bold uppercase text-muted">Status</span>
              <strong className="mt-1 inline-block">
                <StatusPill status={reconciliation.status} />
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/70 p-3">
              <span className="block text-[10px] font-bold uppercase text-muted">Debits = Credits</span>
              <strong className="mt-1 block font-mono text-ink tabular-nums">
                {money(detailNumber(reconciliation.details, 'debits_paise', 'trial_balance'))}
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/70 p-3">
              <span className="block text-[10px] font-bold uppercase text-muted">Variance</span>
              <strong className="mt-1 block font-mono text-ink tabular-nums">
                {money(detailNumber(reconciliation.details, 'difference_paise', 'trial_balance'))}
              </strong>
            </div>
            <div className="rounded-xl border border-line bg-surface-2/70 p-3">
              <span className="block text-[10px] font-bold uppercase text-muted">Recent EOD Runs</span>
              <strong className="mt-1 block font-mono text-ink tabular-nums">
                {eodRuns.length} recorded
              </strong>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Flagged Transactions */}
      {loading ? (
        <p className="py-8 text-center text-sm text-muted">Scoring transactions…</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<ShieldAlert className="h-5 w-5" />}
          title="No flagged transactions"
          description="Nothing above the selected minimum risk score threshold."
        />
      ) : (
        <div className="grid gap-4">
          {rows.map((row) => (
            <Card key={row.transaction_id}>
              <CardContent className="p-5 flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="flex sm:flex-col items-center gap-2 sm:w-20 shrink-0 rounded-2xl border border-line bg-surface-2 p-3 text-center">
                  <RiskChip score={row.score} />
                  <span className="text-[11px] font-semibold uppercase text-muted">
                    {row.action.replaceAll('_', ' ')}
                  </span>
                </div>
                <div className="flex-1 min-w-0 space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-ink">
                      {row.narration || 'Transfer'}
                    </h3>
                    <strong className="font-mono text-base font-extrabold text-ink tabular-nums">
                      {money(row.amount_paise)}
                    </strong>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                    <StatusPill status={row.status} />
                    <span>{fmtDateTime(row.created_at)}</span>
                    <span className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-[11px]">
                      {row.model_version}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {row.top_factors.length === 0 ? (
                      <span className="rounded-lg bg-surface-2 px-2.5 py-1 text-xs text-muted">
                        No dominant factors
                      </span>
                    ) : (
                      row.top_factors.map((factor) => (
                        <span
                          key={factor.key}
                          className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-xs text-ink-2"
                        >
                          {factor.label}{' '}
                          <strong className="font-mono text-accent-coral">+{factor.weight}</strong>
                        </span>
                      ))
                    )}
                  </div>
                  {user &&
                    (user.role === 'manager' || user.role === 'compliance') &&
                    row.status === 'posted' && (
                      <div className="pt-1">
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={reversingId === row.transaction_id}
                          onClick={() => {
                            setReversalReason('')
                            setReversalTarget(row)
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {reversingId === row.transaction_id ? 'Reversing…' : 'Post reversal'}
                        </Button>
                      </div>
                    )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Reversal Modal */}
      <ModalDialog
        open={Boolean(reversalTarget)}
        onClose={() => setReversalTarget(null)}
        kicker="TRANSACTION REVERSAL"
        title="Reverse posted transaction"
        subtitle={
          reversalTarget
            ? `${reversalTarget.narration} · ${money(reversalTarget.amount_paise)}`
            : undefined
        }
      >
        <form onSubmit={confirmReversal} className="space-y-4">
          <p className="text-xs text-muted">
            Reversals preserve ledger integrity by posting an offsetting entry and logging the review.
          </p>
          <div>
            <label htmlFor={reasonId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              Reversal reason
            </label>
            <Input
              id={reasonId}
              value={reversalReason}
              onChange={(e) => setReversalReason(e.target.value)}
              minLength={3}
              maxLength={240}
              placeholder="e.g. Unauthorized transfer confirmed by compliance"
              autoFocus
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReversalTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={Boolean(reversingId) || reversalReason.trim().length < 3}
            >
              {reversingId ? 'Posting…' : 'Confirm reversal'}
            </Button>
          </div>
        </form>
      </ModalDialog>
    </div>
  )
}

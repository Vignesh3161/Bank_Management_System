import { useEffect, useState } from 'react'
import { Activity, Check, Clock3, ListChecks, ShieldAlert, X } from 'lucide-react'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { RiskChip, StatusPill } from '../components/ui/StatusPill'
import { compactMoney, fmtDateTime, money } from '../lib'
import type { Approval, BankTransaction } from '../types'

const STATUS_TABS = ['pending', 'approved', 'rejected', 'all'] as const

export default function Approvals({ readOnly = false }: { readOnly?: boolean }) {
  const [items, setItems] = useState<Approval[]>([])
  const [status, setStatus] = useState<string>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [inspectItem, setInspectItem] = useState<Approval | null>(null)
  const [inspectTxns, setInspectTxns] = useState<BankTransaction[]>([])
  const [inspectLoading, setInspectLoading] = useState(false)

  async function refresh(nextStatus = status) {
    setLoading(true)
    setError('')
    try {
      setItems(await api.approvals(nextStatus))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load approvals')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh(status)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  async function decide(item: Approval, decision: 'approve' | 'reject') {
    setBusyId(item.id)
    setError('')
    try {
      await api.decide(
        item.id,
        decision,
        reasons[item.id]?.trim() || (decision === 'approve' ? 'Verified' : 'Rejected'),
      )
      setNotice(
        decision === 'approve'
          ? 'Transaction approved and posted.'
          : 'Transaction rejected; hold released.',
      )
      window.setTimeout(() => setNotice(''), 4000)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Decision failed')
    } finally {
      setBusyId(null)
    }
  }

  async function openAccountActivity(item: Approval) {
    const accountId = item.source_account_id || item.destination_account_id
    if (!accountId) return
    setInspectItem(item)
    setInspectTxns([])
    setInspectLoading(true)
    try {
      setInspectTxns(await api.transactions(accountId, 15))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load account activity')
    } finally {
      setInspectLoading(false)
    }
  }

  const totalVolume = items.reduce((sum, item) => sum + item.amount_paise, 0)
  const highRiskCount = items.filter((item) => (item.risk_score ?? 0) >= 40).length

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Transfer Approvals"
        title={readOnly ? 'Approval History' : 'Approval Queue'}
        subtitle={
          readOnly
            ? 'Read-only view of approval decisions, fraud factors, and audit trail.'
            : 'High-value and high-risk items queue here. Requesters can never approve their own transaction.'
        }
        actions={
          <div className="inline-flex rounded-xl border border-line bg-surface p-1">
            {STATUS_TABS.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setStatus(value)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  status === value
                    ? 'bg-brand text-brand-ink shadow-soft'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
              Queue Items ({status})
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
              {items.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-brand-text">
              Total Value
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-brand-text tabular-nums">
              {compactMoney(totalVolume)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-accent-amber">
              Elevated Risk (40+)
            </span>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
              {highRiskCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted">Loading approvals…</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-5 w-5" />}
          title={`Nothing ${status === 'all' ? 'recorded' : status}`}
          description="The approval queue is clear for this filter."
        />
      ) : (
        <div className="grid gap-4">
          {items.map((item) => (
            <Card key={item.id}>
              <CardContent className="p-5 space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-amber-soft text-accent-amber">
                      <ShieldAlert className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">
                        {item.narration || 'Transaction'}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          Requested by{' '}
                          <strong className="text-ink">
                            {item.requested_by_name ?? item.requested_by.slice(0, 8)}
                          </strong>
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock3 className="h-3.5 w-3.5" />
                          {fmtDateTime(item.created_at)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          Risk <RiskChip score={item.risk_score} />
                        </span>
                        <StatusPill status={item.status} />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(item.source_account_id || item.destination_account_id) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void openAccountActivity(item)}
                      >
                        <Activity className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    )}
                    <p className="font-display text-xl font-extrabold text-ink tabular-nums">
                      {money(item.amount_paise)}
                    </p>
                  </div>
                </div>

                {item.top_factors.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {item.top_factors.slice(0, 4).map((factor) => (
                      <span
                        key={factor.key}
                        className="rounded-lg border border-line bg-surface-2 px-2.5 py-1 text-xs text-ink-2"
                      >
                        {factor.label}{' '}
                        <strong className="font-mono text-accent-amber">+{factor.weight}</strong>
                      </span>
                    ))}
                  </div>
                )}

                {item.status === 'pending' && !readOnly ? (
                  <div className="flex flex-col gap-2.5 border-t border-line pt-4 sm:flex-row sm:items-center">
                    <Input
                      value={reasons[item.id] ?? ''}
                      onChange={(e) =>
                        setReasons((curr) => ({ ...curr, [item.id]: e.target.value }))
                      }
                      placeholder="Decision note (optional)"
                      maxLength={200}
                      aria-label={`Decision note for ${item.narration}`}
                      className="flex-1"
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => decide(item, 'approve')}
                      >
                        <Check className="h-4 w-4" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyId === item.id}
                        onClick={() => decide(item, 'reject')}
                      >
                        <X className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="border-t border-line pt-3 text-xs text-muted">
                    {item.reason ? `Note: ${item.reason}` : 'No decision note.'}
                    {item.decided_at ? ` · Decided ${fmtDateTime(item.decided_at)}` : ''}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ModalDialog
        open={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        variant="drawer"
        kicker="ACCOUNT CONTEXT"
        title={inspectItem?.narration || 'Recent Account Activity'}
        subtitle={inspectItem ? `Item amount ${money(inspectItem.amount_paise)}` : undefined}
      >
        {inspectLoading ? (
          <p className="py-8 text-center text-sm text-muted">Loading recent transactions…</p>
        ) : inspectTxns.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No recent transactions on this account.</p>
        ) : (
          <div className="space-y-2.5">
            {inspectTxns.map((txn) => (
              <div
                key={`${txn.id}-${txn.direction}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{txn.narration}</p>
                  <p className="text-[11px] text-muted">
                    {fmtDateTime(txn.created_at)} · <StatusPill status={txn.status} />
                  </p>
                </div>
                <strong
                  className={`font-mono tabular-nums shrink-0 ${
                    txn.direction === 'C' ? 'text-accent-cyan' : 'text-ink'
                  }`}
                >
                  {txn.direction === 'C' ? '+' : '−'}
                  {money(txn.amount_paise)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  )
}

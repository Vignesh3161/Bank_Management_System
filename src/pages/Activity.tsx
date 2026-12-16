import { useEffect, useId, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, CalendarDays, Download, QrCode, ReceiptText } from 'lucide-react'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { RiskChip, StatusPill } from '../components/ui/StatusPill'
import { fmtDateTime, money } from '../lib'
import type { Account, StatementRow } from '../types'

export default function Activity() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [rows, setRows] = useState<StatementRow[]>([])
  const [channelFilter, setChannelFilter] = useState<'all' | 'upi_qr' | 'transfer'>('all')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState('')

  const accSelectId = useId()
  const startId = useId()
  const endId = useId()
  const captionId = useId()

  useEffect(() => {
    api
      .accounts()
      .then((next) => {
        setAccounts(next)
        setSelectedId((current) => current || next[0]?.id || '')
      })
      .catch((reason: Error) => setError(reason.message))
  }, [])

  async function loadStatement() {
    if (!selectedId) return
    setLoading(true)
    setError('')
    try {
      const params = start ? new Date(`${start}T00:00:00`).toISOString() : undefined
      const paramsEnd = end ? new Date(`${end}T23:59:59`).toISOString() : undefined
      const result = await api.statement(selectedId, { start: params, end: paramsEnd })
      setRows(result)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load statement')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadStatement()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId])

  async function exportStatement() {
    if (!selectedId) return
    setExporting(true)
    setError('')
    try {
      const startIso = start ? new Date(`${start}T00:00:00`).toISOString() : undefined
      const endIso = end ? new Date(`${end}T23:59:59`).toISOString() : undefined
      const blob = await api.downloadStatement(selectedId, { start: startIso, end: endIso })
      const account = accounts.find((item) => item.id === selectedId)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `statement-${account?.number ?? 'account'}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export statement')
    } finally {
      setExporting(false)
    }
  }

  const filteredRows = rows.filter((row) => {
    if (channelFilter === 'upi_qr') return row.kind === 'upi_qr'
    if (channelFilter === 'transfer') return row.kind !== 'upi_qr'
    return true
  })

  const inflow = filteredRows
    .filter((row) => row.direction === 'C')
    .reduce((sum, row) => sum + row.amount_paise, 0)
  const outflow = filteredRows
    .filter((row) => row.direction === 'D')
    .reduce((sum, row) => sum + row.amount_paise, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Ledger Statement"
        title="Transactions"
        subtitle="Every posted movement with its running balance, category, and fraud score."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={exportStatement}
            disabled={exporting || !selectedId}
          >
            <Download className="h-4 w-4" />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </Button>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

      <Card>
        <CardContent className="p-5 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_auto] items-end">
            <div>
              <label htmlFor={accSelectId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Account
              </label>
              <Select
                id={accSelectId}
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.account_type.replace(/^\w/, (c) => c.toUpperCase())} ·{' '}
                    {account.number.slice(-4)} · {money(account.balance_paise)}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor={startId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                From date
              </label>
              <Input
                id={startId}
                type="date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor={endId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                To date
              </label>
              <Input
                id={endId}
                type="date"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </div>
            <Button onClick={loadStatement} variant="secondary">
              <CalendarDays className="h-4 w-4" />
              Apply
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex flex-wrap gap-1.5 rounded-xl border border-line bg-surface-2/60 p-1">
              {(
                [
                  { id: 'all', label: 'All channels' },
                  { id: 'upi_qr', label: 'UPI / QR' },
                  { id: 'transfer', label: 'Bank transfers' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChannelFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    channelFilter === tab.id
                      ? 'bg-surface text-ink shadow-soft'
                      : 'text-muted hover:text-ink'
                  }`}
                >
                  {tab.id === 'upi_qr' && <QrCode className="h-3.5 w-3.5 text-brand-text" />}
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted">
              Showing <strong className="font-mono text-ink">{filteredRows.length}</strong> entries
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-2xl border border-line bg-surface-2/70 px-4 py-3">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-ink-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <ArrowDownLeft className="h-4 w-4" />
                </span>
                Period Credits
              </span>
              <strong className="font-mono text-base font-bold text-brand-text tabular-nums">
                {money(inflow)}
              </strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-line bg-surface-2/70 px-4 py-3">
              <span className="flex items-center gap-2.5 text-xs font-semibold text-ink-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-coral-soft text-accent-coral">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
                Period Debits
              </span>
              <strong className="font-mono text-base font-bold text-ink tabular-nums">
                {money(outflow)}
              </strong>
            </div>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-muted">Loading statement…</p>
          ) : filteredRows.length === 0 ? (
            <EmptyState
              icon={<ReceiptText className="h-5 w-5" />}
              title="No entries in this view"
              description={
                rows.length === 0
                  ? 'Try expanding your start or end date range.'
                  : 'Try switching back to All channels.'
              }
            />
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={captionId}
              className="table-region rounded-2xl border border-line"
            >
              <table className="dbi-table text-left text-sm">
                <caption id={captionId} className="visually-hidden">
                  Account ledger statement
                </caption>
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Narration</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Risk</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredRows.map((row) => (
                    <tr key={row.id} className="hover:bg-surface-2/60">
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-muted">
                        {fmtDateTime(row.created_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-ink">{row.narration}</p>
                        <p className="text-xs text-muted">{row.category}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-ink-2">
                        {row.kind === 'upi_qr' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand-text">
                            <QrCode className="h-3 w-3" />
                            UPI / QR
                          </span>
                        ) : (
                          <span className="capitalize">{row.kind.replaceAll('_', ' ')}</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskChip score={row.risk_score} />
                      </td>
                      <td
                        className={`px-4 py-3.5 text-right font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                          row.direction === 'C' ? 'text-brand' : 'text-ink'
                        }`}
                      >
                        {row.direction === 'C' ? '+' : '−'}
                        {money(row.amount_paise)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-ink-2 tabular-nums whitespace-nowrap">
                        {money(row.running_balance_paise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

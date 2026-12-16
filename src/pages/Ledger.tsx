import { useEffect, useId, useState, type FormEvent } from 'react'
import { BookOpen, Plus } from 'lucide-react'
import { api } from '../api'
import { useOptionalAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusPill } from '../components/ui/StatusPill'
import { fmtDate, money } from '../lib'
import type { JournalEntryOut, LedgerAccountOut } from '../types'

const ACCOUNT_TYPE_TONE: Record<string, string> = {
  asset: 'bg-accent-cyan-soft text-accent-cyan',
  liability: 'bg-brand-soft text-brand-text',
  income: 'bg-accent-amber-soft text-accent-amber',
  expense: 'bg-accent-rose-soft text-accent-rose',
  equity: 'bg-accent-indigo-soft text-accent-indigo',
}

export default function Ledger() {
  const user = useOptionalAuth()?.user ?? null
  const canCreateGl = !user || user.role === 'admin'
  const [accounts, setAccounts] = useState<LedgerAccountOut[]>([])
  const [entries, setEntries] = useState<JournalEntryOut[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [createOpen, setCreateOpen] = useState(false)
  const [ledgerCode, setLedgerCode] = useState('')
  const [ledgerName, setLedgerName] = useState('')
  const [accountType, setAccountType] = useState('asset')
  const [creating, setCreating] = useState(false)

  const [activeEntry, setActiveEntry] = useState<JournalEntryOut | null>(null)

  const codeId = useId()
  const nameId = useId()
  const typeId = useId()
  const accCaptionId = useId()
  const jrnCaptionId = useId()

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [accRes, entryRes] = await Promise.all([
        api.ledgerAccounts(),
        api.journalEntries(50).catch(() => [] as JournalEntryOut[]),
      ])
      setAccounts(accRes)
      setEntries(entryRes)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load ledger data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  async function createAccount(event: FormEvent) {
    event.preventDefault()
    setCreating(true)
    setError('')
    try {
      const created = await api.createLedgerAccount({
        ledger_code: ledgerCode.trim(),
        ledger_name: ledgerName.trim(),
        account_type: accountType,
      })
      setAccounts((prev) => [...prev, created])
      setCreateOpen(false)
      setLedgerCode('')
      setLedgerName('')
      setNotice(`GL account ${created.ledger_code} created.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create GL account')
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Accounting Core"
        title="General Ledger"
        subtitle={
          canCreateGl
            ? 'Chart of accounts and real-time journal postings.'
            : 'Read-only inspection of chart of accounts and posted journal entries.'
        }
        actions={
          canCreateGl ? (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              New GL account
            </Button>
          ) : undefined
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <Card className="overflow-hidden xl:col-span-5">
          <CardHeader>
            <CardTitle id={accCaptionId}>Chart of Accounts</CardTitle>
            <CardDescription>{accounts.length} configured GL accounts</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted">Loading chart of accounts…</p>
            ) : accounts.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No ledger accounts found"
                description="Create your first chart-of-accounts entry to post journal lines."
              />
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby={accCaptionId}
                className="table-region rounded-2xl border border-line"
              >
                <table className="dbi-table text-left text-sm">
                  <thead>
                    <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Currency</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {accounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-surface-2/60">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-ink">
                          {acc.ledger_code}
                        </td>
                        <td className="px-4 py-3 font-semibold text-ink">{acc.ledger_name}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                              ACCOUNT_TYPE_TONE[acc.account_type.toLowerCase()] ??
                              'bg-surface-2 text-ink-2'
                            }`}
                          >
                            {acc.account_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted">{acc.currency}</td>
                        <td className="px-4 py-3">
                          <StatusPill status={acc.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="overflow-hidden xl:col-span-7">
          <CardHeader>
            <CardTitle id={jrnCaptionId}>Journal Entries</CardTitle>
            <CardDescription>Posted journal batches (click any entry to inspect lines)</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted">Loading journal entries…</p>
            ) : entries.length === 0 ? (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="No journal entries found"
                description="Posted accounting journal entries will appear here once recorded."
              />
            ) : (
              <div
                tabIndex={0}
                role="region"
                aria-labelledby={jrnCaptionId}
                className="table-region rounded-2xl border border-line"
              >
                <table className="dbi-table text-left text-sm">
                  <thead>
                    <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Reference</th>
                      <th className="px-4 py-3">Transaction</th>
                      <th className="px-4 py-3">Posting Date</th>
                      <th className="px-4 py-3 text-right">Debit</th>
                      <th className="px-4 py-3 text-right">Credit</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {entries.map((entry) => {
                      const totalDebit = entry.lines.reduce((s, l) => s + l.debit_amount, 0)
                      const totalCredit = entry.lines.reduce((s, l) => s + l.credit_amount, 0)
                      return (
                        <tr
                          key={entry.id}
                          onClick={() => setActiveEntry(entry)}
                          className="cursor-pointer hover:bg-surface-2/60"
                        >
                          <td className="px-4 py-3 font-mono text-xs font-bold text-ink">
                            {entry.journal_reference}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-muted">
                            {entry.transaction_id.slice(0, 8)}…
                          </td>
                          <td className="px-4 py-3 text-xs text-muted">
                            {fmtDate(entry.posting_date)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                            {money(totalDebit)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                            {money(totalCredit)}
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill status={entry.status} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create GL Account Modal */}
      <ModalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        kicker="CHART OF ACCOUNTS"
        title="New GL account"
      >
        <form onSubmit={createAccount} className="space-y-4">
          <div>
            <label htmlFor={codeId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              Ledger code
            </label>
            <Input
              id={codeId}
              value={ledgerCode}
              onChange={(e) => setLedgerCode(e.target.value)}
              placeholder="e.g. 1010"
              required
              autoFocus
            />
          </div>
          <div>
            <label htmlFor={nameId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              Ledger name
            </label>
            <Input
              id={nameId}
              value={ledgerName}
              onChange={(e) => setLedgerName(e.target.value)}
              placeholder="e.g. Cash & Nostro Settlement"
              required
            />
          </div>
          <div>
            <label htmlFor={typeId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              Account type
            </label>
            <Select id={typeId} value={accountType} onChange={(e) => setAccountType(e.target.value)}>
              <option value="asset">Asset</option>
              <option value="liability">Liability</option>
              <option value="equity">Equity</option>
              <option value="income">Income</option>
              <option value="expense">Expense</option>
            </Select>
          </div>
          <Button type="submit" className="w-full" disabled={creating}>
            {creating ? 'Creating…' : 'Create GL account'}
          </Button>
        </form>
      </ModalDialog>

      {/* Journal Lines Drawer */}
      <ModalDialog
        open={Boolean(activeEntry)}
        onClose={() => setActiveEntry(null)}
        variant="drawer"
        kicker="JOURNAL ENTRY"
        title={activeEntry?.journal_reference ?? 'Journal Lines'}
        subtitle={activeEntry ? `Posting date ${fmtDate(activeEntry.posting_date)}` : undefined}
      >
        {activeEntry && (
          <div className="space-y-3">
            {activeEntry.lines.map((line) => (
              <div
                key={line.id}
                className="flex items-center justify-between rounded-xl border border-line bg-surface-2/60 p-3.5 text-xs"
              >
                <div>
                  <span className="font-mono text-ink font-semibold">
                    GL {line.ledger_account_id.slice(0, 8)}…
                  </span>
                  <span className="block text-muted">{line.currency}</span>
                </div>
                <div className="text-right font-mono tabular-nums">
                  {line.debit_amount > 0 && (
                    <span className="block text-ink font-semibold">
                      DR {money(line.debit_amount)}
                    </span>
                  )}
                  {line.credit_amount > 0 && (
                    <span className="block text-brand-text font-semibold">
                      CR {money(line.credit_amount)}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  )
}

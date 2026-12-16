import { Fragment, useEffect, useId, useState } from 'react'
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Filter,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  ShieldX,
} from 'lucide-react'
import { api } from '../api'
import { useOptionalAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { SearchBar } from '../components/ui/SearchBar'
import { StatusPill } from '../components/ui/StatusPill'
import { detailNumber, fmtDateTime, money } from '../lib'
import type { AuditFilters, AuditRow, Reconciliation, VerifyResult } from '../types'

const PAGE_SIZE = 100

export default function Auditor() {
  const user = useOptionalAuth()?.user ?? null
  const canVerify = !user || user.role === 'auditor' || user.role === 'admin'

  const [rows, setRows] = useState<AuditRow[]>([])
  const [verify, setVerify] = useState<VerifyResult | null>(null)
  const [reconciliation, setReconciliation] = useState<Reconciliation | null>(null)
  const [loading, setLoading] = useState(true)
  const [verifying, setVerifying] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [action, setAction] = useState('')
  const [actorRole, setActorRole] = useState('')
  const [entityType, setEntityType] = useState('')
  const [since, setSince] = useState('')
  const [until, setUntil] = useState('')
  const [offset, setOffset] = useState(0)
  const [filtering, setFiltering] = useState(false)

  const actionId = useId()
  const roleId = useId()
  const entityId = useId()
  const sinceId = useId()
  const untilId = useId()
  const captionId = useId()

  function filters(nextOffset = offset): AuditFilters {
    return {
      limit: PAGE_SIZE,
      offset: nextOffset,
      action: action.trim() || undefined,
      actor_role: actorRole || undefined,
      entity_type: entityType.trim() || undefined,
      since: since ? new Date(`${since}T00:00:00`).toISOString() : undefined,
      until: until ? new Date(`${until}T23:59:59`).toISOString() : undefined,
    }
  }

  async function refresh(nextOffset = 0) {
    setLoading(true)
    setError('')
    try {
      setRows(await api.audit(filters(nextOffset)))
      setOffset(nextOffset)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load audit trail')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    if (!user || ['auditor', 'compliance', 'admin'].includes(user.role)) {
      api.opsReconciliation().then(setReconciliation).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function runVerify() {
    setVerifying(true)
    setError('')
    try {
      setVerify(await api.verifyAudit())
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Verification failed')
    } finally {
      setVerifying(false)
    }
  }

  async function search() {
    if (!query.trim()) {
      await refresh(0)
      return
    }
    setLoading(true)
    setError('')
    try {
      setRows(await api.searchAudit(query.trim()))
      setOffset(0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Search failed')
    } finally {
      setLoading(false)
    }
  }

  function applyFilters() {
    setFiltering(true)
    void refresh(0).finally(() => setFiltering(false))
  }

  function resetFilters() {
    setAction('')
    setActorRole('')
    setEntityType('')
    setSince('')
    setUntil('')
    setOffset(0)
    setLoading(true)
    api
      .audit({ limit: PAGE_SIZE, offset: 0 })
      .then((next) => {
        setRows(next)
        setOffset(0)
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Compliance Records"
        title="Audit Trail"
        subtitle="Review chronological operational activity and verify record consistency."
        actions={
          canVerify ? (
            <Button onClick={runVerify} disabled={verifying}>
              <ShieldCheck className="h-4 w-4" />
              {verifying ? 'Verifying…' : 'Verify records'}
            </Button>
          ) : undefined
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

      {reconciliation && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Ledger Parity ({reconciliation.business_date})
                </span>
                <p className="mt-1 font-display text-lg font-extrabold text-ink tabular-nums">
                  {money(detailNumber(reconciliation.details, 'debits_paise', 'trial_balance'))}
                </p>
              </div>
              <StatusPill status={reconciliation.status} />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Ledger Entries Checked
              </span>
              <p className="mt-1 font-display text-lg font-extrabold text-ink tabular-nums">
                {detailNumber(reconciliation.details, 'entry_count', 'trial_balance')}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                  Variance Difference
                </span>
                <p className="mt-1 font-display text-lg font-extrabold text-ink tabular-nums">
                  {money(detailNumber(reconciliation.details, 'difference_paise', 'trial_balance'))}
                </p>
              </div>
              <ClipboardCheck className="h-5 w-5 text-accent-cyan" />
            </CardContent>
          </Card>
        </div>
      )}

      {verify && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-2xl border p-4 text-sm ${
            verify.ok
              ? 'border-brand/30 bg-brand-soft text-brand'
              : 'border-accent-coral/30 bg-accent-coral-soft text-accent-coral'
          }`}
        >
          {verify.ok ? (
            <CheckCircle2 className="h-5 w-5 shrink-0" />
          ) : (
            <ShieldX className="h-5 w-5 shrink-0" />
          )}
          <div>
            <strong className="font-bold">
              {verify.ok ? 'Audit records verified' : 'Integrity mismatch detected'}
            </strong>
            <p className="text-xs opacity-90 font-mono">
              {verify.checked} sequential audit records checked
              {verify.first_bad_id !== null ? ` · first exception row #${verify.first_bad_id}` : ''}
              {verify.reason ? ` · ${verify.reason}` : ''}
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[1.15fr_1fr_1fr_1fr_1fr_auto] items-end">
            <div>
              <label htmlFor={actionId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Action prefix
              </label>
              <Input
                id={actionId}
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="auth.login"
              />
            </div>
            <div>
              <label htmlFor={roleId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Actor role
              </label>
              <Select
                id={roleId}
                value={actorRole}
                onChange={(e) => setActorRole(e.target.value)}
              >
                <option value="">Any role</option>
                {[
                  'customer',
                  'teller',
                  'manager',
                  'compliance',
                  'auditor',
                  'admin',
                  'system',
                  'anonymous',
                ].map((role) => (
                  <option key={role} value={role}>
                    {role.replace(/^\w/, (c) => c.toUpperCase())}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor={entityId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Entity type
              </label>
              <Input
                id={entityId}
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                placeholder="account, user"
              />
            </div>
            <div>
              <label htmlFor={sinceId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                From
              </label>
              <Input
                id={sinceId}
                type="date"
                value={since}
                onChange={(e) => setSince(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={untilId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                To
              </label>
              <Input
                id={untilId}
                type="date"
                value={until}
                onChange={(e) => setUntil(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={applyFilters} disabled={filtering} className="flex-1">
                <Filter className="h-3.5 w-3.5" />
                {filtering ? '…' : 'Apply'}
              </Button>
              <Button variant="outline" onClick={resetFilters}>
                Reset
              </Button>
            </div>
          </div>

          <SearchBar
            value={query}
            onChange={setQuery}
            onSubmit={() => void search()}
            onClear={() => void refresh()}
            placeholder="Search action, entity, or details (e.g. login, transfer)"
            ariaLabel="Search audit logs"
            submitVariant="secondary"
            loading={loading}
            trailingAction={
              <Button
                variant="outline"
                size="icon"
                aria-label="Refresh"
                className="h-12 w-12 rounded-2xl"
                onClick={() => {
                  setQuery('')
                  void refresh()
                }}
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            }
          />

          {loading ? (
            <p className="py-8 text-center text-sm text-muted">Loading audit records…</p>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={<ScrollText className="h-5 w-5" />}
              title="No matching records"
              description="Adjust your filters or search query."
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
                  Operational audit log
                </caption>
                <thead>
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">When</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((row) => {
                    const isOpen = expanded === row.id
                    return (
                      <Fragment key={row.id}>
                        <tr
                          onClick={() => setExpanded(isOpen ? null : row.id)}
                          className={`cursor-pointer transition-colors hover:bg-surface-2/70 ${
                            isOpen ? 'bg-surface-2/80' : ''
                          }`}
                        >
                          <td className="px-4 py-3 font-mono text-xs text-muted tabular-nums">
                            {row.id}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-muted">
                            {fmtDateTime(row.occurred_at)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md bg-surface-2 px-2 py-0.5 font-mono text-xs font-semibold text-ink-2">
                              {row.actor_role}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                            {row.action}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-2">
                            {row.entity_type}
                            {row.entity_id ? `:${row.entity_id.slice(0, 8)}` : ''}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-brand-text">
                            {row.request_id.slice(0, 10)}…
                          </td>
                        </tr>
                        {isOpen && (
                          <tr>
                            <td colSpan={6} className="bg-surface-2/60 p-4">
                              <div className="grid gap-3 text-xs sm:grid-cols-2">
                                <div>
                                  <span className="block text-[10px] font-bold uppercase text-muted">
                                    Request ID
                                  </span>
                                  <code className="font-mono text-ink break-all">
                                    {row.request_id}
                                  </code>
                                </div>
                                <div>
                                  <span className="block text-[10px] font-bold uppercase text-muted">
                                    Client IP
                                  </span>
                                  <code className="font-mono text-ink">{row.ip ?? 'n/a'}</code>
                                </div>
                                <div className="sm:col-span-2">
                                  <span className="mb-1 block text-[10px] font-bold uppercase text-muted">
                                    Details Payload
                                  </span>
                                  <pre className="overflow-x-auto rounded-xl border border-line bg-surface p-3 font-mono text-[11px] text-ink">
                                    {JSON.stringify(row.details, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex items-center justify-between pt-1 text-xs text-muted">
            <span>
              Showing records {offset + 1}–{offset + rows.length}
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={offset === 0 || loading}
                onClick={() => refresh(Math.max(0, offset - PAGE_SIZE))}
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={rows.length < PAGE_SIZE || loading}
                onClick={() => refresh(offset + PAGE_SIZE)}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

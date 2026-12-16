import { useEffect, useId, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CalendarRange, Sparkles } from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import InsightsView from '../components/InsightsView'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Card, CardContent } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Select } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import type { Account, Insights } from '../types'

const PERIODS = [30, 60, 90]
const ALL_SCOPE_VALUE = '__all__'

const PAGE_COPY_BY_ROLE: Record<
  string,
  { kicker: string; title: string; subtitle: string; allLabel?: string; badge: string }
> = {
  customer: {
    kicker: 'Explainable Personal AI',
    title: 'Financial Insights',
    subtitle: 'Categorises your spending, detects unusual spikes, and projects your next 30-day cashflow.',
    badge: 'Personal analytics',
  },
  teller: {
    kicker: 'Branch Counter AI',
    title: 'Branch Cashflow Insights',
    subtitle: 'Monitors branch deposit/withdrawal flows, ₹50,000+ counter escalations, and customer outliers.',
    allLabel: 'All Branch Accounts (Portfolio)',
    badge: 'Branch scope',
  },
  manager: {
    kicker: 'Branch Risk & Governance AI',
    title: 'Branch Portfolio Insights',
    subtitle: 'Aggregates branch outflows, approval backlogs, liquidity run-rate, and unusual customer movements.',
    allLabel: 'All Branch Accounts (Portfolio)',
    badge: 'Manager portfolio',
  },
  compliance: {
    kicker: 'Enterprise AML & Risk AI',
    title: 'AML & Anomaly Surveillance',
    subtitle: 'Detects bank-wide spending spikes, concentration risks, and pending KYC / high-risk reviews.',
    allLabel: 'All Monitored Accounts (Bank-Wide)',
    badge: 'Enterprise surveillance',
  },
  auditor: {
    kicker: 'Forensic Audit AI',
    title: 'Ledger & Exception Insights',
    subtitle: 'Read-only statistical outlier analysis, reversal counts, and cross-account variance audit.',
    allLabel: 'All Ledger Accounts (Read-Only)',
    badge: 'Audit lens',
  },
}

export default function InsightsPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const [accounts, setAccounts] = useState<Account[]>([])
  const isStaff = user ? user.role !== 'customer' : false
  const roleCopy = PAGE_COPY_BY_ROLE[user?.role ?? 'customer'] ?? PAGE_COPY_BY_ROLE.customer

  const initialParam = searchParams.get('account')
  const initialQuestion = searchParams.get('q') ?? undefined
  const [selectedId, setSelectedId] = useState(
    initialParam || (isStaff ? ALL_SCOPE_VALUE : ''),
  )
  const [days, setDays] = useState(30)
  const [insights, setInsights] = useState<Insights | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const selectId = useId()

  useEffect(() => {
    api
      .accounts()
      .then((next) => {
        setAccounts(next)
        setSelectedId((current) => {
          if (isStaff && (!current || current === ALL_SCOPE_VALUE)) return ALL_SCOPE_VALUE
          if (current && next.some((account) => account.id === current)) return current
          return isStaff ? ALL_SCOPE_VALUE : (next[0]?.id ?? '')
        })
      })
      .catch((reason: Error) => setError(reason.message))
  }, [isStaff])

  useEffect(() => {
    if (!selectedId) {
      setInsights(null)
      setLoading(false)
      return
    }
    const targetAccountId = selectedId === ALL_SCOPE_VALUE ? undefined : selectedId
    let active = true
    setLoading(true)
    setError('')
    api
      .insights(targetAccountId, days)
      .then((result) => {
        if (active) setInsights(result)
      })
      .catch((reason: Error) => {
        if (active) {
          setInsights(null)
          setError(reason.message)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedId, days])

  function chooseAccount(id: string) {
    setSelectedId(id)
    const next = new URLSearchParams(searchParams)
    if (id === ALL_SCOPE_VALUE) {
      next.delete('account')
    } else {
      next.set('account', id)
    }
    setSearchParams(next, { replace: true })
  }

  const effectiveSelected =
    selectedId === ALL_SCOPE_VALUE
      ? accounts.length > 0
      : accounts.some((account) => account.id === selectedId)
  const targetAccountProp = selectedId === ALL_SCOPE_VALUE ? undefined : selectedId

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={roleCopy.kicker}
        title={roleCopy.title}
        subtitle={roleCopy.subtitle}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-2">
            <Sparkles className="h-3.5 w-3.5 text-brand-text" /> {roleCopy.badge}
          </span>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

      <Card>
        <CardContent className="p-4 sm:p-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 max-w-md">
            <label htmlFor={selectId} className="mb-1.5 block text-xs font-semibold text-ink-2">
              {isStaff ? 'Analysis Scope' : 'Account'}
            </label>
            <Select
              id={selectId}
              value={selectedId}
              onChange={(event) => chooseAccount(event.target.value)}
            >
              {accounts.length === 0 && <option value="">No visible accounts</option>}
              {isStaff && accounts.length > 0 && roleCopy.allLabel && (
                <option value={ALL_SCOPE_VALUE}>
                  {roleCopy.allLabel} · {accounts.length} accounts
                </option>
              )}
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.account_type.replace(/^\w/, (c) => c.toUpperCase())} ·{' '}
                  {account.number.slice(-4)} · {account.holder_name}
                </option>
              ))}
            </Select>
          </div>

          <div
            role="group"
            aria-label="Insight period"
            className="inline-flex h-11 min-h-[44px] items-center gap-1 rounded-xl border border-line bg-surface-2 px-1.5 self-start sm:self-end"
          >
            <span className="inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold text-muted">
              <CalendarRange className="h-3.5 w-3.5" /> Period
            </span>
            {PERIODS.map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setDays(period)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-semibold transition-colors ${
                  days === period
                    ? 'bg-brand text-brand-ink shadow-soft'
                    : 'text-ink-2 hover:text-ink'
                }`}
              >
                {period}d
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <p className="py-10 text-center text-sm text-muted">
          Categorising activity and evaluating patterns…
        </p>
      ) : !effectiveSelected ? (
        <EmptyState
          icon={<Sparkles className="h-5 w-5" />}
          title="No accounts to analyse"
          description="No visible accounts are currently assigned to your scope."
        />
      ) : insights ? (
        <InsightsView
          insights={insights}
          accountId={targetAccountProp}
          initialQuestion={initialQuestion}
        />
      ) : null}
    </div>
  )
}

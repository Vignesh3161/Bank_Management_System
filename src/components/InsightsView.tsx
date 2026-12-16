import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Gauge,
  Lightbulb,
  Repeat,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import { useOptionalAuth } from '../auth'
import { compactMoney, fmtDateTime, money } from '../lib'
import type { InsightChatTurn, Insights } from '../types'
import { Button } from './ui/button'
import { Card, CardContent } from './ui/card'
import { Input } from './ui/input'

interface Props {
  insights: Insights
  compact?: boolean
  accountId?: string
  initialQuestion?: string
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  facts?: string[]
  followUps?: string[]
}

interface RoleInsightCopy {
  kicker: string
  compactTitle: string
  fullTitle: string
  subtitle: string
  badge: string
  scoreLabel: string
  scoreNote: string
  recurringLabel: string
  dailyRateLabel: string
  assistantTitle: string
  placeholder: string
  prompts: string[]
  spentLabel: string
  receivedLabel: string
  forecastLabel: string
  retentionLabel: string
  retentionSub: string
  categoryTitle: string
  anomalyTitle: string
  anomalyEmpty: string
  recurringTitle: string
  action?: { to: string; label: string }
}

const CHART_COLORS = ['#d94826', '#0369a1', '#d97706', '#1e293b', '#475569', '#9a3412']

const ROLE_COPY: Record<string, RoleInsightCopy> = {
  customer: {
    kicker: 'AI Money Insights',
    compactTitle: 'Your month in patterns',
    fullTitle: 'Spending intelligence & cashflow AI',
    subtitle: 'Categorisation, recurring commitment detection, spike analysis, and 30-day cashflow modelling.',
    badge: 'Cashflow Intelligence',
    scoreLabel: 'Financial Health Score',
    scoreNote: 'Fixed vs variable balance & retention index',
    recurringLabel: 'Recurring spend',
    dailyRateLabel: 'Daily Burn',
    assistantTitle: 'Ask AI About Your Finances',
    placeholder: 'Ask e.g. How much did I spend on food? or Expenses above 5000',
    prompts: [
      'What was my biggest expense?',
      'Show my recurring bills',
      'Next 30-day cashflow outlook',
      'Compare vs previous period',
      'How can I improve savings?',
    ],
    spentLabel: 'Spent',
    receivedLabel: 'Received',
    forecastLabel: 'Next 30d Baseline',
    retentionLabel: 'Savings rate',
    retentionSub: 'Share of inflows retained',
    categoryTitle: 'Where it went',
    anomalyTitle: 'Worth a look',
    anomalyEmpty: 'No debits sit far outside your usual pattern.',
    recurringTitle: 'Recurring Bills & Income',
    action: { to: '/activity', label: 'Statements' },
  },
  teller: {
    kicker: 'Branch Counter AI',
    compactTitle: 'Branch flow snapshot',
    fullTitle: 'Branch counter & cashflow intelligence',
    subtitle: 'Branch deposit and withdrawal flows, ₹50,000+ escalations, and customer outliers.',
    badge: 'Branch Analytics',
    scoreLabel: 'Branch Cashflow Index',
    scoreNote: 'Fixed vs variable flow across scoped accounts',
    recurringLabel: 'Recurring outflow',
    dailyRateLabel: 'Daily Outflow',
    assistantTitle: 'Ask AI About Branch Activity',
    placeholder: 'Ask e.g. Expenses above 50000 or Compare vs previous period',
    prompts: [
      'What was the largest anomalous debit?',
      'Expenses above 50000',
      'Compare vs previous period',
      'Show recurring commitments',
    ],
    spentLabel: 'Branch Outflow',
    receivedLabel: 'Branch Inflow',
    forecastLabel: '30d Outflow Pace',
    retentionLabel: 'Net Retention',
    retentionSub: 'Branch inflow retention',
    categoryTitle: 'Outflow Categories',
    anomalyTitle: 'Branch Outliers',
    anomalyEmpty: 'No branch debits sit outside typical counter variance.',
    recurringTitle: 'Recurring Movements',
    action: { to: '/', label: 'Cash Counter' },
  },
  manager: {
    kicker: 'Branch Risk & Governance AI',
    compactTitle: 'Branch portfolio summary',
    fullTitle: 'Branch liquidity, outliers & approval focus',
    subtitle: 'Branch-wide outflows, pending manager approvals, and account risk signals.',
    badge: 'Branch Portfolio',
    scoreLabel: 'Branch Portfolio Health',
    scoreNote: 'Variance & liquidity across branch accounts',
    recurringLabel: 'Fixed outflows',
    dailyRateLabel: 'Daily Outflow',
    assistantTitle: 'Ask AI About Branch Portfolio',
    placeholder: 'Ask e.g. Expenses above 50000 or Next 30-day cashflow outlook',
    prompts: [
      'What was the largest anomalous debit?',
      'Expenses above 50000',
      'Compare vs previous period',
      'Next 30-day cashflow outlook',
    ],
    spentLabel: 'Branch Outflow',
    receivedLabel: 'Branch Inflow',
    forecastLabel: 'Projected Outflow',
    retentionLabel: 'Liquidity Ratio',
    retentionSub: 'Net branch retention',
    categoryTitle: 'Branch Outflow Mix',
    anomalyTitle: 'Branch Outlier Alerts',
    anomalyEmpty: 'No branch debits exceed outlier variance.',
    recurringTitle: 'Recurring Branch Commitments',
    action: { to: '/', label: 'Approval Queue' },
  },
  compliance: {
    kicker: 'Enterprise AML & Risk AI',
    compactTitle: 'Enterprise risk snapshot',
    fullTitle: 'Bank-wide AML & anomaly surveillance',
    subtitle: 'Bank-wide outlier detection, concentration risks, and pending compliance reviews.',
    badge: 'AML Surveillance',
    scoreLabel: 'Portfolio Risk Index',
    scoreNote: 'Enterprise variance & outlier stability',
    recurringLabel: 'Fixed outflows',
    dailyRateLabel: 'Daily Outflow',
    assistantTitle: 'Ask Compliance AI',
    placeholder: 'Ask e.g. Expenses above 200000 or What was the largest anomalous debit?',
    prompts: [
      'What was the largest anomalous debit?',
      'Expenses above 200000',
      'Compare vs previous period',
      'Next 30-day cashflow outlook',
    ],
    spentLabel: 'Bank Outflow',
    receivedLabel: 'Bank Inflow',
    forecastLabel: '30d Run-Rate',
    retentionLabel: 'Net Retention',
    retentionSub: 'Enterprise inflow retained',
    categoryTitle: 'Outflow Concentration',
    anomalyTitle: 'High-Variance Outliers',
    anomalyEmpty: 'No anomalous spikes detected across monitored accounts.',
    recurringTitle: 'Recurring Enterprise Commitments',
    action: { to: '/kyc', label: 'KYC Review Queue' },
  },
  auditor: {
    kicker: 'Forensic Audit AI',
    compactTitle: 'Ledger anomaly snapshot',
    fullTitle: 'Forensic ledger & exception insights',
    subtitle: 'Read-only statistical outlier analysis, reversal counts, and cross-account variance.',
    badge: 'Audit Lens',
    scoreLabel: 'Ledger Control Index',
    scoreNote: 'Consistency across posted ledger entries',
    recurringLabel: 'Fixed outflows',
    dailyRateLabel: 'Daily Outflow',
    assistantTitle: 'Ask Audit Analytics AI',
    placeholder: 'Ask e.g. Expenses above 50000 or Compare vs previous period',
    prompts: [
      'What was the largest anomalous debit?',
      'Expenses above 50000',
      'Compare vs previous period',
      'Show recurring commitments',
    ],
    spentLabel: 'Monitored Outflow',
    receivedLabel: 'Monitored Inflow',
    forecastLabel: '30d Run-Rate',
    retentionLabel: 'Net Retention',
    retentionSub: 'Verified ledger retention',
    categoryTitle: 'Category Distribution',
    anomalyTitle: 'Statistical Outliers',
    anomalyEmpty: 'All inspected debits sit within expected bounds.',
    recurringTitle: 'Recurring Ledger Entries',
    action: { to: '/', label: 'Audit Trail' },
  },
}

const CONTEXT_LABELS: Record<string, string> = {
  account_count: 'Scoped Accounts',
  cash_deposits_count: 'Cash Deposits',
  cash_withdrawals_count: 'Cash Withdrawals',
  escalated_counter_count: '₹50k+ Escalations',
  pending_approvals: 'Pending Approvals',
  pending_loans: 'Pending Loans',
  frozen_accounts: 'Frozen Accounts',
  pending_kyc: 'Pending KYC Reviews',
  high_risk_alerts: 'High-Risk Items',
  audit_events: 'Audit Events',
  reversed_txns: 'Reversed Txns',
  anomaly_flags: 'Flagged Outliers',
}

export default function InsightsView({
  insights,
  compact = false,
  accountId,
  initialQuestion,
}: Props) {
  const user = useOptionalAuth()?.user ?? null
  const activeRole = user?.role ?? insights.viewer_role ?? 'customer'
  const copy = ROLE_COPY[activeRole] ?? ROLE_COPY.customer
  const isStaff = activeRole !== 'customer'
  const isGemini = (insights.model ?? '').toLowerCase().includes('gemini')
  const modelBadge = isGemini ? 'Gemini AI' : 'Instant AI'
  const roleContextEntries = Object.entries(insights.role_context ?? {}).filter(
    ([key]) => !(activeRole === 'customer' && key === 'account_count'),
  )

  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const abortRef = useRef<AbortController | null>(null)
  const scrollEndRef = useRef<HTMLDivElement | null>(null)
  const autoAskedRef = useRef('')

  const change = insights.spend_change_pct
  const top = insights.categories[0]
  const visibleCategories = compact ? insights.categories.slice(0, 4) : insights.categories
  const visibleAnomalies = compact ? insights.anomalies.slice(0, 2) : insights.anomalies
  const healthScore = insights.health_score ?? 50
  const healthLabel = insights.health_label ?? 'Balanced'
  const dailySeries = insights.daily_series ?? []
  const recurringItems = insights.recurring_items ?? []
  const recommendations = insights.recommendations ?? []
  const dailyBurnPaise =
    insights.period_days > 0 ? Math.round(insights.total_spent_paise / insights.period_days) : 0

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (messages.length > 0 || asking) {
      scrollEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' })
    }
  }, [messages.length, asking])

  useEffect(() => {
    const cleaned = (initialQuestion ?? '').trim()
    if (cleaned.length >= 2 && autoAskedRef.current !== cleaned) {
      autoAskedRef.current = cleaned
      void askAi(cleaned)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion])

  async function askAi(promptText: string) {
    const cleaned = promptText.trim()
    if (cleaned.length < 2) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    const history: InsightChatTurn[] = messages
      .slice(-8)
      .map((item) => ({ role: item.role, text: item.text }))
    const userMessage: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'user',
      text: cleaned,
    }
    setMessages((prev) => [...prev, userMessage])
    setQuestion('')
    setAsking(true)
    setAskError('')
    try {
      const res = await api.askInsights(
        cleaned,
        accountId,
        insights.period_days,
        history,
        controller.signal,
      )
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: res.answer,
          facts: res.supporting_facts,
          followUps: res.follow_ups,
        },
      ])
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setAskError(reason instanceof Error ? reason.message : 'Could not answer right now')
    } finally {
      if (abortRef.current === controller) {
        setAsking(false)
      }
    }
  }

  function submitAsk(event: FormEvent) {
    event.preventDefault()
    void askAi(question)
  }

  function clearChat() {
    abortRef.current?.abort()
    setMessages([])
    setAskError('')
    setAsking(false)
  }

  const latestAssistantFollowUps =
    [...messages].reverse().find((m) => m.role === 'assistant')?.followUps ?? []

  const healthColor =
    healthScore >= 68
      ? 'text-accent-cyan bg-accent-cyan-soft'
      : healthScore >= 48
        ? 'text-accent-amber bg-accent-amber-soft'
        : 'text-accent-coral bg-accent-coral-soft'

  return (
    <section className="space-y-5" aria-label={copy.kicker}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-brand-text">
            <Sparkles className="h-3.5 w-3.5" />
            {copy.kicker}
          </div>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink">
            {compact ? copy.compactTitle : copy.fullTitle}
          </h2>
          <p className="text-xs text-muted">{copy.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text">
            <Sparkles className="h-3 w-3" /> {copy.badge}
          </span>
          {compact && accountId ? (
            <Link
              to={`/insights?account=${accountId}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline"
            >
              Full report <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : copy.action ? (
            <Link
              to={copy.action.to}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-ink-2 transition-colors hover:border-brand/50 hover:text-brand-text"
            >
              {copy.action.label} <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : null}
        </div>
      </div>

      {isStaff && roleContextEntries.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {roleContextEntries.map(([key, value]) => (
            <div
              key={key}
              className="rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-soft"
            >
              <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                {CONTEXT_LABELS[key] ?? key.replace(/_/g, ' ')}
              </span>
              <strong className="mt-0.5 block font-display text-lg font-extrabold text-ink tabular-nums">
                {value}
              </strong>
            </div>
          ))}
        </div>
      )}

      {/* Health Score & Ask AI Interactive Assistant */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-5 prism-surface overflow-hidden">
          <CardContent className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                {copy.scoreLabel}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${healthColor}`}>
                {healthLabel}
              </span>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="font-display text-3xl font-extrabold text-ink tabular-nums">
                  {healthScore}
                  <span className="text-base font-semibold text-muted">/100</span>
                </p>
                <p className="mt-1 text-xs text-muted">{copy.scoreNote}</p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-bold text-ink tabular-nums">
                  {money(insights.recurring_paise ?? 0)}
                </p>
                <p className="text-[11px] text-muted">{copy.recurringLabel}</p>
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full prism-gradient-bar transition-all"
                style={{ width: `${Math.max(8, Math.min(100, healthScore))}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
              <div className="rounded-xl border border-line bg-surface p-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                  Discretionary
                </span>
                <strong className="font-mono text-ink tabular-nums">
                  {compactMoney(insights.discretionary_paise ?? 0)}
                </strong>
              </div>
              <div className="rounded-xl border border-line bg-surface p-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                  {copy.dailyRateLabel}
                </span>
                <strong className="font-mono text-brand-text tabular-nums">
                  {compactMoney(dailyBurnPaise)}
                </strong>
              </div>
              <div className="rounded-xl border border-line bg-surface p-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                  Inflow (30d)
                </span>
                <strong className="font-mono text-accent-cyan tabular-nums">
                  {compactMoney(insights.projected_inflow_30d_paise ?? 0)}
                </strong>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 overflow-hidden">
          <CardContent className="p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-brand-text">
                <Sparkles className="h-3.5 w-3.5" />
                {copy.assistantTitle}
              </span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">
                  {modelBadge} · {insights.period_days}d window
                </span>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={clearChat}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-0.5 text-[11px] font-semibold text-ink-2 transition-colors hover:border-brand/50 hover:text-brand-text"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Clear
                  </button>
                )}
              </div>
            </div>

            {messages.length > 0 && (
              <div
                className="max-h-72 space-y-2.5 overflow-y-auto rounded-2xl border border-line bg-surface-2/50 p-3"
                aria-live="polite"
              >
                {messages.map((msg) =>
                  msg.role === 'user' ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-3.5 py-2 text-xs font-medium text-white shadow-sm">
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="flex justify-start">
                      <div className="max-w-[92%] space-y-2 rounded-2xl rounded-bl-sm border border-brand/25 bg-surface px-3.5 py-2.5 shadow-sm">
                        <p className="text-xs font-semibold leading-relaxed text-ink">{msg.text}</p>
                        {msg.facts && msg.facts.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.facts.map((fact) => (
                              <span
                                key={fact}
                                className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-2"
                              >
                                {fact}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ),
                )}

                {asking && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-line bg-surface px-3.5 py-2 text-xs font-medium text-muted">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand" />
                      Analyzing ledger &amp; cashflow…
                    </div>
                  </div>
                )}
                <div ref={scrollEndRef} />
              </div>
            )}

            <form onSubmit={submitAsk} className="flex gap-2">
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  messages.length > 0
                    ? 'Ask a follow-up (e.g. compare with last month, expenses above 5000)…'
                    : copy.placeholder
                }
                aria-label={copy.assistantTitle}
              />
              <Button type="submit" disabled={asking || question.trim().length < 2}>
                <Send className="h-4 w-4" />
                {asking ? 'Thinking…' : 'Ask'}
              </Button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {(latestAssistantFollowUps.length > 0 ? latestAssistantFollowUps : copy.prompts).map(
                (p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={asking}
                    onClick={() => void askAi(p)}
                    className="rounded-full border border-line bg-surface-2/80 px-2.5 py-1 text-[11px] font-medium text-ink-2 transition-colors hover:border-brand/60 hover:bg-brand-soft hover:text-brand-text disabled:opacity-50"
                  >
                    {p}
                  </button>
                ),
              )}
            </div>

            {askError && (
              <p className="rounded-xl border border-accent-coral/30 bg-accent-coral-soft px-3 py-2 text-xs text-accent-coral">
                {askError}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bento Metrics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>{copy.spentLabel} · {insights.period_days}d</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-coral-soft text-accent-coral">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
              {compactMoney(insights.total_spent_paise)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {change === null ? (
                'No previous period to compare'
              ) : (
                <span
                  className={`inline-flex items-center gap-1 font-semibold ${
                    change >= 0 ? 'text-accent-coral' : 'text-accent-cyan'
                  }`}
                >
                  {change >= 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {Math.abs(change)}% vs previous
                </span>
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>{copy.receivedLabel}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-cyan-soft text-accent-cyan">
                <ArrowDownLeft className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
              {compactMoney(insights.total_received_paise)}
            </p>
            <p className="mt-1 text-xs text-muted tabular-nums">
              {insights.transaction_count} posted movements
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>{copy.forecastLabel}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-blue-soft text-accent-blue">
                <Gauge className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
              {compactMoney(insights.forecast_next_30d_paise)}
            </p>
            <p className="mt-1 text-xs text-muted">Outlier-adjusted burn projection</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 sm:p-5">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted">
              <span>{copy.retentionLabel}</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <ShieldCheck className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
              {insights.savings_rate_pct === null ? '—' : `${insights.savings_rate_pct}%`}
            </p>
            <p className="mt-1 text-xs text-muted">{copy.retentionSub}</p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Spend vs Inflow Chart (full report mode) */}
      {!compact && dailySeries.length > 0 && (
        <Card>
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-brand-text" />
                <h3 className="font-display text-base font-bold text-ink">
                  Daily Cashflow Velocity
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#0369a1]" /> Received
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#d94826]" /> Spent
                </span>
              </div>
            </div>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                  <YAxis
                    tickFormatter={(v: number) => `₹${Math.round(v / 100)}`}
                    tick={{ fontSize: 11, fill: 'var(--muted)' }}
                    width={64}
                  />
                  <Tooltip
                    formatter={(val: number) => money(val)}
                    contentStyle={{
                      borderRadius: '0.75rem',
                      border: '1px solid var(--line)',
                      background: 'var(--surface)',
                      color: 'var(--ink)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="received_paise"
                    name="Received"
                    stroke="#0369a1"
                    fill="#0369a1"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="spent_paise"
                    name="Spent"
                    stroke="#d94826"
                    fill="#d94826"
                    fillOpacity={0.16}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Category Breakdown & Anomalies */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink">{copy.categoryTitle}</h3>
              <span className="text-xs text-muted">{insights.categories.length} categories</span>
            </div>

            {visibleCategories.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">No debit activity in this period.</p>
            ) : (
              <div
                className={`grid gap-4 ${
                  !compact && visibleCategories.length > 0 ? 'sm:grid-cols-[160px_1fr] items-center' : ''
                }`}
              >
                {!compact && (
                  <div className="h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={visibleCategories}
                          dataKey="spent_paise"
                          nameKey="name"
                          innerRadius={42}
                          outerRadius={68}
                          paddingAngle={3}
                        >
                          {visibleCategories.map((cat, idx) => (
                            <Cell
                              key={cat.name}
                              fill={CHART_COLORS[idx % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val: number) => money(val)}
                          contentStyle={{
                            borderRadius: '0.75rem',
                            border: '1px solid var(--line)',
                            background: 'var(--surface)',
                            color: 'var(--ink)',
                            fontSize: '12px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="space-y-3">
                  {visibleCategories.map((category, idx) => (
                    <div key={category.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-ink">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                          />
                          {category.name}
                        </span>
                        <span className="font-mono font-semibold text-ink tabular-nums">
                          {money(category.spent_paise)}{' '}
                          <span className="text-muted">({category.share_pct}%)</span>
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(4, category.share_pct)}%`,
                            backgroundColor: CHART_COLORS[idx % CHART_COLORS.length],
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-ink">{copy.anomalyTitle}</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  insights.anomalies.length
                    ? 'bg-accent-amber-soft text-accent-amber'
                    : 'bg-brand-soft text-brand-text'
                }`}
              >
                {insights.anomalies.length ? `${insights.anomalies.length} flagged` : 'Nothing unusual'}
              </span>
            </div>

            {visibleAnomalies.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/70 p-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Activity looks normal</p>
                  <p className="text-xs text-muted">{copy.anomalyEmpty}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {visibleAnomalies.map((anomaly) => (
                  <article
                    key={anomaly.transaction_id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface-2/70 p-3.5"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          anomaly.severity === 'high'
                            ? 'bg-accent-coral-soft text-accent-coral'
                            : 'bg-accent-amber-soft text-accent-amber'
                        }`}
                      >
                        <AlertTriangle className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">{anomaly.narration}</p>
                        <p className="text-xs text-ink-2">{anomaly.reason}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {anomaly.category} · {fmtDateTime(anomaly.occurred_at)}
                        </p>
                      </div>
                    </div>
                    <strong className="font-mono text-xs font-bold text-ink tabular-nums shrink-0">
                      {money(anomaly.amount_paise)}
                    </strong>
                  </article>
                ))}
              </div>
            )}

            {compact && insights.highlights[0] && (
              <p className="mt-3 rounded-xl bg-surface-2 px-3 py-2 text-xs text-ink-2">
                {insights.highlights[0]}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recurring Bills & AI Coaching Recommendations (full view) */}
      {!compact && (recurringItems.length > 0 || recommendations.length > 0) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-accent-cyan" />
                  <h3 className="font-display text-base font-bold text-ink">
                    {copy.recurringTitle}
                  </h3>
                </div>
                <span className="text-xs text-muted">{recurringItems.length} detected</span>
              </div>

              {recurringItems.length === 0 ? (
                <p className="py-4 text-xs text-muted">
                  No repeating commitments detected in this period.
                </p>
              ) : (
                <div className="divide-y divide-line">
                  {recurringItems.map((item) => (
                    <div
                      key={`${item.narration}-${item.direction}`}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink">{item.narration}</p>
                        <p className="text-[11px] text-muted">
                          {item.category} · {item.cadence} ({item.occurrences}×)
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          item.direction === 'C' ? 'text-accent-cyan' : 'text-ink'
                        }`}
                      >
                        {item.direction === 'C' ? '+' : '−'}
                        {money(item.avg_paise)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-brand-text" />
                <h3 className="font-display text-base font-bold text-ink">
                  Smart Recommendations
                </h3>
              </div>
              <div className="space-y-2.5">
                {recommendations.map((rec) => (
                  <div
                    key={rec.title}
                    className="rounded-xl border border-line bg-surface-2/60 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <strong className="text-xs font-bold text-ink">{rec.title}</strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          rec.impact === 'positive'
                            ? 'bg-accent-cyan-soft text-accent-cyan'
                            : rec.impact === 'high'
                              ? 'bg-accent-coral-soft text-accent-coral'
                              : 'bg-accent-amber-soft text-accent-amber'
                        }`}
                      >
                        {rec.impact}
                      </span>
                    </div>
                    <p className="text-xs text-ink-2 leading-relaxed">{rec.detail}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {!compact && insights.highlights.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {insights.highlights.map((highlight) => (
            <span
              key={highlight}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-ink-2"
            >
              <Sparkles className="h-3 w-3 text-brand-text" />
              {highlight}
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-text" />
          AI Cashflow Engine
        </span>
        <span>
          {compact && top ? `Top category ${top.name} (${top.share_pct}%) · ` : ''}
          Generated {fmtDateTime(insights.generated_at)}
        </span>
      </div>
    </section>
  )
}

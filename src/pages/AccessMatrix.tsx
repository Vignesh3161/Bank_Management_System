import { useEffect, useId, useState } from 'react'
import {
  Activity,
  BarChart3,
  Check,
  KeyRound,
  Lock,
  LockKeyhole,
  MonitorSmartphone,
  ShieldAlert,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusPill } from '../components/ui/StatusPill'
import type { RbacAnalysis } from '../types'

const RISK_TIER_STYLE: Record<string, string> = {
  low: 'bg-accent-cyan-soft text-accent-cyan',
  medium: 'bg-brand-soft text-brand-text',
  elevated: 'bg-accent-amber-soft text-accent-amber',
  critical: 'bg-accent-coral-soft text-accent-coral',
}

export default function AccessMatrix() {
  const [data, setData] = useState<RbacAnalysis | null>(null)
  const [domainFilter, setDomainFilter] = useState<string>('all')
  const [permQuery, setPermQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const captionId = useId()

  useEffect(() => {
    setLoading(true)
    setError('')
    api
      .rbacAnalysis()
      .then(setData)
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false))
  }, [])

  const domains = data
    ? ['all', ...Array.from(new Set(data.permission_catalog.map((p) => p.domain)))]
    : ['all']
  const normalizedQuery = permQuery.trim().toLowerCase()
  const filteredPermissions = data
    ? data.permission_catalog.filter((p) => {
        if (domainFilter !== 'all' && p.domain !== domainFilter) return false
        if (!normalizedQuery) return true
        return (
          p.label.toLowerCase().includes(normalizedQuery) ||
          p.description.toLowerCase().includes(normalizedQuery) ||
          p.key.toLowerCase().includes(normalizedQuery)
        )
      })
    : []

  const metrics = data?.metrics
  const chartData =
    data?.roles.map((r) => ({
      name: r.label,
      privilegePct: r.privilege_coverage_pct ?? 0,
      mfaPct: r.mfa_pct ?? 0,
      users: r.user_count ?? 0,
      sessions: r.active_session_count ?? 0,
    })) ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Role-Based Access Governance"
        title="RBAC Matrix & Access Telemetry"
        subtitle="Live role metrics, least-privilege coverage, staff 2FA posture, active sessions, and capability boundaries."
        actions={
          data && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-text">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active role: {data.label}
            </span>
          )
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <p className="py-10 text-center text-sm text-muted">Loading role-based access metrics…</p>
      ) : !data ? null : (
        <>
          {/* Live RBAC Posture & Security Telemetry Bento Grid */}
          {metrics && (
            <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
              <Card className="overflow-hidden border-t-2 border-t-brand">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>Active Identities</span>
                    <Users className="h-3.5 w-3.5 text-brand-text" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-ink tabular-nums">
                    {metrics.active_users ?? '—'}
                    {metrics.total_users !== undefined && (
                      <span className="text-xs font-semibold text-muted">
                        /{metrics.total_users}
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {metrics.suspended_users ?? 0} suspended
                  </p>
                </CardContent>
              </Card>

              <Card className="overflow-hidden border-t-2 border-t-accent-cyan">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>Staff 2FA Adoption</span>
                    <KeyRound className="h-3.5 w-3.5 text-accent-cyan" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-accent-cyan tabular-nums">
                    {metrics.staff_mfa_pct !== undefined ? `${metrics.staff_mfa_pct}%` : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Overall {metrics.mfa_adoption_pct ?? 0}% ({metrics.mfa_enrolled_users ?? 0} enrolled)
                  </p>
                </CardContent>
              </Card>

              <Card className="overflow-hidden border-t-2 border-t-accent-amber">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>Active Sessions</span>
                    <MonitorSmartphone className="h-3.5 w-3.5 text-accent-amber" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-ink tabular-nums">
                    {metrics.active_sessions ?? 0}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">Live refresh token families</p>
                </CardContent>
              </Card>

              <Card className="overflow-hidden border-t-2 border-t-accent-coral">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>Locked Logins</span>
                    <Lock className="h-3.5 w-3.5 text-accent-coral" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-ink tabular-nums">
                    {metrics.locked_accounts ?? 0}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {metrics.security_events_30d ?? 0} IAM/MFA events (30d)
                  </p>
                </CardContent>
              </Card>

              <Card className="overflow-hidden border-t-2 border-t-ink col-span-2 sm:col-span-1">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted">
                    <span>Governance (30d)</span>
                    <Activity className="h-3.5 w-3.5 text-ink" />
                  </div>
                  <p className="mt-1.5 font-display text-2xl font-extrabold text-ink tabular-nums">
                    {metrics.governance_events_30d ?? 0}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    Your footprint {metrics.privilege_coverage_pct}%
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Current Viewer Effective Scope + Privilege Coverage Chart */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-5 prism-surface">
              <CardContent className="p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brand-text">
                      Your Effective Access Boundary
                    </span>
                    <h2 className="font-display text-lg font-bold text-ink">
                      {data.label} · <span className="capitalize text-accent-cyan">{data.scope}</span> scope
                    </h2>
                  </div>
                  <span className="rounded-full border border-line bg-surface px-3 py-1 font-mono text-xs font-semibold text-ink">
                    {data.permissions.length}/{metrics?.total_permissions ?? data.permission_catalog.length} permissions
                  </span>
                </div>
                <p className="text-xs text-ink-2">{data.data_boundary}</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="rounded-md border border-line bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-2"
                    >
                      {perm}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>

            {chartData.length > 0 && (
              <Card className="lg:col-span-7">
                <CardContent className="p-5">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-brand-text" />
                      <h3 className="font-display text-base font-bold text-ink">
                        Privilege Coverage vs 2FA Adoption by Role
                      </h3>
                    </div>
                    <span className="text-xs text-muted">Least-privilege comparison (%)</span>
                  </div>
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData} barGap={4}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--muted)' }} />
                        <YAxis
                          domain={[0, 100]}
                          tickFormatter={(v: number) => `${v}%`}
                          tick={{ fontSize: 11, fill: 'var(--muted)' }}
                          width={40}
                        />
                        <Tooltip
                          formatter={(val: number, name: string) => [`${val}%`, name]}
                          contentStyle={{
                            borderRadius: '0.75rem',
                            border: '1px solid var(--line)',
                            background: 'var(--surface)',
                            color: 'var(--ink)',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar
                          dataKey="privilegePct"
                          name="Privilege Footprint %"
                          fill="#d94826"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="mfaPct"
                          name="2FA Adoption %"
                          fill="#0369a1"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Segregation of Duties Policies */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {data.segregation_rules.map((rule) => (
              <Card key={rule.title}>
                <CardContent className="p-4 flex items-start gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-amber-soft text-accent-amber">
                    <LockKeyhole className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-ink">{rule.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{rule.detail}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Role Telemetry & Policy Cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.roles.map((policy) => {
              const tier = policy.risk_tier ?? 'low'
              return (
                <Card
                  key={policy.role}
                  className={policy.role === data.current_role ? 'border-brand ring-1 ring-brand/20' : ''}
                >
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Users className="h-4 w-4 text-brand-text" />
                        {policy.label}
                      </CardTitle>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            RISK_TIER_STYLE[tier] ?? 'bg-surface-2 text-ink-2'
                          }`}
                        >
                          {tier} privilege
                        </span>
                        <StatusPill status={policy.scope} />
                      </div>
                    </div>
                    <CardDescription>{policy.summary}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-xs">
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-surface-2/60 p-2 text-center">
                      <div>
                        <span className="block text-[9px] font-bold uppercase text-muted">Users</span>
                        <strong className="font-mono text-ink tabular-nums">
                          {policy.user_count ?? '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold uppercase text-muted">Sessions</span>
                        <strong className="font-mono text-ink tabular-nums">
                          {policy.active_session_count ?? 0}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold uppercase text-muted">2FA</span>
                        <strong className="font-mono text-accent-cyan tabular-nums">
                          {policy.mfa_pct !== undefined ? `${policy.mfa_pct}%` : '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[9px] font-bold uppercase text-muted">7d Audit</span>
                        <strong className="font-mono text-brand-text tabular-nums">
                          {policy.recent_events_7d ?? 0}
                        </strong>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted font-medium">Capability Footprint</span>
                        <strong className="font-mono text-ink">
                          {policy.permissions.length} perms ({policy.privilege_coverage_pct ?? 0}%)
                        </strong>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className="h-full rounded-full bg-brand"
                          style={{
                            width: `${Math.max(6, Math.min(100, policy.privilege_coverage_pct ?? 10))}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="rounded-xl border border-line bg-surface-2/60 p-2.5 text-ink-2">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted">
                        Data Boundary
                      </span>
                      {policy.data_boundary}
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1">
                        Guardrails &amp; Restrictions
                      </span>
                      <ul className="space-y-1 text-muted">
                        {policy.restrictions.map((item) => (
                          <li key={item} className="flex items-start gap-1.5">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-accent-amber mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Permission Capability Matrix Table */}
          <Card className="overflow-hidden">
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle id={captionId}>Cross-Role Permission Matrix</CardTitle>
                <CardDescription>
                  Server-enforced capabilities mapped across every application domain.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={permQuery}
                  onChange={(e) => setPermQuery(e.target.value)}
                  placeholder="Search capability…"
                  aria-label="Search capabilities"
                  className="h-9 sm:w-44 text-xs"
                />
                <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-surface-2 p-1">
                  {domains.map((domain) => (
                    <button
                      key={domain}
                      type="button"
                      onClick={() => setDomainFilter(domain)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                        domainFilter === domain
                          ? 'bg-brand text-brand-ink shadow-soft'
                          : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {domain}
                    </button>
                  ))}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div
                tabIndex={0}
                role="region"
                aria-labelledby={captionId}
                className="table-region rounded-2xl border border-line"
              >
                <table className="dbi-table text-left text-xs">
                  <thead>
                    <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Capability</th>
                      <th className="px-3 py-3">Domain</th>
                      {data.roles.map((r) => (
                        <th key={r.role} className="px-3 py-3 text-center">
                          {r.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredPermissions.map((perm) => (
                      <tr key={perm.key} className="hover:bg-surface-2/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink">{perm.label}</p>
                          <p className="text-[11px] text-muted">{perm.description}</p>
                        </td>
                        <td className="px-3 py-3 font-medium text-ink-2">{perm.domain}</td>
                        {data.roles.map((r) => {
                          const allowed = r.permissions.includes(perm.key)
                          return (
                            <td key={r.role} className="px-3 py-3 text-center">
                              {allowed ? (
                                <span
                                  aria-label={`${r.label}: allowed`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-cyan-soft text-accent-cyan"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </span>
                              ) : (
                                <span
                                  aria-label={`${r.label}: denied`}
                                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-surface-2 text-muted/60"
                                >
                                  <X className="h-3 w-3" />
                                </span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}

import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Ban,
  CheckCircle2,
  ClipboardCheck,
  KeyRound,
  LockKeyhole,
  MonitorSmartphone,
  ScrollText,
  ShieldCheck,
  Unlock,
  Users,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { Input, Select } from '../components/ui/input'
import { ModalDialog } from '../components/ui/ModalDialog'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusPill } from '../components/ui/StatusPill'
import { fmtDate, fmtDateTime, initials, roleLabel } from '../lib'
import type {
  AuditAnchor,
  ConfigIssue,
  EodRun,
  OutboxEvent,
  Reconciliation,
  Role,
  SessionInfo,
  User,
} from '../types'

const ROLES: Role[] = ['customer', 'teller', 'manager', 'compliance', 'auditor', 'admin']

function detailNumber(details: Record<string, unknown>, key: string, nested?: string): number {
  const source = nested ? (details[nested] as Record<string, unknown> | undefined) : details
  const value = source?.[key]
  return typeof value === 'number' ? value : 0
}

export default function Admin() {
  const { user: currentUser } = useAuth()
  const [tab, setTab] = useState<'users' | 'ops'>('users')
  const [users, setUsers] = useState<User[]>([])
  const [userQuery, setUserQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<Role | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [sessionUser, setSessionUser] = useState<User | null>(null)
  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionBusy, setSessionBusy] = useState(false)

  const [configIssues, setConfigIssues] = useState<ConfigIssue[]>([])
  const [outbox, setOutbox] = useState<OutboxEvent[]>([])
  const [anchors, setAnchors] = useState<AuditAnchor[]>([])
  const [eodRuns, setEodRuns] = useState<EodRun[]>([])
  const [reconciliation, setReconciliation] = useState<Reconciliation | null>(null)
  const [opsBusy, setOpsBusy] = useState(false)

  const captionId = useId()

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      const [u, cfg, ob, an, eod, recon] = await Promise.all([
        api.users(),
        api.opsConfig().catch(() => []),
        api.opsOutbox('pending').catch(() => []),
        api.opsAuditAnchors(10).catch(() => []),
        api.opsEodRuns(10).catch(() => []),
        api.opsReconciliation().catch(() => null),
      ])
      setUsers(u)
      setConfigIssues(cfg)
      setOutbox(ob)
      setAnchors(an)
      setEodRuns(eod)
      setReconciliation(recon)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load admin data')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  function flash(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 4000)
  }

  async function changeRole(user: User, role: string) {
    if (role === user.role) return
    setBusyId(user.id)
    setError('')
    try {
      const updated = await api.updateRole(user.id, role)
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      flash(`${updated.full_name} is now ${roleLabel[updated.role] ?? updated.role}.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not change role')
    } finally {
      setBusyId(null)
    }
  }

  async function changeStatus(user: User) {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active'
    if (
      nextStatus === 'suspended' &&
      !window.confirm(`Suspend ${user.full_name}? All sessions will be revoked.`)
    ) {
      return
    }
    setBusyId(user.id)
    setError('')
    try {
      const updated = await api.updateUserStatus(user.id, nextStatus)
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      flash(`${updated.full_name} is now ${updated.status}.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update user status')
    } finally {
      setBusyId(null)
    }
  }

  async function unlock(user: User) {
    setBusyId(user.id)
    setError('')
    try {
      const response = await api.unlockUser(user.id)
      flash(`${user.full_name}: ${response.message.toLowerCase()}.`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not unlock user')
    } finally {
      setBusyId(null)
    }
  }

  async function openSessions(user: User) {
    setSessionUser(user)
    setSessions([])
    setSessionsLoading(true)
    setError('')
    try {
      setSessions(await api.userSessions(user.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load sessions')
    } finally {
      setSessionsLoading(false)
    }
  }

  async function revokeSessions(user: User) {
    if (!window.confirm(`Revoke every session for ${user.full_name}?`)) return
    setSessionBusy(true)
    setError('')
    try {
      const response = await api.revokeUserSessions(user.id)
      flash(response.message)
      setSessions(await api.userSessions(user.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not revoke sessions')
    } finally {
      setSessionBusy(false)
    }
  }

  async function rotate() {
    try {
      const response = await api.rotateKeys()
      flash(response.message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Rotation request failed')
    }
  }

  async function processOutbox() {
    setOpsBusy(true)
    setError('')
    try {
      const res = await api.opsProcessOutbox(100)
      flash(res.message)
      setOutbox(await api.opsOutbox('pending'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not process outbox')
    } finally {
      setOpsBusy(false)
    }
  }

  async function anchorAudit() {
    setOpsBusy(true)
    setError('')
    try {
      const res = await api.opsAnchorAudit()
      flash(res.message)
      setAnchors(await api.opsAuditAnchors(10))
      setOutbox(await api.opsOutbox('pending'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not anchor audit')
    } finally {
      setOpsBusy(false)
    }
  }

  async function runEod() {
    setOpsBusy(true)
    setError('')
    try {
      const run = await api.opsRunEod()
      flash(`EOD ${run.business_date} finished: ${run.status}.`)
      setEodRuns(await api.opsEodRuns(10))
      setReconciliation(await api.opsReconciliation())
      setOutbox(await api.opsOutbox('pending'))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not run EOD reconciliation')
    } finally {
      setOpsBusy(false)
    }
  }

  const counts = ROLES.map((role) => ({
    role,
    count: users.filter((user) => user.role === role).length,
  }))
  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false
    const q = userQuery.trim().toLowerCase()
    if (!q) return true
    return u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Identity & Operations"
        title="Admin Console"
        subtitle="Manage RBAC roles, user lockouts, active sessions, outbox dispatch, audit checkpoints, and EOD reconciliation."
        actions={
          <>
            <div className="inline-flex rounded-xl border border-line bg-surface p-1">
              <button
                type="button"
                onClick={() => setTab('users')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'users' ? 'bg-brand text-brand-ink' : 'text-ink-2'
                }`}
              >
                Users & RBAC
              </button>
              <button
                type="button"
                onClick={() => setTab('ops')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'ops' ? 'bg-brand text-brand-ink' : 'text-ink-2'
                }`}
              >
                Ops & EOD
              </button>
            </div>
            <Link to="/access-matrix">
              <Button variant="outline" size="sm">
                <LockKeyhole className="h-4 w-4" />
                RBAC Matrix
              </Button>
            </Link>
            <Link to="/audit">
              <Button variant="outline" size="sm">
                <ScrollText className="h-4 w-4" />
                Audit Log
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={rotate}>
              <KeyRound className="h-4 w-4" />
              Request key rotation
            </Button>
          </>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {tab === 'users' ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {counts.map((item, idx) => {
              const borders = [
                'border-t-brand',
                'border-t-accent-cyan',
                'border-t-accent-amber',
                'border-t-accent-rose',
                'border-t-accent-indigo',
                'border-t-accent-cyan',
              ]
              const active = roleFilter === item.role
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => setRoleFilter((curr) => (curr === item.role ? 'all' : item.role))}
                  className="text-left"
                >
                  <Card
                    className={`overflow-hidden border-t-2 transition-all ${borders[idx % borders.length]} ${
                      active ? 'ring-2 ring-brand/40' : 'hover:border-brand/50'
                    }`}
                  >
                    <CardContent className="p-4">
                      <span className="text-[11px] font-semibold text-muted">
                        {roleLabel[item.role]}
                      </span>
                      <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
                        {item.count}
                      </p>
                    </CardContent>
                  </Card>
                </button>
              )
            })}
          </div>

          <Card className="overflow-hidden">
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle id={captionId}>Team & customers</CardTitle>
                <CardDescription>
                  {users.filter((u) => u.status === 'active').length} of {users.length} active
                  {roleFilter !== 'all' ? ` · filtered by ${roleLabel[roleFilter]}` : ''}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Filter name or email…"
                  aria-label="Filter users by name or email"
                  className="h-9 sm:w-52 text-xs"
                />
                <Select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as Role | 'all')}
                  aria-label="Filter by role"
                  selectSize="sm"
                  wrapperClassName="w-36"
                >
                  <option value="all">All roles</option>
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {roleLabel[role]}
                    </option>
                  ))}
                </Select>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Users className="h-4 w-4 text-brand-text" /> {filteredUsers.length}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <p className="py-8 text-center text-sm text-muted">Loading directory…</p>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={captionId}
                  className="table-region rounded-2xl border border-line"
                >
                  <table className="dbi-table text-left text-sm">
                    <thead>
                      <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                        <th className="px-4 py-3">Name</th>
                        <th className="px-4 py-3">Email</th>
                        <th className="px-4 py-3">Role</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Joined</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filteredUsers.map((user) => (
                        <tr key={user.id} className="hover:bg-surface-2/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-display text-xs font-bold text-brand-text">
                                {initials(user.full_name)}
                              </span>
                              <strong className="font-semibold text-ink">{user.full_name}</strong>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-2">{user.email}</td>
                          <td className="px-4 py-3">
                            <Select
                              value={user.role}
                              disabled={busyId === user.id || user.id === currentUser?.id}
                              aria-label={`Role for ${user.full_name}`}
                              onChange={(e) => changeRole(user, e.target.value)}
                              selectSize="sm"
                              wrapperClassName="w-44"
                            >
                              {ROLES.map((role) => (
                                <option key={role} value={role}>
                                  {roleLabel[role]}
                                </option>
                              ))}
                            </Select>
                          </td>
                          <td className="px-4 py-3">
                            <StatusPill status={user.status} />
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-muted">
                            {fmtDate(user.created_at)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex justify-end gap-1">
                              <button
                                type="button"
                                title={
                                  user.id === currentUser?.id
                                    ? 'You cannot change your own status'
                                    : user.status === 'active'
                                      ? 'Suspend user'
                                      : 'Reactivate user'
                                }
                                aria-label={
                                  user.status === 'active' ? 'Suspend user' : 'Reactivate user'
                                }
                                disabled={busyId === user.id || user.id === currentUser?.id}
                                onClick={() => changeStatus(user)}
                                className="rounded-lg p-2 text-ink-2 hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                              >
                                {user.status === 'active' ? (
                                  <Ban className="h-4 w-4" />
                                ) : (
                                  <CheckCircle2 className="h-4 w-4 text-brand-text" />
                                )}
                              </button>
                              <button
                                type="button"
                                title="Clear login lockout"
                                aria-label="Clear login lockout"
                                disabled={busyId === user.id}
                                onClick={() => unlock(user)}
                                className="rounded-lg p-2 text-ink-2 hover:bg-surface-2 hover:text-ink"
                              >
                                <Unlock className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                title="View sessions"
                                aria-label="View sessions"
                                onClick={() => openSessions(user)}
                                className="rounded-lg p-2 text-ink-2 hover:bg-surface-2 hover:text-ink"
                              >
                                <MonitorSmartphone className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>EOD Reconciliation</CardTitle>
                <CardDescription>
                  {reconciliation
                    ? `Trial balance ${reconciliation.status} · diff ${detailNumber(reconciliation.details, 'difference_paise', 'trial_balance')} paise · ${detailNumber(reconciliation.details, 'exception_count')} exceptions`
                    : 'Snapshot unavailable'}
                </CardDescription>
              </div>
              <Button size="sm" onClick={runEod} disabled={opsBusy}>
                <ClipboardCheck className="h-4 w-4" />
                {opsBusy ? 'Running…' : 'Run EOD'}
              </Button>
            </CardHeader>
            <CardContent>
              {eodRuns.length === 0 ? (
                <p className="text-xs text-muted">No EOD runs recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {eodRuns.map((run) => (
                    <div
                      key={run.id}
                      className="flex items-center justify-between rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong className="font-mono text-ink">{run.business_date}</strong>
                        <span className="ml-2 text-muted">
                          {detailNumber(run.details, 'exception_count')} exceptions
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusPill status={run.status} />
                        <span className="text-muted">{fmtDateTime(run.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Transactional Outbox</CardTitle>
                <CardDescription>{outbox.length} pending event(s)</CardDescription>
              </div>
              <Button size="sm" variant="secondary" onClick={processOutbox} disabled={opsBusy}>
                Process outbox
              </Button>
            </CardHeader>
            <CardContent>
              {outbox.length === 0 ? (
                <p className="text-xs text-muted">No pending events in queue.</p>
              ) : (
                <div className="space-y-2">
                  {outbox.slice(0, 8).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong className="font-mono text-ink">{ev.topic}</strong>
                        <span className="ml-2 text-muted">
                          {ev.aggregate_type} {ev.aggregate_id?.slice(0, 8) ?? ''}
                        </span>
                      </div>
                      <span className="text-muted">{fmtDateTime(ev.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <div>
                <CardTitle>Audit Anchors</CardTitle>
                <CardDescription>Recorded audit-chain head snapshots</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={anchorAudit} disabled={opsBusy}>
                Anchor audit head
              </Button>
            </CardHeader>
            <CardContent>
              {anchors.length === 0 ? (
                <p className="text-xs text-muted">No anchors recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {anchors.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong className="font-mono text-brand-text">
                          Checkpoint #{a.id.slice(0, 8)}
                        </strong>
                        <span className="ml-2 text-muted">{a.record_count} records verified</span>
                      </div>
                      <span className="text-muted">{fmtDateTime(a.created_at)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Runtime Configuration</CardTitle>
              <CardDescription>{configIssues.length} issue(s) reported</CardDescription>
            </CardHeader>
            <CardContent>
              {configIssues.length === 0 ? (
                <p className="text-xs text-brand-text font-semibold">No config issues reported.</p>
              ) : (
                <div className="space-y-2">
                  {configIssues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 text-xs"
                    >
                      <strong className="uppercase font-mono text-accent-amber">
                        {issue.level}
                      </strong>
                      <p className="mt-0.5 text-ink-2">{issue.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* User Sessions Modal */}
      <ModalDialog
        open={Boolean(sessionUser)}
        onClose={() => setSessionUser(null)}
        kicker="ACTIVE SESSIONS"
        title={sessionUser?.full_name ?? 'Sessions'}
        subtitle={sessionUser?.email}
      >
        <div className="space-y-4">
          {sessionsLoading ? (
            <p className="py-6 text-center text-sm text-muted">Loading sessions…</p>
          ) : sessions.length === 0 ? (
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-4">
              <ShieldCheck className="h-5 w-5 text-brand-text" />
              <div>
                <strong className="block text-sm text-ink">No active sessions</strong>
                <span className="text-xs text-muted">The user must sign in again.</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 p-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <MonitorSmartphone className="h-4 w-4 text-brand-text" />
                    <div>
                      <strong className="block text-ink">{session.device ?? 'Unknown device'}</strong>
                      <span className="text-muted">Started {fmtDateTime(session.created_at)}</span>
                    </div>
                  </div>
                  <span className="text-muted">Exp {fmtDateTime(session.expires_at)}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
            {sessionUser?.id === currentUser?.id ? (
              <span className="text-xs text-muted">
                Use Security & Theme to revoke your own sessions.
              </span>
            ) : (
              sessionUser && (
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={sessionBusy}
                  onClick={() => revokeSessions(sessionUser)}
                >
                  <Ban className="h-3.5 w-3.5" />
                  {sessionBusy ? 'Revoking…' : 'Revoke all sessions'}
                </Button>
              )
            )}
            <Button size="sm" variant="outline" onClick={() => setSessionUser(null)}>
              Close
            </Button>
          </div>
        </div>
      </ModalDialog>
    </div>
  )
}

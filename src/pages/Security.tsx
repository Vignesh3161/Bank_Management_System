import { useEffect, useId, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Copy,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react'
import { api } from '../api'
import { useAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { QrCodeBox } from '../components/ui/QrCodeBox'
import { fmtDateTime } from '../lib'
import type { MfaSetup, SessionInfo } from '../types'

export default function Security() {
  const { logout, user } = useAuth()
  const navigate = useNavigate()

  const [sessions, setSessions] = useState<SessionInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [mfaSetup, setMfaSetup] = useState<MfaSetup | null>(null)
  const [mfaCode, setMfaCode] = useState('')
  const [mfaDisablePassword, setMfaDisablePassword] = useState('')
  const [mfaDisableCode, setMfaDisableCode] = useState('')

  const curPwId = useId()
  const newPwId = useId()
  const confPwId = useId()
  const mfaCodeId = useId()
  const disPwId = useId()
  const disCodeId = useId()

  async function refresh() {
    setLoading(true)
    setError('')
    try {
      setSessions(await api.sessions())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load sessions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match')
      return
    }
    setBusy(true)
    try {
      const result = await api.changePassword(currentPassword, newPassword)
      sessionStorage.setItem('dbi.notice', result.message)
      await logout().catch(() => undefined)
      navigate('/login', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not change password')
    } finally {
      setBusy(false)
    }
  }

  async function revokeAll() {
    if (!window.confirm('Revoke every active session? You will need to sign in again.')) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api.revokeSessions()
      sessionStorage.setItem('dbi.notice', result.message)
      await logout().catch(() => undefined)
      navigate('/login', { replace: true })
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not revoke sessions')
    } finally {
      setBusy(false)
    }
  }

  async function startMfa() {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      setMfaSetup(await api.mfaSetup())
      setNotice('MFA secret generated. Add it to an authenticator app, then confirm with a 6-digit code.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start MFA setup')
    } finally {
      setBusy(false)
    }
  }

  async function confirmMfa(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api.mfaConfirm(mfaCode)
      setNotice(result.message)
      setMfaSetup(null)
      setMfaCode('')
      window.location.reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not enable MFA')
    } finally {
      setBusy(false)
    }
  }

  async function disableMfa(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api.mfaDisable(mfaDisablePassword, mfaDisableCode)
      setNotice(result.message)
      setMfaDisablePassword('')
      setMfaDisableCode('')
      window.location.reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not disable MFA')
    } finally {
      setBusy(false)
    }
  }

  async function copySecret() {
    if (!mfaSetup) return
    await navigator.clipboard?.writeText(mfaSetup.secret)
    setNotice('MFA secret copied.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Account Security"
        title="Security"
        subtitle="Manage your password, two-step authenticator app, and signed-in devices."
        actions={
          <Button
            variant="destructive"
            size="sm"
            onClick={revokeAll}
            disabled={busy || sessions.length === 0}
          >
            <LogOut className="h-4 w-4" />
            Sign out everywhere
          </Button>
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 items-start">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Change password</CardTitle>
              <CardDescription>10+ chars, upper, lower, number.</CardDescription>
            </div>
            <KeyRound className="h-5 w-5 text-brand-text" />
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4">
              <div>
                <label htmlFor={curPwId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Current password
                </label>
                <Input
                  id={curPwId}
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div>
                <label htmlFor={newPwId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  New password
                </label>
                <Input
                  id={newPwId}
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={10}
                  required
                />
              </div>
              <div>
                <label htmlFor={confPwId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Confirm new password
                </label>
                <Input
                  id={confPwId}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={10}
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? 'Updating…' : 'Update password'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Authenticator MFA</CardTitle>
              <CardDescription>
                Status:{' '}
                <strong className={user?.mfa_enrolled ? 'text-brand-text' : 'text-ink'}>
                  {user?.mfa_enrolled ? 'Enabled' : 'Not enabled'}
                </strong>
              </CardDescription>
            </div>
            <Smartphone className="h-5 w-5 text-brand-text" />
          </CardHeader>
          <CardContent>
            {!user?.mfa_enrolled ? (
              !mfaSetup ? (
                <Button onClick={startMfa} disabled={busy} className="w-full">
                  Set up MFA
                </Button>
              ) : (
                <form onSubmit={confirmMfa} className="space-y-3.5">
                  <div className="flex justify-center">
                    <QrCodeBox
                      value={mfaSetup.otpauth_uri}
                      label={`${user?.full_name ?? 'Account'} · Authenticator 2FA`}
                      caption={user?.email}
                      size={168}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ink-2">
                      Secret key
                    </label>
                    <div className="flex gap-2">
                      <Input value={mfaSetup.secret} readOnly className="font-mono text-xs" />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={copySecret}
                        aria-label="Copy secret"
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-ink-2">
                      otpauth URI
                    </label>
                    <Input value={mfaSetup.otpauth_uri} readOnly className="font-mono text-xs" />
                  </div>
                  <div>
                    <label htmlFor={mfaCodeId} className="mb-1 block text-xs font-semibold text-ink-2">
                      Confirm 6-digit code
                    </label>
                    <Input
                      id={mfaCodeId}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="123456"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={busy}>
                    Enable MFA
                  </Button>
                </form>
              )
            ) : (
              <form onSubmit={disableMfa} className="space-y-3.5">
                <div>
                  <label htmlFor={disPwId} className="mb-1 block text-xs font-semibold text-ink-2">
                    Current password
                  </label>
                  <Input
                    id={disPwId}
                    type="password"
                    value={mfaDisablePassword}
                    onChange={(e) => setMfaDisablePassword(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor={disCodeId} className="mb-1 block text-xs font-semibold text-ink-2">
                    Current MFA code
                  </label>
                  <Input
                    id={disCodeId}
                    value={mfaDisableCode}
                    onChange={(e) => setMfaDisableCode(e.target.value)}
                    inputMode="numeric"
                    required
                  />
                </div>
                <Button type="submit" variant="destructive" className="w-full" disabled={busy}>
                  Disable MFA
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Active devices ({sessions.length})</CardTitle>
              <CardDescription>Devices currently signed in to your banking account.</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Refresh sessions"
              onClick={refresh}
              disabled={loading}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-6 text-center text-sm text-muted">Loading sessions…</p>
            ) : sessions.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-5 w-5" />}
                title="No active sessions"
                description="Sign in again to create a new refresh family."
              />
            ) : (
              <div className="space-y-2.5">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-2/60 p-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <MonitorSmartphone className="h-4 w-4 text-brand-text shrink-0" />
                      <div>
                        <strong className="block text-ink">
                          {session.device ?? 'Unknown device'}
                        </strong>
                        <span className="text-muted">Started {fmtDateTime(session.created_at)}</span>
                      </div>
                    </div>
                    <span className="text-muted shrink-0">
                      Exp {fmtDateTime(session.expires_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

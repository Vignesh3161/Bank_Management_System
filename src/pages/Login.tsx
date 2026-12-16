import { useId, useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react'
import { api, setAccessToken } from '../api'
import { useAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { BankLogo } from '../components/ui/BankLogo'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'

const DEMO_USERS = [
  { email: 'aarav@dbi.demo', role: 'Customer', tag: 'Retail' },
  { email: 'teller@dbi.demo', role: 'Teller', tag: 'Branch' },
  { email: 'manager@dbi.demo', role: 'Branch Manager', tag: 'Approvals' },
  { email: 'compliance@dbi.demo', role: 'Compliance', tag: 'Risk / KYC' },
  { email: 'auditor@dbi.demo', role: 'Auditor', tag: 'Audit Log' },
  { email: 'admin@dbi.demo', role: 'Admin', tag: 'Ops & GL' },
]

export default function Login() {
  const { login, user } = useAuth()
  const navigate = useNavigate()
  const emailId = useId()
  const passwordId = useId()
  const mfaId = useId()
  const fullNameId = useId()
  const resetTokenId = useId()
  const newPasswordId = useId()

  const [mode, setMode] = useState<'signin' | 'register' | 'reset'>('signin')
  const [email, setEmail] = useState('aarav@dbi.demo')
  const [password, setPassword] = useState('Demo@12345')
  const [fullName, setFullName] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [mfaCode, setMfaCode] = useState('')
  const [showMfa, setShowMfa] = useState(false)
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(() => {
    const message = sessionStorage.getItem('dbi.notice') ?? ''
    sessionStorage.removeItem('dbi.notice')
    return message
  })
  const [busy, setBusy] = useState(false)

  if (user) {
    return <Navigate to="/" replace />
  }

  async function submitSignIn(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await login(email, password, showMfa ? mfaCode : undefined)
      navigate('/', { replace: true })
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Sign in failed'
      setError(message)
      if (message.toLowerCase().includes('mfa')) setShowMfa(true)
    } finally {
      setBusy(false)
    }
  }

  async function submitRegister(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const res = await api.register(email.trim(), password, fullName.trim())
      setAccessToken(res.access_token)
      window.location.replace('/')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Registration failed')
    } finally {
      setBusy(false)
    }
  }

  async function requestReset(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await api.requestPasswordReset(email)
      setNotice(result.message)
      if (result.reset_token) {
        setResetToken(result.reset_token)
        setNotice(`${result.message} Recovery token populated below.`)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not request password reset')
    } finally {
      setBusy(false)
    }
  }

  async function confirmReset(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const result = await api.confirmPasswordReset(resetToken, newPassword)
      setMode('signin')
      setResetToken('')
      setNewPassword('')
      setPassword('')
      setNotice(result.message)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not reset password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.1fr_1fr] bg-canvas text-ink">
      {/* Left Multi-Chromatic 3D Obsidian & Terracotta Hero */}
      <section className="relative overflow-hidden flex flex-col justify-between p-8 sm:p-12 lg:p-14 bg-[#16171d] text-white">
        <picture aria-hidden="true" className="pointer-events-none absolute inset-0">
          <source srcSet="/images/login-hero.webp" type="image/webp" />
          <img
            src="/images/login-hero.jpg"
            alt=""
            width={1376}
            height={768}
            fetchPriority="high"
            decoding="async"
            className="h-full w-full object-cover opacity-75"
          />
        </picture>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(170deg, rgba(22, 23, 29, 0.78) 0%, rgba(22, 23, 29, 0.42) 48%, rgba(22, 23, 29, 0.94) 100%)',
          }}
        />
        <div className="relative z-10">
          <BankLogo size="lg" tone="dark" subtitle="Digital Bank of India" />
        </div>

        <div className="relative z-10 my-12 max-w-lg">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_0_4px_rgba(56,189,248,0.28)]" />
            Real-Time Core Banking
          </div>
          <h1 className="mt-5 font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.1] drop-shadow-sm">
            Modern banking built for instant control.
          </h1>
          <p className="mt-4 text-sm sm:text-base text-white/85 leading-relaxed max-w-md">
            Instant account transfers, customizable card controls, automated loan management, and
            live financial insights in one unified banking platform.
          </p>

          <ul className="mt-8 grid gap-3 text-sm text-white/95">
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-500/25 border border-sky-300/30 text-sky-200 backdrop-blur-sm">
                <ShieldCheck className="h-4 w-4" />
              </span>
              Two-factor authenticator protection and device session controls
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-500/25 border border-orange-300/30 text-orange-200 backdrop-blur-sm">
                <LockKeyhole className="h-4 w-4" />
              </span>
              Real-time transfer monitoring, OTP checks & branch approvals
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/25 border border-amber-300/30 text-amber-200 backdrop-blur-sm">
                <Sparkles className="h-4 w-4" />
              </span>
              Smart spending analytics & instant activity search
            </li>
          </ul>
        </div>

        <p className="relative z-10 text-xs text-white/70">
          Digital Bank of India · Personal, Branch &amp; Treasury Banking
        </p>
      </section>

      {/* Right Auth Panel */}
      <section className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-6 sm:p-8 shadow-float">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
                {mode === 'reset'
                  ? 'Password Reset'
                  : mode === 'register'
                    ? 'Customer Onboarding'
                    : 'Secure Sign In'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
                {mode === 'reset'
                  ? 'Reset password'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Welcome back'}
              </h2>
            </div>
          </div>
          <p className="mt-1 mb-5 text-xs text-muted">
            {mode === 'reset'
              ? 'Request a reset token, then set a new password. Existing sessions are revoked.'
              : mode === 'register'
                ? 'Open your personal banking profile in seconds.'
                : 'Sign in to access your banking workspace.'}
          </p>

          <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
          <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

          <form
            onSubmit={
              mode === 'reset'
                ? resetToken
                  ? confirmReset
                  : requestReset
                : mode === 'register'
                  ? submitRegister
                  : submitSignIn
            }
            className="space-y-4"
          >
            {mode === 'register' && (
              <div>
                <label htmlFor={fullNameId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Full name
                </label>
                <Input
                  id={fullNameId}
                  name="full_name"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  minLength={2}
                  required
                />
              </div>
            )}

            <div>
              <label htmlFor={emailId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Email address
              </label>
              <Input
                id={emailId}
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label htmlFor={passwordId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Password
                </label>
                <div className="relative">
                  <Input
                    id={passwordId}
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={mode === 'register' ? 10 : 1}
                    required
                    className="pr-11"
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-1.5 flex items-center justify-center rounded-lg px-2 text-muted hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            {mode === 'signin' && showMfa && (
              <div>
                <label htmlFor={mfaId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  MFA authenticator code
                </label>
                <Input
                  id={mfaId}
                  name="mfa_code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="6-digit authenticator code"
                />
              </div>
            )}

            {mode === 'reset' && (
              <>
                <div>
                  <label htmlFor={resetTokenId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                    Reset token
                  </label>
                  <Input
                    id={resetTokenId}
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    placeholder="Enter verification reset token"
                  />
                </div>
                {resetToken && (
                  <div>
                    <label htmlFor={newPasswordId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      New password
                    </label>
                    <Input
                      id={newPasswordId}
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={10}
                      placeholder="10+ chars with upper, lower, number"
                      required
                    />
                  </div>
                )}
              </>
            )}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? 'Please wait…'
                : mode === 'reset'
                  ? resetToken
                    ? 'Set new password'
                    : 'Request reset token'
                  : mode === 'register'
                    ? 'Create account'
                    : 'Sign in'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => {
                setMode((m) => (m === 'reset' ? 'signin' : 'reset'))
                setError('')
                setNotice('')
              }}
              className="inline-flex items-center gap-1.5 font-semibold text-brand-text hover:underline"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {mode === 'reset' ? 'Back to sign in' : 'Forgot password?'}
            </button>

            <div className="flex items-center gap-3">
              {mode === 'signin' && !showMfa && (
                <button
                  type="button"
                  onClick={() => setShowMfa(true)}
                  className="inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-brand-text" />
                  MFA
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode((m) => (m === 'register' ? 'signin' : 'register'))
                  setError('')
                  setNotice('')
                  if (mode === 'signin') {
                    setEmail('')
                    setPassword('')
                  }
                }}
                className="inline-flex items-center gap-1 font-semibold text-ink-2 hover:text-ink"
              >
                <UserPlus className="h-3.5 w-3.5 text-brand-text" />
                {mode === 'register' ? 'Sign in' : 'Register'}
              </button>
            </div>
          </div>

          {mode === 'signin' && (
            <div className="mt-6 border-t border-line pt-5">
              <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold text-muted">
                <span>Quick account switch</span>
                <span className="font-mono">Demo@12345</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_USERS.map((demo) => {
                  const active = email === demo.email
                  return (
                    <button
                      key={demo.email}
                      type="button"
                      onClick={() => {
                        setEmail(demo.email)
                        setPassword('Demo@12345')
                        setMfaCode('')
                        setShowMfa(false)
                      }}
                      className={`rounded-xl border px-3 py-2 text-left transition-all ${
                        active
                          ? 'border-brand bg-brand-soft text-ink'
                          : 'border-line bg-surface-2/60 text-ink-2 hover:border-brand'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <strong className="text-xs font-bold text-ink">{demo.role}</strong>
                        <span className="rounded bg-surface px-1.5 py-0.5 text-[9px] font-semibold text-muted">
                          {demo.tag}
                        </span>
                      </div>
                      <span className="mt-0.5 block truncate font-mono text-[10px] text-muted">
                        {demo.email}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

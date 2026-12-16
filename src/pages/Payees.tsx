import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Plus, Trash2, UserRoundPlus } from 'lucide-react'
import { api } from '../api'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { fmtDate } from '../lib'
import type { Payee } from '../types'

export default function Payees() {
  const [payees, setPayees] = useState<Payee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [name, setName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [ifsc, setIfsc] = useState('DBIN0000001')
  const [busy, setBusy] = useState(false)

  const nameId = useId()
  const accId = useId()
  const ifscId = useId()

  async function refresh() {
    setLoading(true)
    try {
      setPayees(await api.payees())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load payees')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function addPayee(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api.addPayee({
        name: name.trim(),
        account_number: accountNumber.trim(),
        ifsc: ifsc.trim() || undefined,
        bank_name: 'Digital Bank of India',
      })
      setName('')
      setAccountNumber('')
      setNotice('Payee added. First transfer to a new payee (<24h) may trigger OTP step-up.')
      window.setTimeout(() => setNotice(''), 4500)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add payee')
    } finally {
      setBusy(false)
    }
  }

  async function remove(payee: Payee) {
    setError('')
    try {
      await api.deletePayee(payee.id)
      setPayees((current) => current.filter((item) => item.id !== payee.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not remove payee')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Trusted Recipients"
        title="Payees"
        subtitle="Saved beneficiaries for faster transfers. Newly added payees are risk-scored for the first 24 hours."
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.3fr_1fr] items-start">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Saved beneficiaries</CardTitle>
              <CardDescription>{payees.length} active recipients</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted">Loading payees…</p>
            ) : payees.length === 0 ? (
              <EmptyState
                icon={<UserRoundPlus className="h-5 w-5" />}
                title="No payees yet"
                description="Add a beneficiary using the form to speed up transfers."
              />
            ) : (
              <ul className="divide-y divide-line">
                {payees.map((payee) => (
                  <li key={payee.id} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-display text-sm font-bold text-brand-text">
                      {payee.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink text-sm">{payee.name}</p>
                      <p className="font-mono text-xs text-muted">
                        {payee.account_number} · {payee.ifsc ?? '—'}
                      </p>
                    </div>
                    <span className="hidden sm:inline text-xs text-muted">
                      Added {fmtDate(payee.created_at)}
                    </span>
                    <Link
                      to={`/?to=${encodeURIComponent(payee.account_number)}`}
                      className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-brand-text transition-colors hover:border-brand/60 hover:bg-brand-soft"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      Send
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(payee)}
                      aria-label={`Remove ${payee.name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-accent-coral-soft hover:text-accent-coral"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>New payee</CardTitle>
            <CardDescription>Verify beneficiary account details carefully before saving.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={addPayee} className="space-y-4">
              <div>
                <label htmlFor={nameId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Beneficiary name
                </label>
                <Input
                  id={nameId}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={120}
                  placeholder="Mira Patel"
                />
              </div>
              <div>
                <label htmlFor={accId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  Account number
                </label>
                <Input
                  id={accId}
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  required
                  minLength={8}
                  maxLength={20}
                  inputMode="numeric"
                  placeholder="201045678903"
                />
              </div>
              <div>
                <label htmlFor={ifscId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                  IFSC code
                </label>
                <Input
                  id={ifscId}
                  value={ifsc}
                  onChange={(e) => setIfsc(e.target.value.toUpperCase())}
                  maxLength={11}
                  className="font-mono"
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy ? 'Adding…' : 'Add payee'}
                <Plus className="h-4 w-4" />
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

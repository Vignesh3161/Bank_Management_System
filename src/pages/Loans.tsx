import { useEffect, useId, useState, type FormEvent } from 'react'
import { CalendarClock, Check, CheckCircle2, Plus, WalletCards, X } from 'lucide-react'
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
import { computeEmiPaise, fmtDate, money, rupeeToPaise } from '../lib'
import type { LoanOut, LoanRepaymentOut } from '../types'

const STAFF_FILTERS = ['all', 'pending', 'active', 'disbursed', 'closed', 'rejected'] as const

export default function Loans() {
  const user = useOptionalAuth()?.user ?? null
  const isStaff = user ? ['manager', 'compliance', 'admin'].includes(user.role) : false
  const canDecide = user ? ['manager', 'admin'].includes(user.role) : false

  const [loans, setLoans] = useState<LoanOut[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [applying, setApplying] = useState(false)
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({})

  const [loanType, setLoanType] = useState('personal')
  const [principalRupees, setPrincipalRupees] = useState('250000')
  const [interestRate, setInterestRate] = useState('10.5')
  const [tenure, setTenure] = useState('12')

  const [selectedLoan, setSelectedLoan] = useState<LoanOut | null>(null)
  const [repayments, setRepayments] = useState<LoanRepaymentOut[]>([])
  const [repayLoading, setRepayLoading] = useState(false)
  const [payingInst, setPayingInst] = useState<number | null>(null)

  const typeId = useId()
  const principalId = useId()
  const rateId = useId()
  const tenureId = useId()
  const captionId = useId()

  async function loadLoans() {
    setLoading(true)
    setError('')
    try {
      setLoans(isStaff ? await api.allLoans() : await api.myLoans())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load loans')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLoans()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaff])

  async function apply(event: FormEvent) {
    event.preventDefault()
    const principalPaise = rupeeToPaise(principalRupees)
    if (!Number.isFinite(principalPaise) || principalPaise <= 0) {
      setError('Enter a valid loan principal in INR')
      return
    }
    setError('')
    setNotice('')
    setApplying(true)
    try {
      const created = await api.applyLoan({
        loan_type: loanType,
        principal_amount: principalPaise,
        interest_rate: Number(interestRate),
        tenure_months: Number(tenure),
      })
      setLoans((prev) => [created, ...prev])
      setNotice('Loan application submitted and repayment schedule generated.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to apply for loan')
    } finally {
      setApplying(false)
    }
  }

  async function decideLoan(loan: LoanOut, decision: 'approve' | 'reject') {
    setDecidingId(loan.id)
    setError('')
    setNotice('')
    try {
      const updated = await api.decideLoan(
        loan.id,
        decision,
        decisionReasons[loan.id]?.trim() ||
          (decision === 'approve' ? 'Credit assessment approved' : 'Declined under underwriting policy'),
      )
      setLoans((prev) => prev.map((item) => (item.id === loan.id ? updated : item)))
      setNotice(
        decision === 'approve'
          ? `Loan ${loan.loan_number} approved.`
          : `Loan ${loan.loan_number} rejected.`,
      )
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Loan decision failed')
    } finally {
      setDecidingId(null)
    }
  }

  async function openSchedule(loan: LoanOut) {
    setSelectedLoan(loan)
    setRepayments([])
    setRepayLoading(true)
    setError('')
    try {
      setRepayments(await api.loanRepayments(loan.id))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load repayment schedule')
    } finally {
      setRepayLoading(false)
    }
  }

  async function payInstallment(installmentNumber: number) {
    if (!selectedLoan || isStaff) return
    setPayingInst(installmentNumber)
    setError('')
    try {
      const updated = await api.repayInstallment(selectedLoan.id, installmentNumber)
      setRepayments((prev) =>
        prev.map((r) => (r.installment_number === installmentNumber ? updated : r)),
      )
      setNotice(`Installment #${installmentNumber} marked paid.`)
      await loadLoans()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Repayment failed')
    } finally {
      setPayingInst(null)
    }
  }

  const visibleLoans =
    isStaff && statusFilter !== 'all'
      ? loans.filter((l) => l.status === statusFilter)
      : loans

  const totalPrincipal = loans.reduce((sum, l) => sum + l.principal_amount, 0)
  const totalOutstanding = loans.reduce((sum, l) => sum + l.outstanding_principal, 0)
  const activeCount = loans.filter((l) => l.status === 'active' || l.status === 'disbursed').length
  const pendingCount = loans.filter((l) => l.status === 'pending').length
  const previewEmi = computeEmiPaise(
    rupeeToPaise(principalRupees || '0'),
    Number(interestRate || 0),
    Number(tenure || 12),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isStaff ? 'Credit Governance' : 'Credit & Amortization'}
        title={isStaff ? (canDecide ? 'Loan Approvals & Book' : 'Loan Book Exposure') : 'Loans'}
        subtitle={
          isStaff
            ? canDecide
              ? 'Review pending customer loan applications, verify terms, and approve or reject credit facilities.'
              : 'Read-only oversight of customer loan exposure, disbursement statuses, and repayment schedules.'
            : 'Apply for personal, home, vehicle, or business credit and manage installment schedules.'
        }
        actions={
          isStaff ? (
            <div className="inline-flex flex-wrap rounded-xl border border-line bg-surface p-1">
              {STAFF_FILTERS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                    statusFilter === val
                      ? 'bg-brand text-brand-ink shadow-soft'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {val}
                </button>
              ))}
            </div>
          ) : undefined
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="overflow-hidden border-t-2 border-t-brand bg-gradient-to-br from-[#fff5f0] via-white to-white">
          <CardContent className="p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-brand-text">
              {isStaff ? 'Total Portfolio Principal' : 'Total Principal'}
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {money(totalPrincipal)}
            </p>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-t-2 border-t-accent-rose bg-gradient-to-br from-[#fff7ed] via-white to-white">
          <CardContent className="p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent-rose">
              Outstanding Balance
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {money(totalOutstanding)}
            </p>
          </CardContent>
        </Card>
        <Card className="overflow-hidden border-t-2 border-t-accent-cyan bg-gradient-to-br from-[#f0f9ff] via-white to-white">
          <CardContent className="p-5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-accent-cyan">
              {isStaff ? 'Active · Pending Review' : 'Active / Disbursed'}
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink tabular-nums">
              {isStaff ? `${activeCount} · ${pendingCount}` : activeCount}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Customer: Split Calculator + Portfolio | Staff: Full-Width Loan Governance Table */}
      <div className={isStaff ? 'space-y-6' : 'grid grid-cols-1 gap-6 xl:grid-cols-12 items-start'}>
        {!isStaff && (
          <Card className="xl:col-span-5 xl:sticky xl:top-32 prism-surface">
            <CardHeader>
              <CardTitle>Apply for a loan</CardTitle>
              <CardDescription>
                Preview your estimated monthly EMI in INR before submitting an application.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={apply} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={typeId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Loan type
                    </label>
                    <Select
                      id={typeId}
                      value={loanType}
                      onChange={(e) => setLoanType(e.target.value)}
                    >
                      <option value="personal">Personal Loan</option>
                      <option value="home">Home Loan</option>
                      <option value="vehicle">Vehicle Loan</option>
                      <option value="business">Business Loan</option>
                    </Select>
                  </div>
                  <div>
                    <label
                      htmlFor={principalId}
                      className="mb-1.5 block text-xs font-semibold text-ink-2"
                    >
                      Principal (INR)
                    </label>
                    <Input
                      id={principalId}
                      type="number"
                      min="1000"
                      step="100"
                      value={principalRupees}
                      onChange={(e) => setPrincipalRupees(e.target.value)}
                      className="font-mono tabular-nums"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor={rateId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Interest rate (% p.a.)
                    </label>
                    <Input
                      id={rateId}
                      type="number"
                      min="0.1"
                      step="0.1"
                      value={interestRate}
                      onChange={(e) => setInterestRate(e.target.value)}
                      className="font-mono tabular-nums"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor={tenureId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Tenure (months)
                    </label>
                    <Select
                      id={tenureId}
                      value={tenure}
                      onChange={(e) => setTenure(e.target.value)}
                    >
                      {[6, 12, 24, 36, 60, 120].map((m) => (
                        <option key={m} value={m}>
                          {m} months
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface-2/80 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      Estimated Monthly EMI
                    </p>
                    <p className="mt-0.5 font-display text-xl font-extrabold text-brand-text tabular-nums">
                      {money(previewEmi)} / mo
                    </p>
                  </div>
                  <Button type="submit" disabled={applying}>
                    <Plus className="h-4 w-4" />
                    {applying ? 'Submitting…' : 'Submit application'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Loans Table */}
        <Card className={`${isStaff ? '' : 'xl:col-span-7 '}overflow-hidden`}>
          <CardHeader>
            <CardTitle id={captionId}>{isStaff ? 'All bank loans' : 'My loans'}</CardTitle>
            <CardDescription>
              {isStaff
                ? 'Inspect repayment schedules or record underwriting decisions on pending applications.'
                : 'Click any loan to inspect or pay its repayment schedule.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-sm text-muted">Loading loans…</p>
            ) : visibleLoans.length === 0 ? (
              <EmptyState
                icon={<WalletCards className="h-5 w-5" />}
                title="No loans found"
                description={
                  isStaff
                    ? 'No loans match the selected status filter.'
                    : 'Submit a loan application to generate your repayment schedule.'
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
                  <thead>
                    <tr className="text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="px-4 py-3">Loan #</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3 text-right">Principal</th>
                      <th className="px-4 py-3 text-right">Outstanding</th>
                      <th className="px-4 py-3">Rate / Tenure</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {visibleLoans.map((loan) => (
                      <tr key={loan.id} className="hover:bg-surface-2/60">
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-ink">
                          {loan.loan_number}
                        </td>
                        <td className="px-4 py-3.5 capitalize text-ink-2">{loan.loan_type}</td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                          {money(loan.principal_amount)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-ink tabular-nums">
                          {money(loan.outstanding_principal)}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-muted tabular-nums">
                          {loan.interest_rate}% · {loan.tenure_months}m
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusPill status={loan.status} />
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {canDecide && loan.status === 'pending' && (
                              <>
                                <Input
                                  placeholder="Note"
                                  aria-label={`Decision note for ${loan.loan_number}`}
                                  value={decisionReasons[loan.id] ?? ''}
                                  onChange={(e) =>
                                    setDecisionReasons((prev) => ({
                                      ...prev,
                                      [loan.id]: e.target.value,
                                    }))
                                  }
                                  className="h-8 w-28 text-xs"
                                />
                                <Button
                                  size="sm"
                                  disabled={decidingId === loan.id}
                                  onClick={() => void decideLoan(loan, 'approve')}
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  disabled={decidingId === loan.id}
                                  onClick={() => void decideLoan(loan, 'reject')}
                                >
                                  <X className="h-3.5 w-3.5" />
                                  Reject
                                </Button>
                              </>
                            )}
                            <Button size="sm" variant="outline" onClick={() => openSchedule(loan)}>
                              <CalendarClock className="h-3.5 w-3.5" />
                              Schedule
                            </Button>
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
      </div>

      {/* Repayment Schedule Drawer */}
      <ModalDialog
        open={Boolean(selectedLoan)}
        onClose={() => setSelectedLoan(null)}
        variant="drawer"
        kicker="REPAYMENT SCHEDULE"
        title={selectedLoan?.loan_number ?? 'Repayments'}
        subtitle={
          selectedLoan
            ? `${selectedLoan.loan_type} · Principal ${money(selectedLoan.principal_amount)}`
            : undefined
        }
      >
        {repayLoading ? (
          <p className="py-8 text-center text-sm text-muted">Loading installments…</p>
        ) : repayments.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">No installments recorded.</p>
        ) : (
          <div className="space-y-3">
            {repayments.map((rep) => (
              <div
                key={rep.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface-2/60 p-3.5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-ink">
                      #{rep.installment_number}
                    </span>
                    <StatusPill status={rep.payment_status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">Due {fmtDate(rep.due_date)}</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold text-ink tabular-nums">
                    {money(rep.total_amount)}
                  </p>
                </div>
                {rep.payment_status === 'paid' ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text">
                    <CheckCircle2 className="h-4 w-4" /> Paid
                  </span>
                ) : !isStaff ? (
                  <Button
                    size="sm"
                    onClick={() => payInstallment(rep.installment_number)}
                    disabled={payingInst === rep.installment_number}
                  >
                    {payingInst === rep.installment_number ? 'Paying…' : 'Pay'}
                  </Button>
                ) : (
                  <span className="text-xs font-medium text-muted capitalize">
                    {rep.payment_status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </ModalDialog>
    </div>
  )
}

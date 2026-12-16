import { useEffect, useId, useState, type FormEvent } from 'react'
import { BadgeCheck, Check, FileUp, ShieldCheck, X } from 'lucide-react'
import { api } from '../api'
import { useOptionalAuth } from '../auth'
import { AlertBanner } from '../components/ui/AlertBanner'
import { Button } from '../components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card'
import { EmptyState } from '../components/ui/EmptyState'
import { Input, Select } from '../components/ui/input'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusPill } from '../components/ui/StatusPill'
import { fmtDate } from '../lib'
import type { KycRecordOut } from '../types'

const REVIEW_TABS = [
  { value: 'pending', label: 'Pending Review' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'all', label: 'All' },
] as const

const REVIEWABLE_STATUSES = new Set(['PENDING', 'DOCUMENT_SUBMITTED', 'UNDER_REVIEW'])

export default function Kyc() {
  const user = useOptionalAuth()?.user ?? null
  const isReviewer = user ? user.role === 'compliance' || user.role === 'admin' : false

  const [records, setRecords] = useState<KycRecordOut[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('pending')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [riskScores, setRiskScores] = useState<Record<string, string>>({})

  const [verificationType, setVerificationType] = useState('identity')
  const [documentType, setDocumentType] = useState('passport')
  const [documentNumber, setDocumentNumber] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const verTypeId = useId()
  const docTypeId = useId()
  const docNumId = useId()
  const fileId = useId()
  const captionId = useId()

  async function loadRecords(filter = statusFilter) {
    setLoading(true)
    setError('')
    try {
      setRecords(isReviewer ? await api.kycQueue(filter) : await api.myKyc())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load KYC records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRecords(statusFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReviewer, statusFilter])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setNotice('')
    setSubmitting(true)
    try {
      const formData = new FormData()
      formData.append('verification_type', verificationType)
      formData.append('document_type', documentType)
      if (documentNumber.trim()) formData.append('document_number', documentNumber.trim())
      if (selectedFile) formData.append('file', selectedFile)

      const record = await api.submitKyc(formData)
      setNotice('KYC submission received and queued for review.')
      setRecords((prev) => [record, ...prev])
      setVerificationType('identity')
      setDocumentType('passport')
      setDocumentNumber('')
      setSelectedFile(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to submit KYC')
    } finally {
      setSubmitting(false)
    }
  }

  async function decideKyc(record: KycRecordOut, decision: 'VERIFIED' | 'REJECTED') {
    setBusyId(record.id)
    setError('')
    setNotice('')
    const scoreRaw = Number(riskScores[record.id] ?? '')
    const riskScore =
      Number.isFinite(scoreRaw) && riskScores[record.id]?.trim()
        ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
        : decision === 'VERIFIED'
          ? 12
          : 75
    const rejectionReason =
      decision === 'REJECTED'
        ? reasons[record.id]?.trim() || 'Document verification failed compliance check'
        : undefined
    try {
      await api.reviewKyc(record.id, {
        status: decision,
        rejection_reason: rejectionReason,
        risk_score: riskScore,
      })
      setNotice(
        decision === 'VERIFIED'
          ? `KYC record ${record.id.slice(0, 8)} verified.`
          : `KYC record ${record.id.slice(0, 8)} rejected.`,
      )
      await loadRecords(statusFilter)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to record KYC decision')
    } finally {
      setBusyId(null)
    }
  }

  const verifiedCount = records.filter((r) => r.status === 'VERIFIED').length
  const pendingCount = records.filter((r) => REVIEWABLE_STATUSES.has(r.status)).length

  return (
    <div className="space-y-6">
      <PageHeader
        kicker={isReviewer ? 'Compliance Review Desk' : 'Identity & Compliance'}
        title={isReviewer ? 'KYC Review Queue' : 'KYC Verification'}
        subtitle={
          isReviewer
            ? 'Verify or reject customer identity submissions and assign KYC compliance risk scores.'
            : 'Submit identity, address, or income verification documents for compliance review.'
        }
        actions={
          isReviewer ? (
            <div className="inline-flex rounded-xl border border-line bg-surface p-1">
              {REVIEW_TABS.map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === tab.value
                      ? 'bg-brand text-brand-ink shadow-soft'
                      : 'text-ink-2 hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-text">
              <ShieldCheck className="h-4 w-4" />
              {verifiedCount} verified {verifiedCount === 1 ? 'record' : 'records'}
            </span>
          )
        }
      />

      <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />
      <AlertBanner tone="success" message={notice} onDismiss={() => setNotice('')} />

      {isReviewer ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted">
                  Loaded Records
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">
                  {records.length}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brand-text">
                  Awaiting Review
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-brand-text tabular-nums">
                  {pendingCount}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-accent-cyan">
                  Verified in View
                </span>
                <p className="mt-1 font-display text-2xl font-extrabold text-accent-cyan tabular-nums">
                  {verifiedCount}
                </p>
              </CardContent>
            </Card>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-muted">Loading KYC review queue…</p>
          ) : records.length === 0 ? (
            <EmptyState
              icon={<BadgeCheck className="h-5 w-5" />}
              title={`No ${statusFilter === 'all' ? '' : statusFilter.toLowerCase() + ' '}KYC submissions`}
              description="Customer document uploads appear here for compliance verification."
            />
          ) : (
            <div className="space-y-3">
              {records.map((record) => {
                const reviewable = REVIEWABLE_STATUSES.has(record.status)
                return (
                  <Card key={record.id}>
                    <CardContent className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="font-display text-sm font-bold text-ink">
                            {record.customer_name || `Customer ${record.customer_id.slice(0, 8)}`}
                          </strong>
                          <StatusPill status={record.status} />
                          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-ink-2">
                            {record.verification_type.replaceAll('_', ' ')}
                          </span>
                        </div>
                        <p className="text-xs text-muted">
                          {record.customer_email || record.customer_id} · Record{' '}
                          <span className="font-mono">{record.id.slice(0, 8)}</span> · Submitted{' '}
                          {fmtDate(record.created_at)}
                        </p>
                        {record.rejection_reason && (
                          <p className="text-xs font-medium text-accent-coral">
                            Rejection reason: {record.rejection_reason}
                          </p>
                        )}
                      </div>

                      {reviewable ? (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center shrink-0">
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            placeholder="Risk (0-100)"
                            aria-label={`Risk score for ${record.id}`}
                            value={riskScores[record.id] ?? ''}
                            onChange={(e) =>
                              setRiskScores((prev) => ({ ...prev, [record.id]: e.target.value }))
                            }
                            className="sm:w-32 font-mono text-xs"
                          />
                          <Input
                            placeholder="Review note / rejection reason"
                            aria-label={`Review note for ${record.id}`}
                            value={reasons[record.id] ?? ''}
                            onChange={(e) =>
                              setReasons((prev) => ({ ...prev, [record.id]: e.target.value }))
                            }
                            className="sm:w-52 text-xs"
                          />
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              disabled={busyId === record.id}
                              onClick={() => void decideKyc(record, 'VERIFIED')}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={busyId === record.id}
                              onClick={() => void decideKyc(record, 'REJECTED')}
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-right text-xs text-muted shrink-0">
                          <p>
                            Risk score:{' '}
                            <strong className="font-mono text-ink">
                              {record.risk_score ?? '—'}
                            </strong>
                          </p>
                          <p>
                            Reviewed {record.reviewed_at ? fmtDate(record.reviewed_at) : '—'}
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Identity & Trust Artwork Banner */}
          <Card className="overflow-hidden prism-surface">
            <div className="grid grid-cols-1 items-center gap-6 p-6 md:grid-cols-[1fr_260px]">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-accent-cyan-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-cyan">
                    Identity Tier
                  </span>
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand-text">
                    Address Proof
                  </span>
                  <span className="rounded-full bg-accent-amber-soft px-2.5 py-0.5 text-[11px] font-bold text-accent-amber">
                    Income Assessment
                  </span>
                </div>
                <h2 className="font-display text-lg font-extrabold text-ink">
                  Fast digital identity &amp; document verification
                </h2>
                <p className="text-sm text-muted max-w-xl">
                  Submit your identity, address, or income documents cleanly for compliance review and account tier upgrades.
                </p>
              </div>
              <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                <picture>
                  <source srcSet="/images/kyc-verify.webp" type="image/webp" />
                  <img
                    src="/images/kyc-verify.jpg"
                    alt="3D frosted security shield and identity verification prism"
                    width={1200}
                    height={896}
                    fetchPriority="high"
                    decoding="async"
                    className="h-36 w-full object-cover"
                  />
                </picture>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.35fr] items-start">
            <Card>
              <CardHeader>
                <CardTitle>Submit KYC document</CardTitle>
                <CardDescription>
                  Submitted documents are reviewed promptly by our verification team.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submit} className="space-y-4">
                  <div>
                    <label htmlFor={verTypeId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Verification type
                    </label>
                    <Select
                      id={verTypeId}
                      value={verificationType}
                      onChange={(e) => setVerificationType(e.target.value)}
                    >
                      <option value="identity">Identity Verification</option>
                      <option value="address">Address Verification</option>
                      <option value="income">Income Verification</option>
                    </Select>
                  </div>

                  <div>
                    <label htmlFor={docTypeId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Document type
                    </label>
                    <Select
                      id={docTypeId}
                      value={documentType}
                      onChange={(e) => setDocumentType(e.target.value)}
                    >
                      <option value="passport">Passport</option>
                      <option value="aadhaar">Aadhaar Card</option>
                      <option value="pan">PAN Card</option>
                      <option value="utility_bill">Utility Bill</option>
                    </Select>
                  </div>

                  <div>
                    <label htmlFor={docNumId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Document number
                    </label>
                    <Input
                      id={docNumId}
                      value={documentNumber}
                      onChange={(e) => setDocumentNumber(e.target.value)}
                      placeholder="Enter document number"
                      maxLength={50}
                    />
                  </div>

                  <div>
                    <label htmlFor={fileId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                      Upload document (optional)
                    </label>
                    <label
                      htmlFor={fileId}
                      className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-2/70 px-4 py-5 text-center transition-colors hover:border-brand/50"
                    >
                      <FileUp className="h-5 w-5 text-brand-text" />
                      <span className="text-xs font-semibold text-ink">
                        {selectedFile ? selectedFile.name : 'Choose PDF, PNG, or JPG'}
                      </span>
                      <span className="text-[11px] text-muted">
                        {selectedFile
                          ? `${Math.ceil(selectedFile.size / 1024)} KB attached`
                          : 'Click to browse local file'}
                      </span>
                      <input
                        id={fileId}
                        type="file"
                        className="visually-hidden"
                        onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                      />
                    </label>
                  </div>

                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? 'Submitting…' : 'Submit KYC'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle id={captionId}>Verification history</CardTitle>
                <CardDescription>Submitted KYC records and review outcomes.</CardDescription>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <p className="py-8 text-center text-sm text-muted">Loading KYC records…</p>
                ) : records.length === 0 ? (
                  <EmptyState
                    icon={<BadgeCheck className="h-5 w-5" />}
                    title="No KYC records yet"
                    description="Submit your first verification document using the form."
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
                          <th className="px-4 py-3">Type</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Record</th>
                          <th className="px-4 py-3">Submitted</th>
                          <th className="px-4 py-3">Reviewed</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {records.map((record) => (
                          <tr key={record.id} className="hover:bg-surface-2/60">
                            <td className="px-4 py-3.5 font-semibold capitalize text-ink">
                              {record.verification_type.replaceAll('_', ' ')}
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusPill status={record.status} />
                            </td>
                            <td className="px-4 py-3.5 font-mono text-xs text-muted">
                              {record.id.slice(0, 8)}…
                            </td>
                            <td className="px-4 py-3.5 text-xs text-muted">
                              {fmtDate(record.created_at)}
                            </td>
                            <td className="px-4 py-3.5 text-xs text-muted">
                              {record.reviewed_at ? fmtDate(record.reviewed_at) : '—'}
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
        </>
      )}
    </div>
  )
}

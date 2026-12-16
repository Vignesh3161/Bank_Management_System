import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, Camera, CheckCircle2, ImageUp, QrCode, ShieldCheck } from 'lucide-react'
import jsQR from 'jsqr'
import { api } from '../../api'
import { masked, money, rupeeToPaise } from '../../lib'
import type { Account, TransferResponse, UpiResolveOut } from '../../types'
import { AlertBanner } from './AlertBanner'
import { Button } from './button'
import { Input, Select } from './input'
import { ModalDialog } from './ModalDialog'

interface Props {
  open: boolean
  onClose: () => void
  accounts: Account[]
  defaultAccountId?: string
  onCompleted: (result: TransferResponse) => Promise<void>
}

export function QrScannerModal({
  open,
  onClose,
  accounts,
  defaultAccountId,
  onCompleted,
}: Props) {
  const [mode, setMode] = useState<'input' | 'camera' | 'upload'>('input')
  const [payload, setPayload] = useState('')
  const [resolved, setResolved] = useState<UpiResolveOut | null>(null)
  const [sourceId, setSourceId] = useState(defaultAccountId ?? accounts[0]?.id ?? '')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [otp, setOtp] = useState('')
  const [pending, setPending] = useState<TransferResponse | null>(null)
  const [resolving, setResolving] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const [cameraStatus, setCameraStatus] = useState('')
  const idemRef = useRef('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const inputId = useId()
  const fileId = useId()
  const accId = useId()
  const amtId = useId()
  const noteId = useId()
  const otpId = useId()

  useEffect(() => {
    if (defaultAccountId) {
      setSourceId(defaultAccountId)
    } else if (!sourceId && accounts[0]?.id) {
      setSourceId(accounts[0].id)
    }
  }, [defaultAccountId, accounts, sourceId])

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
  }

  useEffect(() => {
    if (!open) {
      stopCamera()
      setMode('input')
      setPayload('')
      setResolved(null)
      setPending(null)
      setOtp('')
      setAmount('')
      setNote('')
      setError('')
      setCameraStatus('')
      idemRef.current = ''
    }
  }, [open])

  async function resolveCode(raw: string) {
    const cleaned = raw.trim()
    if (cleaned.length < 3) {
      setError('Enter a UPI ID, UPI QR URI, or account number')
      return
    }
    setResolving(true)
    setError('')
    try {
      const target = await api.resolveUpi(cleaned)
      setResolved(target)
      setPayload(cleaned)
      if (target.amount_paise) {
        setAmount(String(target.amount_paise / 100))
      }
      if (target.note) {
        setNote(target.note)
      }
      idemRef.current = crypto.randomUUID()
      stopCamera()
      setMode('input')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not resolve payment QR')
    } finally {
      setResolving(false)
    }
  }

  // Camera scan loop using getUserMedia + jsQR
  useEffect(() => {
    if (!open || mode !== 'camera') {
      stopCamera()
      return
    }
    let active = true
    let timer = 0

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraStatus('Camera access unavailable in this browser. Upload a QR image or enter a UPI ID.')
        return
      }
      setCameraStatus('Point camera at a Digital Bank of India UPI QR code…')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        const video = videoRef.current
        if (video) {
          video.srcObject = stream
          await video.play()
        }
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')

        const tick = () => {
          if (!active || !videoRef.current || !ctx) return
          const v = videoRef.current
          if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth > 0 && v.videoHeight > 0) {
            canvas.width = v.videoWidth
            canvas.height = v.videoHeight
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
            const decoded = jsQR(imgData.data, imgData.width, imgData.height)
            if (decoded?.data) {
              void resolveCode(decoded.data)
              return
            }
          }
          timer = window.setTimeout(tick, 220)
        }
        timer = window.setTimeout(tick, 250)
      } catch {
        if (active) {
          setCameraStatus('Camera permission denied or no camera found. Use Upload QR or UPI ID instead.')
        }
      }
    }

    void start()
    return () => {
      active = false
      window.clearTimeout(timer)
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode])

  async function handleImageUpload(file: File | null) {
    if (!file) return
    setError('')
    try {
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('Could not read uploaded image'))
        img.src = objectUrl
      })
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth || img.width
      canvas.height = img.naturalHeight || img.height
      const ctx = canvas.getContext('2d')
      URL.revokeObjectURL(objectUrl)
      if (!ctx) throw new Error('Canvas unavailable')
      ctx.drawImage(img, 0, 0)
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const decoded = jsQR(imgData.data, imgData.width, imgData.height)
      if (!decoded?.data) {
        setError('No valid QR code found in the uploaded image.')
        return
      }
      await resolveCode(decoded.data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'QR image decode failed')
    }
  }

  async function submitPayment(event: FormEvent) {
    event.preventDefault()
    if (!resolved || !sourceId) return
    const paise = rupeeToPaise(amount)
    if (!Number.isFinite(paise) || paise <= 0) {
      setError('Enter a valid amount in INR')
      return
    }
    if (!idemRef.current) idemRef.current = crypto.randomUUID()
    setPaying(true)
    setError('')
    try {
      const result = await api.payUpi(
        {
          source_account_id: sourceId,
          upi_id_or_account: resolved.upi_id,
          amount_paise: paise,
          note: note.trim(),
        },
        idemRef.current,
      )
      if (result.requires_otp) {
        setPending(result)
      } else {
        await onCompleted(result)
        onClose()
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'UPI payment failed')
    } finally {
      setPaying(false)
    }
  }

  async function confirmOtp(event: FormEvent) {
    event.preventDefault()
    if (!pending) return
    setPaying(true)
    setError('')
    try {
      const res = await api.confirmOtp(pending.transaction_id, otp.trim())
      await onCompleted(res)
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'OTP verification failed')
    } finally {
      setPaying(false)
    }
  }

  const activeAccounts = accounts.filter((a) => a.status === 'active')

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      kicker="UPI SCAN & PAY"
      title={pending ? 'Confirm UPI OTP' : resolved ? `Pay ${resolved.holder_name}` : 'Scan or enter UPI QR'}
      subtitle={
        pending
          ? 'Enter the verification code (demo OTP: 123456) to complete payment.'
          : 'Instant account-to-account UPI payments tracked in real-time ledger statements.'
      }
    >
      <div className="space-y-4">
        <AlertBanner tone="error" message={error} onDismiss={() => setError('')} />

        {pending ? (
          <form onSubmit={confirmOtp} className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-2 p-3 text-xs text-ink-2">
              {pending.message}
            </div>
            <div>
              <label htmlFor={otpId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Verification code
              </label>
              <Input
                id={otpId}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                inputMode="numeric"
                placeholder="123456"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={paying}>
              <ShieldCheck className="h-4 w-4" />
              {paying ? 'Confirming…' : 'Confirm & Pay'}
            </Button>
          </form>
        ) : !resolved ? (
          <div className="space-y-4">
            <div className="inline-flex w-full rounded-xl border border-line bg-surface-2 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('input')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                  mode === 'input' ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" />
                UPI ID / URI
              </button>
              <button
                type="button"
                onClick={() => setMode('camera')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                  mode === 'camera' ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
                }`}
              >
                <Camera className="h-3.5 w-3.5" />
                Camera Scan
              </button>
              <button
                type="button"
                onClick={() => setMode('upload')}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                  mode === 'upload' ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
                }`}
              >
                <ImageUp className="h-3.5 w-3.5" />
                Upload QR
              </button>
            </div>

            {mode === 'camera' && (
              <div className="space-y-2">
                <div className="overflow-hidden rounded-2xl border border-line bg-ink/95">
                  <video ref={videoRef} playsInline muted className="h-56 w-full object-cover" />
                </div>
                <p className="text-center text-xs text-muted">{cameraStatus}</p>
              </div>
            )}

            {mode === 'upload' && (
              <label
                htmlFor={fileId}
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-surface-2/70 px-4 py-8 text-center transition-colors hover:border-brand/50"
              >
                <ImageUp className="h-6 w-6 text-brand-text" />
                <span className="text-xs font-semibold text-ink">Choose saved QR PNG or screenshot</span>
                <span className="text-[11px] text-muted">Decoded locally on your device</span>
                <input
                  id={fileId}
                  type="file"
                  accept="image/*"
                  className="visually-hidden"
                  onChange={(e) => void handleImageUpload(e.target.files?.[0] ?? null)}
                />
              </label>
            )}

            {mode === 'input' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void resolveCode(payload)
                }}
                className="space-y-3"
              >
                <div>
                  <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                    Recipient UPI ID, scanned QR link, or account #
                  </label>
                  <Input
                    id={inputId}
                    value={payload}
                    onChange={(e) => setPayload(e.target.value)}
                    placeholder="e.g. mira.8903@dbi or upi://pay?pa=..."
                    required
                  />
                </div>
                <Button type="submit" className="w-full" disabled={resolving || payload.trim().length < 3}>
                  {resolving ? 'Verifying recipient…' : 'Verify & Continue'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={submitPayment} className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand/25 bg-brand-soft/45 p-3.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-accent-cyan shrink-0" />
                  <strong className="truncate text-sm font-bold text-ink">
                    {resolved.holder_name}
                  </strong>
                </div>
                <p className="mt-0.5 font-mono text-xs text-brand-text">{resolved.upi_id}</p>
                <p className="text-[11px] text-muted capitalize">
                  {resolved.account_type} · {masked(resolved.account_number)}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setResolved(null)
                  setAmount('')
                  setNote('')
                }}
              >
                Change
              </Button>
            </div>

            <div>
              <label htmlFor={accId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Pay from account
              </label>
              <Select
                id={accId}
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {activeAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.account_type} · {masked(acc.number)} ({money(acc.available_paise)})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label htmlFor={amtId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Amount (INR)
              </label>
              <Input
                id={amtId}
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="font-mono tabular-nums"
                required
              />
            </div>

            <div>
              <label htmlFor={noteId} className="mb-1.5 block text-xs font-semibold text-ink-2">
                Payment note (optional)
              </label>
              <Input
                id={noteId}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Dinner, coffee, groceries…"
                maxLength={140}
              />
            </div>

            <Button type="submit" className="w-full" disabled={paying || !sourceId}>
              {paying ? 'Processing UPI payment…' : `Pay ${amount ? `₹${amount}` : 'via UPI'}`}
            </Button>
          </form>
        )}
      </div>
    </ModalDialog>
  )
}

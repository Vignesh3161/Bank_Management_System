import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import QRCode from 'qrcode'
import { Button } from './button'

interface QrCodeBoxProps {
  /** URI or payload encoded into the QR matrix. */
  value: string
  /** Accessible alt text & header label. */
  label: string
  /** Optional subtitle below the QR (e.g. UPI handle or user email). */
  caption?: string
  /** Display dimension in pixels. */
  size?: number
  /** Show a PNG download button beneath the QR. */
  allowDownload?: boolean
  downloadFilename?: string
}

/**
 * Generates crisp offline SVG QR codes rendered safely via image data URIs.
 */
export function QrCodeBox({
  value,
  label,
  caption,
  size = 180,
  allowDownload = false,
  downloadFilename = 'dbi-qr.png',
}: QrCodeBoxProps) {
  const [svgDataUri, setSvgDataUri] = useState('')

  useEffect(() => {
    let active = true
    if (!value) {
      setSvgDataUri('')
      return
    }
    QRCode.toString(value, {
      type: 'svg',
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#16171d', light: '#ffffff' },
    })
      .then((svgText) => {
        if (!active) return
        setSvgDataUri(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`)
      })
      .catch(() => {
        if (active) setSvgDataUri('')
      })
    return () => {
      active = false
    }
  }, [value, size])

  async function downloadPng() {
    if (!value) return
    try {
      const pngUrl = await QRCode.toDataURL(value, {
        width: Math.max(360, size * 2),
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#16171d', light: '#ffffff' },
      })
      const link = document.createElement('a')
      link.href = pngUrl
      link.download = downloadFilename
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch {
      // Ignore if download not supported
    }
  }

  return (
    <div className="flex flex-col items-center gap-2.5 rounded-2xl border border-line bg-surface p-4 text-center shadow-soft">
      <div
        className="flex items-center justify-center rounded-xl border border-line bg-white p-2"
        style={{ width: size + 16, height: size + 16 }}
      >
        {svgDataUri ? (
          <img
            src={svgDataUri}
            alt={label}
            width={size}
            height={size}
            className="block rounded-lg"
          />
        ) : (
          <span className="text-[11px] font-medium text-muted">Generating QR…</span>
        )}
      </div>
      <div className="space-y-0.5 max-w-full">
        <p className="text-xs font-bold text-ink truncate">{label}</p>
        {caption && <p className="font-mono text-[11px] text-brand-text break-all">{caption}</p>}
      </div>
      {allowDownload && value && (
        <Button type="button" size="sm" variant="outline" onClick={() => void downloadPng()}>
          <Download className="h-3.5 w-3.5" />
          Download QR
        </Button>
      )}
    </div>
  )
}

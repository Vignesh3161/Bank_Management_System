export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100)

export const compactMoney = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(paise / 100)

export const masked = (value: string) => `•••• •••• ${value.slice(-4)}`

export const fmtDate = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

export const fmtDateTime = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')

export const rupeeToPaise = (value: string) => Math.round(Number(value) * 100)

export function computeEmiPaise(principalPaise: number, annualRate: number, tenureMonths: number): number {
  if (principalPaise <= 0 || tenureMonths <= 0) return 0
  const monthlyRate = annualRate / 12 / 100
  if (monthlyRate === 0) return Math.floor(principalPaise / tenureMonths)
  const factor = (1 + monthlyRate) ** tenureMonths
  return Math.round((principalPaise * monthlyRate * factor) / (factor - 1))
}

export function detailNumber(details: Record<string, unknown>, key: string, nested?: string): number {
  const source = nested ? (details[nested] as Record<string, unknown> | undefined) : details
  const value = source?.[key]
  return typeof value === 'number' ? value : 0
}

export const roleLabel: Record<string, string> = {
  customer: 'Customer',
  teller: 'Teller',
  manager: 'Branch Manager',
  compliance: 'KYC / Compliance',
  auditor: 'Auditor',
  admin: 'Administrator',
}

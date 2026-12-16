export const money = (paise: number | string | null | undefined): string => {
  if (paise == null) return '₹0.00'
  const value = typeof paise === 'string' ? Number(paise) : paise
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value / 100)
}

export const compactMoney = (paise: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(paise / 100)
}

export const paiseToRupees = (paise: number): number => paise / 100

export const rupeesToPaise = (rupees: string | number): number => {
  return Math.round(Number(rupees) * 100)
}
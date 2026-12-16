import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
  mfaCode: z.string().min(6, 'MFA code must be 6 digits').max(6).optional(),
})

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(10, 'Password must be at least 10 characters'),
  confirmPassword: z.string(),
  fullName: z.string().min(2, 'Full name is required'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export const transferSchema = z.object({
  sourceAccountId: z.string().uuid('Invalid source account'),
  destinationAccountNumber: z.string().min(6, 'Account number too short').max(34),
  amount: z.string().refine((val) => {
    const n = Number(val)
    return !isNaN(n) && n > 0
  }, 'Amount must be greater than zero'),
  narration: z.string().max(240, 'Narration too long').optional(),
})

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type TransferInput = z.infer<typeof transferSchema>
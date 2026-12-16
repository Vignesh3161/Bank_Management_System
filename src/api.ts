import type {
  Account,
  Approval,
  AuditAnchor,
  AuditFilters,
  AuditRow,
  AuthResponse,
  BankTransaction,
  CardOut,
  ConfigIssue,
  EodRun,
  HighRisk,
  InsightAskResponse,
  InsightChatTurn,
  Insights,
  JournalEntryOut,
  KycRecordOut,
  LedgerAccountOut,
  LoanOut,
  LoanRepaymentOut,
  MfaSetup,
  OutboxEvent,
  PasswordChangeResult,
  PasswordResetRequestResult,
  Payee,
  RbacAnalysis,
  Reconciliation,
  SemanticSearchResponse,
  SessionInfo,
  StatementRow,
  TransferResponse,
  UpiProfileQrOut,
  UpiResolveOut,
  User,
  VerifyResult,
} from './types'

// Always use same-origin /api/v1. Vite (and nginx) proxy /api to the backend,
// so the browser avoids cross-origin/CORS and cookie issues.
const API_URL = '/api/v1'

let accessToken: string | null = null
let refreshPromise: Promise<string | null> | null = null

export function setAccessToken(token: string | null) {
  accessToken = token
}

export class ApiError extends Error {
  status: number
  code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function rawRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  })
  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ApiError(body.detail ?? 'Request failed', response.status, body.code)
  }
  return body as T
}

export async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const response = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) {
        accessToken = null
        return null
      }
      const body = (await response.json()) as AuthResponse
      accessToken = body.access_token
      return body.access_token
    })().finally(() => {
      refreshPromise = null
    })
  }
  return refreshPromise
}

async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  try {
    return await rawRequest<T>(path, init)
  } catch (error) {
    if (retry && error instanceof ApiError && error.status === 401) {
      const token = await refreshAccessToken()
      if (token) return request<T>(path, init, false)
    }
    throw error
  }
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})

function query(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  return search.size ? `?${search}` : ''
}

async function downloadRequest(path: string, retry = true): Promise<Blob> {
  const headers = new Headers()
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await fetch(`${API_URL}${path}`, { headers, credentials: 'include' })
  if (response.status === 401 && retry) {
    const token = await refreshAccessToken()
    if (token) return downloadRequest(path, false)
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new ApiError(body.detail ?? 'Download failed', response.status, body.code)
  }
  return response.blob()
}

export const api = {
  // Auth & Security
  login: (email: string, password: string, mfa_code?: string) =>
    request<AuthResponse>('/auth/login', json('POST', { email, password, mfa_code: mfa_code || undefined })),
  register: (email: string, password: string, full_name: string) =>
    request<AuthResponse>('/auth/register', json('POST', { email, password, full_name })),
  logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
  // Auth & RBAC
  me: () => request<User>('/auth/me'),
  rbacAnalysis: () => request<RbacAnalysis>('/auth/rbac'),
  changePassword: (current_password: string, new_password: string) =>
    request<PasswordChangeResult>('/auth/change-password', json('POST', { current_password, new_password })),
  sessions: () => request<SessionInfo[]>('/auth/sessions'),
  revokeSessions: () => request<PasswordChangeResult>('/auth/sessions/revoke', { method: 'POST' }),
  requestPasswordReset: (email: string) =>
    request<PasswordResetRequestResult>('/auth/password-reset/request', json('POST', { email })),
  confirmPasswordReset: (token: string, new_password: string) =>
    request<PasswordChangeResult>('/auth/password-reset/confirm', json('POST', { token, new_password })),
  mfaSetup: () => request<MfaSetup>('/auth/mfa/setup', { method: 'POST' }),
  mfaConfirm: (code: string) => request<{ message: string }>('/auth/mfa/confirm', json('POST', { code })),
  mfaDisable: (password: string, code: string) =>
    request<{ message: string }>('/auth/mfa/disable', json('POST', { password, code })),

  // Accounts & Statements
  accounts: () => request<Account[]>('/accounts'),
  transactions: (id: string, limit = 50, offset = 0) =>
    request<BankTransaction[]>(`/accounts/${id}/transactions${query({ limit, offset })}`),
  statement: (id: string, range?: { start?: string; end?: string }) =>
    request<StatementRow[]>(`/accounts/${id}/statement${query({ start: range?.start, end: range?.end })}`),
  downloadStatement: (id: string, range?: { start?: string; end?: string }) =>
    downloadRequest(`/accounts/${id}/statement.csv${query({ start: range?.start, end: range?.end })}`),
  updateAccountStatus: (id: string, status: 'active' | 'frozen' | 'dormant' | 'closed') =>
    request<Account>(`/accounts/${id}/status`, json('PATCH', { status })),

  // Transfers & Reversals
  transfer: (
    payload: {
      source_account_id: string
      destination_account_number: string
      amount_paise: number
      narration: string
    },
    idempotencyKey: string,
  ) =>
    request<TransferResponse>('/transfers', {
      ...json('POST', payload),
      headers: { 'Idempotency-Key': idempotencyKey },
    }),
  confirmOtp: (transactionId: string, code: string) =>
    request<TransferResponse>(`/transfers/${transactionId}/confirm-otp`, json('POST', { code })),
  reverseTransfer: (transactionId: string, reason: string, idempotencyKey: string) =>
    request<TransferResponse>(`/transfers/${transactionId}/reverse`, {
      ...json('POST', { reason }),
      headers: { 'Idempotency-Key': idempotencyKey },
    }),

  // UPI & Dynamic QR
  myUpiQr: (params?: { accountId?: string; amountPaise?: number; note?: string }) =>
    request<UpiProfileQrOut[]>(
      `/upi/my-qr${query({
        account_id: params?.accountId,
        amount_paise: params?.amountPaise,
        note: params?.note,
      })}`,
    ),
  resolveUpi: (payload: string) =>
    request<UpiResolveOut>('/upi/resolve', json('POST', { payload })),
  payUpi: (
    payload: {
      source_account_id: string
      upi_id_or_account: string
      amount_paise: number
      note: string
    },
    idempotencyKey: string,
  ) =>
    request<TransferResponse>('/upi/pay', {
      ...json('POST', payload),
      headers: { 'Idempotency-Key': idempotencyKey },
    }),

  // Payees
  payees: () => request<Payee[]>('/payees'),
  addPayee: (payload: { name: string; account_number: string; ifsc?: string; bank_name?: string }) =>
    request<Payee>('/payees', json('POST', payload)),
  deletePayee: (id: string) => request<void>(`/payees/${id}`, { method: 'DELETE' }),

  // Teller
  tellerSearch: (q: string) => request<Account[]>(`/teller/customers/search?q=${encodeURIComponent(q)}`),
  deposit: (payload: { account_number: string; amount_paise: number; narration: string }, key: string) =>
    request<TransferResponse>('/teller/deposit', {
      ...json('POST', payload),
      headers: { 'Idempotency-Key': key },
    }),
  withdraw: (payload: { account_number: string; amount_paise: number; narration: string }, key: string) =>
    request<TransferResponse>('/teller/withdraw', {
      ...json('POST', payload),
      headers: { 'Idempotency-Key': key },
    }),

  // Approvals & Compliance
  approvals: (status = 'pending') => request<Approval[]>(`/approvals?status=${encodeURIComponent(status)}`),
  decide: (id: string, decision: 'approve' | 'reject', reason: string) =>
    request<Approval>(`/approvals/${id}/decision`, json('POST', { decision, reason })),
  highRisk: (minScore = 40) => request<HighRisk[]>(`/compliance/high-risk?min_score=${minScore}`),

  // Audit, Search, Insights
  audit: (filters: AuditFilters = {}) =>
    request<AuditRow[]>(
      `/audit${query({
        limit: filters.limit ?? 100,
        offset: filters.offset ?? 0,
        action: filters.action,
        actor_role: filters.actor_role,
        entity_type: filters.entity_type,
        since: filters.since,
        until: filters.until,
      })}`,
    ),
  verifyAudit: () => request<VerifyResult>('/audit/verify'),
  searchAudit: (q: string) => request<AuditRow[]>(`/audit/search?q=${encodeURIComponent(q)}`),
  semanticSearch: (q: string, types = 'auto', signal?: AbortSignal, limit = 12) =>
    request<SemanticSearchResponse>(
      `/search?q=${encodeURIComponent(q)}&types=${encodeURIComponent(types)}&limit=${limit}`,
      { signal },
    ),
  insights: (accountId?: string, days = 30) =>
    request<Insights>(`/insights${query({ account_id: accountId, days })}`),
  insightStatus: () => request<{ enabled: boolean; model: string; provider: string }>('/insights/status'),
  askInsights: (
    question: string,
    accountId?: string,
    days = 30,
    history: InsightChatTurn[] = [],
    signal?: AbortSignal,
  ) =>
    request<InsightAskResponse>('/insights/ask', {
      ...json('POST', { question, account_id: accountId || null, days, history }),
      signal,
    }),

  // Admin & Ops
  users: () => request<User[]>('/admin/users'),
  updateRole: (id: string, role: string) => request<User>(`/admin/users/${id}/role`, json('PATCH', { role })),
  updateUserStatus: (id: string, status: 'active' | 'suspended') =>
    request<User>(`/admin/users/${id}/status`, json('PATCH', { status })),
  unlockUser: (id: string) => request<{ message: string }>(`/admin/users/${id}/unlock`, { method: 'POST' }),
  userSessions: (id: string) => request<SessionInfo[]>(`/admin/users/${id}/sessions`),
  revokeUserSessions: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}/sessions/revoke`, { method: 'POST' }),
  rotateKeys: () => request<{ message: string }>('/admin/keys/rotate', { method: 'POST' }),
  opsConfig: () => request<ConfigIssue[]>('/ops/config'),
  opsOutbox: (status = 'pending') => request<OutboxEvent[]>(`/ops/outbox?status=${encodeURIComponent(status)}`),
  opsProcessOutbox: (limit = 50) =>
    request<{ message: string }>(`/ops/outbox/process?limit=${limit}`, { method: 'POST' }),
  opsAnchorAudit: () => request<{ message: string }>('/ops/audit/anchor', { method: 'POST' }),
  opsAuditAnchors: (limit = 20) => request<AuditAnchor[]>(`/ops/audit/anchors?limit=${limit}`),
  opsReconciliation: () => request<Reconciliation>('/ops/reconciliation'),
  opsRunEod: () => request<EodRun>('/ops/eod/run', { method: 'POST' }),
  opsEodRuns: (limit = 10) => request<EodRun[]>(`/ops/eod/runs?limit=${limit}`),

  // KYC
  myKyc: () => request<KycRecordOut[]>('/kyc/me'),
  kycQueue: (status = 'pending') =>
    request<KycRecordOut[]>(`/kyc?status=${encodeURIComponent(status)}`),
  submitKyc: (formData: FormData) =>
    request<KycRecordOut>('/kyc/submit', {
      method: 'POST',
      body: formData,
    }),
  reviewKyc: (
    kycId: string,
    payload: { status: string; rejection_reason?: string; risk_score?: number },
  ) =>
    request<KycRecordOut>(
      `/kyc/${kycId}/review${query({
        status: payload.status,
        rejection_reason: payload.rejection_reason,
        risk_score: payload.risk_score,
      })}`,
      { method: 'POST' },
    ),

  // Loans
  myLoans: () => request<LoanOut[]>('/loans/me'),
  allLoans: () => request<LoanOut[]>('/loans'),
  applyLoan: (payload: {
    loan_type: string
    principal_amount: number
    interest_rate: number
    tenure_months: number
  }) => request<LoanOut>('/loans/apply', json('POST', payload)),
  decideLoan: (loanId: string, decision: 'approve' | 'reject', reason = '') =>
    request<LoanOut>(`/loans/${loanId}/decide`, json('POST', { decision, reason })),
  loanRepayments: (loanId: string) => request<LoanRepaymentOut[]>(`/loans/${loanId}/repayments`),
  repayInstallment: (loanId: string, installmentNumber: number) =>
    request<LoanRepaymentOut>(`/loans/${loanId}/repay/${installmentNumber}`, { method: 'POST' }),

  // Cards
  myCards: () => request<CardOut[]>('/cards/me'),
  requestCard: (payload: { account_id: string; card_type: string }) =>
    request<CardOut>('/cards/request', json('POST', payload)),
  activateCard: (cardId: string, pin: string) =>
    request<CardOut>(`/cards/${cardId}/activate${query({ pin })}`, { method: 'POST' }),
  blockCard: (cardId: string, reason?: string) =>
    request<CardOut>(`/cards/${cardId}/block${query({ reason })}`, { method: 'POST' }),

  // General Ledger (Chart of Accounts & Journal)
  ledgerAccounts: () => request<LedgerAccountOut[]>('/ledger/accounts'),
  createLedgerAccount: (payload: {
    ledger_code: string
    ledger_name: string
    account_type: string
    currency?: string
  }) =>
    request<LedgerAccountOut>(
      `/ledger/accounts${query({
        ledger_code: payload.ledger_code,
        ledger_name: payload.ledger_name,
        account_type: payload.account_type,
        currency: payload.currency ?? 'INR',
      })}`,
      { method: 'POST' },
    ),
  journalEntries: (limit = 50) => request<JournalEntryOut[]>(`/ledger/journal?limit=${limit}`),
  postJournalEntry: (payload: {
    transaction_id: string
    journal_reference: string
    posting_date: string
    lines: Array<{ ledger_account_id: string; debit_amount: number; credit_amount: number }>
  }) =>
    request<JournalEntryOut>(
      `/ledger/journal${query({
        transaction_id: payload.transaction_id,
        journal_reference: payload.journal_reference,
        posting_date: payload.posting_date,
      })}`,
      json('POST', payload.lines),
    ),
}

export type Role = 'customer' | 'teller' | 'manager' | 'compliance' | 'auditor' | 'admin'

export interface User {
  id: string
  email: string
  full_name: string
  role: Role
  branch_id: string | null
  status: string
  mfa_enrolled: boolean
  created_at: string
}

export interface AuthResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: User
}

export interface SessionInfo {
  id: string
  device: string | null
  created_at: string
  expires_at: string
}

export interface PasswordChangeResult {
  message: string
  sessions_revoked: number
}

export interface MfaSetup {
  secret: string
  otpauth_uri: string
  issuer: string
}

export interface PasswordResetRequestResult {
  message: string
  reset_token: string | null
  expires_in_minutes: number
}

export interface ConfigIssue {
  level: 'error' | 'warning'
  message: string
}

export interface OutboxEvent {
  id: string
  topic: string
  aggregate_type: string
  aggregate_id: string | null
  payload: Record<string, unknown>
  status: string
  attempts: number
  last_error: string | null
  created_at: string
  available_at: string
  processed_at: string | null
}

export interface AuditAnchor {
  id: string
  head_hash: string
  record_count: number
  note: string | null
  created_at: string
  created_by: string | null
}

export interface Reconciliation {
  business_date: string
  status: 'balanced' | 'exception'
  checked_at: string
  details: Record<string, unknown>
}

export interface EodRun {
  id: string
  business_date: string
  status: 'balanced' | 'exception'
  details: Record<string, unknown>
  created_by: string | null
  created_at: string
}

export interface AuditFilters {
  limit?: number
  offset?: number
  action?: string
  actor_role?: string
  entity_type?: string
  since?: string
  until?: string
}

export interface Account {
  id: string
  number: string
  holder_name: string
  account_type: string
  currency: string
  status: string
  kyc_tier: string
  branch_id: string | null
  balance_paise: number
  available_paise: number
}

export interface BankTransaction {
  id: string
  kind: string
  status: string
  narration: string
  amount_paise: number
  direction: 'D' | 'C'
  risk_score: number | null
  category: string
  created_at: string
}

export interface StatementRow extends BankTransaction {
  running_balance_paise: number
}

export interface FraudFactor {
  key: string
  label: string
  weight: number
  value: unknown
}

export interface TransferResponse {
  transaction_id: string
  status: string
  risk_score: number | null
  action: string | null
  top_factors: FraudFactor[]
  requires_otp: boolean
  approval_id: string | null
  reversal_of_id?: string | null
  reversal_transaction_id?: string | null
  message: string
}

export interface Payee {
  id: string
  name: string
  account_number: string
  ifsc: string | null
  bank_name: string | null
  created_at: string
}

export interface Approval {
  id: string
  transaction_id: string
  requested_by: string
  requested_by_name: string | null
  approver_id: string | null
  status: string
  reason: string | null
  amount_paise: number
  narration: string
  source_account_id: string | null
  destination_account_id: string | null
  risk_score: number | null
  top_factors: FraudFactor[]
  created_at: string
  decided_at: string | null
}

export interface HighRisk {
  transaction_id: string
  score: number
  action: string
  model_version: string
  top_factors: FraudFactor[]
  features: Record<string, unknown>
  amount_paise: number
  status: string
  narration: string
  created_at: string
}

export interface AuditRow {
  id: number
  occurred_at: string
  actor_id: string | null
  actor_role: string
  action: string
  entity_type: string
  entity_id: string | null
  ip: string | null
  request_id: string
  details: Record<string, unknown>
  prev_hash: string
  row_hash: string
}

export interface VerifyResult {
  ok: boolean
  checked: number
  head: string
  first_bad_id: number | null
  reason: string | null
}

export interface SemanticHit {
  source_type: 'audit' | 'transaction'
  source_id: string
  title: string
  snippet: string
  score: number
  metadata: Record<string, unknown>
}

export interface SemanticSearchResponse {
  query: string
  model: string
  results: SemanticHit[]
}

export interface InsightCategory {
  name: string
  spent_paise: number
  share_pct: number
  count: number
}

export interface InsightAnomaly {
  transaction_id: string
  narration: string
  amount_paise: number
  category: string
  severity: 'high' | 'medium'
  reason: string
  score: number
  occurred_at: string
}

export interface InsightDailyPoint {
  date: string
  spent_paise: number
  received_paise: number
}

export interface InsightRecurring {
  narration: string
  category: string
  avg_paise: number
  occurrences: number
  direction: 'D' | 'C'
  cadence: string
}

export interface InsightRecommendation {
  title: string
  detail: string
  impact: 'high' | 'medium' | 'positive'
}

export interface InsightChatTurn {
  role: 'user' | 'assistant'
  text: string
}

export interface InsightAskResponse {
  question: string
  answer: string
  matched_topic: string
  supporting_facts: string[]
  follow_ups: string[]
}

export interface Insights {
  account_ids: string[]
  period_days: number
  generated_at: string
  model: string
  currency: string
  scope?: 'personal' | 'branch' | 'enterprise'
  viewer_role?: string
  role_context?: Record<string, number | string>
  total_spent_paise: number
  total_received_paise: number
  net_paise: number
  transaction_count: number
  previous_spent_paise: number
  spend_change_pct: number | null
  forecast_next_30d_paise: number
  projected_inflow_30d_paise: number
  recurring_paise: number
  discretionary_paise: number
  health_score: number
  health_label: string
  savings_rate_pct: number | null
  top_category: string | null
  categories: InsightCategory[]
  anomalies: InsightAnomaly[]
  daily_series: InsightDailyPoint[]
  recurring_items: InsightRecurring[]
  recommendations: InsightRecommendation[]
  highlights: string[]
}

export interface KycRecordOut {
  id: string
  customer_id: string
  customer_name?: string | null
  customer_email?: string | null
  verification_type: string
  status: string
  reviewed_by: string | null
  reviewed_at: string | null
  rejection_reason: string | null
  risk_score: number | null
  expires_at: string | null
  created_at: string
  updated_at: string
}

export interface LoanOut {
  id: string
  customer_id: string
  loan_number: string
  loan_type: string
  principal_amount: number
  interest_rate: number
  tenure_months: number
  outstanding_principal: number
  status: string
  approved_by: string | null
  approved_at: string | null
  disbursed_at: string | null
  created_at: string
  updated_at: string
}

export interface LoanRepaymentOut {
  id: string
  loan_id: string
  installment_number: number
  principal_component: number
  interest_component: number
  total_amount: number
  due_date: string
  paid_date: string | null
  payment_status: string
  transaction_id: string | null
  created_at: string
}

export interface CardOut {
  id: string
  account_id: string
  card_number: string
  card_type: string
  card_status: string
  expiry_month: number
  expiry_year: number
  daily_limit_paise: number
  created_at: string
  activated_at: string | null
}

export interface LedgerAccountOut {
  id: string
  ledger_code: string
  ledger_name: string
  account_type: string
  currency: string
  status: string
}

export interface JournalLineOut {
  id: string
  journal_entry_id: string
  ledger_account_id: string
  debit_amount: number
  credit_amount: number
  currency: string
}

export interface JournalEntryOut {
  id: string
  transaction_id: string
  journal_reference: string
  posting_date: string
  status: string
  lines: JournalLineOut[]
  created_at: string
}

export interface RbacPermissionMeta {
  key: string
  domain: string
  label: string
  description: string
}

export interface RbacRolePolicy {
  role: Role
  label: string
  scope: string
  summary: string
  data_boundary: string
  permissions: string[]
  restrictions: string[]
  user_count?: number
  active_count?: number
  mfa_count?: number
  mfa_pct?: number
  active_session_count?: number
  privilege_coverage_pct?: number
  risk_tier?: 'low' | 'medium' | 'elevated' | 'critical' | string
  recent_events_7d?: number
}

export interface RbacMetrics {
  total_users?: number
  active_users?: number
  suspended_users?: number
  mfa_enrolled_users?: number
  mfa_adoption_pct?: number
  staff_mfa_pct?: number
  active_sessions?: number
  locked_accounts?: number
  security_events_30d?: number
  governance_events_30d?: number
  total_permissions: number
  granted_permissions: number
  privilege_coverage_pct: number
  mfa_enrolled?: boolean
}

export interface RbacAnalysis {
  current_role: Role
  label: string
  scope: string
  data_boundary: string
  permissions: string[]
  restrictions: string[]
  can_view_matrix: boolean
  metrics?: RbacMetrics
  roles: RbacRolePolicy[]
  permission_catalog: RbacPermissionMeta[]
  segregation_rules: Array<{ title: string; detail: string }>
}

export interface UpiProfileQrOut {
  account_id: string
  account_number: string
  account_type: string
  holder_name: string
  upi_id: string
  upi_uri: string
}

export interface UpiResolveOut {
  upi_id: string
  account_number: string
  holder_name: string
  account_type: string
  amount_paise: number | null
  note: string | null
}

export interface InsightStatus {
  enabled: boolean
  model: string
  provider: string
}

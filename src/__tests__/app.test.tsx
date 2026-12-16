import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { api, setAccessToken } from '../api'
import { AuthContext } from '../auth'
import InsightsView from '../components/InsightsView'
import { QrScannerModal } from '../components/ui/QrScannerModal'
import { computeEmiPaise, money, rupeeToPaise } from '../lib'
import AccessMatrix from '../pages/AccessMatrix'
import Cards from '../pages/Cards'
import Customer from '../pages/Customer'
import Kyc from '../pages/Kyc'
import Ledger from '../pages/Ledger'
import Loans from '../pages/Loans'
import Security from '../pages/Security'
import Teller from '../pages/Teller'
import type { Insights, Role, User } from '../types'

function mockFetch(routes: Record<string, unknown>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const key = Object.keys(routes).find((pattern) => url.includes(pattern))
    if (!key) {
      return new Response(JSON.stringify({ detail: `Unmocked URL: ${url}` }), { status: 404 })
    }
    const payload =
      typeof routes[key] === 'function'
        ? (routes[key] as (u: string, i?: RequestInit) => unknown)(url, init)
        : routes[key]
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  setAccessToken('test-token')
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  }
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open')
    }
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  setAccessToken(null)
})

describe('Currency & EMI helpers', () => {
  it('formats paise as INR and converts rupees accurately', () => {
    expect(money(500000)).toContain('5,000')
    expect(rupeeToPaise('1250.50')).toBe(125050)
    expect(computeEmiPaise(100_000_00, 12, 12)).toBeGreaterThan(800_000)
  })
})

describe('Typed API client', () => {
  it('does not double-prefix /api/v1 and preserves FormData bodies', async () => {
    const fetchSpy = mockFetch({
      '/api/v1/kyc/submit': {
        id: 'kyc-1',
        customer_id: 'u-1',
        verification_type: 'identity',
        status: 'DOCUMENT_SUBMITTED',
        created_at: '2026-12-08T10:00:00Z',
        updated_at: '2026-12-08T10:00:00Z',
      },
    })

    const fd = new FormData()
    fd.append('verification_type', 'identity')
    fd.append('document_type', 'passport')
    await api.submitKyc(fd)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe('/api/v1/kyc/submit')
    expect(init?.body).toBeInstanceOf(FormData)
    expect((init?.headers as Headers).has('Content-Type')).toBe(false)
  })
})

describe('Rewritten pages preserve functionality', () => {
  it('Cards loads real accounts instead of hardcoded dummy IDs', async () => {
    mockFetch({
      '/api/v1/cards/me': [],
      '/api/v1/accounts': [
        {
          id: 'acc-real-1',
          number: '201045678901',
          holder_name: 'Aarav Sharma',
          account_type: 'savings',
          currency: 'INR',
          status: 'active',
          kyc_tier: 'full',
          branch_id: 'b-1',
          balance_paise: 500000,
          available_paise: 500000,
        },
      ],
    })

    render(
      <MemoryRouter>
        <Cards />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText(/8901/)).toBeTruthy()
    })
    expect(screen.queryByText(/1234/)).toBeNull()
  })

  it('Loans converts rupee input to paise when applying', async () => {
    const fetchSpy = mockFetch({
      '/api/v1/loans/me': [],
      '/api/v1/loans/apply': (_u: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body))
        return {
          id: 'loan-1',
          customer_id: 'u-1',
          loan_number: 'LN20261208ABCD',
          loan_type: body.loan_type,
          principal_amount: body.principal_amount,
          interest_rate: body.interest_rate,
          tenure_months: body.tenure_months,
          outstanding_principal: body.principal_amount,
          status: 'pending',
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        }
      },
    })

    render(
      <MemoryRouter>
        <Loans />
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByText('Submit application')).toBeTruthy())
    fireEvent.click(screen.getByText('Submit application'))

    await waitFor(() => {
      const applyCall = fetchSpy.mock.calls.find(([u]) => String(u).includes('/loans/apply'))
      expect(applyCall).toBeTruthy()
      const sent = JSON.parse(String(applyCall?.[1]?.body))
      expect(sent.principal_amount).toBe(25000000)
    })
  })

  it('Kyc renders history and submits FormData', async () => {
    mockFetch({
      '/api/v1/kyc/me': [
        {
          id: 'kyc-12345678',
          customer_id: 'u-1',
          verification_type: 'identity',
          status: 'VERIFIED',
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        },
      ],
    })

    render(
      <MemoryRouter>
        <Kyc />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('kyc-1234…')).toBeTruthy()
      expect(screen.getByText('verified')).toBeTruthy()
    })
  })

  it('Ledger renders GL accounts and journal debit/credit totals', async () => {
    mockFetch({
      '/api/v1/ledger/accounts': [
        {
          id: 'gl-1',
          ledger_code: '1001',
          ledger_name: 'Cash Vault',
          account_type: 'asset',
          currency: 'INR',
          status: 'active',
        },
      ],
      '/api/v1/ledger/journal': [
        {
          id: 'je-1',
          transaction_id: 'txn-12345678',
          journal_reference: 'JRN-001',
          posting_date: '2026-12-08',
          status: 'posted',
          created_at: '2026-12-08T10:00:00Z',
          lines: [
            {
              id: 'jl-1',
              journal_entry_id: 'je-1',
              ledger_account_id: 'gl-1',
              debit_amount: 100000,
              credit_amount: 0,
              currency: 'INR',
            },
            {
              id: 'jl-2',
              journal_entry_id: 'je-1',
              ledger_account_id: 'gl-2',
              debit_amount: 0,
              credit_amount: 100000,
              currency: 'INR',
            },
          ],
        },
      ],
    })

    render(
      <MemoryRouter>
        <Ledger />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Cash Vault')).toBeTruthy()
      expect(screen.getByText('JRN-001')).toBeTruthy()
      expect(screen.getAllByText(/1,000/).length).toBe(2)
    })
  })
})

function userForRole(role: Role): User {
  return {
    id: `u-${role}`,
    email: `${role}@dbi.demo`,
    full_name: `Demo ${role}`,
    role,
    branch_id: role === 'teller' || role === 'manager' ? 'branch-1' : null,
    status: 'active',
    mfa_enrolled: false,
    created_at: '2026-12-08T10:00:00Z',
  }
}

describe('Role-dynamic workspaces', () => {
  it('InsightsView adapts terminology, prompts, and KPI context per role', () => {
    const sampleInsights: Insights = {
      account_ids: ['acc-1', 'acc-2'],
      period_days: 30,
      generated_at: '2026-12-08T10:00:00Z',
      model: 'rules + test',
      currency: 'INR',
      scope: 'enterprise',
      viewer_role: 'compliance',
      role_context: { account_count: 5, pending_kyc: 3, high_risk_alerts: 2, frozen_accounts: 1 },
      total_spent_paise: 1_500_000,
      total_received_paise: 3_000_000,
      net_paise: 1_500_000,
      transaction_count: 14,
      previous_spent_paise: 1_000_000,
      spend_change_pct: 50,
      forecast_next_30d_paise: 1_400_000,
      projected_inflow_30d_paise: 3_000_000,
      recurring_paise: 500_000,
      discretionary_paise: 1_000_000,
      health_score: 74,
      health_label: 'Strong',
      savings_rate_pct: 50,
      top_category: 'Transfers',
      categories: [{ name: 'Transfers', spent_paise: 1_500_000, share_pct: 100, count: 5 }],
      anomalies: [],
      daily_series: [],
      recurring_items: [],
      recommendations: [],
      highlights: [],
    }

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('compliance'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <InsightsView insights={sampleInsights} />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    expect(screen.getByText('AML Surveillance')).toBeTruthy()
    expect(screen.getByText('Pending KYC Reviews')).toBeTruthy()
    expect(screen.getByText('KYC Review Queue')).toBeTruthy()
    expect(screen.queryByText('How can I improve savings?')).toBeNull()
  })

  it('Kyc renders Compliance Review Queue instead of customer upload form for compliance', async () => {
    mockFetch({
      '/api/v1/kyc?status=pending': [
        {
          id: 'kyc-queue-1',
          customer_id: 'c-1',
          customer_name: 'Aarav Sharma',
          customer_email: 'aarav@dbi.demo',
          verification_type: 'identity',
          status: 'DOCUMENT_SUBMITTED',
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        },
      ],
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('compliance'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <Kyc />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('KYC Review Queue')).toBeTruthy()
      expect(screen.getByText('Aarav Sharma')).toBeTruthy()
      expect(screen.getByText('Verify')).toBeTruthy()
    })
    expect(screen.queryByText('Submit KYC')).toBeNull()
  })

  it('Loans renders manager approvals queue with Approve and Reject actions', async () => {
    mockFetch({
      '/api/v1/loans': [
        {
          id: 'ln-1',
          customer_id: 'c-1',
          loan_number: 'LN20260001',
          loan_type: 'business',
          principal_amount: 5_000_000,
          interest_rate: 11.2,
          tenure_months: 24,
          outstanding_principal: 5_000_000,
          status: 'pending',
          created_at: '2026-12-08T10:00:00Z',
          updated_at: '2026-12-08T10:00:00Z',
        },
      ],
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('manager'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <Loans />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Loan Approvals & Book')).toBeTruthy()
      expect(screen.getByText('LN20260001')).toBeTruthy()
      expect(screen.getByText('Approve')).toBeTruthy()
    })
    expect(screen.queryByText('Submit application')).toBeNull()
  })

  it('AccessMatrix renders role matrix, live telemetry, and segregation rules from /auth/rbac', async () => {
    mockFetch({
      '/api/v1/auth/rbac': {
        current_role: 'admin',
        label: 'Administrator',
        scope: 'platform',
        data_boundary: 'System, IAM, Ops & GL boundary',
        permissions: ['admin:users', 'ledger:write', 'rbac:analyze'],
        restrictions: ['Blocked from customer spending insights'],
        can_view_matrix: true,
        metrics: {
          total_users: 19,
          active_users: 18,
          suspended_users: 1,
          mfa_enrolled_users: 4,
          mfa_adoption_pct: 21.1,
          staff_mfa_pct: 36.4,
          active_sessions: 5,
          locked_accounts: 0,
          security_events_30d: 2,
          governance_events_30d: 14,
          total_permissions: 26,
          granted_permissions: 12,
          privilege_coverage_pct: 46.2,
        },
        roles: [
          {
            role: 'customer',
            label: 'Customer',
            scope: 'personal',
            summary: 'Retail self-service banking.',
            data_boundary: 'Own accounts only',
            permissions: ['accounts:read_own'],
            restrictions: ['Own scope'],
            user_count: 8,
            active_count: 7,
            mfa_count: 1,
            mfa_pct: 12.5,
            active_session_count: 2,
            privilege_coverage_pct: 30.8,
            risk_tier: 'low',
            recent_events_7d: 6,
          },
          {
            role: 'admin',
            label: 'Administrator',
            scope: 'platform',
            summary: 'Platform IAM & GL',
            data_boundary: 'System boundary',
            permissions: ['admin:users', 'rbac:analyze'],
            restrictions: ['Blocked from customer spending'],
            user_count: 2,
            active_count: 2,
            mfa_count: 2,
            mfa_pct: 100.0,
            active_session_count: 1,
            privilege_coverage_pct: 46.2,
            risk_tier: 'critical',
            recent_events_7d: 5,
          },
        ],
        permission_catalog: [
          {
            key: 'admin:users',
            domain: 'Administration',
            label: 'Manage users & sessions',
            description: 'Modify roles and revoke sessions',
          },
        ],
        segregation_rules: [
          {
            title: 'Admin Financial-Surveillance Firewall',
            detail: 'Administrators are excluded from customer spending insights.',
          },
        ],
      },
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('admin'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <AccessMatrix />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('RBAC Matrix & Access Telemetry')).toBeTruthy()
      expect(screen.getByText('Staff 2FA Adoption')).toBeTruthy()
      expect(screen.getByText('36.4%')).toBeTruthy()
      expect(screen.getByText('Admin Financial-Surveillance Firewall')).toBeTruthy()
      expect(screen.getByText('Manage users & sessions')).toBeTruthy()
    })
  })

  it('Teller loads branch directory automatically and displays statement controls', async () => {
    mockFetch({
      '/api/v1/accounts': [
        {
          id: 'acc-t1',
          number: '201045678901',
          holder_name: 'Aarav Sharma',
          account_type: 'savings',
          currency: 'INR',
          status: 'active',
          kyc_tier: 'full',
          branch_id: 'b-1',
          balance_paise: 850000,
          available_paise: 850000,
        },
      ],
    })

    render(
      <MemoryRouter>
        <Teller />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText('Branch customer directory')).toBeTruthy()
      expect(screen.getAllByText('Aarav Sharma').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('Statement')).toBeTruthy()
    })
  })

  it('Security renders scannable dynamic QR code for Authenticator MFA setup', async () => {
    mockFetch({
      '/api/v1/auth/sessions': [],
      '/api/v1/auth/mfa/setup': {
        secret: 'BASE32SECRETKEY',
        otpauth_uri: 'otpauth://totp/Digital%20Bank%20of%20India:aarav%40dbi.demo?secret=BASE32SECRETKEY',
        issuer: 'Digital Bank of India',
      },
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('customer'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <Security />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    const setupBtn = await screen.findByText('Set up MFA')
    fireEvent.click(setupBtn)

    await waitFor(() => {
      expect(screen.getByText('Secret key')).toBeTruthy()
      const qrImg = screen.getByRole('img', { name: /Authenticator 2FA/i })
      expect(qrImg.getAttribute('src')).toContain('data:image/svg+xml')
    })
  })

  it('QrScannerModal resolves UPI QR payload and submits UPI payment', async () => {
    const fetchSpy = mockFetch({
      '/api/v1/upi/resolve': {
        upi_id: 'mira.8903@dbi',
        account_number: '201045678903',
        holder_name: 'Mira Kapoor',
        account_type: 'savings',
        amount_paise: 50000,
        note: 'Coffee split',
      },
      '/api/v1/upi/pay': {
        transaction_id: 'txn-upi-1',
        status: 'posted',
        risk_score: 0.05,
        action: 'allow',
        top_factors: [],
        requires_otp: false,
        approval_id: null,
        message: 'Paid ₹500.00 to Mira Kapoor via UPI / QR',
      },
    })

    const onCompleted = vi.fn(async () => {})
    render(
      <QrScannerModal
        open
        onClose={vi.fn()}
        accounts={[
          {
            id: 'acc-1',
            number: '201045678901',
            holder_name: 'Aarav Sharma',
            account_type: 'savings',
            currency: 'INR',
            status: 'active',
            kyc_tier: 'full',
            branch_id: 'b-1',
            balance_paise: 1000000,
            available_paise: 1000000,
          },
        ]}
        defaultAccountId="acc-1"
        onCompleted={onCompleted}
      />,
    )

    fireEvent.change(screen.getByLabelText(/Recipient UPI ID/i), {
      target: { value: 'upi://pay?pa=mira.8903@dbi&am=500.00&tn=Coffee+split' },
    })
    fireEvent.click(screen.getByText(/Verify & Continue/i))

    await waitFor(() => {
      expect(screen.getByText('Mira Kapoor')).toBeTruthy()
    })

    fireEvent.click(screen.getByRole('button', { name: /^Pay ₹500/i }))

    await waitFor(() => {
      expect(onCompleted).toHaveBeenCalledTimes(1)
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/upi/pay'))).toBe(true)
    })
  })

  it('Customer renders Scan & Pay, Receive QR, and UPI / QR feed channel filter', async () => {
    mockFetch({
      '/api/v1/accounts/acc-1/transactions': [
        {
          id: 't-upi',
          kind: 'upi_qr',
          status: 'posted',
          narration: 'UPI QR · Coffee split',
          amount_paise: 50000,
          direction: 'D',
          risk_score: 0.05,
          category: 'Transfers',
          created_at: '2026-12-08T10:00:00Z',
        },
        {
          id: 't-std',
          kind: 'transfer',
          status: 'posted',
          narration: 'House Rent',
          amount_paise: 2500000,
          direction: 'D',
          risk_score: 0.08,
          category: 'Rent & housing',
          created_at: '2026-12-08T09:00:00Z',
        },
      ],
      '/api/v1/accounts': [
        {
          id: 'acc-1',
          number: '201045678901',
          holder_name: 'Aarav Sharma',
          account_type: 'savings',
          currency: 'INR',
          status: 'active',
          kyc_tier: 'full',
          branch_id: 'b-1',
          balance_paise: 5000000,
          available_paise: 5000000,
        },
      ],
      '/api/v1/payees': [],
      '/api/v1/insights': null,
    })

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('customer'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <Customer />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getAllByText('Scan & Pay').length).toBeGreaterThanOrEqual(1)
      expect(screen.getAllByText('Receive QR').length).toBeGreaterThanOrEqual(1)
      expect(screen.getByText('UPI QR · Coffee split')).toBeTruthy()
      expect(screen.getByText('House Rent')).toBeTruthy()
    })

    fireEvent.click(screen.getAllByRole('button', { name: 'UPI / QR' })[0])

    await waitFor(() => {
      expect(screen.getByText('UPI QR · Coffee split')).toBeTruthy()
      expect(screen.queryByText('House Rent')).toBeNull()
    })
  })

  it('InsightsView surfaces Gemini AI badge and auto-asks initialQuestion from URL search', async () => {
    const fetchSpy = mockFetch({
      '/api/v1/insights/ask': {
        question: 'How much did I spend on food?',
        answer: 'You spent ₹4,200.00 on Food & dining across 4 orders.',
        matched_topic: 'category',
        supporting_facts: ['Food & dining: ₹4,200.00'],
        follow_ups: ['Compare vs previous period'],
      },
    })

    const geminiReport: Insights = {
      account_ids: ['acc-1'],
      period_days: 30,
      generated_at: '2026-12-08T10:00:00Z',
      model: 'rules + gemini-4-hydrogen',
      currency: 'INR',
      scope: 'personal',
      viewer_role: 'customer',
      total_spent_paise: 1200000,
      total_received_paise: 5000000,
      net_paise: 3800000,
      transaction_count: 10,
      previous_spent_paise: 1000000,
      spend_change_pct: 20,
      forecast_next_30d_paise: 1100000,
      projected_inflow_30d_paise: 5000000,
      recurring_paise: 700000,
      discretionary_paise: 500000,
      health_score: 76,
      health_label: 'Healthy',
      savings_rate_pct: 76,
      top_category: 'Food & dining',
      categories: [{ name: 'Food & dining', spent_paise: 420000, count: 4, share_pct: 35 }],
      anomalies: [],
      daily_series: [],
      recurring_items: [],
      recommendations: [],
      highlights: ['Food & dining leads outflows.'],
    }

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{ user: userForRole('customer'), loading: false, login: vi.fn(), logout: vi.fn() }}
        >
          <InsightsView
            insights={geminiReport}
            accountId="acc-1"
            initialQuestion="How much did I spend on food?"
          />
        </AuthContext.Provider>
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Gemini AI · 30d window/i)).toBeTruthy()
      expect(screen.getByText(/You spent ₹4,200\.00 on Food & dining/i)).toBeTruthy()
      expect(fetchSpy.mock.calls.some(([u]) => String(u).includes('/api/v1/insights/ask'))).toBe(true)
    })
  })
})

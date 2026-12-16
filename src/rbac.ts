import type { Role } from './types'

export const ROUTE_ACCESS: Record<string, Role[]> = {
  '/payees': ['customer'],
  '/activity': ['customer'],
  '/cards': ['customer'],
  '/loans': ['customer', 'manager', 'compliance', 'admin'],
  '/kyc': ['customer', 'compliance', 'admin'],
  '/approvals-view': ['compliance', 'auditor'],
  '/risk': ['manager', 'auditor'],
  '/ledger': ['admin', 'auditor', 'compliance'],
  '/audit': ['manager', 'compliance', 'admin'],
  '/access-matrix': ['manager', 'compliance', 'auditor', 'admin'],
  '/insights': ['customer', 'teller', 'manager', 'compliance', 'auditor'],
}

export const ROLE_OVERVIEW_META: Record<
  Role,
  { homeTitle: string; scopeBadge: string; description: string }
> = {
  customer: {
    homeTitle: 'Personal Banking',
    scopeBadge: 'Own Accounts',
    description: 'Transfers, cards, loans, statements, KYC, and personal insights.',
  },
  teller: {
    homeTitle: 'Branch Cash Desk',
    scopeBadge: 'Branch Scope',
    description: 'Branch customer lookup, cash deposits/withdrawals, statements, and counter insights.',
  },
  manager: {
    homeTitle: 'Branch Command',
    scopeBadge: 'Branch Governance',
    description: 'Maker-checker approvals, loan decisions, account holds, audit logs, and risk.',
  },
  compliance: {
    homeTitle: 'AML & Compliance',
    scopeBadge: 'Enterprise Scope',
    description: 'Bank-wide risk intervention, KYC review queue, reversals, EOD reconciliation, and audit.',
  },
  auditor: {
    homeTitle: 'Forensic Audit',
    scopeBadge: 'Enterprise Read-Only',
    description: 'Immutable audit verification, risk history, approval logs, GL journals, and reconciliation.',
  },
  admin: {
    homeTitle: 'Platform & Ops',
    scopeBadge: 'Platform IAM & GL',
    description: 'User/role IAM, sessions, GL chart of accounts, ops batches, KYC & loan ops.',
  },
}

export function canAccessRoute(role: Role | undefined, path: string): boolean {
  if (!role) return false
  const allowed = ROUTE_ACCESS[path]
  return !allowed || allowed.includes(role)
}

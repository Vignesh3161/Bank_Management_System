import { useState, type ReactNode } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  BadgeCheck,
  BookOpen,
  CreditCard,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  LogOut,
  Menu,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  WalletCards,
} from 'lucide-react'
import { useAuth } from '../auth'
import { initials, roleLabel } from '../lib'
import { ROUTE_ACCESS } from '../rbac'
import type { Role } from '../types'
import { GlobalSearchBar, type NavDestination } from './ui/GlobalSearchBar'
import { BankLogo } from './ui/BankLogo'
import { ModalDialog } from './ui/ModalDialog'
import { ProfileMenu } from './ui/ProfileMenu'

interface NavItem {
  path: string
  label: string
  description: string
  group: 'Workspace' | 'Banking' | 'Governance' | 'Account'
  icon: ReactNode
  roles?: Role[]
}

const ALL_NAV_ITEMS: NavItem[] = [
  {
    path: '/',
    label: 'Overview',
    description: 'Primary role-scoped workspace overview',
    group: 'Workspace',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    path: '/activity',
    label: 'Statements',
    description: 'Ledger statements, running balances, CSV export',
    group: 'Banking',
    icon: <Activity className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/activity'],
  },
  {
    path: '/payees',
    label: 'Payees',
    description: 'Saved beneficiaries & IFSC directory',
    group: 'Banking',
    icon: <Users className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/payees'],
  },
  {
    path: '/cards',
    label: 'Cards',
    description: 'Virtual & physical debit/credit cards',
    group: 'Banking',
    icon: <CreditCard className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/cards'],
  },
  {
    path: '/loans',
    label: 'Loans',
    description: 'Loan applications, approvals & EMI schedules',
    group: 'Banking',
    icon: <WalletCards className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/loans'],
  },
  {
    path: '/kyc',
    label: 'Verification',
    description: 'Identity submissions & compliance KYC review',
    group: 'Banking',
    icon: <BadgeCheck className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/kyc'],
  },
  {
    path: '/approvals-view',
    label: 'Approvals',
    description: 'Branch & manager decision log',
    group: 'Governance',
    icon: <ListChecks className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/approvals-view'],
  },
  {
    path: '/risk',
    label: 'Risk Monitor',
    description: 'Real-time alerts, holds & reversals',
    group: 'Governance',
    icon: <ShieldAlert className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/risk'],
  },
  {
    path: '/ledger',
    label: 'General Ledger',
    description: 'Chart of accounts & journal postings',
    group: 'Governance',
    icon: <BookOpen className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/ledger'],
  },
  {
    path: '/audit',
    label: 'Audit Trail',
    description: 'Immutable operational log & ledger parity',
    group: 'Governance',
    icon: <ScrollText className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/audit'],
  },
  {
    path: '/access-matrix',
    label: 'RBAC Matrix',
    description: 'Role-based permissions & segregation rules',
    group: 'Governance',
    icon: <LockKeyhole className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/access-matrix'],
  },
  {
    path: '/insights',
    label: 'Insights',
    description: 'Role-scoped spending, risk & 30d forecast',
    group: 'Account',
    icon: <Sparkles className="h-4 w-4" />,
    roles: ROUTE_ACCESS['/insights'],
  },
  {
    path: '/security',
    label: 'Security',
    description: 'Password, 2-step authenticator & active devices',
    group: 'Account',
    icon: <ShieldCheck className="h-4 w-4" />,
  },
]

const GROUP_DOT: Record<NavItem['group'], string> = {
  Workspace: 'bg-brand',
  Banking: 'bg-accent-cyan',
  Governance: 'bg-accent-rose',
  Account: 'bg-accent-amber',
}

function BrandMark() {
  return (
    <Link
      to="/"
      aria-label="Digital Bank of India home"
      className="flex items-center shrink-0 group"
    >
      <BankLogo size="md" tone="light" subtitle="Digital Bank" />
    </Link>
  )
}

export default function Shell() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const visibleItems = ALL_NAV_ITEMS.filter(
    (item) => !item.roles || (user ? item.roles.includes(user.role) : false),
  )

  const groups = (['Workspace', 'Banking', 'Governance', 'Account'] as const)
    .map((group) => ({
      group,
      items: visibleItems.filter((item) => item.group === group),
    }))
    .filter((section) => section.items.length > 0)

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path)

  const destinations: NavDestination[] = visibleItems.map((item) => ({
    path: item.path,
    label: item.label,
    description: item.description,
  }))

  const handleSignOut = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Full-Width Horizon Top Navigation Shell */}
      <header className="sticky top-0 z-20 w-full border-b border-line bg-surface-glass backdrop-blur-lg">
        <div className="flex h-16 w-full items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 hover:bg-surface-2 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <BrandMark />
          </div>

          <div className="flex flex-1 justify-center min-w-0">
            <GlobalSearchBar destinations={destinations} />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <ProfileMenu onSignOut={() => void handleSignOut()} />
          </div>
        </div>

        {/* Full-Width Horizontal Menu Bar */}
        <div className="hidden lg:block w-full border-t border-line/70 bg-surface-2/50">
          <nav
            aria-label="Primary navigation"
            className="flex w-full items-center gap-2 px-4 sm:px-6 lg:px-8 py-2"
          >
            {visibleItems.map((item) => {
              const active = isActive(item.path)
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-1 min-w-0 items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all ${
                    active
                      ? 'bg-ink text-white shadow-soft'
                      : 'text-ink-2 hover:bg-surface hover:text-ink'
                  }`}
                >
                  <span className={active ? 'text-orange-300 shrink-0' : 'text-muted shrink-0'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <ModalDialog
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        variant="drawer-left"
        title="Navigation"
        kicker="DIGITAL BANK OF INDIA"
      >
        <div className="space-y-5">
          {user && (
            <div className="flex items-center gap-3 rounded-2xl border border-line prism-surface p-3 shadow-soft">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-accent-indigo font-display text-xs font-extrabold text-white">
                {initials(user.full_name)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-ink">{user.full_name}</p>
                <p className="truncate text-[11px] text-muted">
                  {roleLabel[user.role] ?? user.role}
                </p>
              </div>
            </div>
          )}

          <nav aria-label="Mobile navigation" className="space-y-4">
            {groups.map((section) => (
              <div key={section.group}>
                <p className="mb-1.5 flex items-center gap-1.5 px-2 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${GROUP_DOT[section.group]}`}
                    aria-hidden="true"
                  />
                  {section.group}
                </p>
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const active = isActive(item.path)
                    return (
                      <Link
                        key={item.path}
                        to={item.path}
                        onClick={() => setMobileNavOpen(false)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                          active
                            ? 'bg-ink text-white font-bold shadow-soft'
                            : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                        }`}
                      >
                        <span className={active ? 'text-orange-300' : 'text-muted'}>
                          {item.icon}
                        </span>
                        <span className="truncate">{item.label}</span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            ))}
          </nav>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-xs font-semibold text-ink-2 hover:bg-accent-coral-soft hover:text-accent-coral"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>
      </ModalDialog>

      <main className="w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-surface/70">
        <div className="flex w-full flex-col gap-2 px-4 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-text" />
            Real-time core banking · Protected accounts &amp; instant settlement
          </span>
          <span>Digital Bank of India</span>
        </div>
      </footer>
    </div>
  )
}

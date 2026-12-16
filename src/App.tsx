import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './auth'
import { BankLogo } from './components/ui/BankLogo'
import Shell from './components/Shell'
import AccessMatrix from './pages/AccessMatrix'
import Activity from './pages/Activity'
import Admin from './pages/Admin'
import Approvals from './pages/Approvals'
import Auditor from './pages/Auditor'
import Cards from './pages/Cards'
import Customer from './pages/Customer'
import InsightsPage from './pages/Insights'
import Kyc from './pages/Kyc'
import Ledger from './pages/Ledger'
import Loans from './pages/Loans'
import Login from './pages/Login'
import Payees from './pages/Payees'
import Risk from './pages/Risk'
import Security from './pages/Security'
import Teller from './pages/Teller'
import { ROUTE_ACCESS } from './rbac'
import type { Role } from './types'

function Splash() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas text-ink">
      <div className="flex flex-col items-center text-center">
        <BankLogo size="lg" showWordmark={false} />
        <p className="mt-4 text-sm font-medium text-muted">Establishing secure session…</p>
      </div>
    </div>
  )
}

function Protected({ children, roles }: { children: ReactNode; roles?: Role[] }) {
  const { user, loading } = useAuth()
  if (loading) return <Splash />
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  return <>{children}</>
}

function Home() {
  const { user } = useAuth()
  if (!user) return null
  switch (user.role) {
    case 'customer':
      return <Customer />
    case 'teller':
      return <Teller />
    case 'manager':
      return <Approvals />
    case 'compliance':
      return <Risk />
    case 'auditor':
      return <Auditor />
    case 'admin':
      return <Admin />
    default:
      return null
  }
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        element={
          <Protected>
            <Shell />
          </Protected>
        }
      >
        <Route index element={<Home />} />
        <Route
          path="payees"
          element={
            <Protected roles={ROUTE_ACCESS['/payees']}>
              <Payees />
            </Protected>
          }
        />
        <Route
          path="activity"
          element={
            <Protected roles={ROUTE_ACCESS['/activity']}>
              <Activity />
            </Protected>
          }
        />
        <Route
          path="cards"
          element={
            <Protected roles={ROUTE_ACCESS['/cards']}>
              <Cards />
            </Protected>
          }
        />
        <Route
          path="loans"
          element={
            <Protected roles={ROUTE_ACCESS['/loans']}>
              <Loans />
            </Protected>
          }
        />
        <Route
          path="kyc"
          element={
            <Protected roles={ROUTE_ACCESS['/kyc']}>
              <Kyc />
            </Protected>
          }
        />
        <Route
          path="ledger"
          element={
            <Protected roles={ROUTE_ACCESS['/ledger']}>
              <Ledger />
            </Protected>
          }
        />
        <Route
          path="audit"
          element={
            <Protected roles={ROUTE_ACCESS['/audit']}>
              <Auditor />
            </Protected>
          }
        />
        <Route
          path="access-matrix"
          element={
            <Protected roles={ROUTE_ACCESS['/access-matrix']}>
              <AccessMatrix />
            </Protected>
          }
        />
        <Route
          path="security"
          element={
            <Protected>
              <Security />
            </Protected>
          }
        />
        <Route
          path="insights"
          element={
            <Protected roles={ROUTE_ACCESS['/insights']}>
              <InsightsPage />
            </Protected>
          }
        />
        <Route
          path="risk"
          element={
            <Protected roles={ROUTE_ACCESS['/risk']}>
              <Risk />
            </Protected>
          }
        />
        <Route
          path="approvals-view"
          element={
            <Protected roles={ROUTE_ACCESS['/approvals-view']}>
              <Approvals readOnly />
            </Protected>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

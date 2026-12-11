
import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
  ShieldCheck, Eye, EyeOff, LockKeyhole, Mail, Loader2,
  LayoutDashboard, Users, FileText, ClipboardList, LogOut,
  Activity, Clock, CheckCircle2, AlertTriangle, XCircle,
  RefreshCw
} from 'lucide-react'
import './App.css'

const API_URL = 'https://opmaint-ptw-api.onrender.com'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface LoginResponse {
  message: string
  token: string
  user: User
}

interface DashboardStats {
  totalUsers: number
  totalPermits: number
  pendingApprovals: number
  activePermits: number
  suspendedPermits: number
  completedPermits: number
  rejectedPermits: number
}

const getSavedUser = (): User | null => {
  try {
    const token = localStorage.getItem('opmaint_token')
    const user = localStorage.getItem('opmaint_user')
    return token && user ? JSON.parse(user) : null
  } catch {
    return null
  }
}

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [loggedInUser, setLoggedInUser] = useState<User | null>(getSavedUser)

  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [dashboardLoading, setDashboardLoading] = useState(false)
  const [dashboardError, setDashboardError] = useState('')

  const fetchDashboard = async () => {
    const token = localStorage.getItem('opmaint_token')

    if (!token) return

    try {
      setDashboardLoading(true)
      setDashboardError('')

      const response = await axios.get(
        `${API_URL}/api/dashboard/admin`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      setStats(response.data.dashboard)
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          setDashboardError('Your session may have expired. Please sign in again.')
        } else if (err.response?.status === 403) {
          setDashboardError('Your account does not have Admin dashboard access.')
        } else {
          setDashboardError(
            err.response?.data?.message || 'Unable to load dashboard statistics.'
          )
        }
      } else {
        setDashboardError('Something went wrong while loading the dashboard.')
      }
    } finally {
      setDashboardLoading(false)
    }
  }

  useEffect(() => {
    if (loggedInUser?.role === 'ADMIN') {
      fetchDashboard()
    }
  }, [loggedInUser])

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }

    try {
      setLoading(true)

      const response = await axios.post<LoginResponse>(
        `${API_URL}/api/auth/login`,
        {
          email: email.trim(),
          password,
        }
      )

      localStorage.setItem('opmaint_token', response.data.token)
      localStorage.setItem('opmaint_user', JSON.stringify(response.data.user))

      setLoggedInUser(response.data.user)
      setPassword('')
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || 'Unable to connect. Please try again.'
        )
      } else {
        setError('Something went wrong. Please try again.')
      }
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('opmaint_token')
    localStorage.removeItem('opmaint_user')
    setLoggedInUser(null)
    setStats(null)
    setDashboardError('')
    setEmail('')
    setPassword('')
  }

  if (!loggedInUser) {
    return (
      <main className="app-shell">
        <section className="login-card">
          <div className="brand-icon">
            <ShieldCheck size={34} strokeWidth={2.2} />
          </div>

          <div className="brand-heading">
            <h1>OPMAINT</h1>
            <span>PERMIT TO WORK SYSTEM</span>
          </div>

          <div className="welcome-section">
            <h2>Welcome back</h2>
            <p>Sign in to access your workspace.</p>
          </div>

          <form onSubmit={handleLogin}>
            <label htmlFor="email">Email address</label>
            <div className="input-wrapper">
              <Mail size={19} />
              <input
                id="email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                required
              />
            </div>

            <label htmlFor="password">Password</label>
            <div className="input-wrapper">
              <LockKeyhole size={19} />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>

            {error && <div className="error-message">{error}</div>}

            <button className="login-button" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="spinner" size={19} />
                  Signing in...
                </>
              ) : 'Sign in'}
            </button>
          </form>

          <div className="security-note">
            <LockKeyhole size={15} />
            Secure access to your workplace
          </div>

          <footer>© 2026 OPMAINT · Permit Management</footer>
        </section>
      </main>
    )
  }

  if (loggedInUser.role !== 'ADMIN') {
    return (
      <main className="app-shell">
        <section className="login-card success-card">
          <div className="brand-icon">
            <ShieldCheck size={34} />
          </div>
          <h1>Welcome, {loggedInUser.name}</h1>
          <p className="subtitle">
            Signed in as {loggedInUser.role.replaceAll('_', ' ')}.
          </p>
          <p className="subtitle role-notice">
            Your role-specific dashboard will be available here.
          </p>
          <button className="login-button" onClick={handleLogout}>
            Sign out
          </button>
        </section>
      </main>
    )
  }

  const metricCards = [
    { label: 'Total Users', value: stats?.totalUsers, icon: Users, color: 'blue' },
    { label: 'Total Permits', value: stats?.totalPermits, icon: FileText, color: 'purple' },
    { label: 'Pending Approvals', value: stats?.pendingApprovals, icon: Clock, color: 'orange' },
    { label: 'Active Permits', value: stats?.activePermits, icon: Activity, color: 'green' },
    { label: 'Suspended Permits', value: stats?.suspendedPermits, icon: AlertTriangle, color: 'yellow' },
    { label: 'Completed Permits', value: stats?.completedPermits, icon: CheckCircle2, color: 'green' },
    { label: 'Rejected Permits', value: stats?.rejectedPermits, icon: XCircle, color: 'red' },
  ]

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo"><ShieldCheck size={26} /></div>
          <div>
            <h2>OPMAINT</h2>
            <span>PERMIT SYSTEM</span>
          </div>
        </div>

        <div className="sidebar-section-label">WORKSPACE</div>

        <nav className="sidebar-nav">
          <div className="nav-item active">
            <LayoutDashboard size={19} />
            <span>Dashboard</span>
          </div>
          <div className="nav-item disabled-nav" title="Management screen not connected yet">
            <Users size={19} />
            <span>User Management</span>
          </div>
          <div className="nav-item disabled-nav" title="Management screen not connected yet">
            <FileText size={19} />
            <span>Permit Management</span>
          </div>
          <div className="nav-item disabled-nav" title="Audit screen not connected yet">
            <ClipboardList size={19} />
            <span>Audit Logs</span>
          </div>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="user-avatar">
              {loggedInUser.name.charAt(0).toUpperCase()}
            </div>
            <div className="user-info">
              <strong>{loggedInUser.name}</strong>
              <span>Administrator</span>
            </div>
          </div>
          <button className="logout-button" onClick={handleLogout}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / Dashboard</span>
            <h1>Admin Dashboard</h1>
          </div>
          <div className="topbar-right">
            <span className="admin-badge">
              <ShieldCheck size={15} /> ADMIN
            </span>
          </div>
        </header>

        <section className="dashboard-content">
          <div className="page-welcome">
            <div>
              <h2>Welcome back, {loggedInUser.name}</h2>
              <p>Here's an overview of your Permit to Work system.</p>
            </div>
            <button
              className="refresh-button"
              onClick={fetchDashboard}
              disabled={dashboardLoading}
            >
              <RefreshCw size={16} className={dashboardLoading ? 'spinner' : ''} />
              Refresh
            </button>
          </div>

          <div className="section-heading">
            <h3>System Overview</h3>
            <span>Live database statistics</span>
          </div>

          {dashboardError && (
            <div className="dashboard-error">
              {dashboardError}
              <button onClick={fetchDashboard}>Try again</button>
            </div>
          )}

          <div className="stats-grid">
            {metricCards.map((card) => {
              const Icon = card.icon
              return (
                <article className="stat-card" key={card.label}>
                  <div className={`stat-icon ${card.color}`}>
                    <Icon size={22} />
                  </div>
                  <div className="stat-details">
                    <span>{card.label}</span>
                    <strong>
                      {dashboardLoading && stats === null
                        ? '—'
                        : card.value ?? '—'}
                    </strong>
                  </div>
                </article>
              )
            })}
          </div>

          <section className="dashboard-info">
            <div className="info-heading">
              <div>
                <h3>System Information</h3>
                <p>Current administrator session</p>
              </div>
              <span className="status-indicator">● Connected</span>
            </div>

            <div className="info-grid">
              <div>
                <span>Administrator</span>
                <strong>{loggedInUser.name}</strong>
              </div>
              <div>
                <span>Email Address</span>
                <strong>{loggedInUser.email}</strong>
              </div>
              <div>
                <span>Account Role</span>
                <strong>ADMIN</strong>
              </div>
              <div>
                <span>Backend API</span>
                <strong>opmaint-ptw-api.onrender.com</strong>
              </div>
            </div>
          </section>

          <footer className="dashboard-footer">
            © 2026 OPMAINT · Permit to Work Management System
          </footer>
        </section>
      </main>
    </div>
  )
}

export default App

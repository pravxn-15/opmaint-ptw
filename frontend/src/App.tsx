
import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { ShieldCheck, Eye, EyeOff, LockKeyhole, Mail, Loader2 } from 'lucide-react'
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

function App() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [loggedInUser, setLoggedInUser] = useState<User | null>(null)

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
      localStorage.setItem(
        'opmaint_user',
        JSON.stringify(response.data.user)
      )

      setLoggedInUser(response.data.user)
      setPassword('')
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
          'Unable to connect. Please try again.'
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
    setEmail('')
    setPassword('')
  }

  if (loggedInUser) {
    return (
      <main className="app-shell">
        <section className="login-card success-card">
          <div className="brand-icon">
            <ShieldCheck size={34} />
          </div>

          <h1>Welcome, {loggedInUser.name}</h1>
          <p className="subtitle">You have successfully signed in.</p>

          <div className="user-details">
            <p><strong>Email:</strong> {loggedInUser.email}</p>
            <p><strong>Role:</strong> {loggedInUser.role.replaceAll('_', ' ')}</p>
          </div>

          <button className="login-button" onClick={handleLogout}>
            Sign out
          </button>
        </section>
      </main>
    )
  }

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
            ) : (
              'Sign in'
            )}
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

export default App

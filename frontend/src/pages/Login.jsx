import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

const DEMOS = [
  { role: 'Admin', email: 'admin@petbazaar.in', password: 'admin123', desc: 'Manage users & all listings' },
  { role: 'Seller', email: 'seller@petbazaar.in', password: 'seller123', desc: 'Post & manage own listings' },
  { role: 'Customer', email: 'customer@petbazaar.in', password: 'customer123', desc: 'Shop pets & place COD orders' },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await login(email.trim(), password)
      const dest = location.state?.from
      if (dest) navigate(dest, { replace: true })
      else if (user.role === 'admin') navigate('/admin', { replace: true })
      else navigate('/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const quick = (d) => {
    setEmail(d.email)
    setPassword(d.password)
  }

  return (
    <div className="container section auth-layout">
      <div className="auth-card">
        <h1>Welcome back</h1>
        <p className="auth-sub">Log in to shop for pets with Cash on Delivery or JazzCash test checkout, or manage your listings.</p>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={submit} noValidate>
          <label className="field">
            <span>Email</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.in" autoComplete="email" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password" autoComplete="current-password" required />
          </label>
          <button className="btn btn-accent btn-lg btn-block" type="submit" disabled={busy}>
            {busy ? 'Logging in...' : 'Log in'}
          </button>
        </form>
        <p className="auth-alt">
          New to PetBazaar? <Link to="/register">Create an account</Link>
        </p>
      </div>

      <div className="auth-demo">
        <h2>Demo accounts</h2>
        <p>Click one to pre-fill the form — this is a demo site with seeded roles.</p>
        {DEMOS.map((d) => (
          <button key={d.email} className="demo-card" onClick={() => quick(d)} type="button">
            <strong>{d.role}</strong>
            <span>{d.email} / {d.password}</span>
            <em>{d.desc}</em>
          </button>
        ))}
      </div>
    </div>
  )
}

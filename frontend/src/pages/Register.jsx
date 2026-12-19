import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

export default function Register() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '', email: '', phone: '', password: '', role: 'customer',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const user = await register({ ...form, email: form.email.trim() })
      navigate(user.role === 'seller' ? '/my-listings' : '/', { replace: true })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="container section auth-layout">
      <div className="auth-card">
        <h1>Join PetBazaar</h1>
        <p className="auth-sub">
          Create a free account — as a customer to adopt and save favourites, or as a
          seller to list pets across India.
        </p>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={submit} noValidate>
          <label className="field">
            <span>Full name / kennel name</span>
            <input value={form.name} onChange={set('name')} placeholder="e.g. Priya Verma" required />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" value={form.email} onChange={set('email')}
              placeholder="you@example.in" autoComplete="email" required />
          </label>
          <label className="field">
            <span>Phone</span>
            <input value={form.phone} onChange={set('phone')} placeholder="+91 98XXX XXXXX" />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" value={form.password} onChange={set('password')}
              placeholder="At least 6 characters" autoComplete="new-password" required />
          </label>

          <div className="field">
            <span>I want to join as</span>
            <div className="chip-row">
              {[['customer', 'Customer — buy / adopt'], ['seller', 'Seller — list pets for sale']].map(([v, l]) => (
                <button key={v} type="button"
                  className={`chip ${form.role === v ? 'chip-active' : ''}`}
                  onClick={() => setForm((f) => ({ ...f, role: v }))}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <button className="btn btn-accent btn-lg btn-block" type="submit" disabled={busy}>
            {busy ? 'Creating account...' : 'Create account'}
          </button>
        </form>
        <p className="auth-alt">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
        <p className="post-note">
          Admin accounts are provisioned by PetBazaar and cannot be self-registered.
        </p>
      </div>
    </div>
  )
}

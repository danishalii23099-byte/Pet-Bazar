import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../auth.jsx'

/** Route guard: requires a logged-in user, optionally with one of the given roles. */
export default function ProtectedRoute({ roles, children }) {
  const { user, booting } = useAuth()
  const location = useLocation()

  if (booting) {
    return <div className="container section"><p className="loading-note">Checking your session...</p></div>
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="container section empty-state">
        <h2>Access denied</h2>
        <p>
          This area is for {roles.join(' / ')} accounts. You are logged in as
          {' '}<strong>{user.role}</strong>.
        </p>
        <p>Customer accounts can browse listings, save favourites, and shop from the cart.</p>
        <div className="owner-actions">
          <Link className="btn btn-primary" to="/browse">Browse pets</Link>
          {user.role === 'customer' && <Link className="btn btn-accent" to="/cart">Go to cart</Link>}
        </div>
      </div>
    )
  }
  return children
}

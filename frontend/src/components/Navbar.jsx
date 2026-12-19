import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth.jsx'
import { useCart } from '../cart.jsx'

const ROLE_LABELS = { admin: 'Admin', seller: 'Seller', customer: 'Customer' }

export default function Navbar() {
  const { user, isSeller, isAdmin, logout } = useAuth()
  const { listingId } = useCart()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const submit = (e) => {
    e.preventDefault()
    const q = new FormData(e.target).get('q') || ''
    setMobileMenuOpen(false)
    navigate(q.trim() ? `/browse?q=${encodeURIComponent(q.trim())}` : '/browse')
  }

  const handleLogout = () => {
    logout()
    setMenuOpen(false)
    setMobileMenuOpen(false)
    navigate('/')
  }

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand" onClick={() => setMobileMenuOpen(false)}>
          <span className="brand-icon" aria-hidden="true">🐾</span>
          Pet<span className="brand-accent">Bazaar</span>
        </Link>

        {user?.role === 'customer' && (
          <Link to="/cart" className="mobile-cart-link"
            aria-label={listingId ? 'Shopping cart, one item' : 'Shopping cart, empty'}>
            <span aria-hidden="true">🛒</span>
            {listingId && <span className="cart-count" aria-label="1 item">1</span>}
          </Link>
        )}

        <button
          className="nav-toggle"
          type="button"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="primary-navigation"
          onClick={() => {
            setMobileMenuOpen((open) => !open)
            setMenuOpen(false)
          }}
        >
          <span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span>
        </button>

        <form className="nav-search" onSubmit={submit}>
          <input
            name="q"
            type="search"
            placeholder="Search breed, city or listing..."
            aria-label="Search listings"
          />
          <button type="submit" className="btn btn-primary">Search</button>
        </form>

        <nav id="primary-navigation" aria-label="Main navigation"
          className={`nav-links${mobileMenuOpen ? ' nav-links-open' : ''}`}>
          <NavLink to="/browse" onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => (isActive ? 'active' : '')}>
            Browse Pets
          </NavLink>
          <NavLink to="/favorites" onClick={() => setMobileMenuOpen(false)}
            className={({ isActive }) => (isActive ? 'active' : '')}>
            ♥ Favourites
          </NavLink>
          {user?.role === 'customer' && (
            <NavLink to="/cart" className="nav-cart-link"
              onClick={() => setMobileMenuOpen(false)}
              aria-label={listingId ? 'Shopping cart, one item' : 'Shopping cart, empty'}>
              <span aria-hidden="true">🛒</span> Cart
              {listingId && <span className="cart-count" aria-label="1 item">1</span>}
            </NavLink>
          )}

          {user ? (
            <div className="user-menu">
              <button className="user-menu-btn" aria-label={`Account menu for ${user.name}`}
                aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
                <span className="avatar">{user.name.charAt(0).toUpperCase()}</span>
                <span className="user-menu-name">{user.name}</span>
                <span className={`badge badge-role-${user.role}`}>{ROLE_LABELS[user.role]}</span>
                <span className="caret">▾</span>
              </button>
              {menuOpen && (
                <div className="user-menu-panel">
                  <div className="user-menu-head">
                    <strong>{user.name}</strong>
                    <span>{user.email}</span>
                  </div>
                  {isSeller && <Link to="/my-listings" onClick={() => { setMenuOpen(false); setMobileMenuOpen(false) }}>My listings</Link>}
                  {isSeller && <Link to="/post" onClick={() => { setMenuOpen(false); setMobileMenuOpen(false) }}>Post a listing</Link>}
                  {isAdmin && <Link to="/admin" onClick={() => { setMenuOpen(false); setMobileMenuOpen(false) }}>Admin dashboard</Link>}
                  <button className="user-menu-logout" onClick={handleLogout}>Log out</button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost" onClick={() => setMobileMenuOpen(false)}>Log in</Link>
              <Link to="/post" className="btn btn-accent" onClick={() => setMobileMenuOpen(false)}>Sell a Pet</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}

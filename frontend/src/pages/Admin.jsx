import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  fetchAdminStats, fetchAdminUsers, deleteAdminUser, deletePet,
  money, CATEGORY_LABELS,
} from '../api.js'
import { useAuth } from '../auth.jsx'

const ROLE_LABELS = { admin: 'Admin', seller: 'Seller', customer: 'Customer' }

export default function Admin() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const load = () => {
    Promise.all([fetchAdminStats(), fetchAdminUsers()])
      .then(([s, u]) => {
        setStats(s)
        setUsers(u.results)
      })
      .catch((e) => setError(e.message))
  }

  useEffect(load, [])

  const removeUser = async (u) => {
    if (!window.confirm(
      `Delete ${u.name} (${u.email})? Their ${u.listings || 0} listing(s) will also be removed.`,
    )) return
    setError('')
    setNote('')
    try {
      await deleteAdminUser(u.id)
      setNote(`Deleted account ${u.email} and all its listings.`)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const removeListing = async (l) => {
    if (!window.confirm(`Delete listing "${l.title}"?`)) return
    setError('')
    setNote('')
    try {
      await deletePet(l.id)
      setNote(`Deleted listing "${l.title}".`)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <div className="container section">
      <div className="section-head">
        <h2>Admin dashboard</h2>
        <span className="badge badge-role-admin">Signed in as {user.name}</span>
      </div>
      {error && <div className="alert alert-error">{error}</div>}
      {note && <div className="alert alert-ok">{note}</div>}

      {!stats && <p className="loading-note">Loading dashboard...</p>}

      {stats && (
        <>
          <div className="stat-grid">
            <div className="stat-card"><strong>{stats.users_total}</strong><span>Total users</span></div>
            <div className="stat-card"><strong>{stats.users_by_role.seller || 0}</strong><span>Sellers</span></div>
            <div className="stat-card"><strong>{stats.users_by_role.customer || 0}</strong><span>Customers</span></div>
            <div className="stat-card"><strong>{stats.listings_total}</strong><span>Listings</span></div>
            <div className="stat-card"><strong>{stats.adoptions}</strong><span>Adoption listings</span></div>
            <div className="stat-card"><strong>{stats.vaccinated}</strong><span>Vaccinated pets</span></div>
          </div>

          <h3 className="admin-h3">Listings by category</h3>
          <div className="chip-row">
            {Object.entries(stats.listings_by_category).map(([k, n]) => (
              <span key={k} className="chip chip-static">{CATEGORY_LABELS[k] || k}: {n}</span>
            ))}
          </div>

          <h3 className="admin-h3">User accounts</h3>
          <div className="manage-table-wrap">
            <table className="manage-table">
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Listings</th><th>Joined</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {users?.map((u) => (
                  <tr key={u.id}>
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td><span className={`badge badge-role-${u.role}`}>{ROLE_LABELS[u.role]}</span></td>
                    <td>{u.listings}</td>
                    <td>{u.created_at?.slice(0, 10)}</td>
                    <td className="row-actions">
                      {u.id === user.id
                        ? <span className="you-tag">you</span>
                        : <button className="btn btn-danger btn-sm" onClick={() => removeUser(u)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="admin-h3">Recent listings (moderate)</h3>
          <div className="manage-table-wrap">
            <table className="manage-table">
              <thead>
                <tr><th>Pet</th><th>Price</th><th>Location</th><th>Posted</th><th>Actions</th></tr>
              </thead>
              <tbody>
                {stats.recent_listings.map((l) => (
                  <tr key={l.id}>
                    <td>
                      <div className="row-pet">
                        <img src={l.image} alt="" onError={(e) => { e.currentTarget.src = '/pets/default-pet.svg' }} />
                        <Link to={`/pets/${l.id}`} className="row-title">{l.title}</Link>
                      </div>
                    </td>
                    <td>{l.purpose === 'adoption' ? 'Adoption' : money(l.price, l.country)}</td>
                    <td>{l.city}</td>
                    <td>{l.created_at?.slice(0, 10)}</td>
                    <td className="row-actions">
                      <Link to={`/pets/${l.id}/edit`} className="btn btn-ghost btn-sm">Edit</Link>
                      <button className="btn btn-danger btn-sm" onClick={() => removeListing(l)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

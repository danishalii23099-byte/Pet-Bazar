import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchPets, deletePet, money, ageLabel, CATEGORY_LABELS } from '../api.js'
import { useAuth } from '../auth.jsx'

export default function MyListings() {
  const { user } = useAuth()
  const [listings, setListings] = useState(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(null)

  const load = () => {
    fetchPets({ mine: '1', sort: 'newest' })
      .then((d) => setListings(d.results))
      .catch((e) => setError(e.message))
  }

  useEffect(load, [])

  const remove = async (id) => {
    if (!window.confirm('Delete this listing permanently?')) return
    setDeleting(id)
    try {
      await deletePet(id)
      setListings((l) => l.filter((x) => x.id !== id))
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="container section">
      <div className="section-head">
        <h2>My listings</h2>
        <Link to="/post" className="btn btn-accent">+ New listing</Link>
      </div>
      <p className="page-sub">
        Listings posted by <strong>{user.name}</strong>. Edit or remove them any time.
      </p>
      {error && <div className="alert alert-error">{error}</div>}

      {!listings && <p className="loading-note">Loading your listings...</p>}
      {listings && listings.length === 0 && (
        <div className="empty-state">
          <h3>No listings yet</h3>
          <p>Post your first pet and reach families across India.</p>
          <Link to="/post" className="btn btn-accent">Post a listing</Link>
        </div>
      )}

      {listings && listings.length > 0 && (
        <div className="manage-table-wrap">
          <table className="manage-table">
            <thead>
              <tr>
                <th>Pet</th><th>Category</th><th>Age</th><th>Price</th>
                <th>Location</th><th>Posted</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {listings.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="row-pet">
                      <img src={p.image} alt="" onError={(e) => { e.currentTarget.src = '/pets/default-pet.svg' }} />
                      <Link to={`/pets/${p.id}`} className="row-title">{p.title}</Link>
                    </div>
                  </td>
                  <td>{CATEGORY_LABELS[p.category]}</td>
                  <td>{ageLabel(p.age_months)}</td>
                  <td>{p.purpose === 'adoption' ? <span className="badge badge-adopt">Adopt</span> : money(p.price, p.country)}</td>
                  <td>{p.city}</td>
                  <td>{p.created_at?.slice(0, 10)}</td>
                  <td className="row-actions">
                    <Link to={`/pets/${p.id}/edit`} className="btn btn-ghost btn-sm">Edit</Link>
                    <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)} disabled={deleting === p.id}>
                      {deleting === p.id ? '...' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchPet, updatePet, CATEGORY_LABELS } from '../api.js'
import { useAuth } from '../auth.jsx'
import { CITIES_BY_COUNTRY, COUNTRIES } from '../cities.js'

export default function EditListing() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin } = useAuth()
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    fetchPet(id)
      .then((p) => {
        if (!isAdmin && p.seller_id !== user?.id) {
          setError('You can only edit your own listings.')
          return
        }
        setForm({
          title: p.title, category: p.category, breed: p.breed,
          age_months: String(p.age_months), gender: p.gender,
          price: String(p.price), purpose: p.purpose,
          description: p.description, vaccinated: p.vaccinated,
          certified: p.certified, country: p.country || 'IN', city: p.city,
        })
      })
      .catch((e) => setError(e.message))
  }, [id, isAdmin, user])

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [name]: value }))
  }
  const setCountry = (e) => {
    const country = e.target.value
    setForm((f) => ({ ...f, country, city: '' }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await updatePet(id, {
        ...form,
        age_months: Number(form.age_months),
        price: form.purpose === 'adoption' ? 0 : Number(form.price),
      })
      navigate(`/pets/${id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (error && !form) {
    return (
      <div className="container section empty-state">
        <h2>Cannot edit listing</h2>
        <p>{error}</p>
        <Link className="btn btn-primary" to="/browse">Back to browse</Link>
      </div>
    )
  }
  if (!form) return <div className="container section"><p className="loading-note">Loading listing...</p></div>

  const field = (name, label, node) => (
    <label className="field">
      <span>{label}</span>
      {node}
    </label>
  )

  return (
    <div className="container section post-layout">
      <div className="post-card">
        <h1>Edit listing</h1>
        <p className="post-sub">Update the details below — changes go live immediately.</p>
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={submit} noValidate>
          {field('title', 'Listing title',
            <input value={form.title} onChange={set('title')} />)}

          <div className="form-grid">
            {field('category', 'Category',
              <select value={form.category} onChange={set('category')}>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>)}
            {field('breed', 'Breed', <input value={form.breed} onChange={set('breed')} />)}
            {field('age_months', 'Age (months)',
              <input type="number" min="0" value={form.age_months} onChange={set('age_months')} />)}
            {field('gender', 'Gender',
              <select value={form.gender} onChange={set('gender')}>
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>)}
            {field('purpose', 'Purpose',
              <select value={form.purpose} onChange={set('purpose')}>
                <option value="sale">For sale</option>
                <option value="adoption">For adoption</option>
              </select>)}
            {field('price', form.purpose === 'adoption' ? 'Price (local currency, 0 for adoption)' : `Price (${form.country === 'PK' ? 'PKR' : 'INR'})`,
              <input type="number" min="0" value={form.price} onChange={set('price')}
                disabled={form.purpose === 'adoption'} />)}
            {field('country', 'Country',
              <select value={form.country} onChange={setCountry}>
                {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
              </select>)}
          </div>

          {field('city', 'City',
            <select value={form.city} onChange={set('city')}>
              {form.city && !(CITIES_BY_COUNTRY[form.country] || []).includes(form.city) &&
                <option value={form.city}>{form.city}</option>}
              {(CITIES_BY_COUNTRY[form.country] || []).map((city) => <option key={city} value={city}>{city}</option>)}
            </select>)}

          {field('description', 'Description',
            <textarea rows="4" value={form.description} onChange={set('description')} />)}

          <div className="check-row">
            <label className="check-field">
              <input type="checkbox" checked={form.vaccinated} onChange={set('vaccinated')} />
              <span>Pet is vaccinated</span>
            </label>
            <label className="check-field">
              <input type="checkbox" checked={form.certified} onChange={set('certified')} />
              <span>Certification / pedigree papers available</span>
            </label>
          </div>

          <button className="btn btn-accent btn-lg btn-block" type="submit" disabled={busy}>
            {busy ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </div>
    </div>
  )
}

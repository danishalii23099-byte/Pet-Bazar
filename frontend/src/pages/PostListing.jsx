import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createPet, CATEGORY_LABELS } from '../api.js'
import { useAuth } from '../auth.jsx'
import { CITIES_BY_COUNTRY, COUNTRIES } from '../cities.js'

const initial = (user) => ({
  title: '', category: 'dog', breed: '', age_months: '', gender: 'male',
  price: '', purpose: 'sale', description: '', vaccinated: false,
  certified: false, country: 'IN', city: '',
  seller_name: user?.name || '', seller_phone: user?.phone || '',
})

export default function PostListing() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [form, setForm] = useState(initial(user))
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [name]: value }))
  }

  const validate = () => {
    const errs = {}
    if (!form.title.trim()) errs.title = 'Give your listing a title'
    if (!form.breed.trim()) errs.breed = 'Breed is required'
    if (form.age_months === '' || Number(form.age_months) < 0) errs.age_months = 'Enter age in months'
    if (form.purpose === 'sale' && (form.price === '' || Number(form.price) < 0)) errs.price = 'Enter a valid price'
    if (!form.city.trim()) errs.city = 'City is required'
    if (!form.seller_name.trim()) errs.seller_name = 'Your name or kennel name is required'
    if (!/^[+\d][\d\s-]{8,}$/.test(form.seller_phone.trim())) errs.seller_phone = 'Enter a valid phone number'
    return errs
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSubmitting(true)
    setServerError('')
    try {
      const created = await createPet({
        ...form,
        age_months: Number(form.age_months),
        price: form.purpose === 'adoption' ? 0 : Number(form.price),
        image: '/pets/default-pet.svg',
      })
      navigate(`/pets/${created.id}`)
    } catch (err) {
      setServerError(err.message)
      setSubmitting(false)
    }
  }

  const field = (name, label, node, error) => (
    <label className={`field ${error ? 'field-error' : ''}`}>
      <span>{label}</span>
      {node}
      {error && <em className="error-msg">{error}</em>}
    </label>
  )

  return (
    <div className="container section post-layout">
      <div className="post-card">
        <h1>List your pet on PetBazaar</h1>
        <p className="post-sub">
          Reach families across India and Pakistan. Adoption listings are always free;
          a listing is live within minutes of posting.
        </p>

        {serverError && <div className="alert alert-error">{serverError}</div>}

        <form onSubmit={submit} noValidate>
          {field('title', 'Listing title',
            <input value={form.title} onChange={set('title')} placeholder="e.g. Healthy Beagle puppy, 3 months old" />, errors.title)}

          <div className="form-grid">
            {field('category', 'Category',
              <select value={form.category} onChange={set('category')}>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>)}
            {field('breed', 'Breed',
              <input value={form.breed} onChange={set('breed')} placeholder="e.g. Golden Retriever" />, errors.breed)}
            {field('age_months', 'Age (months)',
              <input type="number" min="0" value={form.age_months} onChange={set('age_months')} placeholder="3" />, errors.age_months)}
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
              <input type="number" min="0" value={form.price} onChange={set('price')} disabled={form.purpose === 'adoption'} placeholder="15000" />, errors.price)}
          </div>

          <div className="form-grid">
            {field('country', 'Country',
              <select value={form.country} onChange={(e) => {
                setForm((f) => ({ ...f, country: e.target.value, city: '' }))
              }}>
                {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
              </select>)}
            {field('city', 'City',
              <select value={form.city} onChange={set('city')} required>
                <option value="">Select a city</option>
                {(CITIES_BY_COUNTRY[form.country] || []).map((city) => <option key={city} value={city}>{city}</option>)}
              </select>, errors.city)}
          </div>

          {field('description', 'Description',
            <textarea rows="4" value={form.description} onChange={set('description')}
              placeholder="Temperament, health, vaccination status, what is included (food kit, cage, papers)..." />)}

          <div className="form-grid">
            {field('seller_name', 'Your name / kennel',
              <input value={form.seller_name} onChange={set('seller_name')} placeholder="e.g. Sunrise Kennels" />, errors.seller_name)}
            {field('seller_phone', 'Contact phone',
              <input value={form.seller_phone} onChange={set('seller_phone')} placeholder="+91 98XXX XXXXX" />, errors.seller_phone)}
          </div>

          <div className="check-row">
            <label className="check-field">
              <input type="checkbox" checked={form.vaccinated} onChange={set('vaccinated')} />
              <span>Pet is vaccinated</span>
            </label>
            <label className="check-field">
              <input type="checkbox" checked={form.certified} onChange={set('certified')} />
              <span>I have certification / pedigree papers</span>
            </label>
          </div>

          <button className="btn btn-accent btn-lg btn-block" type="submit" disabled={submitting}>
            {submitting ? 'Posting...' : 'Publish listing'}
          </button>
          <p className="post-note">
            By posting you confirm the animal is legal to sell in your location, healthy,
            and that records can be shown to buyers.
          </p>
        </form>
      </div>
    </div>
  )
}

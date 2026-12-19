import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchPets, fetchMeta, CATEGORY_LABELS } from '../api.js'
import { CITIES_BY_COUNTRY, COUNTRIES } from '../cities.js'
import PetCard from '../components/PetCard.jsx'

const EMPTY = {
  q: '', category: '', breed: '', city: '', country: '', purpose: '',
  min_price: '', max_price: '', vaccinated: '', sort: 'newest',
}

export default function Browse() {
  const [searchParams] = useSearchParams()
  const [filters, setFilters] = useState({ ...EMPTY, ...Object.fromEntries(searchParams) })
  const [meta, setMeta] = useState(null)
  const [results, setResults] = useState([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetchMeta().then(setMeta).catch(() => setMeta(null))
  }, [])

  // Reload whenever filters change
  useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true)
      setError('')
      fetchPets(filters)
        .then((d) => {
          setResults(d.results)
          setCount(d.count)
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false))
    }, 250)
    return () => clearTimeout(t)
  }, [filters])

  const set = (name) => (e) =>
    setFilters((f) => ({ ...f, [name]: e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value }))
  const setCountry = (e) => {
    const country = e.target.value
    setFilters((f) => ({ ...f, country, city: '', min_price: '', max_price: '' }))
  }

  const activeChips = useMemo(
    () =>
      Object.entries(filters)
        .filter(([k, v]) => v && k !== 'sort')
        .map(([k, v]) => ({
          k,
          label: k === 'category'
            ? (CATEGORY_LABELS[v] || v)
            : k === 'country'
              ? COUNTRIES.find((country) => country.code === v)?.name || v
              : v,
        })),
    [filters],
  )

  return (
    <div className="container section browse-layout">
      <aside className="filter-panel">
        <h2>Filters</h2>

        <label className="field">
          <span>Keyword</span>
          <input value={filters.q} onChange={set('q')} placeholder="Breed, city, title..." />
        </label>

        <div className="field">
          <span>Category</span>
          <div className="chip-row">
            {['', ...Object.keys(CATEGORY_LABELS)].map((c) => (
              <button
                key={c || 'all'}
                className={`chip ${filters.category === c ? 'chip-active' : ''}`}
                onClick={() => setFilters((f) => ({ ...f, category: c }))}
              >
                {c ? CATEGORY_LABELS[c] : 'All'}
              </button>
            ))}
          </div>
        </div>

        <label className="field">
          <span>Country</span>
          <select value={filters.country} onChange={setCountry}>
            <option value="">All countries</option>
            {COUNTRIES.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span>City</span>
          <select value={filters.city} onChange={set('city')}>
            <option value="">All cities</option>
            {(filters.country ? CITIES_BY_COUNTRY[filters.country] : Object.values(CITIES_BY_COUNTRY).flat())
              .map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>

        <label className="field">
          <span>Breed</span>
          <select value={filters.breed} onChange={set('breed')}>
            <option value="">All breeds</option>
            {meta?.breeds.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>

        <div className="field">
          <span>Looking for</span>
          <div className="chip-row">
            {[['', 'Any'], ['sale', 'Buy'], ['adoption', 'Adopt']].map(([v, l]) => (
              <button
                key={v || 'any'}
                className={`chip ${filters.purpose === v ? 'chip-active' : ''}`}
                onClick={() => setFilters((f) => ({ ...f, purpose: v }))}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="field range-row">
          <label className="range-box">
            <span>Min {filters.country === 'PK' ? 'PKR' : filters.country === 'IN' ? 'INR' : 'price'}</span>
            <input type="number" min="0" value={filters.min_price} onChange={set('min_price')}
              placeholder="0" disabled={!filters.country} />
          </label>
          <label className="range-box">
            <span>Max {filters.country === 'PK' ? 'PKR' : filters.country === 'IN' ? 'INR' : 'price'}</span>
            <input type="number" min="0" value={filters.max_price} onChange={set('max_price')}
              placeholder="50000" disabled={!filters.country} />
          </label>
        </div>
        {!filters.country && <p className="filter-hint">Choose a country to filter by its local currency.</p>}

        <label className="field check-field">
          <input type="checkbox" checked={filters.vaccinated === '1'} onChange={set('vaccinated')} />
          <span>Vaccinated only</span>
        </label>

        <button className="btn btn-ghost btn-block" onClick={() => setFilters({ ...EMPTY, sort: filters.sort })}>
          Reset filters
        </button>
      </aside>

      <div className="browse-results">
        <div className="browse-toolbar">
          <h2>
            {loading ? 'Searching...' : `${count} pet${count === 1 ? '' : 's'} found`}
          </h2>
          <label className="sort-box">
            <span>Sort by</span>
            <select value={filters.sort} onChange={set('sort')}>
              <option value="newest">Newest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>

        {activeChips.length > 0 && (
          <div className="chip-row applied-chips">
            {activeChips.map((c) => (
              <span key={c.k} className="chip chip-static">{c.label}</span>
            ))}
          </div>
        )}

        {error && <div className="empty-state"><h3>Something went wrong</h3><p>{error}. Is the Flask backend running on port 5000?</p></div>}
        {!loading && !error && results.length === 0 && (
          <div className="empty-state">
            <h3>No pets match your filters</h3>
            <p>Try widening your search — fewer filters usually surface more friends.</p>
          </div>
        )}

        <div className="pet-grid">
          {results.map((pet) => <PetCard key={pet.id} pet={pet} />)}
        </div>
      </div>
    </div>
  )
}

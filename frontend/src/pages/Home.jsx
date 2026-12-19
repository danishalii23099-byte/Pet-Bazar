import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchPets, fetchMeta, CATEGORY_LABELS } from '../api.js'
import PetCard from '../components/PetCard.jsx'

const CATEGORY_ICONS = {
  dog: '🐕', cat: '🐈', bird: '🦜', fish: '🐠', 'small-pet': '🐹', reptile: '🦎',
}

export default function Home() {
  const navigate = useNavigate()
  const [featured, setFeatured] = useState([])
  const [meta, setMeta] = useState(null)
  const [q, setQ] = useState('')

  useEffect(() => {
    fetchPets({ sort: 'newest' })
      .then((d) => setFeatured(d.results.slice(0, 6)))
      .catch(() => setFeatured([]))
    fetchMeta().then(setMeta).catch(() => setMeta(null))
  }, [])

  const search = (e) => {
    e.preventDefault()
    navigate(q.trim() ? `/browse?q=${encodeURIComponent(q.trim())}` : '/browse')
  }

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-text">
            <h1>
              Find your new <span className="hero-highlight">best friend</span>, in India or Pakistan
            </h1>
            <p>
              PetBazaar connects sellers, breeders and rescue shelters with
              loving families across cities in India and Pakistan. Buy, sell or adopt — responsibly.
            </p>
            <form className="hero-search" onSubmit={search}>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Try 'Golden Retriever', 'Persian cat', 'Kochi'..."
                aria-label="Search pets"
              />
              <button className="btn btn-accent btn-lg" type="submit">Search Pets</button>
            </form>
            <div className="hero-stats">
              <div><strong>{meta ? Object.values(meta.counts).reduce((a, b) => a + b, 0) : '—'}</strong><span>Live listings</span></div>
              <div><strong>{meta ? meta.cities.length : '—'}</strong><span>Cities covered</span></div>
              <div><strong>Clear</strong><span>Vaccination status shown</span></div>
            </div>
          </div>
          <div className="hero-image">
            <img src="/pets/dog-1.jpg" alt="Happy golden retriever puppy" />
          </div>
        </div>
      </section>

      <section className="container launch-offer" aria-label="Launch offer">
        <div>
          <strong>PetBazaar launch offer</strong>
          <p>Save 10% on an eligible paid listing with code <code>PETBAZAAR10</code> at checkout.</p>
        </div>
        <Link to="/browse" className="btn btn-accent">Explore pets</Link>
      </section>

      <section className="container section">
        <h2>Browse by companion</h2>
        <div className="category-grid">
          {meta &&
            Object.entries(CATEGORY_LABELS).map(([key, label]) => (
              <Link key={key} to={`/browse?category=${key}`} className="category-card">
                <span className="category-icon">{CATEGORY_ICONS[key]}</span>
                <strong>{label}</strong>
                <span className="category-count">{meta.counts[key] || 0} listings</span>
              </Link>
            ))}
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2>Fresh listings</h2>
          <Link to="/browse" className="see-all">See all →</Link>
        </div>
        <div className="pet-grid">
          {featured.map((pet) => <PetCard key={pet.id} pet={pet} />)}
        </div>
      </section>

      <section className="container section how-it-works">
        <h2>How PetBazaar works</h2>
        <div className="steps">
          <div className="step">
            <span className="step-num">1</span>
            <h3>Discover</h3>
            <p>Search thousands of listings filtered by breed, age, city and price — updated daily.</p>
          </div>
          <div className="step">
            <span className="step-num">2</span>
            <h3>Connect</h3>
            <p>Meet the seller in person, inspect health records and see the pet with its parents.</p>
          </div>
          <div className="step">
            <span className="step-num">3</span>
            <h3>Welcome home</h3>
            <p>Complete the adoption with our checklist and share your story with the community.</p>
          </div>
        </div>
      </section>

      <section className="container section trust-band" id="safety">
        <h2>Why families choose PetBazaar</h2>
        <div className="trust-grid">
          <div className="trust-item">
            <h3>🔎 Compare with confidence</h3>
            <p>Review each listing's location, price, description and any vaccination or certification details before reaching out.</p>
          </div>
          <div className="trust-item">
            <h3>🤝 Speak directly</h3>
            <p>Ask sellers about the pet, arrange a visit and confirm pickup or delivery details before placing an order.</p>
          </div>
          <div className="trust-item">
            <h3>💳 Payment choice</h3>
            <p>Choose Cash on Delivery or try the simulated JazzCash test checkout. Test payments never charge real money.</p>
          </div>
          <div className="trust-item">
            <h3>🏠 Adoption friendly</h3>
            <p>Browse adoption listings too, and consider giving a rescue or Indie pet a loving home.</p>
          </div>
        </div>
      </section>
    </>
  )
}

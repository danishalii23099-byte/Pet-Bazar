import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  fetchPet, deletePet, money, ageLabel, CATEGORY_LABELS,
  petPhotoFallback, petPhotoSource,
} from '../api.js'
import { useAuth } from '../auth.jsx'
import { useCart } from '../cart.jsx'

export default function PetDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, isAdmin, favIds, toggleFavorite } = useAuth()
  const { listingId, addToCart } = useCart()
  const [pet, setPet] = useState(null)
  const [usingFallbackPhoto, setUsingFallbackPhoto] = useState(false)
  const [error, setError] = useState('')
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    fetchPet(id)
      .then((listing) => {
        setPet(listing)
        setUsingFallbackPhoto(!listing.image || listing.image === '/pets/default-pet.svg')
      })
      .catch((e) => setError(e.message))
    setRevealed(false)
  }, [id])

  if (error) {
    return (
      <div className="container section empty-state">
        <h2>Listing unavailable</h2>
        <p>{error}</p>
        <Link className="btn btn-primary" to="/browse">Back to browse</Link>
      </div>
    )
  }
  if (!pet) return <div className="container section"><p className="loading-note">Loading listing...</p></div>

  const canManage = user && (isAdmin || pet.seller_id === user.id)
  const favorited = favIds.has(pet.id)

  const handleDelete = async () => {
    if (!window.confirm('Delete this listing permanently?')) return
    try {
      await deletePet(pet.id)
      navigate('/browse')
    } catch (e) {
      setError(e.message)
    }
  }

  const adoption = pet.purpose === 'adoption'
  const isCustomer = user?.role === 'customer'
  const facts = [
    ['Category', CATEGORY_LABELS[pet.category] || pet.category],
    ['Breed', pet.breed],
    ['Age', ageLabel(pet.age_months)],
    ['Gender', pet.gender === 'male' ? 'Male' : 'Female'],
    ['Vaccinated', pet.vaccinated ? 'Yes' : 'No'],
    ['City', pet.city],
    ['Country', pet.country === 'PK' ? 'Pakistan' : 'India'],
    ['Listed on', pet.created_at?.slice(0, 10)],
  ]

  return (
    <div className="container section detail-layout">
      <Link to="/browse" className="back-link">← Back to all pets</Link>

      <div className="detail-card">
        <div className="detail-media">
          <img
            src={petPhotoSource(pet)}
            alt={usingFallbackPhoto ? `Representative photo for ${pet.title}` : pet.title}
            onError={(e) => {
              const fallback = petPhotoFallback(pet.category)
              if (e.currentTarget.src.endsWith(fallback)) {
                e.currentTarget.onerror = null
                e.currentTarget.src = '/pets/default-pet.svg'
              } else {
                setUsingFallbackPhoto(true)
                e.currentTarget.src = fallback
              }
            }}
          />
          {usingFallbackPhoto && <span className="image-fallback-note">Representative photo</span>}
        </div>
        <div className="detail-info">
          <div className="badge-row">
            <span className={`badge ${adoption ? 'badge-adopt' : 'badge-sale'}`}>
              {adoption ? 'For Adoption' : 'For Sale'}
            </span>
            {pet.certified && <span className="badge badge-cert">Verified Seller</span>}
            {pet.vaccinated && <span className="badge badge-vax">Vaccinated</span>}
            {user && (
              <button
                className={`heart-btn heart-inline ${favorited ? 'heart-on' : ''}`}
                onClick={() => toggleFavorite(pet.id).catch(() => {})}
                title={favorited ? 'Remove from favourites' : 'Save to favourites'}
              >
                {favorited ? '♥ Saved' : '♡ Save'}
              </button>
            )}
          </div>
          <h1>{pet.title}</h1>
          <p className="detail-price">
            {adoption ? 'Free to adopt' : money(pet.price, pet.country)}
            {!adoption && <span className="price-note"> negotiable with verified sellers</span>}
          </p>
          <p className="detail-desc">{pet.description}</p>

          <dl className="fact-table">
            {facts.map(([k, v]) => (
              <div className="fact-row" key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {!adoption && (
        <section className="checkout-card">
          <h2>Add to your cart</h2>
          <p className="checkout-note">
            Prices are shown in {pet.country === 'PK' ? 'PKR' : 'INR'}. Your cart holds one pet at a time.
          </p>
          {!pet.available ? (
            <div className="alert alert-error">This listing already has an active order.</div>
          ) : isCustomer ? (
            <button className="btn btn-accent btn-lg" type="button" onClick={() => {
              addToCart(pet.id)
              navigate('/cart')
            }}>
              {listingId === pet.id ? 'View cart' : '🛒 Add to cart'}
            </button>
          ) : (
            <p className="checkout-note">
              <Link to="/login" state={{ from: `/pets/${pet.id}` }}>Log in with a customer account</Link> to place an order.
            </p>
          )}
        </section>
      )}

      <div className="seller-card">
        <h2>Contact the seller</h2>
        <p className="seller-name">{pet.seller_name}</p>
        {canManage && (
          <div className="owner-actions">
            <span className="you-tag">You manage this listing</span>
            <Link to={`/pets/${pet.id}/edit`} className="btn btn-ghost">Edit</Link>
            <button className="btn btn-danger" onClick={handleDelete}>Delete</button>
          </div>
        )}
        {revealed ? (
          <a className="seller-phone" href={`tel:${pet.seller_phone.replace(/\s/g, '')}`}>
            📞 {pet.seller_phone}
          </a>
        ) : (
          <button className="btn btn-accent" onClick={() => setRevealed(true)}>
            Show contact number
          </button>
        )}
        <ul className="safety-tips">
          <li>Meet in a public place and inspect the animal in person.</li>
          <li>Verify vaccination records and, for pedigrees, the KCI/TICA paperwork.</li>
          <li>Never pay an advance before seeing the pet — report suspicious listings.</li>
        </ul>
      </div>
    </div>
  )
}

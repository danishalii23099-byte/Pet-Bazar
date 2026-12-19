import { useState } from 'react'
import { Link } from 'react-router-dom'
import { money, ageLabel, CATEGORY_LABELS, petPhotoFallback, petPhotoSource } from '../api.js'
import { useAuth } from '../auth.jsx'
import { useCart } from '../cart.jsx'

export default function PetCard({ pet }) {
  const { user, favIds, toggleFavorite } = useAuth()
  const { listingId, addToCart } = useCart()
  const [usingFallbackPhoto, setUsingFallbackPhoto] = useState(
    !pet.image || pet.image === '/pets/default-pet.svg',
  )
  const adoption = pet.purpose === 'adoption'
  const favorited = favIds.has(pet.id)
  const inCart = listingId === pet.id

  const heart = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!user) return
    toggleFavorite(pet.id).catch(() => {})
  }

  return (
    <article className="pet-card">
      <Link to={`/pets/${pet.id}`} className="pet-card-link">
        <div className="pet-card-media">
          <img
            src={petPhotoSource(pet)}
            alt={usingFallbackPhoto ? `Representative photo for ${pet.title}` : pet.title}
            loading="lazy"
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
          <span className={`badge ${adoption ? 'badge-adopt' : 'badge-sale'}`}>
            {adoption ? 'For Adoption' : 'For Sale'}
          </span>
          {pet.certified && <span className="badge badge-cert">Verified Seller</span>}
          {user && (
            <button
              className={`heart-btn ${favorited ? 'heart-on' : ''}`}
              onClick={heart}
              aria-label={favorited ? 'Remove from favourites' : 'Save to favourites'}
              title={favorited ? 'Remove from favourites' : 'Save to favourites'}
            >
              {favorited ? '♥' : '♡'}
            </button>
          )}
        </div>
        <div className="pet-card-body">
          <h3>{pet.title}</h3>
          <p className="pet-card-sub">
            {CATEGORY_LABELS[pet.category] || pet.category} · {pet.breed} · {ageLabel(pet.age_months)}
          </p>
          <div className="pet-card-foot">
            <span className="price">{adoption ? 'Free to adopt' : money(pet.price, pet.country)}</span>
            <span className="loc">📍 {pet.city}</span>
          </div>
        </div>
      </Link>
      {user?.role === 'customer' && !adoption && pet.price > 0 && (
        <button
          type="button"
          className={`btn btn-cart-add${inCart ? ' btn-cart-added' : ''}`}
          onClick={() => addToCart(pet.id)}
          title="Your cart holds one pet at a time; adding another pet replaces the current selection."
          aria-label={inCart ? 'Pet is in cart' : 'Add pet to cart'}
        >
          <span aria-hidden="true">{inCart ? '✓' : '🛒'}</span>
          {inCart ? 'In cart' : 'Add to cart'}
        </button>
      )}
    </article>
  )
}

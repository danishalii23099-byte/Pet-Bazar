import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchFavorites } from '../api.js'
import { useAuth } from '../auth.jsx'
import PetCard from '../components/PetCard.jsx'

export default function Favorites() {
  const { user } = useAuth()
  const [pets, setPets] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (user) {
      fetchFavorites()
        .then((d) => setPets(d.results))
        .catch((e) => setError(e.message))
    }
  }, [user, pets?.length])

  if (!user) {
    return (
      <div className="container section empty-state">
        <h2>Favourites are for members</h2>
        <p>Log in to save pets you love and find them later.</p>
        <Link to="/login" className="btn btn-accent">Log in</Link>
      </div>
    )
  }

  return (
    <div className="container section">
      <h2>♥ {user.name.split(' ')[0]}&apos;s favourites</h2>
      {error && <div className="alert alert-error">{error}</div>}
      {!pets && <p className="loading-note">Loading favourites...</p>}
      {pets && pets.length === 0 && (
        <div className="empty-state">
          <h3>Nothing saved yet</h3>
          <p>Tap the heart on any listing to keep it here.</p>
          <Link to="/browse" className="btn btn-accent">Browse pets</Link>
        </div>
      )}
      <div className="pet-grid">
        {pets?.map((pet) => <PetCard key={pet.id} pet={pet} />)}
      </div>
    </div>
  )
}

import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <div className="brand footer-brand">
            🐾 Pet<span className="brand-accent">Bazaar</span>
          </div>
          <p className="footer-tagline">
            India&apos;s trusted national marketplace for buying, selling and
            adopting pets responsibly.
          </p>
        </div>
        <div className="footer-col">
          <h4>Explore</h4>
          <Link to="/browse?category=dog">Dogs</Link>
          <Link to="/browse?category=cat">Cats</Link>
          <Link to="/browse?category=bird">Birds</Link>
          <Link to="/browse?purpose=adoption">Adopt</Link>
        </div>
        <div className="footer-col">
          <h4>For Sellers</h4>
          <Link to="/post">Post a Listing</Link>
          <a href="#safety" onClick={(e) => { e.preventDefault(); window.alert('Always meet the seller in person, verify vaccination records and never pay an advance without verified ID.') }}>
            Safety Guidelines
          </a>
        </div>
        <div className="footer-col">
          <h4>Support</h4>
          <a href="mailto:support@petbazaar.example">support@petbazaar.example</a>
          <span>Mon-Sat, 9 AM - 7 PM IST</span>
        </div>
      </div>
      <div className="footer-bottom">
        © {new Date().getFullYear()} PetBazaar. Buy and adopt responsibly.
      </div>
    </footer>
  )
}

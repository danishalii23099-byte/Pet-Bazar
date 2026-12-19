import { Routes, Route } from 'react-router-dom'
import Navbar from './components/Navbar.jsx'
import Footer from './components/Footer.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Browse from './pages/Browse.jsx'
import PetDetail from './pages/PetDetail.jsx'
import PostListing from './pages/PostListing.jsx'
import EditListing from './pages/EditListing.jsx'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import MyListings from './pages/MyListings.jsx'
import Favorites from './pages/Favorites.jsx'
import Admin from './pages/Admin.jsx'
import Cart from './pages/Cart.jsx'

export default function App() {
  return (
    <div className="app-shell">
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/browse" element={<Browse />} />
          <Route path="/pets/:id" element={<PetDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/cart"
            element={
              <ProtectedRoute roles={['customer']}>
                <Cart />
              </ProtectedRoute>
            }
          />

          <Route
            path="/post"
            element={
              <ProtectedRoute roles={['seller', 'admin']}>
                <PostListing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/pets/:id/edit"
            element={
              <ProtectedRoute roles={['seller', 'admin']}>
                <EditListing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-listings"
            element={
              <ProtectedRoute roles={['seller', 'admin']}>
                <MyListings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/favorites"
            element={
              <ProtectedRoute>
                <Favorites />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={['admin']}>
                <Admin />
              </ProtectedRoute>
            }
          />

          <Route
            path="*"
            element={
              <div className="container empty-state">
                <h2>Page not found</h2>
                <p>The page you are looking for wandered off.</p>
              </div>
            }
          />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

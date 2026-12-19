import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  completeTestPayment,
  createOrder,
  fetchCheckoutConfig,
  fetchPet,
  money,
  petPhotoSource,
} from '../api.js'
import { useAuth } from '../auth.jsx'
import { useCart } from '../cart.jsx'

export default function Cart() {
  const { user } = useAuth()
  const { listingId, removeFromCart } = useCart()
  const [pet, setPet] = useState(null)
  const [loading, setLoading] = useState(Boolean(listingId))
  const [error, setError] = useState('')
  const [buyerName, setBuyerName] = useState(user?.name || '')
  const [buyerPhone, setBuyerPhone] = useState(user?.phone || '')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [couponCode, setCouponCode] = useState('')
  const [checkoutError, setCheckoutError] = useState('')
  const [checkoutConfig, setCheckoutConfig] = useState(null)
  const [checkoutConfigError, setCheckoutConfigError] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [busy, setBusy] = useState(false)
  const [pendingPayment, setPendingPayment] = useState(null)
  const [orderConfirmation, setOrderConfirmation] = useState(null)

  useEffect(() => {
    fetchCheckoutConfig()
      .then(setCheckoutConfig)
      .catch((e) => setCheckoutConfigError(e.message))
  }, [])

  useEffect(() => {
    if (!listingId) {
      setPet(null)
      setLoading(false)
      return
    }

    setLoading(true)
    setError('')
    fetchPet(listingId)
      .then(setPet)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [listingId])

  useEffect(() => {
    setBuyerName(user?.name || '')
    setBuyerPhone(user?.phone || '')
  }, [user])

  const placeOrder = async (e) => {
    e.preventDefault()
    setCheckoutError('')
    setBusy(true)
    try {
      const order = await createOrder({
        listing_id: pet.id,
        payment_method: paymentMethod,
        buyer_name: buyerName,
        buyer_phone: buyerPhone,
        delivery_address: deliveryAddress,
        coupon_code: couponCode,
      })
      const orderDetails = { ...order, country: pet.country }
      if (order.payment_method === 'jazzcash') {
        setPendingPayment(orderDetails)
      } else {
        setOrderConfirmation(orderDetails)
        removeFromCart()
      }
    } catch (e) {
      setCheckoutError(e.message)
    } finally {
      setBusy(false)
    }
  }

  const completePayment = async () => {
    setCheckoutError('')
    setBusy(true)
    try {
      const result = await completeTestPayment(pendingPayment.id)
      setOrderConfirmation({ ...pendingPayment, ...result })
      setPendingPayment(null)
      removeFromCart()
    } catch (e) {
      setCheckoutError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <div className="container section"><p className="loading-note">Loading your cart...</p></div>
  }

  if (orderConfirmation) {
    return (
      <div className="container section cart-layout">
        <section className="checkout-card">
          <div className="alert alert-success">
            <strong>
              {orderConfirmation.payment_method === 'jazzcash'
                ? 'JazzCash test payment simulated successfully.'
                : 'COD order placed.'}
            </strong>{' '}
            Reference #{orderConfirmation.id} · Total{' '}
            {money(orderConfirmation.total, orderConfirmation.country)}.
            <p>
              {orderConfirmation.payment_method === 'jazzcash'
                ? 'This was a test only; no money was charged.'
                : 'Please contact the seller to confirm pickup or delivery details.'}
            </p>
          </div>
          <Link className="btn btn-primary" to="/browse">Continue browsing</Link>
        </section>
      </div>
    )
  }

  if (pendingPayment) {
    return (
      <div className="container section cart-layout">
        <section className="checkout-card">
          <h1>JazzCash test checkout</h1>
          <p className="checkout-note">
            This is a simulated test payment. No money will be charged or transferred.
            Order #{pendingPayment.id} · Total {money(pendingPayment.total, pendingPayment.country)}.
          </p>
          {checkoutError && <div className="alert alert-error">{checkoutError}</div>}
          <button className="btn btn-accent btn-lg" type="button" onClick={completePayment} disabled={busy}>
            {busy ? 'Please wait...' : 'Simulate successful payment'}
          </button>
        </section>
      </div>
    )
  }

  if (!listingId) {
    return (
      <div className="container section empty-state">
        <h1>Your cart is empty</h1>
        <p>Add a pet for sale to your cart to continue.</p>
        <Link className="btn btn-primary" to="/browse">Browse pets</Link>
      </div>
    )
  }

  if (error) {
    return (
      <div className="container section empty-state">
        <h1>Cart item unavailable</h1>
        <p>{error}</p>
        <button className="btn btn-ghost" onClick={removeFromCart}>Remove item</button>
      </div>
    )
  }

  if (!pet) return null

  return (
    <div className="container section cart-layout">
      <div className="section-head">
        <h1>Your cart</h1>
        {!orderConfirmation && (
          <button className="btn btn-ghost" type="button" onClick={removeFromCart}>
            Remove pet
          </button>
        )}
      </div>

      <>
        <section className="cart-item">
          <img
            src={petPhotoSource(pet)}
            alt={pet.title}
            onError={(e) => { e.currentTarget.src = '/pets/default-pet.svg' }}
          />
          <div>
            <Link to={`/pets/${pet.id}`}><h2>{pet.title}</h2></Link>
            <p>{pet.city}, {pet.country === 'PK' ? 'Pakistan' : 'India'}</p>
            <strong className="price">{money(pet.price, pet.country)}</strong>
          </div>
        </section>

        {!pet.available ? (
          <div className="alert alert-error">This listing already has an active order.</div>
        ) : pet.purpose !== 'sale' || pet.price <= 0 ? (
          <div className="alert alert-error">Only paid sale listings can be checked out.</div>
        ) : (
          <section className="checkout-card">
            <h2>Checkout</h2>
            <p className="checkout-note">
              Prices are in {pet.country === 'PK' ? 'PKR' : 'INR'}. Choose Cash on Delivery or a simulated JazzCash test checkout.
            </p>
            <form onSubmit={placeOrder}>
                <div className="form-grid">
                  <label className="field">
                    <span>Your name</span>
                    <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)}
                      required minLength="2" />
                  </label>
                  <label className="field">
                    <span>Contact number</span>
                    <input value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)}
                      required minLength="7" maxLength="24" />
                  </label>
                  <label className="field field-wide">
                    <span>Delivery or pickup address</span>
                    <textarea value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)}
                      required minLength="8" rows="3" />
                  </label>
                  <label className="field">
                    <span>Launch offer code</span>
                    <input value={couponCode} onChange={(e) => setCouponCode(e.target.value)}
                      placeholder="PETBAZAAR10" autoCapitalize="characters" />
                  </label>
                </div>
                <fieldset className="payment-options">
                  <legend>Payment method</legend>
                  <label>
                    <input
                      type="radio"
                      name="payment-method"
                      value="cod"
                      checked={paymentMethod === 'cod'}
                      onChange={() => setPaymentMethod('cod')}
                    />
                    Cash on Delivery
                  </label>
                  {checkoutConfig?.online_enabled && (
                    <label>
                      <input
                        type="radio"
                        name="payment-method"
                        value="jazzcash"
                        checked={paymentMethod === 'jazzcash'}
                        onChange={() => setPaymentMethod('jazzcash')}
                      />
                      JazzCash (Test mode)
                    </label>
                  )}
                  {checkoutConfig?.online_enabled && (
                    <p className="checkout-note">Simulated test only; no real payment is processed.</p>
                  )}
                </fieldset>
                {checkoutConfigError && (
                  <p className="checkout-note">
                    Could not load online payment options: {checkoutConfigError} Cash on Delivery remains available.
                  </p>
                )}
                {checkoutError && <div className="alert alert-error">{checkoutError}</div>}
                <button className="btn btn-accent btn-lg" type="submit" disabled={busy || !pet.available}>
                  {busy
                    ? 'Please wait...'
                    : paymentMethod === 'jazzcash'
                      ? 'Continue to JazzCash test checkout'
                      : 'Place COD order'}
                </button>
            </form>
          </section>
        )}
      </>
    </div>
  )
}

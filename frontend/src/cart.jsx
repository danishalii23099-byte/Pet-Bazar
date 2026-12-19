import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useAuth } from './auth.jsx'

const CartContext = createContext(null)
const cartKey = (userId) => `pb_cart_${userId}`

export function CartProvider({ children }) {
  const { user } = useAuth()
  const [storedCart, setStoredCart] = useState({ userId: null, listingId: null })
  const isCustomer = user?.role === 'customer'

  useEffect(() => {
    if (!isCustomer) {
      setStoredCart({ userId: null, listingId: null })
      return
    }

    const saved = localStorage.getItem(cartKey(user.id))
    const listingId = saved ? Number(saved) : null
    setStoredCart({
      userId: user.id,
      listingId: Number.isInteger(listingId) && listingId > 0 ? listingId : null,
    })
  }, [isCustomer, user?.id])

  const addToCart = useCallback((listingId) => {
    if (!isCustomer) return
    localStorage.setItem(cartKey(user.id), String(listingId))
    setStoredCart({ userId: user.id, listingId })
  }, [isCustomer, user?.id])

  const removeFromCart = useCallback(() => {
    if (!isCustomer) return
    localStorage.removeItem(cartKey(user.id))
    setStoredCart({ userId: user.id, listingId: null })
  }, [isCustomer, user?.id])

  const listingId = isCustomer && storedCart.userId === user.id
    ? storedCart.listingId
    : null
  const value = useMemo(
    () => ({ listingId, addToCart, removeFromCart }),
    [listingId, addToCart, removeFromCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  return useContext(CartContext)
}

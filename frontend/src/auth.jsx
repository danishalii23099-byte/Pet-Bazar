import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { apiLogin, apiRegister, fetchMe, fetchFavorites, getToken, setToken } from './api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(true)
  const [favIds, setFavIds] = useState(new Set())

  // Restore session from the stored token on first load
  useEffect(() => {
    if (!getToken()) {
      setBooting(false)
      return
    }
    fetchMe()
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setBooting(false))
  }, [])

  const refreshFavorites = useCallback(() => {
    if (!getToken()) {
      setFavIds(new Set())
      return
    }
    fetchFavorites()
      .then((d) => setFavIds(new Set(d.ids)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshFavorites()
  }, [user, refreshFavorites])

  const login = useCallback(async (email, password) => {
    const d = await apiLogin(email, password)
    setToken(d.token)
    setUser(d.user)
    return d.user
  }, [])

  const register = useCallback(async (payload) => {
    const d = await apiRegister(payload)
    setToken(d.token)
    setUser(d.user)
    return d.user
  }, [])

  const logout = useCallback(() => {
    setToken(null)
    setUser(null)
    setFavIds(new Set())
  }, [])

  const toggleFavorite = useCallback(async (petId) => {
    const d = await toggleFavoriteApi(petId)
    setFavIds((prev) => {
      const next = new Set(prev)
      if (d.favorited) next.add(petId)
      else next.delete(petId)
      return next
    })
    return d.favorited
  }, [])

  const value = useMemo(
    () => ({
      user,
      booting,
      favIds,
      isSeller: user?.role === 'seller' || user?.role === 'admin',
      isAdmin: user?.role === 'admin',
      login,
      register,
      logout,
      toggleFavorite,
      refreshFavorites,
    }),
    [user, booting, favIds, login, register, logout, toggleFavorite, refreshFavorites],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  return useContext(AuthContext)
}

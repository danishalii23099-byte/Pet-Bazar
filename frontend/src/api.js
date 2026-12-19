// Thin client for the PetBazaar Flask REST API.
const API = '/api'
const TOKEN_KEY = 'pb_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)

export function authHeaders(extra = {}) {
  const token = getToken()
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { ...authHeaders(options.headers) },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`)
  }
  return data
}

export function fetchPets(params = {}) {
  const qs = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined) qs.set(k, v)
  })
  return request(`${API}/pets?${qs.toString()}`)
}

export const fetchMeta = () => request(`${API}/meta`)
export const fetchPet = (id) => request(`${API}/pets/${id}`)
const PET_PHOTO_FALLBACKS = {
  dog: '/pets/dog-1.jpg',
  cat: '/pets/cat-1.jpg',
  bird: '/pets/bird-1.jpg',
  fish: '/pets/fish-1.jpg',
  'small-pet': '/pets/rabbit-1.jpg',
  reptile: '/pets/snake-1.jpg',
}

export const petPhotoFallback = (category) =>
  PET_PHOTO_FALLBACKS[category] || '/pets/default-pet.svg'

export const petPhotoSource = (pet) =>
  pet.image && pet.image !== '/pets/default-pet.svg'
    ? pet.image
    : petPhotoFallback(pet.category)

export function createOrder(payload) {
  return request(`${API}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export const fetchCheckoutConfig = () => request(`${API}/checkout/config`)

export function completeTestPayment(orderId) {
  return request(`${API}/orders/${orderId}/test-payment`, { method: 'POST' })
}

export function createPet(payload) {
  return request(`${API}/pets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function updatePet(id, payload) {
  return request(`${API}/pets/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export function deletePet(id) {
  return request(`${API}/pets/${id}`, { method: 'DELETE' })
}

// ---- auth ----
export function apiLogin(email, password) {
  return request(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
}

export function apiRegister(payload) {
  return request(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export const fetchMe = () => request(`${API}/auth/me`)
export const fetchFavorites = () => request(`${API}/favorites`)
export const toggleFavoriteApi = (petId) =>
  request(`${API}/favorites/${petId}`, { method: 'POST' })

// ---- admin ----
export const fetchAdminStats = () => request(`${API}/admin/stats`)
export const fetchAdminUsers = () => request(`${API}/admin/users`)
export const deleteAdminUser = (id) => request(`${API}/admin/users/${id}`, { method: 'DELETE' })

export const money = (n, country = 'IN') =>
  new Intl.NumberFormat(country === 'PK' ? 'en-PK' : 'en-IN', {
    style: 'currency',
    currency: country === 'PK' ? 'PKR' : 'INR',
    maximumFractionDigits: 0,
  }).format(n)

export const inr = (n) => money(n, 'IN')

export function ageLabel(months) {
  if (months < 1) return 'Newborn'
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`
  const y = Math.floor(months / 12)
  const m = months % 12
  return `${y} yr${m ? ` ${m} mo` : ''}`
}

export const CATEGORY_LABELS = {
  dog: 'Dogs',
  cat: 'Cats',
  bird: 'Birds',
  fish: 'Fish',
  'small-pet': 'Small Pets',
  reptile: 'Reptiles',
}

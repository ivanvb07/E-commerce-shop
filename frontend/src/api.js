const API = import.meta.env.VITE_API_URL || "http://localhost:8000"

export const login = async (email, password) => {
  const res = await fetch(`${API}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  })
  if (!res.ok) throw new Error((await res.json()).detail || "Erreur login")
  return res.json()
}

export const register = async (payload) => {
  const res = await fetch(`${API}/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  })
  if (!res.ok) throw new Error((await res.json()).detail || "Erreur register")
  return res.json()
}

export const listProducts = async () => {
  const res = await fetch(`${API}/products`)
  return res.json()
}

const authHeader = (token) => ({ Authorization: token })

export const viewCart = async (token) => {
  const res = await fetch(`${API}/cart`, { headers: { ...authHeader(token) } })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const addToCart = async (token, product_id, qty=1) => {
  const res = await fetch(`${API}/cart/add`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader(token) },
    body: JSON.stringify({ product_id, qty })
  })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const removeFromCart = async (token, product_id, qty=1) => {
  const res = await fetch(`${API}/cart/remove`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader(token) },
    body: JSON.stringify({ product_id, qty })
  })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const checkout = async (token) => {
  const res = await fetch(`${API}/checkout`, {
    method: "POST",
    headers: { ...authHeader(token) }
  })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const pay = async (token, order_id, card) => {
  const res = await fetch(`${API}/orders/${order_id}/pay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeader(token) },
    body: JSON.stringify(card)
  })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const myOrders = async (token) => {
  const res = await fetch(`${API}/orders/mine`, { headers: { ...authHeader(token) } })
  if (!res.ok) throw new Error((await res.json()).detail)
  return res.json()
}

export const logout = async (token) => {
  const res = await fetch(`${API}/auth/logout`, {
    method: "POST",
    headers: { token }   // le backend lit ce header
  })
  if (!res.ok) throw new Error((await res.json()).detail || "Erreur logout")
  return res.json()
}


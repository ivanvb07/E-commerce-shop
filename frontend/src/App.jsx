import React, { useEffect, useState } from "react"
import "./style.css"
import { listProducts, login, logout, viewCart, addToCart, removeFromCart, checkout, pay, myOrders } from "./api"

export default function App() {
  const [products, setProducts] = useState([])
  const [token, setToken] = useState(null)
  const [user, setUser] = useState(null)
  const [cart, setCart] = useState({ items: [], total_cents: 0 })
  const [orders, setOrders] = useState([])
  const [status, setStatus] = useState("")

  useEffect(() => { listProducts().then(setProducts) }, [])
  useEffect(() => { if (token) refreshCart() }, [token])

  async function doLogin(email, password) {
    try {
      const res = await login(email, password)
      setToken(res.token); setUser(res.user); setStatus("Connexion réussie ✓")
    } catch (e) { setStatus(e.message) }
  }

  async function handleLogout() {
  try {
    await logout(token)
  } catch(e) { console.warn(e) }
  setToken(null)
  setUser(null)
  setCart({ items: [], total_cents: 0 })
  setOrders([])
  setStatus("Déconnexion réussie.")
}

  async function refreshCart() { setCart(await viewCart(token)) }
  async function add(p){ await addToCart(token,p.id,1); refreshCart() }
  async function remove(p){ await removeFromCart(token,p.id,1); refreshCart() }
  async function doCheckout(){
    const res = await checkout(token)
    setStatus(`Commande ${res.order_id} créée (${(res.total_cents/100).toFixed(2)}€).`)
    const payRes = await pay(token, res.order_id, { card_number:"4242424242424242", exp_month:12, exp_year:2030, cvc:"123" })
    setStatus(s=>s+` Paiement OK (${payRes.provider_ref}).`); setCart({items:[], total_cents:0})
    setOrders(await myOrders(token))
  }

  return (
    <div>
      <nav className="nav">
        <div className="brand"><div className="logo" /><div>Ivan's Shop</div></div>
      </nav>

      <div className="container">
        <section className="hero">
          <div className="row">
            <div>
              <h1>Votre boutique moderne</h1>
              <p>Bienvenue dans notre boutique en ligne, où vous pouvez explorer notre catalogue, gérer votre panier, effectuer des paiements et suivre vos commandes.</p>
            </div>
            <div className="spacer" />
            {!token ? <LoginCard onLogin={doLogin} defaultEmail="client@shop.test" /> : (
              <div className="panel" style={{ minWidth: 280 }}>
                <div className="row" style={{ alignItems:"baseline" }}>
                  <div><div className="badge">Connecté</div></div>
                  <div className="spacer" /><strong>{user.first_name}</strong>
                </div>
                <div style={{ marginTop:8, color:"var(--muted)" }}>{user.email}</div>
                <button className="btn ghost" style={{ marginTop: 12 }} onClick={handleLogout}>Se déconnecter</button>
              </div>
            )}
          </div>
        </section>

        <section style={{ marginTop:22 }}>
          <div className="row" style={{ marginBottom:10 }}>
            <h2 style={{ margin:0 }}>Catalogue</h2><div className="spacer" />
          </div>
          <div className="grid">
            {products.map(p => (
              <article key={p.id} className="card">
                <h3 style={{ marginTop:0 }}>{p.name}</h3>
                <p>{p.description}</p>
                <div className="row">
                  <div className="price">{(p.price_cents/100).toFixed(2)} €</div>
                  <div className="spacer" />
                  {token ? <button className="btn" onClick={() => add(p)}>Ajouter</button> : <span className="kbd">Se connecter</span>}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section style={{ marginTop:22 }}>
          <div className="row" style={{ marginBottom:10 }}>
            <h2 style={{ margin:0 }}>Panier</h2><div className="spacer" />
          </div>
          <div className="panel">
            {token ? (
              <div>
                {cart.items.length === 0 ? <p className="status">Votre panier est vide.</p> : (
                  <ul className="list">
                    {cart.items.map(it => (
                      <li key={it.product.id}>
                        <div>
                          <strong>{it.product.name}</strong>
                          <div className="status">{(it.product.price_cents/100).toFixed(2)} €</div>
                        </div>
                        <div className="row">
                          <button className="btn ghost" onClick={() => remove(it.product)}>-</button>
                          <div style={{ minWidth:36, textAlign:"center" }}>{it.quantity}</div>
                          <button className="btn" onClick={() => add(it.product)}>+</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="total"><div>Total</div><div>{(cart.total_cents/100).toFixed(2)} €</div></div>
                <div className="row" style={{ marginTop:12 }}>
                  <div className="spacer" />
                  <button className="btn" disabled={cart.items.length===0} onClick={doCheckout}>Passer commande & payer</button>
                </div>
              </div>
            ) : <p className="status">Connectez-vous pour utiliser le panier.</p>}
          </div>
        </section>

        <section style={{ marginTop:22, marginBottom:8 }}>
          <div className="row" style={{ marginBottom:10 }}>
            <h2 style={{ margin:0 }}>Mes commandes</h2><div className="spacer" />
          </div>
          {token ? <Orders token={token} orders={orders} setOrders={setOrders} /> : <p className="status">—</p>}
          <div className="status">{status}</div>
        </section>
      </div>
    </div>
  )
}

function LoginCard({ onLogin, defaultEmail="" }) {
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState("secret")
  return (
    <form className="panel" onSubmit={e => { e.preventDefault(); onLogin(email, password) }} style={{ display:"grid", gap:10, minWidth: 280 }}>
      <div style={{ fontWeight:700 }}>Se connecter</div>
      <input className="input" placeholder="email" value={email} onChange={e=>setEmail(e.target.value)} />
      <input className="input" placeholder="mot de passe" type="password" value={password} onChange={e=>setPassword(e.target.value)} />
      <button className="btn">Connexion</button>
    </form>
  )
}

function Orders({ token, orders, setOrders }) {
  useEffect(() => { (async () => { setOrders(await myOrders(token)) })() }, [token])
  if (!orders || orders.length === 0) return <div className="panel status">Aucune commande pour le moment.</div>
  return (
    <div className="grid">
      {orders.map(o => (
        <div key={o.id} className="card">
          <div className="row" style={{ alignItems:"baseline" }}>
            <div className="badge">{o.status}</div>
            <div className="spacer" />
            <div style={{ color:"var(--muted)" }}>{new Date(o.created_at*1000).toLocaleString()}</div>
          </div>
          <div className="total" style={{ marginTop:10 }}>
            <span>Total</span><span>{(o.total_cents/100).toFixed(2)} €</span>
          </div>
          {o.delivery && <div className="status" style={{ marginTop:6 }}>Tracking: {o.delivery.tracking_number}</div>}
        </div>
      ))}
    </div>
  )
}

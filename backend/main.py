
from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List, Dict
import uuid
from domain import (
    UserRepository, ProductRepository, CartRepository, OrderRepository, InvoiceRepository, PaymentRepository, ThreadRepository,
    SessionManager, AuthService, CatalogService, CartService, BillingService, DeliveryService, PaymentGateway, OrderService, CustomerService,
    OrderStatus
)

app = FastAPI(title="E-Commerce Service")

# CORS (React dev server on 5173 by default)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ----- Wire repositories & services (in-memory) -----
users = UserRepository()
products = ProductRepository()
carts = CartRepository()
orders = OrderRepository()
invoices = InvoiceRepository()
payments = PaymentRepository()
threads = ThreadRepository()
sessions = SessionManager()

auth = AuthService(users, sessions)
catalog = CatalogService(products)
cart_svc = CartService(carts, products)
billing = BillingService(invoices)
delivery_svc = DeliveryService()
gateway = PaymentGateway()
order_svc = OrderService(orders, products, carts, payments, invoices, billing, delivery_svc, gateway, users)
cs = CustomerService(threads, users)

# Seed data: admin, demo client, and some products
admin = auth.register("admin@shop.test", "admin", "Admin", "Root", "1 Rue du BO", is_admin=True)
client = auth.register("client@shop.test", "secret", "Ivan", "VB", "42 Avenue des Champs")

from domain import Product
products.add(Product(id=str(uuid.uuid4()), name="T-Shirt blanc", description="Manches courtes, idéal pour l'été", price_cents=1999, stock_qty=100))
products.add(Product(id=str(uuid.uuid4()), name="Sweat noir", description="Doté d'une capuche, parfait en hiver", price_cents=4999, stock_qty=50))
products.add(Product(id=str(uuid.uuid4()), name="Casquette rouge", description="Légère et confortable", price_cents=799, stock_qty=50))

# ----- Schemas -----
class RegisterIn(BaseModel):
    email: str
    password: str
    first_name: str
    last_name: str
    address: str

class LoginIn(BaseModel):
    email: str
    password: str

class ProductOut(BaseModel):
    id: str
    name: str
    description: str
    price_cents: int
    stock_qty: int
    active: bool

class CartAddIn(BaseModel):
    product_id: str
    qty: int = 1

class CheckoutOut(BaseModel):
    order_id: str
    status: str
    total_cents: int

class PayIn(BaseModel):
    card_number: str
    exp_month: int
    exp_year: int
    cvc: str

class MessageIn(BaseModel):
    body: str

def current_user_id(authorization: Optional[str] = Header(default=None)):
    if not authorization:
        raise HTTPException(401, "Authentification requise.")
    user_id = sessions.get_user_id(authorization)
    if not user_id:
        raise HTTPException(401, "Session invalide.")
    return user_id

def current_admin_id(user_id: str = Depends(current_user_id)):
    u = users.get(user_id)
    if not u or not u.is_admin:
        raise HTTPException(403, "Admin requis.")
    return user_id

# ----- Auth -----
@app.post("/auth/register")
def register(payload: RegisterIn):
    try:
        u = auth.register(payload.email, payload.password, payload.first_name, payload.last_name, payload.address)
        return {"ok": True, "user": users.get(u.id).to_public()}
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/auth/login")
def login(payload: LoginIn):
    try:
        token = auth.login(payload.email, payload.password)
        return {"ok": True, "token": token, "user": users.get(sessions.get_user_id(token)).to_public()}
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/auth/logout")
def logout(token: Optional[str] = Header(default=None)):
    if not token:
        raise HTTPException(400, "Header 'token' manquant.")
    auth.logout(token)
    return {"ok": True}

# ----- Catalog -----
@app.get("/products", response_model=List[ProductOut])
def list_products():
    return [ProductOut(**p.__dict__) for p in catalog.list_products()]

# ----- Cart -----
@app.get("/cart")
def view_cart(user_id: str = Depends(current_user_id)):
    c = cart_svc.view_cart(user_id)
    # expand with product info
    items = []
    for it in c.items.values():
        p = products.get(it.product_id)
        if p:
            items.append({
                "product": ProductOut(**p.__dict__),
                "quantity": it.quantity
            })
    return {"items": items, "total_cents": cart_svc.cart_total(user_id)}

@app.post("/cart/add")
def add_to_cart(payload: CartAddIn, user_id: str = Depends(current_user_id)):
    try:
        cart_svc.add_to_cart(user_id, payload.product_id, payload.qty)
        return {"ok": True}
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/cart/remove")
def remove_from_cart(payload: CartAddIn, user_id: str = Depends(current_user_id)):
    cart_svc.remove_from_cart(user_id, payload.product_id, payload.qty)
    return {"ok": True}

# ----- Checkout/Orders -----
@app.post("/checkout", response_model=CheckoutOut)
def checkout(user_id: str = Depends(current_user_id)):
    try:
        order = order_svc.checkout(user_id)
        return CheckoutOut(order_id=order.id, status=order.status.name, total_cents=order.total_cents())
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.post("/orders/{order_id}/pay")
def pay(order_id: str, payload: PayIn, user_id: str = Depends(current_user_id)):
    try:
        order = orders.get(order_id)
        if not order or order.user_id != user_id:
            raise HTTPException(404, "Commande introuvable.")
        payment = order_svc.pay_by_card(order_id, payload.card_number, payload.exp_month, payload.exp_year, payload.cvc)
        return {"ok": True, "payment_id": payment.id, "provider_ref": payment.provider_ref}
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.get("/orders/mine")
def my_orders(user_id: str = Depends(current_user_id)):
    return [
        {
            "id": o.id,
            "status": o.status.name,
            "total_cents": o.total_cents(),
            "created_at": o.created_at,
            "invoice_id": o.invoice_id,
            "delivery": o.delivery.__dict__ if o.delivery else None
        }
        for o in order_svc.view_orders(user_id)
    ]

# ----- Customer Service -----
@app.post("/support/threads")
def open_thread(subject: str, order_id: Optional[str] = None, user_id: str = Depends(current_user_id)):
    th = cs.open_thread(user_id, subject, order_id)
    return {"id": th.id, "subject": th.subject}

@app.post("/support/threads/{thread_id}/messages")
def post_message(thread_id: str, msg: MessageIn, user_id: str = Depends(current_user_id)):
    try:
        m = cs.post_message(thread_id, user_id, msg.body)
        return {"id": m.id}
    except ValueError as e:
        raise HTTPException(400, str(e))

@app.get("/support/threads/mine")
def my_threads(user_id: str = Depends(current_user_id)):
    return [
        {
            "id": t.id,
            "subject": t.subject,
            "closed": t.closed,
            "messages": [m.__dict__ for m in t.messages]
        } for t in threads.list_by_user(user_id)
    ]

# ----- Admin -----
@app.post("/admin/orders/{order_id}/validate")
def validate_order(order_id: str, admin_id: str = Depends(current_admin_id)):
    try:
        o = order_svc.backoffice_validate_order(admin_id, order_id)
        return {"id": o.id, "status": o.status.name}
    except Exception as e:
        raise HTTPException(400, str(e))

@app.post("/admin/orders/{order_id}/ship")
def ship_order(order_id: str, admin_id: str = Depends(current_admin_id)):
    try:
        o = order_svc.backoffice_ship_order(admin_id, order_id)
        return {"id": o.id, "status": o.status.name, "tracking": o.delivery.tracking_number if o.delivery else None}
    except Exception as e:
        raise HTTPException(400, str(e))

@app.post("/admin/orders/{order_id}/delivered")
def mark_delivered(order_id: str, admin_id: str = Depends(current_admin_id)):
    try:
        o = order_svc.backoffice_mark_delivered(admin_id, order_id)
        return {"id": o.id, "status": o.status.name}
    except Exception as e:
        raise HTTPException(400, str(e))

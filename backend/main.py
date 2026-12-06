import hashlib
import json
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String, and_, func, inspect, or_, text
from sqlalchemy.orm import Session, mapped_column

from backend import marketplace
# Shared auth/database pieces live in backend.core; they are imported here so existing
# imports such as `from backend.main import SessionLocal` keep working.
from backend.core import (  # noqa: F401
    DATABASE_URL,
    DEMO_MODE,
    Base,
    SessionLocal,
    User,
    UserSession,
    admin_user,
    current_user,
    engine,
    get_db,
    hash_password,
    issue_session,
    resolve_user,
    user_payload,
    verify_password,
)


AI_API_URL = os.getenv("AI_API_URL", "").strip()
AI_API_KEY = os.getenv("AI_API_KEY", "").strip()
AI_MODEL = os.getenv("AI_MODEL", "").strip()
SHIPMENT_STEPS = ["Not dispatched", "Processing", "Picked up", "In transit", "Delivered"]


class Verification(Base):
    __tablename__ = "verifications"

    id = mapped_column(Integer, primary_key=True)
    user_id = mapped_column(ForeignKey("users.id"), nullable=False)
    document_name = mapped_column(String(180), nullable=False)
    status = mapped_column(String(24), default="Pending", nullable=False)
    submitted_at = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class Order(Base):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint(f"quantity >= {marketplace.WHOLESALE_MIN_QUANTITY}", name="ck_orders_moq"),
        CheckConstraint("unit_price > 0", name="ck_orders_price"),
    )

    id = mapped_column(Integer, primary_key=True)
    buyer_id = mapped_column(ForeignKey("users.id"), nullable=False)
    artisan_id = mapped_column(ForeignKey("users.id"), nullable=True)
    product_id = mapped_column(ForeignKey("products.id"), nullable=True)
    product = mapped_column(String(180), nullable=False)  # product name at the time of ordering
    delivery_address = mapped_column(String(300), default="", nullable=False)
    buyer_phone = mapped_column(String(40), default="", nullable=False)
    notes = mapped_column(String(1000), default="", nullable=False)
    quantity = mapped_column(Integer, nullable=False)
    unit_price = mapped_column(Integer, nullable=False)  # catalogue price at the time of ordering
    subtotal = mapped_column(Integer, nullable=False)
    delivery_charge = mapped_column(Integer, nullable=False)
    advance_amount = mapped_column(Integer, nullable=False)
    balance_amount = mapped_column(Integer, nullable=False)
    zone = mapped_column(String(60), nullable=False)
    status = mapped_column(String(40), default="Awaiting artisan", nullable=False)
    payment_status = mapped_column(String(40), default="Advance pending", nullable=False)
    delivery_status = mapped_column(String(40), default="Not dispatched", nullable=False)
    created_at = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class Payment(Base):
    __tablename__ = "payments"

    id = mapped_column(Integer, primary_key=True)
    order_id = mapped_column(ForeignKey("orders.id"), nullable=False)
    amount = mapped_column(Integer, nullable=False)
    kind = mapped_column(String(16), default="advance", nullable=False)  # advance or balance
    method = mapped_column(String(40), nullable=False)
    status = mapped_column(String(24), nullable=False)
    reference = mapped_column(String(80), unique=True, nullable=False)
    created_at = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class Shipment(Base):
    __tablename__ = "shipments"

    id = mapped_column(Integer, primary_key=True)
    order_id = mapped_column(ForeignKey("orders.id"), unique=True, nullable=False)
    carrier = mapped_column(String(80), default="ShilpoShikha Logistics", nullable=False)
    tracking_code = mapped_column(String(80), unique=True, nullable=False)
    status = mapped_column(String(40), default="Not dispatched", nullable=False)
    updated_at = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class RegisterRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=190)
    password: str = Field(min_length=8, max_length=128)
    role: Literal["learner", "artisan", "buyer"]
    phone: str = ""
    location: str = ""


class LoginRequest(BaseModel):
    email: str
    password: str


class VerificationRequest(BaseModel):
    document_name: str = Field(min_length=2, max_length=180)


class VerificationDecision(BaseModel):
    status: Literal["Approved", "Rejected"]


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    topic: str = "Handcraft basics"
    locale: Literal["bn", "en"] = "bn"


class FeedbackRequest(BaseModel):
    project: str = Field(min_length=8, max_length=3000)


class OrderRequest(BaseModel):
    product_id: int
    quantity: int = Field(ge=marketplace.WHOLESALE_MIN_QUANTITY, le=100000)
    zone: Literal["Dhaka", "Chattogram", "Other district"] = "Dhaka"
    delivery_address: str = Field(default="", max_length=300)
    buyer_phone: str = Field(default="", max_length=40)
    notes: str = Field(default="", max_length=1000)


class PaymentRequest(BaseModel):
    kind: Literal["advance", "balance"] = "advance"
    method: Literal["bKash", "Nagad", "Rocket", "Bank"] = "bKash"


class AccountUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=120)


class DemoLoginRequest(BaseModel):
    user_id: int


class ShipmentUpdate(BaseModel):
    status: Literal["Processing", "Picked up", "In transit", "Delivered"]
    carrier: str = Field(default="ShilpoShikha Logistics", min_length=2, max_length=80)


def calculate_order(quantity: int, unit_price: int, zone: str) -> dict[str, int]:
    if quantity < 1 or unit_price < 1:
        raise ValueError("Quantity and unit price must be positive.")
    base_delivery = {"Dhaka": 120, "Chattogram": 220, "Other district": 300}
    if zone not in base_delivery:
        raise ValueError("Choose a supported delivery zone.")
    subtotal = quantity * unit_price
    delivery_charge = base_delivery[zone] + quantity * 15
    advance_amount = (subtotal + 1) // 2
    return {
        "subtotal": subtotal,
        "delivery_charge": delivery_charge,
        "advance_amount": advance_amount,
        "balance_amount": subtotal - advance_amount,
        "total_amount": subtotal + delivery_charge,
    }


def ai_completion(messages: list[dict[str, str]], json_mode: bool = False) -> str:
    if not AI_API_URL or not AI_API_KEY or not AI_MODEL:
        raise HTTPException(status_code=503, detail="AI provider is not configured.")
    payload = {"model": AI_MODEL, "messages": messages}
    if json_mode:
        payload["response_format"] = {"type": "json_object"}
    request = Request(
        AI_API_URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {AI_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            result = json.loads(response.read())
        content = result["choices"][0]["message"]["content"]
    except HTTPError as error:
        raise HTTPException(status_code=502, detail="AI provider request failed.") from error
    except (URLError, TimeoutError) as error:
        raise HTTPException(status_code=502, detail="AI provider is unreachable.") from error
    except (KeyError, IndexError, TypeError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=502, detail="AI provider returned an invalid response.") from error
    if not isinstance(content, str) or not content.strip():
        raise HTTPException(status_code=502, detail="AI provider returned an empty response.")
    return content.strip()


def order_payload(order: Order, db: Session) -> dict:
    buyer = db.get(User, order.buyer_id)
    artisan = db.get(User, order.artisan_id) if order.artisan_id else None
    shipment = db.query(Shipment).filter_by(order_id=order.id).first()
    product = db.get(marketplace.Product, order.product_id) if order.product_id else None
    image = None
    if product:
        image = db.query(marketplace.ProductImage).filter_by(product_id=product.id).order_by(marketplace.ProductImage.is_primary.desc(), marketplace.ProductImage.id).first()
    created = order.created_at
    estimated = (created + timedelta(days=product.production_days + 3)).date().isoformat() if product and created else None
    payments = db.query(Payment).filter_by(order_id=order.id).order_by(Payment.id).all()
    return {
        "id": order.id,
        "buyer_id": order.buyer_id,
        "buyer": buyer.name if buyer else "Unknown buyer",
        "artisan_id": order.artisan_id,
        "artisan": artisan.name if artisan else "Unassigned",
        "product_id": order.product_id,
        "product": order.product,
        "product_image": marketplace.upload_url("products", image.file_name) if image else None,
        "category_slug": (db.get(marketplace.ProductCategory, product.category_id).slug if product else None),
        "buyer_phone": order.buyer_phone,
        "delivery_address": order.delivery_address,
        "notes": order.notes,
        "estimated_delivery": estimated,
        "payments": [
            {"kind": payment.kind, "amount": payment.amount, "method": payment.method, "reference": payment.reference, "created_at": payment.created_at.isoformat() if payment.created_at else None}
            for payment in payments
        ],
        "quantity": order.quantity,
        "unit_price": order.unit_price,
        "subtotal": order.subtotal,
        "delivery_charge": order.delivery_charge,
        "advance_amount": order.advance_amount,
        "balance_amount": order.balance_amount,
        "total_amount": order.subtotal + order.delivery_charge,
        "zone": order.zone,
        "status": order.status,
        "payment_status": order.payment_status,
        "delivery_status": shipment.status if shipment else order.delivery_status,
        "tracking_code": shipment.tracking_code if shipment else None,
        "carrier": shipment.carrier if shipment else None,
        "created_at": order.created_at.isoformat() if order.created_at else None,
    }


UPGRADE_COLUMNS = {
    "orders": [
        ("product_id", "INTEGER NULL"),
        ("delivery_address", "VARCHAR(300) NOT NULL DEFAULT ''"),
        ("buyer_phone", "VARCHAR(40) NOT NULL DEFAULT ''"),
        ("notes", "VARCHAR(1000) NOT NULL DEFAULT ''"),
    ],
    "payments": [("kind", "VARCHAR(16) NOT NULL DEFAULT 'advance'")],
    "products": [
        ("name_en", "VARCHAR(160) NOT NULL DEFAULT ''"),
        ("dimensions", "VARCHAR(120) NOT NULL DEFAULT ''"),
        ("production_days", "INTEGER NOT NULL DEFAULT 7"),
    ],
    "product_categories": [("slug", "VARCHAR(40) NULL")],
    "artisan_profiles": [("capacity_note", "VARCHAR(120) NOT NULL DEFAULT ''")],
    "product_pricing": [("labour_hours", "FLOAT NULL"), ("hourly_wage", "INTEGER NULL")],
}


def add_missing_columns(bind=engine) -> None:
    """Additive upgrade for databases created by an earlier version (create_all never alters tables)."""
    inspector = inspect(bind)
    tables = set(inspector.get_table_names())
    for table, columns in UPGRADE_COLUMNS.items():
        if table not in tables:
            continue
        existing = {column["name"] for column in inspector.get_columns(table)}
        for name, ddl in columns:
            if name not in existing:
                with bind.begin() as connection:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}"))


MYSQL_CHARSET = "utf8mb4"
MYSQL_COLLATION = "utf8mb4_unicode_ci"


def use_utf8mb4(bind=engine) -> None:
    """MySQL/MariaDB: every table stores Bangla, so tables are created as utf8mb4 whatever the database
    default is, and tables an earlier run created in another character set (e.g. latin1) are converted."""
    for table in Base.metadata.tables.values():
        table.dialect_options["mysql"]["charset"] = MYSQL_CHARSET
        table.dialect_options["mysql"]["collate"] = MYSQL_COLLATION
    if bind.dialect.name not in ("mysql", "mariadb"):
        return
    with bind.connect() as connection:
        rows = connection.execute(
            text("SELECT table_name, table_collation FROM information_schema.tables WHERE table_schema = DATABASE()")
        ).all()
    for table_name, collation in rows:
        if table_name in Base.metadata.tables and not (collation or "").startswith(MYSQL_CHARSET):
            with bind.begin() as connection:
                connection.execute(text(f"ALTER TABLE `{table_name}` CONVERT TO CHARACTER SET {MYSQL_CHARSET} COLLATE {MYSQL_COLLATION}"))


def init_db(bind=engine) -> None:
    use_utf8mb4(bind)
    Base.metadata.create_all(bind=bind)
    use_utf8mb4(bind)  # converts tables that existed before this run
    add_missing_columns(bind)
    marketplace.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    with Session(bind=bind) as db:
        marketplace.seed_categories(db)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(title="ShilpoShikha API", version="0.2.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173", "http://127.0.0.1:3000", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(marketplace.router)
marketplace.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/uploads", StaticFiles(directory=marketplace.UPLOAD_DIR), name="uploads")


@app.get("/api/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "mode": "demo" if DEMO_MODE else "production", "ai_available": bool(AI_API_URL and AI_API_KEY and AI_MODEL)}


@app.post("/api/auth/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(func.lower(User.email) == payload.email.lower()).first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    user = User(
        name=payload.name,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        phone=payload.phone,
        location=payload.location,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = issue_session(db, user)
    return {"user": user_payload(user), "access_token": token, "token_type": "bearer", "demo": DEMO_MODE}


@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(func.lower(User.email) == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.")
    token = issue_session(db, user)
    return {"user": user_payload(user), "access_token": token, "token_type": "bearer", "demo": DEMO_MODE}


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None), db: Session = Depends(get_db), _user: User = Depends(current_user)):
    token = authorization.partition(" ")[2] if authorization else ""
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    session = db.query(UserSession).filter_by(token_hash=token_hash).first()
    if session:
        db.delete(session)
        db.commit()
    return {"status": "ok"}


@app.get("/api/auth/me")
def me(user: User = Depends(current_user)):
    return user_payload(user)


@app.patch("/api/auth/me")
def update_me(payload: AccountUpdate, db: Session = Depends(get_db), user: User = Depends(current_user)):
    user.name = payload.name.strip()
    user.phone = payload.phone.strip()
    user.location = payload.location.strip()
    db.commit()
    return user_payload(user)


DEMO_EMAIL_DOMAIN = "@demo.shilposhikha.local"


def demo_users(db: Session) -> list[User]:
    return db.query(User).filter(User.email.like(f"%{DEMO_EMAIL_DOMAIN}")).order_by(User.id).all()


@app.get("/api/auth/demo-personas")
def demo_personas(db: Session = Depends(get_db)):
    """Seeded demo accounts for one-click switching; empty unless SHILPO_DEMO_MODE=true."""
    if not DEMO_MODE:
        return {"enabled": False, "personas": []}
    return {"enabled": True, "personas": [user_payload(user) for user in demo_users(db)]}


@app.post("/api/auth/demo-login")
def demo_login(payload: DemoLoginRequest, db: Session = Depends(get_db)):
    if not DEMO_MODE:
        raise HTTPException(status_code=403, detail="Demo personas are disabled.")
    user = db.get(User, payload.user_id)
    if not user or not user.email.endswith(DEMO_EMAIL_DOMAIN):
        raise HTTPException(status_code=404, detail="Demo persona not found.")
    token = issue_session(db, user)
    return {"user": user_payload(user), "access_token": token, "token_type": "bearer", "demo": True}


@app.get("/api/users")
def list_users(db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    return [user_payload(user) for user in db.query(User).order_by(User.id).all()]


def scoped_orders(db: Session, actor: User):
    query = db.query(Order)
    if actor.role == "buyer":
        return query.filter(Order.buyer_id == actor.id)
    if actor.role == "artisan":
        return query.filter(or_(Order.artisan_id == actor.id, and_(Order.artisan_id.is_(None), Order.status == "Awaiting artisan")))
    if actor.role == "admin":
        return query
    return None


@app.get("/api/dashboard")
def dashboard(db: Session = Depends(get_db), actor: User = Depends(current_user)):
    orders = scoped_orders(db, actor)
    order_ids = [row.id for row in orders.with_entities(Order.id).all()] if orders is not None else []
    payments = db.query(func.sum(Payment.amount)).filter(Payment.status == "Confirmed")
    if actor.role != "admin":
        payments = payments.filter(Payment.order_id.in_(order_ids or [-1]))
    is_admin = actor.role == "admin"
    pending_verifications = db.query(Verification).filter(Verification.status == "Pending").count() if is_admin else 0
    pending_activations = db.query(marketplace.SellerActivationRequest).filter_by(status="Pending").count() if is_admin else 0
    pending_products = db.query(marketplace.Product).filter_by(status=marketplace.PRODUCT_PENDING).count() if is_admin else 0
    return {
        "users": db.query(User).count(),
        "artisans": db.query(User).filter(User.role == "artisan").count(),
        "active_orders": orders.filter(Order.status.notin_(["Delivered", "Cancelled"])).count() if orders is not None else 0,
        "pending_verifications": pending_verifications,
        "pending_activations": pending_activations,
        "pending_products": pending_products,
        "pending_reviews": pending_verifications + pending_activations + pending_products,
        "catalogue_products": marketplace.catalogue_query(db).count(),
        "advance_collected": int(payments.scalar() or 0),
    }


@app.post("/api/users/{user_id}/verification")
def submit_verification(user_id: int, payload: VerificationRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    if actor.id != user_id and actor.role != "admin":
        raise HTTPException(status_code=403, detail="You can only submit your own verification.")
    if not db.get(User, user_id):
        raise HTTPException(status_code=404, detail="User not found.")
    if db.query(Verification).filter_by(user_id=user_id, status="Pending").first():
        raise HTTPException(status_code=409, detail="A verification request is already awaiting review.")
    verification = Verification(user_id=user_id, document_name=payload.document_name)
    db.add(verification)
    db.commit()
    db.refresh(verification)
    return {"id": verification.id, "user_id": user_id, "document_name": verification.document_name, "status": verification.status}


@app.get("/api/verifications")
def list_verifications(db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    rows = db.query(Verification).order_by(Verification.submitted_at.desc()).all()
    result = []
    for row in rows:
        user = db.get(User, row.user_id)
        result.append({
            "id": row.id,
            "user_id": row.user_id,
            "name": user.name if user else "Unknown",
            "document_name": row.document_name,
            "status": row.status,
            "submitted_at": row.submitted_at.isoformat() if row.submitted_at else None,
        })
    return result


@app.patch("/api/verifications/{verification_id}")
def decide_verification(verification_id: int, payload: VerificationDecision, db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    row = db.get(Verification, verification_id)
    if not row:
        raise HTTPException(status_code=404, detail="Verification not found.")
    if row.status != "Pending":
        raise HTTPException(status_code=409, detail="This verification has already been reviewed.")
    row.status = payload.status
    user = db.get(User, row.user_id)
    if user:
        approved_elsewhere = db.query(Verification).filter(Verification.user_id == user.id, Verification.id != row.id, Verification.status == "Approved").first()
        user.verified = payload.status == "Approved" or approved_elsewhere is not None
    db.commit()
    return {"id": row.id, "status": row.status}


@app.post("/api/ai/chat")
def ai_chat(payload: ChatRequest, _user: User = Depends(current_user)):
    language = "Bangla" if payload.locale == "bn" else "English"
    answer = ai_completion([
        {"role": "system", "content": f"You are a practical craft-learning teacher. Reply in {language}. Give concise, actionable guidance and do not claim to verify identity, safety, or prices."},
        {"role": "user", "content": f"Topic: {payload.topic}\nQuestion: {payload.message}"},
    ])
    return {"answer": answer, "simulated": False, "provider": AI_MODEL}


@app.post("/api/ai/feedback")
def project_feedback(payload: FeedbackRequest, _user: User = Depends(current_user)):
    content = ai_completion([
        {"role": "system", "content": "Review a craft project in Bangla. Return only a JSON object with integer score from 0 to 100 and arrays strengths and suggestions. Be constructive and base feedback only on the supplied description; do not imply that you saw a photograph."},
        {"role": "user", "content": payload.project},
    ], json_mode=True)
    try:
        feedback = json.loads(content)
        score = max(0, min(100, int(feedback["score"])))
        strengths = feedback["strengths"]
        suggestions = feedback["suggestions"]
        if not isinstance(strengths, list) or not isinstance(suggestions, list):
            raise TypeError("Feedback fields must be arrays.")
    except (KeyError, TypeError, ValueError, json.JSONDecodeError) as error:
        raise HTTPException(status_code=502, detail="AI provider returned invalid project feedback.") from error
    return {
        "score": score,
        "strengths": [str(item) for item in strengths[:5]],
        "suggestions": [str(item) for item in suggestions[:5]],
        "simulated": False,
        "provider": AI_MODEL,
    }


@app.get("/api/orders")
def list_orders(db: Session = Depends(get_db), actor: User = Depends(current_user)):
    query = scoped_orders(db, actor)
    if query is None:
        return []
    return [order_payload(order, db) for order in query.order_by(Order.created_at.desc()).all()]


@app.post("/api/orders")
def create_order(payload: OrderRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    if actor.role not in ("buyer", "admin"):
        raise HTTPException(status_code=403, detail="Only buyers can place orders.")
    product = marketplace.catalogue_query(db).filter(marketplace.Product.id == payload.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="This product is not available in the wholesale catalogue.")
    try:
        marketplace.validate_wholesale_quantity(payload.quantity, product.min_order_quantity, product.available_stock, product.production_capacity)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    amounts = calculate_order(payload.quantity, product.unit_price, payload.zone)
    order = Order(
        delivery_address=payload.delivery_address.strip(),
        buyer_phone=payload.buyer_phone.strip() or actor.phone or "",
        notes=payload.notes.strip(),
        buyer_id=actor.id,
        artisan_id=product.artisan_id,
        product_id=product.id,
        product=product.name[:180],
        quantity=payload.quantity,
        unit_price=product.unit_price,
        zone=payload.zone,
        **{key: amounts[key] for key in ("subtotal", "delivery_charge", "advance_amount", "balance_amount")},
    )
    # Ready stock is reserved first; the rest is made to order within production capacity.
    product.available_stock -= min(product.available_stock, payload.quantity)
    db.add(order)
    db.commit()
    db.refresh(order)
    return order_payload(order, db)


@app.patch("/api/orders/{order_id}/accept")
def accept_order(order_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if actor.role not in ("artisan", "admin"):
        raise HTTPException(status_code=403, detail="An artisan must accept this order.")
    if actor.role == "artisan" and order.artisan_id not in (None, actor.id):
        raise HTTPException(status_code=403, detail="This order is assigned to another artisan.")
    if order.status != "Awaiting artisan":
        raise HTTPException(status_code=409, detail="This order has already been accepted.")
    order.artisan_id = actor.id if actor.role == "artisan" else order.artisan_id
    order.status = "Accepted"
    db.commit()
    return order_payload(order, db)


@app.post("/api/orders/{order_id}/payments")
def simulate_payment(order_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user), payload: PaymentRequest | None = None):
    """Simulated payment: the 50% advance first, then the remaining balance after delivery. No money moves."""
    payload = payload or PaymentRequest()
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if actor.role not in ("buyer", "admin") or (actor.role == "buyer" and order.buyer_id != actor.id):
        raise HTTPException(status_code=403, detail="Only the buyer can confirm this advance.")
    if payload.kind == "advance":
        if order.payment_status in ("Advance paid", "Fully paid"):
            raise HTTPException(status_code=409, detail="The advance is already confirmed.")
        amount, next_status = order.advance_amount, "Advance paid"
    else:
        if order.payment_status == "Fully paid":
            raise HTTPException(status_code=409, detail="This order is already fully paid.")
        if order.payment_status != "Advance paid":
            raise HTTPException(status_code=409, detail="Confirm the advance before paying the balance.")
        if order.status != "Delivered":
            raise HTTPException(status_code=409, detail="The balance is paid after delivery.")
        amount, next_status = order.balance_amount, "Fully paid"
    payment = Payment(
        order_id=order.id,
        amount=amount,
        kind=payload.kind,
        method=f"Simulated {payload.method}",
        status="Confirmed",
        reference=f"SS-{secrets.token_hex(4).upper()}",
    )
    order.payment_status = next_status
    db.add(payment)
    db.commit()
    return {"payment_id": payment.id, "kind": payment.kind, "amount": payment.amount, "status": payment.status, "reference": payment.reference, "simulated": True}


@app.patch("/api/orders/{order_id}/shipment")
def update_shipment(order_id: int, payload: ShipmentUpdate, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    if actor.role not in ("admin", "artisan"):
        raise HTTPException(status_code=403, detail="Only an admin or artisan can update delivery status.")
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if actor.role == "artisan" and order.artisan_id != actor.id:
        raise HTTPException(status_code=403, detail="This order is not assigned to you.")
    if order.status == "Awaiting artisan":
        raise HTTPException(status_code=409, detail="Accept the order before updating delivery.")
    if order.payment_status not in ("Advance paid", "Fully paid"):
        raise HTTPException(status_code=409, detail="The advance must be confirmed before dispatch.")
    shipment = db.query(Shipment).filter_by(order_id=order.id).first()
    current = shipment.status if shipment else order.delivery_status
    if current == "Delivered":
        raise HTTPException(status_code=409, detail="This order has already been delivered.")
    if SHIPMENT_STEPS.index(payload.status) <= SHIPMENT_STEPS.index(current):
        raise HTTPException(status_code=409, detail="Delivery status can only move forward.")
    if not shipment:
        shipment = Shipment(order_id=order.id, carrier=payload.carrier, tracking_code=f"SS-{secrets.token_hex(4).upper()}")
        db.add(shipment)
    shipment.status = payload.status
    shipment.carrier = payload.carrier
    shipment.updated_at = datetime.now(timezone.utc)
    order.delivery_status = payload.status
    if payload.status == "Delivered":
        order.status = "Delivered"
    db.commit()
    return order_payload(order, db)


@app.get("/api/orders/{order_id}/receipt")
def order_receipt(order_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    order = db.get(Order, order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found.")
    if actor.role == "artisan" and order.artisan_id != actor.id:
        raise HTTPException(status_code=403, detail="This order is not assigned to you.")
    if actor.role not in ("admin", "artisan") and order.buyer_id != actor.id:
        raise HTTPException(status_code=403, detail="You cannot view this receipt.")
    return {
        "order": order_payload(order, db),
        "payments": [
            {"kind": payment.kind, "amount": payment.amount, "method": payment.method, "status": payment.status, "reference": payment.reference}
            for payment in db.query(Payment).filter_by(order_id=order.id).all()
        ],
        "issued_at": datetime.now(timezone.utc).isoformat(),
    }

"""Module B: artisan profiles, seller activation, product catalogue and cost-based pricing."""

import os
import secrets
from decimal import Decimal
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, Float, ForeignKey, Integer, String, func, or_, select
from sqlalchemy.orm import Session, mapped_column

from backend.core import Base, User, admin_user, current_user, get_db, utc_now


WHOLESALE_MIN_QUANTITY = 20
MAX_PRODUCT_IMAGES = 6
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_CERTIFICATE_BYTES = 5 * 1024 * 1024
UPLOAD_DIR = Path(os.getenv("SHILPO_UPLOAD_DIR", str(Path(__file__).resolve().parent / "uploads")))

SELLER_NOT_REQUESTED = "Not requested"
SELLER_PENDING = "Pending"
SELLER_ACTIVE = "Active"
SELLER_REJECTED = "Rejected"

PRODUCT_DRAFT = "Draft"
PRODUCT_PENDING = "Pending"
PRODUCT_APPROVED = "Approved"
PRODUCT_REJECTED = "Rejected"

# The seven crafts used by the frontend (src/data/craftData.ts): (slug, name, Bangla name, description).
DEFAULT_CATEGORIES = [
    ("hogla", "Hogla Handicrafts", "হোগলা পাতা হস্তশিল্প", "Baskets, mats and decor woven from hogla leaf"),
    ("jute", "Jute Handicrafts", "পাট হস্তশিল্প (সোনালী আঁশ)", "Jute bags, baskets, rugs and decor"),
    ("water_hyacinth", "Water-Hyacinth Handicrafts", "কচুরিপানা হস্তশিল্প", "Products woven from dried water-hyacinth"),
    ("bamboo", "Bamboo Handicrafts", "বাঁশ হস্তশিল্প", "Bamboo baskets, furniture and decor"),
    ("cane", "Cane Handicrafts", "বেত হস্তশিল্প", "Cane furniture, baskets and decor"),
    ("nakshi_kantha", "Nakshi Kantha", "নকশি কাঁথা", "Hand-stitched quilts, wall pieces and covers"),
    ("shataranji", "Shataranji", "শতরঞ্জি", "Handloom flat-woven Shataranji rugs"),
]


# ---------------------------------------------------------------- tables


class ArtisanProfile(Base):
    __tablename__ = "artisan_profiles"

    id = mapped_column(Integer, primary_key=True)
    user_id = mapped_column(ForeignKey("users.id"), unique=True, nullable=False)
    display_name = mapped_column(String(120), nullable=False)
    craft_specialty = mapped_column(String(120), nullable=False)
    bio = mapped_column(String(1000), default="", nullable=False)
    district = mapped_column(String(80), nullable=False)
    years_experience = mapped_column(Integer, default=0, nullable=False)
    phone = mapped_column(String(40), default="", nullable=False)
    capacity_note = mapped_column(String(120), default="", nullable=False)  # e.g. "500 pieces / month"
    seller_status = mapped_column(String(24), default=SELLER_NOT_REQUESTED, nullable=False)
    created_at = mapped_column(DateTime, default=utc_now)
    updated_at = mapped_column(DateTime, default=utc_now)


class ArtisanSkill(Base):
    __tablename__ = "artisan_skills"

    id = mapped_column(Integer, primary_key=True)
    profile_id = mapped_column(ForeignKey("artisan_profiles.id"), index=True, nullable=False)
    name = mapped_column(String(80), nullable=False)
    level = mapped_column(String(24), nullable=False)


class ArtisanCertificate(Base):
    __tablename__ = "artisan_certificates"

    id = mapped_column(Integer, primary_key=True)
    profile_id = mapped_column(ForeignKey("artisan_profiles.id"), index=True, nullable=False)
    title = mapped_column(String(160), nullable=False)
    issuer = mapped_column(String(160), nullable=False)
    issued_on = mapped_column(Date, nullable=True)
    # "Self-reported" for certificates the artisan adds; Module A can add "Course" certificates.
    source = mapped_column(String(24), default="Self-reported", nullable=False)
    file_name = mapped_column(String(120), nullable=True)
    content_type = mapped_column(String(60), nullable=True)
    created_at = mapped_column(DateTime, default=utc_now)


class SellerActivationRequest(Base):
    __tablename__ = "seller_activation_requests"

    id = mapped_column(Integer, primary_key=True)
    user_id = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    message = mapped_column(String(500), default="", nullable=False)
    status = mapped_column(String(24), default="Pending", nullable=False)
    review_note = mapped_column(String(500), default="", nullable=False)
    reviewed_by = mapped_column(ForeignKey("users.id"), nullable=True)
    submitted_at = mapped_column(DateTime, default=utc_now)
    reviewed_at = mapped_column(DateTime, nullable=True)


class ProductCategory(Base):
    __tablename__ = "product_categories"

    id = mapped_column(Integer, primary_key=True)
    slug = mapped_column(String(40), unique=True, nullable=True)
    name = mapped_column(String(80), unique=True, nullable=False)
    name_bn = mapped_column(String(80), nullable=False)
    description = mapped_column(String(300), default="", nullable=False)


class Product(Base):
    __tablename__ = "products"
    # The API validates all of these first; the database rules keep direct edits honest too
    # (enforced by MySQL 8.0.16+, MariaDB 10.2+ and SQLite; only for tables created by this version).
    __table_args__ = (
        CheckConstraint(f"min_order_quantity >= {WHOLESALE_MIN_QUANTITY}", name="ck_products_moq"),
        CheckConstraint("available_stock >= 0 AND production_capacity >= 0", name="ck_products_stock"),
        CheckConstraint("unit_price > 0", name="ck_products_price"),
        CheckConstraint("production_days >= 1", name="ck_products_days"),
    )

    id = mapped_column(Integer, primary_key=True)
    artisan_id = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    category_id = mapped_column(ForeignKey("product_categories.id"), index=True, nullable=False)
    name = mapped_column(String(160), nullable=False)
    name_en = mapped_column(String(160), default="", nullable=False)
    description = mapped_column(String(3000), nullable=False)
    material = mapped_column(String(200), nullable=False)
    dimensions = mapped_column(String(120), default="", nullable=False)
    production_days = mapped_column(Integer, default=7, nullable=False)  # lead time for a made-to-order batch
    available_stock = mapped_column(Integer, default=0, nullable=False)
    production_capacity = mapped_column(Integer, default=0, nullable=False)  # pieces per month
    min_order_quantity = mapped_column(Integer, default=WHOLESALE_MIN_QUANTITY, nullable=False)
    unit_price = mapped_column(Integer, nullable=False)  # wholesale price per piece, taka
    status = mapped_column(String(24), default=PRODUCT_DRAFT, index=True, nullable=False)
    review_note = mapped_column(String(500), default="", nullable=False)
    created_at = mapped_column(DateTime, default=utc_now)
    updated_at = mapped_column(DateTime, default=utc_now)
    submitted_at = mapped_column(DateTime, nullable=True)
    reviewed_at = mapped_column(DateTime, nullable=True)


class ProductImage(Base):
    __tablename__ = "product_images"

    id = mapped_column(Integer, primary_key=True)
    product_id = mapped_column(ForeignKey("products.id"), index=True, nullable=False)
    file_name = mapped_column(String(120), unique=True, nullable=False)
    original_name = mapped_column(String(180), default="", nullable=False)
    content_type = mapped_column(String(60), nullable=False)
    size_bytes = mapped_column(Integer, nullable=False)
    is_primary = mapped_column(Boolean, default=False, nullable=False)
    created_at = mapped_column(DateTime, default=utc_now)


class ProductPricing(Base):
    __tablename__ = "product_pricing"
    __table_args__ = (
        CheckConstraint(
            "material_cost >= 0 AND labour_cost >= 0 AND overhead_cost >= 0 AND packaging_cost >= 0 AND profit_percent >= 0",
            name="ck_pricing_non_negative",
        ),
        CheckConstraint("suggested_price >= unit_cost", name="ck_pricing_suggested"),
    )

    id = mapped_column(Integer, primary_key=True)
    product_id = mapped_column(ForeignKey("products.id"), unique=True, nullable=False)
    material_cost = mapped_column(Integer, nullable=False)
    labour_cost = mapped_column(Integer, nullable=False)
    labour_hours = mapped_column(Float, nullable=True)  # set when labour is priced as hours x hourly wage
    hourly_wage = mapped_column(Integer, nullable=True)
    overhead_cost = mapped_column(Integer, nullable=False)
    packaging_cost = mapped_column(Integer, nullable=False)
    profit_percent = mapped_column(Integer, nullable=False)
    unit_cost = mapped_column(Integer, nullable=False)
    profit_amount = mapped_column(Integer, nullable=False)
    suggested_price = mapped_column(Integer, nullable=False)
    updated_at = mapped_column(DateTime, default=utc_now)


# --------------------------------------------------------------- requests


class PricingInput(BaseModel):
    material_cost: int = Field(ge=0, le=10_000_000)
    labour_cost: int = Field(default=0, ge=0, le=10_000_000)
    # Optional fair-wage basis: when both are given, labour cost = hours x hourly wage.
    labour_hours: float | None = Field(default=None, ge=0, le=1000)
    hourly_wage: int | None = Field(default=None, ge=0, le=100_000)
    overhead_cost: int = Field(ge=0, le=10_000_000)
    packaging_cost: int = Field(ge=0, le=10_000_000)
    profit_percent: int = Field(ge=0, le=500)

    def resolved(self) -> dict:
        """Costs for calculate_price, plus the hours/wage basis to store (None when labour was entered in taka)."""
        hours, wage = self.labour_hours, self.hourly_wage
        if (hours is None) != (wage is None):
            raise ValueError("Enter both labour hours and hourly wage, or neither.")
        labour = labour_from_hours(hours, wage) if hours is not None else self.labour_cost
        costs = {"material_cost": self.material_cost, "labour_cost": labour, "overhead_cost": self.overhead_cost, "packaging_cost": self.packaging_cost, "profit_percent": self.profit_percent}
        return {"costs": costs, "labour_hours": hours, "hourly_wage": wage}


class ProfileRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=120)
    craft_specialty: str = Field(min_length=2, max_length=120)
    bio: str = Field(default="", max_length=1000)
    district: str = Field(min_length=2, max_length=80)
    years_experience: int = Field(default=0, ge=0, le=80)
    phone: str = Field(default="", max_length=40)
    capacity_note: str = Field(default="", max_length=120)


class SkillRequest(BaseModel):
    name: str = Field(min_length=2, max_length=80)
    level: Literal["Beginner", "Intermediate", "Expert"]


class ActivationRequest(BaseModel):
    message: str = Field(default="", max_length=500)


class ReviewDecision(BaseModel):
    status: Literal["Approved", "Rejected"]
    note: str = Field(default="", max_length=500)


class CategoryRequest(BaseModel):
    slug: str = Field(default="", max_length=40, pattern=r"^[a-z0-9_]*$")
    name: str = Field(min_length=2, max_length=80)
    name_bn: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=300)


class ProductRequest(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    name_en: str = Field(default="", max_length=160)
    category_id: int
    description: str = Field(min_length=20, max_length=3000)
    material: str = Field(min_length=2, max_length=200)
    dimensions: str = Field(default="", max_length=120)
    production_days: int = Field(default=7, ge=1, le=365)
    available_stock: int = Field(ge=0, le=1_000_000)
    production_capacity: int = Field(ge=0, le=1_000_000)
    min_order_quantity: int = Field(default=WHOLESALE_MIN_QUANTITY, ge=WHOLESALE_MIN_QUANTITY, le=100_000)
    pricing: PricingInput
    unit_price: int | None = Field(default=None, ge=1, le=10_000_000)


class InventoryUpdate(BaseModel):
    available_stock: int = Field(ge=0, le=1_000_000)
    production_capacity: int = Field(ge=0, le=1_000_000)


# ------------------------------------------------------------ pure rules


def calculate_price(material_cost: int, labour_cost: int, overhead_cost: int, packaging_cost: int, profit_percent: int) -> dict[str, int]:
    """Cost-based price per piece: costs in taka, profit as a percentage of the total cost."""
    costs = (material_cost, labour_cost, overhead_cost, packaging_cost)
    if any(value < 0 for value in costs):
        raise ValueError("Costs cannot be negative.")
    if not 0 <= profit_percent <= 500:
        raise ValueError("Profit must be between 0% and 500%.")
    unit_cost = sum(costs)
    if unit_cost <= 0:
        raise ValueError("Enter at least one production cost.")
    profit_amount = (unit_cost * profit_percent + 50) // 100  # round half up to whole taka
    return {
        "material_cost": material_cost,
        "labour_cost": labour_cost,
        "overhead_cost": overhead_cost,
        "packaging_cost": packaging_cost,
        "profit_percent": profit_percent,
        "unit_cost": unit_cost,
        "profit_amount": profit_amount,
        "suggested_price": unit_cost + profit_amount,
    }


def labour_from_hours(hours: float, hourly_wage: int) -> int:
    """Labour cost in whole taka, rounded half up (2.5 h x ৳99 = ৳247.5 -> ৳248)."""
    return int(Decimal(str(hours)) * hourly_wage + Decimal("0.5"))


def max_orderable_quantity(available_stock: int, production_capacity: int) -> int:
    """Ready stock plus one month of production capacity."""
    return max(0, available_stock) + max(0, production_capacity)


def validate_wholesale_quantity(quantity: int, min_order_quantity: int, available_stock: int, production_capacity: int) -> None:
    minimum = max(WHOLESALE_MIN_QUANTITY, min_order_quantity)
    if quantity < minimum:
        raise ValueError("Order quantity is below this product's minimum wholesale quantity.")
    if quantity > max_orderable_quantity(available_stock, production_capacity):
        raise ValueError("Order quantity is more than the artisan's stock and monthly production capacity.")


def qualification_gaps(profile: "ArtisanProfile | None", skill_count: int) -> list[str]:
    """What a learner still needs before an admin can review seller activation.

    Module A's course-completion check belongs here once its API is available.
    """
    gaps = []
    if profile is None:
        gaps.append("Create your artisan profile.")
    if skill_count < 1:
        gaps.append("Add at least one skill.")
    return gaps


# ---------------------------------------------------------- file uploads


IMAGE_SIGNATURES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


def detect_content_type(head: bytes) -> str | None:
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    if head.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def upload_url(folder: str, file_name: str | None) -> str | None:
    return f"/api/uploads/{folder}/{file_name}" if file_name else None


def save_upload(file: UploadFile, folder: str, allowed: dict[str, str], max_bytes: int) -> tuple[str, str, int]:
    data = file.file.read(max_bytes + 1)
    if not data:
        raise HTTPException(status_code=422, detail="The uploaded file is empty.")
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail="The file is larger than 5 MB.")
    content_type = detect_content_type(data[:16])
    if content_type not in allowed:
        raise HTTPException(status_code=415, detail="Upload a JPG, PNG or WebP image." if "application/pdf" not in allowed else "Upload a JPG, PNG, WebP or PDF file.")
    target = UPLOAD_DIR / folder
    target.mkdir(parents=True, exist_ok=True)
    file_name = f"{secrets.token_hex(16)}{allowed[content_type]}"
    (target / file_name).write_bytes(data)
    return file_name, content_type, len(data)


def remove_upload(folder: str, file_name: str | None) -> None:
    if file_name:
        (UPLOAD_DIR / folder / file_name).unlink(missing_ok=True)


# --------------------------------------------------------------- helpers


def seed_categories(db: Session) -> None:
    """Add any missing default craft; an existing row with the same name just gets its slug."""
    for slug, name, name_bn, description in DEFAULT_CATEGORIES:
        if db.query(ProductCategory).filter_by(slug=slug).first():
            continue
        row = db.query(ProductCategory).filter_by(name=name).first()
        if row:
            row.slug = slug
        else:
            db.add(ProductCategory(slug=slug, name=name, name_bn=name_bn, description=description))
    db.commit()


def category_payload(row: ProductCategory) -> dict:
    return {"id": row.id, "slug": row.slug, "name": row.name, "name_bn": row.name_bn, "description": row.description}


def profile_for(db: Session, user_id: int) -> ArtisanProfile | None:
    return db.query(ArtisanProfile).filter_by(user_id=user_id).first()


def is_active_seller(db: Session, user: User) -> bool:
    profile = profile_for(db, user.id)
    return user.role == "artisan" and profile is not None and profile.seller_status == SELLER_ACTIVE


def iso(value) -> str | None:
    return value.isoformat() if value else None


def skill_payload(skill: ArtisanSkill) -> dict:
    return {"id": skill.id, "name": skill.name, "level": skill.level}


def certificate_payload(certificate: ArtisanCertificate) -> dict:
    return {
        "id": certificate.id,
        "title": certificate.title,
        "issuer": certificate.issuer,
        "issued_on": iso(certificate.issued_on),
        "source": certificate.source,
        "file_url": upload_url("certificates", certificate.file_name),
        "file_type": certificate.content_type,
    }


def profile_payload(db: Session, profile: ArtisanProfile, include_contact: bool = False) -> dict:
    user = db.get(User, profile.user_id)
    payload = {
        "user_id": profile.user_id,
        "name": user.name if user else "",
        "display_name": profile.display_name,
        "craft_specialty": profile.craft_specialty,
        "bio": profile.bio,
        "district": profile.district,
        "years_experience": profile.years_experience,
        "capacity_note": profile.capacity_note,
        "seller_status": profile.seller_status,
        "skills": [skill_payload(skill) for skill in db.query(ArtisanSkill).filter_by(profile_id=profile.id).order_by(ArtisanSkill.id)],
        "certificates": [certificate_payload(item) for item in db.query(ArtisanCertificate).filter_by(profile_id=profile.id).order_by(ArtisanCertificate.id)],
        "approved_products": db.query(Product).filter_by(artisan_id=profile.user_id, status=PRODUCT_APPROVED).count(),
    }
    if include_contact:
        payload["phone"] = profile.phone
        payload["email"] = user.email if user else ""
    return payload


def activation_payload(db: Session, row: SellerActivationRequest, include_profile: bool = False) -> dict:
    user = db.get(User, row.user_id)
    payload = {
        "id": row.id,
        "user_id": row.user_id,
        "name": user.name if user else "Unknown",
        "role": user.role if user else None,
        "message": row.message,
        "status": row.status,
        "review_note": row.review_note,
        "submitted_at": iso(row.submitted_at),
        "reviewed_at": iso(row.reviewed_at),
    }
    if include_profile:
        profile = profile_for(db, row.user_id)
        payload["profile"] = profile_payload(db, profile, include_contact=True) if profile else None
    return payload


def image_payload(image: ProductImage) -> dict:
    return {"id": image.id, "url": upload_url("products", image.file_name), "is_primary": image.is_primary}


def pricing_payload(pricing: ProductPricing | None) -> dict | None:
    if not pricing:
        return None
    return {key: getattr(pricing, key) for key in ("material_cost", "labour_cost", "labour_hours", "hourly_wage", "overhead_cost", "packaging_cost", "profit_percent", "unit_cost", "profit_amount", "suggested_price")}


def product_payload(db: Session, product: Product, include_costs: bool = False) -> dict:
    category = db.get(ProductCategory, product.category_id)
    artisan = db.get(User, product.artisan_id)
    profile = profile_for(db, product.artisan_id)
    images = db.query(ProductImage).filter_by(product_id=product.id).order_by(ProductImage.is_primary.desc(), ProductImage.id).all()
    payload = {
        "id": product.id,
        "name": product.name,
        "name_en": product.name_en,
        "description": product.description,
        "material": product.material,
        "dimensions": product.dimensions,
        "production_days": product.production_days,
        "category": {"id": category.id, "slug": category.slug, "name": category.name, "name_bn": category.name_bn} if category else None,
        "artisan": {
            "id": product.artisan_id,
            "name": artisan.name if artisan else "Unknown",
            "display_name": profile.display_name if profile else (artisan.name if artisan else "Unknown"),
            "district": profile.district if profile else "",
            "craft_specialty": profile.craft_specialty if profile else "",
        },
        "available_stock": product.available_stock,
        "production_capacity": product.production_capacity,
        "max_order_quantity": max_orderable_quantity(product.available_stock, product.production_capacity),
        "min_order_quantity": product.min_order_quantity,
        "unit_price": product.unit_price,
        "images": [image_payload(image) for image in images],
        "status": product.status,
        "created_at": iso(product.created_at),
        "updated_at": iso(product.updated_at),
    }
    if include_costs:
        payload["pricing"] = pricing_payload(db.query(ProductPricing).filter_by(product_id=product.id).first())
        payload["review_note"] = product.review_note
        payload["submitted_at"] = iso(product.submitted_at)
        payload["reviewed_at"] = iso(product.reviewed_at)
    return payload


def require_profile_role(user: User) -> None:
    if user.role not in ("learner", "artisan"):
        raise HTTPException(status_code=403, detail="Only learners and artisans can manage an artisan profile.")


def require_profile(db: Session, user: User) -> ArtisanProfile:
    require_profile_role(user)
    profile = profile_for(db, user.id)
    if not profile:
        raise HTTPException(status_code=404, detail="Create your artisan profile first.")
    return profile


def require_active_seller(db: Session, user: User) -> ArtisanProfile:
    profile = profile_for(db, user.id)
    if user.role != "artisan" or not profile or profile.seller_status != SELLER_ACTIVE:
        raise HTTPException(status_code=403, detail="Your seller account must be activated before listing products.")
    return profile


def owned_product(db: Session, user: User, product_id: int) -> Product:
    product = db.get(Product, product_id)
    if not product or product.artisan_id != user.id:
        raise HTTPException(status_code=404, detail="Product not found.")
    return product


def apply_product_fields(db: Session, product: Product, payload: ProductRequest) -> None:
    if not db.get(ProductCategory, payload.category_id):
        raise HTTPException(status_code=422, detail="Choose a valid product category.")
    if max_orderable_quantity(payload.available_stock, payload.production_capacity) < payload.min_order_quantity:
        raise HTTPException(status_code=422, detail="Stock and monthly capacity must cover the minimum order quantity.")
    try:
        resolved = payload.pricing.resolved()
        price = calculate_price(**resolved["costs"])
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    unit_price = payload.unit_price or price["suggested_price"]
    if unit_price < price["unit_cost"]:
        raise HTTPException(status_code=422, detail="The wholesale price cannot be below the production cost.")
    product.name = payload.name.strip()
    product.name_en = payload.name_en.strip()
    product.dimensions = payload.dimensions.strip()
    product.production_days = payload.production_days
    product.category_id = payload.category_id
    product.description = payload.description.strip()
    product.material = payload.material.strip()
    product.available_stock = payload.available_stock
    product.production_capacity = payload.production_capacity
    product.min_order_quantity = payload.min_order_quantity
    product.unit_price = unit_price
    product.updated_at = utc_now()
    if product not in db:  # a new product: everything above is validated, so it can be inserted now
        db.add(product)
    db.flush()
    pricing = db.query(ProductPricing).filter_by(product_id=product.id).first()
    stored = {**price, "labour_hours": resolved["labour_hours"], "hourly_wage": resolved["hourly_wage"]}
    if not pricing:
        pricing = ProductPricing(product_id=product.id, **stored)
        db.add(pricing)
    else:
        for key, value in stored.items():
            setattr(pricing, key, value)
    pricing.updated_at = utc_now()


def mark_content_changed(product: Product) -> None:
    """Content edits send an approved listing back for review; a rejected one returns to draft."""
    if product.status in (PRODUCT_APPROVED, PRODUCT_PENDING):
        product.status = PRODUCT_PENDING
        product.submitted_at = utc_now()
    elif product.status == PRODUCT_REJECTED:
        product.status = PRODUCT_DRAFT
    product.updated_at = utc_now()


def parse_issue_date(value: str) -> date | None:
    value = (value or "").strip()
    if not value:
        return None
    try:
        parsed = date.fromisoformat(value)
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Enter the issue date as YYYY-MM-DD.") from error
    if parsed > date.today():
        raise HTTPException(status_code=422, detail="The issue date cannot be in the future.")
    return parsed


router = APIRouter(prefix="/api")


# ------------------------------------------------------ profile & skills


@router.get("/artisan/me")
def my_artisan_workspace(db: Session = Depends(get_db), actor: User = Depends(current_user)):
    profile = profile_for(db, actor.id)
    skill_count = db.query(ArtisanSkill).filter_by(profile_id=profile.id).count() if profile else 0
    latest = db.query(SellerActivationRequest).filter_by(user_id=actor.id).order_by(SellerActivationRequest.id.desc()).first()
    return {
        "eligible_role": actor.role in ("learner", "artisan"),
        "profile": profile_payload(db, profile, include_contact=True) if profile else None,
        "activation": activation_payload(db, latest) if latest else None,
        "missing": qualification_gaps(profile, skill_count),
        "can_sell": is_active_seller(db, actor),
    }


@router.put("/artisan/profile")
def save_artisan_profile(payload: ProfileRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_profile_role(actor)
    profile = profile_for(db, actor.id)
    if not profile:
        profile = ArtisanProfile(user_id=actor.id, seller_status=SELLER_NOT_REQUESTED)
        db.add(profile)
    for key, value in payload.model_dump().items():
        setattr(profile, key, value.strip() if isinstance(value, str) else value)
    profile.updated_at = utc_now()
    db.commit()
    db.refresh(profile)
    return profile_payload(db, profile, include_contact=True)


@router.post("/artisan/skills")
def add_skill(payload: SkillRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    profile = require_profile(db, actor)
    name = payload.name.strip()
    if db.query(ArtisanSkill).filter(ArtisanSkill.profile_id == profile.id, ArtisanSkill.name.ilike(name)).first():
        raise HTTPException(status_code=409, detail="This skill is already on your profile.")
    if db.query(ArtisanSkill).filter_by(profile_id=profile.id).count() >= 20:
        raise HTTPException(status_code=409, detail="A profile can list up to 20 skills.")
    skill = ArtisanSkill(profile_id=profile.id, name=name, level=payload.level)
    db.add(skill)
    db.commit()
    return skill_payload(skill)


@router.delete("/artisan/skills/{skill_id}")
def delete_skill(skill_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    profile = require_profile(db, actor)
    skill = db.get(ArtisanSkill, skill_id)
    if not skill or skill.profile_id != profile.id:
        raise HTTPException(status_code=404, detail="Skill not found.")
    db.delete(skill)
    db.commit()
    return {"status": "ok"}


@router.post("/artisan/certificates")
def add_certificate(
    title: str = Form(min_length=2, max_length=160),
    issuer: str = Form(min_length=2, max_length=160),
    issued_on: str = Form(default=""),
    file: UploadFile | None = File(default=None),
    db: Session = Depends(get_db),
    actor: User = Depends(current_user),
):
    profile = require_profile(db, actor)
    if db.query(ArtisanCertificate).filter_by(profile_id=profile.id).count() >= 20:
        raise HTTPException(status_code=409, detail="A profile can list up to 20 certificates.")
    issue_date = parse_issue_date(issued_on)
    file_name = content_type = None
    if file is not None and file.filename:
        allowed = {**IMAGE_SIGNATURES, "application/pdf": ".pdf"}
        file_name, content_type, _ = save_upload(file, "certificates", allowed, MAX_CERTIFICATE_BYTES)
    certificate = ArtisanCertificate(profile_id=profile.id, title=title.strip(), issuer=issuer.strip(), issued_on=issue_date, file_name=file_name, content_type=content_type)
    db.add(certificate)
    db.commit()
    return certificate_payload(certificate)


@router.delete("/artisan/certificates/{certificate_id}")
def delete_certificate(certificate_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    profile = require_profile(db, actor)
    certificate = db.get(ArtisanCertificate, certificate_id)
    if not certificate or certificate.profile_id != profile.id:
        raise HTTPException(status_code=404, detail="Certificate not found.")
    remove_upload("certificates", certificate.file_name)
    db.delete(certificate)
    db.commit()
    return {"status": "ok"}


@router.get("/artisans/{user_id}")
def public_artisan_profile(user_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    profile = profile_for(db, user_id)
    owner = db.get(User, user_id)
    visible = profile and owner and (actor.id == user_id or actor.role == "admin" or is_active_seller(db, owner))
    if not visible:
        raise HTTPException(status_code=404, detail="Artisan not found.")
    return profile_payload(db, profile, include_contact=actor.id == user_id or actor.role == "admin")


# ------------------------------------------------------ seller activation


@router.post("/artisan/activation")
def request_seller_activation(payload: ActivationRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_profile_role(actor)
    profile = profile_for(db, actor.id)
    skill_count = db.query(ArtisanSkill).filter_by(profile_id=profile.id).count() if profile else 0
    if qualification_gaps(profile, skill_count):
        raise HTTPException(status_code=422, detail="Complete your artisan profile and add a skill before requesting activation.")
    if profile.seller_status == SELLER_ACTIVE:
        raise HTTPException(status_code=409, detail="Your seller account is already active.")
    if db.query(SellerActivationRequest).filter_by(user_id=actor.id, status="Pending").first():
        raise HTTPException(status_code=409, detail="Your activation request is already under review.")
    row = SellerActivationRequest(user_id=actor.id, message=payload.message.strip())
    profile.seller_status = SELLER_PENDING
    db.add(row)
    db.commit()
    return activation_payload(db, row)


@router.get("/admin/activations")
def list_activation_requests(status: Literal["Pending", "Approved", "Rejected", "All"] = "Pending", db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    query = db.query(SellerActivationRequest)
    if status != "All":
        query = query.filter_by(status=status)
    return [activation_payload(db, row, include_profile=True) for row in query.order_by(SellerActivationRequest.submitted_at.desc()).all()]


@router.patch("/admin/activations/{request_id}")
def decide_activation(request_id: int, payload: ReviewDecision, db: Session = Depends(get_db), admin: User = Depends(admin_user)):
    row = db.get(SellerActivationRequest, request_id)
    if not row:
        raise HTTPException(status_code=404, detail="Activation request not found.")
    if row.status != "Pending":
        raise HTTPException(status_code=409, detail="This request has already been reviewed.")
    if payload.status == "Rejected" and not payload.note.strip():
        raise HTTPException(status_code=422, detail="Add a note explaining the rejection.")
    user = db.get(User, row.user_id)
    profile = profile_for(db, row.user_id)
    if not user or not profile:
        raise HTTPException(status_code=409, detail="The applicant's profile no longer exists.")
    row.status = payload.status
    row.review_note = payload.note.strip()
    row.reviewed_by = admin.id
    row.reviewed_at = utc_now()
    if payload.status == "Approved":
        user.role = "artisan"
        profile.seller_status = SELLER_ACTIVE
    else:
        profile.seller_status = SELLER_REJECTED
    db.commit()
    return activation_payload(db, row)


# ------------------------------------------------------ categories & price


@router.get("/categories")
def list_categories(db: Session = Depends(get_db), _user: User = Depends(current_user)):
    return [category_payload(row) for row in db.query(ProductCategory).order_by(ProductCategory.id)]


@router.post("/admin/categories")
def create_category(payload: CategoryRequest, db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    slug = payload.slug.strip() or None
    duplicate = db.query(ProductCategory).filter(ProductCategory.name.ilike(payload.name.strip())).first()
    if duplicate or (slug and db.query(ProductCategory).filter_by(slug=slug).first()):
        raise HTTPException(status_code=409, detail="This category already exists.")
    row = ProductCategory(slug=slug, name=payload.name.strip(), name_bn=payload.name_bn.strip(), description=payload.description.strip())
    db.add(row)
    db.commit()
    return category_payload(row)


@router.post("/pricing/calculate")
def price_calculator(payload: PricingInput, _user: User = Depends(current_user)):
    try:
        resolved = payload.resolved()
        result = calculate_price(**resolved["costs"])
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return {**result, "labour_hours": resolved["labour_hours"], "hourly_wage": resolved["hourly_wage"], "minimum_order_quantity": WHOLESALE_MIN_QUANTITY, "minimum_order_value": result["suggested_price"] * WHOLESALE_MIN_QUANTITY}


# --------------------------------------------------------- artisan products


@router.get("/artisan/products")
def my_products(db: Session = Depends(get_db), actor: User = Depends(current_user)):
    rows = db.query(Product).filter_by(artisan_id=actor.id).order_by(Product.updated_at.desc()).all()
    return [product_payload(db, row, include_costs=True) for row in rows]


@router.post("/artisan/products")
def create_product(payload: ProductRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_active_seller(db, actor)
    product = Product(artisan_id=actor.id, status=PRODUCT_DRAFT, unit_price=1, category_id=payload.category_id, name="", description="", material="")
    # Not added to the session yet: apply_product_fields adds it only after validation, so a bad category
    # becomes a clear 422 instead of a foreign-key error from an early autoflush.
    apply_product_fields(db, product, payload)
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.put("/artisan/products/{product_id}")
def update_product(product_id: int, payload: ProductRequest, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_active_seller(db, actor)
    product = owned_product(db, actor, product_id)
    apply_product_fields(db, product, payload)
    mark_content_changed(product)
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.patch("/artisan/products/{product_id}/inventory")
def update_inventory(product_id: int, payload: InventoryUpdate, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_active_seller(db, actor)
    product = owned_product(db, actor, product_id)
    product.available_stock = payload.available_stock
    product.production_capacity = payload.production_capacity
    product.updated_at = utc_now()
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.post("/artisan/products/{product_id}/submit")
def submit_product(product_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_active_seller(db, actor)
    product = owned_product(db, actor, product_id)
    if product.status not in (PRODUCT_DRAFT, PRODUCT_REJECTED):
        raise HTTPException(status_code=409, detail="This product is already submitted or approved.")
    if not db.query(ProductImage).filter_by(product_id=product.id).count():
        raise HTTPException(status_code=422, detail="Add at least one product photo before submitting.")
    product.status = PRODUCT_PENDING
    product.submitted_at = utc_now()
    product.updated_at = utc_now()
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.delete("/artisan/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    product = owned_product(db, actor, product_id)
    if product.status not in (PRODUCT_DRAFT, PRODUCT_REJECTED):
        raise HTTPException(status_code=409, detail="Only draft or rejected products can be deleted.")
    orders = Base.metadata.tables.get("orders")
    if orders is not None and "product_id" in orders.c:
        if db.execute(select(func.count()).select_from(orders).where(orders.c.product_id == product.id)).scalar():
            raise HTTPException(status_code=409, detail="This product has orders, so it cannot be deleted.")
    images = db.query(ProductImage).filter_by(product_id=product.id).all()
    for image in images:
        db.delete(image)
    pricing = db.query(ProductPricing).filter_by(product_id=product.id).first()
    if pricing:
        db.delete(pricing)
    db.flush()  # children first: MySQL enforces the foreign keys
    db.delete(product)
    db.commit()
    for image in images:  # files go only after the rows are gone
        remove_upload("products", image.file_name)
    return {"status": "ok"}


@router.post("/artisan/products/{product_id}/images")
def upload_product_image(product_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), actor: User = Depends(current_user)):
    require_active_seller(db, actor)
    product = owned_product(db, actor, product_id)
    existing = db.query(ProductImage).filter_by(product_id=product.id).count()
    if existing >= MAX_PRODUCT_IMAGES:
        raise HTTPException(status_code=409, detail="A product can have up to 6 photos.")
    file_name, content_type, size = save_upload(file, "products", IMAGE_SIGNATURES, MAX_IMAGE_BYTES)
    image = ProductImage(product_id=product.id, file_name=file_name, original_name=(file.filename or "")[:180], content_type=content_type, size_bytes=size, is_primary=existing == 0)
    db.add(image)
    mark_content_changed(product)
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.delete("/artisan/products/{product_id}/images/{image_id}")
def delete_product_image(product_id: int, image_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    product = owned_product(db, actor, product_id)
    image = db.get(ProductImage, image_id)
    if not image or image.product_id != product.id:
        raise HTTPException(status_code=404, detail="Photo not found.")
    remaining = db.query(ProductImage).filter(ProductImage.product_id == product.id, ProductImage.id != image.id).order_by(ProductImage.id).all()
    if not remaining and product.status in (PRODUCT_PENDING, PRODUCT_APPROVED):
        raise HTTPException(status_code=409, detail="A submitted product must keep at least one photo.")
    if image.is_primary and remaining:
        remaining[0].is_primary = True
    remove_upload("products", image.file_name)
    db.delete(image)
    mark_content_changed(product)
    db.commit()
    return product_payload(db, product, include_costs=True)


@router.patch("/artisan/products/{product_id}/images/{image_id}/primary")
def set_primary_image(product_id: int, image_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    product = owned_product(db, actor, product_id)
    image = db.get(ProductImage, image_id)
    if not image or image.product_id != product.id:
        raise HTTPException(status_code=404, detail="Photo not found.")
    for row in db.query(ProductImage).filter_by(product_id=product.id).all():
        row.is_primary = row.id == image.id
    db.commit()
    return product_payload(db, product, include_costs=True)


# ------------------------------------------------------------ admin review


@router.get("/admin/products")
def list_products_for_review(status: Literal["Pending", "Approved", "Rejected", "Draft", "All"] = "Pending", db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    query = db.query(Product)
    if status != "All":
        query = query.filter_by(status=status)
    return [product_payload(db, row, include_costs=True) for row in query.order_by(Product.submitted_at.desc(), Product.id.desc()).all()]


@router.patch("/admin/products/{product_id}/review")
def review_product(product_id: int, payload: ReviewDecision, db: Session = Depends(get_db), _admin: User = Depends(admin_user)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    if product.status != PRODUCT_PENDING:
        raise HTTPException(status_code=409, detail="Only products awaiting review can be approved or rejected.")
    if payload.status == "Rejected" and not payload.note.strip():
        raise HTTPException(status_code=422, detail="Add a note explaining the rejection.")
    product.status = payload.status
    product.review_note = payload.note.strip()
    product.reviewed_at = utc_now()
    db.commit()
    return product_payload(db, product, include_costs=True)


# ---------------------------------------------------------------- catalogue


def catalogue_query(db: Session):
    return (
        db.query(Product)
        .join(User, User.id == Product.artisan_id)
        .join(ArtisanProfile, ArtisanProfile.user_id == Product.artisan_id)
        .filter(Product.status == PRODUCT_APPROVED, User.role == "artisan", ArtisanProfile.seller_status == SELLER_ACTIVE)
    )


@router.get("/catalogue")
def wholesale_catalogue(
    q: str = Query(default="", max_length=100),
    category_id: int | None = None,
    category: str = Query(default="", max_length=40),
    district: str = Query(default="", max_length=80),
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    ready_stock: bool = False,
    sort: Literal["newest", "price_asc", "price_desc"] = "newest",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=50),
    db: Session = Depends(get_db),
    _user: User = Depends(current_user),
):
    query = catalogue_query(db)
    term = q.strip()
    if term:
        query = query.filter(or_(Product.name.icontains(term, autoescape=True), Product.name_en.icontains(term, autoescape=True), Product.description.icontains(term, autoescape=True), Product.material.icontains(term, autoescape=True)))
    if category_id:
        query = query.filter(Product.category_id == category_id)
    if category.strip():
        slug_row = db.query(ProductCategory).filter_by(slug=category.strip()).first()
        query = query.filter(Product.category_id == (slug_row.id if slug_row else -1))
    if district.strip():
        query = query.filter(ArtisanProfile.district.icontains(district.strip(), autoescape=True))
    if min_price is not None:
        query = query.filter(Product.unit_price >= min_price)
    if max_price is not None:
        query = query.filter(Product.unit_price <= max_price)
    if ready_stock:
        query = query.filter(Product.available_stock >= Product.min_order_quantity)
    order = {"newest": Product.updated_at.desc(), "price_asc": Product.unit_price.asc(), "price_desc": Product.unit_price.desc()}[sort]
    total = query.count()
    rows = query.order_by(order, Product.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [product_payload(db, row) for row in rows], "total": total, "page": page, "page_size": page_size}


@router.get("/catalogue/{product_id}")
def catalogue_product(product_id: int, db: Session = Depends(get_db), actor: User = Depends(current_user)):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found.")
    owner_or_admin = actor.role == "admin" or actor.id == product.artisan_id
    listed = catalogue_query(db).filter(Product.id == product.id).first() is not None
    if not listed and not owner_or_admin:
        raise HTTPException(status_code=404, detail="Product not found.")
    payload = product_payload(db, product, include_costs=owner_or_admin)
    profile = profile_for(db, product.artisan_id)
    payload["artisan_profile"] = profile_payload(db, profile) if profile else None
    payload["listed"] = listed
    return payload

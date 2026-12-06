"""Seed the four demo personas used by the frontend's one-click persona switch.

Run on a demo database only:  python -m backend.seed_demo
The API serves these personas (GET /api/auth/demo-personas, POST /api/auth/demo-login)
only when SHILPO_DEMO_MODE=true. Running the script twice changes nothing.
"""

import secrets
import shutil
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy.orm import Session

from backend import marketplace as mp
from backend.core import SessionLocal, User, hash_password
from backend.main import DEMO_EMAIL_DOMAIN, Order, Payment, Shipment, calculate_order, init_db

IMAGE_DIR = Path(__file__).resolve().parent.parent / "public" / "images"

PERSONAS = [
    # key, name, role, phone, location, verified
    ("rabeya", "রাবেয়া বেগম", "learner", "01712-345678", "ইসলামপুর, জামালপুর"),
    ("morium", "মরিয়ম আক্তার", "artisan", "01823-987654", "ঝিকরগাছা, যশোর"),
    ("tahmid", "তাহমিদ রহমান", "buyer", "01911-223344", "ধানমন্ডি, ঢাকা"),
    ("shahana", "ড. শাহানা পারভীন", "admin", "01552-889900", "মিরপুর, ঢাকা"),
]

MORIUM_PROFILE = {
    "display_name": "মরিয়ম আক্তার (যশোর)",
    "craft_specialty": "নকশি কাঁথা ও পাট",
    "district": "যশোর",
    "years_experience": 8,
    "phone": "01823-987654",
    "capacity_note": "৫০০ পিস / মাস (পাইকারি)",
    "bio": "যশোরের ঐতিহ্যবাহী নকশি কাঁথা ও পাটের গৃহসজ্জা কারিগর। আমাদের সমবায়ে ২৫ জন দক্ষ নারী কারুশিল্পী কাজ করেন। প্রতি মাসে আমরা ৫০০+ পিস পাইকারি অর্ডারের ডেলিভারি দিই।",
}
MORIUM_SKILLS = ["মাস্টার নকশি শিল্পী", "জুট বাস্কেট স্পেশালিস্ট", "ন্যাচারাল ডাইং"]
MORIUM_CERTIFICATES = [
    ("নকশি কাঁথা বুনন ও মৌলিক ফোঁড় শিক্ষা (SS-2026-NK-1082)", date(2026, 1, 28)),
    ("ঐতিহ্যবাহী মোটিফ ও রঙ সমন্বয় কৌশল (SS-2026-NK-2041)", date(2026, 2, 20)),
    ("হ্যান্ডমেড জুট বাস্কেট ও প্ল্যান্টার (SS-2026-JT-5091)", date(2026, 3, 15)),
]

# From src/data/initialData.ts (INITIAL_PRODUCTS)
PRODUCTS = [
    {
        "key": "nk-1", "slug": "nakshi_kantha", "image": "craft_nakshi_kantha_1793820074267.jpg",
        "name": "ঐতিহ্যবাহী ময়ূরপঙ্খী নকশি কাঁথা (ডাবল সাইজ)", "name_en": "Traditional Peacock Motif Nakshi Kantha Quilt (Double)",
        "price": 2850, "moq": 20, "stock": 120, "days": 14, "dimensions": "৭.৫ ফুট × ৫ ফুট",
        "material": "১০০% সুতি মার্কিন কাপড়, পাকা ডিএমসি লাছি সুতা, হাতে বোনা পাইপিং বর্ডার",
        "description": "শতভাগ খাঁটি সুতি কাপড়ে ডিএমসি পাকা রঙের সুতা দিয়ে হাতে বোনা ডাবল সাইজের বিলাসবহুল নকশি কাঁথা। এতে রয়েছে ময়ূরপঙ্খী মোটিফ এবং ঐতিহ্যবাহী কলকা বর্ডার।",
    },
    {
        "key": "jute-1", "slug": "jute", "image": "craft_jute_products_1793820074658.jpg",
        "name": "প্রিমিয়াম টুইস্টেড জুট স্টোরেজ বাস্কেট সেট (৩ পিস)", "name_en": "Premium Braided Jute Storage Basket Set (3 Pcs)",
        "price": 780, "moq": 25, "stock": 250, "days": 7, "dimensions": "বড়: ১২×১০\", মাঝারি: ১০×৮\", ছোট: ৮×৬\"",
        "material": "সোনালী তোষা পাট, ভেগান লেদার হ্যান্ডেল, কটন বাইন্ডিং থ্রেড",
        "description": "উচ্চমানের তোষা পাটের তিন-নলা বেণি দিয়ে হাতে তৈরি তিনটি ভিন্ন সাইজের স্টোরেজ বাস্কেটের সেট। টেকসই কটন হ্যান্ডেল ও প্রাকৃতিক সোনালী রঙের ফিনিশিং।",
    },
    {
        "key": "hogla-1", "slug": "hogla", "image": "craft_hogla_woven_1793820076771.jpg",
        "name": "ন্যাচারাল হোগলা পাতা গোল্ডেন লন্ড্রি বাস্কেট (ঢাকনাসহ)", "name_en": "Natural Hogla Leaf Laundry Hamper with Lid",
        "price": 640, "moq": 20, "stock": 180, "days": 10, "dimensions": "উচ্চতা ২০ ইঞ্চি, ব্যাস ১৬ ইঞ্চি",
        "material": "শুকনো হোগলা পাতা, পাটের দড়ি, মেটাল রিং কাঠামো",
        "description": "রোদে শুকানো উপকূলীয় হোগলা পাতা দিয়ে স্পাইরাল বুননে তৈরি মজবুত লন্ড্রি ও খেলনা রাখার বাস্কেট। ১০০% প্লাস্টিকমুক্ত ও পরিবেশবান্ধব।",
    },
    {
        "key": "shataranji-1", "slug": "shataranji", "image": "craft_shataranji_rug_1793820074964.jpg",
        "name": "রংপুর ঐতিহ্যবাহী জ্যামিতিক ডোরা শতরঞ্জি ফ্লোর রাগ", "name_en": "Traditional Rangpur Striped Shataranji Floor Rug",
        "price": 1450, "moq": 20, "stock": 85, "days": 12, "dimensions": "৬ ফুট × ৪ ফুট",
        "material": "ভারী সুতি সুতা, প্রাকৃতিক ভ্যাট ডাই, টানা সুতা",
        "description": "রংপুরের বিখ্যাত নিসবেতগঞ্জে হস্তচালিত কাঠের তাঁতে কোনো গিট ছাড়া বোনা শতভাগ সুতি শতরঞ্জি। মেরুন, নীল ও মাস্টার্ড রঙের ক্লাসিক জ্যামিতিক নকশা।",
    },
    {
        "key": "jute-2", "slug": "jute", "image": "craft_jute_products_1793820074658.jpg",
        "name": "হাতে বোনা পরিবেশবান্ধব পাটের টোট ব্যাগ (ব্লাশ স্ট্রাইপ)", "name_en": "Eco-Friendly Braided Jute Tote Bag with Stripe Accent",
        "price": 390, "moq": 30, "stock": 320, "days": 8, "dimensions": "১৫ ইঞ্চি × ১৪ ইঞ্চি × ৪ ইঞ্চি",
        "material": "১০০% জুট ফাইবার, সুতি ইনার লাইনিং, ভেজিটেবল প্রিন্ট",
        "description": "অফিস, শপিং ও উপহারের জন্য আদর্শ স্টাইলিশ জুট টোট ব্যাগ। মজবুত শোল্ডার স্ট্র্যাপ ও অভ্যন্তরীণ ড্রস্ট্রিং লাইনিং।",
    },
    {
        "key": "hogla-2", "slug": "hogla", "image": "craft_hogla_woven_1793820076771.jpg",
        "name": "বোনা হোগলা ফ্লোর কুশন ও মেডিটেশন সিটার (পাউফ)", "name_en": "Woven Hogla Round Floor Pouf / Meditation Cushion",
        "price": 520, "moq": 20, "stock": 150, "days": 10, "dimensions": "ব্যাস ১৮ ইঞ্চি, উচ্চতা ৮ ইঞ্চি",
        "material": "হোগলা পাতা, ভেতরের ভরাট পাটের তুলা, কটন হ্যান্ডেল",
        "description": "লিভিং রুম, বাগান বা যোগব্যায়ামের জন্য প্রাকৃতিক ফাইবার কুশন। হালকা কিন্তু অত্যন্ত টেকসই এবং বসার জন্য আরামদায়ক।",
    },
]


def demo_email(key: str) -> str:
    return f"{key}{DEMO_EMAIL_DOMAIN}"


def demo_costs(price: int) -> dict:
    """Illustrative cost split for a seeded price: 20% profit on a 40/45/8/7 cost mix."""
    unit_cost = round(price / 1.2)
    material = round(unit_cost * 0.40)
    labour = round(unit_cost * 0.45)
    overhead = round(unit_cost * 0.08)
    return {"material_cost": material, "labour_cost": labour, "overhead_cost": overhead, "packaging_cost": unit_cost - material - labour - overhead, "profit_percent": 20}


def copy_image(file_name: str) -> tuple[str, int] | None:
    source = IMAGE_DIR / file_name
    if not source.exists():
        return None
    target_dir = mp.UPLOAD_DIR / "products"
    target_dir.mkdir(parents=True, exist_ok=True)
    stored = f"{secrets.token_hex(16)}{source.suffix.lower()}"
    shutil.copyfile(source, target_dir / stored)
    return stored, source.stat().st_size


def seed(db: Session) -> bool:
    """Create the personas and Morium's catalogue. Returns False if they already exist."""
    if db.query(User).filter(User.email.like(f"%{DEMO_EMAIL_DOMAIN}")).first():
        return False
    mp.seed_categories(db)
    users = {}
    for key, name, role, phone, location in PERSONAS:
        # Personas sign in through demo-login only; the password is random and never shown.
        user = User(name=name, email=demo_email(key), password_hash=hash_password(secrets.token_urlsafe(24)), role=role, phone=phone, location=location, verified=True)
        db.add(user)
        users[key] = user
    db.flush()

    morium = users["morium"]
    profile = mp.ArtisanProfile(user_id=morium.id, seller_status=mp.SELLER_ACTIVE, **MORIUM_PROFILE)
    db.add(profile)
    db.flush()
    db.add_all(mp.ArtisanSkill(profile_id=profile.id, name=skill, level="Expert") for skill in MORIUM_SKILLS)
    db.add_all(mp.ArtisanCertificate(profile_id=profile.id, title=title, issuer="শিল্পশিখা (ShilpoShikha)", issued_on=issued, source="Course") for title, issued in MORIUM_CERTIFICATES)
    db.add(mp.SellerActivationRequest(user_id=morium.id, status="Approved", message="সমবায়ের ২৫ জন কারিগর নিয়ে পাইকারি বিক্রি শুরু করতে চাই।", reviewed_by=users["shahana"].id, reviewed_at=datetime.now(timezone.utc)))

    categories = {row.slug: row for row in db.query(mp.ProductCategory).all() if row.slug}
    products = {}
    for item in PRODUCTS:
        costs = demo_costs(item["price"])
        price = mp.calculate_price(**costs)
        product = mp.Product(
            artisan_id=morium.id, category_id=categories[item["slug"]].id, name=item["name"], name_en=item["name_en"],
            description=item["description"], material=item["material"], dimensions=item["dimensions"], production_days=item["days"],
            available_stock=item["stock"], production_capacity=100, min_order_quantity=item["moq"], unit_price=max(item["price"], price["unit_cost"]),
            status=mp.PRODUCT_APPROVED, submitted_at=datetime.now(timezone.utc), reviewed_at=datetime.now(timezone.utc),
        )
        db.add(product)
        db.flush()
        db.add(mp.ProductPricing(product_id=product.id, **price))
        copied = copy_image(item["image"])
        if copied:
            db.add(mp.ProductImage(product_id=product.id, file_name=copied[0], original_name=item["image"], content_type="image/jpeg", size_bytes=copied[1], is_primary=True))
        products[item["key"]] = product

    # Two orders from INITIAL_ORDERS, priced with the backend's delivery rule.
    tahmid = users["tahmid"]
    for key, quantity, stage in (("nk-1", 25, "in_production"), ("jute-1", 40, "delivered")):
        product = products[key]
        amounts = calculate_order(quantity, product.unit_price, "Dhaka")
        order = Order(
            buyer_id=tahmid.id, artisan_id=morium.id, product_id=product.id, product=product.name, quantity=quantity, unit_price=product.unit_price, zone="Dhaka",
            delivery_address="হাউজ ২৪, রোড ৭/এ, ধানমন্ডি, ঢাকা-১২০৯" if key == "nk-1" else "প্লট ১৮, গুলশান-২ বাণিজ্যিক এলাকা, ঢাকা",
            buyer_phone=tahmid.phone, status="Accepted", payment_status="Advance paid",
            created_at=datetime.now(timezone.utc) - timedelta(days=10 if key == "nk-1" else 20),
            **{field: amounts[field] for field in ("subtotal", "delivery_charge", "advance_amount", "balance_amount")},
        )
        db.add(order)
        db.flush()
        db.add(Payment(order_id=order.id, amount=order.advance_amount, kind="advance", method="Simulated bKash", status="Confirmed", reference=f"SS-{secrets.token_hex(4).upper()}"))
        shipment_status = "Processing" if stage == "in_production" else "Delivered"
        db.add(Shipment(order_id=order.id, carrier="Steadfast Wholesale Cargo", tracking_code=f"SS-{secrets.token_hex(4).upper()}", status=shipment_status))
        order.delivery_status = shipment_status
        if stage == "delivered":
            order.status = "Delivered"
            order.payment_status = "Fully paid"
            db.add(Payment(order_id=order.id, amount=order.balance_amount, kind="balance", method="Simulated Nagad", status="Confirmed", reference=f"SS-{secrets.token_hex(4).upper()}"))
    db.commit()
    return True


def main() -> None:
    init_db()
    with SessionLocal() as db:
        created = seed(db)
    print("Demo personas created." if created else "Demo personas already exist; nothing changed.")
    print("Start the API with SHILPO_DEMO_MODE=true to enable one-click persona switching.")


if __name__ == "__main__":
    main()

"""Tests for the API additions used by the TypeScript frontend (product details, order details,
balance payment, account update, demo personas and the demo seed)."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from backend.test_support import column_names, fresh_engine

from backend import main as api
from backend import marketplace as mp
from backend import seed_demo
from backend.test_marketplace import PNG, MarketplaceTestCase, catalogue, product_request, upload


class ProductDetailTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)

    def test_categories_match_frontend_crafts(self):
        slugs = [row["slug"] for row in mp.list_categories(self.db, self.buyer)]
        self.assertEqual(slugs, ["hogla", "jute", "water_hyacinth", "bamboo", "cane", "nakshi_kantha", "shataranji"])

    def test_product_keeps_english_title_dimensions_and_lead_time(self):
        product = mp.create_product(product_request(name_en="Kantha cushion cover", dimensions="16 x 16 inch", production_days=12), self.db, self.learner)
        self.assertEqual((product["name_en"], product["dimensions"], product["production_days"]), ("Kantha cushion cover", "16 x 16 inch", 12))
        self.assertEqual(product["category"]["slug"], "hogla")

    def test_catalogue_filters_by_slug_and_english_title(self):
        live = self.publish(self.learner, category_id=6, name_en="Peacock quilt")
        self.assertEqual([item["id"] for item in catalogue(self.db, self.buyer, category="nakshi_kantha")["items"]], [live["id"]])
        self.assertEqual(catalogue(self.db, self.buyer, category="jute")["total"], 0)
        self.assertEqual(catalogue(self.db, self.buyer, q="peacock")["total"], 1)

    def test_existing_category_with_same_name_gets_slug(self):
        self.release_database()
        engine = fresh_engine()
        mp.Base.metadata.create_all(engine)
        db = sessionmaker(bind=engine)()
        db.add(mp.ProductCategory(name="Jute Handicrafts", name_bn="পাট", description=""))
        db.commit()
        mp.seed_categories(db)
        self.assertEqual(db.query(mp.ProductCategory).filter_by(slug="jute").one().name_bn, "পাট")
        self.assertEqual(db.query(mp.ProductCategory).count(), 7)
        db.close()
        engine.dispose()

    def test_older_tables_get_new_columns(self):
        self.release_database()
        engine = fresh_engine()
        with engine.begin() as connection:
            connection.execute(text("CREATE TABLE products (id INTEGER PRIMARY KEY, name VARCHAR(160))"))
            connection.execute(text("CREATE TABLE payments (id INTEGER PRIMARY KEY, amount INTEGER)"))
            connection.execute(text("CREATE TABLE product_pricing (id INTEGER PRIMARY KEY, labour_cost INTEGER)"))
        api.add_missing_columns(engine)
        with engine.connect() as connection:
            product_columns = column_names(engine, "products")
            payment_columns = column_names(engine, "payments")
        self.assertTrue({"name_en", "dimensions", "production_days"} <= product_columns)
        self.assertIn("kind", payment_columns)
        with engine.connect() as connection:
            pricing_columns = column_names(engine, "product_pricing")
        self.assertTrue({"labour_hours", "hourly_wage"} <= pricing_columns)
        engine.dispose()


class LabourHoursPricingTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)

    def test_labour_from_hours_rounds_half_up(self):
        self.assertEqual(mp.labour_from_hours(18, 100), 1800)
        self.assertEqual(mp.labour_from_hours(2.5, 99), 248)  # 247.5 -> 248
        self.assertEqual(mp.labour_from_hours(0.5, 85), 43)   # 42.5 -> 43
        self.assertEqual(mp.labour_from_hours(0, 100), 0)

    def test_product_stores_hours_and_wage_and_derives_labour(self):
        pricing = mp.PricingInput(material_cost=650, labour_hours=18, hourly_wage=100, overhead_cost=80, packaging_cost=50, profit_percent=20)
        product = mp.create_product(product_request(pricing=pricing), self.db, self.learner)
        self.assertEqual(product["pricing"]["labour_cost"], 1800)
        self.assertEqual((product["pricing"]["labour_hours"], product["pricing"]["hourly_wage"]), (18, 100))
        self.assertEqual(product["pricing"]["unit_cost"], 2580)
        self.assertEqual(product["pricing"]["suggested_price"], 3096)  # 2580 + 20% (516); no bulk discount
        self.assertEqual(product["unit_price"], 3096)

    def test_labour_in_taka_still_works_and_clears_hours(self):
        hourly = mp.PricingInput(material_cost=100, labour_hours=2, hourly_wage=100, overhead_cost=0, packaging_cost=0, profit_percent=0)
        product = mp.create_product(product_request(pricing=hourly), self.db, self.learner)
        updated = mp.update_product(product["id"], product_request(pricing=mp.PricingInput(material_cost=100, labour_cost=300, overhead_cost=0, packaging_cost=0, profit_percent=0)), self.db, self.learner)
        self.assertEqual(updated["pricing"]["labour_cost"], 300)
        self.assertIsNone(updated["pricing"]["labour_hours"])

    def test_hours_without_wage_is_rejected(self):
        pricing = mp.PricingInput(material_cost=100, labour_hours=3, overhead_cost=0, packaging_cost=0, profit_percent=10)
        with self.assertRaises(HTTPException) as error:
            mp.create_product(product_request(pricing=pricing), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)
        with self.assertRaises(HTTPException):
            mp.price_calculator(pricing, self.learner)

    def test_calculator_endpoint_uses_hours(self):
        result = mp.price_calculator(mp.PricingInput(material_cost=240, labour_hours=4, hourly_wage=90, overhead_cost=40, packaging_cost=35, profit_percent=20), self.learner)
        self.assertEqual((result["labour_cost"], result["unit_cost"], result["suggested_price"]), (360, 675, 810))


class OrderPaymentTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)
        self.product = self.publish(self.learner, production_days=10)
        request = api.OrderRequest(product_id=self.product["id"], quantity=20, zone="Chattogram", delivery_address="Agrabad, Chattogram", notes="Gift wrap")
        self.order = api.create_order(request, self.db, self.buyer)

    def test_order_keeps_address_phone_notes_and_estimate(self):
        self.assertEqual(self.order["delivery_address"], "Agrabad, Chattogram")
        self.assertEqual(self.order["notes"], "Gift wrap")
        self.assertIsNotNone(self.order["estimated_delivery"])
        self.assertTrue(self.order["product_image"].endswith(".png"))
        self.assertEqual(self.order["category_slug"], "hogla")

    def test_balance_is_paid_after_delivery(self):
        order_id = self.order["id"]
        balance = api.PaymentRequest(kind="balance", method="Nagad")
        with self.assertRaises(HTTPException) as error:
            api.simulate_payment(order_id, self.db, self.buyer, balance)
        self.assertEqual(error.exception.status_code, 409)
        advance = api.simulate_payment(order_id, self.db, self.buyer, api.PaymentRequest(kind="advance", method="Rocket"))
        self.assertEqual(advance["kind"], "advance")
        api.accept_order(order_id, self.db, self.learner)
        with self.assertRaises(HTTPException):
            api.simulate_payment(order_id, self.db, self.buyer, balance)
        api.update_shipment(order_id, api.ShipmentUpdate(status="Delivered"), self.db, self.learner)
        paid = api.simulate_payment(order_id, self.db, self.buyer, balance)
        self.assertEqual(paid["amount"], self.order["balance_amount"])
        receipt = api.order_receipt(order_id, self.db, self.buyer)
        self.assertEqual(receipt["order"]["payment_status"], "Fully paid")
        self.assertEqual([item["kind"] for item in receipt["payments"]], ["advance", "balance"])
        with self.assertRaises(HTTPException):
            api.simulate_payment(order_id, self.db, self.buyer, balance)


class AccountAndDemoTests(MarketplaceTestCase):
    def test_user_updates_own_account(self):
        result = api.update_me(api.AccountUpdate(name="Buyer Two", phone="01700-000000", location="Mirpur, Dhaka"), self.db, self.buyer)
        self.assertEqual((result["name"], result["location"]), ("Buyer Two", "Mirpur, Dhaka"))

    def test_demo_personas_are_off_outside_demo_mode(self):
        with patch.object(api, "DEMO_MODE", False):
            self.assertEqual(api.demo_personas(self.db), {"enabled": False, "personas": []})
            with self.assertRaises(HTTPException) as error:
                api.demo_login(api.DemoLoginRequest(user_id=self.buyer.id), self.db)
        self.assertEqual(error.exception.status_code, 403)

    def test_seed_creates_personas_catalogue_and_orders_once(self):
        with patch.object(seed_demo, "IMAGE_DIR", Path(self.tmp.name) / "images"):
            (Path(self.tmp.name) / "images").mkdir()
            for item in seed_demo.PRODUCTS:
                (Path(self.tmp.name) / "images" / item["image"]).write_bytes(PNG)
            self.assertTrue(seed_demo.seed(self.db))
            self.assertFalse(seed_demo.seed(self.db))
        with patch.object(api, "DEMO_MODE", True):
            personas = api.demo_personas(self.db)["personas"]
            self.assertEqual([item["role"] for item in personas], ["learner", "artisan", "buyer", "admin"])
            with self.assertRaises(HTTPException) as error:
                api.demo_login(api.DemoLoginRequest(user_id=self.buyer.id), self.db)
            self.assertEqual(error.exception.status_code, 404)
            login = api.demo_login(api.DemoLoginRequest(user_id=personas[2]["id"]), self.db)
        buyer = self.db.get(api.User, login["user"]["id"])
        listed = catalogue(self.db, buyer, page_size=50)
        self.assertEqual(listed["total"], len(seed_demo.PRODUCTS))
        self.assertTrue(all(item["images"] for item in listed["items"]))
        orders = api.list_orders(self.db, buyer)
        self.assertEqual(sorted(order["payment_status"] for order in orders), ["Advance paid", "Fully paid"])
        morium = self.db.get(api.User, personas[1]["id"])
        self.assertTrue(mp.my_artisan_workspace(self.db, morium)["can_sell"])


if __name__ == "__main__":
    unittest.main()


class ProductDeletionTests(MarketplaceTestCase):
    """Found on MySQL, which enforces foreign keys that SQLite ignores."""

    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)

    def test_draft_with_photo_and_pricing_is_deleted_with_its_file(self):
        draft = mp.create_product(product_request(), self.db, self.learner)
        detail = mp.upload_product_image(draft["id"], upload(PNG), self.db, self.learner)
        stored = Path(self.tmp.name) / "products" / detail["images"][0]["url"].rsplit("/", 1)[-1]
        self.assertTrue(stored.exists())
        mp.delete_product(draft["id"], self.db, self.learner)
        self.assertEqual(self.db.query(mp.ProductPricing).count(), 0)
        self.assertEqual(self.db.query(mp.ProductImage).count(), 0)
        self.assertFalse(stored.exists())

    def test_rejected_product_with_orders_is_kept(self):
        live = self.publish(self.learner)
        amounts = api.calculate_order(20, live["unit_price"], "Dhaka")
        self.db.add(api.Order(buyer_id=self.buyer.id, artisan_id=self.learner.id, product=live["name"], product_id=live["id"], quantity=20, unit_price=live["unit_price"], zone="Dhaka", **{key: amounts[key] for key in ("subtotal", "delivery_charge", "advance_amount", "balance_amount")}))
        self.db.commit()
        mp.update_product(live["id"], product_request(name="Edited name"), self.db, self.learner)
        mp.review_product(live["id"], mp.ReviewDecision(status="Rejected", note="Photo is blurry"), self.db, self.admin)
        with self.assertRaises(HTTPException) as error:
            mp.delete_product(live["id"], self.db, self.learner)
        self.assertEqual(error.exception.status_code, 409)
        self.assertIsNotNone(self.db.get(mp.Product, live["id"]))

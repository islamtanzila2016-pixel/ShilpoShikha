import tempfile
import unittest
from io import BytesIO
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException, UploadFile
from pydantic import ValidationError
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from backend.test_support import column_names, fresh_engine

from backend import marketplace as mp
from backend.main import OrderRequest, User, create_order, hash_password, init_db


PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64
PDF = b"%PDF-1.7\n" + b"\x00" * 64


def upload(data: bytes, name: str = "photo.png") -> UploadFile:
    return UploadFile(file=BytesIO(data), filename=name)


def pricing(material=200, labour=150, overhead=30, packaging=20, profit=25) -> mp.PricingInput:
    return mp.PricingInput(material_cost=material, labour_cost=labour, overhead_cost=overhead, packaging_cost=packaging, profit_percent=profit)


def product_request(category_id=1, **overrides) -> mp.ProductRequest:
    values = {
        "name": "Nakshi kantha cushion cover",
        "category_id": category_id,
        "description": "Hand-stitched cotton cushion cover with traditional motifs.",
        "material": "Cotton fabric, cotton thread",
        "available_stock": 30,
        "production_capacity": 100,
        "min_order_quantity": 20,
        "pricing": pricing(),
    }
    values.update(overrides)
    return mp.ProductRequest(**values)


def catalogue(db, user, **filters):
    params = {"q": "", "category_id": None, "category": "", "district": "", "min_price": None, "max_price": None, "ready_stock": False, "sort": "newest", "page": 1, "page_size": 12}
    params.update(filters)
    return mp.wholesale_catalogue(**params, db=db, _user=user)


class PriceCalculationTests(unittest.TestCase):
    def test_adds_costs_and_profit_margin(self):
        result = mp.calculate_price(200, 150, 30, 20, 25)
        self.assertEqual(result["unit_cost"], 400)
        self.assertEqual(result["profit_amount"], 100)
        self.assertEqual(result["suggested_price"], 500)

    def test_rounds_profit_half_up_to_whole_taka(self):
        self.assertEqual(mp.calculate_price(1, 0, 0, 0, 50)["profit_amount"], 1)  # 0.5 -> 1
        self.assertEqual(mp.calculate_price(3, 0, 0, 0, 10)["profit_amount"], 0)  # 0.3 -> 0

    def test_zero_profit_suggests_cost_price(self):
        self.assertEqual(mp.calculate_price(100, 50, 0, 0, 0)["suggested_price"], 150)

    def test_rejects_invalid_costs(self):
        with self.assertRaises(ValueError):
            mp.calculate_price(0, 0, 0, 0, 20)
        with self.assertRaises(ValueError):
            mp.calculate_price(-1, 10, 0, 0, 20)
        with self.assertRaises(ValueError):
            mp.calculate_price(10, 10, 0, 0, 501)

    def test_calculator_endpoint_reports_minimum_order_value(self):
        result = mp.price_calculator(pricing(), None)
        self.assertEqual(result["minimum_order_quantity"], 20)
        self.assertEqual(result["minimum_order_value"], 500 * 20)


class WholesaleQuantityTests(unittest.TestCase):
    def test_minimum_is_twenty_pieces(self):
        with self.assertRaises(ValueError):
            mp.validate_wholesale_quantity(19, 20, 100, 100)
        mp.validate_wholesale_quantity(20, 20, 0, 20)

    def test_product_minimum_can_be_higher(self):
        with self.assertRaises(ValueError):
            mp.validate_wholesale_quantity(40, 50, 100, 100)

    def test_quantity_limited_by_stock_and_monthly_capacity(self):
        mp.validate_wholesale_quantity(130, 20, 30, 100)
        with self.assertRaises(ValueError):
            mp.validate_wholesale_quantity(131, 20, 30, 100)

    def test_product_minimum_below_twenty_is_rejected(self):
        with self.assertRaises(ValidationError):
            product_request(min_order_quantity=10)


class MarketplaceTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.patcher = patch.object(mp, "UPLOAD_DIR", Path(self.tmp.name))
        self.patcher.start()
        self.engine = fresh_engine()
        init_db(self.engine)
        self.db = sessionmaker(bind=self.engine, expire_on_commit=False)()
        password_hash = hash_password("test-password")
        self.learner = User(name="Rina Akter", email="learner@example.test", password_hash=password_hash, role="learner")
        self.learner2 = User(name="Mitu Das", email="learner2@example.test", password_hash=password_hash, role="learner")
        self.buyer = User(name="Buyer One", email="buyer@example.test", password_hash=password_hash, role="buyer")
        self.admin = User(name="Admin", email="admin@example.test", password_hash=password_hash, role="admin")
        self.db.add_all([self.learner, self.learner2, self.buyer, self.admin])
        self.db.commit()

    def release_database(self):
        """Ends this test's session before a test opens a second fresh database (MySQL would otherwise wait on its table locks)."""
        self.db.close()
        self.engine.dispose()

    def tearDown(self):
        self.release_database()
        self.patcher.stop()
        self.tmp.cleanup()

    def make_seller(self, user, district="Jamalpur"):
        mp.save_artisan_profile(mp.ProfileRequest(display_name=f"{user.name} Crafts", craft_specialty="Nakshi kantha", district=district, years_experience=3), self.db, user)
        mp.add_skill(mp.SkillRequest(name="Running stitch", level="Expert"), self.db, user)
        request = mp.request_seller_activation(mp.ActivationRequest(), self.db, user)
        mp.decide_activation(request["id"], mp.ReviewDecision(status="Approved"), self.db, self.admin)
        self.db.refresh(user)

    def publish(self, user, **overrides):
        product = mp.create_product(product_request(**overrides), self.db, user)
        mp.upload_product_image(product["id"], upload(PNG), self.db, user)
        mp.submit_product(product["id"], self.db, user)
        return mp.review_product(product["id"], mp.ReviewDecision(status="Approved"), self.db, self.admin)


class CategoryTests(MarketplaceTestCase):
    def test_default_categories_are_seeded_once(self):
        count = len(mp.list_categories(self.db, self.buyer))
        self.assertEqual(count, len(mp.DEFAULT_CATEGORIES))
        init_db(self.engine)
        self.assertEqual(len(mp.list_categories(self.db, self.buyer)), count)

    def test_admin_adds_category_without_duplicates(self):
        mp.create_category(mp.CategoryRequest(name="Shital pati", name_bn="শীতলপাটি"), self.db, self.admin)
        with self.assertRaises(HTTPException) as error:
            mp.create_category(mp.CategoryRequest(name="shital pati", name_bn="শীতলপাটি"), self.db, self.admin)
        self.assertEqual(error.exception.status_code, 409)

    def test_old_orders_table_gets_product_column(self):
        self.release_database()
        engine = fresh_engine()
        with engine.begin() as connection:
            connection.execute(text("CREATE TABLE orders (id INTEGER PRIMARY KEY, product VARCHAR(180))"))
        init_db(engine)
        with engine.connect() as connection:
            columns = column_names(engine, "orders")
        self.assertIn("product_id", columns)
        engine.dispose()


class SellerActivationTests(MarketplaceTestCase):
    def test_buyer_cannot_create_artisan_profile(self):
        with self.assertRaises(HTTPException) as error:
            mp.save_artisan_profile(mp.ProfileRequest(display_name="Shop", craft_specialty="Jute", district="Dhaka"), self.db, self.buyer)
        self.assertEqual(error.exception.status_code, 403)

    def test_learner_needs_profile_and_skill_before_requesting(self):
        workspace = mp.my_artisan_workspace(self.db, self.learner)
        self.assertEqual(workspace["missing"], ["Create your artisan profile.", "Add at least one skill."])
        with self.assertRaises(HTTPException) as error:
            mp.request_seller_activation(mp.ActivationRequest(), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)
        mp.save_artisan_profile(mp.ProfileRequest(display_name="Rina Crafts", craft_specialty="Nakshi kantha", district="Jamalpur"), self.db, self.learner)
        with self.assertRaises(HTTPException):
            mp.request_seller_activation(mp.ActivationRequest(), self.db, self.learner)

    def test_admin_approval_turns_learner_into_active_artisan(self):
        mp.save_artisan_profile(mp.ProfileRequest(display_name="Rina Crafts", craft_specialty="Nakshi kantha", district="Jamalpur"), self.db, self.learner)
        mp.add_skill(mp.SkillRequest(name="Kantha stitch", level="Intermediate"), self.db, self.learner)
        request = mp.request_seller_activation(mp.ActivationRequest(message="I finished the kantha course."), self.db, self.learner)
        self.assertEqual(request["status"], "Pending")
        with self.assertRaises(HTTPException) as error:
            mp.request_seller_activation(mp.ActivationRequest(), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 409)
        with self.assertRaises(HTTPException) as error:
            mp.create_product(product_request(), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 403)

        queue = mp.list_activation_requests("Pending", self.db, self.admin)
        self.assertEqual(queue[0]["profile"]["skills"][0]["name"], "Kantha stitch")
        mp.decide_activation(request["id"], mp.ReviewDecision(status="Approved"), self.db, self.admin)
        self.db.refresh(self.learner)
        self.assertEqual(self.learner.role, "artisan")
        self.assertTrue(mp.my_artisan_workspace(self.db, self.learner)["can_sell"])
        with self.assertRaises(HTTPException) as error:
            mp.decide_activation(request["id"], mp.ReviewDecision(status="Rejected", note="Late"), self.db, self.admin)
        self.assertEqual(error.exception.status_code, 409)

    def test_rejection_needs_note_and_allows_reapplying(self):
        mp.save_artisan_profile(mp.ProfileRequest(display_name="Rina Crafts", craft_specialty="Nakshi kantha", district="Jamalpur"), self.db, self.learner)
        mp.add_skill(mp.SkillRequest(name="Kantha stitch", level="Beginner"), self.db, self.learner)
        request = mp.request_seller_activation(mp.ActivationRequest(), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.decide_activation(request["id"], mp.ReviewDecision(status="Rejected"), self.db, self.admin)
        self.assertEqual(error.exception.status_code, 422)
        mp.decide_activation(request["id"], mp.ReviewDecision(status="Rejected", note="Add a certificate."), self.db, self.admin)
        self.assertEqual(mp.my_artisan_workspace(self.db, self.learner)["profile"]["seller_status"], "Rejected")
        again = mp.request_seller_activation(mp.ActivationRequest(), self.db, self.learner)
        self.assertEqual(again["status"], "Pending")

    def test_skills_and_certificates_are_displayed_on_public_profile(self):
        self.make_seller(self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.add_skill(mp.SkillRequest(name="running stitch", level="Beginner"), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 409)
        certificate = mp.add_certificate("Nakshi kantha level 1", "ShilpoShikha", "2026-05-01", upload(PDF, "cert.pdf"), self.db, self.learner)
        self.assertTrue(certificate["file_url"].endswith(".pdf"))
        self.assertTrue((mp.UPLOAD_DIR / "certificates" / certificate["file_url"].rsplit("/", 1)[1]).exists())
        public = mp.public_artisan_profile(self.learner.id, self.db, self.buyer)
        self.assertEqual(public["skills"][0]["level"], "Expert")
        self.assertEqual(public["certificates"][0]["issuer"], "ShilpoShikha")
        self.assertNotIn("phone", public)

    def test_certificate_rejects_future_date_and_unknown_file(self):
        mp.save_artisan_profile(mp.ProfileRequest(display_name="Rina Crafts", craft_specialty="Nakshi kantha", district="Jamalpur"), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.add_certificate("Course", "Academy", "2999-01-01", None, self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)
        with self.assertRaises(HTTPException) as error:
            mp.add_certificate("Course", "Academy", "", upload(b"GIF89a....", "cert.gif"), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 415)

    def test_inactive_artisan_profile_is_hidden_from_buyers(self):
        mp.save_artisan_profile(mp.ProfileRequest(display_name="Rina Crafts", craft_specialty="Nakshi kantha", district="Jamalpur"), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.public_artisan_profile(self.learner.id, self.db, self.buyer)
        self.assertEqual(error.exception.status_code, 404)


class ProductPublishingTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)

    def test_draft_stores_pricing_and_defaults_to_suggested_price(self):
        product = mp.create_product(product_request(), self.db, self.learner)
        self.assertEqual(product["status"], "Draft")
        self.assertEqual(product["unit_price"], 500)
        self.assertEqual(product["pricing"]["suggested_price"], 500)
        self.assertEqual(product["pricing"]["unit_cost"], 400)
        self.assertEqual(product["max_order_quantity"], 130)

    def test_custom_price_cannot_be_below_cost(self):
        with self.assertRaises(HTTPException) as error:
            mp.create_product(product_request(unit_price=399), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)
        product = mp.create_product(product_request(unit_price=450), self.db, self.learner)
        self.assertEqual(product["unit_price"], 450)

    def test_stock_and_capacity_must_cover_minimum_order(self):
        with self.assertRaises(HTTPException) as error:
            mp.create_product(product_request(available_stock=5, production_capacity=10), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)

    def test_unknown_category_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            mp.create_product(product_request(category_id=999), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)

    def test_submission_needs_a_photo_and_approval_publishes(self):
        product = mp.create_product(product_request(), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.submit_product(product["id"], self.db, self.learner)
        self.assertEqual(error.exception.status_code, 422)
        with_photo = mp.upload_product_image(product["id"], upload(JPEG, "front.jpg"), self.db, self.learner)
        self.assertTrue(with_photo["images"][0]["is_primary"])
        self.assertTrue(with_photo["images"][0]["url"].endswith(".jpg"))
        pending = mp.submit_product(product["id"], self.db, self.learner)
        self.assertEqual(pending["status"], "Pending")
        self.assertEqual(catalogue(self.db, self.buyer)["total"], 0)
        with self.assertRaises(HTTPException):
            mp.catalogue_product(product["id"], self.db, self.buyer)

        self.assertEqual([row["id"] for row in mp.list_products_for_review("Pending", self.db, self.admin)], [product["id"]])
        mp.review_product(product["id"], mp.ReviewDecision(status="Approved"), self.db, self.admin)
        listed = catalogue(self.db, self.buyer)
        self.assertEqual(listed["total"], 1)
        self.assertNotIn("pricing", listed["items"][0])
        detail = mp.catalogue_product(product["id"], self.db, self.buyer)
        self.assertEqual(detail["artisan_profile"]["skills"][0]["name"], "Running stitch")
        self.assertNotIn("pricing", detail)

    def test_rejection_requires_note_and_returns_to_draft_on_edit(self):
        product = mp.create_product(product_request(), self.db, self.learner)
        mp.upload_product_image(product["id"], upload(PNG), self.db, self.learner)
        mp.submit_product(product["id"], self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.review_product(product["id"], mp.ReviewDecision(status="Rejected"), self.db, self.admin)
        self.assertEqual(error.exception.status_code, 422)
        rejected = mp.review_product(product["id"], mp.ReviewDecision(status="Rejected", note="Photo is blurred."), self.db, self.admin)
        self.assertEqual(rejected["review_note"], "Photo is blurred.")
        edited = mp.update_product(product["id"], product_request(name="Kantha cushion cover"), self.db, self.learner)
        self.assertEqual(edited["status"], "Draft")
        self.assertEqual(mp.submit_product(product["id"], self.db, self.learner)["status"], "Pending")

    def test_editing_an_approved_product_sends_it_back_for_review(self):
        product = self.publish(self.learner)
        edited = mp.update_product(product["id"], product_request(pricing=pricing(profit=40)), self.db, self.learner)
        self.assertEqual(edited["status"], "Pending")
        self.assertEqual(edited["unit_price"], 560)
        self.assertEqual(catalogue(self.db, self.buyer)["total"], 0)

    def test_inventory_update_keeps_listing_live(self):
        product = self.publish(self.learner)
        updated = mp.update_inventory(product["id"], mp.InventoryUpdate(available_stock=5, production_capacity=200), self.db, self.learner)
        self.assertEqual(updated["status"], "Approved")
        self.assertEqual(updated["available_stock"], 5)

    def test_photo_rules(self):
        product = mp.create_product(product_request(), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.upload_product_image(product["id"], upload(PDF, "doc.pdf"), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 415)
        with self.assertRaises(HTTPException) as error:
            mp.upload_product_image(product["id"], upload(PNG + b"\x00" * mp.MAX_IMAGE_BYTES), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 413)
        for _ in range(mp.MAX_PRODUCT_IMAGES):
            latest = mp.upload_product_image(product["id"], upload(PNG), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.upload_product_image(product["id"], upload(PNG), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 409)
        primary, second = latest["images"][0], latest["images"][1]
        moved = mp.set_primary_image(product["id"], second["id"], self.db, self.learner)
        self.assertEqual(moved["images"][0]["id"], second["id"])
        after_delete = mp.delete_product_image(product["id"], second["id"], self.db, self.learner)
        self.assertEqual(len(after_delete["images"]), mp.MAX_PRODUCT_IMAGES - 1)
        self.assertEqual(sum(image["is_primary"] for image in after_delete["images"]), 1)
        self.assertFalse((mp.UPLOAD_DIR / "products" / second["url"].rsplit("/", 1)[1]).exists())
        self.assertIn(primary["id"], [image["id"] for image in after_delete["images"]])

    def test_other_artisan_cannot_edit_product(self):
        product = mp.create_product(product_request(), self.db, self.learner)
        self.make_seller(self.learner2)
        with self.assertRaises(HTTPException) as error:
            mp.update_product(product["id"], product_request(), self.db, self.learner2)
        self.assertEqual(error.exception.status_code, 404)

    def test_only_unpublished_products_can_be_deleted(self):
        draft = mp.create_product(product_request(), self.db, self.learner)
        mp.upload_product_image(draft["id"], upload(PNG), self.db, self.learner)
        mp.delete_product(draft["id"], self.db, self.learner)
        self.assertEqual(mp.my_products(self.db, self.learner), [])
        live = self.publish(self.learner)
        with self.assertRaises(HTTPException) as error:
            mp.delete_product(live["id"], self.db, self.learner)
        self.assertEqual(error.exception.status_code, 409)


class CatalogueFilterTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner, district="Jamalpur")
        self.make_seller(self.learner2, district="Rajshahi")
        self.kantha = self.publish(self.learner, category_id=1, name="Kantha cushion cover", pricing=pricing(material=100, labour=100, overhead=0, packaging=0, profit=0), available_stock=10)
        self.jamdani = self.publish(self.learner2, category_id=2, name="Jamdani table runner", material="Cotton yarn", pricing=pricing(material=500, labour=400, overhead=50, packaging=50, profit=20), available_stock=60)
        self.jute = self.publish(self.learner2, category_id=5, name="Jute shopping bag", pricing=pricing(material=80, labour=60, overhead=10, packaging=10, profit=25))

    def ids(self, **filters):
        return [item["id"] for item in catalogue(self.db, self.buyer, **filters)["items"]]

    def test_filters_by_category(self):
        self.assertEqual(self.ids(category_id=2), [self.jamdani["id"]])

    def test_searches_name_description_and_material(self):
        self.assertEqual(self.ids(q="runner"), [self.jamdani["id"]])
        self.assertEqual(set(self.ids(q="cotton")), {self.kantha["id"], self.jamdani["id"], self.jute["id"]})
        self.assertEqual(self.ids(q="100%"), [])

    def test_filters_by_artisan_district(self):
        self.assertEqual(set(self.ids(district="rajshahi")), {self.jamdani["id"], self.jute["id"]})

    def test_filters_by_price_range_and_sorts(self):
        self.assertEqual(self.ids(min_price=190, max_price=250, sort="price_asc"), [self.jute["id"], self.kantha["id"]])
        self.assertEqual(self.ids(sort="price_desc")[0], self.jamdani["id"])

    def test_ready_stock_filter_uses_minimum_order(self):
        self.assertEqual(set(self.ids(ready_stock=True)), {self.jamdani["id"], self.jute["id"]})

    def test_paginates(self):
        page = catalogue(self.db, self.buyer, page=2, page_size=2, sort="price_asc")
        self.assertEqual(page["total"], 3)
        self.assertEqual([item["id"] for item in page["items"]], [self.jamdani["id"]])

    def test_excludes_drafts_and_inactive_sellers(self):
        mp.create_product(product_request(name="Unsubmitted draft"), self.db, self.learner)
        profile = mp.profile_for(self.db, self.learner2.id)
        profile.seller_status = mp.SELLER_REJECTED
        self.db.commit()
        self.assertEqual(self.ids(), [self.kantha["id"]])


class ProductOrderTests(MarketplaceTestCase):
    def setUp(self):
        super().setUp()
        self.make_seller(self.learner)
        self.product = self.publish(self.learner, available_stock=30, production_capacity=100, min_order_quantity=25)

    def test_order_uses_catalogue_artisan_and_price_and_reserves_stock(self):
        order = create_order(OrderRequest(product_id=self.product["id"], quantity=40, zone="Dhaka"), self.db, self.buyer)
        self.assertEqual(order["artisan_id"], self.learner.id)
        self.assertEqual(order["unit_price"], 500)
        self.assertEqual(order["subtotal"], 20000)
        self.assertEqual(order["product"], self.product["name"])
        self.assertEqual(mp.catalogue_product(self.product["id"], self.db, self.buyer)["available_stock"], 0)

    def test_order_respects_product_minimum_and_capacity(self):
        with self.assertRaises(HTTPException) as error:
            create_order(OrderRequest(product_id=self.product["id"], quantity=24, zone="Dhaka"), self.db, self.buyer)
        self.assertEqual(error.exception.status_code, 422)
        with self.assertRaises(HTTPException) as error:
            create_order(OrderRequest(product_id=self.product["id"], quantity=131, zone="Dhaka"), self.db, self.buyer)
        self.assertEqual(error.exception.status_code, 422)

    def test_unlisted_product_cannot_be_ordered(self):
        mp.update_product(self.product["id"], product_request(name="Changed"), self.db, self.learner)
        with self.assertRaises(HTTPException) as error:
            create_order(OrderRequest(product_id=self.product["id"], quantity=30, zone="Dhaka"), self.db, self.buyer)
        self.assertEqual(error.exception.status_code, 404)

    def test_artisan_cannot_order(self):
        with self.assertRaises(HTTPException) as error:
            create_order(OrderRequest(product_id=self.product["id"], quantity=30, zone="Dhaka"), self.db, self.learner)
        self.assertEqual(error.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()

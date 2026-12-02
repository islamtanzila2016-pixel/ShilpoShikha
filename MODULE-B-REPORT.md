# Module B: implementation, integration and test report

**Project:** ShilpoShikha (শিল্পশিখা) · Team Honey Badger, UIU
**Report date:** 12 November 2026

## 0. Scope decision

The instructions describe an Android + PHP + MySQL project. This project is built differently:

| Part | What it is |
| --- | --- |
| Frontend | React 19 + TypeScript + Tailwind 4, served by Express (`server.ts`). The "Android view" draws the app inside a phone frame at real phone width. |
| Backend | FastAPI (Python) + SQLAlchemy |
| Database | SQLite by default; MySQL/MariaDB through `DATABASE_URL` |

Two decisions were confirmed with the team before any work started:

1. **Keep this stack.** Module B was built on it earlier, so this round was a full audit, not a rewrite.
2. **Test against a real MySQL-compatible server and provide a MySQL script.**

So every place the instructions say "PHP", it means the FastAPI backend here, and every "Android screen" means a screen of the React app.

## 1. Architecture

```
Browser ──► Express server.ts (port 3000)
              ├─ serves the React app (Vite in dev, dist/ in production)
              ├─ /api/ai/*  Gemini chat, voice (TTS) and voice typing; free Bangla voice fallback
              └─ every other /api/* ──► FastAPI backend (port 8000) ──► SQLite or MySQL
                                           └─ /api/uploads/*  product photos and certificate files
```

- **Sign-in:** register and log in with email and password, which returns a bearer token. Passwords are stored as salted PBKDF2-SHA256 hashes (240,000 iterations). Only a hash of each token is stored, and tokens expire after 30 days.
- **Roles:** `learner`, `artisan`, `buyer`, `admin`.
  - Learners and artisans manage artisan profiles.
  - Only artisans whose seller account an admin has activated can list products.
  - Only buyers can place orders.
  - Only admins can approve or reject.
  - Nobody can register as an admin; the first admin is created with `python -m backend.create_admin`.
- **Error format:** every error is JSON `{"detail": "..."}`. The frontend translates the backend messages into Bangla (`src/services/api.ts`, `MESSAGES`).
- **Browser-only parts:** the learning module (courses, quizzes, projects, course certificates), notifications and the NID check run in the browser (localStorage). They predate Module B and were not changed.

## 2. Module B features and where they live

| # | Feature | Screen (frontend) | API (backend) | Tables |
| --- | --- | --- | --- | --- |
| 1 | Artisan profile | Profile tab, `ArtisanPortal.tsx` | `GET /api/artisan/me`, `PUT /api/artisan/profile` | `artisan_profiles` |
| 2 | Seller activation request | Profile → "বিক্রেতা হিসেবে আবেদন করুন" (apply as seller); Admin → seller requests | `POST /api/artisan/activation`; `GET`/`PATCH /api/admin/activations` | `seller_activation_requests` |
| 3 | Skills and certificates | Profile; product details (buyer) | `POST`/`DELETE /api/artisan/skills`, `/api/artisan/certificates` (PDF/JPG/PNG/WebP ≤ 5 MB) | `artisan_skills`, `artisan_certificates` |
| 4 | Product listing and management | Profile → product form, edit, delete | `GET`/`POST`/`PUT`/`DELETE /api/artisan/products` | `products` |
| 5 | Product photos | Photo dialog (1–6 photos, choose the main one) | `POST`/`DELETE /api/artisan/products/{id}/images`, `PATCH …/primary` | `product_images` |
| 6 | Categories and descriptions | Product form; marketplace category chips | `GET /api/categories`, `POST /api/admin/categories` | `product_categories` (7 crafts) |
| 7–8 | Stock and production capacity | "মজুদ" (stock) dialog; product form | `PATCH /api/artisan/products/{id}/inventory` | `products.available_stock`, `production_capacity` |
| 9 | Wholesale marketplace | Wholesale tab, `MarketplaceView.tsx` | `GET /api/catalogue` (search, category, district, price range, ready stock, sort, pages) | — |
| 10–11 | Product details for buyers | `ProductDetailModal.tsx` | `GET /api/catalogue/{id}` (no cost breakdown for buyers) | — |
| 12 | Suggested price | Product form; fair-price calculator tab | `POST /api/pricing/calculate` | `product_pricing` |
| 13 | Approval status | Status badge on each product; Admin → product approval | `PATCH /api/admin/products/{id}/review` | `products.status`, `review_note` |
| — | Wholesale orders (MOQ 20) | Order form, Orders tab | `POST /api/orders`, payments, shipment | `orders`, `payments`, `shipments` |

**Price rule:**

- Total cost = material + labour + overhead + packaging.
- Labour = hours × hourly wage, rounded to whole taka.
- Profit = profit % × total cost, rounded half-up.
- Suggested price = total cost + profit.

The frontend uses the same rule for the live preview, and the backend recalculates it.

**Minimum order:**

- An order must be at least 20 pieces, and at least the product's own MOQ.
- It can be at most the available stock plus one month of production capacity.
- The backend checks this (pydantic `ge=20`, `validate_wholesale_quantity`) and the database checks it (`CHECK quantity >= 20`). The order form also blocks it.

## 3. Files created and modified in this round

| File | Status | Change |
| --- | --- | --- |
| `backend/marketplace.py` | modified | Fixes for bugs 1 and 2 (section 4); CHECK constraints on `products` and `product_pricing` |
| `backend/main.py` | modified | utf8mb4 tables on MySQL, with old tables converted (bug 3); CHECK constraints on `orders` |
| `backend/core.py` | modified | MySQL connections use utf8mb4 |
| `backend/export_mysql_schema.py` | **new** | Generates `database/mysql_schema.sql` from the models |
| `database/mysql_schema.sql` | **new** | MySQL/MariaDB schema and the 7 default categories; safe to re-run |
| `backend/test_support.py` | **new** | `TEST_DATABASE_URL` runs the unit tests on MySQL |
| `backend/test_main.py`, `test_marketplace.py`, `test_frontend_api.py` | modified | Use `test_support`; 2 new tests for bugs 1 and 2 (79 tests in total) |
| `src/components/artisan/ArtisanPortal.tsx` | modified | Clear error for negative costs, stock or capacity (bug 4) |
| `src/services/api.ts` | modified | Bangla text for the new "product has orders" message |
| `README.md`, `.env.example` | modified | MySQL setup and the MySQL test command |
| `MODULE-B-REPORT.md` | **new** | This report |

Earlier rounds already contained these files (unchanged in this round except as listed above):

- **Backend:** `backend/` (`core.py`, `main.py`, `marketplace.py`, `create_admin.py`, `seed_demo.py`, tests).
- **Frontend:**
  - `src/services/api.ts` and `src/context/AppContext.tsx`
  - `src/hooks/useViewMode.ts`, the Android frame
  - `src/components/common/SignInPrompt.tsx`
  - `AuthModal`, `Header`, `MarketplaceView`, `ProductDetailModal`, `ArtisanPortal`, `FairPriceCalculator`, `OrderManagementView`, `AdminDashboard`, `App.tsx`
- **Voice:** `server.ts` and `src/services/aiService.ts`.

## 4. Bugs found and fixed in this round

All four were found by running against MySQL or by the new browser tests. SQLite had hidden the first three.

| # | Bug | Effect before | Fix |
| --- | --- | --- | --- |
| 1 | Deleting a draft product removed the product before its price row | On MySQL, deleting a draft failed with a server error (foreign key); SQLite didn't enforce it. A rejected product that had orders would also have hit the same error. | Child rows are deleted first. A product with orders is refused with a clear 409 message. Photo files are removed only after the database commit. |
| 2 | Creating a product with an unknown category | On MySQL: server error 500 (an early autoflush inserted the bad row) | The product is validated before it is added, so the user gets a 422 "choose a valid category" message |
| 3 | MySQL database not created as utf8mb4 (MySQL 5.7 and MariaDB often default to latin1) | The backend crashed on startup, because the Bangla category names could not be stored | Tables are always created as utf8mb4, older tables are converted on startup, and connections use utf8mb4 |
| 4 | Negative cost, hours, stock or capacity in the product form | The preview showed a nonsense price, and the browser blocked saving silently | A clear Bangla error appears and the save button is disabled; the backend also rejects it (422) |

**Database constraints added:**

- `products`: MOQ ≥ 20, stock ≥ 0, capacity ≥ 0, price > 0, production days ≥ 1.
- `product_pricing`: no negative costs; suggested price ≥ cost.
- `orders`: quantity ≥ 20, price > 0.

**Fixed in earlier rounds:**

- Android-view layouts and header; voice playback; images in production; `npm start` running in dev mode.
- A free certificate for courses with no lessons.
- A sign-in dialog that stayed in register mode; order dialogs without the dialog role.
- Mixed Bangla and English digits.

## 5. Backend test report (executed)

**Environment:** Python 3.13, FastAPI 0.162, SQLAlchemy 2.1, PyMySQL 1.2, MariaDB 10.11.

| Check | Result |
| --- | --- |
| Python syntax (`python -m compileall backend`) | OK |
| Unit tests on SQLite | **79/79 pass** |
| Unit tests on MariaDB (`TEST_DATABASE_URL`) | **79/79 pass** (75/77 before fixes 1–2) |
| HTTP API audit: live server on MariaDB, production mode, database created from `mysql_schema.sql` | **100/100 pass** |
| Server log during the audit | no errors or tracebacks |

What the 100 API checks cover:

- **Sign-in and roles:**
  - Wrong password → 401; no token → 401; forged token → 401.
  - Can't self-register as admin; short password rejected; duplicate email (any letter case) → 409.
  - Demo login and the `X-User-Id` header are off outside demo mode.
  - A buyer can't create an artisan profile.
  - A self-registered "artisan" can't list products until an admin activates them.
  - Users can't edit, delete or add photos to someone else's skills or products.
  - Artisans and learners can't approve anything; artisans can't place orders.
- **Workflow 1 (becoming a seller):**
  - The profile saves Bangla text correctly.
  - Activation needs a profile and a skill; a duplicate pending request → 409.
  - A rejection needs a note.
  - After approval the role becomes artisan, and the decision can't be changed again.
- **Certificate files:**
  - PDF accepted.
  - `.exe` rejected; a future issue date rejected.
  - The uploaded file can be downloaded again.
- **Workflow 2 (listing products):**
  - These are rejected: MOQ 19, negative stock, unknown category, short description, price below cost, stock + capacity below MOQ, missing pricing.
  - A draft can't be submitted without a photo, and drafts are hidden from buyers.
  - Status flow Draft → Pending → Rejected (with a note) → Draft (after editing) → Pending → Approved.
  - Changing stock keeps the product Approved; an approved product can't be deleted.
- **Photo security:**
  - A PHP/text file renamed `.png` is rejected (the server checks file content, not the name).
  - Over 5 MB → 413; a 7th photo → 409.
  - A `../../../evil.png` file name is replaced with a random one.
  - Photos are served as `image/png`, and `/api/uploads/../core.py` → 404.
- **Workflow 3 (marketplace):**
  - Only the 3 approved products are listed.
  - Category (slug and id), district, price range, sorting and paging work.
  - Bangla and English search work, ignoring letter case.
  - `' OR 1=1 --` and `%` are treated as plain text; an invalid sort value → 422.
  - Product details include price, stock, capacity, MOQ, skills and photos, but not the artisan's cost breakdown.
- **Minimum order:**
  - Quantities 19, 1, 0 and −20 → 422; exactly 20 → accepted.
  - An unapproved product can't be ordered.
  - Totals: 20 × ৳696 = ৳13,920; delivery ৳120 + 20 × ৳15 = ৳420; advance ৳6,960.
  - Ordered pieces come out of stock: 25 → 5. Then 86 is rejected and 85 accepted (5 in stock + 80 capacity).
- **Workflow 4 (pricing):**
  - 5 cost combinations calculated exactly, including half-up rounding (49.95 → 50, 2.5 → 3).
  - 2.5 h × ৳100 → labour ৳250.
  - These are rejected: negative material, negative profit, profit > 500%, missing packaging, text instead of a number, hours without a wage, all costs zero.
- **Error format:** every error response has a `detail` field.

## 6. Frontend test report (executed)

**Environment:** Chromium (Playwright) at phone size 412 × 915, backend on MariaDB in demo mode.

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | OK, no type errors |
| `npm run build` | OK |
| Production mode (`npm start`): page, images, `/api` forwarding | OK |
| Full end-to-end flow (11 steps; details below) | **passes, no errors** |
| Extra UI checks (marketplace, pricing, learning, error state) | **22/22 pass** |
| Layout sweep: 5 user types × every tab and dialog, at 360px and 414px | no overflow or squeezed text |
| Android frame on desktop; header at 640–1440px | OK |

The 11-step end-to-end flow:

1. A guest sees a sign-in prompt in the marketplace.
2. A new learner registers.
3. The learner builds a profile, adds a skill and a PDF certificate, and applies as a seller.
4. The admin approves the seller; rejecting without a note is blocked.
5. The artisan creates a product priced by hours × wage (৳598) and adds 2 photos.
6. The artisan submits it and the admin approves it.
7. The buyer finds it by search, sees skills and photos, and confirms the order button is disabled at 15 pieces.
8. The buyer orders 40 pieces to Chattogram (৳23,920 + ৳820 delivery, advance ৳11,960) and pays the advance.
9. The artisan accepts, starts production, ships and marks it delivered.
10. The buyer pays the balance, and the receipt shows "fully paid".
11. The calculator hands its costs to the product form, and the session survives a page reload.

The 22 extra UI checks:

- **Marketplace:**
  - The category chip filters; the district list is filled.
  - Search with no match shows the empty-state message; Bangla search finds both "বাস্কেট" (basket) products.
  - Product details show price, stock and MOQ.
  - The order button is disabled at 19, 0 and −5, and enabled at 20.
- **Product form preview:** shows ৳696, ৳100, ৳383 and ৳598 for four cost sets.
- **Product form errors:** a negative cost, profit > 500%, all-zero costs and MOQ 10 each show an error and block saving.
- **Learning module:** a course and a lesson still open.
- **Backend stopped:** a clear Bangla banner appears and learning still works.
- **Throughout:** no JavaScript errors.

## 7. Database verification report (executed on MariaDB 10.11)

| Check | Result |
| --- | --- |
| `database/mysql_schema.sql` on an empty database | loads without errors |
| The same file loaded a second time | no errors, no duplicates (`IF NOT EXISTS`, `INSERT IGNORE`) |
| Script-created database vs. backend-created database (information_schema: columns, types, nullability, defaults, collations, indexes, foreign keys, CHECKs, engine) | **identical (204 entries)** |
| Backend starting on the script-created database | OK; categories not duplicated (still 7) |
| Bangla text stored as real UTF-8 | yes (`হ` = `E0A6B9`) |
| Database created as latin1 | tables created as utf8mb4; Bangla works |
| Old latin1 tables from an earlier run | converted to utf8mb4 on startup |
| Demo seed (`seed_demo`) on MySQL | OK: 4 users, 6 approved products, 2 orders |

**Tables (14):**

- **Module B:** `product_categories`, `artisan_profiles`, `artisan_skills`, `artisan_certificates`, `seller_activation_requests`, `products`, `product_images`, `product_pricing`.
- **Accounts:** `users`, `user_sessions`, `verifications`.
- **Orders:** `orders`, `payments`, `shipments`.

**Keys and constraints:**

- Every table has an `AUTO_INCREMENT` primary key.
- 16 foreign keys.
- Unique constraints on `users.email`, `user_sessions.token_hash`, `artisan_profiles.user_id`, `product_pricing.product_id`, `product_images.file_name`, category slug and name, `payments.reference`, and `shipments.order_id` and `tracking_code`.
- Indexes on status, owner and category columns.
- The CHECK constraints listed in section 4.

## 8. Remaining issues and what could not be tested

1. **Not tested on Oracle MySQL 8 itself.** The tests ran on MariaDB 10.11, which is MySQL-compatible. The script avoids MariaDB-only syntax (indexes sit inside `CREATE TABLE`, not in `CREATE INDEX IF NOT EXISTS`), but it hasn't been run on MySQL 8. CHECK constraints need MySQL 8.0.16+ or MariaDB 10.2+; MySQL 5.7 accepts them but ignores them, and the API still enforces every rule.
2. **CHECK constraints apply only to new tables.** An existing database keeps working, and its rules are enforced by the API; the startup upgrade adds columns but not constraints. To get the constraints, load `mysql_schema.sql` into a new database.
3. **Not tested on a real phone or in other browsers.** Only Chromium was tested; Edge, Firefox, Safari and real Android phones weren't.
4. **Some features are simulated:**
   - Payments (bKash, Nagad etc.) are demos; no money moves.
   - The NID check is a browser-only demo.
5. **AI and voice:**
   - Without `GEMINI_API_KEY`, the tutor gives built-in sample answers and voice typing works only in Chrome.
   - The free Bangla voice is Google Translate's unofficial service, so it needs internet and could stop working. It couldn't be tested against the real service from the test machine (the network was blocked); it was tested with a stand-in server.
6. **Uploaded files can be opened by anyone with the link.** Product photos and certificate files have random 32-character names and no sign-in check. That suits product photos; certificate files may need it later.
7. **Stock isn't returned if an order stops.** Ordered pieces come out of stock immediately, and there is no cancel or refund flow to put them back.
8. **Learning progress isn't in the database.** Module A progress (courses, quizzes, course certificates) is saved in the browser. It isn't shared across devices, and admins can't verify course certificates on the server.

## 9. How to run

**Requirements:** Node.js 22+, Python 3.11+, and optionally MySQL 5.7.7+/8 or MariaDB 10.3+. All commands are for Git Bash in the project folder.

```bash
python -m pip install -r requirements.txt
npm install
```

**SQLite (simplest):**

```bash
python -m backend.create_admin
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000      # terminal 1
npm run dev                                                                  # terminal 2 → http://localhost:3000
```

**MySQL.** First run this as the MySQL root user:

```sql
CREATE DATABASE shilposhikha CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'shilpo'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON shilposhikha.* TO 'shilpo'@'localhost';
```

Then, in terminal 1:

```bash
mysql -u shilpo -p shilposhikha < database/mysql_schema.sql                  # optional; the backend also creates tables
export DATABASE_URL="mysql+pymysql://shilpo:choose-a-password@127.0.0.1:3306/shilposhikha"
python -m backend.create_admin
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2 is unchanged: `npm run dev`.

**Demo personas.** Use a separate database:

```bash
export DATABASE_URL="sqlite:///./demo.db"        # or a separate MySQL database
python -m backend.seed_demo
SHILPO_DEMO_MODE=true python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

**Checks:**

```bash
npx tsc --noEmit && npm run build
python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
TEST_DATABASE_URL="mysql+pymysql://user:pass@127.0.0.1:3306/shilpo_test" python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
```

`TEST_DATABASE_URL` empties that database before each test, so never point it at real data.

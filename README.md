# ShilpoShikha (শিল্পশিখা)

Bangla-first handicraft learning and wholesale marketplace. The React + TypeScript + Tailwind frontend runs on an Express server (`server.ts`, Gemini AI routes under `/api/ai/*`). Accounts, the artisan marketplace (Module B), orders and payments run on the FastAPI backend in `backend/`; `server.ts` forwards every other `/api` request to it.

## Run locally

**Prerequisites:** Node.js 22+, Python 3.11+

Terminal 1, the FastAPI backend:

```bash
python -m pip install -r requirements.txt
python -m backend.create_admin          # first admin account (asks for name, email, password)
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2, the frontend:

```bash
npm install
npm run dev                             # http://localhost:3000
```

Production: `npm run build`, then `npm start` (serves `dist/`; keep FastAPI running). Images live in `public/images/`.

Optional: set `GEMINI_API_KEY` in `.env.local` for the AI tutor (without it, built-in fallback answers are used) and `BACKEND_URL` if FastAPI is not on `http://127.0.0.1:8000`.

### MySQL / MariaDB

SQLite (`shilposhikha.db`) is the default. For MySQL 5.7.7+/8 or MariaDB 10.3+:

```sql
CREATE DATABASE shilposhikha CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'shilpo'@'localhost' IDENTIFIED BY 'choose-a-password';
GRANT ALL PRIVILEGES ON shilposhikha.* TO 'shilpo'@'localhost';
```

```bash
mysql -u shilpo -p shilposhikha < database/mysql_schema.sql      # optional: the backend also creates the tables itself
export DATABASE_URL="mysql+pymysql://shilpo:choose-a-password@127.0.0.1:3306/shilposhikha"
python -m backend.create_admin
python -m uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Set `DATABASE_URL` in every terminal that runs a backend command (Windows PowerShell: `$env:DATABASE_URL="..."`). Tables are always utf8mb4 for Bangla text; older non-utf8mb4 tables are converted on startup. `database/mysql_schema.sql` is generated from the models with `python -m backend.export_mysql_schema`. In the `mysql` client use `--default-character-set=utf8mb4` to see Bangla correctly.

### Demo personas (presentations)

```bash
python -m backend.seed_demo             # Rabeya (learner), Morium (artisan), Tahmid (buyer), Dr. Shahana (admin) + 6 products
SHILPO_DEMO_MODE=true python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

With demo mode on, the account menu and dialog offer one-click persona sign-in. Use a separate demo database; do not enable demo mode in production.

## Module B: artisan and marketplace

A learner creates an artisan profile with skills and certificates and requests seller activation; an admin approves it (the account becomes an artisan). The artisan lists products with category, description, materials, size, stock, monthly capacity, minimum order (≥ 20 pieces), photos (1–6) and a cost-based price: material + labour (hours × hourly wage) + overhead + packaging + profit % of that cost. Products go Draft → Pending → Approved/Rejected (admin); approved products from active sellers appear in the wholesale marketplace, where buyers order at least the product's minimum and at most ready stock + one month of capacity.

Delivery is ৳120 (Dhaka) / ৳220 (Chattogram) / ৳300 (other districts) + ৳15 per piece; the advance is 50% of the product subtotal and the balance is paid after delivery. Payments are simulated; no money moves.

Learning (courses, quizzes, projects, course certificates), notifications and the NID check are browser-only demos in this version.

## Checks

```bash
npx tsc --noEmit
npm run build
python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
# the same tests on MySQL (the database is emptied before each test; never use a real one):
TEST_DATABASE_URL="mysql+pymysql://user:password@127.0.0.1:3306/shilpo_test" python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
```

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

Set `GEMINI_API_KEY` in the repository-root `.env.local` for Gemini text chat, project review, transcription, and speech synthesis. The key is loaded by the Node/Express server and is never exposed to browser code. Restart the Node server after changing it. If the key is missing or Gemini fails, AI requests show an error instead of presenting local content as a Gemini response. `BACKEND_URL` may be set if FastAPI is not on `http://127.0.0.1:8000`.

The Node server retries only explicit Gemini HTTP 429 rate-limit and HTTP 503 overload responses, with at most three total attempts, exponential backoff and jitter. It honors `Retry-After` when it falls within the bounded wait window; permanent quota exhaustion without a retry hint, timeouts, network errors, and other statuses are not retried. Chat and project review share the configured text model; transcription and TTS use separate models under the same API project. Text-mode replies do not automatically request TTS; voice mode can speak replies automatically, and replay reuses a small in-memory audio cache.

The Node server logs request IDs and elapsed time for HTTP and Gemini operations, plus operation/model, payload size, and sanitized failure status/category. These logs do not include prompts, transcripts, image/audio contents, or API keys.

### Bangla AI teacher: text and voice

The tutor keeps recent turns in the open chat and sends the selected craft category and lesson with each question. Gemini replies in English, natural Bangladeshi Bangla, or a code-switched mix matching the learner. The UI identifies Gemini replies and any legacy local fallback separately. Learners can switch between text and voice input. Voice recordings are processed for transcription only, shown in an editable field, and sent to the tutor only after the learner presses Send; recordings are held temporarily for transcription and are not saved by the app.

The microphone uses browser speech recognition with the `bn-BD` locale when available. If the browser speech service returns a network/service error, the app records a short utterance and sends it to Gemini 3.5 Transcribe with Bangla and English language hints. The transcript remains editable and is not sent to chat until the learner confirms it. Gemini TTS (`gemini-3.8-flash-tts`) generates speech on the server when `GEMINI_API_KEY` is configured; playback supports pause, resume, stop, and replay. If server TTS is unavailable, the UI identifies any device voice as local speech, not Gemini audio. Bangla fallback playback requires an exact `bn-BD` device voice; English fallback is used only for English-only text.

Gemini TTS audio is validated as a supported audio data URL before playback; WAV responses are checked for a RIFF/WAVE header. A successful API response confirms audio generation only, not that a physical device speaker played it audibly. Bangla STT should likewise be confirmed with real Bangla speech on the target microphone and device before being considered production-verified.

Google Cloud Speech-to-Text currently lists Bengali (Bangladesh), `bn-BD`, with the `chirp_2` model. Google Cloud Text-to-Speech lists Bengali (India), `bn-IN`, voices but no Bangladesh-specific `bn-BD` voice; this app therefore uses Gemini's Bangla TTS and requests the `bn-BD` language with a Bangladesh-Bangla style instruction instead of silently using `bn-IN`. The model supports Bangla, but its Bangladesh accent should be evaluated with local speakers before production use.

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

Learning (courses, quizzes, projects, course certificates), notifications and the NID check are browser-only demos in this version. AI project scores and feedback are preliminary; submissions remain pending until a trainer makes the final assessment.

## Checks

```bash
npx tsc --noEmit
npm run build
python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
# the same tests on MySQL (the database is emptied before each test; never use a real one):
TEST_DATABASE_URL="mysql+pymysql://user:password@127.0.0.1:3306/shilpo_test" python -m unittest backend.test_main backend.test_marketplace backend.test_frontend_api
```

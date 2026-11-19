# শিল্পশিখা

A Bengali-first learning and assessment module for seven Bangladeshi craft traditions. The React app saves learner progress in browser storage and uses the Python API for persistent progress, quiz attempts, and project photos in MySQL.

## Run the app

```sh
npm install
npm run dev
```

Open the Vite URL printed in the terminal. To enable the Python API, install Python 3.10 or later and run this in another terminal:

```sh
python -m pip install -r requirements.txt
python backend/server.py
```

The API listens on `http://127.0.0.1:8000`; Vite proxies `/api` requests to it. The ignored `.env` file is preconfigured for the local XAMPP defaults (`127.0.0.1:3306`, MySQL user `root`, blank password). If your MySQL root account has a password, set `SHILPO_DB_PASSWORD` in `.env`. On startup, the API creates the `shilposhikha` database, its tables, and the named learner and assessor records. Project photos are stored in the ignored `backend/uploads/` folder.

For integration with Member 3 authentication, set `SHILPO_AUTH_JWT_SECRET` to the same HS256 signing secret used by the account API. Optional issuer and audience checks use `SHILPO_AUTH_JWT_ISSUER` and `SHILPO_AUTH_JWT_AUDIENCE`. The browser reads the access token from `localStorage` key `shilposhikha.accessToken`. Keep the auth secret empty only for local development; see [docs/module-integration.md](docs/module-integration.md) for the shared claims and endpoints.

For Member 3's OpenAI-compatible provider, set `AI_API_URL` to its full chat-completions endpoint, `AI_API_KEY` to its secret key, and `AI_MODEL` to the required model. Keep the key only in the ignored `.env`; restart the Python API after changing it. The signed-in learner's name and progress are loaded from the session and MySQL summary; the standalone local account is only shown while shared authentication is not configured.

## Learning and assessment flow

- Select any of seven crafts and one of three levels.
- Read three Bengali lessons; the next lesson unlocks after completion and a quiz score of at least 70%.
- Submit a JPG, PNG, or WebP practical-project photo (up to 5 MB) with a short note.
- Switch to `মূল্যায়ক` to approve the pending submission or request a revision. Approval unlocks the next learning step.
- Progress remains available in local browser storage when the API is offline; the connection indicator reports API and database availability.
- Learner and assessor records use the project identities `learner-rupa-akter` and `craft-assessor`.

## AI feedback handoff

`POST /api/ai/feedback` returns a local practice tip until Member 3 provides an endpoint. Set `AI_FEEDBACK_URL` to that service URL; optionally set `AI_FEEDBACK_TOKEN` for a bearer token. The provider should accept the learner context JSON and return `{"feedback":"..."}`. Provider errors fall back to the local tip.

Inside each lesson, the learner can ask the contextual tutor a question. `POST /api/ai/tutor` uses `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL` to send lesson context to the chat-completions provider. Set `AI_TUTOR_URL` and `AI_TUTOR_TOKEN` only if Member 3 supplies a dedicated tutor endpoint; it takes precedence over the shared chat-completions settings. Until either is configured, the API returns clearly labeled lesson-context guidance rather than generated AI.

## Database

The API initializes MySQL automatically. To initialize it manually in phpMyAdmin instead, import `database/mysql_schema.sql`; the server will then use the same schema and named account records.

## Checks

```sh
npm run build
```

The Python API dependencies are listed in `requirements.txt`.
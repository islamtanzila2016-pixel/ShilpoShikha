# Deploying ShilpoShikha on Vercel

Vercel hosts the React site and the Gemini AI routes (`/api/ai/*`, served by `api/index.ts`).
The FastAPI backend (accounts, marketplace, orders, uploads) cannot run on Vercel because it needs a
persistent database and disk, so it runs on a separate host and Vercel forwards every other `/api` call to it.

## 1. Deploy the backend (Railway or similar)

1. Create a MySQL database and a Python service from this repo.
2. Start command: `python -m uvicorn backend.main:app --host 0.0.0.0 --port $PORT`
3. Environment variables on the backend service:
   - `DATABASE_URL=mysql+pymysql://USER:PASSWORD@HOST:3306/DBNAME`
   - `SHILPO_UPLOAD_DIR=/data/uploads` and mount a persistent volume at `/data`
     (without a volume, uploaded photos and certificates disappear on every redeploy)
   - Do NOT set `SHILPO_DEMO_MODE` (demo personas are for presentations only).
4. Once, from the backend's shell: `python -m backend.create_admin`
5. Note the public URL, e.g. `https://shilposhikha-api.up.railway.app`

## 2. Point Vercel at the backend

In `vercel.json`, replace `https://YOUR-BACKEND-URL` with the backend URL from step 1 (no trailing slash).

## 3. Deploy the site

1. Push this repo to GitHub.
2. At https://vercel.com/new import the repo. Vercel detects Vite; the build command and output
   directory are already set in `vercel.json`.
3. Add the environment variable `GEMINI_API_KEY` (optional; without it the AI tutor uses its built-in answers).
4. Deploy.

## Notes

- The AI routes run as a serverless function with a 4.5 MB request limit, so very large photos sent to
  project review can fail. Product and certificate uploads go straight to the backend and are not affected.
- `BACKEND_URL` is only used by `npm run dev` / `npm start`; Vercel uses the rewrite in `vercel.json`.

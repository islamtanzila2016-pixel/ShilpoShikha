// Vercel serverless entry. vercel.json rewrites /api/ai/* here; the Express routes (Gemini tutor,
// project review, text-to-speech, transcription) live in server.ts. Every other /api request is
// rewritten by vercel.json straight to the FastAPI backend and never reaches this function.
import { app } from '../server.ts';

export default app;

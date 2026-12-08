import express from 'express';
import dotenv from 'dotenv';
import { existsSync } from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { createGeminiFetch, GeminiRetryError } from './geminiFetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
  path: [path.join(__dirname, '.env.local'), path.join(__dirname, '.env')].filter((file) =>
    existsSync(file),
  ),
});

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use((req, res, next) => {
  const incomingId = req.header('x-request-id');
  const requestId = incomingId && /^[a-zA-Z0-9-]{1,64}$/.test(incomingId)
    ? incomingId
    : randomUUID();
  const startedAt = process.hrtime.bigint();
  res.locals.requestId = requestId;
  res.setHeader('X-Request-ID', requestId);
  res.on('finish', () => {
    console.info(JSON.stringify({
      event: 'http.request.complete',
      requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
    }));
  });
  next();
});

// Everything under /api except /api/ai/* belongs to the FastAPI backend (accounts, artisan
// marketplace, orders, uploads). It is streamed through untouched, so this must run before
// express.json(), which would otherwise consume JSON and multipart (photo upload) bodies.
const BACKEND_URL = process.env.BACKEND_URL || 'http://127.0.0.1:8000';

app.use((req, res, next) => {
  if (!req.url.startsWith('/api/') || req.url.startsWith('/api/ai/')) return next();
  const target = new URL(req.originalUrl, BACKEND_URL);
  const client = target.protocol === 'https:' ? https : http;
  const upstream = client.request(
    target,
    { method: req.method, headers: { ...req.headers, host: target.host } },
    (response) => {
      res.writeHead(response.statusCode || 502, response.headers);
      response.pipe(res);
    },
  );
  upstream.on('error', () => {
    if (res.headersSent) {
      res.end();
      return;
    }
    // api.ts translates this detail into a Bangla "server not running" message.
    res.status(502).json({ detail: 'The ShilpoShikha API is not reachable.' });
  });
  req.pipe(upstream);
});

app.use(express.json({ limit: '10mb' }));

// Initialize Google Gen AI with telemetry header
const apiKey = process.env.GEMINI_API_KEY?.trim();
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      apiVersion: 'v1beta',
      timeout: 60_000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
      retryOptions: { attempts: 1 },
      fetch: createGeminiFetch(),
    },
  });
}

const GEMINI_TEXT_MODEL = 'gemini-3.8-flash';
const GEMINI_TRANSCRIPTION_MODEL = 'gemini-3.5-transcribe';
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-tts';

function geminiErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const status = 'status' in error ? error.status : undefined;
  return typeof status === 'number' ? status : undefined;
}

function geminiFailureCategory(error: unknown): string {
  const status = geminiErrorStatus(error);
  if (status === 429) return 'rate_limited_or_quota';
  if (status === 503) return 'provider_unavailable';
  if (status === 404) return 'model_unavailable';
  if (status === 400) return 'invalid_request';
  if (status === 401 || status === 403) return 'authentication_or_access';
  if (error instanceof Error && (error.name === 'AbortError' || /timeout|timed out/i.test(error.message))) {
    return 'timeout';
  }
  return 'provider_or_network_error';
}

async function measuredGeminiRequest<T>(
  requestId: string,
  operation: string,
  payloadBytes: number,
  request: () => Promise<T>,
): Promise<T> {
  const startedAt = process.hrtime.bigint();
  console.info(JSON.stringify({
    event: 'gemini.request.start',
    requestId,
    operation,
    model: operation === 'chat' || operation === 'project_review'
      ? GEMINI_TEXT_MODEL
      : operation === 'speech_generation'
        ? GEMINI_TTS_MODEL
        : GEMINI_TRANSCRIPTION_MODEL,
    payloadBytes,
  }));
  try {
    const result = await request();
    console.info(JSON.stringify({
      event: 'gemini.request.complete',
      requestId,
      operation,
      outcome: 'success',
      durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
    }));
    return result;
  } catch (error) {
    console.warn(JSON.stringify({
      event: 'gemini.request.complete',
      requestId,
      operation,
      outcome: 'failure',
      status: geminiErrorStatus(error) ?? null,
      category: geminiFailureCategory(error),
      durationMs: Number(process.hrtime.bigint() - startedAt) / 1_000_000,
    }));
    throw error;
  }
}

function geminiErrorPayload(error: unknown): {
  code?: string;
  message?: string;
  retryAfterMs?: number;
  quotaExhausted?: boolean;
} {
  if (error instanceof GeminiRetryError) {
    return {
      code: error.providerCode,
      message: error.providerMessage,
      retryAfterMs: error.retryAfterMs,
      quotaExhausted: error.quotaExhausted,
    };
  }
  if (!(error instanceof Error)) return {};
  try {
    const payload: unknown = JSON.parse(error.message);
    if (typeof payload !== 'object' || payload === null || !('error' in payload)) return {};
    const details = payload.error;
    if (typeof details !== 'object' || details === null) return {};
    return {
      code: 'status' in details && typeof details.status === 'string' ? details.status : undefined,
      message: 'message' in details && typeof details.message === 'string' ? details.message : undefined,
    };
  } catch {
    return {};
  }
}

function respondWithGeminiError(
  res: express.Response,
  operation: string,
  error: unknown,
) {
  const upstreamStatus = geminiErrorStatus(error);
  const providerError = geminiErrorPayload(error);
  const timedOut =
    error instanceof Error &&
    (error.name === 'AbortError' || /timeout|timed out/i.test(`${error.name} ${error.message}`));
  console.error(
    `Gemini ${operation} failed${upstreamStatus ? ` (HTTP ${upstreamStatus})` : ''}${providerError.code ? ` (${providerError.code})` : ''}`,
  );

  if (timedOut) {
    return res.status(504).json({
      error: 'Gemini উত্তর দিতে বেশি সময় নিচ্ছে। আবার চেষ্টা করুন।',
      source: 'unavailable',
    });
  }
  if (upstreamStatus === 401 || upstreamStatus === 403) {
    return res.status(502).json({
      error: 'Gemini API key বা API access যাচাই করা যায়নি। সার্ভার কনফিগারেশন দেখুন।',
      source: 'unavailable',
    });
  }
  if (upstreamStatus === 429) {
    const quotaExhausted =
      providerError.quotaExhausted ||
      /quota.{0,80}(?:exceeded|exhausted)|(?:exceeded|exhausted).{0,80}quota|per[_ ]day|billing.{0,40}(?:plan|limit)/i.test(
        providerError.message || '',
      );
    if (!quotaExhausted && providerError.retryAfterMs !== undefined) {
      const retryAfterSeconds = Math.ceil(providerError.retryAfterMs / 1_000);
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(503).json({
        error: `Gemini-তে এখন অনেক অনুরোধ যাচ্ছে। ${retryAfterSeconds} সেকেন্ড পরে আবার চেষ্টা করুন।`,
        retryAfterSeconds,
        source: 'unavailable',
      });
    }
    return res.status(503).json({
      error: quotaExhausted
        ? 'Gemini API-র কোটা শেষ হয়েছে। Google AI Studio-তে প্রকল্পের কোটা ও বিলিং পরীক্ষা করুন।'
        : 'Gemini-তে এখন অনেক অনুরোধ যাচ্ছে। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।',
      source: 'unavailable',
    });
  }
  if (upstreamStatus === 503) {
    if (providerError.retryAfterMs !== undefined) {
      const retryAfterSeconds = Math.ceil(providerError.retryAfterMs / 1_000);
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(503).json({
        error: `Gemini সেবা সাময়িকভাবে ব্যস্ত। ${retryAfterSeconds} সেকেন্ড পরে আবার চেষ্টা করুন।`,
        retryAfterSeconds,
        source: 'unavailable',
      });
    }
    return res.status(503).json({
      error: 'Gemini সেবা সাময়িকভাবে ব্যস্ত। কিছুক্ষণ অপেক্ষা করে আবার চেষ্টা করুন।',
      source: 'unavailable',
    });
  }
  if (upstreamStatus === 404) {
    return res.status(502).json({
      error: 'Gemini মডেলটি পাওয়া যায়নি। সার্ভারের মডেল কনফিগারেশন পরীক্ষা করুন।',
      source: 'unavailable',
    });
  }
  if (upstreamStatus === 400) {
    return res.status(502).json({
      error: 'Gemini অনুরোধটি গ্রহণ করেনি। অনুরোধের কনফিগারেশন পরীক্ষা করুন।',
      source: 'unavailable',
    });
  }
  return res.status(502).json({
    error: 'Gemini সেবায় সমস্যা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    source: 'unavailable',
  });
}

// Craft assistant endpoint (Bangla-first)
app.post('/api/ai/ask-craft', async (req, res) => {
  try {
    const { prompt, craftCategory, lessonTitle, history } = req.body || {};
    if (typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    if (prompt.length > 2000) {
      return res.status(413).json({ error: 'Prompt is too long.' });
    }

    if (!ai) {
      return res.status(503).json({
        error: 'Gemini is not configured. Set GEMINI_API_KEY in the project-root .env.local and restart the Node service.',
        source: 'unavailable',
      });
    }

    const systemInstruction = `You are "শিল্পশিখা এআই সহায়িকা" (ShilpoShikha AI Craft Tutor), a warm, patient craft teacher for rural women and beginner artisans in Bangladesh.
Craft categories covered: Hogla leaf (হোগলা পাতা), Jute (পাট), Water-hyacinth (কচুরিপানা), Bamboo (বাঁশ), Cane (বেত), Nakshi Kantha (নকশি কাঁথা), Shataranji (শতরঞ্জি).
Context craft category: ${craftCategory || 'সাধারণ হস্তশিল্প'}
Context lesson: ${lessonTitle || 'সাধারণ প্রশিক্ষণ'}

Guidelines:
1. Follow the learner's language: answer in natural Bangladeshi Bangla for Bangla questions, English for English questions, and comfortably code-switch when the learner mixes Bangla and English. Understand informal Bangla and Banglish. Do not translate unless asked.
2. Use simple, respectful words and "আপনি". Explain one clear step at a time, with practical local craft examples; avoid unnecessary technical terms.
3. Keep the current craft category and lesson in mind. Use the conversation history to understand follow-up questions; do not repeat the welcome or ask the learner to restate context.
4. Be encouraging and patient. If a question is unclear, ask one short clarifying question instead of guessing.
5. When helpful, name familiar tools and materials (সুঁই, কাঁচি, তাঁত, পাট, হোগলা পাতা), safe preparation, quality checks, and fair pricing. Keep answers concise and easy to follow aloud.`;

    const contents: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
    if (Array.isArray(history)) {
      for (const msg of history.slice(-12)) {
        if (
          !msg ||
          (msg.sender !== 'user' && msg.sender !== 'ai') ||
          typeof msg.text !== 'string' ||
          !msg.text.trim()
        ) {
          continue;
        }
        const role = msg.sender === 'user' ? 'user' : 'model';
        const previous = contents[contents.length - 1];
        if (previous?.role === role) {
          previous.parts[0].text += `\n${msg.text.slice(0, 4000)}`;
        } else {
          contents.push({ role, parts: [{ text: msg.text.slice(0, 4000) }] });
        }
      }
    }
    while (contents[0]?.role === 'model') contents.shift();

    contents.push({
      role: 'user',
      parts: [{ text: prompt.trim() }],
    });

    const response = await measuredGeminiRequest(
      res.locals.requestId,
      'chat',
      Buffer.byteLength(JSON.stringify({ systemInstruction, contents }), 'utf8'),
      () => ai!.models.generateContent({
        model: GEMINI_TEXT_MODEL,
        contents,
        config: {
          systemInstruction,
        },
      }),
    );

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({
        error: 'Gemini কোনো লেখা উত্তর দেয়নি। আবার চেষ্টা করুন।',
        source: 'unavailable',
      });
    }
    return res.json({
      reply,
      source: 'gemini',
      model: GEMINI_TEXT_MODEL,
    });
  } catch (error: any) {
    return respondWithGeminiError(res, 'text request', error);
  }
});

// Project review endpoint (Bangla-first)
app.post('/api/ai/review-project', async (req, res) => {
  try {
    const { craftCategory, lessonTitle, projectDescription, imageBase64, assessmentCriteria } = req.body;

    if (!ai) {
      return res.status(503).json({
        error: 'Gemini is not configured. Set GEMINI_API_KEY in the project-root .env.local and restart the Node service.',
        source: 'unavailable',
      });
    }

    const systemInstruction = `You are the Master Craft Examiner for ShilpoShikha (শিল্পশিখা ব্যবহারিক পরীক্ষা মূল্যায়নকারী).
Evaluate a rural artisan learner's practical project submission in Bangladesh.
Craft: ${craftCategory}
Lesson/project: ${lessonTitle}
Assessment criteria:
${Array.isArray(assessmentCriteria)
  ? assessmentCriteria
      .filter((item: unknown): item is string => typeof item === 'string')
      .slice(0, 10)
      .map((item: string) => item.slice(0, 200))
      .join('\n')
  : 'সেলাইয়ের সমতা, ফোঁড়ের দূরত্ব, সারিবদ্ধতা, নকশার সম্পূর্ণতা এবং কৌশলের যথার্থতা।'}

Evaluate only what is visible in the submitted photo and stated in the description. Score the criteria consistently, explain uncertainty when image evidence is insufficient, and treat every score and pass recommendation as preliminary for a human trainer to review.

Respond in strict JSON with:
{
  "score": number (0-100),
  "isApproved": boolean (score >= 70; preliminary recommendation only, never final approval),
  "strengths": string[] (2-3 points in Bangla praising craftsmanship),
  "areasForImprovement": string[] (1-2 constructive points in Bangla for refinement),
  "overallFeedback": string (3-4 sentences in Bangla encouraging the artisan and giving actionable quality advice),
  "badgeEarned": string (e.g., "দক্ষ বুননশিল্পী" or "উন্নতিশীল শিক্ষার্থী")
}`;

    const parts: any[] = [];
    if (imageBase64 !== undefined) {
      if (typeof imageBase64 !== 'string' || imageBase64.length > 7_000_000) {
        return res.status(413).json({
          error: 'প্রকল্পের ছবিটি ৫MB-এর বেশি। ছোট ছবি দিয়ে আবার চেষ্টা করুন।',
          source: 'unavailable',
        });
      }
      const imageMatch = imageBase64.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/i);
      if (!imageMatch) {
        return res.status(415).json({
          error: 'প্রকল্পের ছবি PNG, JPG বা WebP হতে হবে।',
          source: 'unavailable',
        });
      }
      parts.push({
        inlineData: {
          mimeType: imageMatch[1].toLowerCase(),
          data: imageMatch[2],
        },
      });
    }

    parts.push({
      text: `প্রকল্পের বিবরণ: ${projectDescription || 'শিক্ষার্থী তার হস্তশিল্প কাজটি সম্পন্ন করে ছবি জমা দিয়েছে।'}. অনুগ্রহ করে বুনন, সমতা, ফিনিশিং ও রঙ সমন্বয় মূল্যায়ন করুন।`,
    });

    const payloadBytes = Buffer.byteLength(JSON.stringify({ systemInstruction, parts }), 'utf8');
    const response = await measuredGeminiRequest(
      res.locals.requestId,
      'project_review',
      payloadBytes,
      () => ai!.models.generateContent({
        model: GEMINI_TEXT_MODEL,
        contents: { parts },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      }),
    );

    const parsed: unknown = JSON.parse(response.text || '{}');
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('score' in parsed) ||
      typeof parsed.score !== 'number' ||
      parsed.score < 0 ||
      parsed.score > 100 ||
      !('strengths' in parsed) ||
      !Array.isArray(parsed.strengths) ||
      !parsed.strengths.every((item) => typeof item === 'string') ||
      !('areasForImprovement' in parsed) ||
      !Array.isArray(parsed.areasForImprovement) ||
      !parsed.areasForImprovement.every((item) => typeof item === 'string') ||
      !('overallFeedback' in parsed) ||
      typeof parsed.overallFeedback !== 'string' ||
      !('badgeEarned' in parsed) ||
      typeof parsed.badgeEarned !== 'string'
    ) {
      return res.status(502).json({
        error: 'Gemini-এর প্রকল্প মূল্যায়নটি যাচাই করা যায়নি। আবার চেষ্টা করুন।',
        source: 'unavailable',
      });
    }
    return res.json({
      ...parsed,
      isApproved: parsed.score >= 70,
      source: 'gemini',
      model: GEMINI_TEXT_MODEL,
    });
  } catch (err: any) {
    return respondWithGeminiError(res, 'project review', err);
  }
});

// Bangla text-to-speech stays server-side so the Gemini API key is never sent to the browser.
app.post('/api/ai/text-to-speech', async (req, res) => {
  const { text } = req.body || {};
  if (!text || typeof text !== 'string') {
    return res.status(400).json({ error: 'Text is required' });
  }
  // Clean markdown formatting for natural speech delivery
  const cleanText = text
    .replace(/[*#_`~>❖]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 800);

  if (!ai) {
    return res.status(503).json({
      error: 'বাংলা ভয়েসের জন্য সার্ভারে GEMINI_API_KEY সেট করা নেই।',
      source: 'unavailable',
    });
  }

  try {
    const interaction = await measuredGeminiRequest(
      res.locals.requestId,
      'speech_generation',
      Buffer.byteLength(cleanText, 'utf8'),
      () => ai!.interactions.create({
        model: GEMINI_TTS_MODEL,
        input: [{
        type: 'user_input',
        content: [{
          type: 'text',
          text: cleanText,
          annotations: [{
            type: 'speech_metadata',
            style: 'Speak in natural, warm Bangladeshi Bangla. Use a gentle, clear pace for a beginner craft learner.',
          }],
        }],
      }],
      response_format: { type: 'audio' },
      store: false,
        generation_config: {
          speech_config: [{
            voice: 'Kore',
            language: /[\u0980-\u09ff]/.test(cleanText) ? 'bn-BD' : 'en-US',
          }],
        },
      }),
    );
    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'Gemini বাংলা অডিও তৈরি করতে পারেনি।' });
    }
    const mimeType = audio.mime_type?.split(';')[0].trim().toLowerCase();
    const supportedAudioTypes = new Set([
      'audio/wav',
      'audio/mpeg',
      'audio/ogg',
      'audio/mp4',
      'audio/webm',
      'audio/aac',
    ]);
    if (
      !mimeType ||
      !supportedAudioTypes.has(mimeType) ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(audio.data)
    ) {
      return res.status(502).json({
        error: 'Gemini এমন অডিও তৈরি করেছে যা এই অ্যাপে চালানো যাচ্ছে না।',
        source: 'unavailable',
      });
    }
    if (
      mimeType === 'audio/wav' &&
      (() => {
        const bytes = Buffer.from(audio.data, 'base64');
        return bytes.length < 12 || bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE';
      })()
    ) {
      return res.status(502).json({
        error: 'Gemini-এর WAV অডিও ফাইলটি সঠিক নয়। আবার চেষ্টা করুন।',
        source: 'unavailable',
      });
    }
    return res.json({
      audioDataUrl: `data:${mimeType};base64,${audio.data}`,
      source: 'gemini',
      model: GEMINI_TTS_MODEL,
    });
  } catch (error: any) {
    return respondWithGeminiError(res, 'speech generation', error);
  }
});

// Browser speech recognition is preferred; this route transcribes recorded audio after browser service failures.
app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body || {};
    if (typeof audioBase64 !== 'string' || !audioBase64) {
      return res.status(400).json({ error: 'Audio data is required' });
    }
    if (audioBase64.length > 9_000_000) {
      return res.status(413).json({ error: 'অডিওটি বেশি বড়। ৩০ সেকেন্ডের মধ্যে আবার রেকর্ড করুন।' });
    }
    if (!ai) {
      return res.status(503).json({
        error: 'ভয়েস টাইপিং এখন চালু নেই (সার্ভারে GEMINI_API_KEY সেট করা হয়নি)। প্রশ্নটি লিখে পাঠান, অথবা Chrome ব্রাউজারে মাইক্রোফোন ব্যবহার করুন।',
        source: 'unavailable',
      });
    }

    const dataUrlMatch = audioBase64.match(/^data:(audio\/[^;]+);base64,(.+)$/i);
    const cleanData = dataUrlMatch ? dataUrlMatch[2] : audioBase64;
    const contentType = (dataUrlMatch?.[1] || mimeType).split(';')[0].trim().toLowerCase();
    const supportedAudioTypes = new Set([
      'audio/webm',
      'audio/ogg',
      'audio/mp4',
      'audio/wav',
      'audio/mpeg',
      'audio/aac',
      'audio/flac',
      'audio/opus',
    ]);
    if (!supportedAudioTypes.has(contentType)) {
      return res.status(415).json({
        error: 'এই অডিও ফরম্যাটটি সমর্থিত নয়। আবার রেকর্ড করুন বা লিখে প্রশ্ন করুন।',
      });
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleanData)) {
      return res.status(400).json({ error: 'অডিও ডেটা পড়া যায়নি। আবার রেকর্ড করুন।' });
    }

    const interaction = await measuredGeminiRequest(
      res.locals.requestId,
      'transcription',
      Math.ceil(cleanData.length * 0.75),
      () => ai!.interactions.create({
        model: GEMINI_TRANSCRIPTION_MODEL,
        input: [{
        type: 'audio',
        data: cleanData,
        mime_type: contentType,
      }],
      store: false,
        generation_config: {
          transcription_config: {
            language_codes: ['bn-BD', 'en-US'],
          },
        },
      }),
    );

    const transcription = interaction.output_text?.trim();
    if (!transcription) {
      return res.status(502).json({
        error: 'কথাটি স্পষ্টভাবে লেখা যায়নি। আবার বলুন, অথবা লিখে প্রশ্ন করুন।',
        source: 'unavailable',
      });
    }
    return res.json({
      transcription,
      source: 'gemini',
      model: GEMINI_TRANSCRIPTION_MODEL,
    });
  } catch (err: any) {
    return respondWithGeminiError(res, 'audio transcription', err);
  }
});
// Vite middleware in dev or static files in production
async function startServer() {
  // `npm start` passes --production (works on Windows too, unlike NODE_ENV=production in the script).
  const production = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
  if (!production) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    // 0.0.0.0 only means "all network interfaces"; browsers open the app at localhost.
    console.log(`ShilpoShikha server running on http://localhost:${PORT}`);
  });
}

startServer();

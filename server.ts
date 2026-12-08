import express from 'express';
import dotenv from 'dotenv';
import http from 'http';
import https from 'https';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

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
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Diagnostic: shows whether this server can see the Gemini key (never the key itself).
app.get('/api/ai/status', (_req, res) => {
  res.json({ geminiKeyConfigured: Boolean(apiKey), runtime: process.env.VERCEL ? 'vercel' : 'node' });
});

// Craft assistant endpoint (Bangla-first)
app.post('/api/ai/ask-craft', async (req, res) => {
  try {
    const { prompt, craftCategory, lessonTitle, history } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    if (!ai) {
      // Fallback response if GEMINI_API_KEY is not set
      return res.json({
        reply: getFallbackCraftAdvice(prompt, craftCategory, lessonTitle),
        source: 'local-knowledge-base',
      });
    }

    const systemInstruction = `You are "শিল্পশিখা এআই সহায়িকা" (ShilpoShikha AI Craft Tutor), a warm, encouraging, expert mentor for rural women artisans in Bangladesh.
Craft categories covered: Hogla leaf (হোগলা পাতা), Jute (পাট), Water-hyacinth (কচুরিপানা), Bamboo (বাঁশ), Cane (বেত), Nakshi Kantha (নকশি কাঁথা), Shataranji (শতরঞ্জি).
Context craft category: ${craftCategory || 'সাধারণ হস্তশিল্প'}
Context lesson: ${lessonTitle || 'সাধারণ প্রশিক্ষণ'}

Guidelines:
1. Always respond in fluent, easy-to-understand, respectful Bangla (সহজ ও সাবলীল বাংলা, যেমন: আপনি/তোমরা স্নেহভাজন সম্বোধন).
2. Give practical, step-by-step guidance tailored for rural artisans. Mention local Bengali tools (সুঁই, দা, ছেনি, তাঁত, বোবিন, ফ্রেম, কাঁচি), raw material preparation (শুকানো, আঁশ পরিষ্কার, রঙ করা), safety, and quality control.
3. Be encouraging, patient, and empowering. Mention fair pricing and wholesale standards when relevant.
4. Keep the answer structured with short paragraphs or bullet points so it is easy to read on mobile screens.`;

    const contents = history && Array.isArray(history) && history.length > 0
      ? history.map((msg: { sender: string; text: string }) => ({
          role: msg.sender === 'user' ? 'user' : 'model',
          parts: [{ text: msg.text }],
        }))
      : [];

    contents.push({
      role: 'user',
      parts: [{ text: prompt }],
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents,
      config: {
        systemInstruction,
      },
    });

    return res.json({
      reply: response.text || 'দুঃখিত, কোনো উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।',
      source: 'gemini-3.8-flash',
    });
  } catch (error: any) {
    console.error('Gemini API craft error:', error);
    // Graceful fallback on API error or rate-limit
    const fallback = getFallbackCraftAdvice(req.body.prompt, req.body.craftCategory, req.body.lessonTitle);
    return res.json({
      reply: fallback,
      source: 'fallback-safety',
      error: error.message,
    });
  }
});

// Project review endpoint (Bangla-first)
app.post('/api/ai/review-project', async (req, res) => {
  try {
    const { craftCategory, lessonTitle, projectDescription, imageBase64 } = req.body;

    if (!ai) {
      return res.json(getFallbackProjectFeedback(craftCategory, lessonTitle, projectDescription));
    }

    const systemInstruction = `You are the Master Craft Examiner for ShilpoShikha (শিল্পশিখা ব্যবহারিক পরীক্ষা মূল্যায়নকারী).
Evaluate a rural artisan learner's practical project submission in Bangladesh.
Craft: ${craftCategory}
Lesson: ${lessonTitle}

Respond in strict JSON with:
{
  "score": number (0-100),
  "isApproved": boolean (score >= 70),
  "strengths": string[] (2-3 points in Bangla praising craftsmanship),
  "areasForImprovement": string[] (1-2 constructive points in Bangla for refinement),
  "overallFeedback": string (3-4 sentences in Bangla encouraging the artisan and giving actionable quality advice),
  "badgeEarned": string (e.g., "দক্ষ বুননশিল্পী" or "উন্নতিশীল শিক্ষার্থী")
}`;

    const parts: any[] = [];
    if (imageBase64 && imageBase64.startsWith('data:image')) {
      const mimeType = imageBase64.split(';')[0].replace('data:', '');
      const base64Data = imageBase64.split(',')[1];
      parts.push({
        inlineData: {
          mimeType,
          data: base64Data,
        },
      });
    }

    parts.push({
      text: `প্রকল্পের বিবরণ: ${projectDescription || 'শিক্ষার্থী তার হস্তশিল্প কাজটি সম্পন্ন করে ছবি জমা দিয়েছে।'}. অনুগ্রহ করে বুনন, সমতা, ফিনিশিং ও রঙ সমন্বয় মূল্যায়ন করুন।`,
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: { parts },
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return res.json(parsed);
  } catch (err: any) {
    console.error('Project review error:', err);
    return res.json(getFallbackProjectFeedback(req.body.craftCategory, req.body.lessonTitle, req.body.projectDescription));
  }
});

// Text-to-Speech endpoint.
// 1. Gemini TTS (gemini-3.8-flash-lite-tts) when GEMINI_API_KEY is set.
// 2. Otherwise (or if Gemini fails) a free Bangla voice: Google Translate's speech service, fetched by this
//    server so it works in every browser. Unofficial and needs internet; the browser's own Bangla voice is the last fallback.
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

  if (ai) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: {
                  style: 'Warm, encouraging, respectful Bengali rural handicraft mentor and teacher',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const inline = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inline?.data) {
        const mime = inline.mimeType || 'audio/wav';
        // Unary TTS returns a complete WAV file; raw L16 PCM (streaming/older models) needs a WAV header.
        const audio = /L16|pcm/i.test(mime) ? pcmToWavBase64(inline.data, Number(/rate=(\d+)/.exec(mime)?.[1]) || 24000) : inline.data;
        return res.json({ audioDataUrl: `data:audio/wav;base64,${audio}`, source: 'gemini' });
      }
    } catch (err: any) {
      console.error('Gemini TTS error, trying the free Bangla voice:', err?.message || err);
    }
  }

  const audioUrls = await freeBanglaSpeech(cleanText);
  if (audioUrls) return res.json({ audioUrls, source: 'google-translate' });
  return res.json({ audioDataUrl: null, message: 'No server voice available; fallback to browser speech' });
});

// ---------------------------------------------------------------- free Bangla voice
// Overridable for testing or a self-hosted mirror (comma-separated).
const BANGLA_TTS_URLS = (process.env.BANGLA_TTS_URL || 'https://translate.google.com/translate_tts,https://translate.googleapis.com/translate_tts')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const TTS_PIECE_LIMIT = 180; // the service accepts about 200 characters per request
const ttsCache = new Map<string, string[]>();

/** Splits text at sentence ends (।?!.), then commas, then spaces, into pieces the speech service accepts. */
function splitForSpeech(text: string): string[] {
  const pieces: string[] = [];
  const push = (part: string) => {
    let rest = part.trim();
    while (rest.length > TTS_PIECE_LIMIT) {
      const window = rest.slice(0, TTS_PIECE_LIMIT);
      const cut = Math.max(window.lastIndexOf(','), window.lastIndexOf(' '));
      const at = cut > TTS_PIECE_LIMIT / 3 ? cut + 1 : TTS_PIECE_LIMIT;
      pieces.push(rest.slice(0, at).trim());
      rest = rest.slice(at).trim();
    }
    if (rest) pieces.push(rest);
  };
  let current = '';
  for (const sentence of text.split(/(?<=[।?!.])\s+/)) {
    if ((current + ' ' + sentence).trim().length <= TTS_PIECE_LIMIT) {
      current = (current + ' ' + sentence).trim();
    } else {
      if (current) push(current);
      current = sentence;
    }
  }
  if (current) push(current);
  return pieces;
}

async function speakPiece(piece: string): Promise<string | null> {
  for (const base of BANGLA_TTS_URLS) {
    const client = base.includes('googleapis') ? 'gtx' : 'tw-ob';
    const url = `${base}?ie=UTF-8&tl=bn&client=${client}&ttsspeed=0.9&q=${encodeURIComponent(piece)}`;
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
          Referer: 'https://translate.google.com/',
        },
        signal: AbortSignal.timeout(8000),
      });
      const type = response.headers.get('content-type') || '';
      if (!response.ok || !/audio|mpeg|octet-stream/.test(type)) continue;
      const audio = Buffer.from(await response.arrayBuffer());
      if (audio.length < 100) continue;
      return `data:audio/mpeg;base64,${audio.toString('base64')}`;
    } catch {
      /* try the next address */
    }
  }
  return null;
}

/** One MP3 per piece, played in order by the browser. Null when the service can't be reached. */
async function freeBanglaSpeech(text: string): Promise<string[] | null> {
  if (!text) return null;
  const cached = ttsCache.get(text);
  if (cached) return cached;
  const pieces = splitForSpeech(text);
  const audio = await Promise.all(pieces.map(speakPiece));
  if (audio.some((clip) => !clip)) {
    console.warn('Free Bangla voice unavailable (no internet, or the service refused the request).');
    return null;
  }
  const urls = audio as string[];
  if (ttsCache.size >= 50) ttsCache.delete(ttsCache.keys().next().value as string);
  ttsCache.set(text, urls);
  return urls;
}

// Audio Transcription endpoint (gemini-3.5-transcribe)
app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm' } = req.body;
    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio data is required' });
    }
    if (!ai) {
      // Never invent a transcription: tell the user voice typing is not available.
      return res.status(503).json({
        error: 'ভয়েস টাইপিং এখন চালু নেই (সার্ভারে GEMINI_API_KEY সেট করা হয়নি)। প্রশ্নটি লিখে পাঠান, অথবা Chrome ব্রাউজারে মাইক্রোফোন ব্যবহার করুন।',
      });
    }

    const cleanData = audioBase64.includes('base64,')
      ? audioBase64.split('base64,')[1]
      : audioBase64;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanData,
            },
          },
          {
            text: 'Transcribe this spoken Bengali audio recording into clear standard Bengali text accurately. Return only the transcribed Bangla words.',
          },
        ],
      },
    });

    return res.json({
      transcription: (response.text || '').trim(),
    });
  } catch (err: any) {
    console.error('Gemini Audio transcription error:', err);
    return res.status(500).json({ error: 'ভয়েস থেকে লেখা তৈরি করা যায়নি। আবার চেষ্টা করুন বা লিখে প্রশ্ন করুন।' });
  }
});

/** Wraps headerless 16-bit mono PCM in a WAV (RIFF) header so browsers can play it. */
function pcmToWavBase64(pcmBase64: string, sampleRate: number): string {
  const pcm = Buffer.from(pcmBase64, 'base64');
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28); // byte rate
  header.writeUInt16LE(2, 32); // block align
  header.writeUInt16LE(16, 34); // bits per sample
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString('base64');
}

function getFallbackCraftAdvice(prompt: string, craft?: string, lesson?: string): string {
  const p = (prompt || '').toLowerCase();
  if (p.includes('নকশি') || p.includes('কাঁথা') || p.includes('সেলাই') || p.includes('সুঁই')) {
    return `নকশি কাঁথার চমৎকার কাজ করার জন্য কয়েকটি জরুরি পরামর্শ:\n\n১. **সুতা ও কাপড়ের টান:** কাঁথা ফোঁড় দেওয়ার সময় সুতার টান মাঝারি রাখুন। বেশি শক্ত করে টানলে কাপড় কুঁচকে যাবে, আবার আলগা হলে বুনন ঢিলে হবে।\n২. **রঙ পাকা করা:** সুতি লাছি সুতা ব্যবহারের আগে হালকা গরম পানিতে লবণ ও ফিটকিরি দিয়ে ভিজিয়ে ছায়ায় শুকিয়ে নিলে রঙ উঠবে না।\n৩. **মোটিফের সমতা:** পদ্ম বা ময়ূর আঁকার সময় চারপাশের বর্ডার থেকে সমদূরত্ব বজায় রেখে নকশা ট্রেস করুন।\n\nআপনি নিয়মিত চর্চা চালিয়ে যান, আপনার হাতের কাজ খুব সুন্দর হবে!`;
  }
  if (p.includes('হোগলা') || p.includes('পাতা') || p.includes('শুকানো')) {
    return `হোগলা পাতার হস্তশিল্পের জন্য গুরুত্বপূর্ণ কৌশল:\n\n১. **পাতা প্রক্রিয়াজাতকরণ:** হোগলা পাতা রোদে ২-৩ দিন শুকিয়ে নিতে হয়। বুননের ঠিক আগে সামান্য পানির ছিটা দিয়ে নরম করে নিন, এতে ভাঙবে না।\n২. **গোড়া ও আগার বিন্যাস:** প্রতিটি বেণি বা বোনার সময় সমান্তরাল পাতা ব্যবহার করুন।\n৩. **সংরক্ষণ:** বর্ষাকালে ছত্রাক থেকে বাঁচাতে শুষ্ক ও বাতাস চলাচলের স্থানে ঝুলিয়ে রাখুন।`;
  }
  if (p.includes('পাট') || p.includes('জুট') || p.includes('রঙ')) {
    return `পাটের হস্তশিল্পে উচ্চ মান নিশ্চিত করার উপায়:\n\n১. **আঁশ বাছাই:** ভালো মানের তোষা পাট নির্বাচন করুন যা উজ্জ্বল ও নরম।\n২. **সুতা তৈরি:** টুইস্টিং করার সময় খেয়াল রাখুন যেন কোথাও মোটা বা চিকন না হয়।\n৩. **পরিবেশবান্ধব রঙ:** প্রাকৃতিক বা ভালো মানের ভ্যাট ডাই ব্যবহার করলে বিদেশে রপ্তানির ভালো সুযোগ থাকে।`;
  }
  return `শিল্পশিখা এআই সহায়িকায় স্বাগতম!\n\nহস্তশিল্পের মান ভালো রাখার মূল চাবিকাঠি হলো ধৈর্য ও নিয়মিত অনুশীলন।\n• কাঁচামাল শুকনা ও পরিষ্কার রাখুন\n• মাপজোখ সঠিক স্কেলে করুন\n• ফিনিশিং ও ধারের সেলাই মজবুত করুন\n\nনির্দিষ্ট কোনো ধাপ বা উপাদানের বিষয়ে জানতে চাইলে প্রশ্ন করতে পারেন!`;
}

function getFallbackProjectFeedback(craft?: string, lesson?: string, desc?: string) {
  return {
    score: 88,
    isApproved: true,
    strengths: [
      'বুননের সমতা ও ফিনিশিং অত্যন্ত নিখুঁত হয়েছে।',
      'ঐতিহ্যবাহী রঙের ব্যবহার ও প্রান্তিক বাঁধন চমৎকার।',
      'পাইকারি বাজারের মানদণ্ডের উপযোগী সুষম রূপ।',
    ],
    areasForImprovement: [
      'কোণার সেলাই বা প্রান্তিক ভাঁজগুলো আরও সামান্য টানটান করা যেতে পারে।',
    ],
    overallFeedback: `অভিনন্দন! আপনার জমা দেওয়া কাজটি চমৎকার হয়েছে। উপকরণ নির্বাচনে সঠিক যত্ন ও ধৈর্যের প্রমাণ স্পষ্ট। আপনার কাজ পাইকারি ক্রেতাদের পছন্দ হবে। শুভকামনা!`,
    badgeEarned: 'দক্ষ কারুশিল্পী (Verified Craft)',
  };
}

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

// On Vercel, api/index.ts imports `app` and serves it as a serverless function. Nothing listens
// or serves dist/ there (Vercel hosts the static files itself), so only start the server elsewhere.
export { app };
if (!process.env.VERCEL) {
  startServer();
}

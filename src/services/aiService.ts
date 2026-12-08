export interface AiChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  source?: 'gemini' | 'fallback';
  model?: string;
}

export interface AiChatReply {
  reply: string;
  source: 'gemini' | 'fallback';
  model?: string;
}

export interface AiProjectReview {
  score: number;
  isApproved: boolean;
  strengths: string[];
  areasForImprovement: string[];
  overallFeedback: string;
  badgeEarned: string;
  source: 'gemini';
  model?: string;
}

let activeAudio: HTMLAudioElement | null = null;
let speechSession = 0; // bumped on every new or stopped playback, so late audio from an old request is ignored
let speechPaused = false;
const generatedSpeechCache = new Map<string, string>();
const MAX_CACHED_SPEECH_RESPONSES = 5;
const pendingJsonRequests = new Map<string, Promise<Record<string, unknown>>>();

function isPlayableAudioDataUrl(value: unknown): value is string {
  return typeof value === 'string' &&
    /^data:audio\/(?:wav|mpeg|ogg|mp4|webm|aac);base64,[A-Za-z0-9+/]+={0,2}$/i.test(value);
}

function cacheGeneratedSpeech(text: string, audioDataUrl: string) {
  generatedSpeechCache.delete(text);
  generatedSpeechCache.set(text, audioDataUrl);
  if (generatedSpeechCache.size > MAX_CACHED_SPEECH_RESPONSES) {
    const oldestText = generatedSpeechCache.keys().next().value;
    if (oldestText) generatedSpeechCache.delete(oldestText);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function postJson(
  url: string,
  payload: Record<string, unknown>,
  timeoutMs: number,
  fallbackError: string
): Promise<Record<string, unknown>> {
  const key = `${url}:${JSON.stringify(payload)}`;
  const existingRequest = pendingJsonRequests.get(key);
  if (existingRequest) return existingRequest;

  const request = postJsonOnce(url, payload, timeoutMs, fallbackError);
  pendingJsonRequests.set(key, request);
  try {
    return await request;
  } finally {
    if (pendingJsonRequests.get(key) === request) pendingJsonRequests.delete(key);
  }
}

async function postJsonOnce(
  url: string,
  payload: Record<string, unknown>,
  timeoutMs: number,
  fallbackError: string
): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const requestId = crypto.randomUUID();
  const startedAt = performance.now();
  try {
    let response: Response;
    try {
      console.info(JSON.stringify({
        event: 'ai.request.start',
        requestId,
        path: url,
      }));
      response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-ID': requestId },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    } catch (error) {
      console.warn(JSON.stringify({
        event: 'ai.request.complete',
        requestId,
        path: url,
        outcome: 'network_error',
        durationMs: Math.round(performance.now() - startedAt),
      }));
      if (controller.signal.aborted) {
        throw new Error('অনুরোধে সময় শেষ হয়েছে। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।');
      }
      throw new Error(fallbackError, { cause: error });
    }

    console.info(JSON.stringify({
      event: 'ai.request.complete',
      requestId: response.headers.get('x-request-id') || requestId,
      path: url,
      status: response.status,
      durationMs: Math.round(performance.now() - startedAt),
    }));
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const message = isRecord(data) && typeof data.error === 'string'
        ? data.error
        : fallbackError;
      throw new Error(message);
    }
    if (!isRecord(data)) {
      throw new Error('সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।');
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function askCraftAi(
  prompt: string,
  craftCategory?: string,
  lessonTitle?: string,
  history?: { sender: 'user' | 'ai'; text: string }[]
): Promise<AiChatReply> {
  const data = await postJson(
    '/api/ai/ask-craft',
    { prompt, craftCategory, lessonTitle, history },
    65_000,
    'এআই সহায়িকার সঙ্গে যোগাযোগ করা যাচ্ছে না। আবার চেষ্টা করুন।'
  );
  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('এআই থেকে কোনো লেখা উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।');
  }

  if (data.source === 'gemini') {
    return {
      reply: data.reply,
      source: 'gemini',
      model: typeof data.model === 'string' ? data.model : undefined,
    };
  }
  if (data.source === 'local-knowledge-base' || data.source === 'fallback-safety') {
    return {
      reply: data.reply,
      source: 'fallback',
    };
  }
  throw new Error('উত্তরের উৎস যাচাই করা যায়নি; উত্তরটি দেখানো হয়নি।');
}

export async function reviewProjectWithAi(
  craftCategory: string,
  lessonTitle: string,
  projectDescription: string,
  imageBase64?: string,
  assessmentCriteria?: string[]
): Promise<AiProjectReview> {
  const data = await postJson(
    '/api/ai/review-project',
    { craftCategory, lessonTitle, projectDescription, imageBase64, assessmentCriteria },
    65_000,
    'প্রকল্প পর্যালোচনা সেবায় যোগাযোগ করা যাচ্ছে না। আবার চেষ্টা করুন।'
  );
  const isStringArray = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');
  if (
    data.source !== 'gemini' ||
    typeof data.score !== 'number' ||
    data.score < 0 ||
    data.score > 100 ||
    typeof data.isApproved !== 'boolean' ||
    data.isApproved !== (data.score >= 70) ||
    !isStringArray(data.strengths) ||
    !isStringArray(data.areasForImprovement) ||
    typeof data.overallFeedback !== 'string' ||
    typeof data.badgeEarned !== 'string'
  ) {
    throw new Error('Gemini প্রকল্প-পর্যালোচনার উৎস বা উত্তর যাচাই করা যায়নি।');
  }
  return {
    score: data.score,
    isApproved: data.isApproved,
    strengths: data.strengths,
    areasForImprovement: data.areasForImprovement,
    overallFeedback: data.overallFeedback,
    badgeEarned: data.badgeEarned,
    source: 'gemini',
    model: typeof data.model === 'string' ? data.model : undefined,
  };
}

// Gemini TTS stays server-side; browser speech is an explicitly local fallback.
export async function speakCraftText(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void,
  onFallback?: (message: string) => void
): Promise<() => void> {
  // Stop any currently playing audio
  stopSpeaking();
  const session = ++speechSession;

  const cleanText = text
    .replace(/[*#_`~>❖]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let audioDataUrl: string | null = generatedSpeechCache.get(cleanText) || null;
  if (audioDataUrl) {
    generatedSpeechCache.delete(cleanText);
    generatedSpeechCache.set(cleanText, audioDataUrl);
  } else {
    try {
      const data = await postJson(
        '/api/ai/text-to-speech',
        { text: cleanText },
        65_000,
        'Gemini কণ্ঠসেবায় যোগাযোগ করা যাচ্ছে না।'
      );
      if (data.source === 'gemini' && isPlayableAudioDataUrl(data.audioDataUrl)) {
        audioDataUrl = data.audioDataUrl;
        cacheGeneratedSpeech(cleanText, audioDataUrl);
      } else {
        throw new Error('Gemini-এর তৈরি চালানো যায় এমন অডিও শনাক্ত করা যায়নি।');
      }
    } catch {
      if (session === speechSession) {
        console.warn('Gemini speech unavailable; trying the installed device voice.');
      }
    }
  }
  if (session !== speechSession) return () => stopSpeaking(); // stopped or replaced while loading

  if (audioDataUrl) {
    playClips([audioDataUrl], session, onStart, onEnd, () =>
      fallbackBrowserSpeak(cleanText, onStart, onEnd, onUnavailable, onFallback)
    );
  } else {
    fallbackBrowserSpeak(cleanText, onStart, onEnd, onUnavailable, onFallback);
  }
  return () => {
    stopSpeaking();
    onEnd?.();
  };
}

/** Plays the clips one after another. If the first can't play, the browser voice takes over. */
function playClips(clips: string[], session: number, onStart?: () => void, onEnd?: () => void, onFail?: () => void) {
  let index = 0;
  let started = false;
  const next = () => {
    if (session !== speechSession) return;
    if (index >= clips.length) {
      activeAudio = null;
      onEnd?.();
      return;
    }
    const audio = new Audio(clips[index++]);
    audio.preload = 'auto';
    activeAudio = audio;
    audio.onplay = () => {
      if (!started) {
        started = true;
        console.info(JSON.stringify({
          event: 'voice.audio.playback.start',
          mimeType: clips[index - 1].match(/^data:([^;]+)/)?.[1] || null,
        }));
        onStart?.();
      }
    };
    audio.onended = next;
    const failed = () => {
      if (session !== speechSession || activeAudio !== audio) return;
      activeAudio = null;
      if (started) next(); // skip a broken clip mid-way
      else onFail?.();
    };
    audio.onerror = failed;
    if (!speechPaused) audio.play().catch(failed);
  };
  next();
}

export function pauseSpeaking() {
  speechPaused = true;
  activeAudio?.pause();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeaking() {
  speechPaused = false;
  if (activeAudio) {
    activeAudio.play().catch((error) => console.warn('Audio playback could not resume:', error));
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

export function stopSpeaking() {
  speechSession++;
  speechPaused = false;
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/** Browsers load their voice list asynchronously; the first getVoices() call is often empty. */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = window.speechSynthesis.getVoices();
  if (voices.length) return Promise.resolve(voices);
  return new Promise((resolve) => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      if (timeout) clearTimeout(timeout);
      resolve(window.speechSynthesis.getVoices());
    };
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    timeout = setTimeout(done, 3000);
  });
}

const NO_BANGLA_VOICE =
  'এই ডিভাইসে উপযুক্ত বাংলা/ইংরেজি কণ্ঠ নেই এবং Gemini অডিওও পাওয়া যায়নি।';

async function fallbackBrowserSpeak(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void,
  onFallback?: (message: string) => void
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onUnavailable?.(NO_BANGLA_VOICE);
    onEnd?.();
    return;
  }

  const session = speechSession;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'bn-BD';
  utterance.rate = 0.95; // gentle, steady pace suitable for learning
  utterance.pitch = 1.05; // warm feminine tone

  // Never substitute an English or Bengali (India) voice for the requested Bangladesh voice.
  const voices = await loadVoices();
  const containsBangla = /[\u0980-\u09ff]/.test(text);
  const voice = containsBangla
    ? voices.find((v) => v.lang.toLowerCase() === 'bn-bd')
    : voices.find((v) => v.lang.toLowerCase().startsWith('en-'));
  if (session !== speechSession) return;
  if (!voice) {
    onUnavailable?.(NO_BANGLA_VOICE);
    onEnd?.();
    return;
  }
  utterance.voice = voice;
  utterance.lang = voice.lang;
  onFallback?.('এটি ডিভাইসের স্থানীয় কণ্ঠ—Gemini তৈরি করা অডিও নয়।');

  utterance.onstart = () => onStart?.();
  // A cancelled utterance (the user started another message) must not reset the new one's state.
  utterance.onend = () => session === speechSession && onEnd?.();
  utterance.onerror = () => session === speechSession && onEnd?.();

  window.speechSynthesis.speak(utterance);
  if (speechPaused) window.speechSynthesis.pause();
}

// Audio is held in memory and sent only for transcription; it is not persisted by the app.
export async function transcribeCraftAudio(audioBlob: Blob): Promise<string> {
  if (!audioBlob.size) {
    throw new Error('কোনো অডিও রেকর্ড হয়নি। মাইক্রোফোন চেপে আবার বলুন।');
  }
  if (audioBlob.size > 6_000_000) {
    throw new Error('রেকর্ডিংটি বেশি বড় হয়েছে। ৩০ সেকেন্ডের মধ্যে আবার বলুন।');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('রেকর্ড করা অডিও পড়া যায়নি।'));
    };
    reader.onerror = () => reject(new Error('রেকর্ড করা অডিও পড়া যায়নি।'));
    reader.readAsDataURL(audioBlob);
  });
  const data = await postJson(
    '/api/ai/transcribe',
    {
      audioBase64: dataUrl,
      mimeType: audioBlob.type.split(';')[0] || 'audio/webm',
    },
    65_000,
    'কথা থেকে লেখা তৈরি করা যায়নি। আবার বলুন বা লিখে প্রশ্ন করুন।'
  );
  if (
    data.source !== 'gemini' ||
    typeof data.transcription !== 'string' ||
    !data.transcription.trim()
  ) {
    throw new Error('কথাটি স্পষ্টভাবে লেখা যায়নি। আবার বলুন বা লিখে প্রশ্ন করুন।');
  }
  return data.transcription.trim();
}

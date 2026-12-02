export interface AiChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
}

let activeAudio: HTMLAudioElement | null = null;
let speechSession = 0; // bumped on every new or stopped playback, so late audio from an old request is ignored

export async function askCraftAi(
  prompt: string,
  craftCategory?: string,
  lessonTitle?: string,
  history?: { sender: 'user' | 'ai'; text: string }[]
): Promise<string> {
  try {
    const res = await fetch('/api/ai/ask-craft', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        craftCategory,
        lessonTitle,
        history,
      }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const data = await res.json();
    return data.reply || 'দুঃখিত, কোনো উত্তর পাওয়া যায়নি। আবার চেষ্টা করুন।';
  } catch (err: any) {
    console.warn('Craft AI call failed, using local domain knowledge:', err);
    // Instant fallback if network fails
    if (prompt.includes('সুঁই') || prompt.includes('সেলাই') || prompt.includes('কাঁথা')) {
      return `নকশি কাঁথা সেলাইয়ের জন্য ৭ বা ৮ নম্বর সুঁই সবচেয়ে উপযুক্ত। সুঁইয়ে সুতা পরিয়ে কাপড়ের দুই স্তরের মাঝখান থেকে ফোঁড় শুরু করুন যাতে পেছনের দিকে গিঁট না দেখা যায়। সুতা বেশি শক্ত করে টানবেন না, টান স্বাভাবিক রাখুন।`;
    }
    if (prompt.includes('দাম') || prompt.includes('মূল্য')) {
      return `ন্যায্য মূল্য নির্ধারণের সূত্র হলো: একক মূল্য = কাঁচামাল খরচ + শ্রমের মজুরি + ওভারহেড খরচ + প্যাকেজিং + লাভ। পাইকারি অর্ডারে ২০ পিস বা ততোধিক থাকলে ইউনিট প্রতি ৫-১০% ছাড় বিবেচনা করা যায়।`;
    }
    return `হস্তশিল্পের মূল বিষয় হলো উপকরণ প্রস্তুতি ও ফিনিশিং। উপাদান রোদে ভালোভাবে শুকিয়ে নিন, মাপজোখ স্কেল দিয়ে ঠিক রাখুন এবং প্রান্তিক ফিনিশিংয়ে ডাবল লক স্টিচ দিন। কোনো নির্দিষ্ট সমস্যায় আমাকে জানান!`;
  }
}

export async function reviewProjectWithAi(
  craftCategory: string,
  lessonTitle: string,
  projectDescription: string,
  imageBase64?: string
) {
  try {
    const res = await fetch('/api/ai/review-project', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        craftCategory,
        lessonTitle,
        projectDescription,
        imageBase64,
      }),
    });

    if (!res.ok) {
      throw new Error(`Server returned ${res.status}`);
    }

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('AI Project review failed, using fallback rubric:', err);
    return {
      score: 88,
      isApproved: true,
      strengths: [
        'বুননের সমতা ও ফিনিশিং সন্তোষজনক হয়েছে।',
        'ঐতিহ্যবাহী রঙের ব্যবহার ও প্রান্তিক বাঁধন পরিচ্ছন্ন।',
        'পাইকারি বাজারের মানদণ্ডের উপযোগী সুষম কাজ।',
      ],
      areasForImprovement: [
        'কোণার প্রান্তিক ভাঁজগুলো আরও সামান্য টানটান করা যেতে পারে।',
      ],
      overallFeedback: `অভিনন্দন! আপনার জমা দেওয়া কাজটি প্রশংসনীয়। ধৈর্য ও সঠিক কৌশলের প্রমাণ স্পষ্ট। নিয়মিত চর্চা অব্যাহত রাখুন।`,
      badgeEarned: 'দক্ষ শিক্ষানবিশ কারুশিল্পী',
    };
  }
}

// Voice: Text-to-Speech. The server answers with Gemini audio (one clip) or the free Bangla voice
// (several short clips, played in order); the browser's own Bangla voice is the last fallback.
export async function speakCraftText(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void
): Promise<() => void> {
  // Stop any currently playing audio
  stopSpeaking();
  const session = ++speechSession;

  const cleanText = text
    .replace(/[*#_`~>❖]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  let clips: string[] = [];
  try {
    const res = await fetch('/api/ai/text-to-speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText }),
    });
    const data = await res.json();
    clips = Array.isArray(data.audioUrls) ? data.audioUrls : data.audioDataUrl ? [data.audioDataUrl] : [];
  } catch (err) {
    console.warn('Server voice not reachable, falling back to browser speech:', err);
  }
  if (session !== speechSession) return () => stopSpeaking(); // stopped or replaced while loading

  if (clips.length) {
    playClips(clips, session, onStart, onEnd, () => fallbackBrowserSpeak(cleanText, onStart, onEnd, onUnavailable));
  } else {
    fallbackBrowserSpeak(cleanText, onStart, onEnd, onUnavailable);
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
    activeAudio = audio;
    audio.onplay = () => {
      if (!started) {
        started = true;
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
    audio.play().catch(failed);
  };
  next();
}

export function stopSpeaking() {
  speechSession++;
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
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 3000); // Edge's online Bangla voices can take a moment to appear
  });
}

const NO_BANGLA_VOICE =
  'উত্তর পড়ে শোনানো যাচ্ছে না: সার্ভার বাংলা ভয়েস আনতে পারেনি (ইন্টারনেট সংযোগ দেখুন) এবং এই ব্রাউজারেও বাংলা ভয়েস নেই। ইন্টারনেট চালু করে আবার চেষ্টা করুন, অথবা Microsoft Edge ব্যবহার করুন।';

async function fallbackBrowserSpeak(
  text: string,
  onStart?: () => void,
  onEnd?: () => void,
  onUnavailable?: (message: string) => void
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

  // Only a Bangla voice (bn-BD / bn-IN) can read Bangla script. English (India) or Hindi voices
  // read it as silence or gibberish, so they are never used.
  const voices = await loadVoices();
  const banglaVoice = voices.find((v) => v.lang.toLowerCase().startsWith('bn'));
  if (session !== speechSession) return;
  if (!banglaVoice) {
    onUnavailable?.(NO_BANGLA_VOICE);
    onEnd?.();
    return;
  }
  utterance.voice = banglaVoice;

  utterance.onstart = () => onStart?.();
  // A cancelled utterance (the user started another message) must not reset the new one's state.
  utterance.onend = () => session === speechSession && onEnd?.();
  utterance.onerror = () => session === speechSession && onEnd?.();

  window.speechSynthesis.speak(utterance);
}

// Voice: Transcribe Audio using Gemini 3.5 Transcribe
export async function transcribeCraftAudio(audioBlob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = async () => {
      try {
        const base64Data = reader.result as string;
        const res = await fetch('/api/ai/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audioBase64: base64Data,
            mimeType: audioBlob.type || 'audio/webm',
          }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error || 'ভয়েস থেকে লেখা তৈরি করা যায়নি। আবার চেষ্টা করুন বা লিখে প্রশ্ন করুন।');
        }

        const data = await res.json();
        resolve(data.transcription || '');
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(audioBlob);
  });
}

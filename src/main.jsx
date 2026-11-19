import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDownRight,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Compass,
  Flower2,
  Grid2X2,
  Hammer,
  Leaf,
  Lightbulb,
  Menu,
  MessageCircle,
  Play,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import './styles.css';

const crafts = [
  { id: 'nakshi-kantha', name: 'নকশিকাঁথা', tagline: 'নকশায় বোনা গল্প', short: 'সেলাই ও নকশা', icon: Flower2, color: 'rose' },
  { id: 'pottery', name: 'মৃৎশিল্প', tagline: 'মাটির ছোঁয়া', short: 'মাটির কাজ', icon: CircleHelp, color: 'clay' },
  { id: 'bamboo-cane', name: 'বাঁশ ও বেত', tagline: 'বুননে নতুন গল্প', short: 'বুনন ও গাঁথুনি', icon: Sprout, color: 'green' },
  { id: 'jamdani', name: 'জামদানি', tagline: 'সুতোর সূক্ষ্ম নকশা', short: 'হাতে বোনা', icon: Grid2X2, color: 'blue' },
  { id: 'jute', name: 'পাটশিল্প', tagline: 'সোনালি আঁশের কাজ', short: 'পাটের বুনন', icon: Leaf, color: 'gold' },
  { id: 'shital-pati', name: 'শীতলপাটি', tagline: 'প্রকৃতির বুনন', short: 'পাটির বুনন', icon: Waves, color: 'aqua' },
  { id: 'wood-carving', name: 'কাঠখোদাই', tagline: 'কাঠে ফুটুক নকশা', short: 'খোদাই ও নকশা', icon: Hammer, color: 'wood' },
];

const levels = [
  { id: 'beginner', label: 'শুরু', english: 'Beginner' },
  { id: 'intermediate', label: 'মাঝারি', english: 'Intermediate' },
  { id: 'advanced', label: 'উন্নত', english: 'Advanced' },
];
const roleLabels = { learner: 'শিক্ষার্থী', artisan: 'কারুশিল্পী', buyer: 'ক্রেতা', assessor: 'মূল্যায়ক', admin: 'প্রশাসক' };

const lessonsByCraft = {
  'nakshi-kantha': [
    { title: 'নকশিকাঁথার গল্প ও পরিচয়', detail: 'ঐতিহ্য, উপকরণ ও নকশার ভাষা', duration: '৮ মিনিট', body: 'নকশিকাঁথা বাংলার ঘরে ঘরে গল্প বোনার এক অনন্য শিল্প। পুরোনো কাপড়ের স্তর জুড়ে রঙিন সুতোয় জীবনের ছোট ছোট ছবি ফুটে ওঠে। কাজের আগে কাপড় পরিষ্কার করে সমান জায়গায় বিছিয়ে নিন।' },
    { title: 'সুতো, কাপড় আর ফোঁড়ের প্রস্তুতি', detail: 'সুঁই ধরা থেকে রানিং স্টিচ', duration: '১২ মিনিট', body: 'সুতি কাপড়, সূচ আর পছন্দের রঙের সুতো হাতের কাছে রাখুন। কাপড়ের দুই স্তর আলতো করে সেলাই দিয়ে আটকে নিন। রানিং স্টিচে প্রতিটি ফোঁড় সমান রাখলে নকশা সুন্দর হয় এবং কাপড় কুঁচকে যায় না।' },
    { title: 'নিজের প্রথম ফুলের নকশা', detail: 'সহজ নকশা আঁকা ও সেলাই', duration: '১৫ মিনিট', body: 'কাগজে একটি ছোট ফুল এঁকে কাপড়ে স্থানান্তর করুন। মাঝখান থেকে পাপড়ির দিকে সেলাই এগিয়ে নিন। সুতো টানটান রাখুন, তবে কাপড় যেন ভাঁজ না পড়ে। শেষে পেছনের গিঁট গুছিয়ে কেটে দিন।' },
  ],
  pottery: [
    { title: 'মাটির কাজের শুরু', detail: 'এঁটেল মাটি চেনা ও প্রস্তুতি', duration: '৮ মিনিট', body: 'মৃৎশিল্পে মাটির গুণাগুণ বুঝে নেওয়াই প্রথম ধাপ। পরিষ্কার এঁটেল মাটি থেকে পাথর ও শুকনো অংশ সরিয়ে নরম করে মেখে নিন। সমান আর্দ্রতা থাকলে মাটি সহজে আকার নেয়।' },
    { title: 'হাতে মাটি গড়ার কৌশল', detail: 'চাপ, ঘূর্ণন ও দেয়াল তোলা', duration: '১২ মিনিট', body: 'কাজের পাটাতন ভিজিয়ে মাটির দলা মাঝখানে বসান। দুই হাতের তালু দিয়ে ধীরে চাপ দিন, তারপর আঙুলের সাহায্যে দেয়াল তুলুন। প্রতিটি ধাপে মাটিকে সমর্থন দিলে পাত্রের আকার ভারসাম্যপূর্ণ হয়।' },
    { title: 'প্রথম মাটির প্রদীপ', detail: 'আকার দেওয়া ও শুকানোর নিয়ম', duration: '১৫ মিনিট', body: 'একটি ছোট প্রদীপের জন্য মাটির গোল চাকতি বানিয়ে কিনারা উঁচু করুন। ভেজা হাতে পৃষ্ঠ মসৃণ করুন। সরাসরি রোদে না দিয়ে ছায়ায় শুকালে ফাটল ধরার আশঙ্কা কমে।' },
  ],
  'bamboo-cane': [
    { title: 'বাঁশ ও বেতের পরিচয়', detail: 'উপকরণ বাছাই ও নিরাপত্তা', duration: '৮ মিনিট', body: 'বাঁশ ও বেতের নমনীয়তা আলাদা। কাজের আগে ফাটলমুক্ত, সমান পুরু উপকরণ বাছুন। ধারালো ছুরি ব্যবহারের সময় কাটার দিক শরীর থেকে দূরে রাখুন এবং স্থির পাটাতন ব্যবহার করুন।' },
    { title: 'ফালি তৈরি ও প্রাথমিক বুনন', detail: 'সমান ফালি, সমান টান', duration: '১২ মিনিট', body: 'বাঁশের ফালি সমান চওড়া হলে বুনন সুন্দর হয়। একটি ফালি আড়াআড়ি, পরেরটি লম্বালম্বি রেখে উপর-নিচের ছন্দ বজায় রাখুন। প্রতিটি ধাপে আলতো টান দিন, যাতে ফাঁক সমান থাকে।' },
    { title: 'ছোট ঝুড়ির তলা বোনা', detail: 'কোণা তোলা ও কিনারা গাঁথা', duration: '১৫ মিনিট', body: 'চারটি ফালি দিয়ে মাঝখান থেকে বর্গাকার তলা শুরু করুন। তলার মাপ হলে বাইরের ফালিগুলো ধীরে উপরে তুলুন। শেষের কিনারা ভাঁজ করে গেঁথে দিলে ঝুড়ি মজবুত ও পরিপাটি হয়।' },
  ],
  jamdani: [
    { title: 'জামদানির বুননকথা', detail: 'নকশা, তাঁত ও সুতো', duration: '৮ মিনিট', body: 'জামদানি বুননে নকশা মূল কাপড়ের সঙ্গে হাতে হাতে তৈরি হয়। সূক্ষ্ম সুতি সুতো ও তাঁতের টান বুঝে নেওয়া জরুরি। নকশা ছোট কাগজে এঁকে তাঁতের পাশে রাখলে বুননের ছন্দ ধরে রাখা যায়।' },
    { title: 'তাঁতে সুতো বসানো', detail: 'টান ঠিক রাখা ও বুননের ছন্দ', duration: '১২ মিনিট', body: 'তাঁতের লম্বা সুতো সমান টান দিয়ে বসান। আড়াআড়ি সুতো চালানোর পর কাঠির সাহায্যে বুনন আলতো করে গুছিয়ে নিন। অতিরিক্ত টান কাপড় শক্ত করে, কম টানে ফাঁক দেখা দেয়।' },
    { title: 'জ্যামিতিক মোটিফ বোনা', detail: 'সহজ নকশার পুনরাবৃত্তি', duration: '১৫ মিনিট', body: 'ছোট জ্যামিতিক মোটিফ দিয়ে অনুশীলন শুরু করুন। নকশার প্রতিটি ঘর দেখে আলাদা সুতো হাতে বসান। দুই পাশে সমান দূরত্ব রাখলে মোটিফটি কাপড়ে ভারসাম্য পায়।' },
  ],
  jute: [
    { title: 'সোনালি আঁশের পরিচয়', detail: 'পাট বাছাই ও নরম করা', duration: '৮ মিনিট', body: 'পাটের আঁশ শক্ত ও টেকসই। কাজের আগে শুকনো আঁশ আলাদা করে নিয়ে হালকা ভিজিয়ে নরম করুন। সমান লম্বা আঁশ বেছে নিলে বুনন সহজ হয় এবং পণ্যের প্রান্ত পরিষ্কার থাকে।' },
    { title: 'পাটের সুতো ও গিঁট', detail: 'আঁশ জোড়া ও বুননের প্রস্তুতি', duration: '১২ মিনিট', body: 'দুই আঁশের মাথা সামান্য ওভারল্যাপ করে পাকিয়ে জোড়া দিন। গিঁট খুব বড় না করে সমান রাখুন। বুননের আগে কয়েকটি ছোট নমুনা তৈরি করলে আঁশের টান ও নমনীয়তা বোঝা যায়।' },
    { title: 'পাটের কোস্টার তৈরি', detail: 'গোল বুনন ও শেষের গিঁট', duration: '১৫ মিনিট', body: 'পাটের দড়ি কেন্দ্র থেকে গোল করে পাকিয়ে নিন। সমান দূরত্বে সুতো দিয়ে পাকগুলো আটকে দিন। বাইরের প্রান্তে গিঁট আড়াল করে সুতো কেটে দিলে কোস্টারটি ব্যবহার উপযোগী হবে।' },
  ],
  'shital-pati': [
    { title: 'শীতলপাটির ঐতিহ্য', detail: 'মুর্তা, ফালি ও নকশা', duration: '৮ মিনিট', body: 'শীতলপাটি মুর্তা গাছের সরু ফালি দিয়ে বোনা হয়। ভালো ফালি নমনীয়, পরিষ্কার এবং প্রায় সমান চওড়া। বুননের আগে নকশাটি ছোট ছকে সাজিয়ে নিলে কাজের পরিকল্পনা সহজ হয়।' },
    { title: 'ফালি জোড়া ও বুনন', detail: 'উপর-নিচের ছন্দ', duration: '১২ মিনিট', body: 'একটি ফালি স্থির রেখে অন্যটি উপর-নিচ করে চালান। পরের সারিতে ছন্দ উল্টে দিলে ঘন বুনন তৈরি হয়। ফালির মাথা জোড়া দেওয়ার জায়গা একসঙ্গে না রেখে ছড়িয়ে দিন।' },
    { title: 'ছোট আসন বোনা', detail: 'প্রান্ত সমান ও মজবুত করা', duration: '১৫ মিনিট', body: 'আসনের জন্য ছোট বর্গাকার বুনন শুরু করুন। প্রতিটি সারির পরে প্রান্ত গুছিয়ে নিন। শেষে বাড়তি ফালি ভেতরের দিকে ভাঁজ করে আটকে দিলে আসনটি সহজে খুলে যাবে না।' },
  ],
  'wood-carving': [
    { title: 'কাঠখোদাইয়ের প্রথম পাঠ', detail: 'কাঠ বাছাই ও হাতিয়ারের পরিচয়', duration: '৮ মিনিট', body: 'খোদাইয়ের জন্য নরম, শুকনো ও গিঁট কম এমন কাঠ বেছে নিন। ছেনির ধার পরীক্ষা করে কাজের পাটাতন স্থির করুন। খোদাইয়ের রেখা আগে পেন্সিলে আঁকলে কাঠের অপ্রয়োজনীয় অংশ কাটা কমে।' },
    { title: 'নিরাপদে রেখা খোদাই', detail: 'ছেনির দিক ও চাপের নিয়ন্ত্রণ', duration: '১২ মিনিট', body: 'কাঠের আঁশের দিক বুঝে অল্প অল্প করে কাটুন। ছেনির হাতল শক্ত করে ধরে চাপ শরীর থেকে দূরে দিন। গভীর কাটার আগে হালকা দাগ টানলে রেখা নিয়ন্ত্রণে থাকে।' },
    { title: 'পাতার নকশা ফুটিয়ে তোলা', detail: 'স্তর, ছায়া ও মসৃণ প্রান্ত', duration: '১৫ মিনিট', body: 'পাতার মাঝের শিরা আগে চিহ্নিত করুন। পাশের অংশ অল্প করে নামিয়ে মাঝের শিরাকে উঁচু রাখুন। শেষে সূক্ষ্ম ঘষামাজা করলে নকশার প্রান্ত মসৃণ হয়।' },
  ],
};

const quizQuestions = [
  { question: 'কাজ শুরুর আগে সবচেয়ে ভালো প্রস্তুতি কোনটি?', options: ['উপকরণ গুছিয়ে ও কাজের জায়গা স্থির করা', 'সব উপকরণ একসঙ্গে ভিজিয়ে রাখা', 'নকশা না দেখেই শুরু করা', 'শেষের ধাপ আগে করা'], answer: 0 },
  { question: 'নকশা কাপড়ে বা উপকরণে তোলার আগে কী করা উচিত?', options: ['সব রেখা মুছে ফেলা', 'একটি ছোট নমুনায় পরীক্ষা করা', 'উপকরণের অর্ধেক কেটে ফেলা', 'রং শুকানোর অপেক্ষা না করা'], answer: 1 },
  { question: 'সমান বুনন বা সেলাইয়ের জন্য কোন অভ্যাসটি কাজে দেয়?', options: ['যত জোরে সম্ভব টানা', 'শুধু শেষে মাপ নেওয়া', 'প্রতিটি ধাপে টান ও দূরত্ব মিলিয়ে দেখা', 'প্রতি ধাপে উপকরণ বদলানো'], answer: 2 },
  { question: 'কাজ শেষে উপকরণ কীভাবে রাখা ভালো?', options: ['খোলা ভেজা জায়গায়', 'ধারালো জিনিস মিশিয়ে', 'রোদে সারারাত ফেলে', 'পরিষ্কার, শুকনো জায়গায় গুছিয়ে'], answer: 3 },
];

const progressKey = 'shilposhikha-progress-v1';
const accessTokenKey = 'shilposhikha.accessToken';
const bengaliNumberFormat = new Intl.NumberFormat('bn-BD');

function apiHeaders() {
  const token = localStorage.getItem(accessTokenKey);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function initialProgress() {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) || '{}');
    for (const craft of crafts) {
      if (saved[craft.id] && !saved[`${craft.id}:beginner`]) saved[`${craft.id}:beginner`] = saved[craft.id];
    }
    return {
      ...saved,
    };
  } catch {
    return {};
  }
}

async function postApi(path, body, isApiOnline) {
  if (!isApiOnline) return null;
  try {
    const response = await fetch(`/api${path}`, {
      method: 'POST',
      headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) return response.json();
  } catch {
    return null;
  }
  return null;
}

function App() {
  const [craftId, setCraftId] = useState('pottery');
  const [levelId, setLevelId] = useState('beginner');
  const [progress, setProgress] = useState(initialProgress);
  const [courseCatalog, setCourseCatalog] = useState({});
  const [lessonCatalog, setLessonCatalog] = useState({});
  const [activeQuiz, setActiveQuiz] = useState(quizQuestions);
  const [modal, setModal] = useState(null);
  const [lessonIndex, setLessonIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [file, setFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [projectNote, setProjectNote] = useState('');
  const [reviewMode, setReviewMode] = useState(false);
  const [apiOnline, setApiOnline] = useState(false);
  const [identity, setIdentity] = useState({ id: 'learner-rupa-akter', name: 'রূপা আক্তার', role: 'learner', local: true });
  const [authRequired, setAuthRequired] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorMessages, setTutorMessages] = useState([]);
  const [tutorLoading, setTutorLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const craft = crafts.find((item) => item.id === craftId) || crafts[0];
  const lessons = lessonCatalog[`${craftId}:${levelId}`] || lessonsByCraft[craftId];
  const courseTitle = courseCatalog[`${craftId}:${levelId}`]?.title_bn || `${craft.name}: হাতের কাজে প্রথম ধাপ`;
  const selectedProgress = progress[`${craftId}:${levelId}`] || { completed: [], passed: [], scores: {}, submission: null, nextUnlocked: false };
  const doneCount = selectedProgress.completed.filter((index) => selectedProgress.passed.includes(index)).length;
  const coursePercent = Math.round((doneCount / lessons.length) * 100);
  const projectReady = doneCount === lessons.length;
  const blockedByAuth = authRequired && !identity.local;
  const CraftIcon = craft.icon;

  useEffect(() => {
    const saved = Object.fromEntries(Object.entries(progress).map(([id, value]) => [id, {
      ...value,
      submission: value.submission ? { ...value.submission, photoPreview: value.submission.imageUrl || '' } : null,
    }]));
    localStorage.setItem(progressKey, JSON.stringify(saved));
  }, [progress]);

  useEffect(() => {
    let active = true;
    async function loadLearnerData() {
      try {
        const health = await fetch('/api/health');
        if (!health.ok) throw new Error('Learning API is unavailable');
        if (active) setApiOnline(true);
        const identityResponse = await fetch('/api/auth/me', { headers: apiHeaders() });
        if (identityResponse.status === 401) {
          if (active) {
            setAuthRequired(true);
            setIdentity({ id: '', name: '', role: 'learner', local: false });
          }
          return;
        }
        if (!identityResponse.ok) throw new Error('Could not load the signed-in user');
        const currentIdentity = await identityResponse.json();
        if (active) {
          setIdentity(currentIdentity);
          setAuthRequired(false);
          setReviewMode(!currentIdentity.local && ['assessor', 'admin'].includes(currentIdentity.role));
        }
        const response = await fetch('/api/learner/summary', { headers: apiHeaders() });
        if (!response.ok) return;
        const summary = await response.json();
        if (!active) return;
        setProgress((current) => {
          const merged = { ...current };
          for (const row of summary.progress || []) {
            const progressId = `${row.craft_id}:${row.level_id}`;
            const previous = merged[progressId] || { completed: [], passed: [], scores: {}, submission: null, nextUnlocked: false };
            const completed = row.completed ? [...new Set([...previous.completed, row.lesson_index])] : previous.completed;
            const passed = row.passed ? [...new Set([...previous.passed, row.lesson_index])] : previous.passed;
            merged[progressId] = {
              ...previous,
              completed,
              passed,
              scores: row.latest_score === null ? previous.scores : { ...previous.scores, [row.lesson_index]: row.latest_score },
            };
          }
          for (const submission of summary.submissions || []) {
            const progressId = `${submission.craft_id}:${submission.level_id}`;
            const previous = merged[progressId] || { completed: [], passed: [], scores: {}, submission: null, nextUnlocked: false };
            merged[progressId] = {
              ...previous,
              submission: {
                id: submission.id,
                status: submission.status,
                note: submission.note,
                filename: submission.photo_filename,
                photoPreview: submission.imageUrl,
                imageUrl: submission.imageUrl,
              },
              nextUnlocked: submission.status === 'approved',
            };
          }
          return merged;
        });
      } catch {
        if (active) setApiOnline(false);
      }
    }
    loadLearnerData();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    async function loadCourseContent() {
      try {
        const [coursesResponse, lessonsResponse] = await Promise.all([
          fetch(`/api/courses?craftId=${encodeURIComponent(craftId)}`),
          fetch(`/api/courses/${craftId}/${levelId}/lessons`),
        ]);
        if (!coursesResponse.ok || !lessonsResponse.ok) return;
        const [coursesData, lessonsData] = await Promise.all([coursesResponse.json(), lessonsResponse.json()]);
        if (!active) return;
        const key = `${craftId}:${levelId}`;
        const course = coursesData.courses.find((item) => item.level_id === levelId);
        if (course) setCourseCatalog((current) => ({ ...current, [key]: course }));
        setLessonCatalog((current) => ({
          ...current,
          [key]: lessonsData.lessons.map((lesson) => ({
            ...lesson,
            duration: `${bengaliNumberFormat.format(lesson.duration)} মিনিট`,
          })),
        }));
      } catch {
        return;
      }
    }
    loadCourseContent();
    return () => { active = false; };
  }, [craftId, levelId]);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  function updateCraftProgress(update) {
    const progressId = `${craftId}:${levelId}`;
    setProgress((current) => ({
      ...current,
      [progressId]: { ...(current[progressId] || { completed: [], passed: [], scores: {}, submission: null, nextUnlocked: false }), ...update },
    }));
  }

  function isLevelUnlocked(index) {
    if (index === 0) return true;
    const previousLevel = levels[index - 1];
    return progress[`${craftId}:${previousLevel.id}`]?.submission?.status === 'approved';
  }

  function openLesson(index) {
    if (blockedByAuth) return;
    const available = index === 0 || (selectedProgress.completed.includes(index - 1) && selectedProgress.passed.includes(index - 1));
    if (!available) return;
    setLessonIndex(index);
    setTutorQuestion('');
    setTutorMessages([]);
    setModal('lesson');
  }

  async function finishLesson() {
    if (blockedByAuth) return;
    const completed = [...new Set([...selectedProgress.completed, lessonIndex])];
    updateCraftProgress({ completed });
    postApi('/lessons/complete', { craftId, lessonIndex, levelId }, apiOnline);
    if (apiOnline) {
      try {
        const response = await fetch(`/api/courses/${craftId}/${levelId}/lessons/${lessonIndex}/quiz`);
        if (response.ok) {
          const quiz = await response.json();
          if (quiz.questions?.length) setActiveQuiz(quiz.questions);
        }
      } catch {
        setActiveQuiz(quizQuestions);
      }
    } else {
      setActiveQuiz(quizQuestions);
    }
    setAnswers({});
    setQuizResult(null);
    setModal('quiz');
  }

  async function submitQuiz() {
    if (blockedByAuth) return;
    const localCorrect = quizQuestions.reduce((total, item, index) => total + (answers[index] === item.answer ? 1 : 0), 0);
    const localScore = Math.round((localCorrect / quizQuestions.length) * 100);
    const result = await postApi('/quizzes/submit', { craftId, lessonIndex, answers, levelId }, apiOnline);
    const score = result?.score ?? localScore;
    const passed = result?.passed ?? score >= 70;
    setQuizResult({ score, passed });
    if (passed) {
      const passedLessons = [...new Set([...selectedProgress.passed, lessonIndex])];
      updateCraftProgress({ passed: passedLessons, scores: { ...selectedProgress.scores, [lessonIndex]: score } });
    }
  }

  async function submitProject(event) {
    event.preventDefault();
    if (blockedByAuth || !file || !projectReady) return;
    if (file.size > 5 * 1024 * 1024) {
      window.alert('ছবির আকার ৫ এমবির মধ্যে রাখুন।');
      return;
    }
    const imageData = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const result = await postApi('/projects', {
      craftId, levelId, filename: file.name, imageData, note: projectNote,
    }, apiOnline);
    const submission = {
      id: result?.id || `local-${Date.now()}`,
      status: result?.status || 'pending',
      note: projectNote,
      filename: file.name,
      photoPreview: result?.imageUrl || photoPreview,
      imageUrl: result?.imageUrl || '',
    };
    updateCraftProgress({ submission, nextUnlocked: false });
    setFile(null);
  }

  async function reviewProject(status) {
    if (blockedByAuth) return;
    const submission = selectedProgress.submission;
    if (!submission) return;
    await postApi(`/projects/${submission.id}/review`, { status, note: status === 'approved' ? 'চমৎকার কাজ, অনুমোদিত।' : 'আরও একবার প্রান্তগুলো গুছিয়ে দেখুন।' }, apiOnline);
    updateCraftProgress({ submission: { ...submission, status }, nextUnlocked: status === 'approved' });
  }

  async function askForFeedback() {
    setFeedbackLoading(true);
    let response = null;
    try {
      const result = await fetch('/api/ai/feedback', {
        method: 'POST',
          headers: { ...apiHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ craftId, levelId, completedLessons: selectedProgress.completed.length, latestScore: Object.values(selectedProgress.scores).at(-1) || null }),
      });
      if (result.ok) response = await result.json();
    } catch {
      response = null;
    }
    setFeedback(response?.feedback || 'আজকের শেখা থেকে একটি ছোট নমুনা বানিয়ে দেখুন। সমান টান ও পরিষ্কার প্রান্তের দিকে খেয়াল রাখুন। আটকে গেলে পাঠের ছবিটি দেখে ধাপে ধাপে আবার চেষ্টা করুন।');
    setFeedbackLoading(false);
  }

  async function askLessonTutor(event) {
    event.preventDefault();
    const question = tutorQuestion.trim();
    if (blockedByAuth || !question || tutorLoading) return;
    setTutorMessages((current) => [...current, { role: 'learner', text: question }]);
    setTutorQuestion('');
    setTutorLoading(true);
    const result = await postApi('/ai/tutor', { craftId, levelId, lessonIndex, question }, apiOnline);
    const answer = result?.answer || `এই পাঠের মূল কথা: ${lessons[lessonIndex].body}`;
    setTutorMessages((current) => [...current, { role: 'tutor', source: result?.source === 'member-3-tutor' ? 'member-3-tutor' : 'lesson-context', text: answer }]);
    setTutorLoading(false);
  }

  function resetProgress() {
    if (!window.confirm('এই কারুশিল্পের শেখার অগ্রগতি শুরু থেকে দেখাবেন?')) return;
    updateCraftProgress({ completed: [], passed: [], scores: {}, submission: null, nextUnlocked: false });
  }

  function handleFileChange(event) {
    const selected = event.target.files?.[0];
    if (!selected) return;
    if (!selected.type.startsWith('image/')) {
      window.alert('একটি ছবির ফাইল বেছে নিন।');
      return;
    }
    setFile(selected);
    setPhotoPreview(URL.createObjectURL(selected));
  }

  const navItems = [
    { href: '#overview', label: 'শেখার ঘর', icon: Compass },
    { href: '#learning-path', label: 'পাঠ ও কুইজ', icon: BookOpen },
    { href: '#project', label: 'প্রজেক্ট মূল্যায়ন', icon: ShieldCheck },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#overview" aria-label="শিল্পশিখা হোম">
          <span className="brand-mark"><Flower2 size={22} strokeWidth={1.8} /></span>
          <span className="brand-name">শিল্প<span>শিখা</span><small>বাংলার কারুশিল্প পাঠশালা</small></span>
        </a>
        <div className="sidebar-label">শেখার পথ</div>
        <nav className="side-nav" aria-label="প্রধান নেভিগেশন">
          {navItems.map(({ href, label, icon: Icon }, index) => (
            <a key={href} href={href} className={`nav-link ${index === 0 ? 'nav-active' : ''}`} onClick={() => setMobileMenuOpen(false)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>{index === 0 && <span className="nav-dot" />}
            </a>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-label">এই সপ্তাহ</div>
        <div className="streak-card">
          <span className="streak-icon"><Star size={16} fill="currentColor" /></span>
          <div><strong>৪ দিনের ধারা</strong><small>শেখা চালিয়ে যান</small></div>
          <ArrowDownRight size={16} className="streak-arrow" />
        </div>
        <div className="sidebar-spacer" />
        <div className="mentor-card">
          <span className="mentor-spark"><Sparkles size={16} /></span>
          <strong>শিল্পসাথী</strong>
          <p>আপনার শেখার পথে ছোট্ট সহায়তা।</p>
          <button type="button" className="mentor-link" onClick={askForFeedback}>পরামর্শ নিন <ArrowRight size={14} /></button>
        </div>
        <button type="button" className="profile-row" aria-label="প্রোফাইল">
          <span className="avatar">{identity.name?.trim().charAt(0) || 'শি'}</span><span className="profile-copy"><strong>{identity.name || 'সাইন-ইন প্রয়োজন'}</strong><small>{roleLabels[identity.role] || 'সদস্য'}</small></span><ChevronDown size={16} />
        </button>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu-button icon-button" type="button" aria-label="মেনু খুলুন" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>শেখার ঘর</span><ChevronRight size={15} /><strong>আমার পাঠশালা</strong></div>
          <div className="topbar-actions">
            <span className={`connection-status ${authRequired ? 'auth-required' : apiOnline ? 'connected' : ''}`} title={authRequired ? 'Member 3 সেশনে সাইন-ইন করুন' : apiOnline ? 'Python API ও MySQL সংযুক্ত' : 'API সংযোগ নেই'}><i />{authRequired ? 'সাইন-ইন প্রয়োজন' : apiOnline ? 'সংযুক্ত' : 'API বন্ধ'}</span>
            <button type="button" className="icon-button search-button" aria-label="খুঁজুন"><Search size={19} /></button>
            <button type="button" className="icon-button notification-button" aria-label="নোটিফিকেশন"><Bell size={19} /><i /></button>
            {identity.local ? <div className="role-switch" aria-label="স্থানীয় মূল্যায়ন মোড">
              <button type="button" className={!reviewMode ? 'selected' : ''} onClick={() => setReviewMode(false)}>শিক্ষার্থী</button>
              <button type="button" className={reviewMode ? 'selected' : ''} onClick={() => setReviewMode(true)}>মূল্যায়ন</button>
            </div> : <span className="role-badge">{roleLabels[identity.role] || 'সদস্য'}</span>}
          </div>
        </header>

        <div className="page-content">
          {blockedByAuth && <div className="auth-alert" role="status"><ShieldCheck size={17} /><span>শেখা ও মূল্যায়ন চালিয়ে যেতে Member 3 অ্যাকাউন্টে সাইন-ইন করুন।</span></div>}
          <section className="welcome-row" id="overview">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> রোববার, ১২ জানুয়ারি ২০২৫</p>
              <h1>শুভ সকাল{identity.name ? `, ${identity.name.trim().split(/\s+/)[0]}` : ''} <span className="greeting-flower">✿</span></h1>
              <p className="welcome-copy">একটু একটু করে শিখলেই, হাতের কাজ একদিন গল্প বলে।</p>
            </div>
            <button type="button" className="text-button reset-button" onClick={resetProgress}>শুরু থেকে দেখুন <ArrowRight size={15} /></button>
          </section>

          <section className="hero-banner" aria-label="চলতি কোর্স">
            <div className="hero-copy">
              <span className="hero-kicker"><span className="live-dot" /> আপনার চলতি পাঠ</span>
              <h2>{craft.name}<br /><span>{craft.tagline}</span></h2>
              <p>ঐতিহ্যের ছোঁয়ায় শিখুন নিজের ছন্দে। আজকের পাঠটি শেষ করে এগিয়ে যান।</p>
              <a className="hero-cta" href="#learning-path">পাঠে ফিরে যান <ArrowRight size={16} /></a>
              <div className="hero-meta"><span><BookOpen size={15} /> ৩টি পাঠ</span><span><Clock3 size={15} /> ৩৫ মিনিট</span><span><Award size={15} /> ১টি প্রজেক্ট</span></div>
            </div>
            <div className="hero-image-wrap">
              <img src="https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=1100&q=85" alt="বাংলার হাতে তৈরি কারুশিল্প" />
              <div className="image-caption"><span className="caption-flower">✿</span><span>হাতে তৈরি, মন থেকে</span></div>
              <div className="image-stamp"><span>ঐতিহ্য</span><small>●</small><span>অনুশীলন</span></div>
            </div>
            <span className="hero-decoration hero-decoration-one" />
            <span className="hero-decoration hero-decoration-two" />
          </section>

          <section className="stats-row" aria-label="শেখার পরিসংখ্যান">
            <article className="stat-item"><span className="stat-icon stat-terracotta"><BookOpen size={18} /></span><div><strong>{doneCount} <small>/ {lessons.length}</small></strong><span>পাঠ সম্পন্ন</span></div></article>
            <article className="stat-item"><span className="stat-icon stat-green"><CheckCircle2 size={18} /></span><div><strong>{Object.values(selectedProgress.scores).filter((score) => score >= 70).length}</strong><span>কুইজে উত্তীর্ণ</span></div></article>
            <article className="stat-item"><span className="stat-icon stat-gold"><Star size={18} /></span><div><strong>৪ দিন</strong><span>নিয়মিত অনুশীলন</span></div></article>
            <article className="stat-item"><span className="stat-icon stat-blue"><Award size={18} /></span><div><strong>{selectedProgress.submission?.status === 'approved' ? '১' : '০'}</strong><span>অনুমোদিত প্রজেক্ট</span></div></article>
          </section>

          <section className="craft-section" aria-labelledby="craft-heading">
            <div className="section-heading">
              <div><p className="section-overline">আপনার আগ্রহ</p><h2 id="craft-heading">কারুশিল্প বেছে নিন</h2></div>
              <button type="button" className="text-button" onClick={() => document.getElementById('learning-path')?.scrollIntoView({ behavior: 'smooth' })}>সব কোর্স <ArrowRight size={15} /></button>
            </div>
            <div className="craft-grid">
              {crafts.map((item) => {
                const Icon = item.icon;
                return (
                  <button type="button" key={item.id} className={`craft-tile ${item.color} ${craftId === item.id ? 'craft-selected' : ''}`} onClick={() => setCraftId(item.id)} aria-pressed={craftId === item.id}>
                    <span className="craft-icon"><Icon size={20} strokeWidth={1.7} /></span><span className="craft-name">{item.name}</span><small>{item.short}</small>
                    {craftId === item.id && <span className="craft-check"><Check size={12} /></span>}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="learning-section" id="learning-path">
            <div className="section-heading learning-heading">
              <div><p className="section-overline">চলতি কোর্স</p><h2>শেখার পথ</h2></div>
              <div className="level-control" role="group" aria-label="শেখার স্তর">
                {levels.map((level, index) => {
                  const unlocked = !blockedByAuth && isLevelUnlocked(index);
                  return <button key={level.id} className={level.id === levelId ? 'level-active' : ''} type="button" disabled={!unlocked} title={!unlocked ? 'আগের স্তরের প্রজেক্ট অনুমোদন প্রয়োজন' : undefined} onClick={() => setLevelId(level.id)}>{level.label}</button>;
                })}
              </div>
            </div>
            <div className="course-layout">
              <div className="lesson-panel">
                <div className="course-title-row">
                  <div className={`course-emblem ${craft.color}`}><CraftIcon size={23} strokeWidth={1.7} /></div>
                  <div className="course-title-copy"><span>{levels.find((level) => level.id === levelId)?.english} · ৩টি পাঠ</span><h3>{courseTitle}</h3></div>
                  <button type="button" className="more-button icon-button" aria-label="কোর্সের আরও বিকল্প"><ChevronDown size={18} /></button>
                </div>
                <div className="course-progress-row">
                  <div className="course-progress-track"><span style={{ width: `${coursePercent}%` }} /></div>
                  <span>{coursePercent}%</span><small>{doneCount} / {lessons.length} পাঠ</small>
                </div>
                <div className="lesson-list">
                  {lessons.map((lesson, index) => {
                    const complete = selectedProgress.completed.includes(index) && selectedProgress.passed.includes(index);
                    const available = index === 0 || (selectedProgress.completed.includes(index - 1) && selectedProgress.passed.includes(index - 1));
                    const active = available && !complete;
                    return (
                      <article key={`${craftId}-${lesson.title}`} className={`lesson-row ${complete ? 'lesson-complete' : ''} ${active ? 'lesson-current' : ''} ${!available ? 'lesson-locked' : ''}`}>
                        <div className="lesson-marker">{complete ? <Check size={16} /> : !available ? <span className="lock-mark">{index + 1}</span> : <span>{index + 1}</span>}</div>
                        <div className="lesson-copy"><div className="lesson-title-line"><h4>{lesson.title}</h4>{active && <span className="current-tag">চলতি পাঠ</span>}</div><p>{lesson.detail}</p><span className="lesson-duration"><Clock3 size={13} /> {lesson.duration}{selectedProgress.scores[index] && <span className="score-chip"> · কুইজ {selectedProgress.scores[index]}%</span>}</span></div>
                        <button type="button" className={`lesson-action ${active ? 'lesson-action-active' : ''}`} onClick={() => openLesson(index)} disabled={!available || blockedByAuth} aria-label={`${lesson.title} ${complete ? 'আবার পড়ুন' : 'শুরু করুন'}`}>
                          {complete ? <CheckCircle2 size={19} /> : active ? <Play size={16} fill="currentColor" /> : <ChevronDown size={17} />}
                        </button>
                      </article>
                    );
                  })}
                </div>
                <div className="path-footer"><span><Lightbulb size={15} /> ছোট অনুশীলন নিয়মিত করলেই হাত পাকবে।</span><button type="button" className="text-button" onClick={resetProgress}>আবার শুরু <ArrowRight size={14} /></button></div>
              </div>

              <aside className="progress-panel">
                <div className="panel-topline"><span>এই কোর্সে</span><button type="button" className="icon-button tiny-button" aria-label="অগ্রগতি সম্পর্কে তথ্য"><CircleHelp size={17} /></button></div>
                <div className="progress-ring" style={{ '--progress': `${coursePercent}%` }}><div><strong>{coursePercent}<small>%</small></strong><span>সম্পন্ন</span></div></div>
                <p className="progress-message">{selectedProgress.nextUnlocked ? (levelId === 'advanced' ? 'এই কারুশিল্পের সব স্তর সম্পন্ন।' : 'অনুমোদন পেয়ে পরের স্তর খুলেছে।') : projectReady ? 'চমৎকার! প্রজেক্টের জন্য প্রস্তুত।' : `${lessons.length - doneCount}টি পাঠ শেষ করলেই প্রজেক্ট খুলবে।`}</p>
                <div className="panel-divider" />
                <div className="level-summary"><span className="summary-icon"><CraftIcon size={16} /></span><div><small>আপনার স্তর</small><strong>{levels.find((level) => level.id === levelId)?.label} শিক্ষার্থী</strong></div><ChevronRight size={16} /></div>
                <div className="weekly-goal"><span className="goal-label">সাপ্তাহিক লক্ষ্য</span><div className="goal-bar"><span style={{ width: '58%' }} /></div><div className="goal-caption"><span>৩ / ৫ দিন</span><span>আর ২ দিন বাকি</span></div></div>
              </aside>
            </div>
          </section>

          <section className="bottom-grid" id="project">
            <article className="project-card">
              <div className="project-topline"><span className="section-overline">পাঠ শেষে</span><span className={`assessment-pill ${selectedProgress.submission?.status || (projectReady ? 'ready' : 'locked')}`}>{selectedProgress.submission?.status === 'approved' ? 'অনুমোদিত' : selectedProgress.submission?.status === 'revision' ? 'সংশোধন প্রয়োজন' : selectedProgress.submission ? 'পর্যালোচনায়' : projectReady ? 'জমা দিতে প্রস্তুত' : 'পাঠ শেষ হলে খুলবে'}</span></div>
              <div className="project-intro"><span className="project-icon"><Award size={21} /></span><div><h3>হাতের কাজের প্রজেক্ট</h3><p>আপনার শেখা কৌশল দিয়ে একটি ছোট কাজ তৈরি করুন।</p></div></div>
              <div className="project-instructions"><h4>আপনার কাজ</h4><ol><li>{craft.name} কৌশল ব্যবহার করে একটি ছোট নমুনা তৈরি করুন।</li><li>কাজটি দিনের আলোয় পরিষ্কারভাবে ছবি তুলুন।</li><li>ছবি ও ছোট্ট বিবরণ জমা দিন; মূল্যায়নের পর পরের পাঠ খুলবে।</li></ol></div>
              {selectedProgress.submission ? (
                <div className={`submission-state ${selectedProgress.submission.status}`}>
                  {selectedProgress.submission.photoPreview && <img className="submission-preview" src={selectedProgress.submission.photoPreview} alt="জমা দেওয়া প্রজেক্ট" />}
                  <span className="submission-state-icon">{selectedProgress.submission.status === 'approved' ? <CheckCircle2 size={18} /> : <Clock3 size={18} />}</span>
                  <div className="submission-copy"><strong>{selectedProgress.submission.status === 'approved' ? 'প্রজেক্ট অনুমোদিত' : selectedProgress.submission.status === 'revision' ? 'আরও একবার দেখে নিন' : 'প্রজেক্ট জমা হয়েছে'}</strong><small>{selectedProgress.submission.status === 'approved' ? 'পরের শেখার ধাপ এখন উন্মুক্ত।' : selectedProgress.submission.status === 'revision' ? 'পরামর্শ দেখে সংশোধন করে আবার জমা দিন।' : 'মূল্যায়ন শেষ হলে এখানে অবস্থা দেখাবে।'}</small></div>
                  {reviewMode && selectedProgress.submission.status === 'pending' && <div className="review-actions"><button type="button" onClick={() => reviewProject('revision')}>সংশোধন</button><button type="button" className="approve-button" onClick={() => reviewProject('approved')}>অনুমোদন <Check size={14} /></button></div>}
                                    {reviewMode && (identity.local || ['assessor', 'admin'].includes(identity.role)) && selectedProgress.submission.status === 'pending' && <div className="review-actions"><button type="button" onClick={() => reviewProject('revision')}>সংশোধন</button><button type="button" className="approve-button" onClick={() => reviewProject('approved')}>অনুমোদন <Check size={14} /></button></div>}
                  {selectedProgress.submission.status === 'revision' && !reviewMode && <button type="button" className="text-button resubmit-link" onClick={() => updateCraftProgress({ submission: null })}>আবার জমা দিন <ArrowRight size={14} /></button>}
                </div>
              ) : (
                <form className="submission-form" onSubmit={submitProject}>
                  <label className={`upload-zone ${file ? 'upload-ready' : ''}`}>
                    {photoPreview ? <img src={photoPreview} alt="নির্বাচিত প্রজেক্টের ছবি" /> : <span className="upload-symbol"><Upload size={19} /></span>}
                    <span className="upload-copy"><strong>{file ? file.name : 'প্রজেক্টের ছবি যোগ করুন'}</strong><small>{file ? 'ছবি বেছে নেওয়া হয়েছে' : 'JPG, PNG বা WebP · সর্বোচ্চ ৫ এমবি'}</small></span>
                    <span className="upload-browse">ছবি বাছুন</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFileChange} disabled={!projectReady || blockedByAuth} />
                  </label>
                  <label className="note-label" htmlFor="project-note">কাজের ছোট্ট বিবরণ</label>
                  <textarea id="project-note" rows="2" maxLength="400" placeholder="কোন কৌশলটি ব্যবহার করেছেন?" value={projectNote} onChange={(event) => setProjectNote(event.target.value)} disabled={!projectReady || blockedByAuth} />
                  <button type="submit" className="submit-project-button" disabled={!projectReady || !file || blockedByAuth}><span>মূল্যায়নের জন্য জমা দিন</span><Send size={16} /></button>
                  {!projectReady && <small className="locked-note"><ChevronDown size={14} /> তিনটি পাঠ ও কুইজ শেষ হলে জমা দিতে পারবেন।</small>}
                </form>
              )}
              {selectedProgress.nextUnlocked && <div className="next-lesson-banner"><span><Sparkles size={16} /></span><p><strong>পরের শেখার ধাপ উন্মুক্ত!</strong><small>{levelId === 'advanced' ? 'নতুন একটি কারুশিল্প বেছে নিয়ে শুরু করুন।' : 'অনুমোদিত প্রজেক্টের পরের স্তরে এগিয়ে যান।'}</small></p><button type="button" className="text-button" onClick={() => {
                const nextLevel = levels[levels.findIndex((level) => level.id === levelId) + 1];
                if (nextLevel) setLevelId(nextLevel.id);
                else {
                  const nextCraft = crafts[(crafts.findIndex((item) => item.id === craftId) + 1) % crafts.length];
                  setCraftId(nextCraft.id);
                  setLevelId('beginner');
                }
                document.getElementById('learning-path')?.scrollIntoView({ behavior: 'smooth' });
              }}>{levelId === 'advanced' ? 'নতুন কারুশিল্প' : 'পরের স্তরে যান'} <ArrowRight size={14} /></button></div>}
            </article>

            <aside className="companion-card">
              <div className="companion-art"><span className="companion-sun" /><span className="companion-leaf leaf-a"><Leaf size={29} /></span><span className="companion-leaf leaf-b"><Leaf size={21} /></span><span className="companion-flower">✿</span><span className="companion-ground" /></div>
              <div className="companion-content"><span className="ai-label"><Sparkles size={14} /> শিল্পসাথী · শেখার সহায়তা</span><h3>আজকের কাজ নিয়ে<br />কিছু জানতে চান?</h3><p>আপনার অগ্রগতি অনুযায়ী ছোট্ট পরামর্শ নিন।</p>
                {feedback && <div className="feedback-bubble"><MessageCircle size={15} /><span>{feedback}</span></div>}
                <button type="button" className="companion-button" onClick={askForFeedback} disabled={feedbackLoading}>{feedbackLoading ? 'ভাবছি...' : feedback ? 'আরেকটি পরামর্শ' : 'পরামর্শ নিন'} <ArrowRight size={15} /></button>
              </div>
              <div className="companion-foot"><span>শেখা আপনার নিজের গতিতে</span><span>♡</span></div>
            </aside>
          </section>

          <footer className="page-footer"><span>শিল্পশিখা <i>·</i> বাংলার কারুশিল্প, নতুন দিনের পাঠ</span><span>আপনার শেখা, আপনার গল্প <Flower2 size={13} /></span></footer>
        </div>
      </main>

      <nav className="mobile-bottom-nav" aria-label="মোবাইল নেভিগেশন">
        <a href="#overview"><Compass size={19} /><span>শেখার ঘর</span></a>
        <a href="#learning-path"><BookOpen size={19} /><span>পাঠ ও কুইজ</span></a>
        <a href="#project"><ShieldCheck size={19} /><span>প্রজেক্ট</span></a>
      </nav>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section className="learning-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button type="button" className="modal-close icon-button" onClick={() => setModal(null)} aria-label="বন্ধ করুন"><X size={20} /></button>
            {modal === 'lesson' ? (
              <>
                <span className="modal-kicker"><BookOpen size={15} /> পাঠ {lessonIndex + 1} · {craft.name}</span>
                <h2 id="modal-title">{lessons[lessonIndex].title}</h2>
                <p className="modal-description">{lessons[lessonIndex].detail}</p>
                <div className="lesson-reading"><span className="reading-mark">✿</span><p>{lessons[lessonIndex].body}</p><div className="lesson-tip"><Lightbulb size={17} /><span>নিজের হাতে একবার করে দেখুন। ভুল হলে সেটিও শেখার অংশ।</span></div></div>
                <section className="lesson-tutor" aria-label="এই পাঠে শিল্পসাথী">
                  <div className="tutor-heading"><span className="ai-label"><Sparkles size={14} /> শিল্পসাথী · এই পাঠ</span><span>কিছু জানতে চান?</span></div>
                  {tutorMessages.length > 0 && <div className="tutor-transcript" aria-live="polite">{tutorMessages.map((message, index) => <p className={`tutor-message ${message.role}`} key={`${message.role}-${index}`}><span>{message.role === 'tutor' ? message.source === 'member-3-tutor' ? 'শিল্পসাথী · AI শিক্ষক' : 'পাঠভিত্তিক সহায়তা' : 'আপনি'}</span>{message.text}</p>)}</div>}
                  <form className="tutor-form" onSubmit={askLessonTutor}>
                    <textarea rows="2" maxLength="1000" value={tutorQuestion} onChange={(event) => setTutorQuestion(event.target.value)} placeholder="এই পাঠের কোন অংশটি জানতে চান?" disabled={blockedByAuth || tutorLoading} />
                    <button type="submit" className="icon-button tutor-send" aria-label="শিল্পসাথীকে জিজ্ঞেস করুন" title="জিজ্ঞেস করুন" disabled={!tutorQuestion.trim() || blockedByAuth || tutorLoading}>{tutorLoading ? <span className="tutor-loading">…</span> : <Send size={17} />}</button>
                  </form>
                </section>
                <div className="modal-meta"><span><Clock3 size={15} /> {lessons[lessonIndex].duration}</span><span><ShieldCheck size={15} /> পাঠ শেষে ছোট কুইজ</span></div>
                <button type="button" className="modal-primary" onClick={finishLesson}>পাঠ শেষ, কুইজ দিন <ArrowRight size={17} /></button>
              </>
            ) : (
              <>
                <span className="modal-kicker"><CircleHelp size={15} /> পাঠ {lessonIndex + 1} · {activeQuiz.length}টি প্রশ্ন</span>
                <h2 id="modal-title">শেখা একটু যাচাই করি</h2>
                <p className="modal-description">সঠিক উত্তর বেছে নিন। ৭০% পেলেই পরের পাঠ খুলবে।</p>
                {quizResult ? (
                  <div className={`quiz-result ${quizResult.passed ? 'quiz-passed' : 'quiz-failed'}`}>
                    <span className="result-icon">{quizResult.passed ? <CheckCircle2 size={26} /> : <ArrowDownRight size={26} />}</span>
                    <strong>{quizResult.score}%</strong>
                    <h3>{quizResult.passed ? 'খুব ভালো! পাঠটি আয়ত্ত হয়েছে।' : 'আরেকবার চেষ্টা করুন।'}</h3>
                    <p>{quizResult.passed ? 'আপনার পরের পাঠ এখন শেখার পথে উন্মুক্ত।' : 'পাঠের মূল কথাগুলো আরেকবার দেখে নিয়ে কুইজ দিন।'}</p>
                    <button type="button" className="modal-primary" onClick={() => { if (quizResult.passed) setModal(null); else { setAnswers({}); setQuizResult(null); } }}>{quizResult.passed ? 'শেখার পথে ফিরুন' : 'আবার চেষ্টা করুন'} <ArrowRight size={17} /></button>
                  </div>
                ) : (
                  <div className="quiz-questions">
                    {activeQuiz.map((item, index) => (
                      <fieldset className="quiz-question" key={item.question}><legend><span>{index + 1}</span>{item.question}</legend>
                        <div className="quiz-options">{item.options.map((option, optionIndex) => <label key={option} className={answers[index] === optionIndex ? 'option-selected' : ''}><input type="radio" name={`question-${index}`} checked={answers[index] === optionIndex} onChange={() => setAnswers({ ...answers, [index]: optionIndex })} /><span className="radio-mark" />{option}</label>)}</div>
                      </fieldset>
                    ))}
                    <button type="button" className="modal-primary" disabled={Object.keys(answers).length !== quizQuestions.length} onClick={submitQuiz}>উত্তর জমা দিন <ArrowRight size={17} /></button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
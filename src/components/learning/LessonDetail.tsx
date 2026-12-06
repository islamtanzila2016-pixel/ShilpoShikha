import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { speakCraftText, stopSpeaking } from '../../services/aiService';
import {
  ArrowLeft,
  CheckCircle2,
  Sparkles,
  Layers,
  Hammer,
  AlertTriangle,
  ShieldAlert,
  HelpCircle,
  FileCheck,
  Award,
  ChevronRight,
  Lightbulb,
  Volume2,
  Square,
} from 'lucide-react';

export const LessonDetail: React.FC = () => {
  const {
    selectedLesson,
    setSelectedLesson,
    completedLessonIds,
    markLessonComplete,
    setActiveQuizLessonId,
    setActiveProjectLessonId,
    setIsAiDrawerOpen,
  } = useApp();

  const [activeStepTab, setActiveStepTab] = useState<number>(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  if (!selectedLesson) return null;

  const isCompleted = completedLessonIds.includes(selectedLesson.id);

  const handleToggleVoiceGuide = (textToRead: string) => {
    if (isPlayingAudio) {
      stopSpeaking();
      setIsPlayingAudio(false);
      return;
    }
    setIsPlayingAudio(true);
    speakCraftText(
      textToRead,
      () => setIsPlayingAudio(true),
      () => setIsPlayingAudio(false)
    );
  };

  return (
    <div className="space-y-6 pb-16 max-w-4xl mx-auto">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setSelectedLesson(null)}
          className="flex items-center gap-2 text-xs font-semibold text-amber-900 hover:text-amber-700 transition-colors py-1 group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>কোর্স পাঠ্যসূচিতে ফিরে যান</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Voice Reading Button */}
          <button
            onClick={() => handleToggleVoiceGuide(`${selectedLesson.titleBn}। ${selectedLesson.introductionBn}`)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              isPlayingAudio
                ? 'bg-amber-900 text-amber-100 animate-pulse'
                : 'bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300'
            }`}
            title="পাঠের বিবরণ ভয়েসে শুনুন"
          >
            {isPlayingAudio ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>ভয়েস থামান</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-amber-800" />
                <span>ভয়েসে শুনুন 🔊</span>
              </>
            )}
          </button>

          {/* Mark Completed Button */}
          <button
            onClick={() => markLessonComplete(selectedLesson.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              isCompleted
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-800 hover:bg-amber-900 text-white shadow-sm active:scale-95'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isCompleted ? 'পাঠ সম্পন্ন হয়েছে' : 'সম্পন্ন চিহ্নিত করুন'}</span>
          </button>
        </div>
      </div>

      {/* Lesson Header Card */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-7 shadow-sm space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-amber-800 font-semibold">
            <span>{selectedLesson.level === 'beginner' ? 'প্রাথমিক লেভেল' : selectedLesson.level === 'intermediate' ? 'মাঝারি লেভেল' : 'উচ্চতর লেভেল'}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedLesson.durationMinutes} মিনিট পাঠকাল</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            {selectedLesson.titleBn}
          </h1>
          <p className="text-xs text-stone-500 font-sans">{selectedLesson.titleEn}</p>
        </div>

        {/* Introduction */}
        <div className="bg-amber-50/50 rounded-xl p-4 border border-amber-100 text-xs sm:text-sm text-stone-700 leading-relaxed space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-stone-900 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-amber-700" />
              ভূমিকা ও গুরুত্ব
            </h2>
            <button
              onClick={() => handleToggleVoiceGuide(selectedLesson.introductionBn)}
              className="text-[11px] text-amber-900 font-bold hover:underline flex items-center gap-1"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>ভূমিকা শুনুন</span>
            </button>
          </div>
          <p>{selectedLesson.introductionBn}</p>
        </div>

        {/* Learning Objectives */}
        <div className="space-y-2 pt-1">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            শিক্ষণ উদ্দেশ্যসমূহ (Learning Objectives)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {selectedLesson.objectivesBn.map((obj, i) => (
              <div key={i} className="flex items-start gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-100 text-xs text-stone-700">
                <CheckCircle2 className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
                <span>{obj}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Required Materials & Tools Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-amber-800" />
              প্রয়োজনীয় কাঁচামাল
            </h3>
            <ul className="space-y-1 text-xs text-stone-600">
              {selectedLesson.materialsBn.map((mat, i) => (
                <li key={i} className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-700" />
                  <span>{mat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <Hammer className="w-3.5 h-3.5 text-amber-800" />
              প্রয়োজনীয় সরঞ্জাম ও যন্ত্রপাতি
            </h3>
            <ul className="space-y-1 text-xs text-stone-600">
              {selectedLesson.toolsBn.map((tool, i) => (
                <li key={i} className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-stone-600" />
                  <span>{tool}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Step-by-Step Instructions & Visual Demo */}
      <div className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-7 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900">
            ধাপভিত্তিক কাজের নির্দেশিকা ({selectedLesson.steps.length}টি ধাপ)
          </h2>
          <span className="text-xs text-amber-900 font-semibold">হাতে-কলমে প্রশিক্ষণ</span>
        </div>

        {/* Step Selector Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-stone-100">
          {selectedLesson.steps.map((st, idx) => (
            <button
              key={st.stepNumber}
              onClick={() => setActiveStepTab(idx)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all flex items-center gap-2 ${
                activeStepTab === idx
                  ? 'bg-amber-800 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              <span>ধাপ {st.stepNumber}</span>
              <span className="hidden sm:inline font-normal">| {st.titleBn}</span>
            </button>
          ))}
        </div>

        {/* Active Step Content */}
        {selectedLesson.steps[activeStepTab] && (
          <div className="space-y-4 animate-in fade-in duration-150">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  ধাপ {selectedLesson.steps[activeStepTab].stepNumber}: {selectedLesson.steps[activeStepTab].titleBn}
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">নিখুঁতভাবে নির্দেশাবলী অনুসরণ করুন</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    handleToggleVoiceGuide(
                      `ধাপ ${selectedLesson.steps[activeStepTab].stepNumber}: ${selectedLesson.steps[activeStepTab].titleBn}। ${selectedLesson.steps[activeStepTab].instructionBn}`
                    )
                  }
                  className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-2xs"
                  title="এই ধাপের নির্দেশিকা শুনুন"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                  <span>শুনুন</span>
                </button>
                <div className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                  {activeStepTab + 1} / {selectedLesson.steps.length}
                </div>
              </div>
            </div>

            <p className="text-sm text-stone-700 leading-relaxed bg-stone-50 p-4 rounded-xl border border-stone-100">
              {selectedLesson.steps[activeStepTab].instructionBn}
            </p>

            {/* Pro Tip Box */}
            {selectedLesson.steps[activeStepTab].tipBn && (
              <div className="bg-amber-50/80 border border-amber-200/90 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-950">
                <Lightbulb className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">গুরুত্বপূর্ণ টিপ: </span>
                  <span>{selectedLesson.steps[activeStepTab].tipBn}</span>
                </div>
              </div>
            )}

            {/* Step Navigation Controls */}
            <div className="flex items-center justify-between pt-2">
              <button
                disabled={activeStepTab === 0}
                onClick={() => setActiveStepTab((prev) => Math.max(0, prev - 1))}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-stone-100 text-stone-700 disabled:opacity-40 hover:bg-stone-200 transition-colors"
              >
                আগের ধাপ
              </button>

              <button
                disabled={activeStepTab === selectedLesson.steps.length - 1}
                onClick={() => setActiveStepTab((prev) => Math.min(selectedLesson.steps.length - 1, prev + 1))}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-800 text-white disabled:opacity-40 hover:bg-amber-900 transition-colors flex items-center gap-1"
              >
                <span>পরের ধাপ</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Demonstration Image Preview */}
        {selectedLesson.demonstrationImage && (
          <div className="pt-2">
            <h3 className="text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">
              নকশা ও সমাপ্তি প্রদর্শনী ছবি (Demonstration)
            </h3>
            <div className="rounded-xl overflow-hidden border border-stone-200 bg-stone-100 h-64 w-full">
              <img
                src={selectedLesson.demonstrationImage}
                alt={selectedLesson.titleBn}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}
      </div>

      {/* Common Mistakes & Safety Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Common Mistakes */}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            সাধারণ ভুলত্রুটি ও সমাধান
          </h2>
          <div className="space-y-2.5">
            {selectedLesson.commonMistakes.map((cm, i) => (
              <div key={i} className="text-xs space-y-1 bg-stone-50 p-3 rounded-xl border border-stone-100">
                <p className="font-bold text-red-700 flex items-center gap-1">
                  <span>ভুল:</span> {cm.mistakeBn}
                </p>
                <p className="text-stone-700 flex items-center gap-1">
                  <span className="font-semibold text-emerald-700">সমাধান:</span> {cm.solutionBn}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Safety Instructions */}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
          <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-emerald-700" />
            নিরাপত্তা ও কর্মক্ষেত্রের সতর্কতা
          </h2>
          <ul className="space-y-2 text-xs text-stone-600">
            {selectedLesson.safetyInstructionsBn.map((safe, i) => (
              <li key={i} className="flex items-start gap-2 bg-emerald-50/40 p-2.5 rounded-xl border border-emerald-100/60">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                <span>{safe}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Practice Activity Card */}
      <div className="bg-gradient-to-r from-amber-900 to-amber-950 rounded-2xl p-5 sm:p-6 text-white shadow-md space-y-3">
        <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
          <Sparkles className="w-4 h-4" />
          <span>বাড়ির অনুশীলনমূলক কাজ (Practice Activity)</span>
        </div>
        <h2 className="text-lg font-bold text-amber-50">আজকের অনুশীলনী:</h2>
        <p className="text-xs sm:text-sm text-stone-200 leading-relaxed bg-white/10 p-3.5 rounded-xl">
          {selectedLesson.practiceActivityBn}
        </p>

        {/* Interactive Triggers: AI Chat, Quiz, and Practical Project Submission */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          {/* Ask AI Tutor */}
          <button
            onClick={() => setIsAiDrawerOpen(true)}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>এই পাঠ নিয়ে এআই সহায়িকাকে প্রশ্ন করুন</span>
          </button>

          {/* Launch Quiz */}
          <button
            onClick={() => setActiveQuizLessonId(selectedLesson.id)}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 active:scale-95"
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
            <span>কুইজ শুরু করুন (পাস মার্ক ৭০%)</span>
          </button>

          {/* Submit Practical Project */}
          <button
            onClick={() => setActiveProjectLessonId(selectedLesson.id)}
            className="px-4 py-2 bg-stone-800 hover:bg-stone-700 text-amber-200 border border-amber-700 font-bold text-xs rounded-xl transition-colors flex items-center gap-1.5 active:scale-95"
          >
            <FileCheck className="w-3.5 h-3.5 text-amber-400" />
            <span>ব্যবহারিক প্রকল্পের ছবি জমা দিন</span>
          </button>
        </div>
      </div>
    </div>
  );
};

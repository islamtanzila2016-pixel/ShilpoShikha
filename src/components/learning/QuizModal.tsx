import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { QUIZZES } from '../../data/craftData';
import {
  X,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Award,
  RefreshCw,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import confetti from 'canvas-confetti';

export const QuizModal: React.FC = () => {
  const {
    activeQuizLessonId,
    setActiveQuizLessonId,
    markLessonComplete,
    setActiveProjectLessonId,
  } = useApp();

  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [retakeCount, setRetakeCount] = useState<number>(0);

  if (!activeQuizLessonId) return null;

  const quiz = QUIZZES.find((q) => q.lessonId === activeQuizLessonId) || QUIZZES[0];

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    if (isSubmitted) return;
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  // Calculate score
  let correctCount = 0;
  quiz.questions.forEach((q) => {
    if (selectedAnswers[q.id] === q.correctOptionIndex) {
      correctCount += 1;
    }
  });

  const totalQuestions = quiz.questions.length;
  const scorePercentage = Math.round((correctCount / totalQuestions) * 100);
  const isPassed = scorePercentage >= quiz.passPercentage;

  const handleSubmit = () => {
    setIsSubmitted(true);
    if (isPassed) {
      markLessonComplete(activeQuizLessonId);
      // Trigger joyful celebration confetti
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#b45309', '#15803d', '#f59e0b', '#dc2626'],
        });
      } catch (e) {
        // ignore
      }
    }
  };

  const handleRetake = () => {
    setSelectedAnswers({});
    setIsSubmitted(false);
    setRetakeCount((prev) => prev + 1);
  };

  const allAnswered = quiz.questions.every((q) => selectedAnswers[q.id] !== undefined);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-2xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-amber-900 text-white p-5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>মূল্যায়ন কুইজ · পাস মার্ক ৭০%</span>
              {retakeCount > 0 && <span>· প্রচেষ্টা #{retakeCount + 1}</span>}
            </div>
            <h2 className="text-lg font-bold text-amber-50">{quiz.titleBn}</h2>
          </div>
          <button
            onClick={() => setActiveQuizLessonId(null)}
            className="p-1.5 rounded-full hover:bg-amber-800 text-amber-200 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quiz Body */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Result Banner if submitted */}
          {isSubmitted && (
            <div
              className={`p-5 rounded-2xl border flex flex-col sm:flex-row items-center justify-between gap-4 ${
                isPassed
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-red-50 border-red-200 text-red-950'
              }`}
            >
              <div className="flex items-center gap-3.5 text-center sm:text-left">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center text-xl shrink-0 font-bold ${
                    isPassed ? 'bg-emerald-600 text-white shadow-sm' : 'bg-red-600 text-white'
                  }`}
                >
                  {isPassed ? <Award className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
                </div>
                <div>
                  <h3 className="font-bold text-base">
                    {isPassed ? 'অভিনন্দন! আপনি উত্তীর্ণ হয়েছেন 🎉' : 'পুনরায় চেষ্টা করুন ⚠️'}
                  </h3>
                  <p className="text-xs text-stone-600 mt-0.5">
                    মোট নম্বর: <span className="font-bold text-stone-900">{scorePercentage}%</span> ({correctCount}/{totalQuestions}টি সঠিক) · পাস মার্ক ৭০%
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isPassed ? (
                  <button
                    onClick={handleRetake}
                    className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>পুনরায় কুইজ দিন</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setActiveQuizLessonId(null);
                      setActiveProjectLessonId(activeQuizLessonId);
                    }}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
                  >
                    <span>ব্যবহারিক প্রকল্পে যান</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Question List */}
          <div className="space-y-6">
            {quiz.questions.map((q, qIndex) => {
              const selectedOpt = selectedAnswers[q.id];
              const isCorrect = selectedOpt === q.correctOptionIndex;

              return (
                <div key={q.id} className="space-y-3 bg-stone-50/60 p-4 rounded-2xl border border-stone-200">
                  <div className="flex items-start gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-amber-800 text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                      {qIndex + 1}
                    </span>
                    <h3 className="text-sm font-bold text-stone-900 leading-snug">
                      {q.questionBn}
                    </h3>
                  </div>

                  {/* 4 Options */}
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    {q.optionsBn.map((opt, optIndex) => {
                      const isSelected = selectedOpt === optIndex;
                      const isTargetCorrect = q.correctOptionIndex === optIndex;

                      let btnStyle = 'border-stone-200 bg-white text-stone-700 hover:border-amber-700/60';
                      if (isSubmitted) {
                        if (isTargetCorrect) {
                          btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold ring-1 ring-emerald-500';
                        } else if (isSelected && !isCorrect) {
                          btnStyle = 'border-red-400 bg-red-50 text-red-900 font-semibold';
                        } else {
                          btnStyle = 'border-stone-200 bg-white opacity-50';
                        }
                      } else if (isSelected) {
                        btnStyle = 'border-amber-800 bg-amber-50 text-amber-950 font-semibold ring-1 ring-amber-800';
                      }

                      return (
                        <button
                          key={optIndex}
                          disabled={isSubmitted}
                          onClick={() => handleSelectOption(q.id, optIndex)}
                          className={`w-full text-left p-3 rounded-xl border text-xs transition-all flex items-center justify-between gap-3 ${btnStyle}`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="w-5 h-5 rounded-full border flex items-center justify-center text-[10px] shrink-0 font-mono">
                              {['ক', 'খ', 'গ', 'ঘ'][optIndex]}
                            </span>
                            <span>{opt}</span>
                          </div>

                          {isSubmitted && isTargetCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {isSubmitted && isSelected && !isCorrect && (
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Explanation after submission */}
                  {isSubmitted && (
                    <div className="mt-2 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 space-y-1">
                      <span className="font-bold flex items-center gap-1 text-amber-900">
                        <Sparkles className="w-3.5 h-3.5" />
                        ব্যাখ্যা:
                      </span>
                      <p>{q.explanationBn}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer with Action Button */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
          <div className="text-xs text-stone-500">
            {!isSubmitted
              ? `উত্তর প্রদান: ${Object.keys(selectedAnswers).length} / ${totalQuestions}`
              : `ফলাফল: ${scorePercentage}% · পাস মার্ক ৭০%`}
          </div>

          <div className="flex items-center gap-2">
            {!isSubmitted ? (
              <button
                disabled={!allAnswered}
                onClick={handleSubmit}
                className="px-5 py-2.5 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
              >
                উত্তর জমা দিন ও স্কোর দেখুন
              </button>
            ) : (
              <button
                onClick={() => setActiveQuizLessonId(null)}
                className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
              >
                বন্ধ করুন
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

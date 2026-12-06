import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { COURSES, LESSONS } from '../../data/craftData';
import { Course, Lesson } from '../../types';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Lock,
  Play,
  Award,
  Sparkles,
  Clock,
  Layers,
  MapPin,
  Hammer,
  HelpCircle,
  FileCheck,
} from 'lucide-react';

export const CourseView: React.FC = () => {
  const {
    selectedCategory,
    setSelectedCategory,
    setSelectedLesson,
    completedLessonIds,
    setActiveQuizLessonId,
    setActiveProjectLessonId,
    generateCertificate,
    setActiveCertificate,
    currentUser,
    certificates,
  } = useApp();

  const [activeLevel, setActiveLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');

  if (!selectedCategory) return null;

  // Courses for this category
  const categoryCourses = COURSES.filter((c) => c.categoryId === selectedCategory.id);
  const currentCourse = categoryCourses.find((c) => c.level === activeLevel) || categoryCourses[0];

  // Lessons for current course
  const currentLessons = LESSONS.filter(
    (l) => l.courseId === currentCourse?.id || (l.categoryId === selectedCategory.id && l.level === activeLevel)
  );

  // Check if course is eligible for certificate
  const courseLessonsCompleted = currentLessons.length > 0 && currentLessons.every((l) => completedLessonIds.includes(l.id));
  const existingCert = certificates.find((c) => c.courseId === currentCourse?.id);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Breadcrumb Navigation */}
      <button
        onClick={() => setSelectedCategory(null)}
        className="flex items-center gap-2 text-xs font-semibold text-amber-900 hover:text-amber-700 transition-colors py-1 group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        <span>সকল হস্তশিল্প তালিকায় ফিরে যান</span>
      </button>

      {/* Category Overview & Cultural Background Header */}
      <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
        <div className="relative h-48 sm:h-60 w-full overflow-hidden bg-stone-900">
          <img
            src={selectedCategory.imageUrl}
            alt={selectedCategory.nameBn}
            className="w-full h-full object-cover opacity-85"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-950/40 to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 text-white space-y-1">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <span>{selectedCategory.nameEn}</span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {selectedCategory.locationsBn.join(', ')}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {selectedCategory.nameBn}
            </h1>
            <p className="text-xs sm:text-sm text-stone-200 line-clamp-2">
              {selectedCategory.taglineBn}
            </p>
          </div>
        </div>

        {/* Cultural Heritage & Materials Grid */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 bg-stone-50/50 border-t border-stone-100 text-xs text-stone-700 leading-relaxed">
          <div className="space-y-2">
            <h2 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-800" />
              ইতিহাস ও সাংস্কৃতিক প্রেক্ষাপট
            </h2>
            <p className="text-stone-600">{selectedCategory.historyBn}</p>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="font-semibold text-stone-800 flex items-center gap-1 mb-1">
                <Layers className="w-3.5 h-3.5 text-amber-800" />
                প্রয়োজনীয় কাঁচামাল:
              </h3>
              <div className="flex flex-wrap gap-2 text-stone-600">
                {selectedCategory.materialsBn.map((mat, i) => (
                  <span key={i} className="bg-white px-2 py-1 rounded border border-stone-200">
                    {mat}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-stone-800 flex items-center gap-1 mb-1">
                <Hammer className="w-3.5 h-3.5 text-amber-800" />
                প্রয়োজনীয় যন্ত্রপাতি ও সরঞ্জাম:
              </h3>
              <div className="flex flex-wrap gap-2 text-stone-600">
                {selectedCategory.toolsBn.map((tool, i) => (
                  <span key={i} className="bg-white px-2 py-1 rounded border border-stone-200">
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Course Level Switcher (Beginner, Intermediate, Advanced) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900">প্রশিক্ষণ পাঠ্যক্রম ও কোর্স লেভেল</h2>
          <span className="text-xs text-stone-500">৩টি সমন্বিত ধাপ</span>
        </div>

        <div className="grid grid-cols-3 gap-2 p-1.5 bg-stone-100 rounded-2xl border border-stone-200">
          {(
            [
              { id: 'beginner', labelBn: 'প্রাথমিক লেভেল', subBn: 'মৌলিক বুনন' },
              { id: 'intermediate', labelBn: 'মাঝারি লেভেল', subBn: 'মোটিফ ও ডিজাইন' },
              { id: 'advanced', labelBn: 'উচ্চতর লেভেল', subBn: 'রপ্তানি মান' },
            ] as const
          ).map((lvl) => (
            <button
              key={lvl.id}
              onClick={() => setActiveLevel(lvl.id)}
              className={`py-2 px-3 rounded-xl text-center transition-all flex flex-col items-center justify-center ${
                activeLevel === lvl.id
                  ? 'bg-amber-800 text-white font-bold shadow-sm'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-white/60'
              }`}
            >
              <span className="text-xs leading-tight">{lvl.labelBn}</span>
              <span className={`text-[10px] ${activeLevel === lvl.id ? 'text-amber-200' : 'text-stone-400'}`}>
                {lvl.subBn}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Selected Course Header */}
      {currentCourse && (
        <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-amber-800 font-semibold">
              <Award className="w-4 h-4 text-amber-700" />
              <span>{currentCourse.badgeTitleBn}</span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 font-normal text-stone-600">
                <Clock className="w-3.5 h-3.5" />
                {currentCourse.durationBn}
              </span>
            </div>
            <h3 className="text-lg font-bold text-amber-950">{currentCourse.titleBn}</h3>
            <p className="text-xs text-stone-600 max-w-xl">{currentCourse.descriptionBn}</p>
          </div>

          {/* Certificate Claim Button */}
          {courseLessonsCompleted ? (
            existingCert ? (
              <button
                onClick={() => setActiveCertificate(existingCert)}
                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-md transition-colors flex items-center gap-2 shrink-0 active:scale-95"
              >
                <Award className="w-4 h-4 text-emerald-200" />
                <span>অর্জিত সনদপত্র দেখুন ({existingCert.certificateNumber})</span>
              </button>
            ) : (
              <button
                onClick={() => {
                  const cert = generateCertificate(currentUser.id, currentCourse.id);
                  setActiveCertificate(cert);
                }}
                className="px-4 py-2.5 bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 shrink-0 active:scale-95 animate-pulse"
              >
                <Award className="w-4 h-4 text-amber-200" />
                <span>ডিজিটাল সনদপত্র গ্রহণ করুন 🏆</span>
              </button>
            )
          ) : (
            <div className="text-xs text-stone-500 bg-white/80 border border-stone-200 px-3 py-2 rounded-xl shrink-0 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-stone-400" />
              <span>সব পাঠ সম্পন্ন করলে সনদপত্র উন্মুক্ত হবে</span>
            </div>
          )}
        </div>
      )}

      {/* Lessons List */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-800" />
          <span>এই লেভেলের পাঠ্যসূচি ও ব্যবহারিক কার্যক্রম ({currentLessons.length}টি পাঠ)</span>
        </h3>

        {currentLessons.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-stone-500 space-y-2">
            <BookOpen className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm font-medium">এই লেভেলের নতুন পাঠ শীঘ্রই যুক্ত করা হচ্ছে।</p>
            <p className="text-xs text-stone-400">প্রাথমিক লেভেলের পাঠগুলো চর্চা করতে পারেন।</p>
          </div>
        ) : (
          <div className="space-y-3">
            {currentLessons.map((lesson, idx) => {
              const isCompleted = completedLessonIds.includes(lesson.id);
              return (
                <div
                  key={lesson.id}
                  className={`bg-white rounded-2xl border transition-all p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isCompleted
                      ? 'border-emerald-200 bg-emerald-50/20'
                      : 'border-stone-200 hover:border-amber-700/40 shadow-sm'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-sm ${
                        isCompleted
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isCompleted ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : idx + 1}
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-[11px] text-stone-500">
                        <span>{lesson.durationMinutes} মিনিট অধ্যয়ন</span>
                        <span aria-hidden="true">·</span>
                        <span>{lesson.steps.length}টি নির্দিষ্ট ধাপ</span>
                        {isCompleted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-semibold">সম্পন্ন হয়েছে</span>
                          </>
                        )}
                      </div>

                      <h4 className="font-bold text-stone-900 text-base">{lesson.titleBn}</h4>
                      <p className="text-xs text-stone-500 font-sans">{lesson.titleEn}</p>
                      <p className="text-xs text-stone-600 line-clamp-1">{lesson.introductionBn}</p>
                    </div>
                  </div>

                  {/* Action Buttons for this Lesson */}
                  <div className="flex flex-wrap items-center gap-2 self-end sm:self-center shrink-0">
                    {/* Launch Lesson Detail */}
                    <button
                      onClick={() => setSelectedLesson(lesson)}
                      className="px-3.5 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm active:scale-95"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{isCompleted ? 'পুনরায় পাঠ দেখুন' : 'পাঠ শুরু করুন'}</span>
                    </button>

                    {/* Quick Quiz Trigger */}
                    <button
                      onClick={() => setActiveQuizLessonId(lesson.id)}
                      className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      title="কুইজে অংশগ্রহণ করুন (পাস মার্ক ৭০%)"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
                      <span>কুইজ</span>
                    </button>

                    {/* Quick Project Submission Trigger */}
                    <button
                      onClick={() => setActiveProjectLessonId(lesson.id)}
                      className="px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      title="ব্যবহারিক প্রকল্প ও এআই পর্যালোচনা"
                    >
                      <FileCheck className="w-3.5 h-3.5 text-stone-600" />
                      <span>প্রকল্প জমা</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

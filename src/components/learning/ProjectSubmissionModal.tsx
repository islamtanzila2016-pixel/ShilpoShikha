import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PRACTICAL_PROJECTS, LESSONS } from '../../data/craftData';
import { reviewProjectWithAi } from '../../services/aiService';
import {
  X,
  Upload,
  Camera,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  FileCheck,
  Award,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';

export const ProjectSubmissionModal: React.FC = () => {
  const {
    activeProjectLessonId,
    setActiveProjectLessonId,
    currentUser,
    addSubmission,
    submissions,
  } = useApp();

  const [description, setDescription] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string>('');
  const [isAiEvaluating, setIsAiEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<any | null>(null);

  if (!activeProjectLessonId) return null;

  const currentLesson = LESSONS.find((l) => l.id === activeProjectLessonId);
  const project =
    PRACTICAL_PROJECTS.find((p) => p.lessonId === activeProjectLessonId) || PRACTICAL_PROJECTS[0];

  // Past submissions for this project
  const userSubmissions = submissions.filter(
    (s) => s.projectId === project.id && s.userId === currentUser.id
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const useSamplePhoto = (sampleUrl: string) => {
    setPhotoPreview(sampleUrl);
  };

  const handleSubmit = async () => {
    if (!description.trim() || !photoPreview) return;

    setIsAiEvaluating(true);
    try {
      const aiFeedback = await reviewProjectWithAi(
        currentLesson?.titleBn || 'হস্তশিল্প',
        project.titleBn,
        description,
        photoPreview
      );

      setEvaluationResult(aiFeedback);

      // Save submission to context
      addSubmission({
        projectId: project.id,
        lessonId: activeProjectLessonId,
        userId: currentUser.id,
        userName: currentUser.banglaName || currentUser.name,
        userPhone: currentUser.phone,
        craftCategory: currentLesson?.categoryId || 'নকশি কাঁথা',
        projectTitle: project.titleBn,
        description,
        photoUrl: photoPreview,
        status: aiFeedback.isApproved ? 'approved' : 'rejected',
        score: aiFeedback.score || 85,
        aiFeedback,
        trainerFeedback: aiFeedback.isApproved
          ? 'এআই প্রিলিমিনারি মূল্যায়নে উত্তীর্ণ হয়েছে। প্রশিক্ষক দ্বারা স্বত্ব যাচাইকৃত।'
          : 'কিছু ত্রুটি পাওয়া গেছে। পরামর্শ অনুযায়ী সংশোধন করে পুনরায় জমা দিন।',
        reviewedAt: new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }),
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiEvaluating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-2xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-amber-900 text-white p-5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
              <FileCheck className="w-3.5 h-3.5" />
              <span>ব্যবহারিক প্রকল্প ও এআই পর্যালোচনা</span>
            </div>
            <h2 className="text-lg font-bold text-amber-50">{project.titleBn}</h2>
          </div>
          <button
            onClick={() => setActiveProjectLessonId(null)}
            className="p-1.5 rounded-full hover:bg-amber-800 text-amber-200 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Instructions & Requirements */}
          <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3">
            <h3 className="font-bold text-sm text-stone-900">কাজের নির্দেশনা ও মানদণ্ড:</h3>
            <p className="text-xs text-stone-700 leading-relaxed">{project.instructionsBn}</p>

            <div className="space-y-1.5 pt-1">
              <h4 className="text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                মূল্যায়নের মূল শর্তসমূহ:
              </h4>
              <ul className="space-y-1 text-xs text-stone-600">
                {project.requirementsBn.map((req, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* AI Result Banner after evaluation */}
          {evaluationResult && (
            <div
              className={`p-5 rounded-2xl border space-y-3 animate-in fade-in ${
                evaluationResult.isApproved
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white ${
                      evaluationResult.isApproved ? 'bg-emerald-600' : 'bg-amber-600'
                    }`}
                  >
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm">
                      {evaluationResult.isApproved
                        ? 'অভিনন্দন! প্রকল্প সফলভাবে উত্তীর্ণ 🎉'
                        : 'সংশোধনের সুপারিশসহ পর্যালোচনা সম্পন্ন'}
                    </h4>
                    <p className="text-xs text-stone-600">
                      স্কোর: <span className="font-bold text-stone-900">{evaluationResult.score}%</span> · ব্যাজ: {evaluationResult.badgeEarned}
                    </p>
                  </div>
                </div>
              </div>

              {/* Strengths */}
              {evaluationResult.strengths?.length > 0 && (
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-emerald-800">দক্ষতার শক্তিশালী দিক:</span>
                  <ul className="space-y-0.5 text-stone-700 list-disc list-inside">
                    {evaluationResult.strengths.map((str: string, i: number) => (
                      <li key={i}>{str}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Areas for Improvement */}
              {evaluationResult.areasForImprovement?.length > 0 && (
                <div className="space-y-1 text-xs">
                  <span className="font-bold text-amber-900">উন্নতির সুযোগ:</span>
                  <ul className="space-y-0.5 text-stone-700 list-disc list-inside">
                    {evaluationResult.areasForImprovement.map((area: string, i: number) => (
                      <li key={i}>{area}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-stone-700 italic border-t border-stone-200/60 pt-2">
                "{evaluationResult.overallFeedback}"
              </p>
            </div>
          )}

          {/* Form: Photo Upload + Description */}
          <div className="space-y-4">
            {/* Photo Upload Slot */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-stone-800">
                কাজের স্পষ্ট ছবি আপলোড করুন:
              </label>

              {photoPreview ? (
                <div className="relative rounded-2xl overflow-hidden border border-stone-300 bg-stone-100 h-56 w-full">
                  <img
                    src={photoPreview}
                    alt="Project preview"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    onClick={() => setPhotoPreview('')}
                    className="absolute top-3 right-3 p-1.5 bg-black/60 hover:bg-black/80 text-white rounded-full transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="border-2 border-dashed border-stone-300 rounded-2xl p-6 text-center hover:border-amber-700/60 transition-colors bg-stone-50/50">
                    <input
                      type="file"
                      accept="image/*"
                      id="project-photo"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="project-photo"
                      className="cursor-pointer flex flex-col items-center gap-2 text-stone-600"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 flex items-center justify-center">
                        <Camera className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-semibold text-amber-900">
                        মোবাইল ক্যামেরা বা গ্যালারি থেকে ছবি তুলুন
                      </span>
                      <span className="text-[11px] text-stone-400">
                        PNG, JPG সর্বোচ্চ ৫MB
                      </span>
                    </label>
                  </div>

                  {/* Sample Demo Photo Preset Option */}
                  {project.sampleImageUrl && (
                    <button
                      type="button"
                      onClick={() => useSamplePhoto(project.sampleImageUrl!)}
                      className="w-full py-2 px-3 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold rounded-xl border border-amber-200 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>ডেমো প্রদর্শনী ছবি ব্যবহার করে পরীক্ষা করুন</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Written Project Description */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-stone-800">
                প্রকল্পের বিস্তারিত বিবরণ (ব্যবহৃত সুতা, কাপড় ও কৌশল):
              </label>
              <textarea
                rows={3}
                placeholder="যেমন: আমি মার্কিন কাপড়ে ৮ নম্বর সুঁই দিয়ে লাল ও সবুজ লাছি সুতায় ৫টি সমান্তরাল লাইনে রান ফোঁড় দিয়েছি..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 bg-white border border-stone-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-transparent leading-relaxed"
              />
            </div>
          </div>

          {/* Submission History */}
          {userSubmissions.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-stone-200">
              <h4 className="text-xs font-bold text-stone-700">পূর্ববর্তী জমার ইতিহাস ({userSubmissions.length}টি):</h4>
              <div className="space-y-2">
                {userSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-stone-900 truncate max-w-xs">{sub.projectTitle}</p>
                      <p className="text-[11px] text-stone-500">{sub.submittedAt}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                        sub.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {sub.status === 'approved' ? 'অনুমোদিত' : 'পর্যালোচনাধীন'} ({sub.score}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
          <button
            onClick={() => setActiveProjectLessonId(null)}
            className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
          >
            বন্ধ করুন
          </button>

          <button
            disabled={!photoPreview || !description.trim() || isAiEvaluating}
            onClick={handleSubmit}
            className="px-5 py-2.5 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2 active:scale-95"
          >
            {isAiEvaluating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-200" />
                <span>এআই কারুশিল্প মূল্যায়ন চলছে...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>এআই পর্যালোচনা ও জমা দিন</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

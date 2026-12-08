import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PRACTICAL_PROJECTS, LESSONS } from '../../data/craftData';
import { AiProjectReview, reviewProjectWithAi } from '../../services/aiService';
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
  const [evaluationResult, setEvaluationResult] = useState<AiProjectReview | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isManualSubmissionQueued, setIsManualSubmissionQueued] = useState(false);

  useEffect(() => {
    if (activeProjectLessonId) {
      setDescription('');
      setPhotoPreview('');
      setEvaluationResult(null);
      setEvaluationError(null);
      setPhotoError(null);
      setIsManualSubmissionQueued(false);
    }
  }, [activeProjectLessonId]);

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
    if (!file) return;
    setPhotoError(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoPreview('');
      setPhotoError('শুধু JPG, PNG বা WebP ছবি জমা দিন।');
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoPreview('');
      setPhotoError('ছবির আকার ৫MB-এর কম হতে হবে।');
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoPreview(reader.result);
      else setPhotoError('ছবিটি পড়া যায়নি। অন্য ছবি বেছে নিন।');
    };
    reader.onerror = () => setPhotoError('ছবিটি পড়া যায়নি। অন্য ছবি বেছে নিন।');
    reader.readAsDataURL(file);
  };

  const useSamplePhoto = async (sampleUrl: string) => {
    setPhotoError(null);
    try {
      const response = await fetch(sampleUrl);
      if (!response.ok) throw new Error('Sample image could not be loaded.');
      const blob = await response.blob();
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type) || blob.size > 5 * 1024 * 1024) {
        throw new Error('Sample image is not a supported image under 5MB.');
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Sample image could not be read.'));
        reader.onerror = () => reject(new Error('Sample image could not be read.'));
        reader.readAsDataURL(blob);
      });
      setPhotoPreview(dataUrl);
    } catch {
      setPhotoError('নমুনা ছবিটি লোড করা যায়নি। নিজের ছবি আপলোড করুন।');
    }
  };

  const handleSubmit = async () => {
    if (!description.trim() || !photoPreview || isManualSubmissionQueued || evaluationResult) return;

    setEvaluationError(null);
    setIsAiEvaluating(true);
    try {
      const aiFeedback = await reviewProjectWithAi(
        currentLesson?.categoryId || 'হস্তশিল্প',
        currentLesson?.titleBn || project.titleBn,
        description,
        photoPreview,
        [project.instructionsBn, ...project.requirementsBn]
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
        status: 'pending',
        assessmentSource: 'gemini',
        score: aiFeedback.score,
        aiFeedback,
      });
    } catch (err) {
      setEvaluationError(
        err instanceof Error
          ? err.message
          : 'Gemini প্রকল্পটি পর্যালোচনা করতে পারেনি। আবার চেষ্টা করুন।'
      );
    } finally {
      setIsAiEvaluating(false);
    }
  };

  const handleSubmitForTrainerWithoutAi = () => {
    if (!description.trim() || !photoPreview || isAiEvaluating || isManualSubmissionQueued || evaluationResult) return;

    addSubmission({
      projectId: project.id,
      lessonId: activeProjectLessonId,
      userId: currentUser.id,
      userName: currentUser.banglaName || currentUser.name,
      userPhone: currentUser.phone,
      craftCategory: currentLesson?.categoryId || 'হস্তশিল্প',
      projectTitle: project.titleBn,
      description,
      photoUrl: photoPreview,
      status: 'pending',
      assessmentSource: 'not_run',
    });
    setIsManualSubmissionQueued(true);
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
                        ? 'প্রাথমিক এআই পর্যালোচনায় ভালো অগ্রগতি'
                        : 'প্রাথমিক এআই পর্যালোচনায় সংশোধনের পরামর্শ'}
                    </h4>
                    <p className="text-xs text-stone-600">
                      প্রাথমিক স্কোর: <span className="font-bold text-stone-900">{evaluationResult.score}%</span> · প্রস্তাবিত ব্যাজ: {evaluationResult.badgeEarned}
                    </p>
                    <p className="text-[10px] font-semibold text-stone-500">
                      {evaluationResult.source === 'gemini'
                        ? `Gemini${evaluationResult.model ? ` · ${evaluationResult.model}` : ''}`
                        : 'উৎস যাচাই করা যায়নি'}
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

          {photoError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-900">
              {photoError}
            </div>
          )}

          {evaluationError && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-relaxed text-red-900">
              {evaluationError}
            </div>
          )}

          {isManualSubmissionQueued && (
            <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-950">
              Gemini মূল্যায়ন চালানো হয়নি। ছবি ও বিবরণ প্রশিক্ষকের হাতে পর্যালোচনার জন্য জমা হয়েছে; কোনো AI স্কোর তৈরি করা হয়নি।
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
                      accept="image/jpeg,image/png,image/webp"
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
                      onClick={() => void useSamplePhoto(project.sampleImageUrl!)}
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
                          : sub.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {sub.status === 'approved'
                        ? 'প্রশিক্ষক অনুমোদিত'
                        : sub.status === 'rejected'
                          ? 'সংশোধন প্রয়োজন'
                          : 'প্রশিক্ষক পর্যালোচনা অপেক্ষমাণ'}
                      {sub.score !== undefined
                        ? sub.assessmentSource === 'gemini'
                          ? ` · Gemini ${sub.score}%`
                          : sub.assessmentSource === 'demo-seed'
                            ? ` · ডেমো নমুনা ${sub.score}%`
                            : ' · স্কোরের উৎস যাচাই হয়নি'
                        : sub.assessmentSource === 'not_run'
                          ? ' · AI মূল্যায়ন চালানো হয়নি'
                          : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2">
          <button
            onClick={() => setActiveProjectLessonId(null)}
            className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
          >
            বন্ধ করুন
          </button>

          <div className="flex flex-col sm:flex-row gap-2">
            <button
              disabled={!photoPreview || !description.trim() || isAiEvaluating || isManualSubmissionQueued || Boolean(evaluationResult)}
              onClick={handleSubmitForTrainerWithoutAi}
              className="px-4 py-2.5 bg-white hover:bg-amber-50 text-amber-900 border border-amber-300 font-semibold text-xs rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isManualSubmissionQueued ? 'প্রশিক্ষকের পর্যালোচনার জন্য জমা হয়েছে' : 'Gemini ছাড়া প্রশিক্ষকের কাছে জমা দিন'}
            </button>

            <button
              disabled={!photoPreview || !description.trim() || isAiEvaluating || isManualSubmissionQueued || Boolean(evaluationResult)}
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
    </div>
  );
};

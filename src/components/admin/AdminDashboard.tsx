import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CRAFT_CATEGORIES, BANGLADESH_DISTRICTS } from '../../data/craftData';
import { ApprovalStatus, Product } from '../../types';
import { ApiActivation, ApiProduct, ApiUser, api, bn, errorText, taka, toProduct } from '../../services/api';
import {
  ShieldAlert,
  Users,
  Award,
  Package,
  CheckCircle2,
  XCircle,
  FileCheck,
  TrendingUp,
  MapPin,
  Clock,
  ExternalLink,
  ChevronRight,
  Eye,
  UserCheck,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react';

type AdminTab = 'analytics' | 'submissions' | 'sellers' | 'products' | 'districts';

const LEVEL_BN: Record<string, string> = { Beginner: 'প্রাথমিক', Intermediate: 'মধ্যম', Expert: 'দক্ষ' };
const STATUS_BN: Record<ApprovalStatus, { bn: string; className: string }> = {
  Draft: { bn: 'খসড়া', className: 'bg-stone-100 text-stone-700' },
  Pending: { bn: 'অপেক্ষমাণ', className: 'bg-amber-100 text-amber-900' },
  Approved: { bn: 'অনুমোদিত', className: 'bg-emerald-50 text-emerald-700' },
  Rejected: { bn: 'ফেরত', className: 'bg-red-50 text-red-700' },
};

/** Approve, or reject with a note (the API requires a note for rejections). */
const DecisionForm: React.FC<{ busy: boolean; onDecide: (status: 'Approved' | 'Rejected', note: string) => void }> = ({ busy, onDecide }) => {
  const [note, setNote] = useState('');
  const [missingNote, setMissingNote] = useState(false);
  return (
    <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3">
      <label className="space-y-1 block text-xs">
        <span className="font-bold text-stone-700">অ্যাডমিনের মন্তব্য (ফেরত দিলে বাধ্যতামূলক; আবেদনকারী দেখতে পাবেন):</span>
        <input
          type="text"
          maxLength={500}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setMissingNote(false);
          }}
          placeholder="যেমন: ছবি অস্পষ্ট, দিনের আলোয় পরিষ্কার ছবি দিন"
          className="w-full p-2 bg-white border border-stone-300 rounded-xl"
        />
      </label>
      {missingNote && <p className="text-[11px] text-red-700">ফেরত দেওয়ার কারণ লিখুন।</p>}
      <div className="flex justify-end gap-2">
        <button
          disabled={busy}
          onClick={() => (note.trim() ? onDecide('Rejected', note.trim()) : setMissingNote(true))}
          className="px-4 py-2 bg-red-100 hover:bg-red-200 disabled:opacity-60 text-red-800 text-xs font-bold rounded-xl"
        >
          সংশোধনের জন্য ফেরত দিন (Reject)
        </button>
        <button
          disabled={busy}
          onClick={() => onDecide('Approved', note.trim())}
          className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-xs"
        >
          অনুমোদন করুন (Approve)
        </button>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const {
    submissions,
    reviewSubmission,
    products,
    certificates,
    currentUser,
    dashboard,
    refreshDashboard,
    refreshCatalogue,
  } = useApp();

  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('analytics');
  const [selectedSubForReview, setSelectedSubForReview] = useState<string | null>(null);
  const [reviewScore, setReviewScore] = useState<number>(90);
  const [reviewFeedback, setReviewFeedback] = useState<string>('চমৎকার হাতের কাজ ও সমান্তরাল ফিনিশিং। অভিনন্দন!');

  // API-backed admin data
  const [activations, setActivations] = useState<ApiActivation[]>([]);
  const [reviewProducts, setReviewProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const pendingSubmissions = submissions.filter((s) => s.status === 'pending');

  const loadAdminData = useCallback(async () => {
    const [pendingActivations, pending, all, accounts] = await Promise.all([
      api<ApiActivation[]>('/api/admin/activations?status=Pending'),
      api<ApiProduct[]>('/api/admin/products?status=Pending'),
      api<ApiProduct[]>('/api/admin/products?status=All'),
      api<ApiUser[]>('/api/users'),
    ]);
    setActivations(pendingActivations);
    setReviewProducts(pending.map(toProduct));
    setAllProducts(all.map(toProduct));
    setUsers(accounts);
  }, []);

  useEffect(() => {
    if (currentUser.role !== 'admin') return;
    loadAdminData()
      .catch((err) => setError(errorText(err)))
      .finally(() => setLoading(false));
  }, [currentUser.role, loadAdminData]);

  const handleReview = (id: string, isApproved: boolean) => {
    reviewSubmission(id, isApproved ? 'approved' : 'rejected', reviewScore, reviewFeedback);
    setSelectedSubForReview(null);
  };

  const decide = async (key: string, path: string, status: 'Approved' | 'Rejected', note: string, success: string) => {
    setBusyId(key);
    setError(null);
    setNotice(null);
    try {
      await api(path, { method: 'PATCH', body: { status, note } });
      setNotice(success);
      await Promise.all([loadAdminData(), refreshDashboard(), refreshCatalogue()]);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  if (currentUser.role !== 'admin') {
    return (
      <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-sm text-stone-600">
        এই পাতাটি শুধু অ্যাডমিন অ্যাকাউন্টের জন্য।
      </div>
    );
  }

  const roleCount = (role: ApiUser['role']) => users.filter((user) => user.role === role).length;
  const categoryCounts = CRAFT_CATEGORIES.map((cat) => ({ cat, count: products.filter((p) => p.categoryId === cat.id).length }));
  const maxCategory = Math.max(1, ...categoryCounts.map((item) => item.count));
  const districtUsers = (districtBn: string, role: ApiUser['role']) =>
    users.filter((user) => user.role === role && user.location.includes(districtBn)).length;

  return (
    <div className="space-y-6 pb-16 max-w-6xl mx-auto">
      {/* Admin Top Header */}
      <div className="bg-stone-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-stone-800 space-y-3">
        <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
          <ShieldAlert className="w-4 h-4" />
          <span>শিল্পশিখা কেন্দ্রীয় অ্যাডমিন ও ট্রেইনার পোর্টাল</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-50">প্ল্যাটফর্ম নিরীক্ষণ, মূল্যায়ন ও পরিসংখ্যান</h1>
            <p className="text-xs sm:text-sm text-stone-400 mt-1 max-w-xl">
              গ্রামীণ নারী কারুশিল্পীদের প্রশিক্ষণ মূল্যায়ন, বিক্রেতা অনুমোদন, পাইকারি পণ্যের মান নিয়ন্ত্রণ ও জাতীয় কারুশিল্প পর্যবেক্ষণ।
            </p>
          </div>
          <div className="flex items-center gap-2 bg-stone-800 p-2 rounded-2xl border border-stone-700 text-xs text-amber-300 font-medium">
            <span>ট্রেইনার: {currentUser.banglaName || currentUser.name}</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-3 border-t border-stone-800">
          {[
            { id: 'analytics', label: 'সার্বিক রিপোর্ট ও এনালিটিক্স', icon: TrendingUp },
            { id: 'sellers', label: `বিক্রেতা আবেদন (${bn(activations.length)})`, icon: UserCheck },
            { id: 'products', label: `পণ্য অনুমোদন (${bn(reviewProducts.length)})`, icon: Package },
            { id: 'submissions', label: `ব্যবহারিক প্রকল্প নিরীক্ষা (${submissions.length})`, icon: FileCheck },
            { id: 'districts', label: 'জেলাভিত্তিক কারুশিল্পী বিস্তার', icon: MapPin },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeAdminTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveAdminTab(tab.id as AdminTab)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-2 ${
                  isActive ? 'bg-amber-800 text-white shadow-xs' : 'bg-stone-800/80 text-stone-300 hover:bg-stone-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {(error || notice) && (
        <div role={error ? 'alert' : 'status'} className={`flex items-center gap-2 text-xs p-3 rounded-2xl border ${error ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          {error ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{error || notice}</span>
        </div>
      )}
      {loading && (
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <LoaderCircle className="w-4 h-4 animate-spin" />
          অ্যাডমিন তথ্য লোড হচ্ছে…
        </div>
      )}

      {/* Tab 1: Analytics (live numbers from the API; certificates and submissions from the learning module) */}
      {activeAdminTab === 'analytics' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-1">
              <span className="text-[11px] text-stone-500 font-medium block">নিবন্ধিত ব্যবহারকারী</span>
              <div className="text-2xl font-bold text-stone-900 font-serif">{bn(dashboard?.users ?? users.length)}</div>
              <span className="text-[10px] text-emerald-700 font-semibold">
                কারুশিল্পী {bn(dashboard?.artisans ?? roleCount('artisan'))} · শিক্ষানবিশ {bn(roleCount('learner'))} · ক্রেতা {bn(roleCount('buyer'))}
              </span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-1">
              <span className="text-[11px] text-stone-500 font-medium block">বাজারে অনুমোদিত পণ্য</span>
              <div className="text-2xl font-bold text-amber-800 font-serif">{bn(dashboard?.catalogue_products ?? products.length)}টি</div>
              <span className="text-[10px] text-stone-500">পর্যালোচনার অপেক্ষায়: {bn(dashboard?.pending_products ?? 0)}টি পণ্য, {bn(dashboard?.pending_activations ?? 0)}টি বিক্রেতা আবেদন</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-1">
              <span className="text-[11px] text-stone-500 font-medium block">ইস্যুকৃত কোর্স সনদপত্র</span>
              <div className="text-2xl font-bold text-emerald-800 font-serif">{bn(certificates.length)}টি</div>
              <span className="text-[10px] text-stone-500">পেন্ডিং প্রকল্প নিরীক্ষা: {bn(pendingSubmissions.length)}টি</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-1">
              <span className="text-[11px] text-stone-500 font-medium block">সংগৃহীত অগ্রিম (ডেমো পেমেন্ট)</span>
              <div className="text-2xl font-bold text-amber-950 font-serif">{taka(dashboard?.advance_collected ?? 0)}</div>
              <span className="text-[10px] text-stone-500">চলমান অর্ডার: {bn(dashboard?.active_orders ?? 0)}টি</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-base font-bold text-stone-900">৭টি হস্তশিল্প বিভাগে বাজারে অনুমোদিত পণ্য</h2>
              <span className="text-xs text-stone-500">লাইভ ক্যাটালগ</span>
            </div>
            <div className="space-y-3">
              {categoryCounts.map(({ cat, count }) => (
                <div key={cat.id} className="space-y-1 text-xs">
                  <div className="flex justify-between items-center text-stone-700 font-medium">
                    <span className="font-bold text-stone-900">{cat.nameBn}</span>
                    <span>{bn(count)}টি পাইকারি পণ্য</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                    <div style={{ width: `${(count / maxCategory) * 100}%` }} className="bg-amber-800 h-full rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Practical Submissions Review Queue */}
      {activeAdminTab === 'submissions' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="text-base font-bold text-stone-900">
              শিক্ষার্থীদের জমা দেওয়া ব্যবহারিক হস্তশিল্প প্রকল্প ({submissions.length}টি)
            </h2>
            <span className="text-xs text-amber-900 font-semibold">
              পেন্ডিং পর্যালোচনা: {pendingSubmissions.length}টি
            </span>
          </div>

          <div className="space-y-3">
            {submissions.map((sub) => {
              const isSelected = selectedSubForReview === sub.id;
              const assessmentLabel =
                sub.assessmentSource === 'gemini'
                  ? 'Gemini প্রাথমিক পর্যালোচনা:'
                  : sub.assessmentSource === 'demo-seed'
                    ? 'ডেমো নমুনা মূল্যায়ন (বাস্তব Gemini নয়):'
                    : sub.assessmentSource === 'not_run'
                      ? 'AI মূল্যায়ন চালানো হয়নি:'
                      : 'মূল্যায়নের উৎস যাচাই করা যায়নি:';
              return (
                <div
                  key={sub.id}
                  className="bg-white rounded-3xl border border-stone-200 p-5 shadow-sm space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-stone-900">{sub.projectTitle}</span>
                      <div className="text-[11px] text-stone-500">
                        শিক্ষার্থী: <strong className="text-stone-800">{sub.userName}</strong> ({sub.userPhone}) · {sub.submittedAt}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-0.5 rounded-lg text-xs font-bold ${
                          sub.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sub.status === 'rejected'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {sub.status === 'approved'
                          ? `অনুমোদিত (${sub.score}%)`
                          : sub.status === 'rejected'
                          ? 'প্রত্যাখ্যাত'
                          : 'অপেক্ষমাণ'}
                      </span>
                    </div>
                  </div>

                  {/* Submission Content & Image */}
                  <div className="flex flex-col sm:flex-row items-start gap-4">
                    <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                      <img
                        src={sub.photoUrl}
                        alt="Submission Photo"
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="space-y-2 text-xs text-stone-700 flex-1">
                      <p className="bg-stone-50 p-3 rounded-xl border border-stone-100 italic">
                        "{sub.description}"
                      </p>

                      {(sub.aiFeedback || sub.assessmentSource === 'not_run') && (
                        <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200/80 space-y-1">
                          <span className="font-bold text-amber-900">{assessmentLabel}</span>
                          {sub.aiFeedback ? (
                            <p>{sub.aiFeedback.overallFeedback}</p>
                          ) : (
                            <p>ছবি ও বিবরণ প্রশিক্ষকের হাতে পর্যালোচনার জন্য অপেক্ষমাণ; কোনো AI স্কোর নেই।</p>
                          )}
                        </div>
                      )}

                      {sub.trainerFeedback && (
                        <div className="text-emerald-800 font-medium">
                          ট্রেইনার মন্তব্য: {sub.trainerFeedback}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Review Form for Pending Submissions */}
                  {sub.status === 'pending' || isSelected ? (
                    <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3 pt-3">
                      <h4 className="text-xs font-bold text-stone-900">ট্রেইনার মূল্যায়ন ও অনুমোদন ফরম:</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                        <div className="space-y-1">
                          <label className="font-bold text-stone-700">নম্বর (০-১০০):</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={reviewScore}
                            onChange={(e) => setReviewScore(Number(e.target.value))}
                            className="w-full p-2 bg-white border border-stone-300 rounded-xl font-bold"
                          />
                        </div>
                        <div className="sm:col-span-3 space-y-1">
                          <label className="font-bold text-stone-700">প্রশিক্ষকের দিকনির্দেশনা ও মন্তব্য:</label>
                          <input
                            type="text"
                            value={reviewFeedback}
                            onChange={(e) => setReviewFeedback(e.target.value)}
                            className="w-full p-2 bg-white border border-stone-300 rounded-xl"
                          />
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          onClick={() => handleReview(sub.id, false)}
                          className="px-4 py-2 bg-red-100 hover:bg-red-200 text-red-800 text-xs font-bold rounded-xl"
                        >
                          সংশোধনের নির্দেশ দিন (Reject)
                        </button>
                        <button
                          onClick={() => handleReview(sub.id, true)}
                          className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs"
                        >
                          প্রকল্প অনুমোদন করুন (Approve)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end">
                      <button
                        onClick={() => setSelectedSubForReview(sub.id)}
                        className="text-xs text-amber-800 font-semibold hover:underline"
                      >
                        মূল্যায়ন পুনর্নিরীক্ষা করুন
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}


      {/* Tab: Seller activation requests (learner → artisan) */}
      {activeAdminTab === 'sellers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="text-base font-bold text-stone-900">বিক্রেতা সক্রিয়করণের আবেদন ({bn(activations.length)}টি)</h2>
            <span className="text-xs text-stone-500">অনুমোদন দিলে অ্যাকাউন্টটি কারুশিল্পী (বিক্রেতা) হয়ে যায়</span>
          </div>
          {!loading && activations.length === 0 && (
            <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center text-xs text-stone-500">কোনো বিক্রেতা আবেদন অপেক্ষমাণ নেই।</div>
          )}
          {activations.map((row) => (
            <div key={row.id} className="bg-white rounded-3xl border border-stone-200 p-5 shadow-sm space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <div>
                  <span className="text-sm font-bold text-stone-900">{row.profile?.display_name || row.name}</span>
                  <div className="text-[11px] text-stone-500">
                    অ্যাকাউন্ট: {row.name} · {row.role === 'artisan' ? 'কারুশিল্পী' : 'শিক্ষানবিশ'} · আবেদন: {row.submitted_at ? new Date(row.submitted_at).toLocaleDateString('bn-BD') : ''}
                  </div>
                </div>
                <span className="px-3 py-0.5 rounded-lg text-xs font-bold bg-amber-100 text-amber-900">অপেক্ষমাণ</span>
              </div>
              {row.profile && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <p><span className="text-stone-500">হস্তশিল্প:</span> <strong>{row.profile.craft_specialty}</strong> · {bn(row.profile.years_experience)} বছর</p>
                    <p className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-stone-400" />{row.profile.district}</p>
                    {row.profile.capacity_note && <p><span className="text-stone-500">উৎপাদন ক্ষমতা:</span> {row.profile.capacity_note}</p>}
                    {(row.profile.phone || row.profile.email) && <p className="text-stone-500">যোগাযোগ: {[row.profile.phone, row.profile.email].filter(Boolean).join(' · ')}</p>}
                    {row.profile.bio && <p className="bg-stone-50 p-3 rounded-xl border border-stone-100 italic">"{row.profile.bio}"</p>}
                    {row.message && <p className="bg-amber-50/70 p-3 rounded-xl border border-amber-200"><strong>আবেদনকারীর বার্তা:</strong> {row.message}</p>}
                  </div>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] text-stone-400 uppercase font-bold block">দক্ষতা</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {row.profile.skills.map((skill) => (
                          <span key={skill.id} className="bg-amber-50 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-semibold">{skill.name} · {LEVEL_BN[skill.level] || skill.level}</span>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] text-stone-400 uppercase font-bold block">সনদ</span>
                      {row.profile.certificates.length === 0 ? (
                        <p className="text-stone-500">কোনো সনদ যোগ করা হয়নি।</p>
                      ) : (
                        <ul className="space-y-1 mt-1">
                          {row.profile.certificates.map((cert) => (
                            <li key={cert.id} className="flex items-start gap-1.5">
                              <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                              <span>
                                {cert.title} — {cert.issuer}
                                {cert.file_url && (
                                  <a href={cert.file_url} target="_blank" rel="noreferrer" className="ml-1 text-amber-800 font-semibold inline-flex items-center gap-0.5 hover:underline">
                                    ফাইল <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <DecisionForm
                busy={busyId === `activation-${row.id}`}
                onDecide={(status, note) =>
                  decide(`activation-${row.id}`, `/api/admin/activations/${row.id}`, status, note, status === 'Approved' ? `${row.name} এখন সক্রিয় বিক্রেতা।` : 'আবেদনটি মন্তব্যসহ ফেরত দেওয়া হয়েছে।')
                }
              />
            </div>
          ))}
        </div>
      )}

      {/* Tab: Product approval queue and full product list */}
      {activeAdminTab === 'products' && (
        <div className="space-y-4">
          <h2 className="text-base font-bold text-stone-900">অনুমোদনের অপেক্ষায় পাইকারি পণ্য ({bn(reviewProducts.length)}টি)</h2>
          {!loading && reviewProducts.length === 0 && (
            <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center text-xs text-stone-500">অনুমোদনের অপেক্ষায় কোনো পণ্য নেই।</div>
          )}
          {reviewProducts.map((p) => (
            <div key={p.id} className="bg-white rounded-3xl border border-stone-200 p-5 shadow-sm space-y-4 text-xs">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex gap-2 overflow-x-auto sm:w-64 shrink-0">
                  {(p.images || []).map((image) => (
                    <a key={image.id} href={image.url} target="_blank" rel="noreferrer" className="w-20 h-20 rounded-xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                      <img src={image.url} alt={p.titleBn} className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
                <div className="space-y-1.5 flex-1">
                  <h3 className="text-sm font-bold text-stone-900">{p.titleBn}</h3>
                  {p.titleEn && <p className="text-stone-500">{p.titleEn}</p>}
                  <p className="text-stone-600">
                    কারুশিল্পী: {p.artisanNameBn} ({p.artisanDistrictBn}) · {p.categoryNameBn} · MOQ {bn(p.moq)} · মজুদ {bn(p.stockAvailable)} · মাসে {bn(p.productionCapacity ?? 0)} পিস · {bn(p.productionDays)} দিন
                  </p>
                  <p className="text-stone-600 leading-relaxed">{p.descriptionBn}</p>
                  <p className="text-stone-500">উপাদান: {p.materialText} {p.dimensions ? `· সাইজ: ${p.dimensions}` : ''}</p>
                </div>
              </div>
              {p.pricing && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-stone-50 p-3 rounded-2xl border border-stone-200">
                  <span>কাঁচামাল: {taka(p.pricing.materialCost)}</span>
                  <span>
                    শ্রম: {taka(p.pricing.labourCost)}
                    {p.pricing.labourHours !== null && ` (${bn(p.pricing.labourHours)} ঘণ্টা × ${taka(p.pricing.hourlyWage ?? 0)})`}
                  </span>
                  <span>ওভারহেড: {taka(p.pricing.overheadCost)}</span>
                  <span>প্যাকেজিং: {taka(p.pricing.packagingCost)}</span>
                  <span>উৎপাদন খরচ: <strong>{taka(p.pricing.unitCost)}</strong></span>
                  <span>মুনাফা {bn(p.pricing.profitPercent)}%: {taka(p.pricing.profitAmount)}</span>
                  <span>প্রস্তাবিত দাম: {taka(p.pricing.suggestedPrice)}</span>
                  <span className="font-bold text-amber-950">নির্ধারিত দাম: {taka(p.pricePerUnit)}</span>
                </div>
              )}
              <DecisionForm
                busy={busyId === `product-${p.id}`}
                onDecide={(status, note) =>
                  decide(`product-${p.id}`, `/api/admin/products/${p.backendId}/review`, status, note, status === 'Approved' ? 'পণ্যটি অনুমোদিত হয়ে পাইকারি বাজারে দেখাচ্ছে।' : 'পণ্যটি মন্তব্যসহ কারুশিল্পীর কাছে ফেরত গেছে।')
                }
              />
            </div>
          ))}

          <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <h2 className="text-base font-bold text-stone-900">প্ল্যাটফর্মের সব পাইকারি পণ্য ({bn(allProducts.length)}টি)</h2>
              <span className="text-xs text-stone-500">খসড়া, অপেক্ষমাণ, অনুমোদিত ও ফেরত</span>
            </div>
            <div className="divide-y divide-stone-100 text-xs">
              {allProducts.map((p) => {
                const status = STATUS_BN[p.approvalStatus || 'Draft'];
                return (
                  <div key={p.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-stone-100 overflow-hidden shrink-0">
                        <img src={p.imageUrl} alt={p.titleBn} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </div>
                      <div>
                        <h4 className="font-bold text-stone-900">{p.titleBn}</h4>
                        <p className="text-stone-500">কারুশিল্পী: {p.artisanNameBn} ({p.artisanDistrictBn}) · MOQ: {bn(p.moq)} পিস</p>
                        {p.approvalStatus === 'Rejected' && p.reviewNote && <p className="text-red-700">মন্তব্য: {p.reviewNote}</p>}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-amber-950 font-serif block text-sm">{taka(p.pricePerUnit)}</span>
                      <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${status.className}`}>{status.bn}</span>
                    </div>
                  </div>
                );
              })}
              {!loading && allProducts.length === 0 && <p className="py-6 text-center text-stone-500">এখনো কোনো পণ্য তৈরি হয়নি।</p>}
            </div>
          </div>
        </div>
      )}

      {/* Tab: District-wise users (from registered account locations) */}
      {activeAdminTab === 'districts' && (
        <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-stone-900">জেলাভিত্তিক কারুশিল্পী ও শিক্ষানবিশ</h2>
            <p className="text-xs text-stone-500">ঐতিহ্যবাহী ভৌগোলিক অঞ্চলসমূহ; সংখ্যা নিবন্ধিত অ্যাকাউন্টের ঠিকানা থেকে হিসাব করা</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            {BANGLADESH_DISTRICTS.map((dist) => {
              const artisans = districtUsers(dist.districtBn, 'artisan');
              const learners = districtUsers(dist.districtBn, 'learner');
              return (
                <div key={dist.districtBn} className="p-4 rounded-2xl border border-stone-200 bg-stone-50/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                    <span className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-amber-800" />
                      {dist.districtBn} ({dist.districtEn})
                    </span>
                    <span className="text-[10px] text-stone-500 font-medium">{dist.divisionBn} বিভাগ</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-stone-500 text-[10px] uppercase font-bold block">উপজেলা ক্লাস্টার:</span>
                    <p className="text-stone-700 line-clamp-2">{dist.upazilasBn.join(', ')}</p>
                  </div>
                  <div className="pt-1 flex items-center justify-between text-[11px] text-amber-900 font-semibold">
                    <span>কারুশিল্পী: {bn(artisans)} জন</span>
                    <span className="text-stone-600">শিক্ষানবিশ: {bn(learners)} জন</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

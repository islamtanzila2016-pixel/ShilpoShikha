import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Certificate } from '../../types';
import {
  X,
  Award,
  CheckCircle2,
  Printer,
  ShieldCheck,
  Search,
  ExternalLink,
} from 'lucide-react';

export const CertificateModal: React.FC = () => {
  const {
    activeCertificate,
    setActiveCertificate,
    verifyCertificateNumber,
    certificates,
  } = useApp();

  const [verifyInput, setVerifyInput] = useState('');
  const [verifiedResult, setVerifiedResult] = useState<Certificate | null | undefined>(undefined);

  if (!activeCertificate) return null;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyInput.trim()) return;
    const result = verifyCertificateNumber(verifyInput);
    setVerifiedResult(result);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-3xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Modal Top Bar */}
        <div className="bg-stone-900 text-stone-200 px-5 py-3.5 flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Award className="w-4 h-4" />
            <span>শিল্পশিখা ডিজিটাল কারুশিল্প সনদপত্র (Verified Skill Certificate)</span>
          </div>
          <button
            onClick={() => {
              setActiveCertificate(null);
              setVerifiedResult(undefined);
            }}
            className="p-1 rounded-full hover:bg-stone-800 text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Certificate Display Area with Traditional Bengali Ornamental Border */}
        <div className="p-4 sm:p-8 bg-amber-50/30 overflow-y-auto max-h-[75vh]">
          <div
            id="printable-certificate"
            className="relative bg-[#fffdfa] border-8 border-double border-amber-900/80 rounded-2xl p-6 sm:p-10 shadow-lg text-center space-y-5"
            style={{
              backgroundImage: 'radial-gradient(#fde68a 0.5px, transparent 0.5px)',
              backgroundSize: '16px 16px',
            }}
          >
            {/* Corner Decorative Lotus Motifs */}
            <div className="absolute top-2 left-2 text-amber-800/40 text-xs font-serif select-none">
              ❖ ── ❖
            </div>
            <div className="absolute top-2 right-2 text-amber-800/40 text-xs font-serif select-none">
              ❖ ── ❖
            </div>
            <div className="absolute bottom-2 left-2 text-amber-800/40 text-xs font-serif select-none">
              ❖ ── ❖
            </div>
            <div className="absolute bottom-2 right-2 text-amber-800/40 text-xs font-serif select-none">
              ❖ ── ❖
            </div>

            {/* Emblem and Certificate Header */}
            <div className="space-y-1.5">
              <div className="w-14 h-14 mx-auto rounded-full bg-amber-900 text-amber-100 flex items-center justify-center font-bold text-2xl shadow-md border-2 border-amber-700/60">
                শি
              </div>
              <p className="text-[11px] font-bold text-amber-900 uppercase tracking-widest font-sans">
                শিল্পশিখা গ্রামীণ নারী হস্তশিল্প উন্নয়ন প্ল্যাটফর্ম
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight font-serif">
                দক্ষতা অর্জন ও প্রশিক্ষণ সনদপত্র
              </h1>
              <p className="text-xs text-stone-500 font-sans tracking-wide">
                CERTIFICATE OF ARTISAN SKILL EXCELLENCE
              </p>
            </div>

            {/* Recipient Information */}
            <div className="space-y-3 py-3 border-y border-amber-900/20 max-w-xl mx-auto">
              <p className="text-xs text-stone-600">এতদ্বারা প্রত্যয়ন করা যাচ্ছে যে,</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-amber-950 font-serif border-b-2 border-dotted border-amber-800/40 pb-1 inline-block px-6">
                {activeCertificate.userNameBn}
              </h2>
              <p className="text-xs text-stone-700 leading-relaxed max-w-lg mx-auto">
                সফলতার সাথে <span className="font-bold text-stone-900">"{activeCertificate.courseTitleBn}"</span> কোর্সের সকল পাঠ, বহু নির্বাচনী মূল্যায়ন কুইজ এবং ব্যবহারিক প্রকল্প সন্তোষজনক মানে সম্পন্ন করেছেন।
              </p>
            </div>

            {/* Details Grid: Grade, Category, Issue Date, ID */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-left bg-amber-100/50 p-3.5 rounded-xl border border-amber-200/80 text-xs">
              <div>
                <span className="text-[10px] text-stone-500 block uppercase font-medium">হস্তশিল্প বিভাগ</span>
                <span className="font-bold text-stone-900">{activeCertificate.craftCategoryBn}</span>
              </div>
              <div>
                <span className="text-[10px] text-stone-500 block uppercase font-medium">মূল্যায়ন গ্রেড</span>
                <span className="font-bold text-emerald-800">{activeCertificate.gradeBn}</span>
              </div>
              <div>
                <span className="text-[10px] text-stone-500 block uppercase font-medium">প্রদানের তারিখ</span>
                <span className="font-bold text-stone-900">{activeCertificate.issueDate}</span>
              </div>
              <div>
                <span className="text-[10px] text-stone-500 block uppercase font-medium">সনদ নম্বর</span>
                <span className="font-bold text-amber-900 font-mono tracking-tight">
                  {activeCertificate.certificateNumber}
                </span>
              </div>
            </div>

            {/* Signatures & Seal */}
            <div className="pt-4 flex items-end justify-between max-w-lg mx-auto text-center text-xs text-stone-600">
              <div className="space-y-1">
                <div className="w-28 border-b border-stone-400 mx-auto" />
                <p className="font-bold text-stone-800">ড. শাহানা পারভীন</p>
                <p className="text-[10px] text-stone-500">মাস্টার ট্রেইনার ও কিউরেটর</p>
              </div>

              {/* Official Seal */}
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-800/70 flex flex-col items-center justify-center text-[9px] text-amber-900 font-bold p-1 leading-tight uppercase bg-amber-50 shadow-inner">
                <ShieldCheck className="w-4 h-4 text-emerald-700 mb-0.5" />
                <span>যাচাইকৃত</span>
                <span>সনদ</span>
              </div>

              <div className="space-y-1">
                <div className="w-28 border-b border-stone-400 mx-auto" />
                <p className="font-bold text-stone-800">শিল্পশিখা পরিচালনা পরিষদ</p>
                <p className="text-[10px] text-stone-500">বাংলাদেশ কুটির শিল্প উদ্যোগ</p>
              </div>
            </div>
          </div>

          {/* Verification Search Bar within Modal */}
          <div className="mt-6 bg-white p-4 rounded-2xl border border-stone-200 space-y-3">
            <h3 className="text-xs font-bold text-stone-900 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-amber-800" />
              সনদপত্র যাচাইকরণ (Certificate Verification)
            </h3>
            <form onSubmit={handleVerify} className="flex gap-2">
              <input
                type="text"
                placeholder="সনদ নম্বর লিখুন (যেমন: SS-2026-NK-1082)..."
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
                className="flex-1 px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs font-mono focus:outline-none focus:ring-2 focus:ring-amber-700"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-stone-800 hover:bg-stone-900 text-white rounded-xl text-xs font-semibold transition-colors shrink-0"
              >
                যাচাই করুন
              </button>
            </form>

            {verifiedResult !== undefined && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                  verifiedResult
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border-red-200 text-red-900'
                }`}
              >
                {verifiedResult ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      বৈধ সনদপত্র! শিক্ষার্থী: <strong className="font-bold">{verifiedResult.userNameBn}</strong>, কোর্স: {verifiedResult.courseTitleBn}
                    </span>
                  </>
                ) : (
                  <>
                    <X className="w-4 h-4 text-red-600 shrink-0" />
                    <span>এই নম্বরের কোনো সনদপত্র রেকর্ড পাওয়া যায়নি। অনুগ্রহ করে সঠিক আইডি দিন।</span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
          <span className="text-xs text-stone-500">
            স্বত্ব নং: {activeCertificate.certificateNumber}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / পিডিএফ ডাউনলোড</span>
            </button>
            <button
              onClick={() => setActiveCertificate(null)}
              className="px-3.5 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

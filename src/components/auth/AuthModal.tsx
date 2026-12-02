import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { BANGLADESH_DISTRICTS } from '../../data/craftData';
import { errorText, toUserRole } from '../../services/api';
import { UserRole } from '../../types';
import {
  X,
  User,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  LogIn,
  UserPlus,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react';

type Tab = 'signin' | 'switch_persona' | 'edit_profile' | 'verify_nid';

const ROLE_LABELS: Record<UserRole, string> = {
  learner: 'শিক্ষানবিশ',
  artisan: 'কারুশিল্পী',
  customer: 'সাধারণ ক্রেতা',
  wholesale_buyer: 'পাইকারি ক্রেতা',
  admin: 'অ্যাডমিন',
};

const inputClass = 'w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl';

const ErrorNote: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="flex items-start gap-2 text-[11px] text-red-800 bg-red-50 p-2.5 rounded-xl border border-red-200">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

const DistrictFields: React.FC<{
  district: string;
  upazila: string;
  onDistrict: (value: string) => void;
  onUpazila: (value: string) => void;
}> = ({ district, upazila, onDistrict, onUpazila }) => {
  const current = BANGLADESH_DISTRICTS.find((d) => d.districtBn === district) || BANGLADESH_DISTRICTS[0];
  return (
    <div className="grid grid-cols-2 gap-3">
      <label className="space-y-1 block">
        <span className="font-bold text-stone-800">জেলা (District):</span>
        <select value={district} onChange={(e) => onDistrict(e.target.value)} className={inputClass}>
          {BANGLADESH_DISTRICTS.map((d) => (
            <option key={d.districtBn} value={d.districtBn}>
              {d.districtBn} ({d.divisionBn})
            </option>
          ))}
        </select>
      </label>
      <label className="space-y-1 block">
        <span className="font-bold text-stone-800">উপজেলা (Upazila):</span>
        <select value={upazila} onChange={(e) => onUpazila(e.target.value)} className={inputClass}>
          {current.upazilasBn.map((up) => (
            <option key={up} value={up}>
              {up}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    currentUser,
    isSignedIn,
    demoEnabled,
    demoPersonas,
    signIn,
    register,
    demoSignIn,
    updateUserProfile,
    verifyNidDemo,
  } = useApp();

  const [activeTab, setActiveTab] = useState<Tab>('signin');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign-in / registration fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newRole, setNewRole] = useState<'learner' | 'artisan' | 'buyer'>('learner');

  // Profile fields
  const [name, setName] = useState(currentUser.name);
  const [banglaName, setBanglaName] = useState(currentUser.banglaName);
  const [phone, setPhone] = useState(currentUser.phone);
  const [district, setDistrict] = useState(currentUser.district || 'জামালপুর');
  const [upazila, setUpazila] = useState(currentUser.upazila || 'ইসলামপুর');
  const [nidInput, setNidInput] = useState(currentUser.nidNumber || '');

  // Each time the dialog opens, start from the current account.
  useEffect(() => {
    if (!isAuthModalOpen) return;
    setActiveTab(isSignedIn ? 'edit_profile' : 'signin');
    setMode('login');
    setError(null);
    setPassword('');
    setName(isSignedIn ? currentUser.name : '');
    setBanglaName(isSignedIn ? currentUser.banglaName : '');
    setPhone(currentUser.phone);
    setDistrict(currentUser.district || 'জামালপুর');
    setUpazila(currentUser.upazila || 'ইসলামপুর');
    setNidInput(currentUser.nidNumber || '');
  }, [isAuthModalOpen, isSignedIn]);

  if (!isAuthModalOpen) return null;

  const close = () => setIsAuthModalOpen(false);

  const handleDistrictChange = (distBn: string) => {
    setDistrict(distBn);
    const found = BANGLADESH_DISTRICTS.find((d) => d.districtBn === distBn);
    if (found && found.upazilasBn.length > 0) {
      setUpazila(found.upazilasBn[0]);
    }
  };

  const run = async (action: () => Promise<void>, closeAfter = true) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      if (closeAfter) close();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    run(() =>
      mode === 'login'
        ? signIn(email.trim(), password)
        : register({
            name: banglaName.trim(),
            email: email.trim(),
            password,
            role: newRole,
            phone: phone.trim(),
            location: [upazila, district].filter(Boolean).join(', '),
          })
    );
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => updateUserProfile({ name, banglaName, phone, district, upazila }));
  };

  const handleVerifyNid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{10}$|^\d{13}$|^\d{17}$/.test(nidInput.trim())) {
      setError('এনআইডি নম্বর ১০, ১৩ বা ১৭ অঙ্কের হতে হবে।');
      return;
    }
    verifyNidDemo(nidInput.trim());
    close();
  };

  const tabs: { id: Tab; label: string }[] = isSignedIn
    ? [
        ...(demoEnabled && demoPersonas.length ? [{ id: 'switch_persona' as Tab, label: 'ডেমো পারসোনা' }] : []),
        { id: 'edit_profile', label: 'প্রোফাইল সম্পাদন' },
        { id: 'verify_nid', label: 'এনআইডি যাচাই' },
      ]
    : [
        { id: 'signin', label: 'সাইন ইন / নিবন্ধন' },
        ...(demoEnabled && demoPersonas.length ? [{ id: 'switch_persona' as Tab, label: 'ডেমো পারসোনা' }] : []),
      ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div role="dialog" aria-modal="true" aria-label="ব্যবহারকারী ও অ্যাকাউন্ট" className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-lg w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-amber-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-amber-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-700 flex items-center justify-center text-amber-200 font-bold">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-amber-50">ব্যবহারকারী ও অ্যাকাউন্ট ব্যবস্থাপনা</h3>
              <p className="text-[11px] text-amber-200">
                {isSignedIn ? `${currentUser.banglaName} · ${ROLE_LABELS[currentUser.role]}` : 'সাইন ইন করে পাইকারি বাজার ও অর্ডার ব্যবহার করুন'}
              </p>
            </div>
          </div>
          <button onClick={close} aria-label="বন্ধ করুন" className="p-1 rounded-full hover:bg-amber-800 text-amber-200 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-stone-200 bg-stone-50 text-xs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setError(null);
              }}
              className={`flex-1 py-3 text-center font-bold border-b-2 transition-colors ${
                activeTab === tab.id ? 'border-amber-800 text-amber-900 bg-white' : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {/* Sign in or create an account (FastAPI) */}
          {activeTab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-1 p-1 bg-stone-100 rounded-xl">
                {(['login', 'register'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setMode(value);
                      setError(null);
                    }}
                    className={`py-2 rounded-lg font-bold ${mode === value ? 'bg-white text-amber-900 shadow-xs' : 'text-stone-500'}`}
                  >
                    {value === 'login' ? 'সাইন ইন' : 'নতুন অ্যাকাউন্ট'}
                  </button>
                ))}
              </div>

              {mode === 'register' && (
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-800">পূর্ণ নাম (বাংলায়):</span>
                  <input type="text" required minLength={2} maxLength={120} autoComplete="name" value={banglaName} onChange={(e) => setBanglaName(e.target.value)} className={inputClass} placeholder="যেমন: রাবেয়া বেগম" />
                </label>
              )}
              <label className="space-y-1 block">
                <span className="font-bold text-stone-800">ইমেইল:</span>
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
              </label>
              <label className="space-y-1 block">
                <span className="font-bold text-stone-800">পাসওয়ার্ড:</span>
                <input type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder={mode === 'register' ? 'কমপক্ষে ৮টি অক্ষর' : ''} />
              </label>

              {mode === 'register' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="space-y-1 block">
                      <span className="font-bold text-stone-800">অ্যাকাউন্টের ধরন:</span>
                      <select value={newRole} onChange={(e) => setNewRole(e.target.value as typeof newRole)} className={inputClass}>
                        <option value="learner">শিক্ষানবিশ (Learner)</option>
                        <option value="artisan">কারুশিল্পী (Artisan)</option>
                        <option value="buyer">পাইকারি ক্রেতা (Wholesale Buyer)</option>
                      </select>
                    </label>
                    <label className="space-y-1 block">
                      <span className="font-bold text-stone-800">ফোন নম্বর:</span>
                      <input type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} font-mono`} placeholder="01XXXXXXXXX" />
                    </label>
                  </div>
                  <DistrictFields district={district} upazila={upazila} onDistrict={handleDistrictChange} onUpazila={setUpazila} />
                  <p className="text-[11px] text-stone-500 leading-relaxed">
                    শিক্ষানবিশ ও কারুশিল্পীরা প্রোফাইল থেকে বিক্রেতা হিসেবে আবেদন করতে পারবেন; অ্যাডমিন অনুমোদনের পর পণ্য তালিকাভুক্ত করা যাবে। অ্যাডমিন অ্যাকাউন্ট এখানে খোলা যায় না।
                  </p>
                </>
              )}

              <ErrorNote message={error} />
              <button type="submit" disabled={busy} className="w-full py-2.5 bg-amber-800 hover:bg-amber-900 disabled:opacity-60 text-white font-bold rounded-xl flex items-center justify-center gap-2">
                {busy ? <LoaderCircle className="w-4 h-4 animate-spin" /> : mode === 'login' ? <LogIn className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                <span>{mode === 'login' ? 'সাইন ইন করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
              </button>
            </form>
          )}

          {/* Demo personas seeded by backend/seed_demo.py (only with SHILPO_DEMO_MODE=true) */}
          {activeTab === 'switch_persona' && (
            <div className="space-y-3">
              <div className="text-xs text-stone-600 bg-amber-50 p-3 rounded-xl border border-amber-200">
                <span className="font-bold text-amber-950">ক্যাপস্টোন ডেমো গাইড:</span> এক ক্লিকেই বিভিন্ন ব্যবহারকারী ভূমিকায় (শিক্ষানবিশ, কারুশিল্পী, পাইকারি ক্রেতা ও অ্যাডমিন) প্রবেশ করে সব ফিচার পরীক্ষা করুন।
              </div>
              <ErrorNote message={error} />
              <div className="space-y-2.5">
                {demoPersonas.map((persona) => {
                  const isCurrent = currentUser.backendId === persona.id;
                  const [personaUpazila, personaDistrict] = persona.location.split(',').map((part) => part.trim());
                  return (
                    <button
                      key={persona.id}
                      disabled={busy}
                      onClick={() => run(() => demoSignIn(persona.id))}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent ? 'border-amber-800 bg-amber-50/70 ring-1 ring-amber-800' : 'border-stone-200 hover:border-amber-700/60 hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-700 text-white font-bold flex items-center justify-center shrink-0">
                          {persona.name.charAt(0)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 text-sm">{persona.name}</span>
                            <span className="text-[10px] font-medium bg-stone-200 px-2 py-0.5 rounded text-stone-700">
                              {ROLE_LABELS[toUserRole(persona.role)]}
                            </span>
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            {[personaUpazila, personaDistrict].filter(Boolean).join(', ')} · {persona.phone}
                          </p>
                        </div>
                      </div>
                      {isCurrent ? <CheckCircle2 className="w-5 h-5 text-amber-800 shrink-0" /> : <ArrowRight className="w-4 h-4 text-stone-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Edit Profile (name, phone and location are saved to the API) */}
          {activeTab === 'edit_profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-800">পূর্ণ নাম (বাংলায়):</span>
                  <input type="text" required minLength={2} maxLength={120} value={banglaName} onChange={(e) => setBanglaName(e.target.value)} className={inputClass} />
                </label>
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-800">Name (English):</span>
                  <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-800">ফোন নম্বর (মোবাইল):</span>
                  <input type="tel" maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} font-mono`} />
                </label>
                <div className="space-y-1">
                  <span className="font-bold text-stone-800 block">অ্যাকাউন্ট ভূমিকা:</span>
                  <div className="p-2.5 bg-stone-100 border border-stone-200 rounded-xl font-medium text-stone-700">
                    {ROLE_LABELS[currentUser.role]}
                  </div>
                </div>
              </div>

              <DistrictFields district={district} upazila={upazila} onDistrict={handleDistrictChange} onUpazila={setUpazila} />
              <p className="text-[11px] text-stone-500">
                ভূমিকা পরিবর্তন হয় অ্যাডমিন অনুমোদনের মাধ্যমে (যেমন শিক্ষানবিশ → কারুশিল্পী)। ইংরেজি নামটি শুধু এই ব্রাউজারে সংরক্ষিত থাকে।
              </p>

              <ErrorNote message={error} />
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={close} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">
                  বাতিল
                </button>
                <button type="submit" disabled={busy} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 disabled:opacity-60 text-white font-bold rounded-xl">
                  প্রোফাইল সংরক্ষণ করুন
                </button>
              </div>
            </form>
          )}

          {/* Demo NID check (browser only; no government service is connected) */}
          {activeTab === 'verify_nid' && (
            <form onSubmit={handleVerifyNid} className="space-y-4 text-xs">
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-2">
                <div className="flex items-center gap-2 text-stone-900 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-700" />
                  <span>জাতীয় পরিচয়পত্র (এনআইডি) ডেমো ভেরিফিকেশন</span>
                </div>
                <p className="text-stone-600 leading-relaxed text-[11px]">
                  এটি শুধু ডেমো: নম্বরটি এই ব্রাউজারে সংরক্ষিত হয়, সরকারি এনআইডি ডেটাবেজের সঙ্গে কোনো সংযোগ নেই। বিক্রেতা হিসেবে অনুমোদন দেন অ্যাডমিন।
                </p>
              </div>

              <label className="space-y-1.5 block">
                <span className="font-bold text-stone-800">জাতীয় পরিচয়পত্র নম্বর (১০, ১৩ বা ১৭ ডিজিট):</span>
                <input type="text" inputMode="numeric" required placeholder="যেমন: 19923912837482910" value={nidInput} onChange={(e) => setNidInput(e.target.value)} className={`${inputClass} font-mono text-sm`} />
              </label>

              <ErrorNote message={error} />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={close} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">
                  বাতিল
                </button>
                <button type="submit" className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl shadow-xs">
                  এনআইডি যাচাই সম্পন্ন করুন
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

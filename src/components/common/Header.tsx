import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  Bell,
  Smartphone,
  Monitor,
  UserCheck,
  ChevronDown,
  Sparkles,
  Search,
  LogIn,
  LogOut,
} from 'lucide-react';
import { UserRole } from '../../types';
import { bn, errorText, toUserRole } from '../../services/api';

export const Header: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    demoEnabled,
    demoPersonas,
    demoSignIn,
    signOut,
    isAndroidView,
    setIsAndroidView,
    activeTab,
    setActiveTab,
    setIsAiDrawerOpen,
    setIsNotificationOpen,
    notifications,
    setIsAuthModalOpen,
  } = useApp();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const [menuError, setMenuError] = React.useState<string | null>(null);

  const switchPersona = async (userId: number) => {
    setMenuError(null);
    try {
      await demoSignIn(userId);
    } catch (error) {
      setMenuError(errorText(error));
    }
  };

  const roleLabels: Record<UserRole, { bn: string; roleTag: string }> = {
    learner: { bn: 'শিক্ষানবিশ', roleTag: 'Learner' },
    artisan: { bn: 'কারুশিল্পী', roleTag: 'Artisan' },
    customer: { bn: 'সাধারণ ক্রেতা', roleTag: 'Customer' },
    wholesale_buyer: { bn: 'পাইকারি ক্রেতা', roleTag: 'Wholesale Buyer' },
    admin: { bn: 'অ্যাডমিন ও ট্রেইনার', roleTag: 'Admin' },
  };

  return (
    <header className="sticky top-0 z-40 bg-amber-900 text-stone-100 shadow-md">
      {/* Top Bar following Top Bar Contract: 3 zones separated by gap-8 */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <div className="flex items-center gap-3 min-w-0 lg:shrink-0">
          <button
            onClick={() => {
              setActiveTab('learn');
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left group focus:outline-none min-w-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-amber-700/80 border border-amber-600/60 flex items-center justify-center text-amber-200 font-bold text-xl shadow-inner group-hover:bg-amber-600 transition-colors">
              শি
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg md:text-xl tracking-tight text-amber-50 flex items-center gap-1.5 whitespace-nowrap">
                শিল্পশিখা
                <span className="hidden sm:inline lg:max-xl:hidden text-xs font-normal text-amber-300 font-sans tracking-wide">
                  ShilpoShikha
                </span>
              </span>
              <span className="text-[11px] text-amber-200/80 -mt-0.5 whitespace-nowrap hidden sm:inline lg:max-xl:hidden">
                হস্তশিল্প প্রশিক্ষণ ও পাইকারি বাজার
              </span>
            </div>
          </button>
        </div>

        {/* Zone 2: 4-5 single-line clean text nav links */}
        <nav className="hidden lg:flex items-center gap-4 xl:gap-6 text-sm font-medium text-amber-100/90 whitespace-nowrap shrink-0">
          <button
            onClick={() => setActiveTab('learn')}
            className={`hover:text-amber-300 transition-colors py-1 ${
              activeTab === 'learn' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
            }`}
          >
            হস্তশিল্প কোর্স
          </button>
          <button
            onClick={() => setActiveTab('market')}
            className={`hover:text-amber-300 transition-colors py-1 ${
              activeTab === 'market' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
            }`}
          >
            পাইকারি বাজার (MOQ ২০)
          </button>
          <button
            onClick={() => setActiveTab('pricing')}
            className={`hover:text-amber-300 transition-colors py-1 ${
              activeTab === 'pricing' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
            }`}
          >
            ন্যায্য মূল্য ক্যালকুলেটর
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`hover:text-amber-300 transition-colors py-1 ${
              activeTab === 'orders' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
            }`}
          >
            অর্ডার ও ট্র্যাকিং
          </button>
          {currentUser.role === 'admin' ? (
            <button
              onClick={() => setActiveTab('admin')}
              className={`hover:text-amber-300 transition-colors py-1 ${
                activeTab === 'admin' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
              }`}
            >
              অ্যাডমিন ড্যাশবোর্ড
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('profile')}
              className={`hover:text-amber-300 transition-colors py-1 ${
                activeTab === 'profile' ? 'text-amber-300 border-b-2 border-amber-400 font-semibold' : ''
              }`}
            >
              {currentUser.role === 'wholesale_buyer' || currentUser.role === 'customer' ? 'আমার অ্যাকাউন্ট' : 'কারুশিল্পী প্রোফাইল'}
            </button>
          )}
        </nav>

        {/* Zone 3: Actions & Controls */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* AI Tutor Quick Button with Voice Icon */}
          <button
            onClick={() => setIsAiDrawerOpen(true)}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 text-amber-50 rounded-lg text-xs font-semibold shadow-sm transition-all active:scale-95 whitespace-nowrap border border-amber-500/50"
            title="শিল্পশিখা এআই ভয়েস সহায়িকা (মুখে বলুন ও কানে শুনুন)"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-200 animate-pulse" />
            <span className="hidden sm:inline lg:max-xl:hidden">ভয়েস এআই সহায়িকা</span>
            <span className="sm:hidden lg:max-xl:inline max-[379px]:sr-only">ভয়েস এআই</span>
          </button>

          {/* Android View vs Responsive Toggle */}
          <button
            onClick={() => setIsAndroidView(!isAndroidView)}
            className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 bg-amber-800/80 hover:bg-amber-800 text-amber-200 text-xs rounded-lg transition-colors border border-amber-700 whitespace-nowrap"
            title={isAndroidView ? 'ডেস্কটপ ভিউতে দেখুন' : 'অ্যান্ড্রয়েড ফ্রেম ভিউতে দেখুন'}
          >
            {isAndroidView ? (
              <>
                <Monitor className="w-3.5 h-3.5" />
                <span>ডেস্কটপ ভিউ</span>
              </>
            ) : (
              <>
                <Smartphone className="w-3.5 h-3.5" />
                <span className="lg:max-xl:sr-only">অ্যান্ড্রয়েড ভিউ</span>
              </>
            )}
          </button>

          {/* Notification Button */}
          <button
            onClick={() => setIsNotificationOpen(true)}
            className="relative p-2 text-amber-200 hover:text-white hover:bg-amber-800/60 rounded-lg transition-colors"
            title="বিজ্ঞপ্তি"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '৯+' : bn(unreadCount)}
              </span>
            )}
          </button>

          {/* Account menu: signed-in user, demo personas (SHILPO_DEMO_MODE) and sign out */}
          <div className="relative group">
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="flex items-center gap-2 p-1 sm:pl-2 sm:pr-2.5 bg-amber-800/90 hover:bg-amber-800 rounded-lg border border-amber-700/80 transition-colors text-left"
            >
              <div className="w-7 h-7 rounded-full bg-amber-600 text-amber-100 flex items-center justify-center text-xs font-bold">
                {isSignedIn ? (currentUser.banglaName || currentUser.name).charAt(0) : <LogIn className="w-3.5 h-3.5" />}
              </div>
              <div className="hidden sm:flex flex-col">
                <span className="text-xs font-semibold text-amber-100 leading-tight truncate max-w-[100px]">
                  {isSignedIn ? currentUser.banglaName || currentUser.name : 'সাইন ইন করুন'}
                </span>
                <span className="text-[10px] text-amber-300">
                  {isSignedIn ? roleLabels[currentUser.role]?.bn : 'অতিথি'}
                </span>
              </div>
              <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-amber-300" />
            </button>

            <div className="absolute right-0 mt-2 w-60 bg-white text-stone-800 rounded-xl shadow-xl border border-stone-200 py-2 hidden group-hover:block hover:block z-50 animate-in fade-in slide-in-from-top-1 duration-150">
              {demoEnabled && demoPersonas.length > 0 && (
                <>
                  <div className="px-3 py-1.5 border-b border-stone-100">
                    <p className="text-[11px] font-medium text-stone-500 uppercase tracking-wider">
                      ডেমো পারসোনা (এক ক্লিকে প্রবেশ)
                    </p>
                  </div>
                  {demoPersonas.map((persona) => {
                    const isCurrent = currentUser.backendId === persona.id;
                    const role = toUserRole(persona.role);
                    return (
                      <button
                        key={persona.id}
                        onClick={() => switchPersona(persona.id)}
                        className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-amber-50 transition-colors ${
                          isCurrent ? 'font-bold text-amber-800 bg-amber-50/60' : 'text-stone-700'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span>{persona.name}</span>
                          <span className="text-[10px] text-stone-400">
                            {roleLabels[role].bn} · {roleLabels[role].roleTag}
                          </span>
                        </div>
                        {isCurrent && <UserCheck className="w-3.5 h-3.5 text-amber-700" />}
                      </button>
                    );
                  })}
                  {menuError && <p className="px-3 py-1 text-[11px] text-red-700">{menuError}</p>}
                </>
              )}
              <div className={`${demoEnabled && demoPersonas.length > 0 ? 'pt-1 mt-1 border-t border-stone-100' : ''} px-3 space-y-0.5`}>
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="w-full text-center py-1.5 text-xs text-amber-800 font-medium hover:underline"
                >
                  {isSignedIn ? 'প্রোফাইল ও এনআইডি তথ্য' : 'সাইন ইন / নতুন অ্যাকাউন্ট'}
                </button>
                {isSignedIn && (
                  <button
                    onClick={() => signOut()}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs text-stone-600 hover:text-red-700"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>সাইন আউট</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

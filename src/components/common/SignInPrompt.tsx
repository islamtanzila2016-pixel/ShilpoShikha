import React from 'react';
import { LogIn } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/** Shown on screens that need an account (marketplace, orders, artisan portal). */
export const SignInPrompt: React.FC<{ title: string; message: string }> = ({ title, message }) => {
  const { setIsAuthModalOpen, apiError } = useApp();
  return (
    <div className="bg-white rounded-3xl border border-stone-200 p-8 sm:p-12 text-center space-y-3 shadow-sm">
      <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-900 mx-auto flex items-center justify-center">
        <LogIn className="w-6 h-6" />
      </div>
      <h2 className="text-lg font-bold text-stone-900">{title}</h2>
      <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">{message}</p>
      {apiError && <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl p-2 max-w-md mx-auto">{apiError}</p>}
      <button
        onClick={() => setIsAuthModalOpen(true)}
        className="px-5 py-2.5 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors inline-flex items-center gap-2"
      >
        <LogIn className="w-4 h-4" />
        <span>সাইন ইন / নতুন অ্যাকাউন্ট</span>
      </button>
    </div>
  );
};

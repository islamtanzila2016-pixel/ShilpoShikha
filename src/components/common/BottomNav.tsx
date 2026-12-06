import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  BookOpen,
  ShoppingBag,
  Calculator,
  Truck,
  User,
  ShieldAlert,
} from 'lucide-react';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, currentUser, setSelectedCategory, setSelectedLesson } = useApp();

  const handleTabChange = (tab: typeof activeTab) => {
    // If clicking learn again, reset to category list
    if (tab === 'learn' && activeTab === 'learn') {
      setSelectedLesson(null);
      setSelectedCategory(null);
    }
    setActiveTab(tab);
  };

  const navItems = [
    {
      id: 'learn' as const,
      labelBn: 'শিক্ষা',
      icon: BookOpen,
    },
    {
      id: 'market' as const,
      labelBn: 'পাইকারি',
      icon: ShoppingBag,
    },
    {
      id: 'pricing' as const,
      labelBn: 'ন্যায্য মূল্য',
      icon: Calculator,
    },
    {
      id: 'orders' as const,
      labelBn: 'অর্ডার',
      icon: Truck,
    },
    {
      id: currentUser.role === 'admin' ? ('admin' as const) : ('profile' as const),
      labelBn: currentUser.role === 'admin' ? 'অ্যাডমিন' : 'প্রোফাইল',
      icon: currentUser.role === 'admin' ? ShieldAlert : User,
    },
  ];

  return (
    <nav className="sticky bottom-0 z-40 bg-stone-900 text-stone-300 border-t border-stone-800 shadow-xl">
      <div className="grid grid-cols-5 h-16 max-w-md mx-auto items-center px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleTabChange(item.id)}
              className={`flex flex-col items-center justify-center h-full min-h-[48px] min-w-[48px] transition-colors focus:outline-none relative group ${
                isActive ? 'text-amber-400 font-semibold' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              <div
                className={`p-1 rounded-full transition-all ${
                  isActive ? 'bg-amber-400/20 scale-105' : 'group-hover:bg-stone-800'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-amber-400' : 'text-stone-400'}`} />
              </div>
              <span className="text-[11px] leading-tight mt-0.5 tracking-tight truncate max-w-[64px]">
                {item.labelBn}
              </span>
              {isActive && (
                <div className="absolute top-1 w-1 h-1 bg-amber-400 rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};

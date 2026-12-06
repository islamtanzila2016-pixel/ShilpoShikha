import React from 'react';
import { useApp } from '../../context/AppContext';
import {
  X,
  Bell,
  CheckCheck,
  CheckCircle2,
  Package,
  Award,
  Truck,
  CreditCard,
  FileCheck,
} from 'lucide-react';

export const NotificationDrawer: React.FC = () => {
  const {
    isNotificationOpen,
    setIsNotificationOpen,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    setActiveTab,
  } = useApp();

  if (!isNotificationOpen) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'order':
        return <Package className="w-4 h-4 text-amber-700" />;
      case 'payment':
        return <CreditCard className="w-4 h-4 text-emerald-700" />;
      case 'delivery':
        return <Truck className="w-4 h-4 text-blue-700" />;
      case 'certificate':
        return <Award className="w-4 h-4 text-amber-600" />;
      case 'project':
        return <FileCheck className="w-4 h-4 text-purple-700" />;
      default:
        return <Bell className="w-4 h-4 text-stone-600" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-sm bg-white h-full shadow-2xl flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="bg-amber-900 text-white p-4 flex items-center justify-between border-b border-amber-800">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-300" />
            <h3 className="font-bold text-sm text-amber-50">বিজ্ঞপ্তি কেন্দ্র (Notifications)</h3>
          </div>
          <button
            onClick={() => setIsNotificationOpen(false)}
            className="p-1 rounded-full hover:bg-amber-800 text-amber-200 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action strip */}
        <div className="px-4 py-2 bg-stone-50 border-b border-stone-200 flex items-center justify-between text-xs">
          <span className="text-stone-500">{notifications.length}টি বিজ্ঞপ্তি</span>
          <button
            onClick={markAllNotificationsRead}
            className="text-amber-800 font-semibold hover:underline flex items-center gap-1"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>সব পঠিত চিহ্নিত করুন</span>
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 p-3 overflow-y-auto space-y-2.5 bg-stone-50/50">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => markNotificationRead(n.id)}
              className={`p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                n.read
                  ? 'bg-white border-stone-200 opacity-75'
                  : 'bg-amber-50/70 border-amber-200/90 shadow-2xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-xl bg-white border border-stone-200 flex items-center justify-center shrink-0">
                    {getIcon(n.type)}
                  </div>
                  <h4 className="font-bold text-xs text-stone-900">{n.titleBn}</h4>
                </div>
                {!n.read && <div className="w-2 h-2 rounded-full bg-amber-800 shrink-0 mt-1" />}
              </div>

              <p className="text-[11px] text-stone-600 leading-relaxed pl-9">{n.messageBn}</p>
              <div className="text-[9px] text-stone-400 text-right font-sans">{n.timestamp}</div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="p-3 bg-white border-t border-stone-200 text-center">
          <button
            onClick={() => setIsNotificationOpen(false)}
            className="w-full py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold text-xs rounded-xl transition-colors"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

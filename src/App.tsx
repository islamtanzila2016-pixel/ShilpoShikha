import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/common/Header';
import { BottomNav } from './components/common/BottomNav';
import { CraftCategoryList } from './components/learning/CraftCategoryList';
import { CourseView } from './components/learning/CourseView';
import { LessonDetail } from './components/learning/LessonDetail';
import { MarketplaceView } from './components/marketplace/MarketplaceView';
import { FairPriceCalculator } from './components/pricing/FairPriceCalculator';
import { OrderManagementView } from './components/orders/OrderManagementView';
import { ArtisanPortal } from './components/artisan/ArtisanPortal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { QuizModal } from './components/learning/QuizModal';
import { ProjectSubmissionModal } from './components/learning/ProjectSubmissionModal';
import { CertificateModal } from './components/learning/CertificateModal';
import { AiChatDrawer } from './components/learning/AiChatDrawer';
import { AuthModal } from './components/auth/AuthModal';
import { NotificationDrawer } from './components/notifications/NotificationDrawer';
import { Wifi, Battery, Smartphone, Monitor } from 'lucide-react';
import { isEmbedded, useViewMode } from './hooks/useViewMode';

const MainContent: React.FC = () => {
  const {
    activeTab,
    selectedCategory,
    selectedLesson,
    setIsAndroidView,
    apiError,
  } = useApp();

  // Backend (FastAPI) not reachable: learning still works offline, marketplace screens need the API.
  const apiBanner = apiError ? (
    <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs rounded-2xl p-3">
      {apiError}
    </div>
  ) : null;

  // Render view based on active tab and learning state
  const renderTabContent = () => {
    switch (activeTab) {
      case 'learn':
        if (selectedLesson) {
          return <LessonDetail />;
        }
        if (selectedCategory) {
          return <CourseView />;
        }
        return <CraftCategoryList />;
      case 'market':
        return <MarketplaceView />;
      case 'pricing':
        return <FairPriceCalculator />;
      case 'orders':
        return <OrderManagementView />;
      case 'profile':
        return <ArtisanPortal />;
      case 'admin':
        return <AdminDashboard />;
      default:
        return <CraftCategoryList />;
    }
  };

  // Responsive Full-Screen Desktop / Tablet View
  return (
    <div className="min-h-screen bg-stone-100/70 text-stone-900 flex flex-col justify-between">
      {/* Top Bar */}
      <div>
        <Header />
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4">
          {apiBanner}
          {renderTabContent()}
        </main>
      </div>

      {/* Desktop Footer (phones and tablets also get the BottomNav) */}
      <footer className="bg-stone-900 text-stone-400 text-xs py-8 border-t border-stone-800 mt-12 hidden md:block">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-800 text-amber-100 flex items-center justify-center font-bold text-sm">
              শি
            </div>
            <div>
              <p className="font-bold text-stone-200">শিল্পশিখা (ShilpoShikha)</p>
              <p className="text-[11px] text-stone-500">
                গ্রামীণ নারীদের জন্য হস্তশিল্প শিক্ষা, এআই সহায়িকা ও পাইকারি বাজার
              </p>
            </div>
          </div>

          <div className="flex items-center gap-6 text-[11px]">
            <span>৭টি অনুমোদিত হস্তশিল্প বিভাগ</span>
            <span aria-hidden="true">·</span>
            <span>ফেয়ার প্রাইসিং অ্যালগরিদম</span>
            <span aria-hidden="true">·</span>
            <span>৫০% অগ্রিম নিশ্চিত অর্ডার</span>
            <span aria-hidden="true">·</span>
            <span>জিআই প্রত্যয়ন</span>
          </div>

          <button
            onClick={() => setIsAndroidView(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-stone-800 hover:bg-stone-700 text-amber-300 rounded-lg border border-stone-700 transition-colors"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>অ্যান্ড্রয়েড ফ্রেম ভিউতে স্যুইচ করুন</span>
          </button>
        </div>
      </footer>

      {/* Bottom Nav on mobile screens: stays on screen while the page scrolls */}
      <div className="lg:hidden sticky bottom-0 z-40 pb-[env(safe-area-inset-bottom)] bg-stone-900">
        <BottomNav />
      </div>

      {/* Modals & Drawers */}
      <QuizModal />
      <ProjectSubmissionModal />
      <CertificateModal />
      <AiChatDrawer />
      <AuthModal />
      <NotificationDrawer />
    </div>
  );
};

/**
 * Android preview on a wide screen. The app runs inside an iframe that is exactly phone-sized,
 * so every screen, dialog and drawer lays itself out (and scrolls) as it would on a real phone.
 */
const AndroidFrame: React.FC<{ onDesktop: () => void }> = ({ onDesktop }) => {
  const [clock, setClock] = React.useState(() => new Date());
  React.useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const time = clock.toLocaleTimeString('bn-BD', { hour: 'numeric', minute: '2-digit' });

  return (
    <div className="min-h-screen bg-stone-900 flex flex-col items-center py-6 px-4">
      <div className="w-full max-w-[430px] flex items-center justify-between pb-3 px-1 text-stone-400 text-xs">
        <div className="flex items-center gap-1.5 font-medium text-amber-400">
          <Smartphone className="w-4 h-4" />
          <span>অ্যান্ড্রয়েড মোবাইল ভিউ</span>
        </div>
        <button
          onClick={onDesktop}
          className="flex items-center gap-1 text-stone-300 hover:text-white bg-stone-800 px-2.5 py-1 rounded-lg border border-stone-700 transition-colors"
        >
          <Monitor className="w-3.5 h-3.5" />
          <span>ডেস্কটপ ভিউতে দেখুন</span>
        </button>
      </div>

      {/* Phone body: 430px wide with an 8px bezel, i.e. a 414px screen */}
      <div className="w-[430px] h-[min(880px,calc(100vh_-_5rem))] min-h-[560px] bg-stone-800 rounded-[44px] border-[8px] border-stone-800 shadow-2xl overflow-hidden flex flex-col">
        <div className="bg-amber-950 text-amber-100 text-[11px] px-6 py-1.5 flex items-center justify-between shrink-0 select-none rounded-t-[36px]" aria-hidden="true">
          <span className="font-semibold">{time}</span>
          <div className="w-3.5 h-3.5 rounded-full bg-black/80 border border-stone-700/60" />
          <div className="flex items-center gap-2 text-amber-200">
            <span className="text-[10px] font-bold">4G</span>
            <Wifi className="w-3 h-3" />
            <Battery className="w-3.5 h-3.5" />
          </div>
        </div>
        <iframe
          src="/?frame=1"
          title="শিল্পশিখা অ্যান্ড্রয়েড ভিউ"
          allow="microphone; autoplay; clipboard-write"
          className="flex-1 w-full bg-amber-50 rounded-b-[36px] border-0"
        />
      </div>
    </div>
  );
};

export default function App() {
  const { isAndroidView, setIsAndroidView, showFrame } = useViewMode();

  React.useEffect(() => {
    if (isEmbedded) document.documentElement.classList.add('embedded');
  }, []);

  // In frame mode the outer page holds no app state; the iframe reads the same browser storage and session.
  if (showFrame) return <AndroidFrame onDesktop={() => setIsAndroidView(false)} />;

  return (
    <AppProvider isAndroidView={isAndroidView} setIsAndroidView={setIsAndroidView}>
      <MainContent />
    </AppProvider>
  );
}

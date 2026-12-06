import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { COURSES, CRAFT_CATEGORIES } from '../../data/craftData';
import { bn } from '../../services/api';
import { CraftCategory } from '../../types';
import {
  Sparkles,
  MapPin,
  BookOpen,
  ShoppingBag,
  ArrowRight,
  Search,
  CheckCircle2,
  Award,
} from 'lucide-react';

export const CraftCategoryList: React.FC = () => {
  const { setSelectedCategory, setIsAiDrawerOpen, completedLessonIds, certificates, products, isSignedIn } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');

  const filteredCategories = CRAFT_CATEGORIES.filter((cat) => {
    const matchesSearch =
      cat.nameBn.includes(searchQuery) ||
      cat.nameEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      cat.locationsBn.some((loc) => loc.includes(searchQuery));
    const matchesDiff = selectedDifficulty === 'all' || cat.difficultyBn === selectedDifficulty;
    return matchesSearch && matchesDiff;
  });

  return (
    <div className="space-y-6 pb-12">
      {/* Hero Banner with Authentic Bengali Artisan Documentary Visual */}
      <div className="relative rounded-2xl overflow-hidden shadow-lg border border-amber-900/10 bg-amber-950 text-white">
        <div className="absolute inset-0">
          <img
            src="/images/hero_shilposhathi_1793820073964.jpg"
            alt="Bangladeshi Rural Artisan Weaving"
            className="w-full h-full object-cover object-center opacity-40 mix-blend-luminosity scale-105"
            referrerPolicy="no-referrer"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950 via-stone-900/80 to-amber-950/60" />
        </div>

        <div className="relative z-10 p-5 sm:p-8 max-w-3xl space-y-3">
          <div className="flex items-center gap-2 text-xs text-amber-300 font-medium">
            <span>বাংলাদেশ ক্ষুদ্র ও কুটির শিল্প ঐতিহ্য</span>
            <span aria-hidden="true">·</span>
            <span>৭টি অনুমোদিত হস্তশিল্প বিভাগ</span>
          </div>

          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-amber-50">
            হাতে বোনা ঐতিহ্য, <br className="hidden sm:inline" />
            <span className="text-amber-300">স্বাবলম্বী গ্রামীণ নারীর সমৃদ্ধ ভবিষ্যৎ</span>
          </h1>

          <p className="text-sm text-stone-300 leading-relaxed max-w-xl">
            সহজ বাংলায় এআই নির্দেশিকা নিয়ে ঘরে বসেই শিখুন আন্তর্জাতিক মানের নকশি কাঁথা, পাট, হোগলা ও শতরঞ্জি বুনন। কোর্স শেষ করে সনদ অর্জন করুন এবং পাইকারি বাজারে সরাসরি পণ্য বিক্রি করুন।
          </p>

          {/* Quick Metrics Bar without generic pills */}
          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-amber-200/90 font-medium border-t border-amber-500/20">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
              <span>বাংলা-ফার্স্ট এআই টিউটর</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              <span>ডিজিটাল ভেরিফাইড সনদপত্র</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>৫০% অগ্রিম নিশ্চিত পাইকারি অর্ডার</span>
            </div>
          </div>
        </div>
      </div>

      {/* AI Assistant Quick Prompt Banner */}
      <div className="bg-gradient-to-r from-amber-800 to-amber-900 rounded-2xl p-4 text-amber-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-md border border-amber-700/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-700 flex items-center justify-center shrink-0 shadow-inner">
            <Sparkles className="w-5 h-5 text-amber-200" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-amber-100">
              শিল্পশিখা এআই ভয়েস সহায়িকা (মুখে বলুন ও শুনুন)
            </h2>
            <p className="text-xs text-amber-200/80">
              হাতে কাজ করার সময় কীবোর্ডে টাইপ না করে সরাসরি মুখে বাংলায় কথা বলুন এবং এআই-এর দিকনির্দেশনা কানে শুনে শিখুন।
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsAiDrawerOpen(true)}
          className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-xs rounded-xl shadow transition-colors shrink-0 flex items-center gap-1.5 active:scale-95"
        >
          <span>ভয়েস সহায়িকা চালু করুন</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder="হস্তশিল্প বা জেলা অনুসন্ধান (যেমন: নকশি কাঁথা, জামালপুর, হোগলা)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 bg-white border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-700 focus:border-transparent shadow-sm"
          />
        </div>

        {/* Difficulty Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-stone-100 rounded-xl border border-stone-200 self-start sm:self-auto overflow-x-auto">
          <button
            onClick={() => setSelectedDifficulty('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              selectedDifficulty === 'all'
                ? 'bg-white text-stone-900 shadow-sm font-semibold'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            সব লেভেল
          </button>
          <button
            onClick={() => setSelectedDifficulty('প্রাথমিক')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              selectedDifficulty === 'প্রাথমিক'
                ? 'bg-white text-stone-900 shadow-sm font-semibold'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            প্রাথমিক
          </button>
          <button
            onClick={() => setSelectedDifficulty('মাঝারি')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              selectedDifficulty === 'মাঝারি'
                ? 'bg-white text-stone-900 shadow-sm font-semibold'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            মাঝারি
          </button>
          <button
            onClick={() => setSelectedDifficulty('উচ্চতর')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              selectedDifficulty === 'উচ্চতর'
                ? 'bg-white text-stone-900 shadow-sm font-semibold'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            উচ্চতর
          </button>
        </div>
      </div>

      {/* 7 Craft Categories Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredCategories.map((cat) => (
          <div
            key={cat.id}
            onClick={() => setSelectedCategory(cat)}
            className="group bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md hover:border-amber-700/40 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              {/* Category Image */}
              <div className="relative h-44 w-full overflow-hidden bg-stone-100">
                <img
                  src={cat.imageUrl}
                  alt={cat.nameBn}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950/70 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <div className="flex items-center justify-between text-xs font-medium text-amber-200">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {cat.locationsBn.slice(0, 3).join(', ')}
                    </span>
                    <span className="text-white/90 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded text-[11px]">
                      {cat.difficultyBn} লেভেল
                    </span>
                  </div>
                </div>
              </div>

              {/* Category Details */}
              <div className="p-4 space-y-2.5">
                <div>
                  <h3 className="font-bold text-lg text-stone-900 group-hover:text-amber-800 transition-colors">
                    {cat.nameBn}
                  </h3>
                  <p className="text-xs text-stone-500 font-sans">{cat.nameEn}</p>
                </div>

                <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                  {cat.descriptionBn}
                </p>

                {/* Unboxed Metadata with · separator */}
                <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-stone-500 border-t border-stone-100">
                  <span className="flex items-center gap-1 text-amber-800 font-semibold whitespace-nowrap">
                    <BookOpen className="w-3.5 h-3.5" />
                    {bn(COURSES.filter((course) => course.categoryId === cat.id).length)}টি কোর্স
                  </span>
                  <span aria-hidden="true">·</span>
                  {/* Live count from the wholesale catalogue (needs sign-in) */}
                  {isSignedIn && (
                    <>
                      <span>{bn(products.filter((product) => product.categoryId === cat.id).length)}টি পাইকারি পণ্য</span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className="text-stone-700 font-medium">{cat.marketReferencePriceBn}</span>
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="px-4 py-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between">
              <span className="text-xs text-amber-900 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                কোর্স ও পাঠ্যক্রম দেখুন
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <span className="text-[11px] text-stone-400">বিস্তারিত</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

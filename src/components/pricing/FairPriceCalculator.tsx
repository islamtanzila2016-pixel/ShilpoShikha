import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CraftCategoryId } from '../../types';
import { CRAFT_CATEGORIES } from '../../data/craftData';
import { bn, calculatePrice, labourFromHours, taka } from '../../services/api';
import {
  Calculator,
  Sparkles,
  HelpCircle,
  TrendingUp,
  Package,
  Layers,
  Clock,
  Zap,
  Info,
  DollarSign,
  ArrowRight,
  Plus,
} from 'lucide-react';

export const FairPriceCalculator: React.FC = () => {
  const { setActiveTab, currentUser, artisanWorkspace, setPricingDraft } = useApp();
  const canSell = Boolean(artisanWorkspace?.can_sell);

  const [craftCategory, setCraftCategory] = useState<CraftCategoryId>('nakshi_kantha');
  const [materialCost, setMaterialCost] = useState<number>(650);
  const [labourHours, setLabourHours] = useState<number>(18);
  const [hourlyWage, setHourlyWage] = useState<number>(100); // ৳১০০/ঘণ্টা ন্যায্য পারিশ্রমিক
  const [overheadCost, setOverheadCost] = useState<number>(80);
  const [packagingCost, setPackagingCost] = useState<number>(50);
  const [profitPercent, setProfitPercent] = useState<number>(20); // ২০% লাভ

  // Same rule as the backend (backend/marketplace.py): labour = hours × hourly wage,
  // suggested price = total cost + profit % of that cost. No separate bulk discount.
  const labourCost = labourFromHours(labourHours, hourlyWage);
  const { unitCost: subtotalCost, profitAmount, suggestedPrice: unitFairPrice } = calculatePrice({
    material: materialCost,
    labour: labourCost,
    overhead: overheadCost,
    packaging: packagingCost,
    profitPercent,
  });
  const suggestedWholesalePrice = unitFairPrice;

  const listWithThisPrice = () => {
    setPricingDraft({ categoryId: craftCategory, materialCost, labourHours, hourlyWage, overheadCost, packagingCost, profitPercent });
    setActiveTab('profile');
  };

  // Current selected category reference data
  const currentCatData = CRAFT_CATEGORIES.find((c) => c.id === craftCategory);

  // Craft Category Presets
  const handleCategoryPreset = (catId: CraftCategoryId) => {
    setCraftCategory(catId);
    if (catId === 'nakshi_kantha') {
      setMaterialCost(650);
      setLabourHours(18);
      setHourlyWage(100);
      setOverheadCost(80);
      setPackagingCost(50);
      setProfitPercent(20);
    } else if (catId === 'jute') {
      setMaterialCost(240);
      setLabourHours(4);
      setHourlyWage(90);
      setOverheadCost(40);
      setPackagingCost(35);
      setProfitPercent(20);
    } else if (catId === 'hogla') {
      setMaterialCost(180);
      setLabourHours(3.5);
      setHourlyWage(90);
      setOverheadCost(30);
      setPackagingCost(30);
      setProfitPercent(20);
    } else if (catId === 'shataranji') {
      setMaterialCost(480);
      setLabourHours(8);
      setHourlyWage(95);
      setOverheadCost(60);
      setPackagingCost(40);
      setProfitPercent(20);
    } else if (catId === 'bamboo') {
      setMaterialCost(150);
      setLabourHours(5);
      setHourlyWage(90);
      setOverheadCost(40);
      setPackagingCost(30);
      setProfitPercent(20);
    } else if (catId === 'cane') {
      setMaterialCost(350);
      setLabourHours(7);
      setHourlyWage(100);
      setOverheadCost(50);
      setPackagingCost(40);
      setProfitPercent(20);
    } else {
      setMaterialCost(160);
      setLabourHours(3);
      setHourlyWage(85);
      setOverheadCost(25);
      setPackagingCost(25);
      setProfitPercent(20);
    }
  };

  return (
    <div className="space-y-6 pb-16 max-w-5xl mx-auto">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-900 to-stone-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg space-y-3">
        <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
          <Calculator className="w-4 h-4" />
          <span>ন্যায্য মূল্য নির্ধারণ ব্যবস্থা · Fair Pricing Engine</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-50">
          গ্রামীণ নারীর শ্রমের অবমূল্যায়ন রোধ ও স্বচ্ছ মূল্য নির্ধারণ
        </h1>
        <p className="text-xs sm:text-sm text-stone-300 max-w-2xl leading-relaxed">
          মধ্যস্বত্বভোগীদের শোষণ দূর করতে শিল্পশিখা আন্তর্জাতিক ফেয়ার ট্রেড স্ট্যান্ডার্ড অনুযায়ী প্রতিটি হস্তশিল্পের কাঁচামাল, সময়, শারীরিক পরিশ্রম ও পরিচালন খরচের ভিত্তিতে বিজ্ঞানসম্মত একক মূল্য ও পাইকারি মূল্য হিসাব করে।
        </p>

        {/* The Exact Formula Display */}
        <div className="mt-3 p-3.5 bg-black/40 backdrop-blur-sm rounded-2xl border border-amber-500/30 font-mono text-xs text-amber-200 flex flex-wrap items-center gap-2">
          <span className="font-bold text-white">ন্যায্য মূল্য সূত্র:</span>
          <span>একক মূল্য = কাঁচামাল + শ্রম (ঘণ্টা × মজুরি) + ওভারহেড + প্যাকেজিং + মুনাফা (মোট খরচের %)</span>
        </div>
      </div>

      {/* Craft Category Preset Chips */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold text-stone-700 uppercase tracking-wider">
            হস্তশিল্প ধরন নির্বাচন করুন:
          </h2>
          <span className="text-xs text-stone-500">স্বয়ংক্রিয় বেঞ্চমার্ক লোড হবে</span>
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {CRAFT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => handleCategoryPreset(cat.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border ${
                craftCategory === cat.id
                  ? 'bg-amber-800 text-white border-amber-900 shadow-sm'
                  : 'bg-white text-stone-700 border-stone-200 hover:border-amber-700/60'
              }`}
            >
              {cat.nameBn}
            </button>
          ))}
        </div>
      </div>

      {/* Main Calculator Grid: Inputs on Left, Output Summary on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form: Inputs (7 Columns) */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 p-5 sm:p-7 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Layers className="w-4 h-4 text-amber-800" />
            <span>উৎপাদন ব্যয়ের উপাদানসমূহ</span>
          </h2>

          <div className="space-y-4 text-xs">
            {/* 1. Raw Material Cost */}
            <div className="space-y-1.5 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-700" />
                  ১. মোট কাঁচামাল খরচ (টাকা):
                </label>
                <span className="font-bold text-stone-900 text-sm">{taka(materialCost)}</span>
              </div>
              <p className="text-[11px] text-stone-500">
                কাপড়, সুতা, হোগলা পাতা, পাটের আঁশ, প্রাকৃতিক রঙ, কাঠ ইত্যাদি।
              </p>
              <input
                type="range"
                min="50"
                max="3000"
                step="25"
                value={materialCost}
                onChange={(e) => setMaterialCost(Number(e.target.value))}
                className="w-full accent-amber-800 cursor-pointer"
              />
            </div>

            {/* 2. Labour Hours & Hourly Wage */}
            <div className="space-y-3 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-700" />
                  ২. শ্রমের সময় ও ঘণ্টাপ্রতি মজুরি:
                </label>
                <span className="font-bold text-amber-900 text-sm">
                  {bn(labourHours)} ঘণ্টা × {taka(hourlyWage)} = {taka(labourCost)}
                </span>
              </div>

              {/* Working Hours slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-600">
                  <span>কাজের মোট সময়:</span>
                  <span className="font-bold text-stone-900">{bn(labourHours)} ঘণ্টা</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="60"
                  step="0.5"
                  value={labourHours}
                  onChange={(e) => setLabourHours(Number(e.target.value))}
                  className="w-full accent-amber-800 cursor-pointer"
                />
              </div>

              {/* Hourly Fair Wage slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-stone-600">
                  <span>ঘণ্টাপ্রতি ন্যায্য মজুরি (মিনিমাম ফেয়ার ওয়েজ):</span>
                  <span className="font-bold text-stone-900">{taka(hourlyWage)}/ঘণ্টা</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="250"
                  step="5"
                  value={hourlyWage}
                  onChange={(e) => setHourlyWage(Number(e.target.value))}
                  className="w-full accent-amber-800 cursor-pointer"
                />
              </div>
            </div>

            {/* 3. Overhead Cost */}
            <div className="space-y-1.5 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-amber-700" />
                  ৩. ওভারহেড খরচ (বিদ্যুৎ, জ্বালানি, পানি ও স্থানীয় পরিবহন):
                </label>
                <span className="font-bold text-stone-900 text-sm">{taka(overheadCost)}</span>
              </div>
              <input
                type="range"
                min="10"
                max="500"
                step="10"
                value={overheadCost}
                onChange={(e) => setOverheadCost(Number(e.target.value))}
                className="w-full accent-amber-800 cursor-pointer"
              />
            </div>

            {/* 4. Packaging Cost */}
            <div className="space-y-1.5 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-800 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-amber-700" />
                  ৪. প্যাকেজিং, ট্যাগিং ও ব্র্যান্ডিং খরচ:
                </label>
                <span className="font-bold text-stone-900 text-sm">{taka(packagingCost)}</span>
              </div>
              <input
                type="range"
                min="10"
                max="300"
                step="5"
                value={packagingCost}
                onChange={(e) => setPackagingCost(Number(e.target.value))}
                className="w-full accent-amber-800 cursor-pointer"
              />
            </div>

            {/* 5. Profit Percentage */}
            <div className="space-y-1.5 bg-stone-50 p-3.5 rounded-2xl border border-stone-100">
              <div className="flex items-center justify-between">
                <label className="font-bold text-stone-800 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-700" />
                  ৫. কারুশিল্পীর নিট মুনাফা মার্জিন (%):
                </label>
                <span className="font-bold text-emerald-800 text-sm">
                  {bn(profitPercent)}% ({taka(profitAmount)})
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={profitPercent}
                onChange={(e) => setProfitPercent(Number(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Right Card: Output Breakdown & Wholesale Simulator (5 Columns) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Fair Price Summary Card */}
          <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-md space-y-5">
            <div className="space-y-1 border-b border-stone-100 pb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-500">মূল্যায়নকৃত ক্যাটাগরি:</span>
                <span className="text-xs font-bold text-amber-800">{currentCatData?.nameBn}</span>
              </div>
              <h3 className="text-sm font-bold text-stone-700 uppercase tracking-wider">
                বিজ্ঞানসম্মত একক ন্যায্য মূল্য:
              </h3>
              <div className="text-3xl sm:text-4xl font-extrabold text-amber-950 font-serif">
                ৳{unitFairPrice.toLocaleString('bn-BD')}
                <span className="text-xs font-normal text-stone-500 font-sans ml-1">/ প্রতি পিস</span>
              </div>
              <p className="text-[11px] text-stone-500 mt-1">
                বাজার রেফারেন্স রেঞ্জ: <span className="font-semibold text-stone-800">{currentCatData?.marketReferencePriceBn}</span>
              </p>
            </div>

            {/* Price Composition Bar */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-stone-600 block">
                মূল্য বিভাজন অনুপাত (Cost Breakdown):
              </span>
              <div className="w-full h-3 rounded-full overflow-hidden flex bg-stone-100">
                <div
                  style={{ width: `${(materialCost / unitFairPrice) * 100}%` }}
                  className="bg-amber-600 h-full"
                  title="কাঁচামাল"
                />
                <div
                  style={{ width: `${(labourCost / unitFairPrice) * 100}%` }}
                  className="bg-amber-800 h-full"
                  title="শ্রম মজুরি"
                />
                <div
                  style={{ width: `${(overheadCost / unitFairPrice) * 100}%` }}
                  className="bg-stone-500 h-full"
                  title="ওভারহেড"
                />
                <div
                  style={{ width: `${(packagingCost / unitFairPrice) * 100}%` }}
                  className="bg-stone-400 h-full"
                  title="প্যাকেজিং"
                />
                <div
                  style={{ width: `${(profitAmount / unitFairPrice) * 100}%` }}
                  className="bg-emerald-600 h-full"
                  title="মুনাফা"
                />
              </div>

              {/* Legend with exact amounts */}
              <div className="grid grid-cols-2 gap-2 text-[11px] text-stone-600 pt-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-600 shrink-0" />
                  <span>কাঁচামাল: {taka(materialCost)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-800 shrink-0" />
                  <span>শ্রম মজুরি: {taka(labourCost)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-stone-500 shrink-0" />
                  <span>ওভারহেড: {taka(overheadCost)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-stone-400 shrink-0" />
                  <span>প্যাকেজিং: {taka(packagingCost)}</span>
                </div>
                <div className="flex items-center gap-1.5 col-span-2 text-emerald-800 font-bold">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                  <span>নিট মুনাফা ({bn(profitPercent)}%): {taka(profitAmount)}</span>
                </div>
              </div>
            </div>

            {/* Wholesale Tier Simulator (MOQ 20+) */}
            <div className="bg-amber-50/80 p-4 rounded-2xl border border-amber-200/90 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-amber-800" />
                  পাইকারি অর্ডার মূল্য (MOQ ২০ পিস):
                </h4>
                <span className="text-[10px] bg-amber-200/80 text-amber-950 px-2 py-0.5 rounded font-bold">
                  খরচ + {bn(profitPercent)}% মুনাফা
                </span>
              </div>

              <div className="flex items-baseline justify-between border-b border-amber-200/60 pb-2">
                <span className="text-xs text-stone-600">প্রস্তাবিত পাইকারি ইউনিট মূল্য:</span>
                <span className="text-xl font-bold text-amber-950 font-serif">
                  ৳{suggestedWholesalePrice.toLocaleString('bn-BD')}
                </span>
              </div>

              {/* Wholesale Volumes Summary */}
              <div className="space-y-1.5 text-xs text-stone-700">
                <div className="flex justify-between">
                  <span>২০ পিস অর্ডারে মোট মূল্য:</span>
                  <span className="font-bold text-stone-900">৳{(suggestedWholesalePrice * 20).toLocaleString('bn-BD')}</span>
                </div>
                <div className="flex justify-between">
                  <span>৫০ পিস অর্ডারে মোট মূল্য:</span>
                  <span className="font-bold text-stone-900">৳{(suggestedWholesalePrice * 50).toLocaleString('bn-BD')}</span>
                </div>
                <div className="flex justify-between">
                  <span>১০০ পিস অর্ডারে মোট মূল্য:</span>
                  <span className="font-bold text-stone-900">৳{(suggestedWholesalePrice * 100).toLocaleString('bn-BD')}</span>
                </div>
              </div>
            </div>

            {/* Carry this price into a product listing (active sellers) */}
            {canSell && (
              <button
                onClick={listWithThisPrice}
                className="w-full py-3 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>এই হিসাব দিয়ে নতুন পাইকারি পণ্য তালিকাভুক্ত করুন</span>
              </button>
            )}
            {!canSell && currentUser.role === 'learner' && (
              <p className="text-[11px] text-stone-500 text-center">
                বিক্রেতা হিসেবে অনুমোদন পেলে এই হিসাব দিয়ে সরাসরি পণ্য তালিকাভুক্ত করতে পারবেন।
              </p>
            )}

            {/* Direct Marketplace Link */}
            <button
              onClick={() => setActiveTab('market')}
              className="w-full py-3 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center justify-center gap-1.5 active:scale-98"
            >
              <span>পাইকারি বাজারে পণ্য খুঁজুন</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

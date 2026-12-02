import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { SignInPrompt } from '../common/SignInPrompt';
import { bn } from '../../services/api';
import { CRAFT_CATEGORIES } from '../../data/craftData';
import { Product, CraftCategoryId } from '../../types';
import { ProductDetailModal } from './ProductDetailModal';
import {
  Search,
  Filter,
  MapPin,
  ShieldCheck,
  Package,
  Layers,
  ArrowRight,
  Plus,
  Clock,
  Sparkles,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';

export const MarketplaceView: React.FC = () => {
  const {
    products,
    currentUser,
    isSignedIn,
    catalogueLoading,
    refreshCatalogue,
    selectedProduct,
    setSelectedProduct,
    setActiveTab,
  } = useApp();
  const [loadError, setLoadError] = useState<string | null>(null);

  // Fresh stock and newly approved products each time the marketplace opens.
  useEffect(() => {
    if (!isSignedIn) return;
    refreshCatalogue()
      .then(() => setLoadError(null))
      .catch((error: Error) => setLoadError(error.message));
  }, [isSignedIn, refreshCatalogue]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDistrict, setSelectedDistrict] = useState<string>('all');

  // Filter products
  const query = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      !query ||
      p.titleBn.toLowerCase().includes(query) ||
      p.titleEn.toLowerCase().includes(query) ||
      p.artisanNameBn.toLowerCase().includes(query) ||
      p.artisanDistrictBn.toLowerCase().includes(query) ||
      (p.materialText || '').toLowerCase().includes(query);

    const matchesCategory = selectedCategory === 'all' || p.categoryId === selectedCategory;
    const matchesDistrict = selectedDistrict === 'all' || p.artisanDistrictBn === selectedDistrict;

    return matchesSearch && matchesCategory && matchesDistrict;
  });

  const districts = Array.from(new Set(products.map((p) => p.artisanDistrictBn).filter(Boolean)));

  if (!isSignedIn) {
    return (
      <div className="space-y-6 pb-16">
        <SignInPrompt
          title="পাইকারি বাজার দেখতে সাইন ইন করুন"
          message="অনুমোদিত কারুশিল্পীদের পণ্য, পাইকারি দর, মজুদ ও উৎপাদন ক্ষমতা দেখতে এবং ন্যূনতম ২০ পিসের অর্ডার দিতে একটি অ্যাকাউন্টে সাইন ইন করুন।"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Marketplace Top Hero Banner */}
      <div className="bg-amber-900 text-white rounded-3xl p-6 sm:p-8 shadow-md border border-amber-800 space-y-3">
        <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
          <Package className="w-4 h-4" />
          <span>জাতীয় বিটুবি পাইকারি মার্কেটপ্লেস · B2B Wholesale Handicraft Hub</span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-amber-50">
              সরাসরি গ্রামীণ কারুশিল্পীদের তৈরি পরিবেশবান্ধব হস্তশিল্প
            </h1>
            <p className="text-xs sm:text-sm text-stone-200 max-w-xl leading-relaxed">
              ন্যূনতম ২০ পিস অর্ডারে কর্পোরেট উপহার, বুটিক ও রপ্তানিকারকদের জন্য সরাসরি উৎপাদক সমবায় থেকে ন্যায্য মূল্যে খাঁটি পণ্য সংগ্রহ করুন।
            </p>
          </div>

          {(currentUser.role === 'artisan' || currentUser.role === 'learner') && (
            <button
              onClick={() => setActiveTab('profile')}
              className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-amber-950 font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-2 shrink-0 active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>{currentUser.role === 'artisan' ? 'নতুন পাইকারি পণ্য যোগ করুন' : 'বিক্রেতা হিসেবে আবেদন করুন'}</span>
            </button>
          )}
        </div>

        {/* Wholesale Trust Indicators */}
        <div className="pt-3 border-t border-amber-700/60 grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-amber-200/90 font-medium">
          <span>✓ সর্বনিম্ন অর্ডার (MOQ) ২০ পিস</span>
          <span>✓ ৫০% অগ্রিমে উৎপাদন চুক্তি</span>
          <span>✓ জিআই ভেরিফাইড কারুশিল্পী সমবায়</span>
          <span>✓ কার্গো ট্র্যাকিং ব্যবস্থা</span>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              placeholder="পণ্য, কারুশিল্পী বা জেলা খুঁজুন (যেমন: নকশি কাঁথা, মরিয়ম, যশোর)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-700"
            />
          </div>

          {/* District Filter Dropdown */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-stone-500 whitespace-nowrap">জেলা:</span>
            <select
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:ring-1 focus:ring-amber-700"
            >
              <option value="all">সকল জেলা</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Horizontal Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1 border-t border-stone-100">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === 'all'
                ? 'bg-amber-800 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            সকল ক্যাটাগরি ({bn(products.length)})
          </button>
          {CRAFT_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat.id
                  ? 'bg-amber-800 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {cat.nameBn}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex items-center justify-between gap-3 bg-red-50 border border-red-200 text-red-800 text-xs p-3 rounded-2xl">
          <span>{loadError}</span>
          <button onClick={() => refreshCatalogue().then(() => setLoadError(null)).catch((error: Error) => setLoadError(error.message))} className="flex items-center gap-1 font-bold">
            <RefreshCw className="w-3.5 h-3.5" />
            আবার চেষ্টা
          </button>
        </div>
      )}

      {catalogueLoading && products.length === 0 && (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-stone-500">
          <LoaderCircle className="w-4 h-4 animate-spin" />
          পাইকারি পণ্য লোড হচ্ছে…
        </div>
      )}

      {!catalogueLoading && !loadError && filteredProducts.length === 0 && (
        <div className="bg-white rounded-3xl border border-dashed border-stone-300 p-10 text-center text-xs text-stone-500 space-y-2">
          <Package className="w-8 h-8 text-stone-300 mx-auto" />
          <p className="font-semibold text-stone-700">
            {products.length === 0 ? 'এখনো কোনো অনুমোদিত পাইকারি পণ্য নেই।' : 'আপনার খোঁজের সঙ্গে মেলে এমন পণ্য নেই।'}
          </p>
          {products.length > 0 && (
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedDistrict('all');
              }}
              className="font-bold text-amber-800 hover:underline"
            >
              ফিল্টার মুছুন
            </button>
          )}
        </div>
      )}

      {/* Product Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.map((prod) => (
          <div
            key={prod.id}
            onClick={() => setSelectedProduct(prod)}
            className="group bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm hover:shadow-md hover:border-amber-700/50 transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              {/* Product Photo */}
              <div className="relative h-48 w-full bg-stone-100 overflow-hidden">
                <img
                  src={prod.imageUrl}
                  alt={prod.titleBn}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute top-3 left-3 bg-stone-900/80 backdrop-blur-sm text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded">
                  MOQ: {bn(prod.moq)} পিস
                </div>
                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm text-stone-700 text-[10px] font-medium px-2 py-0.5 rounded shadow-2xs">
                  মজুদ: {bn(prod.stockAvailable)} পিস
                </div>
              </div>

              {/* Product Info */}
              <div className="p-4 space-y-2.5">
                <div>
                  <h3 className="font-bold text-base text-stone-900 group-hover:text-amber-800 transition-colors line-clamp-1">
                    {prod.titleBn}
                  </h3>
                  <p className="text-xs text-stone-500 font-sans line-clamp-1">{prod.titleEn}</p>
                </div>

                {/* Artisan & District Info */}
                <div className="flex items-center justify-between text-xs text-stone-600 pt-0.5">
                  <span className="flex items-center gap-1 font-medium text-stone-800">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    {prod.artisanNameBn}
                  </span>
                  <span className="flex items-center gap-1 text-stone-500">
                    <MapPin className="w-3 h-3 text-stone-400" />
                    {prod.artisanDistrictBn}
                  </span>
                </div>

                {/* Price and Production Lead time */}
                <div className="pt-2 border-t border-stone-100 flex items-baseline justify-between">
                  <div>
                    <span className="text-[10px] text-stone-500 block uppercase font-medium">পাইকারি দর</span>
                    <span className="text-xl font-bold text-amber-950 font-serif">
                      ৳{prod.pricePerUnit.toLocaleString('bn-BD')}
                    </span>
                    <span className="text-[11px] text-stone-500 ml-1">/ পিস</span>
                  </div>

                  <div className="text-right text-[11px] text-stone-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-800" />
                    <span>{bn(prod.productionDays)} দিন সময়</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Action */}
            <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-900 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                অর্ডার ও হিসাব দেখুন
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
              <span className="text-[11px] text-stone-400">৫০% অগ্রিম চুক্তি</span>
            </div>
          </div>
        ))}
      </div>

      {/* Selected Product Detail Modal */}
      {selectedProduct && (
        <ProductDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
        />
      )}
    </div>
  );
};

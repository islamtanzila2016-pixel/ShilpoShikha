import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ApprovalStatus, Product } from '../../types';
import {
  ApiCategory,
  ApiProduct,
  WHOLESALE_MIN_QUANTITY,
  api,
  bn,
  calculatePrice,
  errorText,
  labourFromHours,
  taka,
  toProduct,
  translateMessage,
} from '../../services/api';
import { SignInPrompt } from '../common/SignInPrompt';
import {
  ShieldCheck,
  Award,
  Plus,
  Package,
  MapPin,
  CheckCircle2,
  AlertCircle,
  X,
  Edit,
  Send,
  Trash2,
  ImagePlus,
  Boxes,
  LoaderCircle,
  Lock,
  Calculator,
  ExternalLink,
  Clock,
} from 'lucide-react';

const LEVELS = [
  { value: 'Beginner', bn: 'প্রাথমিক' },
  { value: 'Intermediate', bn: 'মধ্যম' },
  { value: 'Expert', bn: 'দক্ষ' },
] as const;
const levelBn = (value: string) => LEVELS.find((level) => level.value === value)?.bn || value;

const STATUS_BADGE: Record<ApprovalStatus, { bn: string; className: string }> = {
  Draft: { bn: 'খসড়া', className: 'bg-stone-600 text-white' },
  Pending: { bn: 'অনুমোদনের অপেক্ষায়', className: 'bg-amber-500 text-amber-950' },
  Approved: { bn: 'বাজারে সক্রিয়', className: 'bg-emerald-700 text-white' },
  Rejected: { bn: 'ফেরত দেওয়া হয়েছে', className: 'bg-red-700 text-white' },
};

const field = 'w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl';

const ErrorNote: React.FC<{ message: string | null }> = ({ message }) =>
  message ? (
    <div role="alert" className="flex items-start gap-2 text-[11px] text-red-800 bg-red-50 p-2.5 rounded-xl border border-red-200">
      <AlertCircle className="w-4 h-4 shrink-0" />
      <span>{message}</span>
    </div>
  ) : null;

const ModalShell: React.FC<{ title: string; icon?: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({ title, icon, onClose, children, wide }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
    <div role="dialog" aria-modal="true" aria-label={title} className={`bg-white rounded-3xl border border-stone-200 shadow-2xl ${wide ? 'max-w-2xl' : 'max-w-lg'} w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200`}>
      <div className="bg-stone-900 text-white p-4 flex items-center justify-between border-b border-stone-800">
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
          {icon}
          <span>{title}</span>
        </div>
        <button onClick={onClose} aria-label="বন্ধ করুন" className="p-1 rounded-full hover:bg-stone-800 text-stone-400">
          <X className="w-5 h-5" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

// ------------------------------------------------------------- product form

interface ProductForm {
  titleBn: string;
  titleEn: string;
  categorySlug: string;
  description: string;
  materials: string;
  dimensions: string;
  stock: string;
  capacity: string;
  moq: string;
  productionDays: string;
  materialCost: string;
  labourHours: string;
  hourlyWage: string;
  overheadCost: string;
  packagingCost: string;
  profitPercent: string;
  priceMode: 'suggested' | 'custom';
  customPrice: string;
}

const EMPTY_FORM: ProductForm = {
  titleBn: '',
  titleEn: '',
  categorySlug: 'nakshi_kantha',
  description: '',
  materials: '',
  dimensions: '',
  stock: '0',
  capacity: '',
  moq: String(WHOLESALE_MIN_QUANTITY),
  productionDays: '10',
  materialCost: '',
  labourHours: '',
  hourlyWage: '100',
  overheadCost: '',
  packagingCost: '',
  profitPercent: '20',
  priceMode: 'suggested',
  customPrice: '',
};

function formFromProduct(product: Product): ProductForm {
  const pricing = product.pricing;
  const wage = pricing?.hourlyWage ?? 100;
  const hours = pricing?.labourHours ?? (pricing ? pricing.labourCost / wage : 0);
  return {
    titleBn: product.titleBn,
    titleEn: product.titleEn,
    categorySlug: product.categoryId,
    description: product.descriptionBn,
    materials: product.materialText || product.materialsBn.join(', '),
    dimensions: product.dimensions,
    stock: String(product.stockAvailable),
    capacity: String(product.productionCapacity ?? 0),
    moq: String(product.moq),
    productionDays: String(product.productionDays),
    materialCost: String(pricing?.materialCost ?? ''),
    labourHours: String(Number(hours.toFixed(2))),
    hourlyWage: String(wage),
    overheadCost: String(pricing?.overheadCost ?? ''),
    packagingCost: String(pricing?.packagingCost ?? ''),
    profitPercent: String(pricing?.profitPercent ?? 20),
    priceMode: pricing && product.pricePerUnit !== pricing.suggestedPrice ? 'custom' : 'suggested',
    customPrice: String(product.pricePerUnit),
  };
}

const ProductFormModal: React.FC<{
  product: Product | null;
  initial: ProductForm;
  categories: ApiCategory[];
  onClose: () => void;
  onSaved: (saved: Product, created: boolean) => void;
}> = ({ product, initial, categories, onClose, onSaved }) => {
  const [form, setForm] = useState<ProductForm>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof ProductForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const num = (value: string) => Number(value) || 0;

  const labour = labourFromHours(num(form.labourHours), num(form.hourlyWage));
  const price = calculatePrice({ material: num(form.materialCost), labour, overhead: num(form.overheadCost), packaging: num(form.packagingCost), profitPercent: num(form.profitPercent) });
  const unitPrice = form.priceMode === 'custom' ? num(form.customPrice) : price.suggestedPrice;
  const moq = num(form.moq);
  const supply = num(form.stock) + num(form.capacity);
  const category = categories.find((item) => item.slug === form.categorySlug);

  const problems = [
    !category && 'একটি হস্তশিল্প বিভাগ নির্বাচন করুন।',
    form.description.trim().length > 0 && form.description.trim().length < 20 && 'বিবরণ কমপক্ষে ২০ অক্ষরের হতে হবে।',
    moq < WHOLESALE_MIN_QUANTITY && `সর্বনিম্ন অর্ডার (MOQ) কমপক্ষে ${bn(WHOLESALE_MIN_QUANTITY)} পিস হতে হবে।`,
    form.capacity !== '' && supply < moq && 'মজুদ ও মাসিক উৎপাদন ক্ষমতা মিলিয়ে সর্বনিম্ন অর্ডার (MOQ) পূরণ করতে হবে।',
    (['materialCost', 'labourHours', 'hourlyWage', 'overheadCost', 'packagingCost', 'stock', 'capacity'] as const).some((key) => num(form[key]) < 0) &&
      'খরচ, সময়, মজুদ বা উৎপাদন ক্ষমতা ঋণাত্মক (মাইনাস) হতে পারে না।',
    form.materialCost !== '' && price.unitCost <= 0 && 'অন্তত একটি উৎপাদন খরচ লিখুন।',
    (num(form.profitPercent) < 0 || num(form.profitPercent) > 500) && 'মুনাফা ০% থেকে ৫০০%-এর মধ্যে হতে হবে।',
    form.priceMode === 'custom' && form.customPrice !== '' && unitPrice < price.unitCost && 'পাইকারি দাম উৎপাদন খরচের চেয়ে কম হতে পারে না।',
  ].filter(Boolean) as string[];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problems.length || !category) return;
    setBusy(true);
    setError(null);
    const body = {
      name: form.titleBn.trim(),
      name_en: form.titleEn.trim(),
      category_id: category.id,
      description: form.description.trim(),
      material: form.materials.trim(),
      dimensions: form.dimensions.trim(),
      production_days: num(form.productionDays) || 1,
      available_stock: num(form.stock),
      production_capacity: num(form.capacity),
      min_order_quantity: moq,
      pricing: {
        material_cost: num(form.materialCost),
        labour_hours: num(form.labourHours),
        hourly_wage: num(form.hourlyWage),
        overhead_cost: num(form.overheadCost),
        packaging_cost: num(form.packagingCost),
        profit_percent: num(form.profitPercent),
      },
      unit_price: form.priceMode === 'custom' ? unitPrice : null,
    };
    try {
      const saved = await api<ApiProduct>(product ? `/api/artisan/products/${product.backendId}` : '/api/artisan/products', {
        method: product ? 'PUT' : 'POST',
        body,
      });
      onSaved(toProduct(saved), !product);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const costInput = (key: keyof ProductForm, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="space-y-1 block">
      <span className="font-bold text-stone-800">{label}</span>
      <input type="number" min="0" required value={form[key]} onChange={set(key)} className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl" {...extra} />
    </label>
  );

  return (
    <ModalShell title={product ? 'পাইকারি পণ্য সম্পাদনা' : 'নতুন পাইকারি পণ্য তালিকাভুক্তি'} icon={product ? <Edit className="w-4 h-4" /> : <Plus className="w-4 h-4" />} onClose={onClose} wide>
      <form onSubmit={submit} className="p-5 space-y-3.5 text-xs max-h-[75vh] overflow-y-auto">
        {product?.approvalStatus === 'Approved' && (
          <p className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-950 text-[11px]">
            পণ্যটি এখন বাজারে আছে। বিবরণ, দাম বা ছবি বদলালে অ্যাডমিনের পুনরায় অনুমোদন না পাওয়া পর্যন্ত এটি বাজার থেকে সরে থাকবে। শুধু মজুদ বদলাতে “মজুদ” বোতাম ব্যবহার করুন।
          </p>
        )}

        <label className="space-y-1 block">
          <span className="font-bold text-stone-800">পণ্যের নাম (বাংলায়):</span>
          <input type="text" required minLength={2} maxLength={160} placeholder="যেমন: হস্তনির্মিত পদ্ম মোটিফ নকশি কাঁথা..." value={form.titleBn} onChange={set('titleBn')} className={field} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">Product name (English):</span>
            <input type="text" maxLength={160} value={form.titleEn} onChange={set('titleEn')} className={field} placeholder="Optional" />
          </label>
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">হস্তশিল্প বিভাগ:</span>
            <select value={form.categorySlug} onChange={set('categorySlug')} className={field}>
              {categories.filter((item) => item.slug).map((item) => (
                <option key={item.id} value={item.slug as string}>
                  {item.name_bn}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {costInput('moq', 'MOQ (সর্বনিম্ন):', { min: WHOLESALE_MIN_QUANTITY })}
          {costInput('stock', 'প্রস্তুত মজুদ:')}
          {costInput('capacity', 'মাসিক উৎপাদন:', { placeholder: 'পিস / মাস' })}
          {costInput('productionDays', 'উৎপাদন দিন:', { min: 1, max: 365 })}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">পরিমাপ / সাইজ:</span>
            <input type="text" maxLength={120} value={form.dimensions} onChange={set('dimensions')} className={field} placeholder="যেমন: ৭ ফুট × ৫ ফুট" />
          </label>
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">কাঁচামাল:</span>
            <input type="text" required minLength={2} maxLength={200} value={form.materials} onChange={set('materials')} className={field} placeholder="সুতি মার্কিন কাপড়, রঙিন সুতা" />
          </label>
        </div>

        <label className="space-y-1 block">
          <span className="font-bold text-stone-800">পণ্যের বিবরণ (কমপক্ষে ২০ অক্ষর):</span>
          <textarea rows={3} required minLength={20} maxLength={3000} value={form.description} onChange={set('description')} placeholder="পণ্যটির বিশেষত্ব, রঙ, ফিনিশিং ও যত্নের নিয়ম বর্ণনা করুন..." className={field} />
        </label>

        {/* Cost-based fair price (same rule as the calculator and the API) */}
        <fieldset className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
          <legend className="px-1 font-bold text-amber-900 flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" />
            ন্যায্য মূল্য হিসাব (প্রতি পিস)
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {costInput('materialCost', 'কাঁচামাল (৳):')}
            {costInput('labourHours', 'শ্রমের সময় (ঘণ্টা):', { step: 'any' })}
            {costInput('hourlyWage', 'ঘণ্টাপ্রতি মজুরি (৳):')}
            {costInput('overheadCost', 'ওভারহেড (৳):')}
            {costInput('packagingCost', 'প্যাকেজিং (৳):')}
            {costInput('profitPercent', 'মুনাফা (%):', { max: 500 })}
          </div>
          <div className="bg-white p-3 rounded-xl border border-amber-200 space-y-1" aria-live="polite">
            <div className="flex justify-between text-stone-600"><span>শ্রম খরচ ({bn(num(form.labourHours))} ঘণ্টা × {taka(num(form.hourlyWage))})</span><span>{taka(labour)}</span></div>
            <div className="flex justify-between text-stone-600"><span>মোট উৎপাদন খরচ</span><span className="font-semibold">{taka(price.unitCost)}</span></div>
            <div className="flex justify-between text-stone-600"><span>মুনাফা ({bn(num(form.profitPercent))}%)</span><span>{taka(price.profitAmount)}</span></div>
            <div className="flex justify-between border-t border-stone-100 pt-1.5 text-sm font-bold text-amber-950"><span>প্রস্তাবিত দাম / পিস</span><span className="font-serif">{taka(price.suggestedPrice)}</span></div>
          </div>
          <div className="space-y-1.5">
            <label className="flex items-center gap-2">
              <input type="radio" name="price-mode" checked={form.priceMode === 'suggested'} onChange={() => setForm((prev) => ({ ...prev, priceMode: 'suggested' }))} className="accent-amber-800" />
              প্রস্তাবিত দাম ব্যবহার করুন ({taka(price.suggestedPrice)})
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="price-mode" checked={form.priceMode === 'custom'} onChange={() => setForm((prev) => ({ ...prev, priceMode: 'custom' }))} className="accent-amber-800" />
              নিজে দাম নির্ধারণ করুন
            </label>
            {form.priceMode === 'custom' && (
              <input type="number" required min={Math.max(1, price.unitCost)} aria-label="নিজের পাইকারি দাম (৳)" value={form.customPrice} onChange={set('customPrice')} className={field} placeholder="৳ প্রতি পিস" />
            )}
          </div>
          {unitPrice > 0 && moq >= WHOLESALE_MIN_QUANTITY && (
            <p className="text-[11px] text-stone-500">
              সর্বনিম্ন অর্ডারের মূল্য: {bn(moq)} × {taka(unitPrice)} = <strong className="text-stone-800">{taka(moq * unitPrice)}</strong>
            </p>
          )}
        </fieldset>

        {problems.map((problem) => (
          <ErrorNote key={problem} message={problem} />
        ))}
        <ErrorNote message={error} />

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">
            বাতিল
          </button>
          <button type="submit" disabled={busy || problems.length > 0} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 disabled:opacity-50 text-white font-bold rounded-xl flex items-center gap-1.5">
            {busy && <LoaderCircle className="w-4 h-4 animate-spin" />}
            {product ? 'পরিবর্তন সংরক্ষণ করুন' : 'খসড়া সংরক্ষণ করুন'}
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

// ------------------------------------------------------------ photo manager

const PhotoModal: React.FC<{ product: Product; onClose: () => void; onChanged: (updated: Product) => void }> = ({ product, onClose, onChanged }) => {
  const [current, setCurrent] = useState(product);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const images = current.images || [];

  const run = async (action: () => Promise<ApiProduct>) => {
    setBusy(true);
    setError(null);
    try {
      const updated = toProduct(await action());
      setCurrent(updated);
      onChanged(updated);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    for (const file of files) {
      const body = new FormData();
      body.append('file', file);
      await run(() => api<ApiProduct>(`/api/artisan/products/${current.backendId}/images`, { method: 'POST', body }));
    }
  };

  return (
    <ModalShell title="পণ্যের ছবি" icon={<ImagePlus className="w-4 h-4" />} onClose={onClose}>
      <div className="p-5 space-y-4 text-xs">
        <p className="text-stone-600">
          <strong className="text-stone-900">{current.titleBn}</strong> · {bn(images.length)}/৬টি ছবি। প্রধান ছবিটি বাজারে প্রথমে দেখাবে। অনুমোদনের জন্য জমা দিতে অন্তত একটি ছবি লাগবে।
        </p>
        {(product.approvalStatus === 'Approved' || product.approvalStatus === 'Pending') && (
          <p className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-950 text-[11px]">ছবি বদলালে পণ্যটি আবার অ্যাডমিনের পর্যালোচনায় যাবে।</p>
        )}
        <div className="grid grid-cols-3 gap-2">
          {images.map((image) => (
            <div key={image.id} className={`relative rounded-xl overflow-hidden border-2 ${image.isPrimary ? 'border-amber-700' : 'border-stone-200'}`}>
              <img src={image.url} alt="" className="w-full aspect-square object-cover" />
              {image.isPrimary ? (
                <span className="absolute left-1 top-1 bg-amber-700 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">প্রধান</span>
              ) : (
                <button disabled={busy} onClick={() => run(() => api<ApiProduct>(`/api/artisan/products/${current.backendId}/images/${image.id}/primary`, { method: 'PATCH' }))} className="absolute left-1 top-1 bg-white/90 text-stone-800 text-[9px] font-bold px-1.5 py-0.5 rounded">
                  প্রধান করুন
                </button>
              )}
              <button disabled={busy} aria-label="ছবি মুছুন" onClick={() => run(() => api<ApiProduct>(`/api/artisan/products/${current.backendId}/images/${image.id}`, { method: 'DELETE' }))} className="absolute right-1 top-1 bg-white/90 text-red-700 p-1 rounded">
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          {images.length < 6 && (
            <label className={`aspect-square rounded-xl border-2 border-dashed border-stone-300 flex flex-col items-center justify-center gap-1 text-stone-500 cursor-pointer hover:border-amber-700 hover:text-amber-900 ${busy ? 'opacity-60 pointer-events-none' : ''}`}>
              {busy ? <LoaderCircle className="w-5 h-5 animate-spin" /> : <ImagePlus className="w-5 h-5" />}
              <span className="text-[10px] font-semibold">ছবি যোগ করুন</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={upload} />
            </label>
          )}
        </div>
        <p className="text-[10px] text-stone-500">JPG, PNG বা WebP; প্রতিটি সর্বোচ্চ ৫ এমবি। দিনের আলোয় পরিষ্কার পটভূমিতে তোলা ছবি ক্রেতাদের বেশি আস্থা দেয়।</p>
        <ErrorNote message={error} />
        <div className="flex justify-end">
          <button onClick={onClose} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 text-white font-bold rounded-xl">
            সম্পন্ন
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

// ---------------------------------------------------------------- inventory

const InventoryModal: React.FC<{ product: Product; onClose: () => void; onSaved: (updated: Product) => void }> = ({ product, onClose, onSaved }) => {
  const [stock, setStock] = useState(String(product.stockAvailable));
  const [capacity, setCapacity] = useState(String(product.productionCapacity ?? 0));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const short = (Number(stock) || 0) + (Number(capacity) || 0) < product.moq;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const updated = await api<ApiProduct>(`/api/artisan/products/${product.backendId}/inventory`, {
        method: 'PATCH',
        body: { available_stock: Number(stock) || 0, production_capacity: Number(capacity) || 0 },
      });
      onSaved(toProduct(updated));
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="মজুদ ও উৎপাদন ক্ষমতা" icon={<Boxes className="w-4 h-4" />} onClose={onClose}>
      <form onSubmit={submit} className="p-5 space-y-3.5 text-xs">
        <p className="text-stone-600">{product.titleBn} · মজুদ বদলালে পণ্যটি বাজার থেকে সরবে না।</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">প্রস্তুত মজুদ (পিস):</span>
            <input type="number" min="0" required value={stock} onChange={(e) => setStock(e.target.value)} className={field} />
          </label>
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">মাসিক উৎপাদন (পিস):</span>
            <input type="number" min="0" required value={capacity} onChange={(e) => setCapacity(e.target.value)} className={field} />
          </label>
        </div>
        {short && (
          <p className="p-2.5 bg-amber-50 rounded-xl border border-amber-200 text-amber-950 text-[11px]">
            মজুদ ও উৎপাদন ক্ষমতা সর্বনিম্ন অর্ডারের ({bn(product.moq)} পিস) কম হলে ক্রেতারা অর্ডার দিতে পারবেন না।
          </p>
        )}
        <ErrorNote message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">
            বাতিল
          </button>
          <button type="submit" disabled={busy} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 disabled:opacity-60 text-white font-bold rounded-xl">
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

// -------------------------------------------------------------- certificate

const CertificateModal: React.FC<{ onClose: () => void; onSaved: () => void }> = ({ onClose, onSaved }) => {
  const [title, setTitle] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issuedOn, setIssuedOn] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body = new FormData();
    body.append('title', title.trim());
    body.append('issuer', issuer.trim());
    body.append('issued_on', issuedOn);
    if (file) body.append('file', file);
    try {
      await api('/api/artisan/certificates', { method: 'POST', body });
      onSaved();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="প্রশিক্ষণ বা দক্ষতার সনদ যোগ করুন" icon={<Award className="w-4 h-4" />} onClose={onClose}>
      <form onSubmit={submit} className="p-5 space-y-3.5 text-xs">
        <label className="space-y-1 block">
          <span className="font-bold text-stone-800">সনদের নাম:</span>
          <input type="text" required minLength={2} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} className={field} placeholder="যেমন: বিসিক নকশি কাঁথা প্রশিক্ষণ" />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">প্রদানকারী প্রতিষ্ঠান:</span>
            <input type="text" required minLength={2} maxLength={160} value={issuer} onChange={(e) => setIssuer(e.target.value)} className={field} />
          </label>
          <label className="space-y-1 block">
            <span className="font-bold text-stone-800">ইস্যুর তারিখ (ঐচ্ছিক):</span>
            <input type="date" max={today} value={issuedOn} onChange={(e) => setIssuedOn(e.target.value)} className={field} />
          </label>
        </div>
        <label className="space-y-1 block">
          <span className="font-bold text-stone-800">সনদের ছবি বা PDF (ঐচ্ছিক, সর্বোচ্চ ৫ এমবি):</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-xs text-stone-600 file:mr-3 file:rounded-lg file:border-0 file:bg-amber-50 file:px-3 file:py-2 file:font-semibold file:text-amber-900" />
        </label>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">
            বাতিল
          </button>
          <button type="submit" disabled={busy} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 disabled:opacity-60 text-white font-bold rounded-xl">
            সনদ যোগ করুন
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

// ---------------------------------------------------------------- the portal

type Modal =
  | { type: 'product'; product: Product | null; initial: ProductForm }
  | { type: 'photos'; product: Product }
  | { type: 'inventory'; product: Product }
  | { type: 'certificate' }
  | { type: 'activation' }
  | null;

export const ArtisanPortal: React.FC = () => {
  const {
    currentUser,
    isSignedIn,
    artisanWorkspace,
    refreshWorkspace,
    refreshCatalogue,
    certificates,
    setActiveCertificate,
    setActiveTab,
    setIsAuthModalOpen,
    pricingDraft,
    setPricingDraft,
    addNotification,
  } = useApp();

  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [activationMessage, setActivationMessage] = useState('');

  // Profile edit fields
  const profile = artisanWorkspace?.profile || null;
  const [profileForm, setProfileForm] = useState({ display_name: '', craft_specialty: '', district: '', years_experience: '0', phone: '', capacity_note: '', bio: '' });
  const [skillName, setSkillName] = useState('');
  const [skillLevel, setSkillLevel] = useState<'Beginner' | 'Intermediate' | 'Expert'>('Beginner');

  const canSell = Boolean(artisanWorkspace?.can_sell);
  const sellerStatus = profile?.seller_status || 'Not requested';
  const eligible = currentUser.role === 'learner' || currentUser.role === 'artisan';

  const loadProducts = useCallback(async () => {
    setMyProducts((await api<ApiProduct[]>('/api/artisan/products')).map(toProduct));
  }, []);

  useEffect(() => {
    if (!isSignedIn || !eligible) return;
    Promise.all([api<ApiCategory[]>('/api/categories').then(setCategories), loadProducts(), refreshWorkspace()]).catch((err) => setError(errorText(err)));
  }, [isSignedIn, eligible, loadProducts, refreshWorkspace]);

  useEffect(() => {
    setProfileForm({
      display_name: profile?.display_name || currentUser.banglaName || '',
      craft_specialty: profile?.craft_specialty || '',
      district: profile?.district || currentUser.district || '',
      years_experience: String(profile?.years_experience ?? 0),
      phone: profile?.phone || currentUser.phone || '',
      capacity_note: profile?.capacity_note || '',
      bio: profile?.bio || '',
    });
    if (artisanWorkspace && !profile) setIsEditProfileOpen(true);
  }, [profile, artisanWorkspace, currentUser.banglaName, currentUser.district, currentUser.phone]);

  // Arriving from the fair-price calculator: open a new product with those costs.
  useEffect(() => {
    if (!pricingDraft || !canSell || categories.length === 0) return;
    setModal({
      type: 'product',
      product: null,
      initial: {
        ...EMPTY_FORM,
        categorySlug: pricingDraft.categoryId,
        materialCost: String(pricingDraft.materialCost),
        labourHours: String(pricingDraft.labourHours),
        hourlyWage: String(pricingDraft.hourlyWage),
        overheadCost: String(pricingDraft.overheadCost),
        packagingCost: String(pricingDraft.packagingCost),
        profitPercent: String(pricingDraft.profitPercent),
      },
    });
    setPricingDraft(null);
  }, [pricingDraft, canSell, categories.length, setPricingDraft]);

  const run = async (action: () => Promise<unknown>, success?: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      if (success) setNotice(success);
      return true;
    } catch (err) {
      setError(errorText(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!isSignedIn) {
    return (
      <div className="space-y-6 pb-16 max-w-5xl mx-auto">
        <SignInPrompt
          title="কারুশিল্পী প্রোফাইল দেখতে সাইন ইন করুন"
          message="শিক্ষানবিশ হিসেবে প্রোফাইল তৈরি করুন, দক্ষতা ও সনদ যোগ করুন, বিক্রেতা হিসেবে আবেদন করুন এবং অনুমোদনের পর পাইকারি বাজারে পণ্য তালিকাভুক্ত করুন।"
        />
      </div>
    );
  }

  // Buyers (and admins) have an account card, not an artisan workspace.
  if (!eligible) {
    return (
      <div className="space-y-6 pb-16 max-w-3xl mx-auto">
        <div className="bg-white rounded-3xl border border-stone-200 p-6 shadow-sm space-y-3 text-xs">
          <h1 className="text-xl font-bold text-stone-900">{currentUser.banglaName}</h1>
          <p className="text-stone-600">{currentUser.email} · {currentUser.phone || 'ফোন নম্বর নেই'}</p>
          <p className="flex items-center gap-1 text-stone-600">
            <MapPin className="w-3.5 h-3.5 text-stone-400" />
            {[currentUser.upazila, currentUser.district].filter(Boolean).join(', ') || 'ঠিকানা যোগ করা হয়নি'}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button onClick={() => setIsAuthModalOpen(true)} className="px-4 py-2 bg-stone-100 hover:bg-stone-200 rounded-xl font-semibold">প্রোফাইল সম্পাদন</button>
            <button onClick={() => setActiveTab('market')} className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl font-bold">পাইকারি বাজার</button>
            <button onClick={() => setActiveTab('orders')} className="px-4 py-2 bg-stone-100 hover:bg-stone-200 rounded-xl font-semibold">আমার অর্ডার</button>
          </div>
        </div>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(
      () =>
        api('/api/artisan/profile', {
          method: 'PUT',
          body: { ...profileForm, years_experience: Number(profileForm.years_experience) || 0 },
        }).then(refreshWorkspace),
      profile ? 'প্রোফাইল হালনাগাদ হয়েছে।' : 'কারুশিল্পী প্রোফাইল তৈরি হয়েছে।'
    );
    if (ok) setIsEditProfileOpen(false);
  };

  const addSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (skillName.trim().length < 2) return;
    const ok = await run(() => api('/api/artisan/skills', { method: 'POST', body: { name: skillName.trim(), level: skillLevel } }).then(refreshWorkspace));
    if (ok) setSkillName('');
  };

  const requestActivation = async () => {
    const ok = await run(
      () => api('/api/artisan/activation', { method: 'POST', body: { message: activationMessage.trim() } }).then(refreshWorkspace),
      'বিক্রেতা হিসেবে আবেদন জমা হয়েছে। অ্যাডমিন পর্যালোচনা করবেন।'
    );
    if (ok) {
      setModal(null);
      setActivationMessage('');
      addNotification('বিক্রেতা আবেদন জমা হয়েছে 📝', 'অ্যাডমিন আপনার প্রোফাইল, দক্ষতা ও সনদ দেখে আবেদনটি পর্যালোচনা করবেন।', 'artisan');
    }
  };

  const courseCertificates = certificates.filter((cert) => currentUser.certificates.includes(cert.certificateNumber));
  const profileCertificates = profile?.certificates || [];
  const addCourseCertificate = (certNo: string, courseTitle: string) =>
    run(() => {
      const body = new FormData();
      body.append('title', `${courseTitle} (${certNo})`.slice(0, 160));
      body.append('issuer', 'শিল্পশিখা (ShilpoShikha)');
      return api('/api/artisan/certificates', { method: 'POST', body }).then(refreshWorkspace);
    }, 'সনদটি আপনার কারুশিল্পী প্রোফাইলে যোগ হয়েছে।');

  const steps = [
    { label: 'কারুশিল্পী প্রোফাইল তৈরি', done: Boolean(profile) },
    { label: 'অন্তত একটি দক্ষতা যোগ', done: Boolean(profile?.skills.length) },
    { label: 'বিক্রেতা হিসেবে আবেদন', done: sellerStatus === 'Pending' || sellerStatus === 'Active' },
    { label: 'অ্যাডমিন অনুমোদন', done: sellerStatus === 'Active' },
    { label: 'প্রথম পণ্য বাজারে', done: myProducts.some((p) => p.approvalStatus === 'Approved') },
  ];
  const nextStep = steps.findIndex((step) => !step.done);
  const canApply = Boolean(profile) && (artisanWorkspace?.missing.length || 0) === 0 && (sellerStatus === 'Not requested' || sellerStatus === 'Rejected');

  const badge =
    sellerStatus === 'Active'
      ? { text: 'যাচাইকৃত কারুশিল্পী (Verified Seller)', className: 'bg-emerald-600/90' }
      : sellerStatus === 'Pending'
      ? { text: 'বিক্রেতা আবেদন পর্যালোচনাধীন', className: 'bg-amber-500/90 text-amber-950' }
      : sellerStatus === 'Rejected'
      ? { text: 'বিক্রেতা আবেদন ফেরত', className: 'bg-red-600/90' }
      : { text: currentUser.role === 'artisan' ? 'কারুশিল্পী (বিক্রয় সক্রিয় নয়)' : 'শিক্ষানবিশ', className: 'bg-stone-600/90' };

  return (
    <div className="space-y-6 pb-16 max-w-5xl mx-auto">
      {(error || notice) && (
        <div role={error ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 text-xs p-3 rounded-2xl border ${error ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
          <span className="flex items-center gap-2">{error ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}{error || notice}</span>
          <button aria-label="বার্তা বন্ধ করুন" onClick={() => { setError(null); setNotice(null); }}><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Artisan Profile Card */}
      <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
        <div className="h-32 bg-gradient-to-r from-amber-800 via-amber-900 to-stone-900 relative">
          <div className="absolute top-3 right-3 flex items-center gap-2">
            <span className={`${badge.className} text-white text-[11px] font-bold px-3 py-1 rounded-full flex items-center gap-1 shadow-sm`}>
              <ShieldCheck className="w-3.5 h-3.5" />
              {badge.text}
            </span>
          </div>
        </div>

        <div className="p-5 sm:p-7 relative pt-0 -mt-12 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-end gap-3 sm:gap-4 min-w-0">
            <div className="w-24 h-24 rounded-3xl bg-amber-100 border-4 border-white shadow-md flex items-center justify-center text-3xl font-bold text-amber-900 shrink-0">
              {(profile?.display_name || currentUser.banglaName || 'শি').charAt(0)}
            </div>
            <div className="space-y-1 min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 break-words">{profile?.display_name || currentUser.banglaName}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-stone-400" />
                  {profile?.district || [currentUser.upazila, currentUser.district].filter(Boolean).join(', ') || 'জেলা যোগ করুন'}
                </span>
                {currentUser.joinedDate && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>যোগদান: {currentUser.joinedDate}</span>
                  </>
                )}
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="basis-full sm:basis-auto text-amber-800 font-semibold">NID (ডেমো): {currentUser.nidStatus === 'verified' ? 'যাচাইকৃত ✓' : 'যাচাই হয়নি'}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
            <button onClick={() => setIsEditProfileOpen(!isEditProfileOpen)} className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors">
              <Edit className="w-3.5 h-3.5" />
              <span>{profile ? 'প্রোফাইল সম্পাদন' : 'প্রোফাইল তৈরি করুন'}</span>
            </button>
            {canSell && (
              <button onClick={() => setModal({ type: 'product', product: null, initial: EMPTY_FORM })} className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm active:scale-95">
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন পাইকারি পণ্য</span>
              </button>
            )}
          </div>
        </div>

        {/* Profile form (saved to the API) */}
        {isEditProfileOpen && (
          <form onSubmit={saveProfile} className="p-5 bg-amber-50/70 border-t border-amber-200 text-xs space-y-3 animate-in fade-in">
            <h3 className="font-bold text-stone-900">{profile ? 'প্রোফাইল তথ্য ও উৎপাদন ক্ষমতা হালনাগাদ:' : 'কারুশিল্পী প্রোফাইল তৈরি করুন (ক্রেতারা পণ্যের সঙ্গে এটি দেখবেন):'}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="font-bold text-stone-700">প্রোফাইলে দেখানো নাম / সমবায়:</span>
                <input required minLength={2} maxLength={120} value={profileForm.display_name} onChange={(e) => setProfileForm({ ...profileForm, display_name: e.target.value })} className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
              </label>
              <label className="space-y-1 block">
                <span className="font-bold text-stone-700">প্রধান হস্তশিল্প:</span>
                <input required minLength={2} maxLength={120} value={profileForm.craft_specialty} onChange={(e) => setProfileForm({ ...profileForm, craft_specialty: e.target.value })} placeholder="যেমন: নকশি কাঁথা ও পাট" className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
              </label>
              <label className="space-y-1 block">
                <span className="font-bold text-stone-700">জেলা:</span>
                <input required minLength={2} maxLength={80} value={profileForm.district} onChange={(e) => setProfileForm({ ...profileForm, district: e.target.value })} className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-700">অভিজ্ঞতা (বছর):</span>
                  <input type="number" min="0" max="80" value={profileForm.years_experience} onChange={(e) => setProfileForm({ ...profileForm, years_experience: e.target.value })} className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
                </label>
                <label className="space-y-1 block">
                  <span className="font-bold text-stone-700">ফোন (শুধু অ্যাডমিন দেখেন):</span>
                  <input type="tel" maxLength={40} value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
                </label>
              </div>
              <label className="space-y-1 block">
                <span className="font-bold text-stone-700">জীবনী ও সমবায় বিবরণ:</span>
                <textarea rows={2} maxLength={1000} value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
              </label>
              <label className="space-y-1 block">
                <span className="font-bold text-stone-700">মাসিক উৎপাদন ক্ষমতা (বিবরণ):</span>
                <input maxLength={120} value={profileForm.capacity_note} onChange={(e) => setProfileForm({ ...profileForm, capacity_note: e.target.value })} placeholder="যেমন: ৫০০ পিস / মাস (পাইকারি)" className="w-full p-2 bg-white border border-stone-200 rounded-xl" />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              {profile && (
                <button type="button" onClick={() => setIsEditProfileOpen(false)} className="px-3 py-1.5 bg-stone-200 rounded-lg">
                  বাতিল
                </button>
              )}
              <button type="submit" disabled={busy} className="px-4 py-1.5 bg-amber-800 disabled:opacity-60 text-white font-bold rounded-lg">
                সংরক্ষণ করুন
              </button>
            </div>
          </form>
        )}

        {/* Bio, capacity and skills */}
        <div className="p-5 sm:p-7 pt-2 border-t border-stone-100 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-stone-700">
          <div className="md:col-span-2 space-y-1">
            <span className="font-bold text-stone-900 block">কারিগর ও সমবায় পরিচিতি:</span>
            <p className="text-stone-600 leading-relaxed">
              {profile?.bio || (profile ? 'জীবনী যোগ করা হয়নি।' : 'প্রোফাইল তৈরি করলে এখানে আপনার পরিচিতি দেখাবে।')}
            </p>
            {profile && (
              <p className="text-[11px] text-stone-500">
                {profile.craft_specialty} · {bn(profile.years_experience)} বছরের অভিজ্ঞতা
              </p>
            )}
          </div>

          <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 space-y-2">
            <div>
              <span className="text-[10px] text-stone-400 block uppercase font-bold">মাসিক পাইকারি উৎপাদন ক্ষমতা</span>
              <span className="text-base font-bold text-stone-900 font-serif">{profile?.capacity_note || '—'}</span>
            </div>
            <div>
              <span className="text-[10px] text-stone-400 block uppercase font-bold">দক্ষতা</span>
              <div className="flex flex-wrap gap-1 mt-0.5">
                {(profile?.skills || []).map((skill) => (
                  <span key={skill.id} className="bg-white pl-2 pr-1 py-0.5 rounded text-[10px] border border-stone-200 text-stone-700 flex items-center gap-1">
                    {skill.name} · {levelBn(skill.level)}
                    <button aria-label={`${skill.name} মুছুন`} disabled={busy} onClick={() => run(() => api(`/api/artisan/skills/${skill.id}`, { method: 'DELETE' }).then(refreshWorkspace))} className="text-stone-400 hover:text-red-700">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {!profile?.skills.length && <span className="text-[10px] text-stone-400">এখনো কোনো দক্ষতা নেই</span>}
              </div>
              {profile && (
                <form onSubmit={addSkill} className="flex gap-1 mt-2">
                  <input aria-label="দক্ষতার নাম" maxLength={80} value={skillName} onChange={(e) => setSkillName(e.target.value)} placeholder="নতুন দক্ষতা" className="flex-1 min-w-0 p-1.5 bg-white border border-stone-200 rounded-lg text-[11px]" />
                  <select aria-label="দক্ষতার স্তর" value={skillLevel} onChange={(e) => setSkillLevel(e.target.value as typeof skillLevel)} className="p-1.5 bg-white border border-stone-200 rounded-lg text-[11px]">
                    {LEVELS.map((level) => (
                      <option key={level.value} value={level.value}>{level.bn}</option>
                    ))}
                  </select>
                  <button type="submit" aria-label="দক্ষতা যোগ করুন" disabled={busy || skillName.trim().length < 2} className="px-2 bg-amber-800 disabled:opacity-50 text-white rounded-lg">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Learner → seller journey */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-800" />
            <span>শিক্ষানবিশ থেকে বিক্রেতা হওয়ার ধাপ</span>
          </h2>
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs">
          {steps.map((step, index) => (
            <li key={step.label} className={`p-3 rounded-2xl border flex sm:flex-col items-center sm:items-start gap-2 ${step.done ? 'bg-emerald-50 border-emerald-200' : index === nextStep ? 'bg-amber-50 border-amber-300' : 'bg-stone-50 border-stone-200'}`}>
              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${step.done ? 'bg-emerald-700 text-white' : index === nextStep ? 'bg-amber-400 text-amber-950' : 'bg-stone-200 text-stone-500'}`}>
                {step.done ? <CheckCircle2 className="w-3.5 h-3.5" /> : bn(index + 1)}
              </span>
              <span className={step.done ? 'text-emerald-900 font-semibold' : 'text-stone-700'}>{step.label}</span>
            </li>
          ))}
        </ol>
        {artisanWorkspace && artisanWorkspace.missing.length > 0 && (
          <p className="text-[11px] text-stone-600">বাকি: {artisanWorkspace.missing.map(translateMessage).join(' ')}</p>
        )}
        {sellerStatus === 'Rejected' && artisanWorkspace?.activation?.review_note && (
          <p className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-xl p-2.5">
            <strong>অ্যাডমিনের মন্তব্য:</strong> {artisanWorkspace.activation.review_note}
          </p>
        )}
        {sellerStatus === 'Pending' && (
          <p className="text-[11px] text-amber-900 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            আপনার আবেদন অ্যাডমিনের পর্যালোচনায় আছে। এর মধ্যে প্রোফাইল, দক্ষতা ও সনদ হালনাগাদ করতে পারেন।
          </p>
        )}
        {canApply && (
          <button onClick={() => setModal({ type: 'activation' })} className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            <span>{sellerStatus === 'Rejected' ? 'আবার আবেদন করুন' : 'বিক্রেতা হিসেবে আবেদন করুন'}</span>
          </button>
        )}
      </div>

      {/* Certificates: course certificates (learning module) and profile certificates (API) */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-800" />
            <span>সনদপত্র ও প্রশিক্ষণ</span>
          </h2>
          <div className="flex items-center gap-3">
            <button onClick={() => setActiveTab('learn')} className="text-xs text-amber-800 font-semibold hover:underline">নতুন কোর্স করুন</button>
            {profile && (
              <button onClick={() => setModal({ type: 'certificate' })} className="text-xs text-amber-800 font-semibold hover:underline flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" />
                সনদ যোগ করুন
              </button>
            )}
          </div>
        </div>

        {courseCertificates.length > 0 && (
          <div className="space-y-2">
            <p className="text-[11px] font-bold text-stone-500 uppercase">শিল্পশিখা কোর্সের ডিজিটাল সনদ</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {courseCertificates.map((cert) => {
                const onProfile = profileCertificates.some((item) => item.title.includes(cert.certificateNumber));
                return (
                  <div key={cert.id} className="p-4 rounded-2xl border border-amber-200/80 bg-amber-50/40 flex items-center justify-between gap-3">
                    <button onClick={() => setActiveCertificate(cert)} className="space-y-1 text-left">
                      <div className="flex items-center gap-1.5 text-[10px] text-amber-800 font-bold uppercase tracking-wider">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                        <span>সনদ নং: {cert.certificateNumber}</span>
                      </div>
                      <h3 className="font-bold text-stone-900 text-sm hover:text-amber-900">{cert.courseTitleBn}</h3>
                      <div className="text-[11px] text-stone-500">
                        <span>গ্রেড: {cert.gradeBn}</span>
                        <span className="mx-1.5">·</span>
                        <span>{cert.issueDate}</span>
                      </div>
                    </button>
                    {profile && (onProfile ? (
                      <span className="text-[10px] text-emerald-800 font-bold shrink-0">প্রোফাইলে আছে ✓</span>
                    ) : (
                      <button disabled={busy} onClick={() => addCourseCertificate(cert.certificateNumber, cert.courseTitleBn)} className="text-[11px] text-amber-900 font-bold shrink-0 underline">
                        প্রোফাইলে যোগ করুন
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[11px] font-bold text-stone-500 uppercase">ক্রেতা ও অ্যাডমিনকে দেখানো সনদ</p>
          {profileCertificates.length === 0 ? (
            <p className="text-xs text-stone-500">{profile ? 'এখনো কোনো সনদ প্রোফাইলে যোগ করা হয়নি।' : 'প্রোফাইল তৈরি করলে সনদ যোগ করতে পারবেন।'}</p>
          ) : (
            <ul className="divide-y divide-stone-100 text-xs">
              {profileCertificates.map((cert) => (
                <li key={cert.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <p className="font-bold text-stone-900">{cert.title}</p>
                    <p className="text-[11px] text-stone-500">
                      {cert.issuer}
                      {cert.issued_on ? ` · ${new Date(cert.issued_on).toLocaleDateString('bn-BD')}` : ''}
                    </p>
                    {cert.file_url && (
                      <a href={cert.file_url} target="_blank" rel="noreferrer" className="text-[11px] text-amber-800 font-semibold inline-flex items-center gap-1 hover:underline">
                        সনদ দেখুন <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <button aria-label={`${cert.title} মুছুন`} disabled={busy} onClick={() => run(() => api(`/api/artisan/certificates/${cert.id}`, { method: 'DELETE' }).then(refreshWorkspace))} className="p-1.5 text-stone-400 hover:text-red-700">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Artisan Product Portfolio */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-800" />
              <span>কারুশিল্পী পোর্টফোলিও ও পাইকারি ক্যাটালগ ({bn(myProducts.length)}টি পণ্য)</span>
            </h2>
            <p className="text-xs text-stone-500">খসড়া → ছবি যোগ → অনুমোদনের জন্য জমা → অ্যাডমিন অনুমোদন → বাজারে দৃশ্যমান</p>
          </div>
          {canSell && (
            <button onClick={() => setModal({ type: 'product', product: null, initial: EMPTY_FORM })} className="self-start sm:self-auto shrink-0 whitespace-nowrap px-3.5 py-2 bg-amber-800 hover:bg-amber-900 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm">
              <Plus className="w-3.5 h-3.5" />
              <span>পণ্য যোগ করুন</span>
            </button>
          )}
        </div>

        {!canSell && (
          <div className="flex items-start gap-3 text-xs text-stone-600 bg-stone-50 p-4 rounded-2xl border border-stone-200">
            <Lock className="w-4 h-4 text-stone-400 shrink-0 mt-0.5" />
            <p>বিক্রেতা অ্যাকাউন্ট অ্যাডমিন অনুমোদন পেলে এখানে পণ্য যোগ, খরচ থেকে ন্যায্য দাম হিসাব, ছবি আপলোড এবং অনুমোদনের জন্য জমা দিতে পারবেন।</p>
          </div>
        )}
        {canSell && myProducts.length === 0 && (
          <p className="text-xs text-stone-500">এখনো কোনো পণ্য নেই। “পণ্য যোগ করুন” দিয়ে শুরু করুন।</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
          {myProducts.map((p) => {
            const status = p.approvalStatus || 'Draft';
            const editable = status === 'Draft' || status === 'Rejected';
            const photoCount = p.images?.length || 0;
            return (
              <div key={p.id} className="rounded-2xl border border-stone-200 overflow-hidden bg-stone-50 flex flex-col justify-between">
                <div>
                  <div className="h-36 w-full bg-stone-200 overflow-hidden relative">
                    {photoCount ? (
                      <img src={p.imageUrl} alt={p.titleBn} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-stone-500 text-[11px] gap-1">
                        <ImagePlus className="w-6 h-6" />
                        ছবি যোগ করা হয়নি
                      </div>
                    )}
                    <span className="absolute top-2 left-2 bg-stone-900/80 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded">MOQ {bn(p.moq)}</span>
                    <span className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded ${STATUS_BADGE[status].className}`}>{STATUS_BADGE[status].bn}</span>
                  </div>

                  <div className="p-3.5 space-y-1.5">
                    <h4 className="font-bold text-sm text-stone-900 truncate">{p.titleBn}</h4>
                    <div className="flex justify-between items-baseline text-xs">
                      <span className="font-bold text-amber-950 font-serif">{taka(p.pricePerUnit)} / পিস</span>
                      <span className="text-[11px] text-stone-500">মজুদ: {bn(p.stockAvailable)} · মাসে {bn(p.productionCapacity ?? 0)}</span>
                    </div>
                    {p.pricing && (
                      <p className="text-[10px] text-stone-500">
                        খরচ {taka(p.pricing.unitCost)} + {bn(p.pricing.profitPercent)}% মুনাফা · প্রস্তাবিত {taka(p.pricing.suggestedPrice)}
                      </p>
                    )}
                    {status === 'Rejected' && p.reviewNote && (
                      <p className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-lg p-2">
                        <strong>অ্যাডমিন:</strong> {p.reviewNote}
                      </p>
                    )}
                    {status === 'Draft' && photoCount === 0 && <p className="text-[10px] text-stone-500">জমা দেওয়ার আগে অন্তত একটি ছবি যোগ করুন।</p>}
                  </div>
                </div>

                <div className="p-3 pt-0 flex flex-wrap gap-1.5 text-[11px]">
                  <button disabled={busy} onClick={() => setModal({ type: 'product', product: p, initial: formFromProduct(p) })} className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg font-semibold flex items-center gap-1">
                    <Edit className="w-3 h-3" />
                    সম্পাদনা
                  </button>
                  <button disabled={busy} onClick={() => setModal({ type: 'photos', product: p })} className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg font-semibold flex items-center gap-1">
                    <ImagePlus className="w-3 h-3" />
                    ছবি {bn(photoCount)}/৬
                  </button>
                  <button disabled={busy} onClick={() => setModal({ type: 'inventory', product: p })} className="px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg font-semibold flex items-center gap-1">
                    <Boxes className="w-3 h-3" />
                    মজুদ
                  </button>
                  {editable && (
                    <button
                      disabled={busy || photoCount === 0}
                      onClick={() => run(() => api(`/api/artisan/products/${p.backendId}/submit`, { method: 'POST' }).then(loadProducts), 'পণ্যটি অনুমোদনের জন্য জমা হয়েছে।')}
                      className="px-2.5 py-1.5 bg-amber-800 disabled:opacity-50 text-white rounded-lg font-bold flex items-center gap-1"
                    >
                      <Send className="w-3 h-3" />
                      অনুমোদনের জন্য জমা দিন
                    </button>
                  )}
                  {editable && (
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (confirmDelete !== p.backendId) {
                          setConfirmDelete(p.backendId ?? null);
                          return;
                        }
                        setConfirmDelete(null);
                        run(() => api(`/api/artisan/products/${p.backendId}`, { method: 'DELETE' }).then(loadProducts), 'পণ্যটি মুছে ফেলা হয়েছে।');
                      }}
                      className="px-2.5 py-1.5 bg-white border border-stone-200 text-red-700 rounded-lg font-semibold flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      {confirmDelete === p.backendId ? 'নিশ্চিত, মুছুন' : 'মুছুন'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modals */}
      {modal?.type === 'product' && (
        <ProductFormModal
          product={modal.product}
          initial={modal.initial}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={(saved, created) => {
            loadProducts().catch(() => null);
            refreshCatalogue().catch(() => null);
            if (created) {
              setNotice('খসড়া সংরক্ষিত হয়েছে। এবার পণ্যের ছবি যোগ করুন।');
              setModal({ type: 'photos', product: saved });
            } else {
              setNotice(saved.approvalStatus === 'Pending' ? 'পরিবর্তন সংরক্ষিত হয়েছে; পণ্যটি আবার অ্যাডমিনের পর্যালোচনায় গেছে।' : 'পরিবর্তন সংরক্ষিত হয়েছে।');
              setModal(null);
            }
          }}
        />
      )}
      {modal?.type === 'photos' && (
        <PhotoModal product={modal.product} onClose={() => setModal(null)} onChanged={() => loadProducts().catch(() => null)} />
      )}
      {modal?.type === 'inventory' && (
        <InventoryModal
          product={modal.product}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setNotice('মজুদ হালনাগাদ হয়েছে।');
            loadProducts().catch(() => null);
            refreshCatalogue().catch(() => null);
          }}
        />
      )}
      {modal?.type === 'certificate' && (
        <CertificateModal
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            setNotice('সনদ প্রোফাইলে যোগ হয়েছে।');
            refreshWorkspace().catch(() => null);
          }}
        />
      )}
      {modal?.type === 'activation' && (
        <ModalShell title="বিক্রেতা হিসেবে আবেদন" icon={<Send className="w-4 h-4" />} onClose={() => setModal(null)}>
          <div className="p-5 space-y-3.5 text-xs">
            <p className="text-stone-600 leading-relaxed">
              অ্যাডমিন আপনার প্রোফাইল, দক্ষতা ও সনদ দেখে আবেদনটি অনুমোদন করবেন। অনুমোদনের পর আপনার অ্যাকাউন্ট কারুশিল্পী অ্যাকাউন্টে বদলে যাবে এবং পাইকারি বাজারে পণ্য তালিকাভুক্ত করতে পারবেন।
            </p>
            <label className="space-y-1 block">
              <span className="font-bold text-stone-800">অ্যাডমিনের জন্য বার্তা (ঐচ্ছিক):</span>
              <textarea rows={3} maxLength={500} value={activationMessage} onChange={(e) => setActivationMessage(e.target.value)} placeholder="যেমন: আমি নকশি কাঁথার কোর্স শেষ করেছি এবং মাসে ৫০টি কাঁথা তৈরি করতে পারি।" className={field} />
            </label>
            <ErrorNote message={error} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setModal(null)} className="px-4 py-2 bg-stone-200 rounded-xl font-semibold">বাতিল</button>
              <button disabled={busy} onClick={requestActivation} className="px-5 py-2 bg-amber-800 hover:bg-amber-900 disabled:opacity-60 text-white font-bold rounded-xl">আবেদন জমা দিন</button>
            </div>
          </div>
        </ModalShell>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { DeliveryZone, Product } from '../../types';
import {
  ApiProduct,
  PER_PIECE_DELIVERY,
  ZONE_BASE_CHARGE,
  ZONE_LABELS,
  api,
  bn,
  errorText,
  orderTotals,
  taka,
} from '../../services/api';
import {
  X,
  MapPin,
  ShieldCheck,
  Package,
  Clock,
  CheckCircle2,
  ArrowRight,
  Award,
  AlertCircle,
  LoaderCircle,
  Factory,
  Boxes,
} from 'lucide-react';

interface ProductDetailModalProps {
  product: Product;
  onClose: () => void;
}

const LEVEL_BN: Record<string, string> = { Beginner: 'প্রাথমিক', Intermediate: 'মধ্যম', Expert: 'দক্ষ' };

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({ product, onClose }) => {
  const { createOrder, currentUser, setActiveTab } = useApp();

  const [detail, setDetail] = useState<ApiProduct | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState(0);

  const maxQuantity = product.maxOrderQuantity ?? product.stockAvailable;
  const [quantity, setQuantity] = useState<number>(Math.max(product.moq, 20));
  const [zone, setZone] = useState<DeliveryZone>('Dhaka');
  const [deliveryAddress, setDeliveryAddress] = useState<string>(
    [currentUser.upazila, currentUser.district].filter(Boolean).join(', ')
  );
  const [buyerPhone, setBuyerPhone] = useState<string>(currentUser.phone || '');
  const [orderNotes, setOrderNotes] = useState<string>('');
  const [placing, setPlacing] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{ number: string; advance: number } | null>(null);

  // Full product with the artisan's public profile (skills and certificates).
  useEffect(() => {
    let active = true;
    api<ApiProduct>(`/api/catalogue/${product.backendId ?? product.id}`)
      .then((data) => active && setDetail(data))
      .catch((error) => active && setDetailError(errorText(error)));
    return () => {
      active = false;
    };
  }, [product.backendId, product.id]);

  const canOrder = currentUser.role === 'wholesale_buyer' || currentUser.role === 'admin';
  const tooFew = quantity < product.moq;
  const tooMany = quantity > maxQuantity;
  const totals = orderTotals(quantity || 0, product.pricePerUnit, zone);
  const fromStock = Math.min(product.stockAvailable, quantity || 0);
  const images = detail?.images.length ? detail.images.map((image) => image.url) : [product.imageUrl];
  const profile = detail?.artisan_profile;

  const handlePlaceOrder = async () => {
    if (tooFew || tooMany || !deliveryAddress.trim()) return;
    setPlacing(true);
    setOrderError(null);
    try {
      const order = await createOrder({
        productId: product.backendId ?? Number(product.id),
        quantity,
        zone,
        deliveryAddress: deliveryAddress.trim(),
        buyerPhone: buyerPhone.trim(),
        notes: orderNotes.trim(),
      });
      setPlacedOrder({ number: order.orderNumber, advance: order.advanceAmount });
    } catch (error) {
      setOrderError(errorText(error));
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div role="dialog" aria-modal="true" aria-label={product.titleBn} className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-3xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Top Header */}
        <div className="bg-stone-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <Package className="w-4 h-4" />
            <span>পাইকারি অর্ডার ও চুক্তিপত্র (Wholesale Purchase Specification)</span>
          </div>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="p-1 rounded-full hover:bg-stone-800 text-stone-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {placedOrder ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h3 className="text-xl font-bold text-stone-900">পাইকারি অর্ডার সফলভাবে তৈরি হয়েছে!</h3>
                <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
                  অর্ডার {placedOrder.number} কারুশিল্পীর কাছে গ্রহণের জন্য পাঠানো হয়েছে। পরবর্তী ধাপে পণ্যের ৫০% অগ্রিম {taka(placedOrder.advance)} প্রদান করে উৎপাদন নিশ্চিত করুন।
                </p>
              </div>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={() => {
                    onClose();
                    setActiveTab('orders');
                  }}
                  className="px-5 py-2.5 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-2"
                >
                  <span>আমার অর্ডার তালিকায় যান ও ৫০% অগ্রিম পরিশোধ করুন</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Product Photos & Artisan Info (5 Columns) */}
              <div className="md:col-span-5 space-y-4">
                <div className="rounded-2xl overflow-hidden border border-stone-200 bg-stone-100 h-60 w-full shadow-inner">
                  <img src={images[activeImage] || product.imageUrl} alt={product.titleBn} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                </div>
                {images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {images.map((url, index) => (
                      <button
                        key={url}
                        onClick={() => setActiveImage(index)}
                        aria-label={`ছবি ${bn(index + 1)}`}
                        className={`w-14 h-14 shrink-0 rounded-xl overflow-hidden border-2 ${index === activeImage ? 'border-amber-800' : 'border-transparent'}`}
                      >
                        <img src={url} alt="" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}

                <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">কারুশিল্পী:</span>
                    <span className="font-bold text-stone-900 flex items-center gap-1 text-right">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      {product.artisanNameBn}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">উৎপাদন এলাকা:</span>
                    <span className="font-medium text-stone-800 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-stone-400" />
                      {product.artisanDistrictBn}
                    </span>
                  </div>
                  {product.dimensions && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-stone-500">পরিমাপ / সাইজ:</span>
                      <span className="font-medium text-stone-800 text-right">{product.dimensions}</span>
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-stone-500 shrink-0">উপাদান:</span>
                    <span className="font-medium text-stone-800 text-right">{product.materialText || product.materialsBn.join(', ')}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">উৎপাদন সময়:</span>
                    <span className="font-medium text-amber-900 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {bn(product.productionDays)} দিন
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-stone-500">মাসিক উৎপাদন ক্ষমতা:</span>
                    <span className="font-medium text-stone-800 flex items-center gap-1">
                      <Factory className="w-3.5 h-3.5 text-stone-400" />
                      {bn(product.productionCapacity ?? 0)} পিস
                    </span>
                  </div>
                </div>

                {/* Artisan public profile: skills and certificates */}
                {profile && (
                  <div className="bg-white p-3.5 rounded-2xl border border-stone-200 text-xs space-y-2.5">
                    <div>
                      <p className="font-bold text-stone-900">{profile.display_name}</p>
                      <p className="text-[11px] text-stone-500">
                        {profile.craft_specialty} · {bn(profile.years_experience)} বছরের অভিজ্ঞতা
                        {profile.capacity_note ? ` · ${profile.capacity_note}` : ''}
                      </p>
                    </div>
                    {profile.skills.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {profile.skills.map((skill) => (
                          <span key={skill.id} className="bg-amber-50 border border-amber-200 text-amber-950 px-2 py-0.5 rounded text-[10px] font-semibold">
                            {skill.name} · {LEVEL_BN[skill.level] || skill.level}
                          </span>
                        ))}
                      </div>
                    )}
                    {profile.certificates.length > 0 && (
                      <ul className="space-y-1">
                        {profile.certificates.map((cert) => (
                          <li key={cert.id} className="flex items-start gap-1.5 text-[11px] text-stone-700">
                            <Award className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                            <span>
                              {cert.title} — {cert.issuer}
                              {cert.file_url && (
                                <a href={cert.file_url} target="_blank" rel="noreferrer" className="ml-1 text-amber-800 font-semibold hover:underline">
                                  সনদ দেখুন
                                </a>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {detailError && <p className="text-[11px] text-stone-500">{detailError}</p>}
              </div>

              {/* Order Form & Wholesale Terms (7 Columns) */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-stone-900">{product.titleBn}</h3>
                  {product.titleEn && <p className="text-xs text-stone-500 font-sans">{product.titleEn}</p>}
                  <p className="text-xs text-stone-600 mt-1.5 leading-relaxed whitespace-pre-line">{product.descriptionBn}</p>
                </div>

                {/* Pricing & MOQ */}
                <div className="flex items-baseline justify-between p-3.5 bg-amber-50/70 rounded-2xl border border-amber-200">
                  <div>
                    <span className="text-[11px] text-stone-500 uppercase font-semibold block">পাইকারি ইউনিট মূল্য</span>
                    <span className="text-2xl font-bold text-amber-950 font-serif">{taka(product.pricePerUnit)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] bg-amber-800 text-white px-2 py-0.5 rounded font-bold">MOQ: সর্বনিম্ন {bn(product.moq)} পিস</span>
                    <p className="text-[11px] text-stone-500 mt-0.5 flex items-center justify-end gap-1">
                      <Boxes className="w-3 h-3" />
                      প্রস্তুত মজুদ: {bn(product.stockAvailable)} পিস
                    </p>
                  </div>
                </div>

                {canOrder ? (
                  <>
                    {/* Quantity Selector */}
                    <div className="space-y-1.5">
                      <label htmlFor="order-quantity" className="block text-xs font-bold text-stone-800">
                        অর্ডার পরিমাণ (সর্বনিম্ন {bn(product.moq)}, সর্বোচ্চ {bn(maxQuantity)} পিস):
                      </label>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          aria-label="৫ পিস কমান"
                          onClick={() => setQuantity((prev) => Math.max(product.moq, prev - 5))}
                          className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800 flex items-center justify-center text-sm"
                        >
                          -
                        </button>
                        <input
                          id="order-quantity"
                          type="number"
                          min={product.moq}
                          max={maxQuantity}
                          value={quantity || ''}
                          onChange={(e) => setQuantity(Number(e.target.value))}
                          className="w-24 text-center py-2 bg-stone-50 border border-stone-200 rounded-xl text-sm font-bold text-stone-900"
                        />
                        <button
                          type="button"
                          aria-label="৫ পিস বাড়ান"
                          onClick={() => setQuantity((prev) => Math.min(maxQuantity, prev + 5))}
                          className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 font-bold text-stone-800 flex items-center justify-center text-sm"
                        >
                          +
                        </button>
                        <span className="text-xs text-stone-500">পিস</span>
                      </div>
                      {tooFew && <p className="text-[11px] text-red-700">এই পণ্যের ন্যূনতম পাইকারি অর্ডার {bn(product.moq)} পিস।</p>}
                      {tooMany && <p className="text-[11px] text-red-700">কারুশিল্পী সর্বোচ্চ {bn(maxQuantity)} পিস সরবরাহ করতে পারবেন (মজুদ + এক মাসের উৎপাদন)।</p>}
                      {!tooFew && !tooMany && quantity > product.stockAvailable && (
                        <p className="text-[11px] text-stone-500">
                          {bn(fromStock)} পিস প্রস্তুত মজুদ থেকে, {bn(quantity - fromStock)} পিস অর্ডার অনুযায়ী তৈরি হবে।
                        </p>
                      )}
                    </div>

                    {/* Delivery Zone & Phone */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <label className="space-y-1 block">
                        <span className="font-bold text-stone-800">ডেলিভারি অঞ্চল:</span>
                        <select value={zone} onChange={(e) => setZone(e.target.value as DeliveryZone)} className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-xs focus:ring-1 focus:ring-amber-700">
                          {(Object.keys(ZONE_BASE_CHARGE) as DeliveryZone[]).map((value) => (
                            <option key={value} value={value}>
                              {ZONE_LABELS[value]} ({taka(ZONE_BASE_CHARGE[value])} + {taka(PER_PIECE_DELIVERY)}/পিস)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 block">
                        <span className="font-bold text-stone-800">যোগাযোগের ফোন নম্বর:</span>
                        <input type="tel" maxLength={40} value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
                      </label>
                    </div>

                    <label className="space-y-1 text-xs block">
                      <span className="font-bold text-stone-800">সম্পূর্ণ ডেলিভারি ঠিকানা:</span>
                      <input type="text" required maxLength={300} value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
                    </label>
                    <label className="space-y-1 text-xs block">
                      <span className="font-bold text-stone-800">কারুশিল্পীর জন্য নোট (ঐচ্ছিক):</span>
                      <textarea rows={2} maxLength={1000} value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} placeholder="রঙ, প্যাকেজিং বা ডেলিভারির বিশেষ নির্দেশনা" className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-xs" />
                    </label>

                    {/* Cost & 50% Advance Breakdown */}
                    <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 text-xs space-y-1.5">
                      <div className="flex justify-between">
                        <span className="text-stone-600">পণ্য উপমোট ({bn(quantity || 0)} পিস × {taka(product.pricePerUnit)}):</span>
                        <span className="font-bold text-stone-900">{taka(totals.subtotal)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-stone-600">কার্গো ডেলিভারি চার্জ:</span>
                        <span className="font-bold text-stone-900">{taka(totals.deliveryCharge)}</span>
                      </div>
                      <div className="flex justify-between border-t border-stone-200 pt-1 text-sm font-bold text-stone-900">
                        <span>সর্বমোট চুক্তি মূল্য:</span>
                        <span>{taka(totals.totalAmount)}</span>
                      </div>
                      <div className="bg-amber-100/70 p-2 rounded-xl text-amber-950 font-semibold flex justify-between items-center mt-2 border border-amber-200">
                        <span>এখন প্রদেয় · পণ্যের ৫০% অগ্রিম:</span>
                        <span className="text-sm font-bold text-amber-900 font-serif">{taka(totals.advanceAmount)}</span>
                      </div>
                      <div className="text-[10px] text-stone-500 leading-relaxed">
                        অবশিষ্ট ৫০% ব্যালেন্স {taka(totals.balanceAmount)} ডেলিভারির পর পরিশোধযোগ্য। ডেলিভারি চার্জ আলাদাভাবে হিসাব হয় এবং অগ্রিমের অন্তর্ভুক্ত নয়।
                      </div>
                    </div>
                    {orderError && (
                      <div role="alert" className="flex items-start gap-2 text-[11px] text-red-800 bg-red-50 p-2.5 rounded-xl border border-red-200">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{orderError}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 text-xs text-stone-600 leading-relaxed">
                    শুধু পাইকারি ক্রেতা অ্যাকাউন্ট থেকে অর্ডার দেওয়া যায়। ন্যূনতম অর্ডার {bn(product.moq)} পিস; সর্বোচ্চ {bn(maxQuantity)} পিস (মজুদ + এক মাসের উৎপাদন)।
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        {!placedOrder && (
          <div className="p-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
            <button onClick={onClose} className="px-4 py-2 bg-stone-200 hover:bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl transition-colors">
              {canOrder ? 'বাতিল' : 'বন্ধ করুন'}
            </button>
            {canOrder && (
              <button
                disabled={placing || tooFew || tooMany || !deliveryAddress.trim()}
                onClick={handlePlaceOrder}
                className="px-6 py-2.5 bg-amber-800 hover:bg-amber-900 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-2 active:scale-95"
              >
                {placing ? <LoaderCircle className="w-4 h-4 animate-spin" /> : null}
                <span>পাইকারি অর্ডার নিশ্চিত করুন</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

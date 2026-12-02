import React, { useEffect, useState } from 'react';
import { OrderAction, useApp } from '../../context/AppContext';
import { Order, OrderStatus } from '../../types';
import { bn, errorText, taka } from '../../services/api';
import { SignInPrompt } from '../common/SignInPrompt';
import {
  Truck,
  CreditCard,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Package,
  MapPin,
  Calendar,
  DollarSign,
  ChevronRight,
  ShieldCheck,
  X,
  Printer,
  Copy,
  LoaderCircle,
} from 'lucide-react';

type PaymentMethod = 'bKash' | 'Nagad' | 'Rocket' | 'Bank';

export const OrderManagementView: React.FC = () => {
  const { orders, currentUser, isSignedIn, ordersLoading, refreshOrders, advanceOrder, processPayment } = useApp();
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<{ orderId: string; message: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSignedIn) return;
    refreshOrders()
      .then(() => setLoadError(null))
      .catch((error: Error) => setLoadError(error.message));
  }, [isSignedIn, refreshOrders]);

  const runAction = async (order: Order, action: OrderAction) => {
    setBusyOrderId(order.id);
    setActionError(null);
    try {
      await advanceOrder(order, action);
    } catch (error) {
      setActionError({ orderId: order.id, message: errorText(error) });
    } finally {
      setBusyOrderId(null);
    }
  };

  const isSellerSide = currentUser.role === 'artisan' || currentUser.role === 'admin';
  const isBuyer = currentUser.role === 'wholesale_buyer';

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [activePaymentModal, setActivePaymentModal] = useState<{
    order: Order;
    type: 'advance' | 'balance';
  } | null>(null);
  const [activeReceiptOrder, setActiveReceiptOrder] = useState<Order | null>(null);

  // The API already limits orders to the user's own (buyer), assigned (artisan) or all (admin).
  const visibleOrders = orders.filter((o) => filterStatus === 'all' || o.status === filterStatus);

  const statusLabels: Record<OrderStatus, { bn: string; color: string }> = {
    pending: { bn: 'কারুশিল্পীর গ্রহণের অপেক্ষায়', color: 'bg-amber-100 text-amber-900 border-amber-300' },
    accepted: { bn: 'কারুশিল্পী গ্রহণ করেছেন', color: 'bg-blue-100 text-blue-900 border-blue-300' },
    in_production: { bn: 'উৎপাদন চলছে', color: 'bg-purple-100 text-purple-900 border-purple-300' },
    ready_to_ship: { bn: 'শিপমেন্টের জন্য প্রস্তুত', color: 'bg-indigo-100 text-indigo-900 border-indigo-300' },
    shipped: { bn: 'কার্গো ইন-ট্রানজিট', color: 'bg-amber-100 text-amber-900 border-amber-300' },
    delivered: { bn: 'সফলভাবে ডেলিভার্ড', color: 'bg-emerald-100 text-emerald-900 border-emerald-300' },
    rejected: { bn: 'প্রত্যাখ্যাত', color: 'bg-red-100 text-red-900 border-red-300' },
    cancelled: { bn: 'বাতিল', color: 'bg-stone-100 text-stone-700 border-stone-300' },
  };

  if (!isSignedIn) {
    return (
      <div className="space-y-6 pb-16">
        <SignInPrompt
          title="অর্ডার দেখতে সাইন ইন করুন"
          message="পাইকারি ক্রেতারা নিজের অর্ডার, কারুশিল্পীরা তাদের কাছে আসা অর্ডার এবং অ্যাডমিন সব অর্ডার এখানে দেখতে পান।"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-7 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-amber-800 font-semibold">
              <Truck className="w-4 h-4 text-amber-700" />
              <span>পাইকারি অর্ডার ও ডেলিভারি ট্র্যাকিং ব্যবস্থা</span>
            </div>
            <h1 className="text-2xl font-bold text-stone-900 mt-1">
              {currentUser.role === 'artisan'
                ? 'কারুশিল্পী অর্ডার ড্যাশবোর্ড'
                : currentUser.role === 'admin'
                ? 'সকল পাইকারি অর্ডার'
                : 'আমার পাইকারি অর্ডারসমূহ'}
            </h1>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-4 text-xs text-stone-600 bg-stone-50 p-2.5 rounded-xl border border-stone-100">
            <div>
              <span className="text-stone-400 block text-[10px]">মোট অর্ডার:</span>
              <span className="font-bold text-stone-900">{bn(orders.length)}টি</span>
            </div>
            <div className="border-l border-stone-200 pl-4">
              <span className="text-stone-400 block text-[10px]">চলমান উৎপাদন:</span>
              <span className="font-bold text-amber-800">
                {bn(orders.filter((o) => o.status === 'in_production' || o.status === 'accepted').length)}টি
              </span>
            </div>
            <div className="border-l border-stone-200 pl-4">
              <span className="text-stone-400 block text-[10px]">সম্পন্ন:</span>
              <span className="font-bold text-emerald-700">
                {bn(orders.filter((o) => o.status === 'delivered').length)}টি
              </span>
            </div>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar pt-2 border-t border-stone-100">
          {[
            { id: 'all', label: 'সকল অর্ডার' },
            { id: 'pending', label: 'পেন্ডিং' },
            { id: 'accepted', label: 'অনুমোদিত' },
            { id: 'in_production', label: 'উৎপাদনে' },
            { id: 'shipped', label: 'ইন-ট্রানজিট' },
            { id: 'delivered', label: 'সম্পন্ন' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                filterStatus === tab.id
                  ? 'bg-amber-800 text-white shadow-2xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div role="alert" className="bg-red-50 border border-red-200 text-red-800 text-xs p-3 rounded-2xl">{loadError}</div>
      )}

      {/* Orders List */}
      <div className="space-y-4">
        {ordersLoading && orders.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-10 text-xs text-stone-500">
            <LoaderCircle className="w-4 h-4 animate-spin" />
            অর্ডার লোড হচ্ছে…
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center text-stone-500 space-y-3">
            <Package className="w-10 h-10 text-stone-300 mx-auto" />
            <p className="text-sm font-semibold">কোনো অর্ডার পাওয়া যায়নি।</p>
            <p className="text-xs text-stone-400">
              {currentUser.role === 'learner'
                ? 'শিক্ষানবিশ অ্যাকাউন্টে অর্ডার থাকে না। বিক্রেতা হিসেবে অনুমোদন পেলে আপনার পণ্যের অর্ডার এখানে দেখা যাবে।'
                : currentUser.role === 'artisan'
                ? 'আপনার অনুমোদিত পণ্যে ক্রেতারা অর্ডার দিলে এখানে দেখা যাবে।'
                : 'পাইকারি বাজারে গিয়ে পণ্য নির্বাচন করে নতুন অর্ডার তৈরি করতে পারেন।'}
            </p>
          </div>
        ) : (
          visibleOrders.map((ord) => {
            const statusConfig = statusLabels[ord.status] || statusLabels.pending;
            return (
              <div
                key={ord.id}
                className="bg-white rounded-3xl border border-stone-200 p-5 shadow-sm space-y-4 hover:border-amber-700/40 transition-all"
              >
                {/* Order Top Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-bold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200">
                      {ord.orderNumber}
                    </span>
                    <span className="text-xs text-stone-500">{ord.createdAt}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-3 py-1 rounded-lg text-xs font-bold border ${statusConfig.color}`}
                    >
                      {statusConfig.bn}
                    </span>
                  </div>
                </div>

                {/* Order Item & Price Summary */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-16 h-16 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shrink-0">
                      <img
                        src={ord.productImage}
                        alt={ord.productTitle}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="space-y-1">
                      <h3 className="font-bold text-stone-900 text-sm sm:text-base">
                        {ord.productTitle}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                        <span>পরিমাণ: <strong className="text-stone-800">{bn(ord.quantity)} পিস</strong></span>
                        <span aria-hidden="true">·</span>
                        <span>দর: {taka(ord.unitPrice)}</span>
                        <span aria-hidden="true">·</span>
                        <span>ক্রেতা: {ord.buyerName}</span>
                        <span aria-hidden="true">·</span>
                        <span>কারুশিল্পী: {ord.artisanName}</span>
                      </div>
                      <div className="text-xs text-stone-600 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-stone-400" />
                        <span>ডেলিভারি ঠিকানা: {ord.deliveryAddress}</span>
                      </div>
                    </div>
                  </div>

                  {/* Financial Breakdown */}
                  <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200 text-xs space-y-1 min-w-[200px]">
                    <div className="flex justify-between text-stone-600">
                      <span>মোট চুক্তি মূল্য:</span>
                      <span className="font-bold text-stone-900">৳{ord.totalAmount.toLocaleString('bn-BD')}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>পণ্যের ৫০% অগ্রিম:</span>
                      <span className={`font-bold ${ord.advancePaid ? 'text-emerald-700' : 'text-amber-800'}`}>
                        ৳{ord.advanceAmount.toLocaleString('bn-BD')} {ord.advancePaid ? '✓ (পরিশোধিত)' : '⚠️ (বকেয়া)'}
                      </span>
                    </div>
                    <div className="flex justify-between text-stone-500">
                      <span>অবশিষ্ট ৫০% (ডেলিভারির পর):</span>
                      <span className={`font-bold ${ord.balancePaid ? 'text-emerald-700' : 'text-stone-700'}`}>
                        ৳{ord.balanceAmount.toLocaleString('bn-BD')} {ord.balancePaid ? '✓' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Tracking Progress Bar if accepted/in_production/shipped/delivered */}
                <div className="pt-2 border-t border-stone-100">
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-stone-600">
                      <span className="flex items-start gap-1 font-medium">
                        <Truck className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-800" />
                        ক্যারিয়ার: {ord.deliveryPartner} (ট্র্যাকিং: {ord.trackingNumber})
                      </span>
                      <span className="text-[11px] text-stone-500">
                        প্রত্যাশিত সরবরাহ: {ord.estimatedDeliveryDate}
                      </span>
                    </div>

                    {/* Timeline Milestones */}
                    <div className="grid grid-cols-4 gap-1 text-center text-[10px] pt-1">
                      {[
                        { title: 'অর্ডার গৃহীত', completed: ord.status !== 'pending' },
                        {
                          title: 'উৎপাদন চলছে',
                          completed:
                            ord.status === 'in_production' ||
                            ord.status === 'ready_to_ship' ||
                            ord.status === 'shipped' ||
                            ord.status === 'delivered',
                        },
                        {
                          title: 'শিপমেন্ট ও ট্রানজিট',
                          completed: ord.status === 'shipped' || ord.status === 'delivered',
                        },
                        { title: 'ডেলিভারি সম্পন্ন', completed: ord.status === 'delivered' },
                      ].map((step, idx) => (
                        <div key={idx} className="space-y-1">
                          <div
                            className={`h-2 rounded-full ${
                              step.completed ? 'bg-amber-800' : 'bg-stone-200'
                            }`}
                          />
                          <span
                            className={
                              step.completed ? 'font-bold text-amber-900' : 'text-stone-400'
                            }
                          >
                            {step.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-stone-100">
                  <div className="flex items-center gap-2">
                    {/* View Digital Receipt */}
                    <button
                      onClick={() => setActiveReceiptOrder(ord)}
                      className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>ডিজিটাল চালান ও রসিদ</span>
                    </button>

                    {/* View Agreement Terms */}
                    <button
                      onClick={() => setSelectedOrder(ord)}
                      className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-800" />
                      <span>চুক্তিপত্র শর্তাবলী</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Buyer: 50% advance any time before production, balance after delivery */}
                    {isBuyer && !ord.advancePaid && (
                      <button
                        onClick={() => setActivePaymentModal({ order: ord, type: 'advance' })}
                        className="px-4 py-2 bg-amber-800 hover:bg-amber-900 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>৫০% অগ্রিম {taka(ord.advanceAmount)} পরিশোধ করুন</span>
                      </button>
                    )}
                    {isBuyer && ord.advancePaid && !ord.balancePaid && ord.status === 'delivered' && (
                      <button
                        onClick={() => setActivePaymentModal({ order: ord, type: 'balance' })}
                        className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center gap-1.5 active:scale-95"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>অবশিষ্ট ৫০% ব্যালেন্স {taka(ord.balanceAmount)} পরিশোধ</span>
                      </button>
                    )}

                    {/* Artisan (or admin): accept, then production, dispatch and delivery */}
                    {isSellerSide && ord.status === 'pending' && (
                      <button
                        disabled={busyOrderId === ord.id}
                        onClick={() => runAction(ord, 'accept')}
                        className="px-3 py-1.5 bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl"
                      >
                        অর্ডার গ্রহণ করুন
                      </button>
                    )}
                    {isSellerSide && ord.status === 'accepted' && !ord.advancePaid && (
                      <span className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-xl">
                        ক্রেতার ৫০% অগ্রিমের অপেক্ষায়
                      </span>
                    )}
                    {isSellerSide && ord.status === 'accepted' && ord.advancePaid && (
                      <button
                        disabled={busyOrderId === ord.id}
                        onClick={() => runAction(ord, 'start_production')}
                        className="px-3 py-1.5 bg-purple-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl"
                      >
                        উৎপাদন শুরু
                      </button>
                    )}
                    {isSellerSide && ord.status === 'in_production' && (
                      <button
                        disabled={busyOrderId === ord.id}
                        onClick={() => runAction(ord, 'ship')}
                        className="px-3 py-1.5 bg-amber-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl"
                      >
                        কার্গো প্রেরণ
                      </button>
                    )}
                    {isSellerSide && ord.status === 'shipped' && (
                      <button
                        disabled={busyOrderId === ord.id}
                        onClick={() => runAction(ord, 'deliver')}
                        className="px-3 py-1.5 bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl"
                      >
                        ডেলিভারি সম্পন্ন
                      </button>
                    )}
                    {busyOrderId === ord.id && <LoaderCircle className="w-4 h-4 animate-spin text-stone-500" />}
                  </div>
                </div>
                {actionError?.orderId === ord.id && (
                  <p role="alert" className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-xl p-2">{actionError.message}</p>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Simulated Payment Checkout Modal (bKash / Nagad / Rocket / Bank) */}
      {activePaymentModal && (
        <PaymentCheckoutModal
          order={activePaymentModal.order}
          paymentType={activePaymentModal.type}
          onClose={() => setActivePaymentModal(null)}
          onPay={async (method) => {
            await processPayment(activePaymentModal.order, activePaymentModal.type, method);
            setActivePaymentModal(null);
          }}
        />
      )}

      {/* Digital Receipt / Cash Memo Modal */}
      {activeReceiptOrder && (
        <DigitalReceiptModal
          order={activeReceiptOrder}
          onClose={() => setActiveReceiptOrder(null)}
        />
      )}

      {/* Order Agreement Modal */}
      {selectedOrder && (
        <OrderAgreementModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
        />
      )}
    </div>
  );
};

// Payment Checkout Modal Component
const PaymentCheckoutModal: React.FC<{
  order: Order;
  paymentType: 'advance' | 'balance';
  onClose: () => void;
  onPay: (method: PaymentMethod) => Promise<void>;
}> = ({ order, paymentType, onClose, onPay }) => {
  const [method, setMethod] = useState<PaymentMethod>('bKash');
  const [phoneNumber, setPhoneNumber] = useState(order.buyerPhone || '');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const amountToPay = paymentType === 'advance' ? order.advanceAmount : order.balanceAmount;

  // Simulated payment: the API records it with a reference number; no money moves.
  const handlePay = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      await onPay(method);
    } catch (err) {
      setError(errorText(err));
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div role="dialog" aria-modal="true" aria-label="পেমেন্ট" className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-md w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-stone-900 text-white p-4 flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <CreditCard className="w-4 h-4" />
            <span>সিমুলেটেড পাইকারি পেমেন্ট গেটওয়ে</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-stone-800 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="bg-amber-50 p-4 rounded-2xl border border-amber-200 text-center space-y-1">
            <span className="text-xs text-stone-500 font-medium">
              {paymentType === 'advance' ? '৫০% অগ্রিম উৎপাদন পেমেন্ট' : 'অবশিষ্ট ৫০% চূড়ান্ত পেমেন্ট'}
            </span>
            <div className="text-2xl font-bold text-amber-950 font-serif">
              ৳{amountToPay.toLocaleString('bn-BD')}
            </div>
            <p className="text-[11px] text-stone-500 font-mono">অর্ডার: #{order.orderNumber}</p>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-stone-800">পেমেন্ট মাধ্যম বেছে নিন:</label>
            <div className="grid grid-cols-4 gap-2 text-xs">
              {(['bKash', 'Nagad', 'Rocket', 'Bank'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMethod(m)}
                  className={`py-2 px-1 rounded-xl text-center font-bold transition-all border ${
                    method === m
                      ? 'bg-amber-800 text-white border-amber-900 shadow-xs'
                      : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1 text-xs">
            <label className="font-bold text-stone-800">মোবাইল ব্যাংকিং অ্যাকাউন্ট নম্বর:</label>
            <input
              type="text"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl font-mono"
            />
          </div>

          <div className="bg-stone-50 p-3 rounded-xl border border-stone-100 text-[11px] text-stone-500 leading-relaxed">
            * এটি একটি সিমুলেটেড শিক্ষা ও ডেমো পেমেন্ট পরিবেশ; কোনো প্রকৃত অর্থ লেনদেন হয় না। {paymentType === 'advance' ? 'অগ্রিম নিশ্চিত হলে কারুশিল্পী উৎপাদন শুরু করতে পারবেন।' : 'ব্যালেন্স পরিশোধের পর অর্ডারটি সম্পূর্ণ পরিশোধিত হবে।'}
          </div>
          {error && <p role="alert" className="text-[11px] text-red-800 bg-red-50 border border-red-200 rounded-xl p-2">{error}</p>}

          <button
            disabled={isProcessing}
            onClick={handlePay}
            className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow transition-colors flex items-center justify-center gap-2 active:scale-98"
          >
            {isProcessing ? (
              <span>পেমেন্ট ভেরিফাই করা হচ্ছে...</span>
            ) : (
              <span>৳{amountToPay.toLocaleString('bn-BD')} পরিশোধ নিশ্চিত করুন</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// Digital Receipt Modal Component
const DigitalReceiptModal: React.FC<{ order: Order; onClose: () => void }> = ({
  order,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div role="dialog" aria-modal="true" aria-label="ডিজিটাল চালান" className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-xl w-full my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-stone-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <FileText className="w-4 h-4" />
            <span>ডিজিটাল পাইকারি ক্যাশ মেমো ও চালান</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-stone-800 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 bg-[#faf8f5] text-xs">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-stone-300 pb-4">
            <div>
              <h2 className="text-xl font-bold text-stone-900 font-serif">শিল্পশিখা বিটুবি চালান</h2>
              <p className="text-[11px] text-stone-500">বাংলাদেশ গ্রামীণ হস্তশিল্প সমবায় প্ল্যাটফর্ম</p>
              <p className="text-[10px] text-stone-400 font-mono">চালান নং: INV-{order.orderNumber}</p>
            </div>
            <div className="text-right text-[11px] text-stone-600">
              <p>তারিখ: {order.createdAt}</p>
              <p>পেমেন্ট: {order.paymentStatus === 'Fully paid' ? 'সম্পূর্ণ পরিশোধিত' : order.advancePaid ? 'অগ্রিম পরিশোধিত' : 'অগ্রিম বকেয়া'}</p>
              {order.transactionId && <p className="font-mono text-[10px]">রেফারেন্স: {order.transactionId}</p>}
            </div>
          </div>

          {/* Parties */}
          <div className="grid grid-cols-2 gap-4 text-stone-700">
            <div>
              <span className="font-bold text-stone-900 block text-[11px] uppercase">ক্রেতার বিবরণ:</span>
              <p className="font-semibold">{order.buyerName}</p>
              <p>{order.buyerPhone}</p>
              <p>{order.deliveryAddress}</p>
            </div>
            <div>
              <span className="font-bold text-stone-900 block text-[11px] uppercase">উৎপাদক কারুশিল্পী:</span>
              <p className="font-semibold">{order.artisanName}</p>
              <p>পণ্য: {order.productTitle}</p>
              <p>ক্যারিয়ার: {order.deliveryPartner}</p>
            </div>
          </div>

          {/* Table */}
          <div className="border border-stone-300 rounded-xl overflow-hidden bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-100 text-stone-700 font-bold border-b border-stone-300">
                <tr>
                  <th className="px-1.5 py-2 sm:p-2.5">বিবরণ</th>
                  <th className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-center">পরিমাণ</th>
                  <th className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">একক দর</th>
                  <th className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">মোট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                <tr>
                  <td className="px-1.5 py-2 sm:p-2.5 font-medium">{order.productTitle}</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-center">{bn(order.quantity)} পিস</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">{taka(order.unitPrice)}</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right font-bold">৳{order.subtotal.toLocaleString('bn-BD')}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right text-stone-600">ডেলিভারি ফ্রেইট:</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right font-bold">৳{order.deliveryCharge.toLocaleString('bn-BD')}</td>
                </tr>
                <tr className="bg-stone-50 font-bold text-stone-900">
                  <td colSpan={3} className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right text-sm">সর্বমোট মূল্য:</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right text-sm">৳{order.totalAmount.toLocaleString('bn-BD')}</td>
                </tr>
                <tr className="text-emerald-800 font-bold bg-emerald-50">
                  <td colSpan={3} className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">পণ্যের ৫০% অগ্রিম:</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">
                    {order.advancePaid ? `${taka(order.advanceAmount)} ✓` : `${taka(order.advanceAmount)} বকেয়া`}
                  </td>
                </tr>
                <tr className={order.balancePaid ? 'text-emerald-800 font-bold bg-emerald-50' : 'text-stone-600'}>
                  <td colSpan={3} className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">অবশিষ্ট ৫০% (ডেলিভারির পর):</td>
                  <td className="px-1.5 py-2 sm:p-2.5 whitespace-nowrap text-right">
                    {order.balancePaid ? `${taka(order.balanceAmount)} ✓` : `${taka(order.balanceAmount)} বকেয়া`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Footer note */}
          <div className="text-[10px] text-stone-500 text-center pt-2">
            ডেমো পেমেন্টের রসিদ; এটি কর চালান বা প্রকৃত পেমেন্টের প্রমাণ নয়। ধন্যবাদ! হস্তশিল্পের প্রতিটি কেনাকাটা গ্রামীণ নারীর ক্ষমতায়নে সরাসরি ভূমিকা রাখছে।
          </div>
        </div>

        <div className="p-4 bg-stone-100 border-t border-stone-200 flex justify-end gap-2">
          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-amber-800 text-white font-bold text-xs rounded-xl flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রিন্ট চালান</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-stone-300 text-stone-800 font-semibold text-xs rounded-xl"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

// Order Agreement Modal Component
const OrderAgreementModal: React.FC<{ order: Order; onClose: () => void }> = ({
  order,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
      <div role="dialog" aria-modal="true" aria-label="চুক্তিপত্র" className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-xl w-full my-auto overflow-hidden">
        <div className="bg-stone-900 text-white p-4 flex items-center justify-between border-b border-stone-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
            <ShieldCheck className="w-4 h-4" />
            <span>ডিজিটাল পাইকারি ক্রয় চুক্তিপত্র (Wholesale Terms)</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-stone-800 text-stone-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-stone-700 leading-relaxed max-h-[70vh] overflow-y-auto">
          <h3 className="font-bold text-sm text-stone-900 border-b border-stone-200 pb-2">
            চুক্তি নম্বর: AGR-{order.orderNumber}
          </h3>

          <div className="space-y-2">
            <h4 className="font-bold text-stone-800">১. অগ্রিম অর্থ প্রদান নীতিমালা:</h4>
            <p>
              পাইকারি অর্ডারে কাঁচামাল সংগ্রহ ও শ্রমিকের ন্যায্য মজুরি নির্বাহের জন্য পণ্যমূল্যের ৫০% ({taka(order.advanceAmount)}) অগ্রিম পরিশোধ বাধ্যতামূলক। অগ্রিম নিশ্চিত হওয়ার আগে উৎপাদন বা শিপমেন্ট শুরু হয় না।
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-stone-800">২. গুণগত মান ও ফিনিশিং নিশ্চয়তা:</h4>
            <p>
              পণ্যসমূহ জিআই ও বিসিক মানদণ্ড অনুযায়ী তৈরি হবে। রঙের পাকা স্থায়িত্ব এবং বুননের সমতা যাচাই করে শিপমেন্ট করা হবে। কোনো ত্রুটিযুক্ত পণ্য থাকলে ৭ কার্যদিবসের মধ্যে বদলযোগ্য।
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-stone-800">৩. সরবরাহ সময়সীমা ও ট্র্যাকিং:</h4>
            <p>
              চুক্তি সম্পন্ন হওয়ার পর কারুশিল্পী নির্ধারিত সময়ের মধ্যে পণ্য প্রস্তুত করে অনুমোদিত লজিস্টিক পার্টনারের নিকট হস্তান্তর করবেন। ক্রেতা ট্র্যাকিং কোড দিয়ে ট্র্যাক করতে পারবেন।
            </p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-stone-800">৪. অবশিষ্ট ৫০% ব্যালেন্স পরিশোধ:</h4>
            <p>
              পণ্য ক্রেতার ঠিকানায় পৌঁছানোর পর প্ল্যাটফর্ম গেটওয়ের মাধ্যমে পণ্যমূল্যের অবশিষ্ট ৫০% ({taka(order.balanceAmount)}) পরিশোধ করতে হবে। ডেলিভারি চার্জ ({taka(order.deliveryCharge)}) আলাদাভাবে হিসাব হয় এবং অগ্রিমের অন্তর্ভুক্ত নয়।
            </p>
          </div>

          <div className="bg-amber-50 p-3 rounded-xl border border-amber-200 text-amber-950 font-semibold">
            ডিজিটাল স্বাক্ষর: উভয় পক্ষ এই চুক্তির শর্তাবলীতে সম্মতি প্রদান করেছেন।
          </div>
        </div>

        <div className="p-4 bg-stone-100 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-stone-800 text-white font-semibold text-xs rounded-xl"
          >
            সম্মতি ও বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

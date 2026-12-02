// Client for the FastAPI backend (accounts, artisan marketplace, orders).
// server.ts forwards every /api request except /api/ai/* to the backend.
import { CRAFT_CATEGORIES } from '../data/craftData';
import {
  ApprovalStatus,
  CraftCategoryId,
  DeliveryZone,
  Order,
  OrderStatus,
  Product,
  User,
  UserRole,
} from '../types';

export const SESSION_KEY = 'shilposhikha-session';
export const WHOLESALE_MIN_QUANTITY = 20;

// ------------------------------------------------------------- API shapes

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  role: 'learner' | 'artisan' | 'buyer' | 'admin';
  phone: string;
  location: string;
  verified: boolean;
}

export interface ApiSkill {
  id: number;
  name: string;
  level: 'Beginner' | 'Intermediate' | 'Expert';
}

export interface ApiCertificate {
  id: number;
  title: string;
  issuer: string;
  issued_on: string | null;
  source: string;
  file_url: string | null;
  file_type: string | null;
}

export type SellerStatus = 'Not requested' | 'Pending' | 'Active' | 'Rejected';

export interface ApiArtisanProfile {
  user_id: number;
  name: string;
  display_name: string;
  craft_specialty: string;
  bio: string;
  district: string;
  years_experience: number;
  capacity_note: string;
  seller_status: SellerStatus;
  skills: ApiSkill[];
  certificates: ApiCertificate[];
  approved_products: number;
  phone?: string;
  email?: string;
}

export interface ApiActivation {
  id: number;
  user_id: number;
  name: string;
  role: string | null;
  message: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  review_note: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  profile?: ApiArtisanProfile | null;
}

export interface ApiWorkspace {
  eligible_role: boolean;
  profile: ApiArtisanProfile | null;
  activation: ApiActivation | null;
  missing: string[];
  can_sell: boolean;
}

export interface ApiCategory {
  id: number;
  slug: string | null;
  name: string;
  name_bn: string;
  description: string;
}

export interface ApiPricing {
  material_cost: number;
  labour_cost: number;
  labour_hours: number | null;
  hourly_wage: number | null;
  overhead_cost: number;
  packaging_cost: number;
  profit_percent: number;
  unit_cost: number;
  profit_amount: number;
  suggested_price: number;
}

export interface ApiProduct {
  id: number;
  name: string;
  name_en: string;
  description: string;
  material: string;
  dimensions: string;
  production_days: number;
  category: { id: number; slug: string | null; name: string; name_bn: string } | null;
  artisan: { id: number; name: string; display_name: string; district: string; craft_specialty: string };
  available_stock: number;
  production_capacity: number;
  max_order_quantity: number;
  min_order_quantity: number;
  unit_price: number;
  images: { id: number; url: string; is_primary: boolean }[];
  status: ApprovalStatus;
  pricing?: ApiPricing | null;
  review_note?: string;
  artisan_profile?: ApiArtisanProfile | null;
  listed?: boolean;
}

export interface ApiOrder {
  id: number;
  buyer_id: number;
  buyer: string;
  artisan_id: number | null;
  artisan: string;
  product_id: number | null;
  product: string;
  product_image: string | null;
  category_slug: string | null;
  buyer_phone: string;
  delivery_address: string;
  notes: string;
  estimated_delivery: string | null;
  payments: { kind: 'advance' | 'balance'; amount: number; method: string; reference: string; created_at: string | null }[];
  quantity: number;
  unit_price: number;
  subtotal: number;
  delivery_charge: number;
  advance_amount: number;
  balance_amount: number;
  total_amount: number;
  zone: DeliveryZone;
  status: string;
  payment_status: string;
  delivery_status: string;
  tracking_code: string | null;
  carrier: string | null;
  created_at: string | null;
}

export interface ApiDashboard {
  users: number;
  artisans: number;
  active_orders: number;
  advance_collected: number;
  pending_verifications: number;
  pending_activations: number;
  pending_products: number;
  pending_reviews: number;
  catalogue_products: number;
}

// --------------------------------------------------------- error messages

const MESSAGES: Record<string, string> = {
  'Something went wrong. Please try again.': 'কিছু সমস্যা হয়েছে। আবার চেষ্টা করুন।',
  'Some details are missing or invalid.': 'কিছু তথ্য বাদ পড়েছে বা সঠিক নয়। ফর্মটি আবার দেখুন।',
  'The ShilpoShikha API is not reachable.': 'শিল্পশিখা সার্ভারে সংযোগ করা যাচ্ছে না। FastAPI সার্ভার চালু আছে কিনা দেখুন।',
  'A valid bearer token is required.': 'একটি বৈধ সেশন প্রয়োজন। আবার সাইন ইন করুন।',
  'Session is invalid or expired.': 'সেশনের মেয়াদ শেষ। আবার সাইন ইন করুন।',
  'Session user no longer exists.': 'এই সেশনের ব্যবহারকারী আর নেই।',
  'Sign in to continue.': 'চালিয়ে যেতে সাইন ইন করুন।',
  'Admin approval is required.': 'এই কাজের জন্য অ্যাডমিন অ্যাকাউন্ট প্রয়োজন।',
  'An account with this email already exists.': 'এই ইমেইল দিয়ে একটি অ্যাকাউন্ট আগে থেকেই রয়েছে।',
  'Email or password is incorrect.': 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।',
  'Demo personas are disabled.': 'ডেমো পারসোনা বন্ধ আছে (SHILPO_DEMO_MODE=true নয়)।',
  'Demo persona not found.': 'ডেমো পারসোনা পাওয়া যায়নি।',
  'Enter both labour hours and hourly wage, or neither.': 'শ্রমের ঘণ্টা ও ঘণ্টাপ্রতি মজুরি দুটোই লিখুন।',
  // Module B
  'Costs cannot be negative.': 'খরচ ঋণাত্মক হতে পারে না।',
  'Profit must be between 0% and 500%.': 'মুনাফা ০% থেকে ৫০০%-এর মধ্যে হতে হবে।',
  'Enter at least one production cost.': 'অন্তত একটি উৎপাদন খরচ লিখুন।',
  "Order quantity is below this product's minimum wholesale quantity.": 'অর্ডারের পরিমাণ এই পণ্যের সর্বনিম্ন পাইকারি পরিমাণের চেয়ে কম।',
  "Order quantity is more than the artisan's stock and monthly production capacity.": 'অর্ডারের পরিমাণ কারুশিল্পীর মজুদ ও মাসিক উৎপাদন ক্ষমতার চেয়ে বেশি।',
  'Create your artisan profile.': 'আপনার কারুশিল্পী প্রোফাইল তৈরি করুন।',
  'Add at least one skill.': 'অন্তত একটি দক্ষতা যোগ করুন।',
  'The uploaded file is empty.': 'আপলোড করা ফাইলটি খালি।',
  'The file is larger than 5 MB.': 'ফাইলটি ৫ এমবির চেয়ে বড়।',
  'Upload a JPG, PNG or WebP image.': 'JPG, PNG বা WebP ছবি আপলোড করুন।',
  'Upload a JPG, PNG, WebP or PDF file.': 'JPG, PNG, WebP বা PDF ফাইল আপলোড করুন।',
  'Only learners and artisans can manage an artisan profile.': 'শুধু শিক্ষানবিশ ও কারুশিল্পীরা কারুশিল্পী প্রোফাইল পরিচালনা করতে পারেন।',
  'Create your artisan profile first.': 'আগে আপনার কারুশিল্পী প্রোফাইল তৈরি করুন।',
  'Your seller account must be activated before listing products.': 'পণ্য তালিকাভুক্ত করার আগে বিক্রেতা অ্যাকাউন্ট সক্রিয় হতে হবে।',
  'Product not found.': 'পণ্যটি পাওয়া যায়নি।',
  'Choose a valid product category.': 'একটি সঠিক হস্তশিল্প বিভাগ নির্বাচন করুন।',
  'This product has orders, so it cannot be deleted.': 'এই পণ্যের অর্ডার আছে, তাই এটি মুছে ফেলা যাবে না।',
  'Stock and monthly capacity must cover the minimum order quantity.': 'মজুদ ও মাসিক উৎপাদন ক্ষমতা মিলিয়ে সর্বনিম্ন অর্ডার (MOQ) পূরণ করতে হবে।',
  'The wholesale price cannot be below the production cost.': 'পাইকারি দাম উৎপাদন খরচের চেয়ে কম হতে পারে না।',
  'Enter the issue date as YYYY-MM-DD.': 'ইস্যুর তারিখ YYYY-MM-DD আকারে লিখুন।',
  'The issue date cannot be in the future.': 'ইস্যুর তারিখ ভবিষ্যতের হতে পারে না।',
  'This skill is already on your profile.': 'এই দক্ষতাটি আগেই প্রোফাইলে আছে।',
  'A profile can list up to 20 skills.': 'একটি প্রোফাইলে সর্বোচ্চ ২০টি দক্ষতা রাখা যায়।',
  'Skill not found.': 'দক্ষতাটি পাওয়া যায়নি।',
  'A profile can list up to 20 certificates.': 'একটি প্রোফাইলে সর্বোচ্চ ২০টি সনদ রাখা যায়।',
  'Certificate not found.': 'সনদটি পাওয়া যায়নি।',
  'Artisan not found.': 'কারুশিল্পী পাওয়া যায়নি।',
  'Complete your artisan profile and add a skill before requesting activation.': 'আবেদনের আগে প্রোফাইল সম্পূর্ণ করুন এবং অন্তত একটি দক্ষতা যোগ করুন।',
  'Your seller account is already active.': 'আপনার বিক্রেতা অ্যাকাউন্ট ইতোমধ্যে সক্রিয়।',
  'Your activation request is already under review.': 'আপনার আবেদন ইতোমধ্যে পর্যালোচনাধীন।',
  'Activation request not found.': 'আবেদনটি পাওয়া যায়নি।',
  'This request has already been reviewed.': 'এই আবেদনটি ইতোমধ্যে পর্যালোচনা করা হয়েছে।',
  'Add a note explaining the rejection.': 'প্রত্যাখ্যানের কারণ জানিয়ে একটি মন্তব্য লিখুন।',
  "The applicant's profile no longer exists.": 'আবেদনকারীর প্রোফাইল আর নেই।',
  'This category already exists.': 'এই বিভাগটি আগে থেকেই আছে।',
  'This product is already submitted or approved.': 'পণ্যটি ইতোমধ্যে জমা দেওয়া বা অনুমোদিত।',
  'Add at least one product photo before submitting.': 'জমা দেওয়ার আগে অন্তত একটি পণ্যের ছবি যোগ করুন।',
  'Only draft or rejected products can be deleted.': 'শুধু খসড়া বা প্রত্যাখ্যাত পণ্য মুছে ফেলা যায়।',
  'A product can have up to 6 photos.': 'একটি পণ্যে সর্বোচ্চ ৬টি ছবি রাখা যায়।',
  'Photo not found.': 'ছবিটি পাওয়া যায়নি।',
  'A submitted product must keep at least one photo.': 'জমা দেওয়া পণ্যে অন্তত একটি ছবি থাকতে হবে।',
  'Only products awaiting review can be approved or rejected.': 'শুধু পর্যালোচনার অপেক্ষায় থাকা পণ্য অনুমোদন বা প্রত্যাখ্যান করা যায়।',
  'This product is not available in the wholesale catalogue.': 'পণ্যটি এখন পাইকারি বাজারে নেই।',
  // Orders and payments
  'Only buyers can place orders.': 'শুধু পাইকারি ক্রেতারা অর্ডার দিতে পারেন।',
  'Order not found.': 'অর্ডারটি পাওয়া যায়নি।',
  'An artisan must accept this order.': 'একজন কারুশিল্পীকে অর্ডারটি গ্রহণ করতে হবে।',
  'This order is assigned to another artisan.': 'অর্ডারটি অন্য কারুশিল্পীর।',
  'This order has already been accepted.': 'অর্ডারটি ইতোমধ্যে গৃহীত হয়েছে।',
  'Only the buyer can confirm this advance.': 'শুধু ক্রেতা এই পেমেন্ট করতে পারেন।',
  'The advance is already confirmed.': 'অগ্রিম ইতোমধ্যে পরিশোধিত।',
  'This order is already fully paid.': 'অর্ডারের সম্পূর্ণ মূল্য ইতোমধ্যে পরিশোধিত।',
  'Confirm the advance before paying the balance.': 'ব্যালেন্সের আগে ৫০% অগ্রিম পরিশোধ করুন।',
  'The balance is paid after delivery.': 'অবশিষ্ট ব্যালেন্স ডেলিভারির পর পরিশোধ করা যায়।',
  'Only an admin or artisan can update delivery status.': 'শুধু কারুশিল্পী বা অ্যাডমিন ডেলিভারির অবস্থা বদলাতে পারেন।',
  'This order is not assigned to you.': 'অর্ডারটি আপনার নয়।',
  'Accept the order before updating delivery.': 'ডেলিভারি হালনাগাদের আগে অর্ডারটি গ্রহণ করুন।',
  'The advance must be confirmed before dispatch.': 'উৎপাদন বা শিপমেন্টের আগে ক্রেতার ৫০% অগ্রিম পরিশোধ প্রয়োজন।',
  'This order has already been delivered.': 'অর্ডারটি ইতোমধ্যে ডেলিভার্ড।',
  'Delivery status can only move forward.': 'ডেলিভারির অবস্থা শুধু সামনের ধাপে নেওয়া যায়।',
  'You cannot view this receipt.': 'আপনি এই রসিদ দেখতে পারবেন না।',
};

export const translateMessage = (message: string) => MESSAGES[message] || message;

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = localStorage.getItem(SESSION_KEY);
  const isForm = options.body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method || 'GET',
      headers: {
        ...(isForm || options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(options.body === undefined ? {} : { body: isForm ? (options.body as FormData) : JSON.stringify(options.body) }),
    });
  } catch {
    throw new ApiError(translateMessage('The ShilpoShikha API is not reachable.'), 0);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof result.detail === 'string'
      ? result.detail
      : Array.isArray(result.detail) ? 'Some details are missing or invalid.' : response.status === 502 ? 'The ShilpoShikha API is not reachable.' : 'Something went wrong. Please try again.';
    throw new ApiError(translateMessage(detail), response.status);
  }
  return result as T;
}

export const errorText = (error: unknown) => (error instanceof Error ? error.message : translateMessage('Something went wrong. Please try again.'));

// ----------------------------------------------------------------- adapters

const bnDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' }) : '';

export const categoryImage = (slug?: string | null) =>
  CRAFT_CATEGORIES.find((category) => category.id === slug)?.imageUrl || CRAFT_CATEGORIES[0].imageUrl;

export const toUserRole = (role: ApiUser['role']): UserRole => (role === 'buyer' ? 'wholesale_buyer' : role);

/** Fields kept only in this browser (learning progress and the demo NID check belong to other modules). */
export type LocalUserExtras = Pick<User, 'completedCourses' | 'certificates' | 'nidNumber' | 'nidStatus' | 'joinedDate'> & { name?: string };

export function toUser(apiUser: ApiUser, profile: ApiArtisanProfile | null, extras: Partial<LocalUserExtras>): User {
  const [upazila, district] = apiUser.location.includes(',')
    ? apiUser.location.split(',').map((part) => part.trim())
    : ['', apiUser.location.trim()];
  return {
    id: String(apiUser.id),
    backendId: apiUser.id,
    email: apiUser.email,
    name: extras.name || apiUser.name,
    banglaName: apiUser.name,
    phone: apiUser.phone,
    role: toUserRole(apiUser.role),
    district,
    upazila,
    nidNumber: extras.nidNumber,
    nidStatus: extras.nidStatus || (apiUser.verified ? 'verified' : 'unverified'),
    bio: profile?.bio || undefined,
    completedCourses: extras.completedCourses || [],
    certificates: extras.certificates || [],
    productionCapacity: profile?.capacity_note || undefined,
    verifiedSkills: profile?.skills.map((skill) => skill.name) || [],
    joinedDate: extras.joinedDate || bnDate(new Date().toISOString()),
  };
}

export function toProduct(item: ApiProduct): Product {
  const primary = item.images.find((image) => image.is_primary) || item.images[0];
  const slug = item.category?.slug || null;
  const status: Product['status'] = item.status === 'Draft'
    ? 'draft'
    : item.max_order_quantity < item.min_order_quantity ? 'out_of_stock' : 'active';
  return {
    id: String(item.id),
    backendId: item.id,
    artisanId: String(item.artisan.id),
    artisanNameBn: item.artisan.display_name,
    artisanDistrictBn: item.artisan.district,
    titleBn: item.name,
    titleEn: item.name_en,
    categoryId: (slug || 'nakshi_kantha') as CraftCategoryId,
    categoryNameBn: item.category?.name_bn,
    pricePerUnit: item.unit_price,
    moq: item.min_order_quantity,
    stockAvailable: item.available_stock,
    productionDays: item.production_days,
    descriptionBn: item.description,
    materialsBn: item.material.split(/[,،]/).map((part) => part.trim()).filter(Boolean),
    materialText: item.material,
    dimensions: item.dimensions,
    imageUrl: primary?.url || categoryImage(slug),
    isApproved: item.status === 'Approved',
    status,
    approvalStatus: item.status,
    reviewNote: item.review_note,
    productionCapacity: item.production_capacity,
    maxOrderQuantity: item.max_order_quantity,
    images: item.images.map((image) => ({ id: image.id, url: image.url, isPrimary: image.is_primary })),
    pricing: item.pricing
      ? {
          materialCost: item.pricing.material_cost,
          labourCost: item.pricing.labour_cost,
          labourHours: item.pricing.labour_hours,
          hourlyWage: item.pricing.hourly_wage,
          overheadCost: item.pricing.overhead_cost,
          packagingCost: item.pricing.packaging_cost,
          profitPercent: item.pricing.profit_percent,
          unitCost: item.pricing.unit_cost,
          profitAmount: item.pricing.profit_amount,
          suggestedPrice: item.pricing.suggested_price,
        }
      : null,
  };
}

export const ZONE_LABELS: Record<DeliveryZone, string> = {
  Dhaka: 'ঢাকা',
  Chattogram: 'চট্টগ্রাম',
  'Other district': 'অন্যান্য জেলা',
};

function orderStatus(item: ApiOrder): OrderStatus {
  if (item.status === 'Delivered' || item.delivery_status === 'Delivered') return 'delivered';
  if (item.delivery_status === 'In transit' || item.delivery_status === 'Picked up') return 'shipped';
  if (item.delivery_status === 'Processing') return 'in_production';
  if (item.status === 'Accepted') return 'accepted';
  return 'pending';
}

export function toOrder(item: ApiOrder): Order {
  const advance = item.payments.find((payment) => payment.kind === 'advance');
  const balance = item.payments.find((payment) => payment.kind === 'balance');
  const latest = item.payments[item.payments.length - 1];
  return {
    id: String(item.id),
    backendId: item.id,
    orderNumber: `SS-${String(item.id).padStart(5, '0')}`,
    buyerId: String(item.buyer_id),
    buyerName: item.buyer,
    buyerPhone: item.buyer_phone,
    buyerDistrict: ZONE_LABELS[item.zone] || item.zone,
    artisanId: item.artisan_id ? String(item.artisan_id) : '',
    artisanName: item.artisan,
    productId: item.product_id ? String(item.product_id) : '',
    productTitle: item.product,
    productImage: item.product_image || categoryImage(item.category_slug),
    unitPrice: item.unit_price,
    quantity: item.quantity,
    subtotal: item.subtotal,
    deliveryCharge: item.delivery_charge,
    totalAmount: item.total_amount,
    advanceAmount: item.advance_amount,
    balanceAmount: item.balance_amount,
    advancePaid: item.payment_status === 'Advance paid' || item.payment_status === 'Fully paid',
    advancePaidAt: bnDate(advance?.created_at) || undefined,
    balancePaid: item.payment_status === 'Fully paid',
    balancePaidAt: bnDate(balance?.created_at) || undefined,
    paymentMethod: latest?.method.replace('Simulated ', ''),
    transactionId: latest?.reference,
    status: orderStatus(item),
    deliveryPartner: item.carrier || 'এখনো নির্ধারিত হয়নি',
    trackingNumber: item.tracking_code || 'শিপমেন্টের পর দেওয়া হবে',
    deliveryAddress: item.delivery_address || ZONE_LABELS[item.zone] || item.zone,
    estimatedDeliveryDate: item.estimated_delivery ? bnDate(item.estimated_delivery) : 'উৎপাদন সময় অনুযায়ী',
    agreementTermsAccepted: true,
    createdAt: bnDate(item.created_at),
    notes: item.notes || undefined,
    zone: item.zone,
    paymentStatus: item.payment_status,
    deliveryStatus: item.delivery_status,
  };
}

export async function fetchCatalogue(): Promise<Product[]> {
  const items: ApiProduct[] = [];
  for (let page = 1; page < 50; page += 1) {
    const result = await api<{ items: ApiProduct[]; total: number }>(`/api/catalogue?page=${page}&page_size=50`);
    items.push(...result.items);
    if (items.length >= result.total || result.items.length === 0) break;
  }
  return items.map(toProduct);
}

/** Same rule as backend calculate_order (zone base + ৳15 per piece; advance = 50% of goods only). */
export const ZONE_BASE_CHARGE: Record<DeliveryZone, number> = { Dhaka: 120, Chattogram: 220, 'Other district': 300 };
export const PER_PIECE_DELIVERY = 15;

export function orderTotals(quantity: number, unitPrice: number, zone: DeliveryZone) {
  const base = ZONE_BASE_CHARGE[zone];
  const subtotal = quantity * unitPrice;
  const deliveryCharge = base + quantity * PER_PIECE_DELIVERY;
  const advanceAmount = Math.ceil(subtotal / 2);
  return { subtotal, deliveryCharge, advanceAmount, balanceAmount: subtotal - advanceAmount, totalAmount: subtotal + deliveryCharge };
}

/** Same rule as backend labour_from_hours: hours × hourly wage, rounded half up to whole taka. */
export const labourFromHours = (hours: number, hourlyWage: number) =>
  Math.floor(Math.round((Number(hours) || 0) * (Number(hourlyWage) || 0) * 1000) / 1000 + 0.5);

/** Same rule as backend calculate_price: costs in ৳ per piece, profit as % of total cost (no bulk discount). */
export function calculatePrice(costs: { material: number; labour: number; overhead: number; packaging: number; profitPercent: number }) {
  const unitCost = [costs.material, costs.labour, costs.overhead, costs.packaging].reduce((sum, value) => sum + (Number(value) || 0), 0);
  const profitAmount = Math.floor((unitCost * (Number(costs.profitPercent) || 0) + 50) / 100);
  return { unitCost, profitAmount, suggestedPrice: unitCost + profitAmount };
}

export const bn = (value: number) => (Number(value) || 0).toLocaleString('bn-BD');
export const taka = (value: number) => `৳${bn(value)}`;

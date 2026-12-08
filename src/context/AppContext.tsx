import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  User,
  Product,
  Certificate,
  Order,
  ProjectSubmission,
  NotificationItem,
  CraftCategory,
  Course,
  Lesson,
  DeliveryZone,
} from '../types';
import {
  INITIAL_USERS,
  INITIAL_CERTIFICATES,
  INITIAL_SUBMISSIONS,
  INITIAL_NOTIFICATIONS,
} from '../data/initialData';
import { CRAFT_CATEGORIES, COURSES } from '../data/craftData';
import {
  ApiDashboard,
  ApiError,
  ApiOrder,
  ApiUser,
  ApiWorkspace,
  LocalUserExtras,
  SESSION_KEY,
  api,
  errorText,
  fetchCatalogue,
  toOrder,
  toUser,
} from '../services/api';

type Tab = 'learn' | 'market' | 'pricing' | 'orders' | 'profile' | 'admin';
export type OrderAction = 'accept' | 'start_production' | 'ship' | 'deliver';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
  role: 'learner' | 'artisan' | 'buyer';
  phone: string;
  location: string;
}

export interface NewOrderInput {
  productId: number;
  quantity: number;
  zone: DeliveryZone;
  deliveryAddress: string;
  buyerPhone: string;
  notes: string;
}

/** Costs carried from the fair-price calculator into the artisan's new-product form. */
export interface PricingDraft {
  categoryId: string;
  materialCost: number;
  labourHours: number;
  hourlyWage: number;
  overheadCost: number;
  packagingCost: number;
  profitPercent: number;
}

/** Browser-only fields: learning progress (Module A) and the demo NID check. */
type Extras = Partial<LocalUserExtras> & Partial<Pick<User, 'banglaName' | 'phone' | 'district' | 'upazila'>>;

interface AppContextType {
  // Account (FastAPI)
  currentUser: User;
  isSignedIn: boolean;
  authReady: boolean;
  apiError: string | null;
  demoEnabled: boolean;
  demoPersonas: ApiUser[];
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  demoSignIn: (userId: number) => Promise<void>;
  signOut: () => Promise<void>;
  isAndroidView: boolean;
  setIsAndroidView: (val: boolean) => void;

  // Active view & navigation
  activeTab: Tab;
  setActiveTab: (tab: Tab) => void;

  // Learning state (Module A, browser only)
  selectedCategory: CraftCategory | null;
  setSelectedCategory: (cat: CraftCategory | null) => void;
  selectedCourse: Course | null;
  setSelectedCourse: (course: Course | null) => void;
  selectedLesson: Lesson | null;
  setSelectedLesson: (lesson: Lesson | null) => void;
  completedLessonIds: string[];
  markLessonComplete: (lessonId: string) => void;

  // Modals & Drawers
  isAiDrawerOpen: boolean;
  setIsAiDrawerOpen: (open: boolean) => void;
  activeQuizLessonId: string | null;
  setActiveQuizLessonId: (id: string | null) => void;
  activeProjectLessonId: string | null;
  setActiveProjectLessonId: (id: string | null) => void;
  activeCertificate: Certificate | null;
  setActiveCertificate: (cert: Certificate | null) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  isNotificationOpen: boolean;
  setIsNotificationOpen: (open: boolean) => void;

  // Projects & Certificates (Module A, browser only)
  submissions: ProjectSubmission[];
  addSubmission: (sub: Omit<ProjectSubmission, 'id' | 'submittedAt'>) => void;
  reviewSubmission: (id: string, status: 'approved' | 'rejected', score: number, feedback?: string) => void;
  certificates: Certificate[];
  generateCertificate: (userId: string, courseId: string) => Certificate;
  verifyCertificateNumber: (certNo: string) => Certificate | null;

  // Artisan workspace (FastAPI)
  artisanWorkspace: ApiWorkspace | null;
  refreshWorkspace: () => Promise<void>;
  pricingDraft: PricingDraft | null;
  setPricingDraft: (draft: PricingDraft | null) => void;

  // Wholesale catalogue (FastAPI): approved products from active sellers
  products: Product[];
  catalogueLoading: boolean;
  refreshCatalogue: () => Promise<void>;
  selectedProduct: Product | null;
  setSelectedProduct: (product: Product | null) => void;

  // Orders & Payments (FastAPI)
  orders: Order[];
  ordersLoading: boolean;
  refreshOrders: () => Promise<void>;
  createOrder: (input: NewOrderInput) => Promise<Order>;
  advanceOrder: (order: Order, action: OrderAction, carrier?: string) => Promise<void>;
  processPayment: (order: Order, type: 'advance' | 'balance', method: 'bKash' | 'Nagad' | 'Rocket' | 'Bank') => Promise<void>;

  // Admin counts (FastAPI)
  dashboard: ApiDashboard | null;
  refreshDashboard: () => Promise<void>;

  // Notifications (browser only)
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addNotification: (title: string, message: string, type: NotificationItem['type']) => void;

  // User Profile
  updateUserProfile: (updated: Partial<User>) => Promise<void>;
  verifyNidDemo: (nid: string) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const EXTRAS_KEY = 'shilposhikha_user_extras';
const GUEST_ID = 'guest';
const GUEST_USER: User = {
  id: GUEST_ID,
  name: 'Guest',
  banglaName: 'অতিথি',
  phone: '',
  role: 'learner',
  district: '',
  upazila: '',
  nidStatus: 'unverified',
  completedCourses: [],
  certificates: [],
  verifiedSkills: [],
  joinedDate: '',
};
const DEFAULT_CARRIER = 'Steadfast Wholesale Cargo';
const bnToday = () => new Date().toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' });

function readJson<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** First sign-in in this browser: a seeded demo persona keeps the mock learning history of the matching sample user. */
function initialExtras(apiUser: ApiUser): Extras {
  const sample = INITIAL_USERS.find((user) => user.banglaName === apiUser.name);
  if (!sample) return { joinedDate: bnToday() };
  return {
    name: sample.name,
    completedCourses: sample.completedCourses,
    certificates: sample.certificates,
    nidNumber: sample.nidNumber,
    nidStatus: sample.nidStatus,
    joinedDate: sample.joinedDate,
  };
}

const TAB_KEY = 'shilposhikha-tab';
const TABS: Tab[] = ['learn', 'market', 'pricing', 'orders', 'profile', 'admin'];

function savedTab(): Tab {
  try {
    const tab = sessionStorage.getItem(TAB_KEY) as Tab | null;
    return tab && TABS.includes(tab) ? tab : 'learn';
  } catch {
    return 'learn';
  }
}

interface AppProviderProps {
  children: React.ReactNode;
  /** Owned by the app root so the Android frame can replace the whole app (see useViewMode). */
  isAndroidView: boolean;
  setIsAndroidView: (val: boolean) => void;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children, isAndroidView, setIsAndroidView }) => {
  // ---------------------------------------------------------------- account
  const [authUser, setAuthUser] = useState<ApiUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [demoEnabled, setDemoEnabled] = useState(false);
  const [demoPersonas, setDemoPersonas] = useState<ApiUser[]>([]);
  const [extras, setExtras] = useState<Record<string, Extras>>(() => readJson(EXTRAS_KEY, {}));

  // The open tab survives switching between the Android frame and the full-width view.
  const [activeTab, setActiveTab] = useState<Tab>(savedTab);
  useEffect(() => {
    try {
      sessionStorage.setItem(TAB_KEY, activeTab);
    } catch {
      /* not remembered */
    }
  }, [activeTab]);

  // Learning navigation
  const [selectedCategory, setSelectedCategory] = useState<CraftCategory | null>(null);
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [completedLessonIds, setCompletedLessonIds] = useState<string[]>(() =>
    readJson('shilposhathi_completed_lessons', ['lesson-nk-1'])
  );

  // Modals
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [activeQuizLessonId, setActiveQuizLessonId] = useState<string | null>(null);
  const [activeProjectLessonId, setActiveProjectLessonId] = useState<string | null>(null);
  const [activeCertificate, setActiveCertificate] = useState<Certificate | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Browser-only entities (Module A and notifications)
  const [submissions, setSubmissions] = useState<ProjectSubmission[]>(() => readJson('shilposhathi_submissions', INITIAL_SUBMISSIONS));
  const [certificates, setCertificates] = useState<Certificate[]>(() => readJson('shilposhathi_certificates', INITIAL_CERTIFICATES));
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => readJson('shilposhathi_notifications', INITIAL_NOTIFICATIONS));

  // Backend entities
  const [artisanWorkspace, setArtisanWorkspace] = useState<ApiWorkspace | null>(null);
  const [pricingDraft, setPricingDraft] = useState<PricingDraft | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [dashboard, setDashboard] = useState<ApiDashboard | null>(null);

  useEffect(() => {
    // Products, orders and the user now live in the API; drop the old mock copies.
    ['shilposhathi_user', 'shilposhathi_products', 'shilposhathi_orders'].forEach((key) => localStorage.removeItem(key));
  }, []);
  useEffect(() => localStorage.setItem(EXTRAS_KEY, JSON.stringify(extras)), [extras]);
  useEffect(() => localStorage.setItem('shilposhathi_completed_lessons', JSON.stringify(completedLessonIds)), [completedLessonIds]);
  useEffect(() => localStorage.setItem('shilposhathi_submissions', JSON.stringify(submissions)), [submissions]);
  useEffect(() => localStorage.setItem('shilposhathi_certificates', JSON.stringify(certificates)), [certificates]);
  useEffect(() => localStorage.setItem('shilposhathi_notifications', JSON.stringify(notifications)), [notifications]);

  const currentUserId = authUser ? String(authUser.id) : GUEST_ID;
  const currentUser = useMemo<User>(() => {
    const own = extras[currentUserId] || {};
    if (!authUser) return { ...GUEST_USER, ...own };
    return toUser(authUser, artisanWorkspace?.profile || null, own);
  }, [authUser, artisanWorkspace, extras, currentUserId]);

  // A remembered admin tab is only valid for an admin.
  useEffect(() => {
    if (authReady && activeTab === 'admin' && currentUser.role !== 'admin') setActiveTab('learn');
  }, [authReady, activeTab, currentUser.role]);

  const updateExtras = useCallback((userId: string, patch: (current: Extras) => Extras) => {
    setExtras((prev) => ({ ...prev, [userId]: patch(prev[userId] || {}) }));
  }, []);

  const addNotification = useCallback((titleBn: string, messageBn: string, type: NotificationItem['type']) => {
    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      titleBn,
      messageBn,
      type,
      read: false,
      timestamp: 'এইমাত্র',
    };
    setNotifications((prev) => [newNotif, ...prev]);
  }, []);

  // ------------------------------------------------------------ data loading
  const refreshWorkspace = useCallback(async () => {
    if (!authUser || !['learner', 'artisan'].includes(authUser.role)) {
      setArtisanWorkspace(null);
      return;
    }
    setArtisanWorkspace(await api<ApiWorkspace>('/api/artisan/me'));
  }, [authUser]);

  const refreshCatalogue = useCallback(async () => {
    if (!authUser) {
      setProducts([]);
      return;
    }
    setCatalogueLoading(true);
    try {
      setProducts(await fetchCatalogue());
    } finally {
      setCatalogueLoading(false);
    }
  }, [authUser]);

  const refreshOrders = useCallback(async () => {
    if (!authUser) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    try {
      setOrders((await api<ApiOrder[]>('/api/orders')).map(toOrder));
    } finally {
      setOrdersLoading(false);
    }
  }, [authUser]);

  const refreshDashboard = useCallback(async () => {
    setDashboard(authUser ? await api<ApiDashboard>('/api/dashboard') : null);
  }, [authUser]);

  /** Re-reads the signed-in user (an approved seller request turns a learner into an artisan). */
  const reloadAccount = useCallback(async () => {
    if (!localStorage.getItem(SESSION_KEY)) return;
    const me = await api<ApiUser>('/api/auth/me');
    setAuthUser((prev) => (prev && prev.id === me.id && prev.role === me.role && prev.name === me.name && prev.phone === me.phone && prev.location === me.location ? prev : me));
  }, []);

  // Initial session check and demo personas
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const personas = await api<{ enabled: boolean; personas: ApiUser[] }>('/api/auth/demo-personas');
        if (active) {
          setDemoEnabled(personas.enabled);
          setDemoPersonas(personas.personas);
        }
        if (localStorage.getItem(SESSION_KEY)) {
          const me = await api<ApiUser>('/api/auth/me');
          if (active) setAuthUser(me);
        }
        if (active) setApiError(null);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          localStorage.removeItem(SESSION_KEY);
        } else if (active) {
          setApiError(errorText(error));
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load everything the signed-in user can see
  useEffect(() => {
    if (!authReady) return;
    const tasks = [refreshWorkspace(), refreshCatalogue(), refreshOrders(), refreshDashboard()];
    Promise.all(tasks).catch((error) => setApiError(errorText(error)));
  }, [authReady, refreshWorkspace, refreshCatalogue, refreshOrders, refreshDashboard]);

  const startSession = useCallback((result: { user: ApiUser; access_token: string }) => {
    localStorage.setItem(SESSION_KEY, result.access_token);
    setExtras((prev) => (prev[String(result.user.id)] ? prev : { ...prev, [String(result.user.id)]: initialExtras(result.user) }));
    setApiError(null);
    setAuthUser(result.user);
  }, []);

  const signIn = async (email: string, password: string) => {
    startSession(await api<{ user: ApiUser; access_token: string }>('/api/auth/login', { method: 'POST', body: { email, password } }));
  };

  const register = async (input: RegisterInput) => {
    startSession(await api<{ user: ApiUser; access_token: string }>('/api/auth/register', { method: 'POST', body: input }));
    addNotification('অ্যাকাউন্ট তৈরি হয়েছে 🎉', 'শিল্পশিখায় স্বাগতম! প্রোফাইল ট্যাব থেকে আপনার তথ্য সম্পূর্ণ করুন।', 'artisan');
  };

  const demoSignIn = async (userId: number) => {
    startSession(await api<{ user: ApiUser; access_token: string }>('/api/auth/demo-login', { method: 'POST', body: { user_id: userId } }));
  };

  const signOut = async () => {
    await api('/api/auth/logout', { method: 'POST' }).catch(() => null);
    localStorage.removeItem(SESSION_KEY);
    setAuthUser(null);
    setArtisanWorkspace(null);
    setSelectedProduct(null);
    if (activeTab === 'admin') setActiveTab('learn');
  };

  // -------------------------------------------------------- learning (local)
  const markLessonComplete = (lessonId: string) => {
    if (!completedLessonIds.includes(lessonId)) {
      setCompletedLessonIds((prev) => [...prev, lessonId]);
      addNotification(
        'পাঠ সফলভাবে সম্পন্ন হয়েছে ✅',
        'আপনি পাঠটি শেষ করেছেন। এবার কুইজ বা ব্যবহারিক প্রকল্পে অংশগ্রহণ করুন।',
        'lesson'
      );
    }
  };

  const addSubmission = (sub: Omit<ProjectSubmission, 'id' | 'submittedAt'>) => {
    const newSub: ProjectSubmission = { ...sub, id: `sub-${Date.now()}`, submittedAt: bnToday() };
    setSubmissions((prev) => [newSub, ...prev]);
    addNotification(
      'ব্যবহারিক প্রকল্প জমা হয়েছে 📤',
      sub.assessmentSource === 'gemini'
        ? `"${sub.projectTitle}"-এর Gemini প্রাথমিক পর্যালোচনা সংরক্ষিত হয়েছে; প্রশিক্ষকের চূড়ান্ত মূল্যায়ন অপেক্ষমাণ।`
        : `"${sub.projectTitle}" প্রশিক্ষকের পর্যালোচনার জন্য জমা হয়েছে। Gemini মূল্যায়ন চালানো হয়নি।`,
      'project'
    );
  };

  const reviewSubmission = (id: string, status: 'approved' | 'rejected', score: number, feedback?: string) => {
    setSubmissions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status, score, trainerFeedback: feedback, reviewedAt: bnToday() } : s))
    );
    if (status === 'approved') {
      addNotification(
        'প্রকল্প অনুমোদিত হয়েছে! 🎉',
        `আপনার জমা দেওয়া কাজ ট্রেইনার কর্তৃক অনুমোদিত হয়েছে (স্কোর: ${score}%)।`,
        'project'
      );
    } else {
      addNotification(
        'প্রকল্প সংশোধনের অনুরোধ ⚠️',
        feedback || 'অনুগ্রহ করে ফিডব্যাক অনুযায়ী প্রকল্পটি পুনরায় সংশোধন করে জমা দিন।',
        'project'
      );
    }
  };

  const generateCertificate = (userId: string, courseId: string): Certificate => {
    const targetCourse = COURSES.find((c) => c.id === courseId);
    const targetCategory = CRAFT_CATEGORIES.find((cat) => cat.id === targetCourse?.categoryId);
    const randomHex = Math.random().toString(36).substring(2, 8).toUpperCase();
    const certNumber = `SS-2026-${(targetCategory?.id || 'CR').substring(0, 2).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const newCert: Certificate = {
      id: `cert-${Date.now()}`,
      certificateNumber: certNumber,
      userId,
      userNameBn: currentUser.banglaName || currentUser.name,
      courseId,
      courseTitleBn: targetCourse?.titleBn || 'হস্তশিল্প কোর্স',
      craftCategoryBn: targetCategory?.nameBn || 'হস্তশিল্প',
      issueDate: bnToday(),
      gradeBn: 'এ+ (চমৎকার দক্ষতা)',
      verificationHash: randomHex,
    };

    setCertificates((prev) => [newCert, ...prev]);
    updateExtras(currentUserId, (prev) => ({
      ...prev,
      certificates: [...new Set([...(prev.certificates || []), certNumber])],
      completedCourses: [...new Set([...(prev.completedCourses || []), courseId])],
    }));

    addNotification(
      'নতুন সনদপত্র প্রদান করা হয়েছে! 🏆',
      `অভিনন্দন! আপনার "${targetCourse?.titleBn}" কোর্সের সনদপত্র তৈরি হয়েছে (সনদ নং: ${certNumber})।`,
      'lesson'
    );
    return newCert;
  };

  const verifyCertificateNumber = (certNo: string): Certificate | null => {
    const normalized = certNo.trim().toUpperCase();
    return certificates.find((c) => c.certificateNumber.toUpperCase() === normalized) || null;
  };

  // ---------------------------------------------------------- orders (API)
  const createOrder = async (input: NewOrderInput): Promise<Order> => {
    const created = toOrder(
      await api<ApiOrder>('/api/orders', {
        method: 'POST',
        body: {
          product_id: input.productId,
          quantity: input.quantity,
          zone: input.zone,
          delivery_address: input.deliveryAddress,
          buyer_phone: input.buyerPhone,
          notes: input.notes,
        },
      })
    );
    addNotification(
      'পাইকারি অর্ডার তৈরি হয়েছে 📋',
      `অর্ডার #${created.orderNumber} কারুশিল্পীর কাছে পাঠানো হয়েছে। ৫০% অগ্রিম পরিশোধ করে উৎপাদন নিশ্চিত করুন।`,
      'order'
    );
    await Promise.all([refreshOrders(), refreshCatalogue(), refreshDashboard()]);
    return created;
  };

  const advanceOrder = async (order: Order, action: OrderAction, carrier?: string) => {
    const id = order.backendId ?? Number(order.id);
    if (action === 'accept') {
      await api(`/api/orders/${id}/accept`, { method: 'PATCH' });
    } else {
      const status = { start_production: 'Processing', ship: 'In transit', deliver: 'Delivered' }[action];
      const partner = carrier || (order.deliveryPartner && !order.deliveryPartner.startsWith('এখনো') ? order.deliveryPartner : DEFAULT_CARRIER);
      await api(`/api/orders/${id}/shipment`, { method: 'PATCH', body: { status, carrier: partner } });
    }
    const messages: Record<OrderAction, string> = {
      accept: 'অর্ডারটি গ্রহণ করা হয়েছে।',
      start_production: 'উৎপাদন শুরু হয়েছে।',
      ship: 'কার্গো প্রেরণ করা হয়েছে।',
      deliver: 'ডেলিভারি সম্পন্ন হয়েছে।',
    };
    addNotification('অর্ডার স্ট্যাটাস আপডেট 🚚', `#${order.orderNumber}: ${messages[action]}`, 'delivery');
    await Promise.all([refreshOrders(), refreshDashboard()]);
  };

  const processPayment = async (order: Order, type: 'advance' | 'balance', method: 'bKash' | 'Nagad' | 'Rocket' | 'Bank') => {
    const id = order.backendId ?? Number(order.id);
    await api(`/api/orders/${id}/payments`, { method: 'POST', body: { kind: type, method } });
    addNotification(
      'পেমেন্ট নিশ্চিতকরণ সফল 💳',
      `${type === 'advance' ? '৫০% অগ্রিম' : 'অবশিষ্ট ৫০% ব্যালেন্স'} সফলভাবে পরিশোধিত হয়েছে (${method}, ডেমো)।`,
      'payment'
    );
    await Promise.all([refreshOrders(), refreshDashboard()]);
  };

  // ---------------------------------------------------------- notifications
  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // ------------------------------------------------------------- profile
  /** Name, phone and location are saved to the API; the English name and NID demo stay in this browser. */
  const updateUserProfile = async (updated: Partial<User>) => {
    if (!authUser) {
      updateExtras(GUEST_ID, (prev) => ({ ...prev, ...updated }));
      return;
    }
    const district = updated.district ?? currentUser.district;
    const upazila = updated.upazila ?? currentUser.upazila;
    const saved = await api<ApiUser>('/api/auth/me', {
      method: 'PATCH',
      body: {
        name: (updated.banglaName ?? currentUser.banglaName).trim(),
        phone: (updated.phone ?? currentUser.phone).trim(),
        location: [upazila, district].filter(Boolean).join(', '),
      },
    });
    setAuthUser(saved);
    if (updated.name !== undefined) updateExtras(currentUserId, (prev) => ({ ...prev, name: updated.name }));
  };

  const verifyNidDemo = (nid: string) => {
    updateExtras(currentUserId, (prev) => ({ ...prev, nidNumber: nid, nidStatus: 'verified' }));
    addNotification(
      'জাতীয় পরিচয়পত্র যাচাই (ডেমো) ✅',
      'ডেমো যাচাই: এনআইডি নম্বরটি এই ব্রাউজারে সংরক্ষিত হয়েছে। প্রকৃত সরকারি যাচাই সংযুক্ত নয়।',
      'artisan'
    );
  };

  // Keep the account in sync after workspace changes (seller approval changes the role).
  const refreshWorkspaceAndAccount = useCallback(async () => {
    await reloadAccount();
    await refreshWorkspace();
  }, [reloadAccount, refreshWorkspace]);

  return (
    <AppContext.Provider
      value={{
        currentUser,
        isSignedIn: Boolean(authUser),
        authReady,
        apiError,
        demoEnabled,
        demoPersonas,
        signIn,
        register,
        demoSignIn,
        signOut,
        isAndroidView,
        setIsAndroidView,
        activeTab,
        setActiveTab,
        selectedCategory,
        setSelectedCategory,
        selectedCourse,
        setSelectedCourse,
        selectedLesson,
        setSelectedLesson,
        completedLessonIds,
        markLessonComplete,
        isAiDrawerOpen,
        setIsAiDrawerOpen,
        activeQuizLessonId,
        setActiveQuizLessonId,
        activeProjectLessonId,
        setActiveProjectLessonId,
        activeCertificate,
        setActiveCertificate,
        isAuthModalOpen,
        setIsAuthModalOpen,
        isNotificationOpen,
        setIsNotificationOpen,
        submissions,
        addSubmission,
        reviewSubmission,
        certificates,
        generateCertificate,
        verifyCertificateNumber,
        artisanWorkspace,
        refreshWorkspace: refreshWorkspaceAndAccount,
        pricingDraft,
        setPricingDraft,
        products,
        catalogueLoading,
        refreshCatalogue,
        selectedProduct,
        setSelectedProduct,
        orders,
        ordersLoading,
        refreshOrders,
        createOrder,
        advanceOrder,
        processPayment,
        dashboard,
        refreshDashboard,
        notifications,
        markNotificationRead,
        markAllNotificationsRead,
        addNotification,
        updateUserProfile,
        verifyNidDemo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

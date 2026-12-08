export type UserRole = 'learner' | 'artisan' | 'customer' | 'wholesale_buyer' | 'admin';

// Backend (FastAPI) values used by the marketplace, order and approval screens.
export type ApprovalStatus = 'Draft' | 'Pending' | 'Approved' | 'Rejected';
export type DeliveryZone = 'Dhaka' | 'Chattogram' | 'Other district';

export interface User {
  id: string;
  backendId?: number; // set when signed in to the API; undefined for the guest
  email?: string;
  name: string;
  banglaName: string;
  phone: string;
  role: UserRole;
  district: string;
  upazila: string;
  nidNumber?: string;
  nidStatus: 'unverified' | 'pending' | 'verified';
  businessDocStatus?: 'unverified' | 'pending' | 'verified';
  avatarUrl?: string;
  bio?: string;
  completedCourses: string[];
  certificates: string[];
  productionCapacity?: string;
  verifiedSkills: string[];
  joinedDate: string;
}

export type CraftCategoryId =
  | 'hogla'
  | 'jute'
  | 'water_hyacinth'
  | 'bamboo'
  | 'cane'
  | 'nakshi_kantha'
  | 'shataranji';

export interface CraftCategory {
  id: CraftCategoryId;
  nameEn: string;
  nameBn: string;
  taglineBn: string;
  descriptionBn: string;
  historyBn: string;
  materialsBn: string[];
  toolsBn: string[];
  difficultyBn: 'প্রাথমিক' | 'মাঝারি' | 'উচ্চতর';
  locationsBn: string[];
  imageUrl: string;
  coursesCount: number;
  productsCount: number;
  marketReferencePriceBn: string;
}

export interface Course {
  id: string;
  categoryId: CraftCategoryId;
  titleBn: string;
  titleEn: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  levelBn: string;
  durationBn: string;
  totalLessons: number;
  descriptionBn: string;
  badgeTitleBn: string;
}

export interface LessonStep {
  stepNumber: number;
  titleBn: string;
  instructionBn: string;
  tipBn?: string;
}

export interface CommonMistake {
  mistakeBn: string;
  solutionBn: string;
}

export interface Lesson {
  id: string;
  courseId: string;
  categoryId: CraftCategoryId;
  titleBn: string;
  titleEn: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  durationMinutes: number;
  objectivesBn: string[];
  introductionBn: string;
  materialsBn: string[];
  toolsBn: string[];
  steps: LessonStep[];
  demonstrationImage?: string;
  commonMistakes: CommonMistake[];
  safetyInstructionsBn: string[];
  practiceActivityBn: string;
  quizId: string;
  practicalProjectId: string;
}

export interface QuizQuestion {
  id: string;
  questionBn: string;
  optionsBn: string[];
  correctOptionIndex: number;
  explanationBn: string;
}

export interface Quiz {
  id: string;
  lessonId: string;
  titleBn: string;
  passPercentage: number;
  questions: QuizQuestion[];
}

export interface PracticalProject {
  id: string;
  lessonId: string;
  titleBn: string;
  instructionsBn: string;
  requirementsBn: string[];
  sampleImageUrl?: string;
}

export interface AiProjectFeedback {
  score: number;
  isApproved: boolean;
  strengths: string[];
  areasForImprovement: string[];
  overallFeedback: string;
  badgeEarned: string;
}

export interface ProjectSubmission {
  id: string;
  projectId: string;
  lessonId: string;
  userId: string;
  userName: string;
  userPhone: string;
  craftCategory: string;
  projectTitle: string;
  description: string;
  photoUrl: string;
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
  assessmentSource?: 'gemini' | 'not_run' | 'demo-seed';
  score?: number;
  aiFeedback?: AiProjectFeedback;
  trainerFeedback?: string;
  reviewedAt?: string;
}

export interface Certificate {
  id: string;
  certificateNumber: string;
  userId: string;
  userNameBn: string;
  courseId: string;
  courseTitleBn: string;
  craftCategoryBn: string;
  issueDate: string;
  gradeBn: string;
  verificationHash: string;
}

export interface Product {
  id: string;
  artisanId: string;
  artisanNameBn: string;
  artisanDistrictBn: string;
  titleBn: string;
  titleEn: string;
  categoryId: CraftCategoryId;
  pricePerUnit: number;
  moq: number; // Minimum Order Quantity (usually 20)
  stockAvailable: number;
  productionDays: number;
  descriptionBn: string;
  materialsBn: string[];
  dimensions: string;
  imageUrl: string;
  isApproved: boolean;
  status: 'active' | 'out_of_stock' | 'draft';
  // Present on products loaded from the API
  backendId?: number;
  categoryNameBn?: string;
  materialText?: string;
  approvalStatus?: ApprovalStatus;
  reviewNote?: string;
  productionCapacity?: number; // pieces per month
  maxOrderQuantity?: number; // ready stock + one month of capacity
  images?: ProductImageInfo[];
  pricing?: ProductPricing | null; // owner and admin only
}

export interface ProductImageInfo {
  id: number;
  url: string;
  isPrimary: boolean;
}

export interface ProductPricing {
  materialCost: number;
  labourCost: number;
  labourHours: number | null;
  hourlyWage: number | null;
  overheadCost: number;
  packagingCost: number;
  profitPercent: number;
  unitCost: number;
  profitAmount: number;
  suggestedPrice: number;
}

export interface FairPricingCalculation {
  materialCost: number;
  labourHours: number;
  hourlyWage: number;
  labourCost: number;
  overheadCost: number;
  packagingCost: number;
  profitPercentage: number;
  profitAmount: number;
  unitFairPrice: number;
  suggestedWholesalePrice: number;
  craftCategory: CraftCategoryId;
}

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'in_production'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'rejected'
  | 'cancelled';

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  buyerDistrict: string;
  artisanId: string;
  artisanName: string;
  productId: string;
  productTitle: string;
  productImage: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
  deliveryCharge: number;
  totalAmount: number;
  advanceAmount: number; // 50% of the product subtotal
  balanceAmount: number; // remaining 50% of the product subtotal (delivery is charged separately)
  advancePaid: boolean;
  advancePaidAt?: string;
  balancePaid: boolean;
  balancePaidAt?: string;
  paymentMethod?: string;
  transactionId?: string;
  status: OrderStatus;
  deliveryPartner: string;
  trackingNumber: string;
  deliveryAddress: string;
  estimatedDeliveryDate: string;
  agreementTermsAccepted: boolean;
  createdAt: string;
  notes?: string;
  // Present on orders loaded from the API
  backendId?: number;
  zone?: DeliveryZone;
  paymentStatus?: string;
  deliveryStatus?: string;
}

export interface NotificationItem {
  id: string;
  titleBn: string;
  messageBn: string;
  type: 'lesson' | 'quiz' | 'project' | 'order' | 'payment' | 'delivery' | 'artisan';
  read: boolean;
  timestamp: string;
}

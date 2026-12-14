export type UserRole = 'WAREHOUSE' | 'MANAGER' | 'FINANCE' | 'TEHRAN_HQ';

export type RequestUrgency = 'EMERGENCY' | 'HIGH' | 'MEDIUM' | 'LOW';

export type RequestStatus =
  | 'SUBMITTED_BY_WAREHOUSE'
  | 'REJECTED_BY_MANAGER'
  | 'APPROVED_BY_MANAGER'
  | 'FINANCE_COMPLETED'
  | 'SENT_TO_TEHRAN';

export type ProductionImpact =
  | 'FULL_STOP' // توقف کامل خط تولید
  | 'NEXT_SHIFT_RISK' // ریسک توقف در شیفت بعدی
  | 'EFFICIENCY_DROP' // افت راندمان و کیفیت
  | 'NO_IMPACT'; // بدون تاثیر مستقیم بر خط

export type PenaltyContractRisk =
  | 'HEAVY_PENALTY' // جریمه سنگین قراردادی / دموراژ / تعلیق
  | 'PROJECT_DELAY' // تاخیر در تحویل به مشتری
  | 'NO_PENALTY'; // بدون جریمه قراردادی

export type PriorityRank = 'A_CRITICAL' | 'B_HIGH' | 'C_MEDIUM' | 'D_ROUTINE';

// ۱۱ واحد رسمی کارخانه مطابق دستور موکد کاربر
export const FACTORY_DEPARTMENTS = [
  'تولید',
  'برنامه ریزی',
  'کنترل کیفیت',
  'آزمایشگاه',
  'تضمین کیفیت',
  'ایمنی و بهداشت',
  'تعمیرات و نگهداری',
  'اداری و خدمات',
  'انبار',
  'مدیریت',
  'فنی و مهندسی',
] as const;

export type FactoryDepartment = typeof FACTORY_DEPARTMENTS[number] | string;

export function normalizeDepartmentName(dept: string): string {
  if (!dept) return 'تولید';
  // Normalize half-spaces or extra characters
  const trimmed = dept.trim().replace(/\u200c/g, ' ');
  if (trimmed === 'برنامه ریزی' || trimmed === 'برنامه‌ریزی') return 'برنامه ریزی';
  return dept.trim();
}

export interface ManagerApproval {
  approved: boolean;
  approvedAt?: string;
  managerName?: string;
  managerTitle?: string;
  notes?: string;
  signatureDataUrl?: string;
}

export interface PriceInquiryItem {
  id: string;
  supplierName: string;
  unitPrice: number;
  deliveryDays: number;
  paymentTerms: string;
  isSelected: boolean;
}

export interface GoodsReceiptInfo {
  isReceived: boolean;
  receivedDate?: string;
  receivedQty?: number;
  receiverName?: string;
  qcApproved?: boolean;
  qcNotes?: string;
  scrappedPartReturned?: boolean; // بازگشت قطعه داغی به انبار
}

export interface FinanceDetails {
  completed: boolean;
  completedAt?: string;
  supplierName?: string;
  purchasedQty?: number;
  unitPrice?: number; // به تومان
  totalPrice?: number; // به تومان
  invoiceNumber?: string;
  paymentMethod?: 'حواله ساتنا/پایا' | 'چک صیادی' | 'نقدی' | 'اعتباری ماهانه';
  paymentPriority?: 'بحرانی' | 'بالا' | 'عادی';
  financeOfficerName?: string;
  financeNotes?: string;
  signatureDataUrl?: string;

  // Multi-factor priority criteria
  productionImpact?: ProductionImpact;
  penaltyContractRisk?: PenaltyContractRisk;
  duePaymentDate?: string; // تاریخ سررسید پرداخت
  isDueWithin48h?: boolean; // سررسید فوری زیر ۴۸ ساعت
  leadTimeDays?: number; // روزهای کاری تا تحویل
  isSoleSupplier?: boolean; // تامین‌کننده انحصاری یا بدون جایگزین
  isCriticalSparePart?: boolean; // قطعه یدکی حیاتی ماشین‌آلات کلیدی
  hasCashDiscount?: boolean; // صرفه اقتصادی و تخفیف نقدی بالا
  priceHikeRisk?: boolean; // ریسک افزایش قیمت در روزهای آتی
  priorityScore?: number; // امتیاز اولویت ۰ تا ۱۰۰
  priorityRank?: PriorityRank;

  // Payment source: تنخواه یا مستقیم تهران
  isPettyCash?: boolean; // آیا از محل تنخواه پرداخت می‌شود؟

  // Banking Info
  supplierSheba?: string;
  supplierBank?: string;

  // Price inquiries
  inquiries?: PriceInquiryItem[];

  // Vendor rating
  vendorRating?: {
    quality: number; // 1-5
    speed: number; // 1-5
    pricing: number; // 1-5
  };

  // Goods receipt (اعلام وصول)
  goodsReceipt?: GoodsReceiptInfo;
}

export interface PurchaseRequest {
  id: string;
  trackingCode: string;
  title: string;
  category: string;
  department: FactoryDepartment;
  requestedQty: number;
  unit: string;
  urgency: RequestUrgency;
  warehouseNotes: string;
  requestedDate: string;
  registeredBy: string;
  estimatedUnitPriceTomans?: number; // برآورد واحد قیمت به تومان توسط انبار
  estimatedPriceTomans?: number; // برآورد کل مبلغ به تومان توسط انبار
  status: RequestStatus;
  warehouseApproval?: WarehouseApproval; // امضای الکترونیکی سرپرست انبار هنگام ثبت نیاز
  managerApproval: ManagerApproval;
  financeDetails: FinanceDetails;
  meetingId?: string;
  createdAt: string;
}

// مرحله ۱: ثبت نیاز و برآورد اولیه به همراه امضای سرپرست انبار
export interface WarehouseApproval {
  signed: boolean;
  signedAt?: string;
  signerName?: string;
  signerTitle?: string;
  signatureDataUrl?: string;
}

export interface HistoricalConsumptionRecord {
  itemId: string;
  itemName: string;
  category: string;
  unit: string;
  department: string;
  currentStock: number;
  safetyStock: number;
  monthlyConsumptionHistory: number[]; // تاریخچه مصرف ماه‌های اخیر
  reorderLeadTimeDays: number;
  estimatedUnitPriceTomans: number;
}

export interface StockoutPredictionResult {
  itemId: string;
  itemName: string;
  category: string;
  unit: string;
  department: string;
  currentStock: number;
  safetyStock: number;
  smaBurnRateMonthly: number; // میانگین مصرف ماهانه
  smaBurnRateDaily: number; // میانگین مصرف روزانه
  leadTimeDays: number; // زمان تدارک و تحویل کالا (روز)
  reorderPoint: number; // نقطه سفارش محاسباتی (ROP = روزانه * زمان تحویل + ذخیره اطمینان)
  daysUntilReorderPoint: number; // روزهای باقیمانده تا رسیدن به نقطه سفارش (۰ = همین امروز)
  recommendedReorderDate: string; // تاریخ شمسی پیشنهادی برای ثبت درخواست خرید جدید
  orderTimingRecommendation: string; // پیام و پیشنهاد سیستم به مدیر انبار
  daysUntilStockout: number; // تعداد روزهای تخمینی تا اتمام کامل موجودی
  estimatedStockoutDate: string; // تاریخ شمسی تخمینی اتمام موجودی
  alertLevel: 'CRITICAL' | 'WARNING' | 'SAFE'; // بحرانی (رسیده به نقطه سفارش یا زیر ذخیره اطمینان)، هشدار، امن
  recommendedOrderQty: number; // مقدار پیشنهادی سفارش خرید مجدد
  estimatedUnitPriceTomans: number; // برآورد قیمت واحد به تومان
  pendingRequestCode?: string; // کد رهگیری سفارش باز در صورت وجود
}

export interface SignatoryInfo {
  name: string;
  title: string;
  signed: boolean;
  signedAt?: string;
  signatureUrl?: string;
}

export type MeetingType = 'PURCHASE_REQUESTS' | 'CASH_REQUISITIONS';

export interface MeetingMinutes {
  id: string;
  meetingNumber: string;
  meetingDate: string;
  title: string;
  meetingType?: MeetingType; // نوع صورت‌جلسه: تدارکات خرید یا درخواست‌های وجه تهران
  factoryName: string;
  location: string;
  agenda: string;
  itemIds: string[]; // برای خریدهای عادی
  cashItemIds?: string[]; // برای درخواست‌های وجه مستقیم از تهران
  totalAmountTomans: number;
  signatories: {
    warehouseManager: SignatoryInfo;
    factoryDirector: SignatoryInfo;
    financeDirector: SignatoryInfo;
  };
  resolutionText: string;
  status: 'DRAFT' | 'READY_TO_DISPATCH' | 'SENT_TO_TEHRAN';
  tehranDispatchDate?: string;
  trackingLetterNo?: string;
}

// Cash requisition from Tehran HQ (درخواست وجه مستقیم از تهران - جدا از تنخواه)
export interface CashRequisition {
  id: string;
  trackingCode: string;
  requestedDate: string;
  amountTomans: number;
  title: string;
  reason: string;
  department: FactoryDepartment;
  beneficiaryName: string;
  shebaNumber?: string;
  bankName?: string;
  urgency: RequestUrgency;
  productionImpact: ProductionImpact;
  penaltyRisk: PenaltyContractRisk;
  dueDate: string; // تاریخ نیاز به واریز وجه
  isDueWithin48h?: boolean;
  isSoleSupplier?: boolean;
  hasCashDiscount?: boolean;
  priorityScore: number;
  priorityRank: PriorityRank;
  status: 'PENDING_MANAGER' | 'APPROVED_BY_MANAGER' | 'SENT_TO_TEHRAN' | 'PAID_BY_TEHRAN' | 'REJECTED';
  managerNotes?: string;
  managerSignatureUrl?: string;
  tehranLetterNo?: string;
  financeOfficer: string;
  paidAt?: string;
  createdAt: string;
}

// دسترسی‌های هر کاربر تعیین شده توسط مدیر اداری
export interface UserPermissions {
  canRegisterPurchase: boolean; // ثبت خرید جدید انبار
  canFinanceComplete: boolean; // تکمیل امور مالی و اولویت‌بندی
  canManagerApprove: boolean; // تایید مدیر کارخانه
  canCashRequisition: boolean; // درخواست وجه تهران
  canMeetingMinutes: boolean; // صورت‌جلسات تهران
  canAccessAnalytics: boolean; // نمودارها و آمار
  canAccessSettings: boolean; // تنظیمات و کاربران
}

// اطلاعات کاربر جهت ورود و تعیین سطح دسترسی توسط مدیر اداری
export interface AppUser {
  id: string;
  name: string; // نام و نام خانوادگی (آقای ترابی، مهندس حیدرپور، آقای شفائی و...)
  username: string; // نام کاربری ورود (مشخص شده توسط مدیر)
  password?: string; // رمز عبور کاربر (مشخص و کنترل‌شده توسط مدیر سیستم)
  role: UserRole; // نقش اصلی
  title: string; // سمت سازمانی
  department: FactoryDepartment;
  avatarBg?: string;
  permissions: UserPermissions;
  notes?: string; // توضیحات مدیر درباره کاربر
}

// تنظیمات متغیرهای امتیازدهی و اولویت‌بندی هوشمند کارخانه
export interface PriorityScoringConfig {
  // ۱. تاثیر بر توقف تولید
  weightFullStop: number; // وزن توقف کامل خط (پیش‌فرض ۳۵)
  weightNextShiftRisk: number; // وزن ریسک شیفت بعد (پیش‌فرض ۲۲)
  weightEfficiencyDrop: number; // وزن افت راندمان (پیش‌فرض ۱۲)
  weightNoImpact: number; // وزن بدون اثر (پیش‌فرض ۲)

  // ۲. جریمه قراردادی و تعهدات حقوقی
  weightHeavyPenalty: number; // وزن جریمه سنگین قرارداد / دموراژ (پیش‌فرض ۲۵)
  weightProjectDelay: number; // وزن تاخیر در تعهد به مشتری (پیش‌فرض ۱۴)
  weightNoPenalty: number; // وزن بدون جریمه (پیش‌فرض ۰)

  // ۳. فوریت زمانی درخواست انبار
  weightEmergencyUrgency: number; // وزن فوریت بحرانی (پیش‌فرض ۱۸)
  weightHighUrgency: number; // وزن فوریت بالا (پیش‌فرض ۱۲)
  weightMediumUrgency: number; // وزن فوریت متوسط (پیش‌فرض ۶)
  weightLowUrgency: number; // وزن فوریت عادی (پیش‌فرض ۲)

  // ۴. تامین‌کننده انحصاری و قطعه بحرانی
  weightSoleSupplier: number; // تامین‌کننده انحصاری / بدون جایگزین (پیش‌فرض ۱۲)
  weightCriticalPart: number; // قطعه یدکی حیاتی ماشین‌آلات (پیش‌فرض ۸)

  // ۵. صرفه اقتصادی و تخفیف نقدی و تورم
  weightCashDiscountAdvantage: number; // صرفه اقتصادی / تخفیف نقدی بالا (پیش‌فرض ۸)
  weightPriceHikeRisk: number; // ریسک جهش قیمت در روزهای آتی (پیش‌فرض ۶)

  // ۶. زمان تحویل و سررسید پرداخت
  weightFastLeadTime: number; // امتیاز تحویل سریع کمتر از ۲ روز (پیش‌فرض ۶)
  weightDueWithin48h: number; // امتیاز سررسید پرداخت فوری کمتر از ۴۸ ساعت (پیش‌فرض ۸)

  // ۷. روش پرداخت و تسهیلات نقدی
  weightChequePayment: number; // امتیاز پرداخت با چک صیادی (پیش‌فرض ۵)
  weightCreditPayment: number; // امتیاز خرید اعتباری ماهانه (پیش‌فرض ۷)
  weightCashPayment: number; // امتیاز حواله/نقدی فوری (پیش‌فرض ۳)

  // آستانه‌های تعیین رتبه‌بندی اولویت‌ها
  thresholdRankA: number; // حداقل امتیاز رتبه A بحرانی (پیش‌فرض ۷۵)
  thresholdRankB: number; // حداقل امتیاز رتبه B اولویت بالا (پیش‌فرض ۵۵)
  thresholdRankC: number; // حداقل امتیاز رتبه C متوسط (پیش‌فرض ۳۵)
}

// Settings & Budget Configuration
export interface FactorySettings {
  factoryName: string;
  location: string;
  
  // مدیران و امضاکنندگان رسمی (آقای ترابی، مهندس حیدرپور، آقای شفائی)
  managerName: string; // مدیر کارخانه (مهندس حیدرپور)
  managerTitle?: string;
  managerSignatureUrl?: string; // فایل عکس امضای الکترونیکی مدیر کارخانه

  financeManagerName: string; // مدیر مالی و اداری (آقای شفائی)
  financeManagerTitle?: string;
  financeManagerSignatureUrl?: string; // فایل عکس امضای الکترونیکی مدیر مالی و اداری

  warehouseManagerName: string; // سرپرست انبار (آقای ترابی)
  warehouseManagerTitle?: string;
  warehouseManagerSignatureUrl?: string; // فایل عکس امضای الکترونیکی سرپرست انبار

  pettyCashTotalBudgetTomans: number; // کل اعتبار تنخواه کارخانه
  monthlyDepartmentsBudget: Record<string, number>; // سقف بودجه ماهانه هر واحد
  priorityConfig: PriorityScoringConfig; // تنظیمات ضرایب اولویت‌بندی
  warehouseStockRecords: HistoricalConsumptionRecord[]; // اقلام انبار جهت پیش‌بینی نقطه سفارش
  users: AppUser[]; // کاربران سامانه تحت مدیریت مدیر اداری
}

export type AuditActionType =
  | 'LOGIN'
  | 'LOGOUT'
  | 'REQUEST_CREATE'
  | 'REQUEST_APPROVE'
  | 'REQUEST_REJECT'
  | 'FINANCE_UPDATE'
  | 'MEETING_CREATE'
  | 'SETTINGS_UPDATE'
  | 'BACKUP_RESTORE';

export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actionTitle: string; // e.g. "ثبت درخواست خرید جدید"
  actorName: string; // نام کاربر
  actorUsername: string; // نام کاربری
  actorRole: UserRole; // نقش کاربر
  actorDepartment?: string; // واحد سازمانی کاربر
  targetId?: string; // شناسه آیتم مربوطه
  targetTitle?: string; // عنوان کالا یا صورت‌جلسه
  details: string; // توضیحات و جزییات تغییرات
  timestamp: string; // ISO string
  persianDate: string; // تاریخ و ساعت فارسی
  severity?: 'INFO' | 'SUCCESS' | 'WARNING' | 'CRITICAL';
}

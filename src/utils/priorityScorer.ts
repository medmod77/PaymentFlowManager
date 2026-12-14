import {
  ProductionImpact,
  PenaltyContractRisk,
  RequestUrgency,
  PriorityRank,
  PriorityScoringConfig,
} from '../types';

export const defaultPriorityConfig: PriorityScoringConfig = {
  // ۱. توقف تولید
  weightFullStop: 35,
  weightNextShiftRisk: 22,
  weightEfficiencyDrop: 12,
  weightNoImpact: 2,

  // ۲. جریمه و تعهدات
  weightHeavyPenalty: 25,
  weightProjectDelay: 14,
  weightNoPenalty: 0,

  // ۳. فوریت اعلام انبار
  weightEmergencyUrgency: 18,
  weightHighUrgency: 12,
  weightMediumUrgency: 6,
  weightLowUrgency: 2,

  // ۴. تامین‌کننده انحصاری و قطعه بحرانی
  weightSoleSupplier: 12,
  weightCriticalPart: 8,

  // ۵. صرفه اقتصادی، تخفیف نقدی و تورم
  weightCashDiscountAdvantage: 8,
  weightPriceHikeRisk: 6,

  // ۶. زمان تحویل و سررسید پرداخت
  weightFastLeadTime: 6,
  weightDueWithin48h: 8,

  // ۷. روش پرداخت
  weightChequePayment: 5,
  weightCreditPayment: 7,
  weightCashPayment: 3,

  // آستانه‌ها
  thresholdRankA: 75,
  thresholdRankB: 55,
  thresholdRankC: 35,
};

export interface PriorityInput {
  productionImpact: ProductionImpact;
  penaltyRisk: PenaltyContractRisk;
  urgency: RequestUrgency;
  leadTimeDays?: number;
  totalPrice?: number;
  paymentMethod?: string;
  isSoleSupplier?: boolean;
  isCriticalSparePart?: boolean;
  hasCashDiscount?: boolean;
  priceHikeRisk?: boolean;
  isDueWithin48h?: boolean;
}

export interface PriorityResult {
  score: number; // 0 to 100
  rank: PriorityRank;
  rankLabel: string;
  rankBadgeClass: string;
  recommendation: string;
  breakdown: {
    productionScore: number;
    penaltyScore: number;
    urgencyScore: number;
    supplierScore: number;
    financialScore: number;
    timeScore: number;
    paymentScore: number;
  };
}

export function calculatePriorityScore(
  input: PriorityInput,
  customConfig?: PriorityScoringConfig
): PriorityResult {
  const cfg = customConfig || defaultPriorityConfig;

  // 1. Production Impact
  let productionScore = 0;
  switch (input.productionImpact) {
    case 'FULL_STOP':
      productionScore = cfg.weightFullStop;
      break;
    case 'NEXT_SHIFT_RISK':
      productionScore = cfg.weightNextShiftRisk;
      break;
    case 'EFFICIENCY_DROP':
      productionScore = cfg.weightEfficiencyDrop;
      break;
    case 'NO_IMPACT':
      productionScore = cfg.weightNoImpact;
      break;
  }

  // 2. Penalty & Contract Risk
  let penaltyScore = 0;
  switch (input.penaltyRisk) {
    case 'HEAVY_PENALTY':
      penaltyScore = cfg.weightHeavyPenalty;
      break;
    case 'PROJECT_DELAY':
      penaltyScore = cfg.weightProjectDelay;
      break;
    case 'NO_PENALTY':
      penaltyScore = cfg.weightNoPenalty;
      break;
  }

  // 3. Urgency
  let urgencyScore = 0;
  switch (input.urgency) {
    case 'EMERGENCY':
      urgencyScore = cfg.weightEmergencyUrgency;
      break;
    case 'HIGH':
      urgencyScore = cfg.weightHighUrgency;
      break;
    case 'MEDIUM':
      urgencyScore = cfg.weightMediumUrgency;
      break;
    case 'LOW':
      urgencyScore = cfg.weightLowUrgency;
      break;
  }

  // 4. Sole Supplier & Critical Spare Part
  let supplierScore = 0;
  if (input.isSoleSupplier) {
    supplierScore += cfg.weightSoleSupplier;
  }
  if (input.isCriticalSparePart) {
    supplierScore += cfg.weightCriticalPart;
  }

  // 5. Financial Advantage, Cash Discount & Price Hike Risk
  let financialScore = 0;
  if (input.hasCashDiscount) {
    financialScore += cfg.weightCashDiscountAdvantage;
  }
  if (input.priceHikeRisk) {
    financialScore += cfg.weightPriceHikeRisk;
  }

  // 6. Lead Time & Due Date
  let timeScore = 0;
  if (input.leadTimeDays && input.leadTimeDays <= 2) {
    timeScore += cfg.weightFastLeadTime;
  }
  if (input.isDueWithin48h) {
    timeScore += cfg.weightDueWithin48h;
  }

  // 7. Payment Terms
  let paymentScore = 0;
  if (input.paymentMethod === 'چک صیادی') {
    paymentScore = cfg.weightChequePayment;
  } else if (input.paymentMethod === 'اعتباری ماهانه') {
    paymentScore = cfg.weightCreditPayment;
  } else if (input.paymentMethod?.includes('حواله') || input.paymentMethod === 'نقدی') {
    paymentScore = cfg.weightCashPayment;
  }

  const rawTotal =
    productionScore +
    penaltyScore +
    urgencyScore +
    supplierScore +
    financialScore +
    timeScore +
    paymentScore;

  // Normalized to 0 - 100
  const score = Math.min(100, Math.max(0, rawTotal));

  // Determine Rank dynamically using configured thresholds
  let rank: PriorityRank = 'D_ROUTINE';
  let rankLabel = 'اولویت عادی (رتبه D)';
  let rankBadgeClass = 'bg-slate-100 text-slate-700 border-slate-300';
  let recommendation = 'پرداخت در چرخه برنامه هفتگی عادی.';

  if (score >= cfg.thresholdRankA) {
    rank = 'A_CRITICAL';
    rankLabel = 'رتبه A (بحرانی - توقف خط و جریمه سنگین)';
    rankBadgeClass = 'bg-rose-100 text-rose-800 border-rose-300 font-bold';
    recommendation = 'تخصیص فوری وجه در کمتر از ۲۴ ساعت جهت جلوگیری از توقف تولید یا خسارت سنگین.';
  } else if (score >= cfg.thresholdRankB) {
    rank = 'B_HIGH';
    rankLabel = 'رتبه B (اولویت بالا - تعهد جدی)';
    rankBadgeClass = 'bg-amber-100 text-amber-900 border-amber-300 font-semibold';
    recommendation = 'تامین اعتبار و تسویه ظرف ۲ تا ۳ روز کاری.';
  } else if (score >= cfg.thresholdRankC) {
    rank = 'C_MEDIUM';
    rankLabel = 'رتبه C (اولویت متوسط)';
    rankBadgeClass = 'bg-blue-100 text-blue-800 border-blue-300';
    recommendation = 'پرداخت مطابق نوبت دوره‌ای خریدهای کارخانه.';
  }

  return {
    score,
    rank,
    rankLabel,
    rankBadgeClass,
    recommendation,
    breakdown: {
      productionScore,
      penaltyScore,
      urgencyScore,
      supplierScore,
      financialScore,
      timeScore,
      paymentScore,
    },
  };
}

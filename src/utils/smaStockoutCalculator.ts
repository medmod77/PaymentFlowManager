import {
  HistoricalConsumptionRecord,
  StockoutPredictionResult,
  PurchaseRequest,
} from '../types';
import { getCurrentPersianDate, toPersianDigits } from './persianDate';

/**
 * Starting set of warehouse items. These seed the settings document on a fresh install so
 * the reorder-point forecast works immediately; the administrative/finance manager edits
 * them from Settings › انبار to match the factory's real stock.
 */
export const defaultHistoricalRecords: HistoricalConsumptionRecord[] = [
  {
    itemId: 'item-101',
    itemName: 'روغن صنعتی توربین شل مورلینا ۱۰ (بشکه ۲۰۸ لیتری)',
    category: 'روانکارها و مواد مصرفی خط',
    unit: 'بشکه',
    department: 'تعمیرات و نگهداری',
    currentStock: 3, // موجودی انبار فعلی
    safetyStock: 5, // حداقل موجودی اطمینان
    monthlyConsumptionHistory: [14, 16, 15, 18, 17], // مصرف ۵ ماه گذشته به بشکه
    reorderLeadTimeDays: 7,
    estimatedUnitPriceTomans: 28500000,
  },
  {
    itemId: 'item-102',
    itemName: 'شیر هیدرولیک پروپوشنال رکسروت خط پرس ۴۰۰ تن',
    category: 'قطعات یدکی و هیدرولیک',
    unit: 'عدد',
    department: 'تولید',
    currentStock: 1,
    safetyStock: 3,
    monthlyConsumptionHistory: [4, 5, 4, 6, 5],
    reorderLeadTimeDays: 5,
    estimatedUnitPriceTomans: 49000000,
  },
  {
    itemId: 'item-103',
    itemName: 'کارتن ۵ لایه لمینتی چاپدار بسته‌بندی صادراتی',
    category: 'ملزومات بسته‌بندی',
    unit: 'عدد',
    department: 'تولید',
    currentStock: 1200,
    safetyStock: 3000,
    monthlyConsumptionHistory: [9500, 10200, 11000, 10500, 12000],
    reorderLeadTimeDays: 10,
    estimatedUnitPriceTomans: 18500,
  },
  {
    itemId: 'item-104',
    itemName: 'بلبرینگ دور بالا SKF مدل ۶۳۱۲-2RS C3',
    category: 'قطعات یدکی و هیدرولیک',
    unit: 'عدد',
    department: 'تعمیرات و نگهداری',
    currentStock: 4,
    safetyStock: 6,
    monthlyConsumptionHistory: [12, 14, 15, 13, 16],
    reorderLeadTimeDays: 4,
    estimatedUnitPriceTomans: 3900000,
  },
  {
    itemId: 'item-105',
    itemName: 'دستکش چرمی ضدسایش و ماسک فیلتردار کربن اکتیو',
    category: 'ایمنی و بهداشت حرفه‌ای (HSE)',
    unit: 'جفت/بسته',
    department: 'ایمنی و بهداشت',
    currentStock: 45,
    safetyStock: 80,
    monthlyConsumptionHistory: [150, 160, 155, 170, 165],
    reorderLeadTimeDays: 3,
    estimatedUnitPriceTomans: 210000,
  },
  {
    itemId: 'item-106',
    itemName: 'تسمه پروانه صنعتی ضدحرارت B-118 و SPB',
    category: 'قطعات یدکی و هیدرولیک',
    unit: 'حلقه',
    department: 'فنی و مهندسی',
    currentStock: 8,
    safetyStock: 12,
    monthlyConsumptionHistory: [22, 25, 20, 24, 26],
    reorderLeadTimeDays: 4,
    estimatedUnitPriceTomans: 1450000,
  },
  {
    itemId: 'item-107',
    itemName: 'رزین اپوکسی صنعتی گرید خط لعاب و پوشش',
    category: 'مواد اولیه تولید',
    unit: 'کیلوگرم',
    department: 'تولید',
    currentStock: 250,
    safetyStock: 400,
    monthlyConsumptionHistory: [750, 820, 800, 850, 900],
    reorderLeadTimeDays: 8,
    estimatedUnitPriceTomans: 320000,
  },
  {
    itemId: 'item-108',
    itemName: 'گریس نسوز فشار بالا پایه لیتیوم (قوطی ۲۰ کیلویی)',
    category: 'روانکارها و مواد مصرفی خط',
    unit: 'قوطی',
    department: 'تعمیرات و نگهداری',
    currentStock: 5,
    safetyStock: 8,
    monthlyConsumptionHistory: [10, 12, 11, 13, 12],
    reorderLeadTimeDays: 5,
    estimatedUnitPriceTomans: 6800000,
  },
];

/**
 * Calculates Persian future date given number of days from today
 */
export function addDaysToPersianDate(daysToAdd: number): string {
  if (daysToAdd <= 0) return 'هم‌اکنون (امروز)';
  const now = new Date();
  now.setDate(now.getDate() + Math.max(0, daysToAdd));
  
  // Format into Persian calendar format
  const formatter = new Intl.DateTimeFormat('fa-IR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Reorder Point (ROP) Calculation Function
 * فرمول استاندارد مهندسی صنایع و مدیریت موجودی انبار:
 * ROP = (میانگین مصرف روزانه × زمان تدارک و تحویل کالا) + حداقل ذخیره اطمینان
 */
export function calculateReorderPoint(
  dailyConsumption: number,
  leadTimeDays: number,
  safetyStock: number
): number {
  return Math.ceil(dailyConsumption * leadTimeDays + safetyStock);
}

/**
 * Reorder Point & Monthly Consumption Forecasting Algorithm for Warehouse Manager
 * الگوریتم پیش‌بینی نیاز کالا بر اساس میانگین مصرف ماهانه و نقطه سفارش (ROP)
 *
 * @param records Historical consumption records
 * @param windowSize Window period for monthly average (e.g. 3 or 4 periods/months)
 * @param currentRequests Current requests list to check pending orders
 */
export function calculateStockoutPredictions(
  records: HistoricalConsumptionRecord[] = defaultHistoricalRecords,
  windowSize: number = 3,
  currentRequests: PurchaseRequest[] = []
): StockoutPredictionResult[] {
  return records.map((rec) => {
    const history = rec.monthlyConsumptionHistory;
    // Window slice: take last 'windowSize' values
    const k = Math.min(windowSize, history.length);
    const windowSlice = history.slice(-k);
    const sum = windowSlice.reduce((acc, val) => acc + val, 0);
    const smaBurnRateMonthly = sum / k;
    const smaBurnRateDaily = Math.max(0.01, smaBurnRateMonthly / 30);

    const currentStock = rec.currentStock;
    const leadTimeDays = rec.reorderLeadTimeDays || 5;
    const safetyStock = rec.safetyStock || 0;

    // فرمول علمی استاندارد نقطه سفارش (Reorder Point - ROP)
    const reorderPoint = calculateReorderPoint(smaBurnRateDaily, leadTimeDays, safetyStock);

    // بررسی آیا سفارش باز یا در جریانی در کارتابل خرید وجود دارد؟
    const pendingReq = currentRequests.find(
      (r) =>
        r.status !== 'REJECTED_BY_MANAGER' &&
        !r.financeDetails.goodsReceipt?.isReceived &&
        (r.title.includes(rec.itemName) || rec.itemName.includes(r.title))
    );

    // محاسبه زمان باقیمانده تا رسیدن به نقطه سفارش و تاریخ پیشنهادی ثبت سفارش به مدیر انبار
    let daysUntilReorderPoint = 0;
    let recommendedReorderDate = 'هم‌اکنون (امروز)';
    let alertLevel: 'CRITICAL' | 'WARNING' | 'SAFE' = 'SAFE';
    let orderTimingRecommendation = '';

    if (currentStock <= safetyStock) {
      // زیر ذخیره اطمینان: وضعیت بحرانی
      daysUntilReorderPoint = 0;
      recommendedReorderDate = 'هم‌اکنون (فوری)';
      alertLevel = 'CRITICAL';
      orderTimingRecommendation = 'بحرانی! موجودی کمتر از ذخیره اطمینان است. ثبت فوری درخواست خرید الزامی است.';
    } else if (currentStock <= reorderPoint) {
      // به نقطه سفارش رسیده است
      daysUntilReorderPoint = 0;
      recommendedReorderDate = 'هم‌اکنون (امروز)';
      alertLevel = 'CRITICAL';
      orderTimingRecommendation = 'نقطه سفارش فرا رسیده است. هم‌اکنون درخواست خرید جدید ثبت کنید تا کالا به موقع تحویل شود.';
    } else {
      // بالاتر از نقطه سفارش: محاسبه روزهای باقیمانده تا رسیدن به نقطه سفارش
      const excessAboveROP = currentStock - reorderPoint;
      daysUntilReorderPoint = Math.max(1, Math.floor(excessAboveROP / smaBurnRateDaily));
      recommendedReorderDate = addDaysToPersianDate(daysUntilReorderPoint);

      if (daysUntilReorderPoint <= 7) {
        alertLevel = 'WARNING';
        orderTimingRecommendation = `نزدیک به نقطه سفارش؛ پیشنهاد ثبت خرید ظرف ${toPersianDigits(daysUntilReorderPoint)} روز آینده (تاریخ: ${recommendedReorderDate}).`;
      } else {
        alertLevel = 'SAFE';
        orderTimingRecommendation = `موجودی در وضعیت بهینه؛ تاریخ پیشنهادی ثبت خرید: ${recommendedReorderDate} (حدود ${toPersianDigits(daysUntilReorderPoint)} روز دیگر).`;
      }
    }

    // روزهای تخمینی تا اتمام کامل موجودی در صورت عدم ثبت خرید
    const daysUntilStockout = Math.max(0, Math.floor(currentStock / smaBurnRateDaily));
    const estimatedStockoutDate = addDaysToPersianDate(daysUntilStockout);

    // مقدار پیشنهادی سفارش خرید مجدد بر اساس میانگین مصرف ماهانه
    const recommendedOrderQty = Math.max(
      Math.ceil(smaBurnRateMonthly),
      Math.ceil(reorderPoint - currentStock + smaBurnRateMonthly)
    );

    return {
      itemId: rec.itemId,
      itemName: rec.itemName,
      category: rec.category,
      unit: rec.unit,
      department: rec.department,
      currentStock,
      safetyStock: rec.safetyStock,
      smaBurnRateMonthly: Math.round(smaBurnRateMonthly * 10) / 10,
      smaBurnRateDaily: Math.round(smaBurnRateDaily * 100) / 100,
      leadTimeDays,
      reorderPoint,
      daysUntilReorderPoint,
      recommendedReorderDate,
      orderTimingRecommendation,
      daysUntilStockout,
      estimatedStockoutDate,
      alertLevel,
      recommendedOrderQty,
      estimatedUnitPriceTomans: rec.estimatedUnitPriceTomans || 0,
      pendingRequestCode: pendingReq?.trackingCode,
    };
  }).sort((a, b) => a.daysUntilReorderPoint - b.daysUntilReorderPoint || a.daysUntilStockout - b.daysUntilStockout);
}

import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Package,
  Layers,
  Sliders,
  CheckCircle2,
  Calendar,
  PlusCircle,
  ShieldAlert,
  Info,
  Warehouse,
  Calculator,
  LayoutGrid,
  Table as TableIcon,
  Sparkles,
  ArrowDownRight,
  TrendingDown,
  FileSpreadsheet,
} from 'lucide-react';
import { PurchaseRequest, StockoutPredictionResult, HistoricalConsumptionRecord } from '../types';
import { calculateStockoutPredictions } from '../utils/smaStockoutCalculator';
import {
  toPersianDigits,
  formatPriceTomans,
  formatNumberWithCommas,
} from '../utils/persianDate';

interface StockoutPredictionWidgetProps {
  requests: PurchaseRequest[];
  stockRecords?: HistoricalConsumptionRecord[];
  onOpenNewWarehouseModal?: (prefill?: {
    title: string;
    category: string;
    department: string;
    requestedQty: number;
    unit: string;
    urgency: 'EMERGENCY' | 'HIGH' | 'MEDIUM';
    warehouseNotes: string;
    estimatedUnitPriceTomans?: number;
  }) => void;
}

export const StockoutPredictionWidget: React.FC<StockoutPredictionWidgetProps> = ({
  requests,
  stockRecords = [],
  onOpenNewWarehouseModal,
}) => {
  const [smaWindow, setSmaWindow] = useState<number>(3); // ۳ دوره ماهانه
  const [filterLevel, setFilterLevel] = useState<'ALL' | 'CRITICAL_ONLY' | 'WARNING_AND_CRITICAL' | 'SAFE_ONLY'>('ALL');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');
  const [showFormulaHelper, setShowFormulaHelper] = useState<boolean>(false);

  const predictions = calculateStockoutPredictions(
    stockRecords,
    smaWindow,
    requests
  );

  const filteredPredictions = predictions.filter((p) => {
    if (filterLevel === 'CRITICAL_ONLY') return p.alertLevel === 'CRITICAL';
    if (filterLevel === 'WARNING_AND_CRITICAL') return p.alertLevel === 'CRITICAL' || p.alertLevel === 'WARNING';
    if (filterLevel === 'SAFE_ONLY') return p.alertLevel === 'SAFE';
    if (selectedDept !== 'ALL' && p.department !== selectedDept) return false;
    return true;
  });

  const criticalCount = predictions.filter((p) => p.alertLevel === 'CRITICAL').length;
  const warningCount = predictions.filter((p) => p.alertLevel === 'WARNING').length;
  const safeCount = predictions.filter((p) => p.alertLevel === 'SAFE').length;

  const totalEstimatedReorderTomans = predictions
    .filter((p) => p.alertLevel === 'CRITICAL' || p.alertLevel === 'WARNING')
    .reduce((sum, p) => sum + (p.recommendedOrderQty * (p.estimatedUnitPriceTomans || 0)), 0);

  const departments = Array.from(new Set(predictions.map((p) => p.department)));

  return (
    <div className="bg-white border-2 border-indigo-200/80 rounded-2xl p-5 md:p-6 shadow-sm space-y-6">
      {/* Widget Header & Title */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-indigo-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-700 rounded-xl border border-indigo-200 shadow-xs">
            <Warehouse className="w-6 h-6 text-indigo-700" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-extrabold text-slate-900 text-base md:text-lg">
                پیش‌بینی نیاز کالا و پیشنهاد زمان ثبت خرید (نقطه سفارش - ROP)
              </h3>
              <span className="text-[11px] bg-indigo-100 text-indigo-800 font-extrabold px-2.5 py-0.5 rounded-full border border-indigo-300">
                سیستم هوشمند انبارداری
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              محاسبه خودکار نقطه سفارش (Reorder Point) بر اساس میانگین مصرف ماهانه، زمان تحویل و ذخیره اطمینان جهت پیشنهاد زمان دقیق ثبت سفارش به مدیر انبار
            </p>
          </div>
        </div>

        {/* View Switcher & Formula Button */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFormulaHelper(!showFormulaHelper)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
              showFormulaHelper
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Calculator className="w-3.5 h-3.5 text-amber-600" />
            <span>فرمول نقطه سفارش</span>
          </button>

          {/* Table / Cards toggle */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setViewMode('CARDS')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition ${
                viewMode === 'CARDS'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>کارت‌ها</span>
            </button>
            <button
              onClick={() => setViewMode('TABLE')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition ${
                viewMode === 'TABLE'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>جدول مقایسه‌ای</span>
            </button>
          </div>
        </div>
      </div>

      {/* Formula Explanation Helper Banner (Collapsible) */}
      {showFormulaHelper && (
        <div className="bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-amber-50/90 border border-amber-200 rounded-xl p-4 text-xs space-y-3">
          <div className="flex items-center gap-2 font-black text-amber-900">
            <Sparkles className="w-4 h-4 text-amber-700" />
            <span>فرمول علمی محاسبه نقطه سفارش (Reorder Point Algorithm)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-700">
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200">
              <span className="font-bold block text-slate-900 mb-1">۱. میانگین مصرف روزانه:</span>
              <code className="text-indigo-800 font-mono text-[11px] block">
                Daily = میانگین مصرف ماهانه ÷ ۳۰
              </code>
              <p className="text-[10px] text-slate-500 mt-1">
                محاسبه بر اساس سابقه مصرف ۳ تا ۵ ماه گذشته
              </p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200">
              <span className="font-bold block text-slate-900 mb-1">۲. نقطه سفارش (ROP):</span>
              <code className="text-emerald-800 font-mono text-[11px] block">
                ROP = (Daily × زمان تحویل) + ذخیره اطمینان
              </code>
              <p className="text-[10px] text-slate-500 mt-1">
                حداقل موجودی که با رسیدن به آن، باید فوراً سفارش ثبت شود
              </p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200">
              <span className="font-bold block text-slate-900 mb-1">۳. پیشنهاد زمان ثبت سفارش:</span>
              <code className="text-rose-800 font-mono text-[11px] block">
                روزهای باقیمانده = (موجودی فعلی - ROP) ÷ Daily
              </code>
              <p className="text-[10px] text-slate-500 mt-1">
                اگر موجودی ≤ ROP باشد: پیشنهاد «همین امروز ثبت شود»
              </p>
            </div>
          </div>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Critical Alert */}
        <div className="border border-rose-200 bg-rose-50/70 rounded-xl p-3.5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-rose-800 font-extrabold text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping"></span>
              <span>رسیده به نقطه سفارش (فوری)</span>
            </div>
            <p className="text-[11px] text-rose-700 font-medium">سفارش خرید باید همین امروز ثبت شود</p>
          </div>
          <div className="text-2xl font-black font-mono text-rose-800 bg-white px-3 py-1 rounded-lg border border-rose-200 shadow-xs">
            {toPersianDigits(criticalCount)}
          </div>
        </div>

        {/* Warning Alert */}
        <div className="border border-amber-200 bg-amber-50/70 rounded-xl p-3.5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-amber-800 font-extrabold text-xs">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>در آستانه نقطه سفارش (۱ تا ۷ روز)</span>
            </div>
            <p className="text-[11px] text-amber-700 font-medium">آماده‌سازی استعلام و تدارکات خرید</p>
          </div>
          <div className="text-2xl font-black font-mono text-amber-800 bg-white px-3 py-1 rounded-lg border border-amber-200 shadow-xs">
            {toPersianDigits(warningCount)}
          </div>
        </div>

        {/* Safe Stock */}
        <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-3.5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-emerald-800 font-extrabold text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>موجودی پایدار و بهینه</span>
            </div>
            <p className="text-[11px] text-emerald-700 font-medium">سطح موجودی بالاتر از نقطه سفارش است</p>
          </div>
          <div className="text-2xl font-black font-mono text-emerald-800 bg-white px-3 py-1 rounded-lg border border-emerald-200 shadow-xs">
            {toPersianDigits(safeCount)}
          </div>
        </div>

        {/* Estimated Reorder Value */}
        <div className="border border-indigo-200 bg-indigo-50/70 rounded-xl p-3.5 flex items-center justify-between">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-indigo-900 font-extrabold text-xs">
              <Package className="w-4 h-4 text-indigo-700" />
              <span>ارزش سفارشات پیشنهادی</span>
            </div>
            <p className="text-[11px] text-indigo-700 font-medium">اقلام نیازمند اقدام تدارکاتی</p>
          </div>
          <div className="text-sm font-black font-mono text-indigo-950 bg-white px-2.5 py-1.5 rounded-lg border border-indigo-200 shadow-xs">
            {formatPriceTomans(totalEstimatedReorderTomans)}
          </div>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 border border-slate-200 p-3 rounded-xl text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Level Filter Buttons */}
          <span className="text-slate-500 font-bold">فیلتر وضعیت:</span>
          <button
            onClick={() => setFilterLevel('ALL')}
            className={`px-2.5 py-1 rounded-lg font-bold transition ${
              filterLevel === 'ALL'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            همه ({toPersianDigits(predictions.length)})
          </button>
          <button
            onClick={() => setFilterLevel('CRITICAL_ONLY')}
            className={`px-2.5 py-1 rounded-lg font-bold transition ${
              filterLevel === 'CRITICAL_ONLY'
                ? 'bg-rose-700 text-white shadow-xs'
                : 'bg-white text-rose-800 border border-rose-200 hover:bg-rose-50'
            }`}
          >
            نقطه سفارش / بحرانی ({toPersianDigits(criticalCount)})
          </button>
          <button
            onClick={() => setFilterLevel('WARNING_AND_CRITICAL')}
            className={`px-2.5 py-1 rounded-lg font-bold transition ${
              filterLevel === 'WARNING_AND_CRITICAL'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            نیازمند اقدام ({toPersianDigits(criticalCount + warningCount)})
          </button>
          <button
            onClick={() => setFilterLevel('SAFE_ONLY')}
            className={`px-2.5 py-1 rounded-lg font-bold transition ${
              filterLevel === 'SAFE_ONLY'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            امن ({toPersianDigits(safeCount)})
          </button>
        </div>

        {/* Algorithm Window Selector */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-2.5 py-1">
            <Sliders className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-600 font-medium">بازه مصرف تاریخی:</span>
            <select
              value={smaWindow}
              onChange={(e) => setSmaWindow(Number(e.target.value))}
              className="bg-transparent font-bold text-indigo-900 focus:outline-none cursor-pointer"
            >
              <option value={3}>میانگین ۳ ماهه</option>
              <option value={4}>میانگین ۴ ماهه</option>
              <option value={5}>میانگین ۵ ماهه</option>
            </select>
          </div>
        </div>
      </div>

      {/* VIEW 1: Cards View */}
      {viewMode === 'CARDS' && (
        <div className="space-y-3.5">
          {filteredPredictions.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-500 text-xs">
              هیچ کالایی با فیلتر انتخابی یافت نشد.
            </div>
          ) : (
            filteredPredictions.map((item) => {
              const isCritical = item.alertLevel === 'CRITICAL';
              const isWarning = item.alertLevel === 'WARNING';
              const isSafe = item.alertLevel === 'SAFE';

              return (
                <div
                  key={item.itemId}
                  className={`border-2 rounded-2xl p-4 md:p-5 transition space-y-4 ${
                    isCritical
                      ? 'border-rose-300 bg-rose-50/30 ring-1 ring-rose-200'
                      : isWarning
                      ? 'border-amber-200 bg-amber-50/20'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    {/* Item Information and Parameters */}
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 text-sm md:text-base">
                          {item.itemName}
                        </span>
                        <span className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-bold">
                          {item.category}
                        </span>
                        <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded font-bold">
                          واحد متقاضی: {item.department}
                        </span>
                        {item.pendingRequestCode && (
                          <span className="text-[10px] bg-sky-100 text-sky-800 font-extrabold px-2 py-0.5 rounded border border-sky-300">
                            درخواست خرید در جریان ({item.pendingRequestCode})
                          </span>
                        )}
                      </div>

                      {/* Stock & Reorder Point Metric Badges */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-xs">
                        <div className="bg-slate-50 border border-slate-200 p-2 rounded-xl">
                          <span className="text-[10px] text-slate-500 block">موجودی فعلی انبار:</span>
                          <span className="font-mono font-black text-slate-900 text-sm">
                            {toPersianDigits(item.currentStock)} {item.unit}
                          </span>
                        </div>

                        <div className="bg-indigo-50/70 border border-indigo-200 p-2 rounded-xl">
                          <span className="text-[10px] text-indigo-700 block font-bold">نقطه سفارش (ROP):</span>
                          <span className="font-mono font-black text-indigo-950 text-sm">
                            {toPersianDigits(item.reorderPoint)} {item.unit}
                          </span>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-2 rounded-xl">
                          <span className="text-[10px] text-slate-500 block">میانگین مصرف ماهانه:</span>
                          <span className="font-mono font-bold text-slate-800 text-sm">
                            {toPersianDigits(item.smaBurnRateMonthly)} {item.unit}
                          </span>
                        </div>

                        <div className="bg-slate-50 border border-slate-200 p-2 rounded-xl">
                          <span className="text-[10px] text-slate-500 block">زمان تحویل (Lead Time):</span>
                          <span className="font-mono font-bold text-slate-800 text-sm">
                            {toPersianDigits(item.leadTimeDays)} روز کاری
                          </span>
                        </div>
                      </div>

                      {/* Explicit Suggestion Box to Warehouse Manager */}
                      <div
                        className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs font-semibold ${
                          isCritical
                            ? 'bg-rose-100/90 text-rose-950 border-rose-300'
                            : isWarning
                            ? 'bg-amber-100/80 text-amber-950 border-amber-300'
                            : 'bg-emerald-50 text-emerald-950 border-emerald-200'
                        }`}
                      >
                        <Clock className="w-4 h-4 shrink-0 mt-0.5 text-current" />
                        <div className="space-y-0.5">
                          <div className="font-extrabold flex items-center gap-1.5">
                            <span>پیشنهاد به مدیر انبار:</span>
                            <span className="underline decoration-current">
                              {item.daysUntilReorderPoint === 0
                                ? 'هم‌اکنون درخواست خرید جدید ثبت شود!'
                                : `زمان پیشنهادی ثبت سفارش: ${toPersianDigits(item.daysUntilReorderPoint)} روز دیگر (${item.recommendedReorderDate})`}
                            </span>
                          </div>
                          <p className="text-[11px] opacity-90 font-normal leading-relaxed">
                            {item.orderTimingRecommendation}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Quick Action Button & Order Recommendation */}
                    <div className="flex flex-col items-end justify-between gap-3 shrink-0 pt-1 lg:pt-0">
                      <div className="text-left w-full lg:w-auto bg-slate-50 border border-slate-200 p-2.5 rounded-xl">
                        <span className="text-[10px] text-slate-500 block">مقدار پیشنهادی سفارش خرید:</span>
                        <span className="font-mono font-black text-indigo-900 text-sm block">
                          {toPersianDigits(item.recommendedOrderQty)} {item.unit}
                        </span>
                        {item.estimatedUnitPriceTomans > 0 && (
                          <span className="text-[10px] text-slate-400 block font-mono mt-0.5">
                            برآورد: {formatPriceTomans(item.recommendedOrderQty * item.estimatedUnitPriceTomans)}
                          </span>
                        )}
                      </div>

                      {onOpenNewWarehouseModal && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewWarehouseModal({
                              title: item.itemName,
                              category: item.category,
                              department: item.department,
                              requestedQty: item.recommendedOrderQty,
                              unit: item.unit,
                              urgency: isCritical ? 'EMERGENCY' : isWarning ? 'HIGH' : 'MEDIUM',
                              warehouseNotes: `درخواست خرید در نقطه سفارش (ROP). موجودی فعلی: ${item.currentStock} ${item.unit}. نقطه سفارش: ${item.reorderPoint} ${item.unit}. میانگین مصرف ماهانه: ${item.smaBurnRateMonthly} ${item.unit}. زمان تدارک: ${item.leadTimeDays} روز.`,
                              estimatedUnitPriceTomans: item.estimatedUnitPriceTomans,
                            })
                          }
                          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition shadow-xs whitespace-nowrap w-full lg:w-auto justify-center ${
                            isCritical
                              ? 'bg-rose-700 hover:bg-rose-800 text-white ring-2 ring-rose-400'
                              : isWarning
                              ? 'bg-amber-600 hover:bg-amber-700 text-white'
                              : 'bg-slate-800 hover:bg-slate-900 text-white'
                          }`}
                        >
                          <PlusCircle className="w-4 h-4" />
                          <span>ثبت درخواست خرید در نقطه سفارش</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Stock Level Relative Progress Bar */}
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between items-center text-[10px] text-slate-500 font-mono">
                      <span>
                        نسبت موجودی فعلی به نقطه سفارش:{' '}
                        <strong>
                          {toPersianDigits(Math.round((item.currentStock / Math.max(1, item.reorderPoint)) * 100))}٪
                        </strong>
                      </span>
                      <span>
                        مصرف روزانه بر اساس میانگین ماهانه: {toPersianDigits(item.smaBurnRateDaily)} {item.unit}/روز
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCritical ? 'bg-rose-600' : isWarning ? 'bg-amber-500' : 'bg-emerald-600'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(5, (item.currentStock / Math.max(1, item.reorderPoint * 1.5)) * 100))}%`,
                        }}
                      ></div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* VIEW 2: Comparison Table View */}
      {viewMode === 'TABLE' && (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">نام قلم کالا</th>
                <th className="py-3 px-2 text-center">واحد</th>
                <th className="py-3 px-2 text-center">میانگین ماهانه</th>
                <th className="py-3 px-2 text-center">مصرف روزانه</th>
                <th className="py-3 px-2 text-center">زمان تحویل</th>
                <th className="py-3 px-2 text-center">ذخیره اطمینان</th>
                <th className="py-3 px-2 text-center bg-indigo-50/70 text-indigo-900">نقطه سفارش (ROP)</th>
                <th className="py-3 px-2 text-center">موجودی فعلی</th>
                <th className="py-3 px-3 text-center">پیشنهاد زمان ثبت خرید</th>
                <th className="py-3 px-2 text-center">مقدار سفارش</th>
                <th className="py-3 px-3 text-center">اقدام انبار</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPredictions.map((item) => {
                const isCritical = item.alertLevel === 'CRITICAL';
                const isWarning = item.alertLevel === 'WARNING';

                return (
                  <tr
                    key={item.itemId}
                    className={`hover:bg-slate-50 transition ${
                      isCritical ? 'bg-rose-50/40' : isWarning ? 'bg-amber-50/30' : ''
                    }`}
                  >
                    <td className="py-3 px-3 font-bold text-slate-900">
                      <div>{item.itemName}</div>
                      <span className="text-[10px] text-slate-400 font-normal">
                        {item.category} ({item.department})
                      </span>
                    </td>
                    <td className="py-3 px-2 text-center text-slate-600">{item.unit}</td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-slate-800">
                      {toPersianDigits(item.smaBurnRateMonthly)}
                    </td>
                    <td className="py-3 px-2 text-center font-mono text-slate-600">
                      {toPersianDigits(item.smaBurnRateDaily)}
                    </td>
                    <td className="py-3 px-2 text-center font-mono text-slate-600">
                      {toPersianDigits(item.leadTimeDays)} روز
                    </td>
                    <td className="py-3 px-2 text-center font-mono text-slate-600">
                      {toPersianDigits(item.safetyStock)}
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-black text-indigo-900 bg-indigo-50/50">
                      {toPersianDigits(item.reorderPoint)}
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-black text-slate-900">
                      {toPersianDigits(item.currentStock)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-black ${
                          isCritical
                            ? 'bg-rose-100 text-rose-900 border border-rose-300'
                            : isWarning
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        }`}
                      >
                        {item.daysUntilReorderPoint === 0
                          ? 'هم‌اکنون (امروز)'
                          : `${toPersianDigits(item.daysUntilReorderPoint)} روز دیگر (${item.recommendedReorderDate})`}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-center font-mono font-bold text-indigo-900">
                      {toPersianDigits(item.recommendedOrderQty)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {onOpenNewWarehouseModal && (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenNewWarehouseModal({
                              title: item.itemName,
                              category: item.category,
                              department: item.department,
                              requestedQty: item.recommendedOrderQty,
                              unit: item.unit,
                              urgency: isCritical ? 'EMERGENCY' : isWarning ? 'HIGH' : 'MEDIUM',
                              warehouseNotes: `درخواست خرید در نقطه سفارش (ROP). موجودی فعلی: ${item.currentStock} ${item.unit}. نقطه سفارش: ${item.reorderPoint} ${item.unit}.`,
                              estimatedUnitPriceTomans: item.estimatedUnitPriceTomans,
                            })
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold text-white transition ${
                            isCritical ? 'bg-rose-700 hover:bg-rose-800' : 'bg-slate-800 hover:bg-slate-900'
                          }`}
                        >
                          ثبت سفارش
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

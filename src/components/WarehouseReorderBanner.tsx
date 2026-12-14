import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  PlusCircle,
  ChevronDown,
  ChevronUp,
  Warehouse,
  BarChart3,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { PurchaseRequest, UserRole, HistoricalConsumptionRecord } from '../types';
import { calculateStockoutPredictions } from '../utils/smaStockoutCalculator';
import {
  toPersianDigits,
  formatPriceTomans,
} from '../utils/persianDate';

interface WarehouseReorderBannerProps {
  requests: PurchaseRequest[];
  currentRole: UserRole;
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
  onNavigateToAnalytics?: () => void;
}

export const WarehouseReorderBanner: React.FC<WarehouseReorderBannerProps> = ({
  requests,
  currentRole,
  stockRecords = [],
  onOpenNewWarehouseModal,
  onNavigateToAnalytics,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  // Calculate reorder point predictions with standard 3-month window
  const predictions = calculateStockoutPredictions(
    stockRecords,
    3,
    requests
  );

  const criticalItems = predictions.filter((p) => p.alertLevel === 'CRITICAL');
  const warningItems = predictions.filter((p) => p.alertLevel === 'WARNING');
  const actionItems = [...criticalItems, ...warningItems];

  if (actionItems.length === 0) return null;

  return (
    <div className="bg-gradient-to-r from-amber-50 via-white to-amber-50/50 border-2 border-amber-300 rounded-2xl p-4 md:p-5 shadow-xs space-y-4">
      {/* Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500 text-white rounded-xl shadow-xs">
            <Warehouse className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-slate-900 text-sm md:text-base">
                پیشنهاد نقطه سفارش اقلام انبار (الگوریتم میانگین مصرف ماهانه)
              </h3>
              <span className="text-[10px] bg-rose-600 text-white font-extrabold px-2 py-0.5 rounded-full animate-pulse">
                {toPersianDigits(criticalItems.length)} قلم به نقطه سفارش رسیده
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              سیستم هوشمند انبار زمان ثبت درخواست خرید جدید را بر اساس مصرف میانگین و زمان تحویل محاسبه کرده است.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {onNavigateToAnalytics && (
            <button
              type="button"
              onClick={onNavigateToAnalytics}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition shadow-2xs"
            >
              <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
              <span>مشاهده تحلیل کامل در داشبورد</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-amber-100/50 transition"
            title={isExpanded ? 'بستن لیست' : 'باز کردن لیست'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expanded Items Carousel / Grid */}
      {isExpanded && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {actionItems.slice(0, 6).map((item) => {
            const isCritical = item.alertLevel === 'CRITICAL';

            return (
              <div
                key={item.itemId}
                className={`bg-white border rounded-xl p-3.5 space-y-3 transition shadow-xs flex flex-col justify-between ${
                  isCritical
                    ? 'border-rose-300 ring-1 ring-rose-200'
                    : 'border-amber-200 hover:border-amber-300'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-extrabold text-slate-900 text-xs line-clamp-1">
                      {item.itemName}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${
                        isCritical
                          ? 'bg-rose-100 text-rose-900 border border-rose-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                      }`}
                    >
                      {item.daysUntilReorderPoint === 0
                        ? 'سفارش فوری امروز'
                        : `${toPersianDigits(item.daysUntilReorderPoint)} روز دیگر`}
                    </span>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg">
                    <div>
                      <span className="text-slate-400 block text-[10px]">موجودی فعلی:</span>
                      <strong className="text-slate-900 font-mono">
                        {toPersianDigits(item.currentStock)} {item.unit}
                      </strong>
                    </div>
                    <div>
                      <span className="text-indigo-600 block text-[10px] font-bold">نقطه سفارش (ROP):</span>
                      <strong className="text-indigo-900 font-mono font-black">
                        {toPersianDigits(item.reorderPoint)} {item.unit}
                      </strong>
                    </div>
                  </div>

                  {/* Recommendation snippet */}
                  <div className="text-[11px] text-slate-700 leading-tight flex items-center gap-1.5 pt-0.5">
                    <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="font-medium">{item.orderTimingRecommendation}</span>
                  </div>
                </div>

                {/* Quick Action Button */}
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
                        urgency: isCritical ? 'EMERGENCY' : 'HIGH',
                        warehouseNotes: `درخواست خرید در نقطه سفارش (ROP). موجودی فعلی: ${item.currentStock} ${item.unit}. نقطه سفارش: ${item.reorderPoint} ${item.unit}. میانگین مصرف ماهانه: ${item.smaBurnRateMonthly} ${item.unit}.`,
                        estimatedUnitPriceTomans: item.estimatedUnitPriceTomans,
                      })
                    }
                    className={`w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-bold text-white transition ${
                      isCritical
                        ? 'bg-rose-700 hover:bg-rose-800'
                        : 'bg-amber-600 hover:bg-amber-700'
                    }`}
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>ثبت خرید پیشنهادی ({toPersianDigits(item.recommendedOrderQty)} {item.unit})</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

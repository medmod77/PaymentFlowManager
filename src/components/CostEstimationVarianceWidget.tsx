import React, { useState } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { PurchaseRequest, FACTORY_DEPARTMENTS } from '../types';
import {
  formatPriceTomans,
  toPersianDigits,
  formatNumberWithCommas,
} from '../utils/persianDate';
import {
  TrendingUp,
  Scale,
  AlertTriangle,
  CheckCircle2,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
  Percent,
  Table as TableIcon,
  LineChart as LineChartIcon,
  HelpCircle,
} from 'lucide-react';

interface CostEstimationVarianceWidgetProps {
  requests: PurchaseRequest[];
}

export const CostEstimationVarianceWidget: React.FC<CostEstimationVarianceWidgetProps> = ({
  requests,
}) => {
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [varianceFilter, setVarianceFilter] = useState<'ALL' | 'HIGH_VARIANCE' | 'UNDERESTIMATED' | 'OVERESTIMATED'>('ALL');
  const [viewMode, setViewMode] = useState<'CHART_AND_TABLE' | 'CHART_ONLY' | 'TABLE_ONLY'>('CHART_AND_TABLE');

  // Filter requests that have finance completed and have both estimated and final price
  const completedRequests = requests.filter((r) => {
    if (!r.financeDetails.completed) return false;
    const finalPrice = r.financeDetails.totalPrice || 0;
    if (finalPrice <= 0) return false;
    return true;
  });

  // Calculate variance records
  const varianceRecords = completedRequests.map((req) => {
    const finalPrice = req.financeDetails.totalPrice || 0;
    // Estimated price: if explicitly set in request use it, otherwise fallback to sensible estimate
    const estimatedPrice = req.estimatedPriceTomans ||
      (req.estimatedUnitPriceTomans ? req.estimatedUnitPriceTomans * req.requestedQty : Math.round(finalPrice * 0.95));

    const varianceTomans = finalPrice - estimatedPrice; // positive = invoice higher than estimate (underestimated budget)
    const variancePercent = estimatedPrice > 0 ? (varianceTomans / estimatedPrice) * 100 : 0;
    const absVariancePercent = Math.abs(variancePercent);
    const accuracyPercent = Math.max(0, 100 - absVariancePercent);

    return {
      id: req.id,
      trackingCode: req.trackingCode,
      title: req.title,
      shortTitle: req.title.length > 22 ? req.title.slice(0, 22) + '...' : req.title,
      department: req.department,
      requestedDate: req.requestedDate,
      estimatedPrice,
      estimatedMillions: Math.round((estimatedPrice / 1000000) * 10) / 10,
      finalPrice,
      finalMillions: Math.round((finalPrice / 1000000) * 10) / 10,
      varianceTomans,
      varianceMillions: Math.round((varianceTomans / 1000000) * 10) / 10,
      variancePercent: Math.round(variancePercent * 10) / 10,
      absVariancePercent: Math.round(absVariancePercent * 10) / 10,
      accuracyPercent: Math.round(accuracyPercent * 10) / 10,
      isUnderestimated: varianceTomans > 0, // کم‌برآورد (هزینه واقعی بیشتر از پیش‌بینی شد)
      isOverestimated: varianceTomans < 0, // بیش‌برآورد (هزینه واقعی کمتر از پیش‌بینی شد)
      isAccurate: absVariancePercent <= 5, // انحراف کمتر از ۵ درصد
    };
  });

  // Filter by department and variance criteria
  const filteredRecords = varianceRecords.filter((rec) => {
    if (selectedDept !== 'ALL' && rec.department !== selectedDept) return false;
    if (varianceFilter === 'HIGH_VARIANCE' && rec.absVariancePercent < 10) return false;
    if (varianceFilter === 'UNDERESTIMATED' && !rec.isUnderestimated) return false;
    if (varianceFilter === 'OVERESTIMATED' && !rec.isOverestimated) return false;
    return true;
  });

  // Overall KPI statistics
  const totalEvaluated = varianceRecords.length;
  const totalEstimatedTomans = varianceRecords.reduce((sum, r) => sum + r.estimatedPrice, 0);
  const totalFinalTomans = varianceRecords.reduce((sum, r) => sum + r.finalPrice, 0);
  const netVarianceTomans = totalFinalTomans - totalEstimatedTomans;
  const netVariancePercent = totalEstimatedTomans > 0 ? (netVarianceTomans / totalEstimatedTomans) * 100 : 0;
  
  const avgAccuracy = totalEvaluated > 0
    ? Math.round((varianceRecords.reduce((sum, r) => sum + r.accuracyPercent, 0) / totalEvaluated) * 10) / 10
    : 100;

  const accurateCount = varianceRecords.filter((r) => r.isAccurate).length;
  const underestimatedCount = varianceRecords.filter((r) => r.isUnderestimated && !r.isAccurate).length;
  const overestimatedCount = varianceRecords.filter((r) => r.isOverestimated && !r.isAccurate).length;

  // Custom Tooltip for Line Chart
  const CustomLineTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl shadow-2xl text-xs border border-slate-700 space-y-1.5 max-w-xs">
          <div className="border-b border-slate-700 pb-1.5">
            <span className="font-mono text-indigo-300 text-[11px] block">{data.trackingCode}</span>
            <span className="font-bold text-slate-100">{data.title}</span>
            <span className="text-[10px] text-slate-400 block mt-0.5">واحد متقاضی: {data.department}</span>
          </div>

          <div className="flex justify-between items-center text-[11px]">
            <span className="text-blue-300">مبلغ پیش‌بینی اولیه:</span>
            <span className="font-mono font-bold text-blue-200">{formatPriceTomans(data.estimatedPrice)}</span>
          </div>

          <div className="flex justify-between items-center text-[11px]">
            <span className="text-emerald-300">مبلغ نهایی فاکتور:</span>
            <span className="font-mono font-bold text-emerald-200">{formatPriceTomans(data.finalPrice)}</span>
          </div>

          <div className="flex justify-between items-center pt-1 border-t border-slate-800 text-[11px]">
            <span className="text-slate-300">میزان انحراف:</span>
            <span className={`font-mono font-bold ${data.varianceTomans > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {data.varianceTomans > 0 ? '+' : ''}{toPersianDigits(data.varianceMillions)} م تومان ({data.variancePercent > 0 ? '+' : ''}{toPersianDigits(data.variancePercent)}٪)
            </span>
          </div>

          <div className="flex justify-between items-center text-[10px] text-slate-400 pt-0.5">
            <span>دقت تخمین بودجه:</span>
            <span className="font-bold text-amber-300">{toPersianDigits(data.accuracyPercent)}٪</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 md:p-6 shadow-sm space-y-6">
      {/* Widget Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-indigo-50 text-indigo-700 rounded-lg">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-900 text-sm md:text-base flex items-center gap-2">
                <span>نمودار خطی تحلیل انحراف برآورد خرید و مبلغ نهایی فاکتورها</span>
                <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded-full">
                  کنترل دقت برآورد هزینه‌ها
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                مقایسه هوشمند مبلغ پیش‌بینی‌شده در درخواست انبار در برابر صورت‌حساب قطعی واحد مالی جهت ارتقای دقت بودجه‌بندی
              </p>
            </div>
          </div>
        </div>

        {/* View Mode & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Department filter */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="ALL">همه واحدهای کارخانه</option>
              {FACTORY_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Variance type filter */}
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-xs">
            <select
              value={varianceFilter}
              onChange={(e) => setVarianceFilter(e.target.value as any)}
              className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="ALL">همه نوسانات</option>
              <option value="HIGH_VARIANCE">انحراف بالای ۱۰٪</option>
              <option value="UNDERESTIMATED">کم‌برآورد (کسری بودجه)</option>
              <option value="OVERESTIMATED">بیش‌برآورد (صرفه‌جویی)</option>
            </select>
          </div>

          {/* View toggle */}
          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setViewMode('CHART_AND_TABLE')}
              className={`px-2.5 py-1 rounded-md font-medium transition ${
                viewMode === 'CHART_AND_TABLE' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="نمایش همزمان نمودار و جدول"
            >
              هر دو
            </button>
            <button
              onClick={() => setViewMode('CHART_ONLY')}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'CHART_ONLY' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="فقط نمودار خطی"
            >
              <LineChartIcon className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('TABLE_ONLY')}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'TABLE_ONLY' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              title="فقط جدول تحلیلی"
            >
              <TableIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* KPI 1: Average Accuracy */}
        <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-indigo-800 text-xs font-bold">
            <span>میانگین دقت برآورد</span>
            <Percent className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <div className="text-xl md:text-2xl font-black text-indigo-950 font-mono">
            {toPersianDigits(avgAccuracy)}٪
          </div>
          <span className="text-[10px] text-indigo-600 block">
            دقت میانگین واحدهای فنی و انبار
          </span>
        </div>

        {/* KPI 2: Total Net Variance */}
        <div className="border border-slate-200 bg-slate-50/60 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold">
            <span>انحراف خالص ریالی</span>
            {netVarianceTomans >= 0 ? (
              <ArrowUpRight className="w-3.5 h-3.5 text-rose-500" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5 text-emerald-500" />
            )}
          </div>
          <div className="text-xl md:text-2xl font-black font-mono text-slate-800">
            {formatPriceTomans(Math.abs(netVarianceTomans))}
          </div>
          <span className={`text-[10px] font-bold block ${netVarianceTomans >= 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
            {netVarianceTomans >= 0 ? 'کسری برآورد اولیه' : 'صرفه‌جویی زیر بودجه'} ({toPersianDigits(Math.abs(Math.round(netVariancePercent * 10) / 10))}٪)
          </span>
        </div>

        {/* KPI 3: Accurate Estimates */}
        <div className="border border-emerald-100 bg-emerald-50/40 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-emerald-800 text-xs font-bold">
            <span>برآوردهای بسیار دقیق</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xl md:text-2xl font-black text-emerald-950 font-mono">
            {toPersianDigits(accurateCount)} <span className="text-xs font-normal text-emerald-700">ردیف</span>
          </div>
          <span className="text-[10px] text-emerald-700 block">
            انحراف کمتر از ۵ درصد (خطای مجاز)
          </span>
        </div>

        {/* KPI 4: Underestimated / Overestimated Breakdown */}
        <div className="border border-amber-100 bg-amber-50/40 rounded-xl p-3.5 space-y-1">
          <div className="flex items-center justify-between text-amber-800 text-xs font-bold">
            <span>توزیع انحرافات</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-xs md:text-sm font-bold text-amber-950 flex items-center gap-2 pt-1 font-mono">
            <span className="text-rose-700">{toPersianDigits(underestimatedCount)} کم‌برآورد</span>
            <span>/</span>
            <span className="text-blue-700">{toPersianDigits(overestimatedCount)} بیش‌برآورد</span>
          </div>
          <span className="text-[10px] text-amber-700 block">
            از مجموع {toPersianDigits(totalEvaluated)} سفارش نهایی
          </span>
        </div>
      </div>

      {/* Main Line Chart */}
      {viewMode !== 'TABLE_ONLY' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 font-bold text-blue-700">
                <span className="w-3 h-0.5 bg-blue-600 rounded"></span>
                <span>مبلغ پیش‌بینی شده در درخواست خرید (انبار)</span>
              </span>
              <span className="flex items-center gap-1.5 font-bold text-emerald-700">
                <span className="w-3 h-0.5 bg-emerald-600 rounded"></span>
                <span>مبلغ نهایی فاکتور ثبت شده (واحد مالی)</span>
              </span>
            </div>
            <span className="text-[11px] text-slate-400 hidden sm:inline">واحد ارقام: میلیون تومان</span>
          </div>

          <div className="h-80 w-full">
            {filteredRecords.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                خرید نهایی‌شده‌ای منطبق با فیلترهای انتخابی یافت نشد.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={filteredRecords}
                  margin={{ top: 15, right: 20, left: 20, bottom: 25 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="shortTitle"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(val) => `${toPersianDigits(val)} م`}
                  />
                  <Tooltip content={<CustomLineTooltip />} />
                  <Legend
                    verticalAlign="top"
                    height={32}
                    formatter={(val) => (
                      <span className="text-xs font-semibold text-slate-700 px-1">
                        {val === 'estimatedMillions' ? 'مبلغ پیش‌بینی اولیه انبار' : 'مبلغ نهایی فاکتور مالی'}
                      </span>
                    )}
                  />
                  <Line
                    type="monotone"
                    dataKey="estimatedMillions"
                    name="estimatedMillions"
                    stroke="#2563eb"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#2563eb' }}
                    activeDot={{ r: 6 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="finalMillions"
                    name="finalMillions"
                    stroke="#059669"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#059669' }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* Breakdown Comparison Table */}
      {viewMode !== 'CHART_ONLY' && (
        <div className="space-y-3 pt-2">
          <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
            <TableIcon className="w-3.5 h-3.5 text-slate-600" />
            <span>جدول تفصیلی کنترل انحراف مبالغ و رتبه‌بندی دقت برآورد</span>
          </h4>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200 font-bold">
                <tr>
                  <th className="py-2.5 px-3">کد رهگیری</th>
                  <th className="py-2.5 px-3">شرح کالا و ملزومات</th>
                  <th className="py-2.5 px-3">واحد متقاضی</th>
                  <th className="py-2.5 px-3 text-left">برآورد اولیه انبار</th>
                  <th className="py-2.5 px-3 text-left">فاکتور نهایی مالی</th>
                  <th className="py-2.5 px-3 text-left">انحراف مبلغ</th>
                  <th className="py-2.5 px-3 text-center">درصد انحراف</th>
                  <th className="py-2.5 px-3 text-center">وضعیت دقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-6 text-slate-400">
                      موردی برای نمایش وجود ندارد.
                    </td>
                  </tr>
                ) : (
                  filteredRecords.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50 transition">
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-900 whitespace-nowrap">
                        {rec.trackingCode}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-900 max-w-xs truncate" title={rec.title}>
                        {rec.title}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                        {rec.department}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-medium text-blue-700 whitespace-nowrap">
                        {formatPriceTomans(rec.estimatedPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-bold text-emerald-800 whitespace-nowrap">
                        {formatPriceTomans(rec.finalPrice)}
                      </td>
                      <td className={`py-2.5 px-3 text-left font-mono font-bold whitespace-nowrap ${
                        rec.varianceTomans > 0 ? 'text-rose-700' : rec.varianceTomans < 0 ? 'text-emerald-700' : 'text-slate-500'
                      }`}>
                        {rec.varianceTomans > 0 ? '+' : ''}{formatPriceTomans(rec.varianceTomans)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          rec.absVariancePercent <= 5
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.absVariancePercent <= 12
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}>
                          {rec.variancePercent > 0 ? '+' : ''}{toPersianDigits(rec.variancePercent)}٪
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        {rec.absVariancePercent <= 5 ? (
                          <span className="text-[11px] text-emerald-700 font-bold flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>تطابق عالی</span>
                          </span>
                        ) : rec.isUnderestimated ? (
                          <span className="text-[11px] text-rose-700 font-bold flex items-center justify-center gap-1">
                            <ArrowUpRight className="w-3 h-3" />
                            <span>کم‌برآورد (افزایش نرخ)</span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-blue-700 font-bold flex items-center justify-center gap-1">
                            <ArrowDownRight className="w-3 h-3" />
                            <span>بیش‌برآورد (تخفیف خرید)</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

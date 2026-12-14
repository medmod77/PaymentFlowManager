import React, { useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  CartesianGrid,
} from 'recharts';
import {
  Building2,
  Award,
  Download,
  Filter,
  TrendingUp,
  Percent,
  Layers,
  CheckCircle2,
} from 'lucide-react';
import { PurchaseRequest } from '../types';
import {
  formatPriceTomans,
  toPersianDigits,
  formatNumberWithCommas,
} from '../utils/persianDate';
import { exportSupplierPerformanceToCSV } from '../utils/exportCsv';

interface SupplierPerformanceWidgetProps {
  requests: PurchaseRequest[];
}

const HIGHLIGHT_COLORS = [
  '#4338ca', // Deep Indigo (Top 1)
  '#059669', // Emerald (Top 2)
  '#d97706', // Amber (Top 3)
  '#2563eb', // Blue (Top 4)
  '#7c3aed', // Purple (Top 5)
  '#64748b', // Slate for others
];

export const SupplierPerformanceWidget: React.FC<SupplierPerformanceWidgetProps> = ({
  requests,
}) => {
  const [filterLimit, setFilterLimit] = useState<'ALL' | 'TOP_5' | 'TOP_10'>('ALL');
  const [minSpendThreshold, setMinSpendThreshold] = useState<number>(0);

  // Group completed requests by supplier
  const completedPurchases = requests.filter(
    (r) => r.financeDetails.completed && (r.financeDetails.totalPrice || 0) > 0
  );

  const totalProcurementSpend = completedPurchases.reduce(
    (sum, r) => sum + (r.financeDetails.totalPrice || 0),
    0
  );

  const supplierAggregates: Record<
    string,
    {
      totalSpend: number;
      orderCount: number;
      categories: Set<string>;
      paymentMethods: Set<string>;
      lastPurchaseDate?: string;
    }
  > = {};

  completedPurchases.forEach((req) => {
    const name = (req.financeDetails.supplierName || 'تامین‌کننده متفرقه').trim();
    if (!supplierAggregates[name]) {
      supplierAggregates[name] = {
        totalSpend: 0,
        orderCount: 0,
        categories: new Set(),
        paymentMethods: new Set(),
        lastPurchaseDate: req.financeDetails.completedAt || req.requestedDate,
      };
    }
    supplierAggregates[name].totalSpend += req.financeDetails.totalPrice || 0;
    supplierAggregates[name].orderCount += 1;
    if (req.category) supplierAggregates[name].categories.add(req.category);
    if (req.financeDetails.paymentMethod) {
      supplierAggregates[name].paymentMethods.add(req.financeDetails.paymentMethod);
    }
  });

  const allSuppliers = Object.entries(supplierAggregates)
    .map(([name, data]) => {
      const percentShare =
        totalProcurementSpend > 0
          ? (data.totalSpend / totalProcurementSpend) * 100
          : 0;
      return {
        name,
        shortName: name.length > 25 ? name.slice(0, 25) + '...' : name,
        totalSpend: data.totalSpend,
        displaySpendMillions: Math.round(data.totalSpend / 1000000),
        orderCount: data.orderCount,
        percentShare,
        categories: Array.from(data.categories),
        paymentMethods: Array.from(data.paymentMethods),
      };
    })
    .sort((a, b) => b.totalSpend - a.totalSpend);

  // Filter based on user controls
  let displaySuppliers = allSuppliers.filter((s) => s.totalSpend >= minSpendThreshold);
  if (filterLimit === 'TOP_5') {
    displaySuppliers = displaySuppliers.slice(0, 5);
  } else if (filterLimit === 'TOP_10') {
    displaySuppliers = displaySuppliers.slice(0, 10);
  }

  // Key KPI partners
  const topPartner = allSuppliers[0];
  const top3Spend = allSuppliers
    .slice(0, 3)
    .reduce((sum, s) => sum + s.totalSpend, 0);
  const top3Share =
    totalProcurementSpend > 0 ? (top3Spend / totalProcurementSpend) * 100 : 0;
  const avgOrderValue =
    completedPurchases.length > 0
      ? Math.round(totalProcurementSpend / completedPurchases.length)
      : 0;

  // Custom Recharts Tooltip
  const CustomSupplierTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl shadow-xl text-xs border border-slate-700 space-y-1.5 max-w-xs">
          <div className="flex items-center gap-1.5 border-b border-slate-700 pb-1.5 font-bold text-slate-100">
            <Building2 className="w-3.5 h-3.5 text-indigo-400" />
            <span>{data.name}</span>
          </div>
          <div className="flex justify-between items-center text-slate-300">
            <span>مجموع گردش مالی:</span>
            <span className="font-mono font-bold text-emerald-400">
              {formatPriceTomans(data.totalSpend)}
            </span>
          </div>
          <div className="flex justify-between items-center text-slate-300">
            <span>تعداد سفارش‌های خرید:</span>
            <span className="font-mono text-white">{toPersianDigits(data.orderCount)} فقره</span>
          </div>
          <div className="flex justify-between items-center text-slate-300">
            <span>سهم از کل تدارکات:</span>
            <span className="font-mono text-amber-300 font-bold">
              {toPersianDigits(data.percentShare.toFixed(1))}٪
            </span>
          </div>
          {data.categories.length > 0 && (
            <div className="text-[10px] text-slate-400 pt-1 border-t border-slate-800">
              اقلام: {data.categories.join('، ')}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-5">
      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Award className="w-4 h-4" />
            </div>
            <h3 className="font-bold text-sm md:text-base text-slate-900">
              گزارش عملکرد و توزیع هزینه‌ها بر اساس تامین‌کنندگان (Supplier Performance)
            </h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            شناسایی شرکای کلیدی تدارکات، تمرکز نقدینگی و تحلیل حجم گردش مالی به تفکیک وندورها
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Filter Range */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setFilterLimit('ALL')}
              className={`px-2.5 py-1 rounded-md transition ${
                filterLimit === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه وندورها ({toPersianDigits(allSuppliers.length)})
            </button>
            <button
              onClick={() => setFilterLimit('TOP_5')}
              className={`px-2.5 py-1 rounded-md transition ${
                filterLimit === 'TOP_5'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              ۵ شرکت برتر
            </button>
            <button
              onClick={() => setFilterLimit('TOP_10')}
              className={`px-2.5 py-1 rounded-md transition ${
                filterLimit === 'TOP_10'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-indigo-700'
              }`}
            >
              ۱۰ شرکت برتر
            </button>
          </div>

          {/* Export to CSV */}
          <button
            onClick={() => exportSupplierPerformanceToCSV(allSuppliers)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg transition shadow-xs"
            title="دانلود گزارش جامع عملکرد تامین‌کنندگان با فرمت CSV برای حسابداری"
          >
            <Download className="w-3.5 h-3.5" />
            <span>خروجی اکسل وندورها</span>
          </button>
        </div>
      </div>

      {/* KPI Cards for Supplier Concentration */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-1">
          <span className="text-slate-500 text-[11px] block">شریک تجاری رتبه ۱ کارخانه:</span>
          <span className="font-extrabold text-sm text-indigo-950 truncate block" title={topPartner?.name}>
            {topPartner ? topPartner.name : 'ثبت نشده'}
          </span>
          <span className="text-[11px] font-bold text-indigo-700 font-mono block">
            {topPartner ? formatPriceTomans(topPartner.totalSpend) : '۰'} ({topPartner ? toPersianDigits(topPartner.percentShare.toFixed(1)) : 0}٪ کل)
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/50 space-y-1">
          <span className="text-slate-500 text-[11px] block">نرخ تمرکز ۳ تامین‌کننده برتر:</span>
          <span className="font-extrabold text-lg text-amber-950 font-mono block">
            {toPersianDigits(top3Share.toFixed(1))}٪
          </span>
          <span className="text-[11px] text-slate-500 block">
            از کل بودجه پرداختی ({formatPriceTomans(top3Spend)})
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-1">
          <span className="text-slate-500 text-[11px] block">تعداد وندورهای فعال و معتبر:</span>
          <span className="font-extrabold text-lg text-emerald-950 font-mono block">
            {toPersianDigits(allSuppliers.length)} شرکت
          </span>
          <span className="text-[11px] text-slate-500 block">
            در ۱۱ واحد سازمانی کارخانه
          </span>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1">
          <span className="text-slate-500 text-[11px] block">میانگین ارزش سفارش به تامین‌کننده:</span>
          <span className="font-extrabold text-lg text-slate-900 font-mono block">
            {formatPriceTomans(avgOrderValue)}
          </span>
          <span className="text-[11px] text-slate-500 block">
            بر مبنای {toPersianDigits(completedPurchases.length)} فاکتور تایید شده
          </span>
        </div>
      </div>

      {/* Main Recharts Visualization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Horizontal Bar Chart (Total Spend per Vendor) */}
        <div className="lg:col-span-8 bg-slate-50/70 border border-slate-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" />
              <span>توزیع مجموع مبالغ خرید به تفکیک تامین‌کنندگان (میلیون تومان)</span>
            </span>
            <span className="text-[11px] text-slate-500">
              ترتیب از بیشترین گردش مالی
            </span>
          </div>

          <div className="w-full h-80">
            {displaySuppliers.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                هیچ خریدی برای نمایش در این بازه ثبت نشده است.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={displaySuppliers}
                  layout="vertical"
                  margin={{ top: 5, right: 30, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(v) => `${toPersianDigits(v)} م`}
                  />
                  <YAxis
                    dataKey="shortName"
                    type="category"
                    width={140}
                    tick={{ fontSize: 11, fill: '#1e293b', fontWeight: 600 }}
                  />
                  <Tooltip content={<CustomSupplierTooltip />} />
                  <Bar
                    dataKey="displaySpendMillions"
                    name="مجموع هزینه (میلیون تومان)"
                    radius={[0, 6, 6, 0]}
                  >
                    {displaySuppliers.map((entry, index) => (
                      <Cell
                        key={`cell-${entry.name}`}
                        fill={HIGHLIGHT_COLORS[index] || '#64748b'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Highlighted Partners Ledger */}
        <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 bg-white space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>فهرست شرکای کلیدی (Key Partners)</span>
            </span>
            <span className="text-[10px] text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">
              تدارکات
            </span>
          </div>

          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto space-y-1 text-xs">
            {displaySuppliers.map((sup, idx) => (
              <div key={sup.name} className="pt-2 pb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0 pr-1">
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 text-white"
                    style={{ backgroundColor: HIGHLIGHT_COLORS[idx] || '#64748b' }}
                  >
                    {toPersianDigits(idx + 1)}
                  </span>
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 truncate block text-xs" title={sup.name}>
                      {sup.name}
                    </span>
                    <span className="text-[10px] text-slate-400 block">
                      {toPersianDigits(sup.orderCount)} سفارش · {toPersianDigits(sup.percentShare.toFixed(1))}٪ سهم
                    </span>
                  </div>
                </div>

                <div className="text-left font-mono font-black text-indigo-950 text-xs shrink-0 mr-2">
                  {formatNumberWithCommas(Math.round(sup.totalSpend / 1000000))} م
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500 leading-relaxed">
            <span className="font-semibold text-slate-700">نکته مدیریتی: </span>
            وندورهای با رنگ‌های مشخص شده بیشترین وابستگی زنجیره تامین کارخانه را تشکیل می‌دهند و جهت تخفیف‌های نقدی و اولویت تسویه توصیه می‌گردند.
          </div>
        </div>
      </div>
    </div>
  );
};

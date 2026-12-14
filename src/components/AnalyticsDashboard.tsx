import React, { useState } from 'react';
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { PurchaseRequest, HistoricalConsumptionRecord } from '../types';
import {
  formatPriceTomans,
  toPersianDigits,
  formatNumberWithCommas,
} from '../utils/persianDate';
import {
  PieChart as PieIcon,
  BarChart3,
  TrendingUp,
  Download,
  AlertTriangle,
  Building,
  CreditCard,
  Briefcase,
  Layers,
} from 'lucide-react';
import { exportAllPurchasesToCSV } from '../utils/exportCsv';
import { SupplierPerformanceWidget } from './SupplierPerformanceWidget';
import { CostEstimationVarianceWidget } from './CostEstimationVarianceWidget';
import { StockoutPredictionWidget } from './StockoutPredictionWidget';

interface AnalyticsDashboardProps {
  requests: PurchaseRequest[];
  pettyCashCapTomans?: number;
  stockRecords?: HistoricalConsumptionRecord[];
  onOpenNewWarehouseModal?: (prefill?: any) => void;
}

const COLORS = [
  '#4f46e5', // Indigo
  '#059669', // Emerald
  '#d97706', // Amber
  '#dc2626', // Crimson
  '#0284c7', // Sky
  '#7c3aed', // Purple
  '#e11d48', // Rose
  '#475569', // Slate
];

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  requests,
  pettyCashCapTomans = 350000000,
  stockRecords = [],
  onOpenNewWarehouseModal,
}) => {
  const [selectedTimeRange, setSelectedTimeRange] = useState<'ALL' | 'MONTH' | 'CRITICAL_ONLY'>('ALL');

  // Filter requests based on time or criteria
  const targetRequests = requests.filter((r) => {
    if (!r.financeDetails.completed) return false;
    if (selectedTimeRange === 'CRITICAL_ONLY') {
      return (
        r.urgency === 'EMERGENCY' ||
        r.financeDetails.paymentPriority === 'بحرانی'
      );
    }
    return true;
  });

  // 1. Category Breakdown Data
  const categoryMap: Record<string, number> = {};
  targetRequests.forEach((req) => {
    const cat = req.category || 'سایر اقلام';
    const amount = req.financeDetails.totalPrice || 0;
    categoryMap[cat] = (categoryMap[cat] || 0) + amount;
  });

  const categoryData = Object.entries(categoryMap)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // 2. Department Breakdown Data
  const departmentMap: Record<string, number> = {};
  targetRequests.forEach((req) => {
    const dept = req.department || 'عمومی کارخانه';
    const amount = req.financeDetails.totalPrice || 0;
    departmentMap[dept] = (departmentMap[dept] || 0) + amount;
  });

  const departmentData = Object.entries(departmentMap)
    .map(([name, value]) => ({
      name: name.replace('خط تولید اصلی - ', '').replace('واحد ', ''),
      fullName: name,
      amount: value,
      displayAmount: Math.round(value / 1000000), // in Millions of Tomans
    }))
    .sort((a, b) => b.amount - a.amount);

  // 3. Payment Method Breakdown Data
  const paymentMethodMap: Record<string, number> = {};
  targetRequests.forEach((req) => {
    const method = req.financeDetails.paymentMethod || 'تعیین نشده';
    const amount = req.financeDetails.totalPrice || 0;
    paymentMethodMap[method] = (paymentMethodMap[method] || 0) + amount;
  });

  const paymentMethodData = Object.entries(paymentMethodMap).map(([name, value]) => ({
    name,
    amount: value,
    displayAmount: Math.round(value / 1000000),
  }));

  // 4. Top Suppliers
  const supplierMap: Record<string, { count: number; total: number }> = {};
  targetRequests.forEach((req) => {
    const sup = req.financeDetails.supplierName || 'تعیین نشده';
    if (!supplierMap[sup]) {
      supplierMap[sup] = { count: 0, total: 0 };
    }
    supplierMap[sup].count += 1;
    supplierMap[sup].total += req.financeDetails.totalPrice || 0;
  });

  const topSuppliers = Object.entries(supplierMap)
    .map(([name, data]) => ({ name, ...data }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  const totalCalculated = targetRequests.reduce(
    (sum, r) => sum + (r.financeDetails.totalPrice || 0),
    0
  );

  const chequeTotal = targetRequests
    .filter((r) => r.financeDetails.paymentMethod === 'چک صیادی')
    .reduce((sum, r) => sum + (r.financeDetails.totalPrice || 0), 0);

  const transferTotal = targetRequests
    .filter((r) => r.financeDetails.paymentMethod?.includes('حواله'))
    .reduce((sum, r) => sum + (r.financeDetails.totalPrice || 0), 0);

  // Custom Tooltip for Recharts
  const CustomCurrencyTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0];
      return (
        <div className="bg-slate-900 text-white p-3 rounded-lg shadow-xl text-xs border border-slate-700">
          <p className="font-bold text-slate-200 mb-1">{data.name || data.payload?.fullName}</p>
          <p className="text-emerald-400 font-mono font-bold">
            {formatPriceTomans(data.value || data.payload?.amount)}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 md:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base md:text-lg font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600" />
            <span>داشبورد تحلیلی و نمودارهای مالی تدارکات کارخانه</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            تحلیل تخصصی هزینه‌های خرید، توزیع بر اساس دسته‌بندی اقلام، خطوط تولید و شیوه پرداخت
          </p>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          {/* Time range selector */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-semibold">
            <button
              onClick={() => setSelectedTimeRange('ALL')}
              className={`px-3 py-1.5 rounded-md transition ${
                selectedTimeRange === 'ALL'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه دوره‌ها
            </button>
            <button
              onClick={() => setSelectedTimeRange('CRITICAL_ONLY')}
              className={`px-3 py-1.5 rounded-md transition ${
                selectedTimeRange === 'CRITICAL_ONLY'
                  ? 'bg-white text-rose-700 shadow-sm'
                  : 'text-slate-600 hover:text-rose-700'
              }`}
            >
              فقط اقلام بحرانی و فوری
            </button>
          </div>

          {/* Export to CSV for Accounting */}
          <button
            onClick={() => exportAllPurchasesToCSV(requests)}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-lg shadow-sm transition whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>خروجی اکسل / CSV حسابداری</span>
          </button>
        </div>
      </div>

      {/* KPI Highlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <span className="text-xs text-slate-500 block mb-1">مجموع خرید نهایی شده</span>
          <div className="text-lg md:text-xl font-black text-slate-900 font-mono">
            {formatPriceTomans(totalCalculated)}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            بر اساس {toPersianDigits(targetRequests.length)} ردیف کالایی تایید شده
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <span className="text-xs text-slate-500 block mb-1">تعهدات پرداخت با چک صیادی</span>
          <div className="text-lg md:text-xl font-black text-amber-700 font-mono">
            {formatPriceTomans(chequeTotal)}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {totalCalculated > 0
              ? `${toPersianDigits(Math.round((chequeTotal / totalCalculated) * 100))}٪ از کل هزینه‌ها`
              : '۰٪'}
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <span className="text-xs text-slate-500 block mb-1">پرداخت‌های نقدی و حواله ساتنا</span>
          <div className="text-lg md:text-xl font-black text-emerald-700 font-mono">
            {formatPriceTomans(transferTotal)}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            تسویه‌های مستقیم و فوری
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <span className="text-xs text-slate-500 block mb-1">تعداد تامین‌کنندگان فعال</span>
          <div className="text-lg md:text-xl font-black text-indigo-900 font-mono">
            {toPersianDigits(Object.keys(supplierMap).length)}
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">
            شرکت‌ها و فروشندگان طرف معامله
          </span>
        </div>
      </div>

      {/* Main Charts Grid: Pie (Categories) + Bar (Departments) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Category Expenses Donut Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-indigo-600" />
              <span>توزیع هزینه‌ها بر اساس دسته‌بندی اقلام (نمودار دایره‌ای)</span>
            </h3>
            <span className="text-xs text-slate-400">به تفکیک سهم ریالی</span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {categoryData.length === 0 ? (
              <p className="text-xs text-slate-400">داده‌ای برای نمایش وجود ندارد.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomCurrencyTooltip />} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    formatter={(value) => (
                      <span className="text-xs text-slate-700 font-medium px-1">
                        {value}
                      </span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2: Department Expenses Bar Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <span>مصرف بودجه بر اساس واحدهای کارخانه (میلیون تومان)</span>
            </h3>
            <span className="text-xs text-slate-400">نمودار میله‌ای</span>
          </div>

          <div className="h-72 w-full flex items-center justify-center">
            {departmentData.length === 0 ? (
              <p className="text-xs text-slate-400">داده‌ای برای نمایش وجود ندارد.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={departmentData} margin={{ top: 10, right: 10, left: 10, bottom: 25 }}>
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#475569' }}
                    tickFormatter={(val) => toPersianDigits(val)}
                  />
                  <Tooltip content={<CustomCurrencyTooltip />} />
                  <Bar
                    dataKey="displayAmount"
                    name="مبلغ (میلیون تومان)"
                    fill="#059669"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* 1. Historical Purchase Trend & SMA Stockout Runout Prediction Alert Widget */}
      <StockoutPredictionWidget
        requests={requests}
        stockRecords={stockRecords}
        onOpenNewWarehouseModal={onOpenNewWarehouseModal}
      />

      {/* 2. Cost Estimation Variance Line Chart Widget (Budget Deviation Control) */}
      <CostEstimationVarianceWidget requests={requests} />

      {/* 3. Supplier Performance Widget (Recharts Distribution & Vendor Highlighting) */}
      <SupplierPerformanceWidget requests={requests} />

      {/* Second Row: Payment Methods Chart + Top Suppliers Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Payment Methods Bar Chart */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-indigo-600" />
              <span>ترکیب روش‌های پرداخت و تسویه مالی</span>
            </h3>
            <span className="text-xs text-slate-400">چک، حواله و نقد</span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={paymentMethodData} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                <XAxis type="number" tickFormatter={(v) => `${toPersianDigits(v)} م`} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomCurrencyTooltip />} />
                <Bar dataKey="displayAmount" fill="#4f46e5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Suppliers Table / Vendor Analysis */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
              <Building className="w-4 h-4 text-slate-700" />
              <span>تامین‌کنندگان برتر بر اساس گردش مالی (تحلیل تدارکات)</span>
            </h3>
            <span className="text-xs text-slate-400">۵ شرکت برتر</span>
          </div>

          <div className="divide-y divide-slate-100">
            {topSuppliers.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">تامین‌کننده‌ای ثبت نشده است.</p>
            ) : (
              topSuppliers.map((sup, idx) => (
                <div key={sup.name} className="py-2.5 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-[11px]">
                      {toPersianDigits(idx + 1)}
                    </span>
                    <div>
                      <span className="font-bold text-slate-800 block">{sup.name}</span>
                      <span className="text-[11px] text-slate-400">
                        {toPersianDigits(sup.count)} سفارش خرید قطعی
                      </span>
                    </div>
                  </div>
                  <div className="text-left font-mono font-bold text-indigo-950">
                    {formatPriceTomans(sup.total)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

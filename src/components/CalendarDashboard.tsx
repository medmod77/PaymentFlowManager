import React, { useState } from 'react';
import {
  Calendar as CalendarIcon,
  AlertTriangle,
  Clock,
  Wallet,
  Building,
  CheckCircle2,
  DollarSign,
  Layers,
  ChevronRight,
  ChevronLeft,
  Bell,
  Scale,
  Send,
} from 'lucide-react';
import { PurchaseRequest, CashRequisition, FactorySettings } from '../types';
import {
  toPersianDigits,
  formatPriceTomans,
  formatNumberWithCommas,
  getCurrentPersianDate,
  getPersianMonthDays,
  getTodayPersianDate,
} from '../utils/persianDate';

interface CalendarDashboardProps {
  requests: PurchaseRequest[];
  cashRequisitions: CashRequisition[];
  settings: FactorySettings;
  onOpenFinanceModal?: (req: PurchaseRequest) => void;
}

export const CalendarDashboard: React.FC<CalendarDashboardProps> = ({
  requests,
  cashRequisitions,
  settings,
  onOpenFinanceModal,
}) => {
  // Every day of the Persian month the factory is currently working in.
  const sampleDays = getPersianMonthDays();

  const [selectedDate, setSelectedDate] = useState<string>(() => getTodayPersianDate());
  const [filterPriority, setFilterPriority] = useState<string>('ALL');

  // Completed finance items that have a due date
  const purchasesWithDue = requests.filter(
    (r) => r.financeDetails.completed && r.financeDetails.duePaymentDate
  );

  // Group items by date
  const itemsByDate: Record<string, { requests: PurchaseRequest[]; cashReqs: CashRequisition[]; total: number }> = {};

  sampleDays.forEach((d) => {
    itemsByDate[d] = { requests: [], cashReqs: [], total: 0 };
  });

  const today = getTodayPersianDate();

  purchasesWithDue.forEach((r) => {
    const d = r.financeDetails.duePaymentDate || today;
    if (!itemsByDate[d]) itemsByDate[d] = { requests: [], cashReqs: [], total: 0 };
    itemsByDate[d].requests.push(r);
    itemsByDate[d].total += r.financeDetails.totalPrice || 0;
  });

  cashRequisitions.forEach((cr) => {
    const d = cr.dueDate || today;
    if (!itemsByDate[d]) itemsByDate[d] = { requests: [], cashReqs: [], total: 0 };
    itemsByDate[d].cashReqs.push(cr);
    itemsByDate[d].total += cr.amountTomans;
  });

  // Calculate Petty Cash consumption
  const pettyCashSpent = requests
    .filter((r) => r.financeDetails.completed && r.financeDetails.isPettyCash)
    .reduce((sum, r) => sum + (r.financeDetails.totalPrice || 0), 0);

  const pettyCashRemaining = Math.max(0, settings.pettyCashTotalBudgetTomans - pettyCashSpent);
  const pettyCashPercent = Math.min(
    100,
    Math.round((pettyCashSpent / settings.pettyCashTotalBudgetTomans) * 100)
  );

  // Department expenditures
  const departmentSpending: Record<string, number> = {};
  Object.keys(settings.monthlyDepartmentsBudget).forEach((dep) => {
    departmentSpending[dep] = 0;
  });

  requests.forEach((r) => {
    if (r.financeDetails.completed) {
      const dep = r.department;
      departmentSpending[dep] = (departmentSpending[dep] || 0) + (r.financeDetails.totalPrice || 0);
    }
  });

  // High Priority Alerts for Finance
  const criticalItems = requests.filter(
    (r) =>
      r.financeDetails.completed &&
      (r.financeDetails.priorityRank === 'A_CRITICAL' ||
        r.financeDetails.productionImpact === 'FULL_STOP' ||
        r.financeDetails.paymentPriority === 'بحرانی')
  );

  const selectedDayData = itemsByDate[selectedDate] || { requests: [], cashReqs: [], total: 0 };

  return (
    <div className="space-y-6">
      {/* Top Banner: Petty Cash & Requisition Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Petty Cash Balance */}
        <div className="bg-white border-2 border-emerald-300 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span>موجودی و تنخواه در اختیار کارخانه</span>
            </span>
            <span className="text-xs text-emerald-700 font-mono font-bold">
              {toPersianDigits(pettyCashPercent)}٪ مصرف شده
            </span>
          </div>

          <div className="flex items-baseline justify-between">
            <div>
              <span className="text-xs text-slate-500 block">مانده قابل خرج تنخواه:</span>
              <span className="text-xl font-black text-emerald-700 font-mono">
                {formatPriceTomans(pettyCashRemaining)}
              </span>
            </div>
            <div className="text-left text-xs text-slate-500">
              <span>از کل سقف: </span>
              <span className="font-bold text-slate-800 font-mono">
                {formatPriceTomans(settings.pettyCashTotalBudgetTomans)}
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                pettyCashPercent > 85
                  ? 'bg-rose-500'
                  : pettyCashPercent > 60
                  ? 'bg-amber-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${pettyCashPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500">
            صرفاً خریدهای خرد و نقدی از تنخواه کسر می‌شوند؛ خریدهای اعتباری و چک از تهران تامین می‌گردد.
          </p>
        </div>

        {/* Card 2: Alerts for Finance Team */}
        <div className="bg-white border-2 border-amber-300 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>پیام‌ها و هشدارهای فوری واحد مالی</span>
            </span>
            <span className="text-xs bg-rose-100 text-rose-800 px-2 py-0.5 rounded font-bold">
              {toPersianDigits(criticalItems.length)} مورد بحرانی
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            ردیف‌های دارای خطر توقف خط تولید یا جریمه سنگین قراردادی شناسایی شدند و باید در اولویت اول تخصیص وجه روزانه قرار گیرند.
          </p>

          <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
            <span>سررسیدهای ۲۴ تا ۴۸ ساعت آینده:</span>
            <span className="font-bold text-slate-900 font-mono">
              {toPersianDigits(purchasesWithDue.length)} فاکتور
            </span>
          </div>
        </div>

        {/* Card 3: Tehran Direct Requisitions */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Send className="w-4 h-4 text-indigo-600" />
              <span>درخواست‌های وجه ارسالی به تهران</span>
            </span>
            <span className="text-xs text-indigo-700 font-bold">مستقل از تنخواه</span>
          </div>

          <div className="text-xs text-slate-600 space-y-1">
            <div className="flex justify-between">
              <span>تعداد درخواست‌های کلان:</span>
              <span className="font-bold font-mono text-slate-900">
                {toPersianDigits(cashRequisitions.length)} مورد
              </span>
            </div>
            <div className="flex justify-between">
              <span>مجموع مبالغ ارسالی تهران:</span>
              <span className="font-bold font-mono text-indigo-950">
                {formatPriceTomans(cashRequisitions.reduce((s, c) => s + c.amountTomans, 0))}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            پس از تایید مدیر کارخانه، حواله مستقیم توسط خزانه‌داری دفتر مرکزی تهران اجرا می‌شود.
          </p>
        </div>
      </div>

      {/* Main Interactive Calendar Timeline & Details */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-5 h-5 text-indigo-600" />
              <span>تقویم سررسید پرداخت‌ها و برنامه‌ریزی خریدهای روزانه</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              بررسی سررسید روزانه خریدها، رتبه‌بندی اولویت (A تا D) و مدیریت تعهدات مالی
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">فیلتر رتبه اولویت:</span>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50"
            >
              <option value="ALL">همه اولویت‌ها</option>
              <option value="A_CRITICAL">فقط رتبه A (بحرانی - توقف خط)</option>
              <option value="B_HIGH">فقط رتبه B (اولویت بالا)</option>
            </select>
          </div>
        </div>

        {/* Days Horizontal Timeline Selector */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {sampleDays.map((d) => {
            const dayData = itemsByDate[d] || { requests: [], cashReqs: [], total: 0 };
            const count = dayData.requests.length + dayData.cashReqs.length;
            const isSelected = selectedDate === d;
            const hasCritical = dayData.requests.some(
              (r) => r.financeDetails.priorityRank === 'A_CRITICAL' || r.urgency === 'EMERGENCY'
            );

            return (
              <button
                key={d}
                onClick={() => setSelectedDate(d)}
                className={`p-3 rounded-xl border text-right transition shrink-0 min-w-[125px] flex flex-col justify-between ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-indigo-400'
                    : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <span className="text-xs font-bold font-mono">{d}</span>
                  {hasCritical && (
                    <span className="w-2 h-2 rounded-full bg-rose-500" title="دارای خرید بحرانی" />
                  )}
                </div>
                <div className="mt-1">
                  <span className={`text-[11px] block font-medium ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                    {toPersianDigits(count)} تعهد پرداخت
                  </span>
                  <span className={`text-xs font-mono font-bold block mt-0.5 ${isSelected ? 'text-emerald-300' : 'text-indigo-950'}`}>
                    {dayData.total > 0 ? `${formatNumberWithCommas(Math.round(dayData.total / 1000000))} م` : '۰'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Day Agenda & Detail List */}
        <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span className="font-bold text-sm text-slate-900">
                برنامه پرداخت و خریدهای روز: {selectedDate}
              </span>
            </div>
            <div className="text-xs text-slate-600">
              <span>مجموع سررسید این روز: </span>
              <span className="font-bold font-mono text-sm text-indigo-950 mr-1">
                {formatPriceTomans(selectedDayData.total)}
              </span>
            </div>
          </div>

          {selectedDayData.requests.length === 0 && selectedDayData.cashReqs.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              برای تاریخ {selectedDate} سررسید پرداخت ثبت نشده است. می‌توانید تاریخ دیگری را از نوار بالا انتخاب فرمایید.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Purchase requests due */}
              {selectedDayData.requests.map((r) => {
                const isCritical =
                  r.financeDetails.priorityRank === 'A_CRITICAL' ||
                  r.financeDetails.productionImpact === 'FULL_STOP';

                return (
                  <div
                    key={r.id}
                    className={`bg-white border rounded-xl p-4 shadow-xs space-y-2.5 transition ${
                      isCritical ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                          {r.trackingCode}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{r.title}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {r.financeDetails.isPettyCash ? (
                          <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded font-medium">
                            پرداخت از تنخواه کارخانه
                          </span>
                        ) : (
                          <span className="text-[10px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded font-medium">
                            پرداخت چک / مستقیم تهران
                          </span>
                        )}

                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                            isCritical
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {r.financeDetails.priorityRank === 'A_CRITICAL'
                            ? 'رتبه A (بحرانی)'
                            : r.financeDetails.priorityRank === 'B_HIGH'
                            ? 'رتبه B (بالا)'
                            : 'عادی'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-slate-600 pt-1">
                      <div>
                        <span className="text-slate-400 block">واحد متقاضی:</span>
                        <span className="font-medium text-slate-800">{r.department}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">تامین‌کننده:</span>
                        <span className="font-medium text-slate-800">
                          {r.financeDetails.supplierName || 'تعیین نشده'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">روش پرداخت:</span>
                        <span className="font-medium text-slate-800">
                          {r.financeDetails.paymentMethod}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block">مبلغ کل:</span>
                        <span className="font-bold text-slate-900 font-mono text-sm">
                          {formatPriceTomans(r.financeDetails.totalPrice)}
                        </span>
                      </div>
                    </div>

                    {/* Impact & Penalty tags */}
                    <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                      <span>
                        تاثیر بر خط:{' '}
                        <strong className="text-slate-700">
                          {r.financeDetails.productionImpact === 'FULL_STOP'
                            ? 'توقف کامل خط'
                            : 'ریسک شیفت بعدی'}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        جریمه قرارداد:{' '}
                        <strong className="text-slate-700">
                          {r.financeDetails.penaltyContractRisk === 'HEAVY_PENALTY'
                            ? 'جریمه سنگین دارد'
                            : 'بدون جریمه'}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        فاکتور: <strong className="text-slate-700">{r.financeDetails.invoiceNumber || 'ندارد'}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}

              {/* Cash Requisitions due */}
              {selectedDayData.cashReqs.map((cr) => (
                <div
                  key={cr.id}
                  className="bg-indigo-50/60 border border-indigo-200 rounded-xl p-4 shadow-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold bg-indigo-200 text-indigo-900 px-2 py-0.5 rounded">
                        {cr.trackingCode} (درخواست وجه)
                      </span>
                      <span className="text-xs font-bold text-indigo-950">{cr.title}</span>
                    </div>
                    <span className="text-xs font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
                      تامین مستقیم تهران
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">{cr.reason}</p>

                  <div className="flex items-center justify-between pt-1 border-t border-indigo-100 text-xs">
                    <span className="text-slate-500">
                      ذینفع: <strong>{cr.beneficiaryName}</strong> ({cr.bankName})
                    </span>
                    <span className="font-mono font-black text-indigo-950 text-sm">
                      {formatPriceTomans(cr.amountTomans)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Breakdown by Departments & Budget Tracking */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Building className="w-5 h-5 text-slate-700" />
              <span>کنترل بودجه ماهانه و تفکیک خرید واحدهای کارخانه</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              مقایسه هزینه‌کرد واقعی هر خط تولید در برابر سقف بودجه مصوب کارخانه
            </p>
          </div>
          <span className="text-xs text-slate-400">واحد مبالغ: تومان</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Object.entries(settings.monthlyDepartmentsBudget).map(([depName, budgetCap]) => {
            const spent = departmentSpending[depName] || 0;
            const percent = Math.min(100, Math.round((spent / budgetCap) * 100));
            const isOverBudget = spent > budgetCap;

            return (
              <div
                key={depName}
                className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span className="truncate max-w-[170px]" title={depName}>
                    {depName}
                  </span>
                  <span
                    className={`font-mono text-[11px] ${
                      isOverBudget ? 'text-rose-600' : 'text-slate-600'
                    }`}
                  >
                    {toPersianDigits(percent)}٪
                  </span>
                </div>

                <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      isOverBudget
                        ? 'bg-rose-500'
                        : percent > 75
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${percent}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                  <span>خرید قطعی:</span>
                  <span className="font-bold text-slate-800 font-mono">
                    {formatNumberWithCommas(Math.round(spent / 1000000))} م
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>سقف بودجه:</span>
                  <span className="font-mono">
                    {formatNumberWithCommas(Math.round(budgetCap / 1000000))} م
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

import React from 'react';
import { Clock, ShieldCheck, CreditCard, Send, AlertTriangle } from 'lucide-react';
import { PurchaseRequest } from '../types';
import { toPersianDigits, formatPriceTomans } from '../utils/persianDate';

interface DashboardStatsProps {
  requests: PurchaseRequest[];
  onSelectFilter?: (status: string) => void;
}

export const DashboardStats: React.FC<DashboardStatsProps> = ({ requests }) => {
  const pendingManager = requests.filter((r) => r.status === 'SUBMITTED_BY_WAREHOUSE');
  const pendingFinance = requests.filter((r) => r.status === 'APPROVED_BY_MANAGER');
  const financeCompleted = requests.filter((r) => r.status === 'FINANCE_COMPLETED');
  const sentToTehran = requests.filter((r) => r.status === 'SENT_TO_TEHRAN');

  const totalCompletedAmount = requests
    .filter((r) => r.financeDetails.completed)
    .reduce((sum, r) => sum + (r.financeDetails.totalPrice || 0), 0);

  const emergencyCount = requests.filter(
    (r) => r.urgency === 'EMERGENCY' && r.status !== 'SENT_TO_TEHRAN'
  ).length;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
      {/* 1. Pending Manager */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span>۱. منتظر تایید مدیر کارخانه</span>
          <Clock className="w-4 h-4 text-amber-500" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-xl md:text-2xl font-black text-slate-900 font-mono">
            {toPersianDigits(pendingManager.length)}
          </span>
          <span className="text-xs text-slate-500">درخواست انبار</span>
        </div>
        {emergencyCount > 0 && (
          <p className="text-[11px] text-rose-600 mt-1 font-semibold flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            <span>{toPersianDigits(emergencyCount)} مورد توقف خط / بحرانی</span>
          </p>
        )}
      </div>

      {/* 2. Pending Finance */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span>۲. تایید شده / خرید و قیمت‌گذاری</span>
          <ShieldCheck className="w-4 h-4 text-blue-500" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-xl md:text-2xl font-black text-slate-900 font-mono">
            {toPersianDigits(pendingFinance.length)}
          </span>
          <span className="text-xs text-slate-500">در کارتابل مالی</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">تامین‌کننده و قیمت استعلام شود</p>
      </div>

      {/* 3. Finance Completed */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span>۳. آماده در صورت‌جلسه</span>
          <CreditCard className="w-4 h-4 text-emerald-600" />
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-xl md:text-2xl font-black text-slate-900 font-mono">
            {toPersianDigits(financeCompleted.length)}
          </span>
          <span className="text-xs text-slate-500">ردیف تکمیل شده</span>
        </div>
        <p className="text-[11px] text-emerald-700 font-medium mt-1">آماده چاپ و ارسال</p>
      </div>

      {/* 4. Total Amount */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
        <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
          <span>مجموع مبالغ مصوب کارخانه</span>
          <Send className="w-4 h-4 text-indigo-600" />
        </div>
        <div className="flex items-baseline gap-1">
          <span className="text-lg md:text-xl font-black text-indigo-950 font-mono">
            {formatPriceTomans(totalCompletedAmount)}
          </span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">
          شامل {toPersianDigits(sentToTehran.length)} ردیف ارسالی تهران
        </p>
      </div>
    </div>
  );
};

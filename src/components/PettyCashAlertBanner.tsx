import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Wallet,
  ArrowRight,
  Send,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { PurchaseRequest } from '../types';
import {
  formatPriceTomans,
  toPersianDigits,
  formatNumberWithCommas,
} from '../utils/persianDate';

interface PettyCashAlertBannerProps {
  requests: PurchaseRequest[];
  pettyCashCapTomans: number;
  onNavigateToMinutes?: () => void;
  onNavigateToCashRequisitions?: () => void;
}

export const PettyCashAlertBanner: React.FC<PettyCashAlertBannerProps> = ({
  requests,
  pettyCashCapTomans,
  onNavigateToMinutes,
  onNavigateToCashRequisitions,
}) => {
  // Calculate total spent from petty cash
  const pettyCashSpent = requests
    .filter((r) => r.financeDetails.completed && r.financeDetails.isPettyCash)
    .reduce((sum, r) => sum + (r.financeDetails.totalPrice || 0), 0);

  const percentage = pettyCashCapTomans > 0 ? Math.round((pettyCashSpent / pettyCashCapTomans) * 100) : 0;
  const isOverBudget = pettyCashSpent > pettyCashCapTomans;
  const isNearLimit = percentage >= 80 && !isOverBudget;
  const deficitAmount = pettyCashSpent - pettyCashCapTomans;
  const remainingAmount = Math.max(0, pettyCashCapTomans - pettyCashSpent);

  // If budget is completely normal, don't show an intrusive alarm
  if (!isOverBudget && !isNearLimit) {
    return null;
  }

  if (isOverBudget) {
    return (
      <div className="bg-rose-50 border-2 border-rose-500 rounded-xl p-4 md:p-5 shadow-sm text-rose-950 space-y-3 animate-in fade-in">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-rose-600 text-white rounded-lg shrink-0 mt-0.5">
              <AlertOctagon className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-black text-sm md:text-base text-rose-900">
                  هشدار قرمز: مجموع خریدهای تنخواه از سقف تعیین‌شده فراتر رفت!
                </h4>
                <span className="text-xs bg-rose-200 text-rose-900 px-2 py-0.5 rounded font-mono font-bold">
                  {toPersianDigits(percentage)}٪ مصرف
                </span>
              </div>
              <p className="text-xs text-rose-800 leading-relaxed mt-1">
                مجموع خریدهای ثبت‌شده از محل تنخواه کارخانه به مبلغ{' '}
                <strong className="font-mono text-rose-950">{formatPriceTomans(pettyCashSpent)}</strong> رسیده است که به میزان{' '}
                <strong className="font-mono text-rose-950 underline">{formatPriceTomans(deficitAmount)}</strong> بیش از سقف مصوب تنخواه در تنظیمات ({formatPriceTomans(pettyCashCapTomans)}) است.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
            {onNavigateToMinutes && (
              <button
                onClick={onNavigateToMinutes}
                className="flex items-center gap-1.5 px-3 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap"
              >
                <FileText className="w-4 h-4" />
                <span>صدور صورت‌جلسه تسویه تنخواه</span>
              </button>
            )}

            {onNavigateToCashRequisitions && (
              <button
                onClick={onNavigateToCashRequisitions}
                className="flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap"
              >
                <Send className="w-4 h-4" />
                <span>درخواست وجه از تهران</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar with deficit segment */}
        <div className="space-y-1">
          <div className="w-full bg-rose-200 rounded-full h-2.5 overflow-hidden">
            <div className="bg-rose-600 h-full rounded-full w-full" />
          </div>
          <div className="flex justify-between text-[11px] text-rose-800 font-mono">
            <span>سقف تنخواه: {formatPriceTomans(pettyCashCapTomans)}</span>
            <span className="font-bold text-rose-950">کسری اعتبار: {formatPriceTomans(deficitAmount)}</span>
          </div>
        </div>
      </div>
    );
  }

  // Warning when approaching limit (80% - 100%)
  return (
    <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-4 md:p-5 shadow-sm text-amber-950 space-y-3 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 bg-amber-500 text-white rounded-lg shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm md:text-base text-amber-900">
                هشدار زرد: تنخواه در اختیار کارخانه در آستانه اتمام است
              </h4>
              <span className="text-xs bg-amber-200 text-amber-900 px-2 py-0.5 rounded font-mono font-bold">
                {toPersianDigits(percentage)}٪ مصرف شده
              </span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed mt-1">
              تاکنون <strong className="font-mono text-amber-950">{formatPriceTomans(pettyCashSpent)}</strong> از سقف تنخواه ({formatPriceTomans(pettyCashCapTomans)}) هزینه شده و تنها{' '}
              <strong className="font-mono text-amber-950">{formatPriceTomans(remainingAmount)}</strong> اعتبار باقی مانده است.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
          {onNavigateToMinutes && (
            <button
              onClick={onNavigateToMinutes}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap"
            >
              <span>مشاهده و تسویه در صورت‌جلسه</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Bar */}
      <div className="space-y-1">
        <div className="w-full bg-amber-200 rounded-full h-2.5 overflow-hidden">
          <div
            className="bg-amber-500 h-full rounded-full transition-all"
            style={{ width: `${Math.min(100, percentage)}%` }}
          />
        </div>
        <div className="flex justify-between text-[11px] text-amber-800 font-mono">
          <span>سقف مصوب: {formatPriceTomans(pettyCashCapTomans)}</span>
          <span>مانده قابل خرج: {formatPriceTomans(remainingAmount)}</span>
        </div>
      </div>
    </div>
  );
};

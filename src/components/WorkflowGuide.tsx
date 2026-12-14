import React from 'react';
import { Package, ShieldCheck, CreditCard, Printer, Send, CheckCircle2, ArrowLeft } from 'lucide-react';

interface WorkflowGuideProps {
  onStartWarehouse: () => void;
  onGoToMinutes: () => void;
}

export const WorkflowGuide: React.FC<WorkflowGuideProps> = ({
  onStartWarehouse,
  onGoToMinutes,
}) => {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6 md:p-8 space-y-8 shadow-sm">
      <div className="border-b border-slate-200 pb-4">
        <h2 className="text-lg font-bold text-slate-900">
          راهنمای گردش کار تدارکات و اولویت پرداخت کارخانه
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          فرآیند گام‌به‌گام از اعلام نیاز انبار تا تایید مدیریت، ثبت مالی و ارسال صورت‌جلسه رسمی به دفتر مرکزی تهران
        </p>
      </div>

      {/* 4 Steps Timeline */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
        {/* Step 1 */}
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/50 space-y-2 relative">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center font-bold text-sm">
            ۱
          </div>
          <h3 className="font-bold text-sm text-amber-950 flex items-center gap-1.5">
            <Package className="w-4 h-4 text-amber-600" />
            <span>ثبت نیاز توسط انبار</span>
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            انباردار فقط نام کالا، تعداد درخواستی، واحد سنجش، محل مصرف و درجه فوریت را ثبت می‌کند. فیلدهای قیمت و تامین‌کننده در این مرحله طبق دستورالعمل قفل است.
          </p>
          <div className="text-[11px] font-semibold text-amber-800 pt-1">
            خروجی: ایجاد کد رهگیری و ارسال به کارتابل مدیر
          </div>
        </div>

        {/* Step 2 */}
        <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
            ۲
          </div>
          <h3 className="font-bold text-sm text-blue-950 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>تایید و امضای مدیر کارخانه</span>
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            مدیر کارخانه درخواست را بررسی، اولویت را کنترل، و با پد امضای دیجیتال یا قلم الکترونیکی مصوب می‌نماید. در صورت عدم نیاز می‌تواند درخواست را رد کند.
          </p>
          <div className="text-[11px] font-semibold text-blue-800 pt-1">
            خروجی: مجوز رسمی خرید برای واحد بازرگانی و مالی
          </div>
        </div>

        {/* Step 3 */}
        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-sm">
            ۳
          </div>
          <h3 className="font-bold text-sm text-emerald-950 flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-emerald-600" />
            <span>تکمیل مالی و خرید قطعی</span>
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            همکاران مالی پس از استعلام بازار و خرید، نام تامین‌کننده، قیمت واحد، مبلغ کل محاسبه‌شده، شماره فاکتور و نحوه پرداخت (چک/حواله) را درج و ثبت نهایی می‌کنند.
          </p>
          <div className="text-[11px] font-semibold text-emerald-800 pt-1">
            خروجی: سند آماده درج در صورت‌جلسه کمیسیون
          </div>
        </div>

        {/* Step 4 */}
        <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/50 space-y-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-sm">
            ۴
          </div>
          <h3 className="font-bold text-sm text-indigo-950 flex items-center gap-1.5">
            <Printer className="w-4 h-4 text-indigo-600" />
            <span>صورت‌جلسه و پرینت تهران</span>
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            صفحه صورت‌جلسه با اصلاح کامل نمایش ردیف‌ها و پرینت استاندارد A4، سربرگ رسمی، امضای اعضا و جمع مبالغ تولید می‌شود تا با شماره عطف به دفتر مرکزی تهران ارسال گردد.
          </p>
          <div className="text-[11px] font-semibold text-indigo-800 pt-1">
            خروجی: برگه پرینت A4 رسمی ارسالی به تهران
          </div>
        </div>
      </div>

      {/* Quick Action buttons */}
      <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-end gap-3">
        <button
          onClick={onStartWarehouse}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-sm transition"
        >
          شروع با ثبت درخواست خرید جدید
        </button>
        <button
          onClick={onGoToMinutes}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg shadow-sm transition"
        >
          مشاهده صورت‌جلسه رسمی و پرینت
        </button>
      </div>
    </div>
  );
};

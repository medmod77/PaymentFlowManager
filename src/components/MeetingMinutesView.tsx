import React, { useState, useEffect } from 'react';
import {
  Printer,
  FileText,
  Send,
  CheckCircle2,
  Building,
  Calendar,
  Layers,
  ArrowRight,
  Download,
  Eye,
  PlusCircle,
  HelpCircle,
  ShieldCheck,
  CreditCard,
  Banknote,
} from 'lucide-react';
import {
  MeetingMinutes,
  PurchaseRequest,
  CashRequisition,
  FactorySettings,
} from '../types';
import {
  toPersianDigits,
  formatPriceTomans,
  numberToPersianWords,
  formatNumberWithCommas,
  getCurrentPersianDate,
} from '../utils/persianDate';
import {
  exportMeetingMinutesToCSV,
  exportCashMeetingMinutesToCSV,
} from '../utils/exportCsv';

interface MeetingMinutesViewProps {
  meeting: MeetingMinutes | null;
  requests: PurchaseRequest[];
  cashRequisitions?: CashRequisition[];
  allMeetings: MeetingMinutes[];
  settings?: FactorySettings;
  onSelectMeeting: (m: MeetingMinutes) => void;
  onCreateNewMeeting: () => void;
  onCreateNewCashMeeting?: () => void;
  onDispatchToTehran: (meetingId: string, letterNo: string) => void;
  onBackToBoard?: () => void;
}

export const MeetingMinutesView: React.FC<MeetingMinutesViewProps> = ({
  meeting,
  requests,
  cashRequisitions = [],
  allMeetings,
  settings,
  onSelectMeeting,
  onCreateNewMeeting,
  onCreateNewCashMeeting,
  onDispatchToTehran,
  onBackToBoard,
}) => {
  const [meetingTypeFilter, setMeetingTypeFilter] = useState<
    'ALL' | 'PURCHASE_REQUESTS' | 'CASH_REQUISITIONS'
  >(() => (meeting?.meetingType === 'CASH_REQUISITIONS' ? 'CASH_REQUISITIONS' : 'PURCHASE_REQUESTS'));
  const [dispatchLetterNo, setDispatchLetterNo] = useState('نامه ف/۱۴۰۳-۹۸۵');
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [printPreviewMode, setPrintPreviewMode] = useState(false);

  // Sync meetingTypeFilter whenever the active meeting changes
  useEffect(() => {
    if (meeting?.meetingType === 'CASH_REQUISITIONS') {
      setMeetingTypeFilter('CASH_REQUISITIONS');
    } else if (meeting?.meetingType === 'PURCHASE_REQUESTS') {
      setMeetingTypeFilter('PURCHASE_REQUESTS');
    }
  }, [meeting?.id, meeting?.meetingType]);

  // Handler to explicitly switch category AND auto-select the corresponding meeting
  const handleSelectMeetingType = (type: 'ALL' | 'PURCHASE_REQUESTS' | 'CASH_REQUISITIONS') => {
    setMeetingTypeFilter(type);
    if (type === 'CASH_REQUISITIONS') {
      const targetCash = allMeetings.find((m) => m.meetingType === 'CASH_REQUISITIONS');
      if (targetCash) {
        onSelectMeeting(targetCash);
      } else if (onCreateNewCashMeeting) {
        onCreateNewCashMeeting();
      }
    } else if (type === 'PURCHASE_REQUESTS') {
      const targetPurchase = allMeetings.find((m) => m.meetingType !== 'CASH_REQUISITIONS');
      if (targetPurchase) {
        onSelectMeeting(targetPurchase);
      }
    }
  };

  // Filter meetings by type if user toggled
  const filteredMeetings = allMeetings.filter((m) => {
    if (meetingTypeFilter === 'PURCHASE_REQUESTS') {
      return m.meetingType !== 'CASH_REQUISITIONS';
    }
    if (meetingTypeFilter === 'CASH_REQUISITIONS') {
      return m.meetingType === 'CASH_REQUISITIONS';
    }
    return true;
  });

  const isCashMeeting = meeting?.meetingType === 'CASH_REQUISITIONS';

  // Items for purchase meetings
  const purchaseItems = meeting
    ? requests.filter((r) => (meeting.itemIds || []).includes(r.id))
    : [];

  // Items for cash meetings
  const cashItems = meeting
    ? cashRequisitions.filter(
        (c) =>
          (meeting.cashItemIds || []).includes(c.id) ||
          (meeting.itemIds || []).includes(c.id)
      )
    : [];

  // Total amount
  const totalAmount = isCashMeeting
    ? cashItems.reduce((sum, item) => sum + item.amountTomans, 0)
    : purchaseItems.reduce(
        (sum, item) => sum + (item.financeDetails.totalPrice || 0),
        0
      );

  const handlePrint = () => {
    window.print();
  };

  const handleConfirmDispatch = () => {
    if (!meeting || !dispatchLetterNo.trim()) return;
    onDispatchToTehran(meeting.id, dispatchLetterNo.trim());
    setShowDispatchModal(false);
  };

  const handleDownloadCSV = () => {
    if (!meeting) return;
    if (isCashMeeting) {
      exportCashMeetingMinutesToCSV(meeting, cashRequisitions);
    } else {
      exportMeetingMinutesToCSV(meeting, requests);
    }
  };

  if (!meeting) {
    return (
      <div className="bg-white rounded-xl p-12 text-center border border-slate-200 space-y-4">
        <FileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
        <h3 className="font-bold text-slate-800 text-base">صورت‌جلسه‌ای انتخاب نشده است</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          صورت‌جلسات کمیسیون تدارکات خرید کارخانه و صورت‌جلسات درخواست وجه مستقیم از تهران به طور کامل تفکیک شده‌اند. جهت ادامه، یکی از گزینه‌های زیر را انتخاب نمایید:
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            onClick={onCreateNewMeeting}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 transition"
          >
            صدور صورت‌جلسه جدید خریدها
          </button>
          {onCreateNewCashMeeting && (
            <button
              onClick={onCreateNewCashMeeting}
              className="px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-semibold hover:bg-emerald-800 transition"
            >
              صدور صورت‌جلسه درخواست‌های وجه تهران
            </button>
          )}
        </div>
      </div>
    );
  }

  // Active Signatories from Settings or Meeting
  const warehouseSignerName =
    settings?.warehouseManagerName || meeting.signatories.warehouseManager.name || 'آقای ترابی';
  const warehouseSignerTitle =
    settings?.warehouseManagerTitle || meeting.signatories.warehouseManager.title || 'سرپرست انبار مرکزی';
  const warehouseSigUrl =
    settings?.warehouseManagerSignatureUrl || meeting.signatories.warehouseManager.signatureUrl;

  const managerSignerName =
    settings?.managerName || meeting.signatories.factoryDirector.name || 'مهندس حیدرپور';
  const managerSignerTitle =
    settings?.managerTitle || meeting.signatories.factoryDirector.title || 'مدیر مجتمع و کارخانه';
  const managerSigUrl =
    settings?.managerSignatureUrl || meeting.signatories.factoryDirector.signatureUrl;

  const financeSignerName =
    settings?.financeManagerName || meeting.signatories.financeDirector.name || 'آقای شفائی';
  const financeSignerTitle =
    settings?.financeManagerTitle || meeting.signatories.financeDirector.title || 'مدیر مالی و اداری کارخانه';
  const financeSigUrl =
    settings?.financeManagerSignatureUrl || meeting.signatories.financeDirector.signatureUrl;

  return (
    <div className="space-y-6">
      {/* Category Type Switcher & Action Toolbar (Hidden during print) */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
        {/* Row 1: Separate Type Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700">دسته‌بندی صورت‌جلسات:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-bold">
              <button
                onClick={() => handleSelectMeetingType('ALL')}
                className={`px-3 py-1.5 rounded-md transition ${
                  meetingTypeFilter === 'ALL'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                کلیه صورت‌جلسات ({toPersianDigits(allMeetings.length)})
              </button>
              <button
                onClick={() => handleSelectMeetingType('PURCHASE_REQUESTS')}
                className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                  meetingTypeFilter === 'PURCHASE_REQUESTS'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>صورت‌جلسه خریدها (تدارکات)</span>
              </button>
              <button
                onClick={() => handleSelectMeetingType('CASH_REQUISITIONS')}
                className={`px-3 py-1.5 rounded-md transition flex items-center gap-1.5 ${
                  meetingTypeFilter === 'CASH_REQUISITIONS'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Banknote className="w-3.5 h-3.5" />
                <span>صورت‌جلسه درخواست‌های وجه تهران</span>
              </button>
            </div>
          </div>

          {/* Quick Notice Badge */}
          {isCashMeeting ? (
            <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 px-3 py-1 rounded-lg">
              واریز مستقیم از تهران (حواله مستقیم خزانه‌داری / مجزا از تنخواه)
            </span>
          ) : (
            <span className="text-[11px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg">
              صورت‌جلسه خرید کالا و قطعات از تنخواه یا اعتبار کارخانه
            </span>
          )}
        </div>

        {/* Row 2: Select meeting & Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBackToBoard && (
              <button
                onClick={onBackToBoard}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>بازگشت</span>
              </button>
            )}

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">انتخاب صورت‌جلسه:</span>
              <select
                value={meeting.id}
                onChange={(e) => {
                  const found = allMeetings.find((m) => m.id === e.target.value);
                  if (found) onSelectMeeting(found);
                }}
                className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 focus:ring-2 focus:ring-indigo-500"
              >
                {filteredMeetings.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{m.meetingType === 'CASH_REQUISITIONS' ? 'درخواست وجه' : 'خرید'}] {m.meetingNumber} - {m.meetingDate} ({m.title.slice(0, 30)}...)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Download as CSV for Accounting Software */}
            <button
              onClick={handleDownloadCSV}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs transition"
              title="خروجی مستقیم ردیف‌های جدول به اکسل/CSV متناسب با نرم‌افزارهای حسابداری"
            >
              <Download className="w-4 h-4" />
              <span>دانلود جدول با فرمت CSV / اکسل</span>
            </button>

            {/* Toggle Print Preview Mode */}
            <button
              onClick={() => setPrintPreviewMode(!printPreviewMode)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg transition font-medium border ${
                printPreviewMode
                  ? 'bg-amber-100 border-amber-300 text-amber-900'
                  : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>{printPreviewMode ? 'اندازه تمام صفحه' : 'شبیه‌ساز کاغذ A4'}</span>
            </button>

            {/* Official Print Button */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition"
            >
              <Printer className="w-4 h-4" />
              <span>چاپ رسمی صورت‌جلسه (A4)</span>
            </button>

            {/* Dispatch to Tehran HQ */}
            {meeting.status !== 'SENT_TO_TEHRAN' ? (
              <button
                onClick={() => setShowDispatchModal(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold shadow-xs transition"
              >
                <Send className="w-4 h-4" />
                <span>ارسال رسمی به دفتر مرکزی تهران</span>
              </button>
            ) : (
              <span className="flex items-center gap-1.5 text-xs bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg font-bold border border-emerald-300">
                <CheckCircle2 className="w-4 h-4" />
                <span>ارسال شده به دفتر تهران ({meeting.trackingLetterNo})</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* THE OFFICIAL DOCUMENT SHEET (Formatted for Screen & Print) */}
      <div
        className={`print-page-container mx-auto transition-all ${
          printPreviewMode
            ? 'max-w-[210mm] bg-white p-8 border-2 border-slate-400 shadow-2xl rounded-none'
            : 'max-w-5xl bg-white p-6 md:p-8 rounded-xl border border-slate-300 shadow-xs'
        }`}
      >
        {/* Official Letterhead */}
        <div className="border-b-2 border-slate-900 pb-4 mb-6">
          <div className="flex items-start justify-between">
            {/* Right: Bismillah & Factory Name */}
            <div className="w-1/3 text-right">
              <p className="text-[11px] text-slate-500 font-medium">بسمه‌تعالی</p>
              <h2 className="text-base md:text-lg font-extrabold text-slate-900 mt-1">
                {meeting.factoryName}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5 font-medium">{meeting.location}</p>
            </div>

            {/* Center: Title (Differentiated for Purchases vs Cash Requisitions) */}
            <div className="w-1/3 text-center">
              <div className="inline-block border-2 border-slate-800 rounded-md px-4 py-1.5 bg-slate-50">
                <h1 className="text-sm md:text-base font-black text-slate-900">
                  {isCashMeeting
                    ? 'صورت‌جلسه کمیسیون درخواست‌های واریز وجه تهران'
                    : 'صورت‌جلسه کمیسیون تدارکات و اولویت پرداخت کارخانه'}
                </h1>
                <p className="text-[10px] text-slate-600 font-bold mt-0.5">
                  {isCashMeeting
                    ? 'جهت اقدام واریز مستقیم توسط خزانه‌داری دفتر مرکزی تهران'
                    : 'جهت بررسی، تایید و تامین اعتبار و ارسال به دفتر مرکزی تهران'}
                </p>
              </div>
            </div>

            {/* Left: Metadata / Date / Letter No */}
            <div className="w-1/3 text-left space-y-1 text-xs">
              <div className="flex justify-end gap-2 text-slate-700">
                <span className="text-slate-500 font-medium">شماره صورت‌جلسه:</span>
                <span className="font-bold font-mono text-slate-900">{meeting.meetingNumber}</span>
              </div>
              <div className="flex justify-end gap-2 text-slate-700">
                <span className="text-slate-500 font-medium">تاریخ جلسه:</span>
                <span className="font-bold text-slate-900">{meeting.meetingDate}</span>
              </div>
              <div className="flex justify-end gap-2 text-slate-700">
                <span className="text-slate-500 font-medium">نوع اقدام:</span>
                <span className="font-bold text-indigo-700">
                  {isCashMeeting ? 'واریز مستقیم تهران' : 'خرید تدارکاتی کارخانه'}
                </span>
              </div>
              <div className="flex justify-end gap-2 text-slate-700">
                <span className="text-slate-500 font-medium">وضعیت:</span>
                <span className="font-bold text-emerald-700">
                  {meeting.status === 'SENT_TO_TEHRAN'
                    ? 'ارسال شده به تهران'
                    : 'آماده ارسال به دفتر مرکزی'}
                </span>
              </div>
            </div>
          </div>

          {/* Agenda */}
          <div className="mt-4 pt-3 border-t border-slate-200 text-xs text-slate-800 flex items-baseline gap-2">
            <span className="font-bold text-slate-900 shrink-0">دستور جلسه:</span>
            <span>{meeting.agenda}</span>
          </div>
        </div>

        {/* TABLE SECTION: Differentiated for Cash Requisitions vs Standard Purchases */}
        {isCashMeeting ? (
          /* TABLE 1: CASH REQUISITIONS TABLE (NO CHEQUE - DIRECT TEHRAN TRANSFER) */
          <div className="overflow-x-auto mb-6">
            <table className="official-table w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-y-2 border-slate-800">
                  <th className="py-2.5 px-2 border border-slate-300 text-center w-10">ردیف</th>
                  <th className="py-2.5 px-3 border border-slate-300">کد رهگیری و عنوان درخواست وجه</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">واحد متقاضی</th>
                  <th className="py-2.5 px-3 border border-slate-300">ذینفع / شرکت طرف حساب</th>
                  <th className="py-2.5 px-3 border border-slate-300">شماره شبا و بانک عامل</th>
                  <th className="py-2.5 px-3 border border-slate-300 text-left">مبلغ درخواستی (تومان)</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">اولویت / فوریت</th>
                  <th className="py-2.5 px-3 border border-slate-300 text-center bg-emerald-50 text-emerald-950">
                    نحوه تسویه در دفتر مرکزی
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {cashItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      هیچ درخواست وجهی در این صورت‌جلسه ضمیمه نشده است.
                    </td>
                  </tr>
                ) : (
                  cashItems.map((item, index) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-2 text-center border border-slate-300 font-mono text-slate-600">
                        {toPersianDigits(index + 1)}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300">
                        <span className="font-mono text-[10px] text-indigo-700 block font-bold">
                          {item.trackingCode}
                        </span>
                        <span className="font-bold text-slate-900 block">{item.title}</span>
                        <span className="text-[10px] text-slate-500 block line-clamp-1">{item.reason}</span>
                      </td>
                      <td className="py-2.5 px-2 text-center border border-slate-300 font-medium">
                        {item.department}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300 font-bold text-slate-800">
                        {item.beneficiaryName}
                      </td>
                      <td className="py-2.5 px-3 border border-slate-300 text-xs">
                        <span className="font-mono text-[11px] block">{item.shebaNumber || 'تعیین در نامه'}</span>
                        <span className="text-[10px] text-slate-500 block">{item.bankName || 'بانک عامل'}</span>
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono font-black text-indigo-950 border border-slate-300 tabular-nums">
                        {formatNumberWithCommas(item.amountTomans)}
                      </td>
                      <td className="py-2.5 px-2 text-center border border-slate-300">
                        <span
                          className={`inline-block px-2 py-0.5 text-[10px] rounded font-bold ${
                            item.priorityRank === 'A_CRITICAL'
                              ? 'bg-rose-100 text-rose-800'
                              : item.priorityRank === 'B_HIGH'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {item.priorityRank === 'A_CRITICAL'
                            ? 'رتبه A (بحرانی)'
                            : item.priorityRank === 'B_HIGH'
                            ? 'رتبه B'
                            : 'عادی'}
                        </span>
                      </td>
                      {/* Explicitly stating Direct Deposit from Tehran - NO CHEQUE */}
                      <td className="py-2.5 px-3 text-center border border-slate-300 font-bold text-emerald-800 bg-emerald-50/60 text-[11px]">
                        مستقیم از تهران واریز می‌گردد
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-800">
                  <td colSpan={5} className="py-3 px-3 text-right border border-slate-300">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm">جمع کل درخواست‌های وجه مصوب تهران:</span>
                      <span className="text-xs font-normal text-slate-600">
                        (معادل: {numberToPersianWords(totalAmount)})
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-left font-mono font-black text-sm md:text-base text-indigo-950 border border-slate-300 tabular-nums">
                    {formatNumberWithCommas(totalAmount)} تومان
                  </td>
                  <td colSpan={2} className="py-3 px-2 text-center text-xs text-emerald-800 font-bold border border-slate-300">
                    واریز مستقیم توسط خزانه‌داری تهران
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          /* TABLE 2: STANDARD PURCHASE REQUESTS TABLE */
          <div className="overflow-x-auto mb-6">
            <table className="official-table w-full text-right text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-800 font-bold border-y-2 border-slate-800">
                  <th className="py-2.5 px-2 border border-slate-300 text-center w-10">ردیف</th>
                  <th className="py-2.5 px-3 border border-slate-300">کد رهگیری و شرح کالا / خدمات</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">واحد متقاضی</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">تعداد</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">واحد</th>
                  <th className="py-2.5 px-3 border border-slate-300">نام تامین‌کننده</th>
                  <th className="py-2.5 px-3 border border-slate-300 text-left">قیمت واحد (تومان)</th>
                  <th className="py-2.5 px-3 border border-slate-300 text-left">مبلغ کل (تومان)</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">روش تسویه</th>
                  <th className="py-2.5 px-2 border border-slate-300 text-center">اولویت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {purchaseItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      هیچ کالایی به این صورت‌جلسه ضمیمه نشده است.
                    </td>
                  </tr>
                ) : (
                  purchaseItems.map((item, index) => {
                    const qty = item.financeDetails.purchasedQty || item.requestedQty;
                    const unitPrice = item.financeDetails.unitPrice || 0;
                    const totalPrice = item.financeDetails.totalPrice || qty * unitPrice;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2 text-center border border-slate-300 font-mono text-slate-600">
                          {toPersianDigits(index + 1)}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-300">
                          <span className="font-mono text-[10px] text-indigo-700 block font-bold">
                            {item.trackingCode}
                          </span>
                          <span className="font-bold text-slate-900 block">{item.title}</span>
                          <span className="text-[10px] text-slate-500 block">{item.category}</span>
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-300 font-medium">
                          {item.department}
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono font-bold border border-slate-300">
                          {toPersianDigits(qty)}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-300 text-slate-600">
                          {item.unit}
                        </td>
                        <td className="py-2.5 px-3 border border-slate-300 font-medium">
                          {item.financeDetails.supplierName || 'تعیین نشده'}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono border border-slate-300 tabular-nums">
                          {formatNumberWithCommas(unitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-left font-mono font-bold text-indigo-950 border border-slate-300 tabular-nums">
                          {formatNumberWithCommas(totalPrice)}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-300 text-[11px]">
                          {item.financeDetails.paymentMethod || 'حواله/تنخواه'}
                        </td>
                        <td className="py-2.5 px-2 text-center border border-slate-300">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10px] rounded font-bold ${
                              item.financeDetails.paymentPriority === 'بحرانی'
                                ? 'bg-rose-100 text-rose-800'
                                : item.financeDetails.paymentPriority === 'بالا'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {item.financeDetails.paymentPriority || 'عادی'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-100 font-bold text-slate-900 border-t-2 border-slate-800">
                  <td colSpan={7} className="py-3 px-3 text-right border border-slate-300">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-sm">جمع کل ردیف‌های مصوب خرید:</span>
                      <span className="text-xs font-normal text-slate-600">
                        (معادل: {numberToPersianWords(totalAmount)})
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-left font-mono font-black text-sm md:text-base text-indigo-950 border border-slate-300 tabular-nums">
                    {formatNumberWithCommas(totalAmount)} تومان
                  </td>
                  <td colSpan={2} className="py-3 px-2 text-center text-xs text-slate-600 border border-slate-300">
                    {toPersianDigits(purchaseItems.length)} قلم کالا
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Resolution Text */}
        <div className="border border-slate-300 rounded-lg p-4 bg-slate-50 mb-6 text-xs text-slate-800">
          <h4 className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5">
            <span>مصوبات و دستورات کمیسیون جهت اقدام مدیریت و حسابداری دفتر مرکزی تهران:</span>
          </h4>
          <p className="leading-relaxed text-slate-700">{meeting.resolutionText}</p>
        </div>

        {/* Official Signatures Section (آقای ترابی، مهندس حیدرپور، آقای شفائی) */}
        <div className="page-break-avoid border-t-2 border-slate-800 pt-5 mt-4">
          <p className="text-xs font-bold text-slate-800 mb-4 text-center">
            تاییدیه و امضای رسمی اعضای کمیسیون و مسئولین مجتمع کارخانجات
          </p>

          <div className="grid grid-cols-3 gap-4 text-center text-xs">
            {/* 1. Warehouse Signatory: آقای ترابی */}
            <div className="border border-slate-300 rounded-lg p-3 bg-white flex flex-col justify-between min-h-[145px]">
              <div>
                <p className="font-bold text-slate-900">{warehouseSignerTitle}</p>
                <p className="text-slate-700 font-semibold mt-0.5">{warehouseSignerName}</p>
              </div>
              <div className="my-2 h-14 flex items-center justify-center">
                {warehouseSigUrl ? (
                  <img
                    src={warehouseSigUrl}
                    alt="امضای سرپرست انبار"
                    className="max-h-12 object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 italic">امضای الکترونیکی</span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 border-t border-slate-100 pt-1">
                تاریخ تایید: {meeting.signatories.warehouseManager.signedAt || meeting.meetingDate}
              </div>
            </div>

            {/* 2. Factory General Manager Signatory: مهندس حیدرپور */}
            <div className="border-2 border-indigo-300 rounded-lg p-3 bg-indigo-50/30 flex flex-col justify-between min-h-[145px]">
              <div>
                <p className="font-bold text-indigo-950">{managerSignerTitle}</p>
                <p className="text-slate-900 font-extrabold mt-0.5">{managerSignerName}</p>
              </div>
              <div className="my-2 h-14 flex items-center justify-center">
                {managerSigUrl ? (
                  <img
                    src={managerSigUrl}
                    alt="امضای مدیر کارخانه"
                    className="max-h-12 object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-emerald-700 font-bold">تایید نهایی مدیر کارخانه</span>
                )}
              </div>
              <div className="text-[10px] text-indigo-900 font-semibold border-t border-indigo-100 pt-1">
                تایید و ابلاغ: {meeting.signatories.factoryDirector.signedAt || meeting.meetingDate}
              </div>
            </div>

            {/* 3. Finance and Admin Manager Signatory: آقای شفائی */}
            <div className="border border-slate-300 rounded-lg p-3 bg-white flex flex-col justify-between min-h-[145px]">
              <div>
                <p className="font-bold text-slate-900">{financeSignerTitle}</p>
                <p className="text-slate-700 font-semibold mt-0.5">{financeSignerName}</p>
              </div>
              <div className="my-2 h-14 flex items-center justify-center">
                {financeSigUrl ? (
                  <img
                    src={financeSigUrl}
                    alt="امضای مدیر مالی و اداری"
                    className="max-h-12 object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400 italic">امضای امور مالی و اداری</span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 border-t border-slate-100 pt-1">
                تاریخ تایید: {meeting.signatories.financeDirector.signedAt || meeting.meetingDate}
              </div>
            </div>
          </div>

          {/* Footer dispatch note */}
          <div className="mt-6 pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
            <span>سامانه اولویت پرداخت و تدارکات کارخانه</span>
            <span>
              گیرنده: معاونت اداری و مالی - دفتر مرکزی تهران (
              {isCashMeeting ? 'خزانه‌داری و حواله مستقیم' : 'کمیسیون تدارکات'}
              )
            </span>
            <span>صفحه ۱ از ۱</span>
          </div>
        </div>
      </div>

      {/* Modal to dispatch to Tehran */}
      {showDispatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Send className="w-5 h-5 text-indigo-600" />
              <span>ارسال رسمی صورت‌جلسه به دفتر مرکزی تهران</span>
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              با ثبت این اقدام، صورت‌جلسه شماره <strong>{meeting.meetingNumber}</strong> قفل گردیده و شماره نامه اتوماسیون اداری جهت پیگیری در دفتر مرکزی ثبت می‌شود.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                شماره نامه ارسالی اتوماسیون اداری / عطف
              </label>
              <input
                type="text"
                value={dispatchLetterNo}
                onChange={(e) => setDispatchLetterNo(e.target.value)}
                placeholder="مثال: نامه شماره ف/۱۴۰۳-۹۸۵"
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => setShowDispatchModal(false)}
                className="px-3.5 py-2 text-xs text-slate-600 hover:text-slate-900 transition"
              >
                انصراف
              </button>
              <button
                onClick={handleConfirmDispatch}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition"
              >
                ثبت ارسال قطعی به تهران
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { X, FilePlus, CheckSquare, Square, CheckCircle, Calculator } from 'lucide-react';
import { PurchaseRequest, MeetingMinutes } from '../types';
import { getCurrentPersianDate, toPersianDigits, formatPriceTomans, numberToPersianWords, persianYearDigits } from '../utils/persianDate';

interface NewMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableRequests: PurchaseRequest[];
  onCreate: (meeting: MeetingMinutes) => void;
  existingCount: number;
}

export const NewMeetingModal: React.FC<NewMeetingModalProps> = ({
  isOpen,
  onClose,
  availableRequests,
  onCreate,
  existingCount,
}) => {
  const [meetingNumber, setMeetingNumber] = useState(
    () => `ص‌ج-${persianYearDigits()}/${toPersianDigits(existingCount + 29)}`
  );
  const [meetingDate, setMeetingDate] = useState(getCurrentPersianDate());
  const [factoryName, setFactoryName] = useState('کارخانه توس پیوند');
  const [location, setLocation] = useState('شهرک صنعتی توس، فاز ۱، بلوار تلاش، نبش صبا');
  const [agenda, setAgenda] = useState('بررسی و تصویب اولویت پرداخت خریدهای ضروری خط تولید و قطعات یدکی جهت ارسال به دفتر مرکزی تهران');
  const [resolutionText, setResolutionText] = useState('کلیه اقلام فوق با استعلام قیمت از تامین‌کنندگان معتبر و بررسی فنی تایید شده و جهت تامین اعتبار نقدی یا صدور اسناد پرداخت به امور مالی دفتر مرکزی تهران ارسال می‌گردد.');
  
  // Select all completed requests by default
  const [selectedIds, setSelectedIds] = useState<string[]>(
    availableRequests.map((r) => r.id)
  );

  if (!isOpen) return null;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedRequests = availableRequests.filter((r) => selectedIds.includes(r.id));
  const totalAmount = selectedRequests.reduce(
    (sum, r) => sum + (r.financeDetails.totalPrice || 0),
    0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;

    const newMeeting: MeetingMinutes = {
      id: `meet-${Date.now()}`,
      meetingNumber: meetingNumber.trim(),
      meetingDate,
      title: 'صورت‌جلسه کمیسیون تدارکات و اولویت پرداخت کارخانه (جهت ارسال به دفتر تهران)',
      factoryName,
      location,
      agenda,
      itemIds: selectedIds,
      totalAmountTomans: totalAmount,
      signatories: {
        warehouseManager: {
          name: 'حمید کاظمی',
          title: 'سرپرست انبار مرکزی کارخانه',
          signed: true,
          signedAt: meetingDate,
          signatureUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="140" height="50"><path d="M10,35 Q35,5 65,30 T125,20" stroke="%23334155" stroke-width="2" fill="none"/></svg>',
        },
        factoryDirector: {
          name: 'مهندس محمدرضا رضایی',
          title: 'مدیر مجتمع و کارخانه',
          signed: true,
          signedAt: meetingDate,
          signatureUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="140" height="50"><path d="M10,40 Q40,5 70,35 T130,20 Q150,50 120,45" stroke="%231e3a8a" stroke-width="2.5" fill="none"/></svg>',
        },
        financeDirector: {
          name: 'خانم مهدیه مرادی',
          title: 'رئیس امور مالی و حسابداری صنعتی',
          signed: true,
          signedAt: meetingDate,
          signatureUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="140" height="50"><path d="M15,30 Q60,10 90,40 T135,25" stroke="%23047857" stroke-width="2" fill="none"/></svg>',
        },
      },
      resolutionText,
      status: 'READY_TO_DISPATCH',
    };

    onCreate(newMeeting);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-indigo-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 text-indigo-300 rounded-lg">
              <FilePlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base">تنظیم و صدور صورت‌جلسه جدید تدارکات و پرداخت</h2>
              <p className="text-xs text-indigo-200 mt-0.5">
                تجمیع اقلام تایید شده نهایی و آماده‌سازی برای ارسال به دفتر مرکزی تهران
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                شماره رسمی صورت‌جلسه
              </label>
              <input
                type="text"
                required
                value={meetingNumber}
                onChange={(e) => setMeetingNumber(e.target.value)}
                className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                تاریخ برگزاری جلسه
              </label>
              <input
                type="text"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              دستور جلسه کمیسیون
            </label>
            <input
              type="text"
              required
              value={agenda}
              onChange={(e) => setAgenda(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Item Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-800">
                انتخاب اقلام خرید جهت درج در صورت‌جلسه ({toPersianDigits(selectedIds.length)} مورد انتخاب شده)
              </label>
              <span className="text-[11px] text-slate-500">
                (فقط اقلام دارای تاییدیه مدیر و ثبت مالی قابل انتخاب هستند)
              </span>
            </div>

            {availableRequests.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                در حال حاضر قلم کالایی با تکمیل فرآیند مالی وجود ندارد. ابتدا درخواست‌های تایید شده توسط مدیر را در مرحله مالی ثبت نهایی کنید.
              </div>
            ) : (
              <div className="border border-slate-200 rounded-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
                {availableRequests.map((req) => {
                  const isChecked = selectedIds.includes(req.id);
                  return (
                    <div
                      key={req.id}
                      onClick={() => toggleSelect(req.id)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition ${
                        isChecked ? 'bg-indigo-50/50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        {isChecked ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-300 shrink-0" />
                        )}
                        <div>
                          <p className="text-xs font-bold text-slate-800">{req.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            تامین‌کننده: {req.financeDetails.supplierName || 'تعیین نشده'} · واحد: {req.department}
                          </p>
                        </div>
                      </div>
                      <div className="text-left">
                        <span className="text-xs font-bold text-slate-900 block font-mono">
                          {formatPriceTomans(req.financeDetails.totalPrice)}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">{req.trackingCode}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Total Summary */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">مجموع مبالغ صورت‌جلسه:</span>
            <div className="text-left">
              <span className="font-black text-sm text-indigo-950 font-mono">
                {formatPriceTomans(totalAmount)}
              </span>
              {totalAmount > 0 && (
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  ({numberToPersianWords(totalAmount)})
                </span>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              مصوبات و توضیحات تکمیلی کمیسیون کارخانه برای دفتر تهران
            </label>
            <textarea
              rows={2}
              value={resolutionText}
              onChange={(e) => setResolutionText(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-slate-600 hover:text-slate-900 transition"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={selectedIds.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg shadow-sm transition"
            >
              <CheckCircle className="w-4 h-4" />
              <span>تایید و صدور نهایی صورت‌جلسه</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

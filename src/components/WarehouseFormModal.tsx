import React, { useState, useEffect } from 'react';
import { X, Package, ShieldAlert, Lock, Info, CheckCircle2, CloudCheck, Trash2, PenLine } from 'lucide-react';
import { PurchaseRequest, RequestUrgency, FACTORY_DEPARTMENTS, AppUser } from '../types';
import { getCurrentPersianDate, toPersianDigits, formatPriceTomans } from '../utils/persianDate';
import { SignaturePad } from './SignaturePad';

interface WarehouseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (
    request: Omit<
      PurchaseRequest,
      'id' | 'createdAt' | 'status' | 'managerApproval' | 'financeDetails'
    >
  ) => void;
  currentUser?: AppUser;
  initialData?: Partial<PurchaseRequest> | null;
}

const CATEGORIES = [
  'قطعات یدکی و هیدرولیک',
  'روانکارها و مواد مصرفی خط',
  'مواد اولیه تولید',
  'ملزومات بسته‌بندی',
  'ابزارآلات و تجهیزات فنی',
  'تاسیسات، برق و الکترونیک',
  'ایمنی و بهداشت حرفه‌ای (HSE)',
  'خدمات تعمیراتی و برون‌سپاری',
];

const UNITS = ['عدد', 'کیلوگرم', 'متر', 'لیتر', 'بشکه', 'شاخه', 'رول', 'ست', 'بسته', 'دستگاه'];

const DRAFT_STORAGE_KEY = 'draft_warehouse_request_v1';

export const WarehouseFormModal: React.FC<WarehouseFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  currentUser,
  initialData,
}) => {
  const defaultRegistrar = currentUser
    ? `${currentUser.name} (${currentUser.title})`
    : 'آقای ترابی (سرپرست انبار مرکزی)';

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [department, setDepartment] = useState<string>(
    currentUser?.department || FACTORY_DEPARTMENTS[0]
  );
  const [requestedQty, setRequestedQty] = useState<number | ''>(1);
  const [unit, setUnit] = useState(UNITS[0]);
  const [urgency, setUrgency] = useState<RequestUrgency>('HIGH');
  const [estimatedUnitPrice, setEstimatedUnitPrice] = useState<number | ''>('');
  const [warehouseNotes, setWarehouseNotes] = useState('');
  const [registeredBy, setRegisteredBy] = useState(defaultRegistrar);
  const [hasDraft, setHasDraft] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | undefined>();
  const [signatureError, setSignatureError] = useState<string | null>(null);

  // Load draft on mount / open
  // Load initialData if provided, or draft on mount / open
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        if (initialData.title) setTitle(initialData.title);
        if (initialData.category) setCategory(initialData.category);
        if (initialData.department) setDepartment(initialData.department);
        if (initialData.requestedQty) setRequestedQty(initialData.requestedQty);
        if (initialData.unit) setUnit(initialData.unit);
        if (initialData.urgency) setUrgency(initialData.urgency);
        if (initialData.warehouseNotes) setWarehouseNotes(initialData.warehouseNotes);
        if (initialData.estimatedUnitPriceTomans) setEstimatedUnitPrice(initialData.estimatedUnitPriceTomans);
        return;
      }

      try {
        const savedDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          if (parsed.title) setTitle(parsed.title);
          if (parsed.category) setCategory(parsed.category);
          if (parsed.department) setDepartment(parsed.department);
          if (parsed.requestedQty) setRequestedQty(parsed.requestedQty);
          if (parsed.unit) setUnit(parsed.unit);
          if (parsed.urgency) setUrgency(parsed.urgency);
          if (parsed.warehouseNotes) setWarehouseNotes(parsed.warehouseNotes);
          if (parsed.registeredBy) setRegisteredBy(parsed.registeredBy);
          if (parsed.estimatedUnitPrice) setEstimatedUnitPrice(parsed.estimatedUnitPrice);
          setHasDraft(true);
          setLastSavedTime(parsed.savedAt || 'چند لحظه پیش');
        }
      } catch (err) {
        console.error('Failed to parse warehouse draft:', err);
      }
    }
  }, [isOpen, initialData]);

  // Auto-save on every state change
  useEffect(() => {
    if (isOpen && !initialData && (title || warehouseNotes || Number(requestedQty) > 1)) {
      const draftData = {
        title,
        category,
        department,
        requestedQty,
        unit,
        urgency,
        warehouseNotes,
        registeredBy,
        estimatedUnitPrice,
        savedAt: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
      setHasDraft(true);
      setLastSavedTime(draftData.savedAt);
    }
  }, [title, category, department, requestedQty, unit, urgency, warehouseNotes, registeredBy, estimatedUnitPrice, isOpen, initialData]);

  const clearDraft = () => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setTitle('');
    setCategory(CATEGORIES[0]);
    setDepartment(FACTORY_DEPARTMENTS[0]);
    setRequestedQty(1);
    setUnit(UNITS[0]);
    setUrgency('HIGH');
    setEstimatedUnitPrice('');
    setWarehouseNotes('');
    setHasDraft(false);
    setLastSavedTime(null);
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !requestedQty || Number(requestedQty) <= 0) return;

    if (!signatureDataUrl) {
      setSignatureError('جهت ثبت رسمی درخواست، امضای الکترونیکی سرپرست انبار الزامی است.');
      return;
    }
    setSignatureError(null);

    const trackingNum = Math.floor(100 + Math.random() * 900);
    const trackingCode = `REQ-۱۴۰۳-${toPersianDigits(trackingNum)}`;

    const estUnitPriceNum = estimatedUnitPrice !== '' ? Number(estimatedUnitPrice) : undefined;
    const estTotalPriceNum = estUnitPriceNum ? estUnitPriceNum * Number(requestedQty) : undefined;

    onSubmit({
      trackingCode,
      title: title.trim(),
      category,
      department,
      requestedQty: Number(requestedQty),
      unit,
      urgency,
      warehouseNotes: warehouseNotes.trim(),
      requestedDate: getCurrentPersianDate(),
      registeredBy: registeredBy.trim(),
      estimatedUnitPriceTomans: estUnitPriceNum,
      estimatedPriceTomans: estTotalPriceNum,
      warehouseApproval: {
        signed: true,
        signedAt: getCurrentPersianDate(),
        signerName: currentUser?.name || registeredBy.trim(),
        signerTitle: currentUser?.title || 'سرپرست انبار مرکزی',
        signatureDataUrl,
      },
    });

    // Clear draft on successful submission
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    setHasDraft(false);
    setTitle('');
    setRequestedQty(1);
    setWarehouseNotes('');
    setSignatureDataUrl(undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/20 text-indigo-300 rounded-lg">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base">ثبت درخواست خرید جدید توسط انبار</h2>
                {hasDraft && (
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded border border-emerald-400/30 flex items-center gap-1">
                    <span>پیش‌نویس خودکار</span>
                    {lastSavedTime && <span>({lastSavedTime})</span>}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                مرحله ۱: ثبت مشخصات و تعداد کالا (بدون قیمت و تامین‌کننده)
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
          {/* Warehouse notice & Draft clear button */}
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900 text-xs flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">دستورالعمل تدارکات کارخانه: </span>
                <span>
                  انبار فقط متولی ثبت نیاز فنی، مقدار و فوریت کالا است. اطلاعات وارد شده به صورت خودکار (Auto-save) در حافظه دستگاه ذخیره می‌شود تا در صورت قطع ارتباط از بین نرود.
                </span>
              </div>
            </div>

            {hasDraft && (
              <button
                type="button"
                onClick={clearDraft}
                title="پاکسازی پیش‌نویس ذخیره شده"
                className="shrink-0 flex items-center gap-1 text-[11px] text-rose-700 hover:text-rose-900 bg-white/80 border border-rose-200 px-2 py-1 rounded transition"
              >
                <Trash2 className="w-3 h-3" />
                <span>پاکسازی فرم</span>
              </button>
            )}
          </div>

          {/* Item Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              نام کالا یا خدمات درخواستی <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: بیرینگ SKF شماره ۲۲۳۱۸ قفسه برنجی یا روغن هیدرولیک ۶۸"
              className="w-full text-sm border border-slate-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            />
          </div>

          {/* Category & Department */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                دسته‌بندی کالایی
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                واحد متقاضی / محل مصرف کالا
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              >
                {FACTORY_DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Quantity & Unit */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                تعداد درخواستی <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                required
                value={requestedQty}
                onChange={(e) => setRequestedQty(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                واحد سنجش
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                درجه فوریت / اولویت تامین
              </label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as RequestUrgency)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              >
                <option value="EMERGENCY">بحرانی (توقف خط تولید)</option>
                <option value="HIGH">فوری (نیاز اساسی خط)</option>
                <option value="MEDIUM">متوسط (روتین کارخانه)</option>
                <option value="LOW">عادی / مصرف دوره‌ای</option>
              </select>
            </div>
          </div>

          {/* Estimated Price Input (for Cost Estimation Variance Analysis) */}
          <div className="border border-indigo-100 bg-indigo-50/40 rounded-xl p-3.5 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-800">
                  برآورد اولیه قیمت واحد (تومان) - اختیاری
                </label>
                <p className="text-[11px] text-slate-500">
                  جهت کنترل انحراف بودجه در نمودار تحلیلی داشبورد مدیران
                </p>
              </div>

              <div className="w-full sm:w-56">
                <input
                  type="number"
                  min="0"
                  step="1000"
                  placeholder="مثال: ۴۵۰۰۰۰۰۰"
                  value={estimatedUnitPrice}
                  onChange={(e) =>
                    setEstimatedUnitPrice(e.target.value === '' ? '' : parseFloat(e.target.value))
                  }
                  className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 text-left font-mono font-bold text-indigo-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                />
              </div>
            </div>

            {estimatedUnitPrice !== '' && Number(requestedQty) > 0 && (
              <div className="pt-2 border-t border-indigo-100/80 flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">مجموع مبلغ برآورد شده اولیه:</span>
                <span className="font-mono font-black text-indigo-900 bg-white px-2 py-0.5 rounded border border-indigo-200">
                  {formatPriceTomans(Number(estimatedUnitPrice) * Number(requestedQty))}
                </span>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              علت درخواست / توضیحات فنی انبار
            </label>
            <textarea
              rows={3}
              value={warehouseNotes}
              onChange={(e) => setWarehouseNotes(e.target.value)}
              placeholder="توضیحاتی مانند دلیل تعویض، قطعه داغی موجود، ضرورت خرید قبل از شیفت بعدی و..."
              className="w-full text-sm border border-slate-300 rounded-lg p-3 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Requester Name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ثبت کننده (مسئول انبار)
              </label>
              <input
                type="text"
                value={registeredBy}
                onChange={(e) => setRegisteredBy(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                تاریخ ثبت درخواست
              </label>
              <input
                type="text"
                disabled
                value={getCurrentPersianDate()}
                className="w-full text-sm border border-slate-200 bg-slate-100 text-slate-500 rounded-lg px-3 py-2 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Step 1 signature: the warehouse keeper signs the request */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <PenLine className="w-4 h-4 text-indigo-600" />
              <span>امضای الکترونیکی سرپرست انبار (مرحله ۱ — ثبت نیاز)</span>
            </div>

            <SignaturePad
              signerName={currentUser?.name || registeredBy || 'سرپرست انبار'}
              signerRole={currentUser?.title || 'سرپرست انبار مرکزی'}
              label="امضای سرپرست انبار"
              onSave={(dataUrl) => {
                setSignatureDataUrl(dataUrl);
                setSignatureError(null);
              }}
            />

            {signatureError && (
              <div className="flex items-center gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{signatureError}</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 transition"
            >
              انصراف
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ثبت درخواست و ارسال به کارتابل مدیر کارخانه</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

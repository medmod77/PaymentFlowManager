import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Building2,
  CheckCircle,
  Calculator,
  FileCheck,
  AlertTriangle,
  Scale,
  Calendar,
  Wallet,
  Clock,
  Award,
  ChevronDown,
} from 'lucide-react';
import {
  PurchaseRequest,
  FinanceDetails,
  ProductionImpact,
  PenaltyContractRisk,
  PriorityScoringConfig,
  AppUser,
} from '../types';
import {
  toPersianDigits,
  formatPriceTomans,
  numberToPersianWords,
  getCurrentPersianDate,
  addDaysPersianDate,
} from '../utils/persianDate';
import { calculatePriorityScore } from '../utils/priorityScorer';

interface FinanceCompletionModalProps {
  request: PurchaseRequest | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmitFinance: (requestId: string, details: FinanceDetails) => void;
  priorityConfig?: PriorityScoringConfig;
  currentUser?: AppUser;
}

export const FinanceCompletionModal: React.FC<FinanceCompletionModalProps> = ({
  request,
  isOpen,
  onClose,
  onSubmitFinance,
  priorityConfig,
  currentUser,
}) => {
  const defaultOfficer = currentUser
    ? `${currentUser.name} (${currentUser.title})`
    : 'آقای شفائی (مدیر مالی و اداری)';

  const [supplierName, setSupplierName] = useState('');
  const [purchasedQty, setPurchasedQty] = useState<number | ''>(1);
  const [unitPrice, setUnitPrice] = useState<number | ''>('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<FinanceDetails['paymentMethod']>('حواله ساتنا/پایا');
  const [financeOfficerName, setFinanceOfficerName] = useState(defaultOfficer);
  const [financeNotes, setFinanceNotes] = useState('');

  // Multi-factor priority criteria requested by user
  const [productionImpact, setProductionImpact] = useState<ProductionImpact>('FULL_STOP');
  const [penaltyContractRisk, setPenaltyContractRisk] = useState<PenaltyContractRisk>('HEAVY_PENALTY');
  const [duePaymentDate, setDuePaymentDate] = useState(() => addDaysPersianDate(7));
  const [leadTimeDays, setLeadTimeDays] = useState<number | ''>(2);
  const [isPettyCash, setIsPettyCash] = useState(true);

  // Additional scoring parameters
  const [isSoleSupplier, setIsSoleSupplier] = useState(false);
  const [isCriticalSparePart, setIsCriticalSparePart] = useState(false);
  const [hasCashDiscount, setHasCashDiscount] = useState(false);
  const [priceHikeRisk, setPriceHikeRisk] = useState(false);
  const [isDueWithin48h, setIsDueWithin48h] = useState(false);

  // Supplier banking details
  const [supplierBank, setSupplierBank] = useState('');
  const [supplierSheba, setSupplierSheba] = useState('');

  // Auto-save draft states
  const [hasDraft, setHasDraft] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);

  useEffect(() => {
    if (request && isOpen) {
      const draftKey = `draft_finance_${request.id}`;
      let loadedFromDraft = false;
      try {
        const savedDraft = localStorage.getItem(draftKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          if (parsed.supplierName !== undefined) setSupplierName(parsed.supplierName);
          if (parsed.purchasedQty !== undefined) setPurchasedQty(parsed.purchasedQty);
          if (parsed.unitPrice !== undefined) setUnitPrice(parsed.unitPrice);
          if (parsed.invoiceNumber !== undefined) setInvoiceNumber(parsed.invoiceNumber);
          if (parsed.paymentMethod !== undefined) setPaymentMethod(parsed.paymentMethod);
          if (parsed.financeNotes !== undefined) setFinanceNotes(parsed.financeNotes);
          if (parsed.productionImpact !== undefined) setProductionImpact(parsed.productionImpact);
          if (parsed.penaltyContractRisk !== undefined) setPenaltyContractRisk(parsed.penaltyContractRisk);
          if (parsed.duePaymentDate !== undefined) setDuePaymentDate(parsed.duePaymentDate);
          if (parsed.leadTimeDays !== undefined) setLeadTimeDays(parsed.leadTimeDays);
          if (parsed.isPettyCash !== undefined) setIsPettyCash(parsed.isPettyCash);
          if (parsed.supplierBank !== undefined) setSupplierBank(parsed.supplierBank);
          if (parsed.supplierSheba !== undefined) setSupplierSheba(parsed.supplierSheba);
          if (parsed.isSoleSupplier !== undefined) setIsSoleSupplier(parsed.isSoleSupplier);
          if (parsed.isCriticalSparePart !== undefined) setIsCriticalSparePart(parsed.isCriticalSparePart);
          if (parsed.hasCashDiscount !== undefined) setHasCashDiscount(parsed.hasCashDiscount);
          if (parsed.priceHikeRisk !== undefined) setPriceHikeRisk(parsed.priceHikeRisk);
          if (parsed.isDueWithin48h !== undefined) setIsDueWithin48h(parsed.isDueWithin48h);
          setHasDraft(true);
          setLastSavedTime(parsed.savedAt || 'چند لحظه پیش');
          loadedFromDraft = true;
        }
      } catch (err) {
        console.error('Failed to parse finance draft:', err);
      }

      if (!loadedFromDraft) {
        setPurchasedQty(request.financeDetails.purchasedQty || request.requestedQty);
        setSupplierName(request.financeDetails.supplierName || '');
        setUnitPrice(request.financeDetails.unitPrice || '');
        setInvoiceNumber(request.financeDetails.invoiceNumber || '');
        setPaymentMethod(request.financeDetails.paymentMethod || 'حواله ساتنا/پایا');
        setFinanceNotes(request.financeDetails.financeNotes || '');

        setProductionImpact(
          request.financeDetails.productionImpact ||
            (request.urgency === 'EMERGENCY' ? 'FULL_STOP' : 'NEXT_SHIFT_RISK')
        );
        setPenaltyContractRisk(
          request.financeDetails.penaltyContractRisk ||
            (request.urgency === 'EMERGENCY' ? 'HEAVY_PENALTY' : 'PROJECT_DELAY')
        );
        setDuePaymentDate(request.financeDetails.duePaymentDate || getCurrentPersianDate());
        setLeadTimeDays(request.financeDetails.leadTimeDays || 2);
        setIsPettyCash(request.financeDetails.isPettyCash ?? true);
        setIsSoleSupplier(request.financeDetails.isSoleSupplier || false);
        setIsCriticalSparePart(request.financeDetails.isCriticalSparePart || false);
        setHasCashDiscount(request.financeDetails.hasCashDiscount || false);
        setPriceHikeRisk(request.financeDetails.priceHikeRisk || false);
        setIsDueWithin48h(request.financeDetails.isDueWithin48h || false);
        setSupplierBank(request.financeDetails.supplierBank || '');
        setSupplierSheba(request.financeDetails.supplierSheba || '');
        setHasDraft(false);
      }
    }
  }, [request, isOpen]);

  // Auto-save changes to localStorage
  useEffect(() => {
    if (request && isOpen && (supplierName || unitPrice || invoiceNumber)) {
      const draftKey = `draft_finance_${request.id}`;
      const draftData = {
        supplierName,
        purchasedQty,
        unitPrice,
        invoiceNumber,
        paymentMethod,
        financeNotes,
        productionImpact,
        penaltyContractRisk,
        duePaymentDate,
        leadTimeDays,
        isPettyCash,
        isSoleSupplier,
        isCriticalSparePart,
        hasCashDiscount,
        priceHikeRisk,
        isDueWithin48h,
        supplierBank,
        supplierSheba,
        savedAt: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      };
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      setHasDraft(true);
      setLastSavedTime(draftData.savedAt);
    }
  }, [
    supplierName,
    purchasedQty,
    unitPrice,
    invoiceNumber,
    paymentMethod,
    financeNotes,
    productionImpact,
    penaltyContractRisk,
    duePaymentDate,
    leadTimeDays,
    isPettyCash,
    isSoleSupplier,
    isCriticalSparePart,
    hasCashDiscount,
    priceHikeRisk,
    isDueWithin48h,
    supplierBank,
    supplierSheba,
    request,
    isOpen,
  ]);

  const clearFinanceDraft = () => {
    if (!request) return;
    localStorage.removeItem(`draft_finance_${request.id}`);
    setSupplierName('');
    setUnitPrice('');
    setInvoiceNumber('');
    setFinanceNotes('');
    setIsSoleSupplier(false);
    setIsCriticalSparePart(false);
    setHasCashDiscount(false);
    setPriceHikeRisk(false);
    setIsDueWithin48h(false);
    setHasDraft(false);
    setLastSavedTime(null);
  };

  if (!isOpen || !request) return null;

  const currentQty = Number(purchasedQty) || 0;
  const currentUnit = Number(unitPrice) || 0;
  const calculatedTotal = currentQty * currentUnit;

  // Live priority score calculation using custom priorityConfig
  const priorityEvaluation = calculatePriorityScore(
    {
      productionImpact,
      penaltyRisk: penaltyContractRisk,
      urgency: request.urgency,
      leadTimeDays: Number(leadTimeDays) || 0,
      totalPrice: calculatedTotal,
      paymentMethod,
      isSoleSupplier,
      isCriticalSparePart,
      hasCashDiscount,
      priceHikeRisk,
      isDueWithin48h,
    },
    priorityConfig
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim() || currentQty <= 0 || currentUnit <= 0) return;

    // Determine basic payment priority string
    let mappedPaymentPriority: 'بحرانی' | 'بالا' | 'عادی' = 'عادی';
    if (priorityEvaluation.rank === 'A_CRITICAL') mappedPaymentPriority = 'بحرانی';
    else if (priorityEvaluation.rank === 'B_HIGH') mappedPaymentPriority = 'بالا';

    onSubmitFinance(request.id, {
      completed: true,
      completedAt: getCurrentPersianDate(),
      supplierName: supplierName.trim(),
      purchasedQty: currentQty,
      unitPrice: currentUnit,
      totalPrice: calculatedTotal,
      invoiceNumber: invoiceNumber.trim(),
      paymentMethod,
      paymentPriority: mappedPaymentPriority,
      financeOfficerName: financeOfficerName.trim(),
      financeNotes: financeNotes.trim(),
      productionImpact,
      penaltyContractRisk,
      duePaymentDate,
      leadTimeDays: Number(leadTimeDays) || 1,
      isSoleSupplier,
      isCriticalSparePart,
      hasCashDiscount,
      priceHikeRisk,
      isDueWithin48h,
      priorityScore: priorityEvaluation.score,
      priorityRank: priorityEvaluation.rank,
      isPettyCash,
      supplierBank: supplierBank.trim(),
      supplierSheba: supplierSheba.trim(),
    });

    if (request) {
      localStorage.removeItem(`draft_finance_${request.id}`);
      setHasDraft(false);
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full overflow-hidden border border-slate-200 max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-emerald-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-lg">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-bold text-base">تکمیل مشخصات مالی و اولویت‌بندی هوشمند خرید</h2>
                {hasDraft && (
                  <span className="text-[10px] bg-emerald-500/30 text-emerald-200 px-2 py-0.5 rounded border border-emerald-400/30">
                    ذخیره خودکار پیش‌نویس {lastSavedTime ? `(${lastSavedTime})` : ''}
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-300/80 mt-0.5">
                مرحله ۳: ثبت قیمت، تامین‌کننده، معیارهای قطعی تولید، جریمه و محاسبه اولویت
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          {/* Manager Approval Snapshot */}
          <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <span className="font-bold text-emerald-900">تایید شده توسط مدیر کارخانه: </span>
                <span className="text-emerald-800">{request.managerApproval.managerName}</span>
                {request.managerApproval.notes && (
                  <span className="text-slate-600 mr-2">«{request.managerApproval.notes}»</span>
                )}
              </div>
            </div>
            {request.managerApproval.signatureDataUrl && (
              <img
                src={request.managerApproval.signatureDataUrl}
                alt="امضای مدیر"
                className="h-7 border border-emerald-200 rounded bg-white px-1"
              />
            )}
          </div>

          {/* Item Info Header */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-sm">{request.title}</span>
              <span className="text-slate-500 font-mono">{request.trackingCode}</span>
            </div>
            <div className="text-slate-600 flex items-center gap-4 pt-1">
              <span>واحد متقاضی: <strong>{request.department}</strong></span>
              <span>تعداد درخواستی انبار: <strong>{toPersianDigits(request.requestedQty)} {request.unit}</strong></span>
              <span>فوریت اولیه انبار: <strong>{request.urgency}</strong></span>
            </div>
          </div>

          {/* Section A: Multi-Factor Priority Engine (Requested by User) */}
          <div className="border-2 border-indigo-200 bg-indigo-50/30 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-indigo-600" />
                <span>معیارهای تخصصی اولویت‌بندی مالی و تولیدی:</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">شاخص اولویت:</span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full border ${priorityEvaluation.rankBadgeClass}`}>
                  {priorityEvaluation.rankLabel} ({toPersianDigits(priorityEvaluation.score)} از ۱۰۰)
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* 1. Production Impact */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  میزان تاثیر در قطعی / توقف خط تولید <span className="text-rose-500">*</span>
                </label>
                <select
                  value={productionImpact}
                  onChange={(e) => setProductionImpact(e.target.value as ProductionImpact)}
                  className="w-full text-xs font-semibold border border-indigo-300 rounded-lg p-2.5 bg-white focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="FULL_STOP">توقف کامل خط تولید (بحرانی‌ترین - امتیاز بالا)</option>
                  <option value="NEXT_SHIFT_RISK">ریسک توقف خط در شیفت بعد یا فردا</option>
                  <option value="EFFICIENCY_DROP">افت راندمان، کیفیت یا سرعت خط</option>
                  <option value="NO_IMPACT">بدون تاثیر مستقیم بر خط (روتین اداری/عمومی)</option>
                </select>
              </div>

              {/* 2. Penalty & Contract Risk */}
              <div>
                <label className="block text-xs font-semibold text-slate-800 mb-1">
                  امکان تعهد، جریمه دیرکرد یا خسارت قرارداد <span className="text-rose-500">*</span>
                </label>
                <select
                  value={penaltyContractRisk}
                  onChange={(e) => setPenaltyContractRisk(e.target.value as PenaltyContractRisk)}
                  className="w-full text-xs font-semibold border border-indigo-300 rounded-lg p-2.5 bg-white focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="HEAVY_PENALTY">جریمه سنگین قراردادی / دموراژ / لغو قرارداد مشتری</option>
                  <option value="PROJECT_DELAY">تاخیر در تعهد به مشتری (بدون جریمه مالی مستقیم)</option>
                  <option value="NO_PENALTY">بدون جریمه یا ریسک قراردادی</option>
                </select>
              </div>
            </div>

            {/* Lead Time & Due Date */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  تاریخ سررسید پرداخت (تقویم مالی)
                </label>
                <input
                  type="text"
                  value={duePaymentDate}
                  onChange={(e) => setDuePaymentDate(e.target.value)}
                  placeholder={addDaysPersianDate(7)}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  زمان تحویل کالا توسط فروشنده (روز)
                </label>
                <input
                  type="number"
                  min="0"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Petty Cash vs Tehran Direct Cash Requisition */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  منبع پرداخت اعتبار
                </label>
                <div className="flex items-center gap-2 pt-1.5">
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="radio"
                      name="cashSource"
                      checked={isPettyCash}
                      onChange={() => setIsPettyCash(true)}
                    />
                    <span>از تنخواه کارخانه</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs cursor-pointer mr-3">
                    <input
                      type="radio"
                      name="cashSource"
                      checked={!isPettyCash}
                      onChange={() => setIsPettyCash(false)}
                    />
                    <span>مستقیم از تهران / چک</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Additional Priority Multi-factors */}
            <div className="pt-2 border-t border-indigo-100">
              <span className="block text-[11px] font-bold text-indigo-950 mb-1.5">
                پارامترهای تکمیلی امتیازدهی اولویت خرید (تعیین رتبه هوشمند):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs">
                <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={isSoleSupplier}
                    onChange={(e) => setIsSoleSupplier(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 block text-[11px]">تامین‌کننده انحصاری</span>
                    <span className="text-[10px] text-slate-500 block">بدون جایگزین در بازار</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={isCriticalSparePart}
                    onChange={(e) => setIsCriticalSparePart(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 block text-[11px]">قطعه استراتژیک خطوط</span>
                    <span className="text-[10px] text-slate-500 block">حیاتی برای ماشین‌آلات اصلی</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={hasCashDiscount}
                    onChange={(e) => setHasCashDiscount(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 block text-[11px]">صرفه تخفیف نقدی فوری</span>
                    <span className="text-[10px] text-slate-500 block">تخفیف ویژه در صورت تسویه سریع</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={priceHikeRisk}
                    onChange={(e) => setPriceHikeRisk(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 block text-[11px]">ریسک گرانی و تورم</span>
                    <span className="text-[10px] text-slate-500 block">احتمال افزایش نرخ در روزهای آتی</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 hover:border-indigo-300 cursor-pointer transition select-none">
                  <input
                    type="checkbox"
                    checked={isDueWithin48h}
                    onChange={(e) => setIsDueWithin48h(e.target.checked)}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-semibold text-slate-800 block text-[11px]">سررسید فوری ۴۸ ساعته</span>
                    <span className="text-[10px] text-slate-500 block">مهلت واریز فوری یا گذشته</span>
                  </div>
                </label>
              </div>
            </div>

            {/* Recommendation summary */}
            <p className="text-[11px] text-indigo-900 bg-white/80 p-2 rounded border border-indigo-100 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span>توصیه سیستم: {priorityEvaluation.recommendation}</span>
            </p>
          </div>

          {/* Supplier Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              نام تامین‌کننده / فروشنده طرف قرارداد <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                placeholder="مثال: بازرگانی پارس هیدرولیک، پترو روانکار البرز یا نام شخص حقیقی"
                className="w-full text-sm border border-slate-300 rounded-lg pr-9 pl-3 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
              <Building2 className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>

          {/* Purchased Qty & Unit Price */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                مقدار خرید شده قطعی ({request.unit}) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.1"
                step="any"
                required
                value={purchasedQty}
                onChange={(e) => setPurchasedQty(e.target.value === '' ? '' : parseFloat(e.target.value))}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                قیمت واحد (تومان) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                placeholder="مثال: ۲۵۰۰۰۰۰"
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono"
              />
            </div>
          </div>

          {/* Auto Total Calculation Display */}
          <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-xs">
                <Calculator className="w-4 h-4 text-emerald-700" />
                <span>مبلغ کل محاسبه شده:</span>
              </div>
              <span className="text-base md:text-lg font-black text-emerald-900">
                {formatPriceTomans(calculatedTotal)}
              </span>
            </div>
            {calculatedTotal > 0 && (
              <div className="mt-2 pt-2 border-t border-emerald-200 text-xs text-emerald-800">
                <span className="font-medium text-emerald-900">به حروف: </span>
                <span>{numberToPersianWords(calculatedTotal)}</span>
              </div>
            )}
          </div>

          {/* Invoice number & payment method */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                شماره فاکتور / پیش‌فاکتور
              </label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="مثال: ۹۸۲۳/ف"
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                نحوه پرداخت پیشنهادی
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as FinanceDetails['paymentMethod'])}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 bg-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value="حواله ساتنا/پایا">حواله بانکی پایا/ساتنا</option>
                <option value="چک صیادی">چک صیادی کارخانه</option>
                <option value="نقدی">پرداخت نقدی / تنخواه</option>
                <option value="اعتباری ماهانه">اعتباری ۳۰ روزه</option>
              </select>
            </div>
          </div>

          {/* Banking details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                شماره شبا فروشنده (جهت حواله پایا/ساتنا تهران)
              </label>
              <input
                type="text"
                value={supplierSheba}
                onChange={(e) => setSupplierSheba(e.target.value)}
                placeholder="IR..."
                className="w-full text-xs font-mono border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                نام بانک و شعبه حساب
              </label>
              <input
                type="text"
                value={supplierBank}
                onChange={(e) => setSupplierBank(e.target.value)}
                placeholder="مثال: بانک ملت - شعبه مرکزی اشتهارد"
                className="w-full text-xs border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Notes and officer name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                توضیحات و مستندات مالی / استعلام
              </label>
              <input
                type="text"
                value={financeNotes}
                onChange={(e) => setFinanceNotes(e.target.value)}
                placeholder="استعلام قیمت انجام شد، تایید اصالت کالا اخذ گردید"
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                کارشناس ثبت‌کننده امور مالی
              </label>
              <input
                type="text"
                value={financeOfficerName}
                onChange={(e) => setFinanceOfficerName(e.target.value)}
                className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Actions */}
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
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg shadow-sm transition"
            >
              <FileCheck className="w-4 h-4" />
              <span>ثبت نهایی اطلاعات مالی و افزودن به ردیف‌های صورت‌جلسه</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

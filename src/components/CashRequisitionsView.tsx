import React, { useState } from 'react';
import {
  Send,
  Plus,
  ShieldCheck,
  CheckCircle2,
  DollarSign,
  Building,
  Calendar,
  AlertTriangle,
  X,
  CreditCard,
  FileText,
  UserCheck,
} from 'lucide-react';
import {
  CashRequisition,
  ProductionImpact,
  PenaltyContractRisk,
  RequestUrgency,
  UserRole,
  FACTORY_DEPARTMENTS,
} from '../types';
import {
  toPersianDigits,
  formatPriceTomans,
  numberToPersianWords,
  getCurrentPersianDate,
  addDaysPersianDate,
} from '../utils/persianDate';
import { calculatePriorityScore } from '../utils/priorityScorer';
import { SignaturePad } from './SignaturePad';

interface CashRequisitionsViewProps {
  requisitions: CashRequisition[];
  currentRole: UserRole;
  onCreateRequisition: (req: CashRequisition) => void;
  onApproveByManager: (id: string, notes: string, signatureUrl: string) => void;
  onDispatchToTehran: (id: string, letterNo: string) => void;
  onViewCashMinutes?: () => void;
}

export const CashRequisitionsView: React.FC<CashRequisitionsViewProps> = ({
  requisitions,
  currentRole,
  onCreateRequisition,
  onApproveByManager,
  onDispatchToTehran,
  onViewCashMinutes,
}) => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [approvingReq, setApprovingReq] = useState<CashRequisition | null>(null);
  const [dispatchingReq, setDispatchingReq] = useState<CashRequisition | null>(null);
  const [letterNo, setLetterNo] = useState('نامه و/۱۴۰۳-۹۸۶');

  // Form states for new cash requisition
  const [title, setTitle] = useState('');
  const [amountTomans, setAmountTomans] = useState<number | ''>('');
  const [department, setDepartment] = useState<string>(FACTORY_DEPARTMENTS[0]);
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [bankName, setBankName] = useState('بانک تجارت');
  const [shebaNumber, setShebaNumber] = useState('');
  const [reason, setReason] = useState('');
  const [urgency, setUrgency] = useState<RequestUrgency>('HIGH');
  const [productionImpact, setProductionImpact] = useState<ProductionImpact>('FULL_STOP');
  const [penaltyRisk, setPenaltyRisk] = useState<PenaltyContractRisk>('HEAVY_PENALTY');
  const [dueDate, setDueDate] = useState(() => addDaysPersianDate(7));
  const [financeOfficer, setFinanceOfficer] = useState('خانم مهدیه مرادی (امور مالی)');

  // Manager signature state
  const [managerNotes, setManagerNotes] = useState('');
  const [managerSigUrl, setManagerSigUrl] = useState('');

  const numAmount = Number(amountTomans) || 0;
  const priorityEval = calculatePriorityScore({
    productionImpact,
    penaltyRisk,
    urgency,
    totalPrice: numAmount,
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || numAmount <= 0 || !beneficiaryName.trim()) return;

    const newReq: CashRequisition = {
      id: `cash-req-${Date.now()}`,
      trackingCode: `REQ-CASH-۱۴۰۳/${toPersianDigits(requisitions.length + 10)}`,
      requestedDate: getCurrentPersianDate(),
      amountTomans: numAmount,
      title: title.trim(),
      reason: reason.trim(),
      department,
      beneficiaryName: beneficiaryName.trim(),
      bankName: bankName.trim(),
      shebaNumber: shebaNumber.trim(),
      urgency,
      productionImpact,
      penaltyRisk,
      dueDate,
      priorityScore: priorityEval.score,
      priorityRank: priorityEval.rank,
      status: 'PENDING_MANAGER',
      financeOfficer,
      createdAt: new Date().toISOString(),
    };

    onCreateRequisition(newReq);
    setIsCreateModalOpen(false);

    // Reset
    setTitle('');
    setAmountTomans('');
    setBeneficiaryName('');
    setReason('');
  };

  const handleConfirmApproval = () => {
    if (!approvingReq) return;
    onApproveByManager(approvingReq.id, managerNotes, managerSigUrl);
    setApprovingReq(null);
    setManagerNotes('');
    setManagerSigUrl('');
  };

  const handleConfirmDispatch = () => {
    if (!dispatchingReq || !letterNo.trim()) return;
    onDispatchToTehran(dispatchingReq.id, letterNo.trim());
    setDispatchingReq(null);
  };

  const totalRequisitionAmount = requisitions.reduce((sum, r) => sum + r.amountTomans, 0);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base md:text-lg font-bold text-slate-900">
              سامانه درخواست‌های وجه مستقیم از دفتر مرکزی تهران
            </h2>
            <span className="text-xs bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full font-bold">
              مستقل از تنخواه کارخانه
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            درخواست‌های کلان و پیش‌پرداخت‌های ارزی/ریالی که مستقیماً توسط خزانه‌داری تهران واریز می‌شود
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-left hidden md:block">
            <span className="text-xs text-slate-400 block">مجموع درخواست‌های وجه:</span>
            <span className="text-sm font-black text-indigo-950 font-mono">
              {formatPriceTomans(totalRequisitionAmount)}
            </span>
          </div>

          {onViewCashMinutes && (
            <button
              onClick={onViewCashMinutes}
              className="flex items-center gap-2 px-3.5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-xs transition"
              title="مشاهده و چاپ صورت‌جلسه رسمی درخواست‌های وجه تهران (واریز مستقیم)"
            >
              <FileText className="w-4 h-4" />
              <span>صورت‌جلسه رسمی درخواست‌های وجه</span>
            </button>
          )}

          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>ثبت درخواست وجه جدید</span>
          </button>
        </div>
      </div>

      {/* Requisitions List */}
      <div className="space-y-3">
        {requisitions.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-slate-200 text-xs text-slate-400">
            در حال حاضر درخواست وجهی ثبت نشده است.
          </div>
        ) : (
          requisitions.map((req) => {
            const isApproved = req.status === 'APPROVED_BY_MANAGER' || req.status === 'SENT_TO_TEHRAN';
            const isSent = req.status === 'SENT_TO_TEHRAN';

            return (
              <div
                key={req.id}
                className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:shadow-md transition space-y-4"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-indigo-50 text-indigo-900 border border-indigo-200 px-2.5 py-0.5 rounded">
                      {req.trackingCode}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                        req.priorityRank === 'A_CRITICAL'
                          ? 'bg-rose-100 text-rose-800'
                          : req.priorityRank === 'B_HIGH'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {req.priorityRank === 'A_CRITICAL'
                        ? 'رتبه A (بحرانی - توقف خط)'
                        : req.priorityRank === 'B_HIGH'
                        ? 'رتبه B (اولویت بالا)'
                        : 'عادی'}
                    </span>
                    <span className="text-xs text-slate-400">تاریخ ثبت: {req.requestedDate}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isSent ? (
                      <span className="flex items-center gap-1 text-xs bg-indigo-100 text-indigo-800 font-bold px-3 py-1 rounded-lg">
                        <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                        <span>ارسال شده به دفتر مرکزی تهران ({req.tehranLetterNo})</span>
                      </span>
                    ) : isApproved ? (
                      <span className="flex items-center gap-1 text-xs bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>تایید شده توسط مدیر کارخانه</span>
                      </span>
                    ) : (
                      <span className="text-xs bg-amber-100 text-amber-900 font-semibold px-2.5 py-1 rounded-lg">
                        در انتظار تایید مدیر کارخانه
                      </span>
                    )}
                  </div>
                </div>

                {/* Main details */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900">{req.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">{req.reason}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                      <span>واحد متقاضی: <strong>{req.department}</strong></span>
                      <span>·</span>
                      <span>ذینفع / تامین‌کننده: <strong>{req.beneficiaryName}</strong></span>
                      <span>·</span>
                      <span>سررسید واریز: <strong>{req.dueDate}</strong></span>
                      {req.shebaNumber && (
                        <>
                          <span>·</span>
                          <span className="font-mono">شبا: {req.shebaNumber}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Financial amount box */}
                  <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 text-left shrink-0 min-w-[220px]">
                    <span className="text-xs text-indigo-700 block">مبلغ درخواستی از تهران:</span>
                    <span className="text-lg font-black text-indigo-950 font-mono block">
                      {formatPriceTomans(req.amountTomans)}
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      (خارج از سقف تنخواه)
                    </span>
                  </div>
                </div>

                {/* Footer and Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    <span>کارشناس مالی: {req.financeOfficer}</span>
                    {req.managerNotes && (
                      <span className="mr-3 text-indigo-900 font-medium">
                        دستور مدیر: «{req.managerNotes}»
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Action: Manager Approval */}
                    {req.status === 'PENDING_MANAGER' && (
                      <button
                        onClick={() => setApprovingReq(req)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition shadow-sm"
                      >
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                        <span>بررسی و امضای الکترونیکی مدیر کارخانه</span>
                      </button>
                    )}

                    {/* Action: Dispatch to Tehran */}
                    {req.status === 'APPROVED_BY_MANAGER' && (
                      <button
                        onClick={() => setDispatchingReq(req)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                      >
                        <Send className="w-4 h-4" />
                        <span>ثبت شماره نامه و ارسال رسمی به تهران</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal 1: Create New Cash Requisition */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col border border-slate-200">
            <div className="px-6 py-4 bg-indigo-950 text-white flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Send className="w-5 h-5 text-indigo-300" />
                <span>ثبت درخواست وجه جدید از دفتر مرکزی تهران</span>
              </h3>
              <button onClick={() => setIsCreateModalOpen(false)}>
                <X className="w-5 h-5 text-slate-400 hover:text-white" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  موضوع درخواست وجه <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثال: خرید مواد اولیه استراتژیک، تسویه فاکتور سنگین، پیش‌پرداخت ماشین‌آلات"
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    مبلغ درخواستی (تومان) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={amountTomans}
                    onChange={(e) => setAmountTomans(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                    placeholder="مثال: ۵۰۰۰۰۰۰۰۰"
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-mono"
                  />
                  {numAmount > 0 && (
                    <span className="text-[11px] text-indigo-700 mt-1 block">
                      به حروف: {numberToPersianWords(numAmount)}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    واحد متقاضی / مصرف‌کننده
                  </label>
                  <select
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2.5 bg-white font-medium"
                  >
                    {FACTORY_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Beneficiary details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام ذینفع / شرکت طرف قرارداد <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={beneficiaryName}
                    onChange={(e) => setBeneficiaryName(e.target.value)}
                    placeholder="شرکت پتروشیمی..."
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    شماره شبا مقصد
                  </label>
                  <input
                    type="text"
                    value={shebaNumber}
                    onChange={(e) => setShebaNumber(e.target.value)}
                    placeholder="IR..."
                    className="w-full text-xs font-mono border border-slate-300 rounded-lg p-2"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    بانک عامل
                  </label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2"
                  />
                </div>
              </div>

              {/* Priority Criteria */}
              <div className="p-3 bg-indigo-50 rounded-lg border border-indigo-200 space-y-3">
                <span className="font-bold text-indigo-950 block">معیارهای اولویت و فوریت تامین:</span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1">تاثیر بر تولید:</label>
                    <select
                      value={productionImpact}
                      onChange={(e) => setProductionImpact(e.target.value as ProductionImpact)}
                      className="w-full text-xs border border-indigo-300 rounded p-1.5 bg-white"
                    >
                      <option value="FULL_STOP">توقف کامل خط تولید</option>
                      <option value="NEXT_SHIFT_RISK">ریسک توقف شیفت بعد</option>
                      <option value="EFFICIENCY_DROP">افت راندمان</option>
                      <option value="NO_IMPACT">بدون تاثیر بر خط</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1">ریسک جریمه قرارداد:</label>
                    <select
                      value={penaltyRisk}
                      onChange={(e) => setPenaltyRisk(e.target.value as PenaltyContractRisk)}
                      className="w-full text-xs border border-indigo-300 rounded p-1.5 bg-white"
                    >
                      <option value="HEAVY_PENALTY">جریمه سنگین دارد</option>
                      <option value="PROJECT_DELAY">تاخیر پروژه</option>
                      <option value="NO_PENALTY">بدون جریمه</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-slate-700 mb-1">سررسید نیاز به واریز:</label>
                    <input
                      type="text"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full text-xs border border-indigo-300 rounded p-1.5"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-indigo-100">
                  <span className="text-slate-600">امتیاز اولویت محاسبه شده:</span>
                  <span className="font-bold text-indigo-900 font-mono">
                    {toPersianDigits(priorityEval.score)} از ۱۰۰ ({priorityEval.rankLabel})
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  علت درخواست و ادله فنی
                </label>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="دلیل فنی، شماره پیش‌فاکتور، لزوم تامین از تهران و..."
                  className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-slate-600 hover:text-slate-900"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg shadow-sm"
                >
                  ثبت و ارجاع به مدیر کارخانه
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Manager Approval */}
      {approvingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full p-6 space-y-4 border border-slate-200">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              <span>تایید و امضای درخواست وجه توسط مدیر کارخانه</span>
            </h3>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="font-bold text-slate-900">{approvingReq.title}</span>
                <span className="font-mono text-slate-600">{approvingReq.trackingCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">مبلغ درخواست:</span>
                <span className="font-bold text-indigo-950 font-mono text-sm">
                  {formatPriceTomans(approvingReq.amountTomans)}
                </span>
              </div>
              <p className="text-slate-600 text-[11px]">{approvingReq.reason}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                دستور مدیر برای خزانه‌داری تهران
              </label>
              <textarea
                rows={2}
                value={managerNotes}
                onChange={(e) => setManagerNotes(e.target.value)}
                placeholder="جهت تامین فوری مواد اولیه تایید گردید..."
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <SignaturePad
              signerName="مهندس محمدرضا رضایی"
              signerRole="مدیر کارخانه"
              onSave={(url) => setManagerSigUrl(url)}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                onClick={() => setApprovingReq(null)}
                className="px-4 py-2 text-xs text-slate-600"
              >
                انصراف
              </button>
              <button
                onClick={handleConfirmApproval}
                className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg text-xs"
              >
                تایید نهایی و صدور مجوز ارسال به تهران
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Dispatch to Tehran */}
      {dispatchingReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 border border-slate-200">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Send className="w-5 h-5 text-indigo-600" />
              <span>ارسال رسمی درخواست وجه به تهران</span>
            </h3>

            <p className="text-xs text-slate-600">
              شماره نامه عطف اتوماسیون جهت پیگیری واریز وجه در خزانه‌داری دفتر مرکزی تهران را وارد کنید:
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                شماره نامه اتوماسیون
              </label>
              <input
                type="text"
                value={letterNo}
                onChange={(e) => setLetterNo(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded-lg p-2.5 font-mono focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDispatchingReq(null)}
                className="px-4 py-2 text-xs text-slate-600"
              >
                انصراف
              </button>
              <button
                onClick={handleConfirmDispatch}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg"
              >
                ثبت ارسال قطعی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

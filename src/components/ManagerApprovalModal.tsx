import React, { useState } from 'react';
import { X, CheckCircle, XCircle, ShieldCheck, FileText, UserCheck, AlertTriangle } from 'lucide-react';
import { PurchaseRequest } from '../types';
import { getCurrentPersianDate, toPersianDigits } from '../utils/persianDate';
import { SignaturePad } from './SignaturePad';

interface ManagerApprovalModalProps {
  request: PurchaseRequest | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (requestId: string, notes: string, signatureUrl: string, managerName: string) => void;
  onReject: (requestId: string, notes: string, managerName: string) => void;
}

export const ManagerApprovalModal: React.FC<ManagerApprovalModalProps> = ({
  request,
  isOpen,
  onClose,
  onApprove,
  onReject,
}) => {
  const [managerName, setManagerName] = useState('مهندس محمدرضا رضایی');
  const [notes, setNotes] = useState('');
  const [signatureUrl, setSignatureUrl] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !request) return null;

  const handleApprove = () => {
    if (!signatureUrl) {
      setErrorMsg('جهت تایید رسمی، ثبت امضای الکترونیکی الزامی است.');
      return;
    }
    setErrorMsg('');
    onApprove(request.id, notes, signatureUrl, managerName);
    onClose();
  };

  const handleReject = () => {
    if (!notes.trim()) {
      setErrorMsg('در صورت عدم تایید یا رد درخواست، ذکر علت در توضیحات الزامی است.');
      return;
    }
    setErrorMsg('');
    onReject(request.id, notes, managerName);
    onClose();
  };

  const urgencyLabels: Record<string, { label: string; color: string }> = {
    EMERGENCY: { label: 'بحرانی (توقف خط)', color: 'bg-rose-100 text-rose-800 border-rose-300' },
    HIGH: { label: 'فوری (نیاز اساسی)', color: 'bg-amber-100 text-amber-800 border-amber-300' },
    MEDIUM: { label: 'متوسط (روتین)', color: 'bg-blue-100 text-blue-800 border-blue-300' },
    LOW: { label: 'عادی', color: 'bg-slate-100 text-slate-800 border-slate-300' },
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 max-h-[94vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-lg">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base">کارتابل تایید و امضای الکترونیکی مدیر کارخانه</h2>
              <p className="text-xs text-slate-300 mt-0.5">
                مرحله ۲: بررسی ضرورت خرید، تخصیص اولویت و امضای رسمی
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
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Item Summary Card */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold text-slate-600 bg-white px-2.5 py-1 rounded border border-slate-200">
                {request.trackingCode}
              </span>
              <span className={`text-xs px-2.5 py-1 rounded-full border font-medium ${urgencyLabels[request.urgency]?.color}`}>
                {urgencyLabels[request.urgency]?.label}
              </span>
            </div>

            <div>
              <h3 className="text-base font-bold text-slate-900">{request.title}</h3>
              <p className="text-xs text-slate-500 mt-1">
                واحد درخواست‌کننده: <span className="text-slate-700 font-medium">{request.department}</span>
                {' · '}
                دسته‌بندی: <span className="text-slate-700 font-medium">{request.category}</span>
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block">مقدار درخواستی:</span>
                <span className="font-bold text-slate-800 text-sm">
                  {toPersianDigits(request.requestedQty)} {request.unit}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">ثبت کننده در انبار:</span>
                <span className="font-medium text-slate-800">{request.registeredBy}</span>
              </div>
              <div>
                <span className="text-slate-500 block">تاریخ درخواست:</span>
                <span className="font-medium text-slate-800">{request.requestedDate}</span>
              </div>
            </div>

            {request.warehouseNotes && (
              <div className="p-3 bg-white rounded-lg border border-slate-200 text-xs text-slate-700">
                <span className="font-bold text-slate-800 block mb-1">علت و توضیحات انبار:</span>
                <p>{request.warehouseNotes}</p>
              </div>
            )}
          </div>

          {/* Manager name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              نام و سمت مدیر کارخانه
            </label>
            <input
              type="text"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              className="w-full text-sm border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Manager Notes / Instructions */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              دستور / ملاحظات مدیر کارخانه برای واحد مالی و بازرگانی
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="مثال: با اولویت بحرانی تایید شد، حتما پیش‌فاکتور با ضمانت کتبی کیفیت اخذ گردد..."
              className="w-full text-sm border border-slate-300 rounded-lg p-3 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Digital Signature Pad */}
          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70">
            <SignaturePad
              signerName={managerName}
              signerRole="مدیر کارخانه"
              initialSignature={request.managerApproval.signatureDataUrl}
              onSave={(url) => {
                setSignatureUrl(url);
                setErrorMsg('');
              }}
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Action buttons */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <button
              type="button"
              onClick={handleReject}
              className="flex items-center gap-1.5 px-4 py-2 text-rose-700 hover:bg-rose-50 border border-rose-300 rounded-lg text-xs font-semibold transition"
            >
              <XCircle className="w-4 h-4" />
              <span>عدم تایید / رد درخواست</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs text-slate-600 hover:text-slate-900 transition"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleApprove}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm transition"
              >
                <CheckCircle className="w-4 h-4" />
                <span>تایید نهایی با امضای الکترونیکی و ارجاع به مالی</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

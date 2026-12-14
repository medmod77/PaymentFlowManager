import React, { useState } from 'react';
import {
  Search,
  Filter,
  CheckCircle,
  Clock,
  ShieldCheck,
  CreditCard,
  FileText,
  AlertOctagon,
  Building,
  User,
  ArrowLeft,
  XCircle,
  Eye,
  Scale,
  ArrowUpDown,
  Wallet,
  AlertTriangle,
  SlidersHorizontal,
  X,
  Hash,
  Package,
  RotateCcw,
  FileSpreadsheet,
  Download,
  Flame,
  Check,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { PurchaseRequest, UserRole, RequestStatus, RequestUrgency, FACTORY_DEPARTMENTS, AppUser, UserPermissions } from '../types';
import {
  toPersianDigits,
  formatPriceTomans,
  formatNumberWithCommas,
  getCurrentPersianDate,
} from '../utils/persianDate';
import { logAuditEvent } from '../utils/storage';

interface RequestListProps {
  requests: PurchaseRequest[];
  currentRole: UserRole;
  currentUser?: AppUser;
  permissions: UserPermissions;
  onOpenManagerModal: (req: PurchaseRequest) => void;
  onOpenFinanceModal: (req: PurchaseRequest) => void;
  onViewInMinutes: (req: PurchaseRequest) => void;
  onAddNewRequest: () => void;
}

export const RequestList: React.FC<RequestListProps> = ({
  requests,
  currentRole,
  currentUser,
  permissions,
  onOpenManagerModal,
  onOpenFinanceModal,
  onViewInMinutes,
  onAddNewRequest,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [trackingCodePrefix, setTrackingCodePrefix] = useState('');
  const [searchItemName, setSearchItemName] = useState('');
  const [selectedUrgency, setSelectedUrgency] = useState<'ALL' | RequestUrgency>('ALL');
  const [selectedDepartment, setSelectedDepartment] = useState('ALL');
  const [selectedFilter, setSelectedFilter] = useState<'ALL' | RequestStatus>('ALL');
  const [selectedPriorityRank, setSelectedPriorityRank] = useState('ALL');
  const [selectedCashSource, setSelectedCashSource] = useState<'ALL' | 'PETTY_CASH' | 'TEHRAN'>('ALL');
  const [sortBy, setSortBy] = useState<'PRIORITY_DESC' | 'DATE_DESC' | 'AMOUNT_DESC'>('PRIORITY_DESC');
  const [showAdvancedPanel, setShowAdvancedPanel] = useState(false);
  const [exportSuccessMessage, setExportSuccessMessage] = useState<string | null>(null);

  // Financial roles allowed to export Excel (Finance manager/staff, factory manager, Tehran HQ)
  const isFinancialUser = currentRole === 'FINANCE' || currentRole === 'MANAGER' || currentRole === 'TEHRAN_HQ';

  // Filter requests
  let filtered = requests.filter((r) => {
    // Stage / Status filter
    if (selectedFilter !== 'ALL' && r.status !== selectedFilter) return false;

    // Tracking code prefix filter
    if (trackingCodePrefix.trim()) {
      const prefix = trackingCodePrefix.trim().toLowerCase();
      const code = r.trackingCode.toLowerCase();
      if (!code.startsWith(prefix) && !code.includes(prefix)) return false;
    }

    // Urgency level filter
    if (selectedUrgency !== 'ALL' && r.urgency !== selectedUrgency) {
      return false;
    }

    // Department filter
    if (selectedDepartment !== 'ALL' && r.department !== selectedDepartment) {
      return false;
    }

    // Item name filter
    if (searchItemName.trim()) {
      if (!r.title.toLowerCase().includes(searchItemName.trim().toLowerCase())) return false;
    }

    // Priority Rank filter
    if (selectedPriorityRank !== 'ALL') {
      const rank = r.financeDetails.priorityRank || (r.urgency === 'EMERGENCY' ? 'A_CRITICAL' : 'C_MEDIUM');
      if (rank !== selectedPriorityRank) return false;
    }

    // Cash Source filter
    if (selectedCashSource === 'PETTY_CASH' && !r.financeDetails.isPettyCash) return false;
    if (selectedCashSource === 'TEHRAN' && r.financeDetails.isPettyCash) return false;

    // General search query
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchTitle = r.title.toLowerCase().includes(q);
      const matchCode = r.trackingCode.toLowerCase().includes(q);
      const matchDept = r.department.toLowerCase().includes(q);
      const matchSupplier = r.financeDetails.supplierName?.toLowerCase().includes(q);
      const matchRequester = r.registeredBy?.toLowerCase().includes(q);
      if (!matchTitle && !matchCode && !matchDept && !matchSupplier && !matchRequester) return false;
    }

    return true;
  });

  const hasActiveFilters = Boolean(
    searchTerm.trim() ||
    trackingCodePrefix.trim() ||
    searchItemName.trim() ||
    selectedUrgency !== 'ALL' ||
    selectedDepartment !== 'ALL' ||
    selectedFilter !== 'ALL' ||
    selectedPriorityRank !== 'ALL' ||
    selectedCashSource !== 'ALL'
  );

  const resetAllFilters = () => {
    setSearchTerm('');
    setTrackingCodePrefix('');
    setSearchItemName('');
    setSelectedUrgency('ALL');
    setSelectedDepartment('ALL');
    setSelectedFilter('ALL');
    setSelectedPriorityRank('ALL');
    setSelectedCashSource('ALL');
  };

  // Sort
  filtered = filtered.sort((a, b) => {
    if (sortBy === 'PRIORITY_DESC') {
      const scoreA = a.financeDetails.priorityScore ?? (a.urgency === 'EMERGENCY' ? 90 : 40);
      const scoreB = b.financeDetails.priorityScore ?? (b.urgency === 'EMERGENCY' ? 90 : 40);
      return scoreB - scoreA;
    } else if (sortBy === 'AMOUNT_DESC') {
      const amtA = a.financeDetails.totalPrice || 0;
      const amtB = b.financeDetails.totalPrice || 0;
      return amtB - amtA;
    } else {
      return b.createdAt.localeCompare(a.createdAt);
    }
  });

  // Extract unique departments including all 11 core factory departments
  const departments = Array.from(new Set([...FACTORY_DEPARTMENTS, ...requests.map((r) => r.department)]));

  // Common tracking code prefixes for quick clicking
  const commonPrefixes = ['PR-', 'PR-1403', 'PR-1403-1', 'PR-1403-0'];

  // Export to Excel using SheetJS (XLSX)
  const handleExportToExcel = () => {
    if (filtered.length === 0) {
      alert('درخواستی در فیلترهای جاری برای خروجی اکسل یافت نشد.');
      return;
    }

    const excelRows = filtered.map((req, index) => {
      // Status in Persian
      let statusText = 'ثبت اولیه انبار';
      if (req.status === 'SUBMITTED_BY_WAREHOUSE') statusText = 'در انتظار تایید مدیر کارخانه';
      else if (req.status === 'APPROVED_BY_MANAGER') statusText = 'تایید مدیر / در انتظار ثبت مالی';
      else if (req.status === 'FINANCE_COMPLETED') statusText = 'ثبت مالی تکمیل شده / آماده صورت‌جلسه';
      else if (req.status === 'SENT_TO_TEHRAN') statusText = 'ارسال شده به دفتر مرکزی تهران';
      else if (req.status === 'REJECTED_BY_MANAGER') statusText = 'عدم تایید مدیر کارخانه';

      // Urgency in Persian
      let urgencyText = 'عادی';
      if (req.urgency === 'EMERGENCY') urgencyText = 'اضطراری (خطر توقف خط)';
      else if (req.urgency === 'HIGH') urgencyText = 'اولویت بالا';
      else if (req.urgency === 'MEDIUM') urgencyText = 'متوسط';
      else if (req.urgency === 'LOW') urgencyText = 'عادی';

      // Production impact
      let prodImpactText = 'بدون تاثیر مستقیم بر خط';
      if (req.financeDetails?.productionImpact === 'FULL_STOP') {
        prodImpactText = 'توقف کامل خط تولید';
      } else if (req.financeDetails?.productionImpact === 'NEXT_SHIFT_RISK') {
        prodImpactText = 'ریسک توقف در شیفت بعدی';
      } else if (req.financeDetails?.productionImpact === 'EFFICIENCY_DROP') {
        prodImpactText = 'افت راندمان و کیفیت تولید';
      }

      return {
        'ردیف': index + 1,
        'کد پیگیری': req.trackingCode,
        'تاریخ ثبت': req.createdAt,
        'عنوان کالا یا خدمات': req.title,
        'واحد متقاضی': req.department,
        'مقدار درخواستی': req.requestedQty,
        'واحد سنجش': req.unit,
        'سطح فوریت': urgencyText,
        'برآورد اولیه (تومان)': req.estimatedPriceTomans || 0,
        'وضعیت گردش‌کار': statusText,
        'نام تامین‌کننده': req.financeDetails?.supplierName || '—',
        'مبلغ نهایی فاکتور (تومان)': req.financeDetails?.totalPrice || 0,
        'قیمت واحد قطعی (تومان)': req.financeDetails?.unitPrice || 0,
        'شماره فاکتور': req.financeDetails?.invoiceNumber || '—',
        'نحوه پرداخت': req.financeDetails?.paymentMethod || '—',
        'منبع مالی': req.financeDetails?.isPettyCash ? 'تنخواه گردان کارخانه' : 'دفتر مرکزی تهران / چک صیادی',
        'تاریخ سررسید پرداخت': req.financeDetails?.duePaymentDate || '—',
        'زمان تدارک (روز)': req.financeDetails?.leadTimeDays ?? '—',
        'رتبه اولویت': req.financeDetails?.priorityRank || (req.urgency === 'EMERGENCY' ? 'A' : 'C'),
        'امتیاز اولویت (۰-۱۰۰)': req.financeDetails?.priorityScore ?? (req.urgency === 'EMERGENCY' ? 90 : 40),
        'تاثیر بر تولید': prodImpactText,
        'تایید مدیر کارخانه': req.managerApproval?.approved ? 'تایید شد' : 'در انتظار بررسی',
        'توضیحات مدیر': req.managerApproval?.notes || '—',
        'ثبت‌کننده انبار': req.registeredBy || 'انبار کارخانه',
        'مدیر تاییدکننده': req.managerApproval?.managerName || '—',
        'تاریخ تایید مدیر': req.managerApproval?.approvedAt || '—',
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(excelRows);

    worksheet['!cols'] = [
      { wch: 6 },  // ردیف
      { wch: 15 }, // کد پیگیری
      { wch: 13 }, // تاریخ ثبت
      { wch: 32 }, // عنوان کالا
      { wch: 22 }, // واحد متقاضی
      { wch: 14 }, // مقدار درخواستی
      { wch: 12 }, // واحد
      { wch: 22 }, // فوریت
      { wch: 18 }, // برآورد
      { wch: 28 }, // وضعیت
      { wch: 24 }, // تامین‌کننده
      { wch: 20 }, // مبلغ نهایی
      { wch: 18 }, // قیمت واحد
      { wch: 16 }, // شماره فاکتور
      { wch: 18 }, // نحوه پرداخت
      { wch: 22 }, // منبع مالی
      { wch: 18 }, // سررسید
      { wch: 16 }, // زمان تدارک
      { wch: 12 }, // رتبه
      { wch: 14 }, // امتیاز
      { wch: 20 }, // توقف خط
      { wch: 18 }, // تایید مدیر
      { wch: 24 }, // توضیحات مدیر
      { wch: 18 }, // ثبت‌کننده
      { wch: 18 }, // مدیر تاییدکننده
      { wch: 16 }, // تاریخ تایید
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'درخواست‌های خرید');

    const dateStr = getCurrentPersianDate().replace(/\//g, '-');
    const fileName = `درخواست_های_خرید_کارخانه_توس_پیوند_${dateStr}.xlsx`;
    XLSX.writeFile(workbook, fileName);

    logAuditEvent({
      action: 'FINANCE_UPDATE',
      actionTitle: 'خروجی فایل اکسل درخواست‌های خرید (SheetJS)',
      actorName: currentUser?.name || (currentRole === 'FINANCE' ? 'واحد حسابداری و مالی' : 'کاربر سامانه'),
      actorUsername: currentUser?.username || 'finance',
      actorRole: currentRole,
      actorDepartment: 'مدیریت مالی و حسابداری',
      details: `دانلود فایل اکسل ${fileName} حاوی ${toPersianDigits(filtered.length)} درخواست خرید مطابق فیلترهای جاری کاربر`,
      severity: 'INFO',
    });

    setExportSuccessMessage(`فایل اکسل با موفقیت دانلود شد (${toPersianDigits(filtered.length)} رکورد)`);
    setTimeout(() => setExportSuccessMessage(null), 4000);
  };

  const statusBadges: Record<
    RequestStatus,
    { label: string; bg: string; text: string; icon: React.ReactNode }
  > = {
    SUBMITTED_BY_WAREHOUSE: {
      label: 'مرحله ۱: در انتظار تایید مدیر کارخانه',
      bg: 'bg-amber-50 border-amber-200',
      text: 'text-amber-800',
      icon: <Clock className="w-3.5 h-3.5 text-amber-600" />,
    },
    REJECTED_BY_MANAGER: {
      label: 'عدم تایید مدیر کارخانه',
      bg: 'bg-rose-50 border-rose-200',
      text: 'text-rose-800',
      icon: <XCircle className="w-3.5 h-3.5 text-rose-600" />,
    },
    APPROVED_BY_MANAGER: {
      label: 'مرحله ۲: تایید مدیر / در انتظار ثبت مالی و خرید',
      bg: 'bg-blue-50 border-blue-200',
      text: 'text-blue-800',
      icon: <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />,
    },
    FINANCE_COMPLETED: {
      label: 'مرحله ۳: ثبت مالی تکمیل / آماده در صورت‌جلسه',
      bg: 'bg-emerald-50 border-emerald-200',
      text: 'text-emerald-800',
      icon: <CreditCard className="w-3.5 h-3.5 text-emerald-600" />,
    },
    SENT_TO_TEHRAN: {
      label: 'مرحله ۴: ارسال شده به دفتر تهران',
      bg: 'bg-indigo-50 border-indigo-200',
      text: 'text-indigo-800',
      icon: <FileText className="w-3.5 h-3.5 text-indigo-600" />,
    },
  };

  return (
    <div className="space-y-4">
      {/* Search & Advanced Filters Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        {/* Row 1: Primary Search + Quick Department, Urgency, Tracking Code Prefix + Export to Excel */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          {/* General Search Input */}
          <div className="relative flex-1 min-w-[220px]">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="جستجوی سریع در نام کالا، کد پیگیری، تامین‌کننده، واحد..."
              className="w-full text-xs border border-slate-300 rounded-lg pr-9 pl-8 py-2.5 bg-slate-50/50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3 pointer-events-none" />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                title="پاک کردن متن جستجو"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Filter: Department (واحد متقاضی) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <Building className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              title="فیلتر بر اساس واحد متقاضی کارخانه"
            >
              <option value="ALL">همه ۱۱ واحد کارخانه</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>

          {/* Quick Filter: Urgency Level (سطح فوریت) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <select
              value={selectedUrgency}
              onChange={(e) => setSelectedUrgency(e.target.value as any)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              title="فیلتر بر اساس سطح فوریت"
            >
              <option value="ALL">همه فوریت‌ها</option>
              <option value="EMERGENCY">اضطراری (خطر توقف خط)</option>
              <option value="HIGH">اولویت بالا (نزدیک به توقف)</option>
              <option value="MEDIUM">متوسط (برنامه‌ریزی)</option>
              <option value="LOW">عادی / معمول</option>
            </select>
          </div>

          {/* Quick Filter: Tracking Code Prefix (پیش‌وند کد پیگیری) */}
          <div className="relative flex items-center shrink-0 w-36 sm:w-44">
            <Hash className="w-3.5 h-3.5 text-indigo-600 absolute right-2.5 pointer-events-none" />
            <input
              type="text"
              value={trackingCodePrefix}
              onChange={(e) => setTrackingCodePrefix(e.target.value)}
              placeholder="پیش‌وند کد: PR-1403"
              className="w-full text-xs font-mono border border-slate-300 rounded-lg pr-8 pl-7 py-2 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold placeholder:font-sans placeholder:text-slate-400"
              title="فیلتر بر اساس پیش‌وند کد پیگیری (مثال: PR-1403 یا PR-)"
            />
            {trackingCodePrefix && (
              <button
                onClick={() => setTrackingCodePrefix('')}
                className="absolute left-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                title="پاک کردن پیش‌وند"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter: Status Dropdown Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value as any)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-slate-50 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
              title="فیلتر بر اساس وضعیت فرآیند"
            >
              <option value="ALL">همه وضعیت‌ها</option>
              <option value="SUBMITTED_BY_WAREHOUSE">در انتظار تایید مدیر</option>
              <option value="APPROVED_BY_MANAGER">تایید مدیر / در انتظار مالی</option>
              <option value="FINANCE_COMPLETED">ثبت مالی تکمیل شده</option>
              <option value="SENT_TO_TEHRAN">ارسال شده به دفتر تهران</option>
              <option value="REJECTED_BY_MANAGER">عدم تایید مدیر</option>
            </select>
          </div>

          {/* Action: Export to Excel Button (SheetJS) */}
          <button
            type="button"
            onClick={handleExportToExcel}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition shadow-xs whitespace-nowrap shrink-0 cursor-pointer border ${
              isFinancialUser
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 ring-1 ring-emerald-500/30'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
            }`}
            title="دانلود جدول جاری درخواست‌ها در قالب فایل استاندارد مایکروسافت اکسل (.xlsx) با کتابخانه SheetJS"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
            <span>خروجی اکسل (XLSX)</span>
            {isFinancialUser && (
              <span className="text-[10px] bg-emerald-800/80 text-emerald-200 px-1.5 py-0.2 rounded font-mono">
                امور مالی
              </span>
            )}
          </button>

          {/* Advanced Filter Toggle Button */}
          <button
            type="button"
            onClick={() => setShowAdvancedPanel(!showAdvancedPanel)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 border cursor-pointer ${
              showAdvancedPanel || hasActiveFilters
                ? 'bg-indigo-50 text-indigo-700 border-indigo-300 shadow-xs'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>فیلتر پیشرفته</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-indigo-600 inline-block" />
            )}
          </button>

          {/* Sort By */}
          <div className="flex items-center gap-1.5 shrink-0">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="text-xs border border-slate-300 rounded-lg px-2.5 py-2 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
            >
              <option value="PRIORITY_DESC">بیشترین اولویت خرید</option>
              <option value="DATE_DESC">جدیدترین تاریخ</option>
              <option value="AMOUNT_DESC">بیشترین مبلغ ریالی</option>
            </select>
          </div>
        </div>

        {/* Row 1.5: Quick Tracking Code Prefix Suggestions Chips */}
        <div className="flex items-center gap-2 pt-1 text-[11px] flex-wrap">
          <span className="text-slate-500 font-medium">پیش‌وندهای پرکاربرد کد پیگیری:</span>
          {commonPrefixes.map((pfx) => (
            <button
              key={pfx}
              type="button"
              onClick={() => setTrackingCodePrefix(trackingCodePrefix === pfx ? '' : pfx)}
              className={`px-2 py-0.5 rounded font-mono transition text-[11px] cursor-pointer border ${
                trackingCodePrefix === pfx
                  ? 'bg-indigo-600 text-white border-indigo-700 font-bold shadow-2xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200'
              }`}
            >
              {pfx}*
            </button>
          ))}
          {trackingCodePrefix && (
            <button
              type="button"
              onClick={() => setTrackingCodePrefix('')}
              className="text-[11px] text-rose-600 hover:underline cursor-pointer mr-1"
            >
              حذف پیش‌وند
            </button>
          )}
        </div>

        {/* Export Success Notification Banner */}
        {exportSuccessMessage && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-800 text-xs font-semibold flex items-center justify-between animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{exportSuccessMessage}</span>
            </div>
            <span className="text-[10px] text-emerald-600 font-mono">XLSX Exported</span>
          </div>
        )}

        {/* Row 2: Advanced Filter Multi-Criteria Panel (Expanded) */}
        {showAdvancedPanel && (
          <div className="p-3.5 bg-slate-50/90 rounded-xl border border-slate-200/90 space-y-3 animate-in fade-in">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {/* Filter: Goods / Item Name */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Package className="w-3 h-3 text-emerald-600" />
                  <span>جستجوی نام کالا یا قطعه:</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={searchItemName}
                    onChange={(e) => setSearchItemName(e.target.value)}
                    placeholder="مثال: بلبرینگ، شیر هیدرولیک..."
                    className="w-full text-xs border border-slate-300 rounded-lg pr-3 pl-7 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  {searchItemName && (
                    <button
                      onClick={() => setSearchItemName('')}
                      className="absolute left-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Filter: Priority Rank */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Scale className="w-3 h-3 text-amber-600" />
                  <span>رتبه اولویت خرید:</span>
                </label>
                <select
                  value={selectedPriorityRank}
                  onChange={(e) => setSelectedPriorityRank(e.target.value)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  <option value="ALL">همه رتبه‌های اولویت</option>
                  <option value="A_CRITICAL">رتبه A (بحرانی - توقف خط)</option>
                  <option value="B_HIGH">رتبه B (اولویت بالا)</option>
                  <option value="C_MEDIUM">رتبه C (متوسط)</option>
                  <option value="D_ROUTINE">رتبه D (عادی)</option>
                </select>
              </div>

              {/* Filter: Cash Source */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-emerald-600" />
                  <span>محل تامین اعتبار:</span>
                </label>
                <select
                  value={selectedCashSource}
                  onChange={(e) => setSelectedCashSource(e.target.value as any)}
                  className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                >
                  <option value="ALL">همه منابع پرداخت</option>
                  <option value="PETTY_CASH">فقط تنخواه گردان کارخانه</option>
                  <option value="TEHRAN">مستقیم دفتر مرکزی تهران / چک</option>
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/80 text-[11px]">
                <span className="text-slate-600 font-medium">
                  فیلترهای فعال اعمال شده است.
                </span>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 rounded-lg font-bold transition cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>پاک کردن تمام فیلترها</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Source filter tabs & Count Indicator */}
        <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">منبع پرداخت:</span>
            <button
              onClick={() => setSelectedCashSource('ALL')}
              className={`px-2.5 py-1 rounded text-[11px] transition cursor-pointer ${
                selectedCashSource === 'ALL'
                  ? 'bg-slate-800 text-white font-bold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              همه
            </button>
            <button
              onClick={() => setSelectedCashSource('PETTY_CASH')}
              className={`px-2.5 py-1 rounded text-[11px] transition cursor-pointer ${
                selectedCashSource === 'PETTY_CASH'
                  ? 'bg-emerald-700 text-white font-bold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              فقط تنخواه کارخانه
            </button>
            <button
              onClick={() => setSelectedCashSource('TEHRAN')}
              className={`px-2.5 py-1 rounded text-[11px] transition cursor-pointer ${
                selectedCashSource === 'TEHRAN'
                  ? 'bg-indigo-700 text-white font-bold'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              مستقیم تهران / چک صیادی
            </button>
          </div>

          <div className="flex items-center gap-2">
            {hasActiveFilters && (
              <button
                onClick={resetAllFilters}
                className="text-[11px] text-rose-600 hover:text-rose-800 font-semibold underline cursor-pointer"
              >
                حذف فیلترها
              </button>
            )}
            <span className="text-slate-500 text-[11px] font-semibold bg-slate-100 px-2 py-0.5 rounded">
              نمایش {toPersianDigits(filtered.length)} از {toPersianDigits(requests.length)} درخواست
            </span>
          </div>
        </div>
      </div>

      {/* Workflow Stage Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
        <button
          onClick={() => setSelectedFilter('ALL')}
          className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap shrink-0 border ${
            selectedFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          همه درخواست‌ها ({toPersianDigits(requests.length)})
        </button>

        <button
          onClick={() => setSelectedFilter('SUBMITTED_BY_WAREHOUSE')}
          className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap shrink-0 border ${
            selectedFilter === 'SUBMITTED_BY_WAREHOUSE'
              ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
              : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
          }`}
        >
          در انتظار تایید مدیر کارخانه ({toPersianDigits(requests.filter((r) => r.status === 'SUBMITTED_BY_WAREHOUSE').length)})
        </button>

        <button
          onClick={() => setSelectedFilter('APPROVED_BY_MANAGER')}
          className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap shrink-0 border ${
            selectedFilter === 'APPROVED_BY_MANAGER'
              ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
              : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50'
          }`}
        >
          در انتظار ثبت مالی و خرید ({toPersianDigits(requests.filter((r) => r.status === 'APPROVED_BY_MANAGER').length)})
        </button>

        <button
          onClick={() => setSelectedFilter('FINANCE_COMPLETED')}
          className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap shrink-0 border ${
            selectedFilter === 'FINANCE_COMPLETED'
              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
              : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
          }`}
        >
          تکمیل شده مالی / آماده صورت‌جلسه ({toPersianDigits(requests.filter((r) => r.status === 'FINANCE_COMPLETED').length)})
        </button>

        <button
          onClick={() => setSelectedFilter('SENT_TO_TEHRAN')}
          className={`px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap shrink-0 border ${
            selectedFilter === 'SENT_TO_TEHRAN'
              ? 'bg-indigo-700 text-white border-indigo-700 shadow-sm'
              : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-50'
          }`}
        >
          ارسال شده به دفتر تهران ({toPersianDigits(requests.filter((r) => r.status === 'SENT_TO_TEHRAN').length)})
        </button>
      </div>

      {/* Main Request Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center border border-slate-200">
            <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h4 className="font-bold text-slate-700 text-sm">درخواستی با این مشخصات یافت نشد</h4>
            <p className="text-xs text-slate-500 mt-1">
              می‌توانید فیلترها را تغییر داده یا درخواست جدیدی ثبت نمایید.
            </p>
          </div>
        ) : (
          filtered.map((req) => {
            const statusConfig = statusBadges[req.status];
            const isRankA = req.financeDetails.priorityRank === 'A_CRITICAL' || req.urgency === 'EMERGENCY';
            const isRankB = req.financeDetails.priorityRank === 'B_HIGH' || req.urgency === 'HIGH';

            return (
              <div
                key={req.id}
                className={`bg-white rounded-xl border p-4 shadow-sm hover:shadow-md transition space-y-3 ${
                  isRankA ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                }`}
              >
                {/* Header row: Status, tracking code, Priority Rank Badge */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                      {req.trackingCode}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full border font-medium ${statusConfig.bg} ${statusConfig.text}`}>
                      {statusConfig.icon}
                      <span>{statusConfig.label}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Multi-Factor Priority Badge */}
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full border font-bold flex items-center gap-1 ${
                        isRankA
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : isRankB
                          ? 'bg-amber-100 text-amber-800 border-amber-300'
                          : 'bg-blue-100 text-blue-800 border-blue-200'
                      }`}
                    >
                      <Scale className="w-3 h-3" />
                      <span>
                        {isRankA
                          ? 'رتبه A (بحرانی - توقف خط)'
                          : isRankB
                          ? 'رتبه B (اولویت بالا)'
                          : 'رتبه C (عادی)'}
                      </span>
                      {req.financeDetails.priorityScore && (
                        <span className="font-mono text-[10px] mr-1">
                          ({toPersianDigits(req.financeDetails.priorityScore)})
                        </span>
                      )}
                    </span>

                    <span className="text-xs text-slate-400 font-medium">
                      درخواست: {req.requestedDate}
                    </span>
                  </div>
                </div>

                {/* Main Info */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm md:text-base font-bold text-slate-900">{req.title}</h3>
                    <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                      <span>محل مصرف: <strong>{req.department}</strong></span>
                      <span>·</span>
                      <span>دسته‌بندی: <strong>{req.category}</strong></span>
                      <span>·</span>
                      <span>مقدار درخواستی: <strong>{toPersianDigits(req.requestedQty)} {req.unit}</strong></span>
                      <span>·</span>
                      <span className="text-indigo-900">ثبت‌کننده: <strong>{req.registeredBy || 'آقای ترابی'}</strong></span>
                      {req.estimatedPriceTomans && (
                        <>
                          <span>·</span>
                          <span className="text-blue-700">برآورد: <strong className="font-mono">{formatPriceTomans(req.estimatedPriceTomans)}</strong></span>
                        </>
                      )}
                    </p>
                  </div>

                  {/* Financial snapshot if completed */}
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 min-w-[220px] text-xs space-y-1">
                    {req.financeDetails.completed ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500">فاکتور نهایی:</span>
                          <span className="font-bold text-slate-900 font-mono text-xs">
                            {formatPriceTomans(req.financeDetails.totalPrice)}
                          </span>
                        </div>
                        {req.estimatedPriceTomans && (
                          <div className="flex items-center justify-between text-[11px] pt-0.5 border-t border-slate-200/60">
                            <span className="text-slate-500">انحراف برآورد:</span>
                            {(() => {
                              const varTomans = (req.financeDetails.totalPrice || 0) - req.estimatedPriceTomans;
                              const varPct = Math.round((varTomans / req.estimatedPriceTomans) * 100);
                              return (
                                <span className={`font-mono font-bold ${varTomans > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                                  {varTomans > 0 ? '+' : ''}{toPersianDigits(varPct)}٪ ({varTomans > 0 ? '+' : ''}{toPersianDigits(Math.round(varTomans / 1000000))} م)
                                </span>
                              );
                            })()}
                          </div>
                        )}
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">تامین‌کننده:</span>
                          <span className="font-semibold text-slate-700 truncate max-w-[120px]">
                            {req.financeDetails.supplierName}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5 border-t border-slate-200">
                          <span>منبع وجه:</span>
                          <span className="font-semibold text-slate-700">
                            {req.financeDetails.isPettyCash ? 'تنخواه کارخانه' : 'مستقیم تهران'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="text-[11px] text-slate-500 italic py-1 text-center">
                        {req.status === 'SUBMITTED_BY_WAREHOUSE'
                          ? 'در انتظار تایید اولویت توسط مدیر'
                          : 'در حال استعلام و خرید توسط واحد مالی'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Technical / Impact tags */}
                {req.financeDetails.productionImpact && (
                  <div className="flex items-center gap-3 text-[11px] text-slate-600 bg-slate-50/70 p-2 rounded-lg">
                    <span>
                      تاثیر بر خط:{' '}
                      <strong className="text-slate-800">
                        {req.financeDetails.productionImpact === 'FULL_STOP'
                          ? 'توقف کامل خط تولید'
                          : req.financeDetails.productionImpact === 'NEXT_SHIFT_RISK'
                          ? 'خطر توقف شیفت بعدی'
                          : 'افت راندمان'}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      جریمه قرارداد:{' '}
                      <strong className="text-slate-800">
                        {req.financeDetails.penaltyContractRisk === 'HEAVY_PENALTY'
                          ? 'جریمه سنگین دارد'
                          : 'ندارد'}
                      </strong>
                    </span>
                    {req.financeDetails.duePaymentDate && (
                      <>
                        <span>·</span>
                        <span>
                          سررسید پرداخت:{' '}
                          <strong className="text-indigo-900 font-mono">
                            {req.financeDetails.duePaymentDate}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                )}

                {/* Warehouse & Manager Notes */}
                {(req.warehouseNotes || req.managerApproval.notes) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs pt-1">
                    {req.warehouseNotes && (
                      <div className="bg-amber-50/50 p-2 rounded text-slate-700">
                        <span className="font-bold text-slate-800">توضیحات انبار: </span>
                        <span>{req.warehouseNotes}</span>
                      </div>
                    )}
                    {req.managerApproval.notes && (
                      <div className="bg-blue-50/50 p-2 rounded text-slate-700">
                        <span className="font-bold text-blue-900">دستور مدیر کارخانه: </span>
                        <span>{req.managerApproval.notes}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Workflow Actions */}
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <User className="w-3.5 h-3.5" />
                    <span>ثبت انبار: {req.registeredBy}</span>

                    {req.warehouseApproval?.signed && (
                      <span className="flex items-center gap-1.5 text-amber-700 font-medium">
                        <span>·</span>
                        <span>امضای انبار: {req.warehouseApproval.signerName}</span>
                        {req.warehouseApproval.signatureDataUrl && (
                          <img
                            src={req.warehouseApproval.signatureDataUrl}
                            alt="امضای سرپرست انبار"
                            className="h-6 w-16 object-contain border border-amber-200 rounded bg-white"
                          />
                        )}
                      </span>
                    )}

                    {req.managerApproval.approved && (
                      <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                        <span>·</span>
                        <span>امضای مدیر: {req.managerApproval.managerName}</span>
                        {req.managerApproval.signatureDataUrl && (
                          <img
                            src={req.managerApproval.signatureDataUrl}
                            alt="امضای مدیر کارخانه"
                            className="h-6 w-16 object-contain border border-emerald-200 rounded bg-white"
                          />
                        )}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Action 1: Manager button */}
                    {req.status === 'SUBMITTED_BY_WAREHOUSE' && (
                      permissions.canManagerApprove ? (
                        <button
                          onClick={() => onOpenManagerModal(req)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold shadow-sm transition"
                        >
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <span>بررسی و امضای الکترونیکی مدیر کارخانه</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-semibold">
                          در انتظار تایید مدیر کارخانه
                        </span>
                      )
                    )}

                    {/* Action 2: Finance completion button */}
                    {req.status === 'APPROVED_BY_MANAGER' && (
                      permissions.canFinanceComplete ? (
                        <button
                          onClick={() => onOpenFinanceModal(req)}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shadow-sm transition"
                        >
                          <CreditCard className="w-4 h-4 text-emerald-200" />
                          <span>ثبت مالی، تاثیر بر تولید و محاسبه اولویت</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg font-semibold">
                          در کارتابل امور مالی
                        </span>
                      )
                    )}

                    {/* Action 3: View in Minutes */}
                    {(req.status === 'FINANCE_COMPLETED' || req.status === 'SENT_TO_TEHRAN') && (
                      <button
                        onClick={() => onViewInMinutes(req)}
                        className="flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition"
                      >
                        <Eye className="w-4 h-4" />
                        <span>مشاهده در صورت‌جلسه رسمی تهران</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

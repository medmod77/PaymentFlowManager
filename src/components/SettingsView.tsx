import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Save,
  Download,
  Upload,
  RotateCcw,
  Building,
  Wallet,
  Users,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  Scale,
  Sliders,
  Sparkles,
  Layers,
  Clock,
  ShieldAlert,
  Flame,
  Warehouse as WarehouseIcon,
  Award,
  Plus,
  RefreshCw,
  Calculator,
  Image as ImageIcon,
  UserPlus,
  Trash2,
  ShieldCheck,
  CheckSquare,
  Square,
  Key,
  Lock,
  Eye,
  EyeOff,
  History,
  Search,
  Filter as FilterIcon,
  FileSpreadsheet,
  Activity,
  FileCheck,
  CreditCard,
} from 'lucide-react';
import {
  FactorySettings,
  PriorityScoringConfig,
  FACTORY_DEPARTMENTS,
  FactoryDepartment,
  ProductionImpact,
  PenaltyContractRisk,
  RequestUrgency,
  PriorityRank,
  AppUser,
  UserRole,
  UserPermissions,
  AuditLogEntry,
  AuditActionType,
  HistoricalConsumptionRecord,
} from '../types';
import {
  formatPriceTomans,
  toPersianDigits,
  formatNumberWithCommas,
} from '../utils/persianDate';
import { defaultPriorityConfig, calculatePriorityScore } from '../utils/priorityScorer';
import {
  exportSystemBackup,
  importSystemBackup,
  defaultUsers,
  getStoredAuditLogs,
  clearAuditLogs,
  createUser,
  updateUser,
  deleteUser,
  subscribeToData,
  getStoredSettings,
} from '../utils/storage';

interface SettingsViewProps {
  settings: FactorySettings;
  onSaveSettings: (settings: FactorySettings) => void;
  onRestoreBackup: () => void;
  onResetData: () => void;
  onRecalculateRequests?: (newConfig: PriorityScoringConfig) => void;
}

type SettingsSubTab =
  | 'PRIORITY_FORMULA'
  | 'PETTY_CASH'
  | 'SIGNATURES'
  | 'WAREHOUSE_ITEMS'
  | 'USERS'
  | 'AUDIT_LOGS'
  | 'BACKUP';

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  onRestoreBackup,
  onResetData,
  onRecalculateRequests,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsSubTab>('PRIORITY_FORMULA');
  const [formData, setFormData] = useState<FactorySettings>({
    ...settings,
    priorityConfig: {
      ...defaultPriorityConfig,
      ...(settings.priorityConfig || {}),
    },
  });

  // Keep the accounts table in step with changes made by other administrators.
  useEffect(() => {
    const unsub = subscribeToData(() => {
      setFormData((prev) => ({ ...prev, users: getStoredSettings().users }));
      setAuditLogs(getStoredAuditLogs());
    });
    return unsub;
  }, []);
  const [isSaved, setIsSaved] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [recalculateMessage, setRecalculateMessage] = useState<string | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => getStoredAuditLogs());
  const [userMessage, setUserMessage] = useState<string | null>(null);
  const [auditFilterAction, setAuditFilterAction] = useState<string>('ALL');
  const [auditFilterUser, setAuditFilterUser] = useState<string>('ALL');
  const [auditSearchTerm, setAuditSearchTerm] = useState<string>('');

  // Simulator test inputs
  const [simProduction, setSimProduction] = useState<ProductionImpact>('FULL_STOP');
  const [simPenalty, setSimPenalty] = useState<PenaltyContractRisk>('HEAVY_PENALTY');
  const [simUrgency, setSimUrgency] = useState<RequestUrgency>('EMERGENCY');
  const [simLeadTime, setSimLeadTime] = useState<number>(1);
  const [simPaymentMethod, setSimPaymentMethod] = useState('حواله ساتنا/پایا');
  const [simSoleSupplier, setSimSoleSupplier] = useState(true);
  const [simCriticalPart, setSimCriticalPart] = useState(true);
  const [simCashDiscount, setSimCashDiscount] = useState(true);
  const [simPriceHike, setSimPriceHike] = useState(false);
  const [simDue48h, setSimDue48h] = useState(true);

  // Live simulation calculation using current form's priorityConfig
  const simResult = calculatePriorityScore(
    {
      productionImpact: simProduction,
      penaltyRisk: simPenalty,
      urgency: simUrgency,
      leadTimeDays: simLeadTime,
      paymentMethod: simPaymentMethod,
      isSoleSupplier: simSoleSupplier,
      isCriticalSparePart: simCriticalPart,
      hasCashDiscount: simCashDiscount,
      priceHikeRisk: simPriceHike,
      isDueWithin48h: simDue48h,
    },
    formData.priorityConfig
  );

  const handlePriorityConfigChange = (
    key: keyof PriorityScoringConfig,
    value: number
  ) => {
    setFormData((prev) => ({
      ...prev,
      priorityConfig: {
        ...prev.priorityConfig,
        [key]: Math.max(0, value),
      },
    }));
  };

  const handleResetPriorityToDefaults = () => {
    setFormData((prev) => ({
      ...prev,
      priorityConfig: { ...defaultPriorityConfig },
    }));
  };

  // Signature photo upload handler
  const handleSignatureUpload = (
    field: 'managerSignatureUrl' | 'financeManagerSignatureUrl' | 'warehouseManagerSignatureUrl',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      setFormData((prev) => ({
        ...prev,
        [field]: dataUrl,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleClearSignature = (
    field: 'managerSignatureUrl' | 'financeManagerSignatureUrl' | 'warehouseManagerSignatureUrl'
  ) => {
    setFormData((prev) => ({
      ...prev,
      [field]: undefined,
    }));
  };

  // User Management state & actions
  const [newUserName, setNewUserName] = useState('');
  const [newUserUsername, setNewUserUsername] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('123');
  const [newUserNotes, setNewUserNotes] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('WAREHOUSE');
  const [newUserTitle, setNewUserTitle] = useState('');
  const [newUserDept, setNewUserDept] = useState<FactoryDepartment>(FACTORY_DEPARTMENTS[0]);
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [editingPasswordUserId, setEditingPasswordUserId] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [newUserPerms, setNewUserPerms] = useState<UserPermissions>({
    canRegisterPurchase: true,
    canFinanceComplete: false,
    canManagerApprove: false,
    canCashRequisition: false,
    canMeetingMinutes: false,
    canAccessAnalytics: true,
    canAccessSettings: false,
  });

  const showUserMessage = (msg: string) => {
    setUserMessage(msg);
    setTimeout(() => setUserMessage(null), 4000);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserName.trim() || !newUserUsername.trim()) return;
    try {
      await createUser({
        id: `user-${Date.now()}`,
        name: newUserName.trim(),
        username: newUserUsername.trim().toLowerCase(),
        password: newUserPassword.trim() || '123',
        role: newUserRole,
        title: newUserTitle.trim() || 'کارشناس واحد سازمانی',
        department: newUserDept,
        notes: newUserNotes.trim() || undefined,
        avatarBg:
          newUserRole === 'MANAGER'
            ? 'bg-indigo-600'
            : newUserRole === 'FINANCE'
            ? 'bg-emerald-600'
            : 'bg-amber-600',
        permissions: { ...newUserPerms },
      });
      setNewUserName('');
      setNewUserUsername('');
      setNewUserPassword('123');
      setNewUserNotes('');
      setNewUserTitle('');
      showUserMessage('کاربر جدید با موفقیت ایجاد شد.');
    } catch (err: any) {
      showUserMessage(err?.message || 'ایجاد کاربر ناموفق بود.');
    }
  };

  const handleUpdateUserPassword = async (userId: string, newPass: string) => {
    if (!newPass.trim()) return;
    try {
      await updateUser(userId, { password: newPass.trim() });
      showUserMessage('رمز عبور کاربر تغییر یافت.');
    } catch (err: any) {
      showUserMessage(err?.message || 'تغییر رمز ناموفق بود.');
    }
    setEditingPasswordUserId(null);
    setTempPassword('');
  };

  const handleDeleteUser = async (userId: string) => {
    if (userId === 'user-admin') return; // Cannot delete primary admin
    try {
      await deleteUser(userId);
      showUserMessage('کاربر حذف شد.');
    } catch (err: any) {
      showUserMessage(err?.message || 'حذف کاربر ناموفق بود.');
    }
  };

  const handleToggleUserPermission = async (
    userId: string,
    permKey: keyof UserPermissions
  ) => {
    const target = (formData.users || []).find((u) => u.id === userId);
    if (!target) return;
    try {
      await updateUser(userId, {
        permissions: { ...target.permissions, [permKey]: !target.permissions[permKey] },
      });
    } catch (err: any) {
      showUserMessage(err?.message || 'تغییر دسترسی ناموفق بود.');
    }
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    onSaveSettings(formData);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3500);
  };

  const handleApplyToAllRequests = () => {
    handleSave();
    if (onRecalculateRequests) {
      onRecalculateRequests(formData.priorityConfig);
      setRecalculateMessage('امتیاز و رتبه تمامی خریدهای ثبت شده بر اساس ضرایب جدید بازمحاسبه گردید.');
      setTimeout(() => setRecalculateMessage(null), 4000);
    }
  };

  const handleDownloadBackup = () => {
    const jsonStr = exportSystemBackup();
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `پشتیبان_سامانه_تدارکات_کارخانه_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const success = importSystemBackup(content);
      if (success) {
        setImportStatus('اطلاعات پشتیبان با موفقیت بازیابی شد.');
        onRestoreBackup();
      } else {
        setImportStatus('خطا در خواندن فایل پشتیبان. فرمت نامعتبر است.');
      }
      setTimeout(() => setImportStatus(null), 4000);
    };
    reader.readAsText(file);
  };

  const handleRefreshAuditLogs = () => {
    setAuditLogs(getStoredAuditLogs());
  };

  const handleClearAllAuditLogs = () => {
    clearAuditLogs();
    setAuditLogs([]);
  };

  const filteredAuditLogs = auditLogs.filter((entry) => {
    if (auditFilterAction !== 'ALL') {
      if (auditFilterAction === 'LOGIN_ALL') {
        if (entry.action !== 'LOGIN' && entry.action !== 'LOGOUT') return false;
      } else if (entry.action !== auditFilterAction) {
        return false;
      }
    }
    if (auditFilterUser !== 'ALL' && entry.actorUsername !== auditFilterUser) {
      return false;
    }
    if (auditSearchTerm.trim()) {
      const q = auditSearchTerm.toLowerCase();
      const matchTitle = entry.actionTitle.toLowerCase().includes(q);
      const matchActor = entry.actorName.toLowerCase().includes(q);
      const matchDetails = entry.details.toLowerCase().includes(q);
      const matchTarget = entry.targetTitle?.toLowerCase().includes(q) || false;
      if (!matchTitle && !matchActor && !matchDetails && !matchTarget) return false;
    }
    return true;
  });

  const handleExportAuditLogsCsv = () => {
    const headers = ['ردیف', 'تاریخ و ساعت', 'نوع اقدام', 'کاربر عامل', 'نام کاربری', 'نقش سازمانی', 'عنوان هدف/کالا', 'شرح و جزییات رویداد'];
    const rows = filteredAuditLogs.map((log, idx) => [
      toPersianDigits(idx + 1),
      log.persianDate,
      log.actionTitle,
      log.actorName,
      log.actorUsername,
      log.actorRole,
      log.targetTitle || '-',
      (log.details || '').replace(/"/g, '""'),
    ]);
    const csvContent =
      '\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `سوابق_امنیتی_کارخانه_توس_پیوند_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Sliders className="w-4 h-4" />
            </div>
            <h2 className="text-base md:text-lg font-extrabold text-slate-900">
              مرکز تنظیمات سامانه و متغیرهای اولویت‌بندی
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            پیکربندی کامل فرمول و ضرایب اولویت‌بندی، سقف تنخواه کارخانه، امضاهای الکترونیکی، مدیریت کاربران و فایل‌های پشتیبان
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSaved && (
            <span className="flex items-center gap-1.5 text-xs bg-emerald-100 text-emerald-800 px-3 py-1.5 rounded-lg font-bold animate-in fade-in">
              <CheckCircle2 className="w-4 h-4" />
              <span>تنظیمات ذخیره شد</span>
            </span>
          )}
          <button
            type="button"
            onClick={() => handleSave()}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs shadow-xs transition"
          >
            <Save className="w-4 h-4" />
            <span>ذخیره تغییرات</span>
          </button>
        </div>
      </div>

      {recalculateMessage && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 p-3 rounded-xl text-xs font-bold flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{recalculateMessage}</span>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        <button
          onClick={() => setActiveTab('PRIORITY_FORMULA')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'PRIORITY_FORMULA'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Scale className="w-4 h-4" />
          <span>فرمول و ضرایب اولویت‌بندی خریدها</span>
        </button>

        <button
          onClick={() => setActiveTab('PETTY_CASH')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'PETTY_CASH'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>سقف تنخواه و هشدارهای مالی</span>
        </button>

        <button
          onClick={() => setActiveTab('SIGNATURES')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'SIGNATURES'
              ? 'bg-blue-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ImageIcon className="w-4 h-4" />
          <span>مشخصات کارخانه و عکس امضاهای الکترونیکی</span>
        </button>

        <button
          onClick={() => setActiveTab('WAREHOUSE_ITEMS')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'WAREHOUSE_ITEMS'
              ? 'bg-amber-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <WarehouseIcon className="w-4 h-4" />
          <span>اقلام انبار و نقطه سفارش</span>
        </button>

        <button
          onClick={() => setActiveTab('USERS')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'USERS'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>مدیریت کاربران و دسترسی‌ها</span>
        </button>

        <button
          onClick={() => {
            setAuditLogs(getStoredAuditLogs());
            setActiveTab('AUDIT_LOGS');
          }}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'AUDIT_LOGS'
              ? 'bg-rose-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>لاگ‌های امنیتی و ردگیری اقدامات (Audit Logs)</span>
        </button>

        <button
          onClick={() => setActiveTab('BACKUP')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition ${
            activeTab === 'BACKUP'
              ? 'bg-purple-700 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileJson className="w-4 h-4" />
          <span>پشتیبان‌گیری و بازیابی اطلاعات</span>
        </button>
      </div>

      {/* TAB 1: Multi-Parameter Priority Scoring Formula */}
      {activeTab === 'PRIORITY_FORMULA' && (
        <div className="space-y-6">
          {/* Explanation Box */}
          <div className="bg-gradient-to-r from-indigo-900 to-slate-900 text-white rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-300" />
                <h3 className="font-extrabold text-sm md:text-base">
                  سیستم ماتریس اولویت‌بندی چندشاخصه کارخانه (MCDA Scoring Engine)
                </h3>
              </div>
              <button
                type="button"
                onClick={handleResetPriorityToDefaults}
                className="text-[11px] bg-white/10 hover:bg-white/20 text-indigo-100 px-3 py-1 rounded-lg flex items-center gap-1 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازنشانی به مقادیر پیش‌فرض استاندارد</span>
              </button>
            </div>
            <p className="text-xs text-indigo-100 leading-relaxed max-w-4xl">
              این بخش امکان شخصی‌سازی دقیق ضرایب امتیازدهی خریدها را فراهم می‌کند. امتیاز نهایی هر خرید بین ۰ تا ۱۰۰ محاسبه شده و بر اساس آستانه‌های تعیین شده، در یکی از رتبه‌های چهارگانه A (بحرانی)، B (بالا)، C (متوسط) یا D (عادی) قرار می‌گیرد.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Parameters Control Form (2 Columns) */}
            <div className="lg:col-span-2 space-y-6">
              {/* Group 1: Production Impact */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <h4 className="font-bold text-xs md:text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Flame className="w-4 h-4 text-rose-600" />
                  <span>۱. تاثیر بر توقف خط تولید (وزن کل: تا ۴۰ امتیاز)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-rose-50/50 border border-rose-200 rounded-lg space-y-1">
                    <label className="font-bold text-rose-950 block">توقف کامل خط تولید (Full Stop)</label>
                    <span className="text-[10px] text-slate-500 block">خط در حال حاضر خوابیده و محصول متوقف است</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="10"
                        max="50"
                        value={formData.priorityConfig.weightFullStop}
                        onChange={(e) => handlePriorityConfigChange('weightFullStop', Number(e.target.value))}
                        className="w-full accent-rose-600"
                      />
                      <span className="font-mono font-bold text-sm text-rose-700 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightFullStop)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-amber-50/50 border border-amber-200 rounded-lg space-y-1">
                    <label className="font-bold text-amber-950 block">ریسک توقف شیفت بعدی</label>
                    <span className="text-[10px] text-slate-500 block">خط فعلاً کار می‌کند اما کمتر از ۱۲ ساعت زمان مانده</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="5"
                        max="40"
                        value={formData.priorityConfig.weightNextShiftRisk}
                        onChange={(e) => handlePriorityConfigChange('weightNextShiftRisk', Number(e.target.value))}
                        className="w-full accent-amber-600"
                      />
                      <span className="font-mono font-bold text-sm text-amber-800 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightNextShiftRisk)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-blue-50/50 border border-blue-200 rounded-lg space-y-1">
                    <label className="font-bold text-blue-950 block">افت راندمان یا کیفیت محصول</label>
                    <span className="text-[10px] text-slate-500 block">کاهش سرعت خط یا افزایش ضایعات</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="25"
                        value={formData.priorityConfig.weightEfficiencyDrop}
                        onChange={(e) => handlePriorityConfigChange('weightEfficiencyDrop', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                      <span className="font-mono font-bold text-sm text-blue-800 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightEfficiencyDrop)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block">بدون تاثیر مستقیم بر خط تولید</label>
                    <span className="text-[10px] text-slate-500 block">اقلام مصرفی دوره‌ای یا اداری</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="10"
                        value={formData.priorityConfig.weightNoImpact}
                        onChange={(e) => handlePriorityConfigChange('weightNoImpact', Number(e.target.value))}
                        className="w-full accent-slate-600"
                      />
                      <span className="font-mono font-bold text-sm text-slate-800 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightNoImpact)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Group 2: Penalty and Contract Risk */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <h4 className="font-bold text-xs md:text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <ShieldAlert className="w-4 h-4 text-purple-600" />
                  <span>۲. امکان تعهد، جریمه دیرکرد و تعلیق قرارداد</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-purple-50/50 border border-purple-200 rounded-lg space-y-1">
                    <label className="font-bold text-purple-950 block">جریمه سنگین قراردادی / دموراژ</label>
                    <span className="text-[10px] text-slate-500 block">عدم تامین به خسارت حقوقی سنگین منجر می‌شود</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="5"
                        max="40"
                        value={formData.priorityConfig.weightHeavyPenalty}
                        onChange={(e) => handlePriorityConfigChange('weightHeavyPenalty', Number(e.target.value))}
                        className="w-full accent-purple-600"
                      />
                      <span className="font-mono font-bold text-sm text-purple-800 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightHeavyPenalty)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-lg space-y-1">
                    <label className="font-bold text-indigo-950 block">تاخیر در تعهد به مشتری</label>
                    <span className="text-[10px] text-slate-500 block">بدون جریمه مالی مستقیم، اما تاخیر در تحویل به مشتری</span>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="25"
                        value={formData.priorityConfig.weightProjectDelay}
                        onChange={(e) => handlePriorityConfigChange('weightProjectDelay', Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                      <span className="font-mono font-bold text-sm text-indigo-800 w-10 text-center">
                        {toPersianDigits(formData.priorityConfig.weightProjectDelay)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Group 3: Warehouse Urgency & Sole Supplier */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <h4 className="font-bold text-xs md:text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <span>۳. فوریت انبار، تامین‌کننده انحصاری و قطعه استراتژیک</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">فوریت بحرانی انبار</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="5"
                        max="25"
                        value={formData.priorityConfig.weightEmergencyUrgency}
                        onChange={(e) => handlePriorityConfigChange('weightEmergencyUrgency', Number(e.target.value))}
                        className="w-full accent-rose-600"
                      />
                      <span className="font-mono font-bold text-xs text-rose-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightEmergencyUrgency)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">تامین‌کننده انحصاری</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="20"
                        value={formData.priorityConfig.weightSoleSupplier}
                        onChange={(e) => handlePriorityConfigChange('weightSoleSupplier', Number(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                      <span className="font-mono font-bold text-xs text-indigo-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightSoleSupplier)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">قطعه استراتژیک ماشین‌آلات</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="20"
                        value={formData.priorityConfig.weightCriticalPart}
                        onChange={(e) => handlePriorityConfigChange('weightCriticalPart', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                      <span className="font-mono font-bold text-xs text-blue-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightCriticalPart)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">صرفه تخفیف نقدی</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="15"
                        value={formData.priorityConfig.weightCashDiscountAdvantage}
                        onChange={(e) => handlePriorityConfigChange('weightCashDiscountAdvantage', Number(e.target.value))}
                        className="w-full accent-emerald-600"
                      />
                      <span className="font-mono font-bold text-xs text-emerald-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightCashDiscountAdvantage)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">ریسک افزایش قیمت</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="15"
                        value={formData.priorityConfig.weightPriceHikeRisk}
                        onChange={(e) => handlePriorityConfigChange('weightPriceHikeRisk', Number(e.target.value))}
                        className="w-full accent-amber-600"
                      />
                      <span className="font-mono font-bold text-xs text-amber-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightPriceHikeRisk)}
                      </span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                    <label className="font-bold text-slate-800 block text-[11px]">سررسید فوری ۴۸ ساعته</label>
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="range"
                        min="0"
                        max="15"
                        value={formData.priorityConfig.weightDueWithin48h}
                        onChange={(e) => handlePriorityConfigChange('weightDueWithin48h', Number(e.target.value))}
                        className="w-full accent-rose-600"
                      />
                      <span className="font-mono font-bold text-xs text-rose-700 w-8 text-center">
                        {toPersianDigits(formData.priorityConfig.weightDueWithin48h)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Group 4: Rank Thresholds */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <h4 className="font-bold text-xs md:text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>۴. آستانه‌های تعیین رتبه اولویت (امتیاز از ۱۰۰)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg">
                    <span className="font-bold text-rose-900 block mb-1">حداقل امتیاز رتبه A (بحرانی)</span>
                    <input
                      type="number"
                      min="50"
                      max="95"
                      value={formData.priorityConfig.thresholdRankA}
                      onChange={(e) => handlePriorityConfigChange('thresholdRankA', Number(e.target.value))}
                      className="w-full p-2 border border-rose-300 rounded font-mono text-sm font-bold bg-white"
                    />
                    <span className="text-[10px] text-rose-700 mt-1 block">اقدام فوری کمتر از ۲۴ ساعت</span>
                  </div>

                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <span className="font-bold text-amber-900 block mb-1">حداقل امتیاز رتبه B (بالا)</span>
                    <input
                      type="number"
                      min="35"
                      max="80"
                      value={formData.priorityConfig.thresholdRankB}
                      onChange={(e) => handlePriorityConfigChange('thresholdRankB', Number(e.target.value))}
                      className="w-full p-2 border border-amber-300 rounded font-mono text-sm font-bold bg-white"
                    />
                    <span className="text-[10px] text-amber-700 mt-1 block">تامین اعتبار ظرف ۲ تا ۳ روز</span>
                  </div>

                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <span className="font-bold text-blue-900 block mb-1">حداقل امتیاز رتبه C (متوسط)</span>
                    <input
                      type="number"
                      min="15"
                      max="60"
                      value={formData.priorityConfig.thresholdRankC}
                      onChange={(e) => handlePriorityConfigChange('thresholdRankC', Number(e.target.value))}
                      className="w-full p-2 border border-blue-300 rounded font-mono text-sm font-bold bg-white"
                    />
                    <span className="text-[10px] text-blue-700 mt-1 block">کمتر از این مقدار: رتبه D (عادی)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={handleApplyToAllRequests}
                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg text-xs shadow-xs transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-indigo-400" />
                    <span>اعمال و بازمحاسبه اولویت روی تمام خریدهای جاری کارخانه</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSave()}
                    className="flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs shadow-xs transition"
                  >
                    <Save className="w-4 h-4" />
                    <span>ذخیره ضرایب فرمول</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Live Interactive Simulator Widget (1 Column) */}
            <div className="space-y-4">
              <div className="bg-slate-900 text-white rounded-xl p-5 shadow-lg border border-slate-800 sticky top-20 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <h4 className="font-extrabold text-xs md:text-sm flex items-center gap-2 text-indigo-300">
                    <Calculator className="w-4 h-4" />
                    <span>شبیه‌ساز زنده امتیازدهی (تست فرمول)</span>
                  </h4>
                  <span className="text-[10px] bg-indigo-900/60 text-indigo-300 px-2 py-0.5 rounded font-mono">
                    LIVE
                  </span>
                </div>

                {/* Live Score Display */}
                <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-center space-y-2">
                  <span className="text-[11px] text-slate-400 block">امتیاز محاسبه شده با ضرایب فعلی:</span>
                  <div className="text-4xl font-extrabold font-mono text-white tracking-tight">
                    {toPersianDigits(simResult.score)}
                    <span className="text-sm font-normal text-slate-500 mr-1">/ ۱۰۰</span>
                  </div>
                  <div className="inline-block mt-1">
                    <span className={`text-xs px-3 py-1 rounded-full border ${simResult.rankBadgeClass}`}>
                      {simResult.rankLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 pt-1 leading-relaxed">
                    {simResult.recommendation}
                  </p>
                </div>

                {/* Interactive Toggles for Simulator */}
                <div className="space-y-2 text-xs">
                  <label className="block text-[11px] font-bold text-slate-300">
                    تاثیر در خط تولید:
                  </label>
                  <select
                    value={simProduction}
                    onChange={(e) => setSimProduction(e.target.value as ProductionImpact)}
                    className="w-full bg-slate-800 text-white border border-slate-700 rounded-lg p-2 text-xs"
                  >
                    <option value="FULL_STOP">توقف کامل خط تولید</option>
                    <option value="NEXT_SHIFT_RISK">ریسک توقف در شیفت بعد</option>
                    <option value="EFFICIENCY_DROP">افت راندمان یا کیفیت</option>
                    <option value="NO_IMPACT">بدون تاثیر مستقیم بر خط</option>
                  </select>

                  <label className="block text-[11px] font-bold text-slate-300 pt-1">
                    جریمه یا تعهد قراردادی:
                  </label>
                  <select
                    value={simPenalty}
                    onChange={(e) => setSimPenalty(e.target.value as PenaltyContractRisk)}
                    className="w-full bg-slate-800 text-white border border-slate-700 rounded-lg p-2 text-xs"
                  >
                    <option value="HEAVY_PENALTY">جریمه سنگین قراردادی / دموراژ</option>
                    <option value="PROJECT_DELAY">تاخیر در تعهد به مشتری</option>
                    <option value="NO_PENALTY">بدون جریمه قراردادی</option>
                  </select>

                  <div className="pt-2 space-y-1.5">
                    <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={simSoleSupplier}
                        onChange={(e) => setSimSoleSupplier(e.target.checked)}
                        className="rounded accent-indigo-500"
                      />
                      <span>تامین‌کننده انحصاری (بدون جایگزین)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={simCriticalPart}
                        onChange={(e) => setSimCriticalPart(e.target.checked)}
                        className="rounded accent-indigo-500"
                      />
                      <span>قطعه یدکی حیاتی ماشین‌آلات</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={simCashDiscount}
                        onChange={(e) => setSimCashDiscount(e.target.checked)}
                        className="rounded accent-indigo-500"
                      />
                      <span>صرفه تخفیف نقدی فوری</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                      <input
                        type="checkbox"
                        checked={simDue48h}
                        onChange={(e) => setSimDue48h(e.target.checked)}
                        className="rounded accent-indigo-500"
                      />
                      <span>سررسید و مهلت واریز فوری (۴۸ ساعت)</span>
                    </label>
                  </div>
                </div>

                {/* Score breakdown list */}
                <div className="pt-3 border-t border-slate-800 text-[10px] space-y-1 text-slate-400">
                  <div className="flex justify-between">
                    <span>امتیاز خط تولید:</span>
                    <span className="font-mono text-white">+{toPersianDigits(simResult.breakdown.productionScore)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>امتیاز جریمه و تعهد:</span>
                    <span className="font-mono text-white">+{toPersianDigits(simResult.breakdown.penaltyScore)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>امتیاز تامین‌کننده/قطعه:</span>
                    <span className="font-mono text-white">+{toPersianDigits(simResult.breakdown.supplierScore)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>امتیاز تخفیف و سررسید:</span>
                    <span className="font-mono text-white">+{toPersianDigits(simResult.breakdown.financialScore + simResult.breakdown.timeScore)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Petty Cash & Budget Caps */}
      {activeTab === 'PETTY_CASH' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span>پیکربندی کل تنخواه گردان کارخانه و هشدارهای مالی</span>
            </h3>

            <div className="max-w-xl space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  کل اعتبار و سقف مجاز تنخواه در اختیار کارخانه (تومان):
                </label>
                <input
                  type="number"
                  min="10000000"
                  step="10000000"
                  value={formData.pettyCashTotalBudgetTomans}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      pettyCashTotalBudgetTomans: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full font-mono text-base font-bold border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-xs text-emerald-800 font-bold mt-1.5 block">
                  معادل: {formatPriceTomans(formData.pettyCashTotalBudgetTomans)}
                </span>
              </div>

              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl text-xs space-y-2 text-emerald-950">
                <h4 className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>عملکرد سیستم هشدار هوشمند تنخواه:</span>
                </h4>
                <p className="leading-relaxed text-[11px] text-slate-700">
                  اگر مجموع مبالغ خریدهای تایید شده از محل تنخواه در کارخانه به بیش از ۷۵٪ سقف برسد، هشدار رنگی زرد و در صورت عبور از ۹۰٪ و ۱۰۰٪، بنر هشدار رنگی قرمز در بالای داشبورد نمایان شده و امور مالی را به ثبت درخواست وجه مستقیم از تهران یا صدور صورت‌جلسه تسویه هدایت می‌کند.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => handleSave()}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-lg text-xs shadow-xs transition"
              >
                <Save className="w-4 h-4" />
                <span>ذخیره سقف تنخواه کارخانه</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Factory Profile & Electronic Signatures Upload */}
      {activeTab === 'SIGNATURES' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm md:text-base text-slate-900 flex items-center gap-2">
                  <ImageIcon className="w-4 h-4 text-indigo-600" />
                  <span>مشخصات کارخانه و بارگذاری عکس امضای الکترونیکی مدیران</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  سرپرست انبار (آقای ترابی)، مدیر کارخانه (مهندس حیدرپور) و مدیر اداری و مالی (آقای شفائی). عکس امضاهای بارگذاری شده در کلیه صورت‌جلسات و تاییدات رسمی درج می‌گردند.
                </p>
              </div>

              <span className="text-xs text-indigo-800 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-lg font-bold">
                فرمت مجاز: PNG شفاف، JPG یا SVG
              </span>
            </div>

            {/* Factory Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  نام رسمی مجتمع کارخانجات (سربرگ صورت‌جلسه)
                </label>
                <input
                  type="text"
                  value={formData.factoryName}
                  onChange={(e) => setFormData({ ...formData, factoryName: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  محل و آدرس کارخانه
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>
            </div>

            {/* Three Official Signatories with Image Upload and Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
              {/* 1. سرپرست انبار: آقای ترابی */}
              <div className="border-2 border-amber-200 bg-amber-50/20 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-amber-100 pb-2">
                  <span className="font-extrabold text-amber-950 text-sm">
                    ۱. سرپرست انبار مرکزی
                  </span>
                  <span className="text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded">
                    پیش‌فرض: آقای ترابی
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی سرپرست انبار:
                  </label>
                  <input
                    type="text"
                    value={formData.warehouseManagerName}
                    onChange={(e) =>
                      setFormData({ ...formData, warehouseManagerName: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg p-2 font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سمت رسمی در کارخانه:
                  </label>
                  <input
                    type="text"
                    value={formData.warehouseManagerTitle || 'سرپرست انبار مرکزی'}
                    onChange={(e) =>
                      setFormData({ ...formData, warehouseManagerTitle: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg p-2 text-slate-700"
                  />
                </div>

                {/* Signature Image Preview & Upload */}
                <div className="space-y-2 pt-1 border-t border-slate-200">
                  <label className="block font-semibold text-slate-700">
                    عکس امضای الکترونیکی سرپرست انبار:
                  </label>

                  <div className="h-20 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center p-2 relative overflow-hidden">
                    {formData.warehouseManagerSignatureUrl ? (
                      <img
                        src={formData.warehouseManagerSignatureUrl}
                        alt="امضای آقای ترابی"
                        className="max-h-16 object-contain"
                      />
                    ) : (
                      <span className="text-slate-400 text-[11px] italic">امضایی بارگذاری نشده است</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-lg cursor-pointer font-bold transition shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>بارگذاری عکس امضا</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSignatureUpload('warehouseManagerSignatureUrl', e)}
                        className="hidden"
                      />
                    </label>

                    {formData.warehouseManagerSignatureUrl && (
                      <button
                        type="button"
                        onClick={() => handleClearSignature('warehouseManagerSignatureUrl')}
                        className="px-2.5 py-1.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition font-medium"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 2. مدیر کارخانه: مهندس حیدرپور */}
              <div className="border-2 border-indigo-200 bg-indigo-50/20 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-2">
                  <span className="font-extrabold text-indigo-950 text-sm">
                    ۲. مدیر مجتمع و کارخانه
                  </span>
                  <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-2 py-0.5 rounded">
                    پیش‌فرض: مهندس حیدرپور
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی مدیر کارخانه:
                  </label>
                  <input
                    type="text"
                    value={formData.managerName}
                    onChange={(e) => setFormData({ ...formData, managerName: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg p-2 font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سمت رسمی در کارخانه:
                  </label>
                  <input
                    type="text"
                    value={formData.managerTitle || 'مدیر مجتمع و کارخانه'}
                    onChange={(e) => setFormData({ ...formData, managerTitle: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg p-2 text-slate-700"
                  />
                </div>

                {/* Signature Image Preview & Upload */}
                <div className="space-y-2 pt-1 border-t border-slate-200">
                  <label className="block font-semibold text-slate-700">
                    عکس امضای الکترونیکی مدیر کارخانه:
                  </label>

                  <div className="h-20 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center p-2 relative overflow-hidden">
                    {formData.managerSignatureUrl ? (
                      <img
                        src={formData.managerSignatureUrl}
                        alt="امضای مهندس حیدرپور"
                        className="max-h-16 object-contain"
                      />
                    ) : (
                      <span className="text-slate-400 text-[11px] italic">امضایی بارگذاری نشده است</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg cursor-pointer font-bold transition shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>بارگذاری عکس امضا</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSignatureUpload('managerSignatureUrl', e)}
                        className="hidden"
                      />
                    </label>

                    {formData.managerSignatureUrl && (
                      <button
                        type="button"
                        onClick={() => handleClearSignature('managerSignatureUrl')}
                        className="px-2.5 py-1.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition font-medium"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. مدیر اداری و مالی: آقای شفائی */}
              <div className="border-2 border-emerald-200 bg-emerald-50/20 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-emerald-100 pb-2">
                  <span className="font-extrabold text-emerald-950 text-sm">
                    ۳. مدیر مالی و اداری
                  </span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
                    پیش‌فرض: آقای شفائی
                  </span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی مدیر اداری و مالی:
                  </label>
                  <input
                    type="text"
                    value={formData.financeManagerName}
                    onChange={(e) =>
                      setFormData({ ...formData, financeManagerName: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg p-2 font-bold text-slate-800"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سمت رسمی در کارخانه:
                  </label>
                  <input
                    type="text"
                    value={formData.financeManagerTitle || 'مدیر مالی و اداری کارخانه'}
                    onChange={(e) =>
                      setFormData({ ...formData, financeManagerTitle: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg p-2 text-slate-700"
                  />
                </div>

                {/* Signature Image Preview & Upload */}
                <div className="space-y-2 pt-1 border-t border-slate-200">
                  <label className="block font-semibold text-slate-700">
                    عکس امضای الکترونیکی مدیر مالی/اداری:
                  </label>

                  <div className="h-20 bg-white border border-dashed border-slate-300 rounded-lg flex items-center justify-center p-2 relative overflow-hidden">
                    {formData.financeManagerSignatureUrl ? (
                      <img
                        src={formData.financeManagerSignatureUrl}
                        alt="امضای آقای شفائی"
                        className="max-h-16 object-contain"
                      />
                    ) : (
                      <span className="text-slate-400 text-[11px] italic">امضایی بارگذاری نشده است</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer font-bold transition shadow-xs">
                      <Upload className="w-3.5 h-3.5" />
                      <span>بارگذاری عکس امضا</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleSignatureUpload('financeManagerSignatureUrl', e)}
                        className="hidden"
                      />
                    </label>

                    {formData.financeManagerSignatureUrl && (
                      <button
                        type="button"
                        onClick={() => handleClearSignature('financeManagerSignatureUrl')}
                        className="px-2.5 py-1.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-lg transition font-medium"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleSave()}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg text-xs shadow-xs transition"
              >
                <Save className="w-4 h-4" />
                <span>ذخیره مشخصات کارخانه و امضاهای الکترونیکی</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Warehouse items & reorder-point forecast data */}
      {activeTab === 'WAREHOUSE_ITEMS' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-5">
            <div className="border-b border-slate-100 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                  <WarehouseIcon className="w-4 h-4 text-amber-600" />
                  اقلام انبار و پیش‌بینی نقطه سفارش (ROP)
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  اقلامی که اینجا تعریف می‌کنید، مبنای هشدار «نقطه سفارش» در کارتابل خرید و
                  داشبورد انبار قرار می‌گیرند. موجودی فعلی، حداقل ذخیره اطمینان، مصرف ماهانه و
                  زمان تحویل هر قلم را وارد کنید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const newItem: HistoricalConsumptionRecord = {
                    itemId: `item-${Date.now()}`,
                    itemName: '',
                    category: 'قطعات یدکی و هیدرولیک',
                    unit: 'عدد',
                    department: 'انبار',
                    currentStock: 0,
                    safetyStock: 0,
                    monthlyConsumptionHistory: [0, 0, 0],
                    reorderLeadTimeDays: 7,
                    estimatedUnitPriceTomans: 0,
                  };
                  setFormData((prev) => ({
                    ...prev,
                    warehouseStockRecords: [newItem, ...(prev.warehouseStockRecords || [])],
                  }));
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-xs transition shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>افزودن قلم انبار</span>
              </button>
            </div>

            {(formData.warehouseStockRecords || []).length === 0 ? (
              <div className="text-center py-10 text-xs text-slate-400 border border-dashed border-slate-300 rounded-xl">
                هنوز قلمی در انبار تعریف نشده است. با دکمه «افزودن قلم انبار» شروع کنید.
              </div>
            ) : (
              <div className="space-y-3">
                {(formData.warehouseStockRecords || []).map((item, index) => (
                  <div
                    key={item.itemId}
                    className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        قلم {toPersianDigits(index + 1)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            warehouseStockRecords: (prev.warehouseStockRecords || []).filter(
                              (r) => r.itemId !== item.itemId
                            ),
                          }))
                        }
                        className="flex items-center gap-1 text-rose-600 hover:text-rose-800 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">نام کالا</span>
                        <input
                          type="text"
                          value={item.itemName}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId ? { ...r, itemName: e.target.value } : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">دسته‌بندی</span>
                        <input
                          type="text"
                          value={item.category}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId ? { ...r, category: e.target.value } : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">واحد</span>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId ? { ...r, unit: e.target.value } : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">واحد متقاضی</span>
                        <select
                          value={item.department}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId ? { ...r, department: e.target.value } : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        >
                          {FACTORY_DEPARTMENTS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">
                          موجودی فعلی ({item.unit})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={item.currentStock}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId
                                  ? { ...r, currentStock: Number(e.target.value) || 0 }
                                  : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">
                          حداقل ذخیره اطمینان ({item.unit})
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={item.safetyStock}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId
                                  ? { ...r, safetyStock: Number(e.target.value) || 0 }
                                  : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">
                          زمان تحویل (روز)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={item.reorderLeadTimeDays}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId
                                  ? { ...r, reorderLeadTimeDays: Number(e.target.value) || 0 }
                                  : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>

                      <label className="block">
                        <span className="text-[11px] text-slate-600 font-semibold">
                          قیمت تقریبی واحد (تومان)
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={item.estimatedUnitPriceTomans}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                r.itemId === item.itemId
                                  ? { ...r, estimatedUnitPriceTomans: Number(e.target.value) || 0 }
                                  : r
                              ),
                            }))
                          }
                          className="mt-1 w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-[11px] text-slate-600 font-semibold">
                        مصرف ماهانه (سه ماه اخیر، جدا شده با کاما)
                      </span>
                      <div className="mt-1 grid grid-cols-3 gap-2">
                        {[0, 1, 2].map((monthIdx) => (
                          <input
                            key={monthIdx}
                            type="number"
                            min={0}
                            value={item.monthlyConsumptionHistory[monthIdx] ?? 0}
                            onChange={(e) => {
                              const next = [...(item.monthlyConsumptionHistory || [0, 0, 0])];
                              next[monthIdx] = Number(e.target.value) || 0;
                              setFormData((prev) => ({
                                ...prev,
                                warehouseStockRecords: (prev.warehouseStockRecords || []).map((r) =>
                                  r.itemId === item.itemId
                                    ? { ...r, monthlyConsumptionHistory: next }
                                    : r
                                ),
                              }));
                            }}
                            className="w-full text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-amber-500"
                          />
                        ))}
                      </div>
                    </label>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-3">
              <p className="text-[11px] text-slate-500">
                پس از ویرایش، دکمه «ذخیره» را بزنید تا تغییرات برای همه کاربران اعمال شود.
              </p>
              <button
                type="button"
                onClick={() => handleSave()}
                className="flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-lg shadow-xs transition shrink-0"
              >
                <Save className="w-4 h-4" />
                <span>ذخیره اقلام انبار</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: User Management & Permissions (مدیر اداری - آقای شفائی) */}
      {activeTab === 'USERS' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-3 flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm md:text-base text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-amber-600" />
                  <span>مدیریت کاربران و تعیین سطوح دسترسی (تحت نظارت مدیر اداری - آقای شفائی)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  مدیر اداری می‌تواند کاربران سیستم را تعریف کرده، تعداد آنان را مشخص کند و دسترسی هر فرد را به بخش‌های انبار، مالی، درخواست وجه، صورت‌جلسات، نمودارها و تنظیمات تعیین نماید.
                </p>
              </div>

              <span className="text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 px-3 py-1.5 rounded-lg">
                تعداد کل کاربران فعال: {toPersianDigits((formData.users || defaultUsers).length)} کاربر
              </span>
            </div>

            {/* Registered Users List Grid */}
            <div className="space-y-3">
              <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>کاربران تعریف‌شده در سیستم و جدول دسترسی‌ها:</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(formData.users || defaultUsers).map((user) => (
                  <div
                    key={user.id}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 hover:bg-white hover:border-indigo-300 transition shadow-xs space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-full text-white font-bold flex items-center justify-center shrink-0 shadow-xs ${
                            user.avatarBg || 'bg-slate-700'
                          }`}
                        >
                          {user.name.slice(0, 2)}
                        </div>
                        <div>
                          <span className="font-extrabold text-slate-900 text-sm block">
                            {user.name}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            نام کاربری: <code className="font-mono text-indigo-700 font-bold">{user.username}</code> · {user.title} ({user.department})
                          </span>
                          {user.notes && (
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                              {user.notes}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {user.id !== 'user-admin' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(user.id)}
                            className="text-slate-400 hover:text-rose-600 p-1 rounded hover:bg-rose-50 transition"
                            title="حذف کاربر"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Manager Password Control for this User */}
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <Key className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span className="text-slate-600 font-semibold">رمز عبور ورود:</span>
                        {editingPasswordUserId === user.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={tempPassword}
                              onChange={(e) => setTempPassword(e.target.value)}
                              placeholder="رمز جدید"
                              className="font-mono border border-indigo-300 rounded px-2 py-0.5 text-xs w-28 bg-indigo-50"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleUpdateUserPassword(user.id, tempPassword)}
                              className="bg-indigo-600 text-white px-2 py-0.5 rounded text-[10px] font-bold hover:bg-indigo-700"
                            >
                              تایید
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPasswordUserId(null)}
                              className="text-slate-500 px-1 py-0.5 rounded text-[10px] hover:bg-slate-100"
                            >
                              انصراف
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded">
                            {user.password || '123'}
                          </span>
                        )}
                      </div>

                      {editingPasswordUserId !== user.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPasswordUserId(user.id);
                            setTempPassword(user.password || '123');
                          }}
                          className="text-[10px] text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 px-2 py-1 rounded font-semibold transition"
                        >
                          تغییر رمز
                        </button>
                      )}
                    </div>

                    {/* Permissions Toggles for this user */}
                    <div className="pt-2 border-t border-slate-200">
                      <span className="text-[11px] font-bold text-slate-700 block mb-2">
                        سطوح دسترسی تعیین‌شده توسط مدیر اداری:
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canRegisterPurchase')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canRegisterPurchase
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canRegisterPurchase ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>ثبت خرید انبار</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canFinanceComplete')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canFinanceComplete
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canFinanceComplete ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>تکمیل امور مالی</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canManagerApprove')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canManagerApprove
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canManagerApprove ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>تایید مدیر کارخانه</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canCashRequisition')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canCashRequisition
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canCashRequisition ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>درخواست وجه تهران</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canMeetingMinutes')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canMeetingMinutes
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canMeetingMinutes ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>صورت‌جلسات تهران</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canAccessAnalytics')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition ${
                            user.permissions?.canAccessAnalytics
                              ? 'bg-emerald-100 text-emerald-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canAccessAnalytics ? (
                            <CheckSquare className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>نمودارها و آمار</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleUserPermission(user.id, 'canAccessSettings')}
                          className={`flex items-center gap-1.5 p-1.5 rounded text-right transition col-span-2 ${
                            user.permissions?.canAccessSettings
                              ? 'bg-indigo-100 text-indigo-900 font-bold'
                              : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {user.permissions?.canAccessSettings ? (
                            <CheckSquare className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                          ) : (
                            <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                          <span>دسترسی به تنظیمات، ضرایب و بکاپ</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Add New User Form */}
            <form
              onSubmit={handleAddUser}
              className="bg-amber-50/40 border border-amber-200 rounded-xl p-4 text-xs space-y-4"
            >
              <h4 className="font-bold text-amber-950 flex items-center gap-1.5 text-xs">
                <UserPlus className="w-4 h-4 text-amber-600" />
                <span>تعریف کاربر جدید توسط مدیر اداری:</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام و نام خانوادگی:
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="مثال: مهندس باقری"
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نام کاربری (انگلیسی):
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserUsername}
                    onChange={(e) => setNewUserUsername(e.target.value)}
                    placeholder="bagheri"
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    سمت سازمانی:
                  </label>
                  <input
                    type="text"
                    value={newUserTitle}
                    onChange={(e) => setNewUserTitle(e.target.value)}
                    placeholder="سرپرست شیفت ۲ تولید"
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    واحد سازمانی کارخانه:
                  </label>
                  <select
                    value={newUserDept}
                    onChange={(e) => setNewUserDept(e.target.value as FactoryDepartment)}
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white font-medium"
                  >
                    {FACTORY_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                    <span>رمز عبور اولیه:</span>
                    <button
                      type="button"
                      onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                      className="text-slate-500 hover:text-slate-700 text-[10px]"
                    >
                      {showNewUserPassword ? 'مخفی' : 'نمایش'}
                    </button>
                  </label>
                  <div className="relative">
                    <input
                      type={showNewUserPassword ? 'text' : 'password'}
                      required
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      placeholder="رمز ورود"
                      className="w-full border border-slate-300 rounded-lg p-2 bg-white font-mono"
                    />
                    <Key className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    نقش کاربری در سیستم:
                  </label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white font-medium"
                  >
                    <option value="WAREHOUSE">انبار / متقاضی خرید</option>
                    <option value="FINANCE">امور مالی و حسابداری</option>
                    <option value="MANAGER">مدیر کارخانه و مجتمع</option>
                    <option value="TEHRAN_HQ">دفتر مرکزی تهران</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    توضیحات و یادداشت مدیر درباره کاربر (اختیاری):
                  </label>
                  <input
                    type="text"
                    value={newUserNotes}
                    onChange={(e) => setNewUserNotes(e.target.value)}
                    placeholder="مثال: دسترسی موقت برای شیفت شب / مسئول خریدهای فوری ابزار دقیق"
                    className="w-full border border-slate-300 rounded-lg p-2 bg-white"
                  />
                </div>
              </div>

              {/* Permission Checkboxes for New User */}
              <div className="pt-2 border-t border-amber-200">
                <span className="block font-semibold text-slate-700 mb-2">
                  دسترسی‌های مجاز برای کاربر جدید:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canRegisterPurchase}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canRegisterPurchase: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>ثبت خرید انبار</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canFinanceComplete}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canFinanceComplete: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>تکمیل مالی</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canManagerApprove}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canManagerApprove: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>تایید مدیر</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canCashRequisition}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canCashRequisition: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>درخواست وجه</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canMeetingMinutes}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canMeetingMinutes: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>صورت‌جلسات</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canAccessAnalytics}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canAccessAnalytics: e.target.checked })
                      }
                      className="rounded accent-amber-600"
                    />
                    <span>نمودارها و آمار</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer col-span-2">
                    <input
                      type="checkbox"
                      checked={newUserPerms.canAccessSettings}
                      onChange={(e) =>
                        setNewUserPerms({ ...newUserPerms, canAccessSettings: e.target.checked })
                      }
                      className="rounded accent-indigo-600"
                    />
                    <span>دسترسی به تنظیمات و کاربران</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg shadow-xs transition"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ثبت کاربر جدید در سیستم</span>
                </button>
              </div>
            </form>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => handleSave()}
                className="flex items-center gap-1.5 px-5 py-2.5 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg text-xs shadow-xs transition"
              >
                <Save className="w-4 h-4" />
                <span>ذخیره کاربران و سطوح دسترسی</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Audit Logs & Security Activity (سوابق و ردگیری اقدامات) */}
      {activeTab === 'AUDIT_LOGS' && (
        <div className="space-y-5 animate-in fade-in">
          {/* Audit Logs Banner */}
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl p-5 shadow-sm space-y-3">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-rose-600 flex items-center justify-center text-white shadow-xs">
                    <History className="w-4 h-4" />
                  </div>
                  <h3 className="font-extrabold text-sm md:text-base">
                    دفتر ثبت سوابق، امنیت و لاگ اقدامات (Audit Logs)
                  </h3>
                </div>
                <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
                  ثبت کلیه عملیات حساس و تصمیم‌گیری‌ها برای شفافیت و پاسخگویی: چه کسی درخواست ثبت کرد، چه کسی تایید کرد، چه کسی ارقام مالی را ویرایش نمود، به همراه گزارش دقیق ورود و خروج کاربران با تاریخ و ساعت شمسی.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportAuditLogsCsv}
                  className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs shadow-xs transition cursor-pointer"
                  title="دانلود گزارش سوابق در فرمت اکسل CSV"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>خروجی اکسل (CSV)</span>
                </button>

                <button
                  type="button"
                  onClick={handleRefreshAuditLogs}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition cursor-pointer"
                  title="تازه‌سازی لیست لاگ‌ها"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">بروزرسانی</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearAllAuditLogs}
                  className="flex items-center gap-1.5 px-3 py-2 bg-rose-900/60 hover:bg-rose-800 text-rose-200 border border-rose-700/60 rounded-lg text-xs font-semibold transition cursor-pointer"
                  title="پاک‌سازی کامل سوابق"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>پاک‌سازی لاگ‌ها</span>
                </button>
              </div>
            </div>

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-700/60 text-xs">
              <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-xs">
                <span className="text-[10px] text-slate-400 block font-medium">کل وقایع ثبت‌شده:</span>
                <span className="text-base font-extrabold text-white font-mono mt-0.5 block">
                  {toPersianDigits(auditLogs.length)} رویداد
                </span>
              </div>
              <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-xs">
                <span className="text-[10px] text-emerald-300 block font-medium">تایید و رد مدیر:</span>
                <span className="text-base font-extrabold text-emerald-200 font-mono mt-0.5 block">
                  {toPersianDigits(auditLogs.filter(l => l.action === 'REQUEST_APPROVE' || l.action === 'REQUEST_REJECT').length)} مورد
                </span>
              </div>
              <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-xs">
                <span className="text-[10px] text-indigo-300 block font-medium">تکمیل اطلاعات مالی:</span>
                <span className="text-base font-extrabold text-indigo-200 font-mono mt-0.5 block">
                  {toPersianDigits(auditLogs.filter(l => l.action === 'FINANCE_UPDATE').length)} مورد
                </span>
              </div>
              <div className="bg-white/10 rounded-lg p-2.5 backdrop-blur-xs">
                <span className="text-[10px] text-amber-300 block font-medium">ورودهای به سیستم:</span>
                <span className="text-base font-extrabold text-amber-200 font-mono mt-0.5 block">
                  {toPersianDigits(auditLogs.filter(l => l.action === 'LOGIN').length)} ورود
                </span>
              </div>
            </div>
          </div>

          {/* Filters & Search Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
              {/* Search in audit logs */}
              <div className="relative flex-1">
                <input
                  type="text"
                  value={auditSearchTerm}
                  onChange={(e) => setAuditSearchTerm(e.target.value)}
                  placeholder="جستجو در متن اقدام، نام کاربر عامل، کد کالا یا توضیحات رویداد..."
                  className="w-full text-xs border border-slate-300 rounded-lg pr-9 pl-8 py-2 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                />
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
                {auditSearchTerm && (
                  <button
                    onClick={() => setAuditSearchTerm('')}
                    className="absolute left-2.5 top-2 text-slate-400 hover:text-slate-600 p-0.5 rounded"
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Action Type Filter */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">نوع اقدام:</span>
                <select
                  value={auditFilterAction}
                  onChange={(e) => setAuditFilterAction(e.target.value)}
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">همه اقدامات (کامل)</option>
                  <option value="REQUEST_CREATE">ثبت درخواست خرید</option>
                  <option value="REQUEST_APPROVE">تایید مدیر کارخانه</option>
                  <option value="REQUEST_REJECT">عدم تایید مدیر کارخانه</option>
                  <option value="FINANCE_UPDATE">تکمیل و تغییر اطلاعات مالی</option>
                  <option value="MEETING_CREATE">صدور صورت‌جلسه کمیسیون</option>
                  <option value="LOGIN_ALL">ورود و خروج کاربران</option>
                  <option value="SETTINGS_UPDATE">تغییرات تنظیمات سیستم</option>
                </select>
              </div>

              {/* Actor User Filter */}
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-bold text-slate-600 whitespace-nowrap">کاربر عامل:</span>
                <select
                  value={auditFilterUser}
                  onChange={(e) => setAuditFilterUser(e.target.value)}
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">همه کاربران</option>
                  {Array.from(new Set(auditLogs.map(l => l.actorUsername))).map(uname => {
                    const sample = auditLogs.find(l => l.actorUsername === uname);
                    return (
                      <option key={uname} value={uname}>
                        {sample?.actorName || uname} (@{uname})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              <span>
                نمایش {toPersianDigits(filteredAuditLogs.length)} مورد از مجموع {toPersianDigits(auditLogs.length)} لاگ امنیتی ثبت شده
              </span>
              {(auditFilterAction !== 'ALL' || auditFilterUser !== 'ALL' || auditSearchTerm) && (
                <button
                  type="button"
                  onClick={() => {
                    setAuditFilterAction('ALL');
                    setAuditFilterUser('ALL');
                    setAuditSearchTerm('');
                  }}
                  className="text-rose-600 hover:text-rose-800 font-semibold underline cursor-pointer"
                >
                  پاک کردن فیلترهای لاگ
                </button>
              )}
            </div>
          </div>

          {/* Audit Logs List */}
          <div className="space-y-2.5">
            {filteredAuditLogs.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2 text-slate-500">
                <History className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="font-bold text-xs text-slate-700">هیچ رویدادی با فیلترهای انتخاب‌شده مطابقت ندارد.</p>
                <p className="text-[11px] text-slate-400">می‌توانید فیلترها را حذف کرده یا جستجو را تغییر دهید.</p>
              </div>
            ) : (
              filteredAuditLogs.map((log) => {
                const isApproval = log.action === 'REQUEST_APPROVE';
                const isReject = log.action === 'REQUEST_REJECT';
                const isCreate = log.action === 'REQUEST_CREATE';
                const isFinance = log.action === 'FINANCE_UPDATE';
                const isLogin = log.action === 'LOGIN' || log.action === 'LOGOUT';
                const isMeeting = log.action === 'MEETING_CREATE';

                const badgeBg = isApproval
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : isReject
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : isCreate
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : isFinance
                  ? 'bg-blue-50 text-blue-800 border-blue-200'
                  : isMeeting
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                  : 'bg-slate-100 text-slate-800 border-slate-200';

                return (
                  <div
                    key={log.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:border-slate-300 transition text-xs space-y-2.5"
                  >
                    {/* Top Row: Action badge, target, actor, timestamp */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Action Badge */}
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${badgeBg}`}>
                          {isApproval ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : isReject ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                          ) : isCreate ? (
                            <Plus className="w-3.5 h-3.5 text-amber-600" />
                          ) : isFinance ? (
                            <CreditCard className="w-3.5 h-3.5 text-blue-600" />
                          ) : isLogin ? (
                            <Users className="w-3.5 h-3.5 text-slate-600" />
                          ) : (
                            <Activity className="w-3.5 h-3.5 text-indigo-600" />
                          )}
                          <span>{log.actionTitle}</span>
                        </span>

                        {/* Target Reference */}
                        {log.targetTitle && (
                          <span className="font-bold text-slate-900 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-[11px]">
                            {log.targetTitle}
                          </span>
                        )}
                      </div>

                      {/* Timestamp */}
                      <div className="flex items-center gap-1.5 text-slate-500 font-mono text-[11px]">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{log.persianDate}</span>
                      </div>
                    </div>

                    {/* Middle: Details text */}
                    <div className="text-xs text-slate-700 bg-slate-50/70 p-2.5 rounded-lg border border-slate-100 leading-relaxed">
                      {log.details}
                    </div>

                    {/* Bottom: Actor info credentials */}
                    <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-400">انجام‌شده توسط:</span>
                        <span className="font-extrabold text-slate-800">{log.actorName}</span>
                        <span className="font-mono text-indigo-700 bg-indigo-50 px-1.5 py-0.2 rounded font-semibold text-[10px]">
                          @{log.actorUsername}
                        </span>
                        {log.actorDepartment && (
                          <span className="text-slate-500 hidden sm:inline">
                            ({log.actorDepartment})
                          </span>
                        )}
                      </div>

                      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                        {log.actorRole === 'MANAGER'
                          ? 'مدیر کارخانه'
                          : log.actorRole === 'FINANCE'
                          ? 'امور مالی'
                          : log.actorRole === 'TEHRAN_HQ'
                          ? 'دفتر مرکزی تهران'
                          : 'انبار / متقاضی'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 6: Backup, Restore & System Attribution */}
      {activeTab === 'BACKUP' && (
        <div className="space-y-6 animate-in fade-in">
          <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <FileJson className="w-4 h-4 text-indigo-600" />
              <span>پشتیبان‌گیری کامل و بازیابی اطلاعات کارخانه توس پیوند</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Download Backup */}
              <div className="border border-slate-200 rounded-xl p-4 bg-indigo-50/40 space-y-2">
                <h4 className="font-bold text-xs text-indigo-950 flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-indigo-600" />
                  <span>تهیه نسخه پشتیبان (دانلود JSON)</span>
                </h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  یک نسخه کامل و جامع از تمام خریدها، صورت‌جلسات، درخواست‌های وجه، لاگ‌های امنیتی، ضرایب اولویت‌بندی و تنظیمات کارخانه در قالب فایل استاندارد JSON دانلود می‌شود.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>دانلود فایل پشتیبان سیستم</span>
                </button>
              </div>

              {/* 2. Restore Backup */}
              <div className="border border-slate-200 rounded-xl p-4 bg-emerald-50/40 space-y-2">
                <h4 className="font-bold text-xs text-emerald-950 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-emerald-600" />
                  <span>بازیابی اطلاعات از فایل پشتیبان</span>
                </h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  در صورت تعویض سیستم یا نیاز به بازگردانی اطلاعات پیشین، فایل پشتیبان دانلود شده را از این بخش انتخاب کنید تا کلیه داده‌ها بازیابی شوند.
                </p>
                <label className="mt-2 w-full flex items-center justify-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer transition shadow-xs">
                  <Upload className="w-4 h-4" />
                  <span>انتخاب فایل و بازیابی اطلاعات</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {importStatus && (
                  <p className="text-xs font-bold text-indigo-900 pt-1">{importStatus}</p>
                )}
              </div>

              {/* 3. System Specs & Creator Attribution Box */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/80 space-y-2">
                <h4 className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                  <Building className="w-4 h-4 text-indigo-600" />
                  <span>مشخصات سامانه و مالکیت</span>
                </h4>
                <div className="text-[11px] text-slate-600 space-y-1.5 leading-relaxed">
                  <div>
                    <span className="text-slate-400 block text-[10px]">واحد صنعتی:</span>
                    <strong className="text-slate-900 font-bold">کارخانه توس پیوند</strong>
                  </div>
                  <div className="pt-1 border-t border-slate-200/60">
                    <span className="text-slate-400 block text-[10px]">سازنده نرم‌افزار:</span>
                    <span className="text-indigo-900 font-bold">تولید شده توسط سید محمود سید محمدی</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Reset to factory demo data */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                جهت بازگرداندن سیستم به حالت داده‌های اولیه کارخانه توس پیوند:
              </span>
              <button
                type="button"
                onClick={onResetData}
                className="flex items-center gap-1 text-slate-600 hover:text-rose-700 p-2 rounded hover:bg-slate-50 transition font-medium cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>بازنشانی به داده‌های اولیه کارخانه</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

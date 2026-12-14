import React, { useState } from 'react';
import {
  Layers,
  FileText,
  Plus,
  Users,
  RotateCcw,
  Building2,
  Workflow,
  Download,
  BarChart3,
  Calendar,
  Send,
  Settings as SettingsIcon,
  UserCheck,
  LogIn,
  LogOut,
  Key,
  ShieldCheck,
  X,
  ChevronDown,
  Banknote,
  HelpCircle,
} from 'lucide-react';
import { UserRole, AppUser, UserPermissions } from '../types';
import { ALL_PERMISSIONS } from '../utils/permissions';

export type AppTab =
  | 'REQUESTS'
  | 'MINUTES'
  | 'MINUTES_CASH'
  | 'CALENDAR'
  | 'CASH_REQUISITIONS'
  | 'ANALYTICS'
  | 'SETTINGS';

interface TabButtonProps {
  tab: AppTab;
  label: string;
  icon: React.ReactNode;
  activeClass: string;
  currentTab: AppTab;
  onTabChange: (tab: AppTab) => void;
}

const TabButton: React.FC<TabButtonProps> = ({
  tab,
  label,
  icon,
  activeClass,
  currentTab,
  onTabChange,
}) => (
  <button
    onClick={() => onTabChange(tab)}
    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition whitespace-nowrap shrink-0 ${
      currentTab === tab ? activeClass : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

interface HeaderProps {
  currentTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  currentRole: UserRole;
  onRoleChange: (role: UserRole) => void;
  currentUser?: AppUser;
  permissions?: UserPermissions;
  allUsers?: AppUser[];
  onSelectUser?: (user: AppUser) => void;
  onLogout?: () => void;
  onOpenNewWarehouseModal: () => void;
  onResetData: () => void;
  onOpenWorkflowGuide?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onTabChange,
  currentRole,
  onRoleChange,
  currentUser,
  permissions = ALL_PERMISSIONS,
  allUsers = [],
  onSelectUser,
  onLogout,
  onOpenNewWarehouseModal,
  onResetData,
  onOpenWorkflowGuide,
}) => {
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [modalVerifyUserId, setModalVerifyUserId] = useState<string | null>(null);
  const [modalPasswordInput, setModalPasswordInput] = useState('');
  const [modalPasswordError, setModalPasswordError] = useState<string | null>(null);

  return (
    <>
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
        {/* Tier 1: Brand & Top Utilities / Action Row */}
        <div className="border-b border-slate-100 bg-white">
          <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 flex items-center justify-between gap-4">
            {/* Zone 1: Wordmark & Logo */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-xs">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h1 className="text-sm md:text-base font-extrabold text-slate-900 tracking-tight leading-tight whitespace-nowrap">
                  سامانه اولویت پرداخت کارخانه توس پیوند
                </h1>
                <p className="text-[10px] text-slate-500 font-medium whitespace-nowrap hidden sm:block">
                  تدارکات، تایید مدیر، تنخواه و صورت‌جلسه تهران
                </p>
              </div>
            </div>

            {/* Zone 2: Primary Actions & User Status */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Current Logged-in User Badge / Switcher Button */}
              {currentUser && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setShowLoginModal(true)}
                    className="flex items-center gap-2 px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs transition"
                    title="مشاهده اطلاعات حساب کاربری و تغییر کاربر"
                  >
                    <div
                      className={`w-6 h-6 rounded-full text-white font-bold text-[10px] flex items-center justify-center shrink-0 ${
                        currentUser.avatarBg || 'bg-slate-700'
                      }`}
                    >
                      {currentUser.name.slice(0, 2)}
                    </div>
                    <div className="text-right hidden sm:block">
                      <span className="font-extrabold text-slate-800 block text-[11px] leading-tight">
                        {currentUser.name}
                      </span>
                      <span className="text-[9px] text-slate-500 block leading-tight">
                        {currentUser.title.split(' ')[0]}
                      </span>
                    </div>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {onLogout && (
                    <button
                      onClick={onLogout}
                      className="p-1.5 bg-slate-50 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 rounded-lg text-xs transition"
                      title="خروج از حساب کاربری و بازگشت به صفحه ورود"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {/* Quick Role Selector Dropdown */}
              <div className="hidden lg:flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <select
                  value={currentRole}
                  onChange={(e) => onRoleChange(e.target.value as UserRole)}
                  className="text-xs font-semibold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="WAREHOUSE">نقش: انبار / متقاضی</option>
                  <option value="MANAGER">نقش: مدیر کارخانه</option>
                  <option value="FINANCE">نقش: امور مالی</option>
                  <option value="TEHRAN_HQ">نقش: دفتر مرکزی تهران</option>
                </select>
              </div>

              {/* Primary Action Button */}
              {permissions.canRegisterPurchase && (
                <button
                  onClick={onOpenNewWarehouseModal}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ثبت خرید جدید</span>
                </button>
              )}

              {onOpenWorkflowGuide && (
                <button
                  onClick={onOpenWorkflowGuide}
                  title="راهنمای گردش کار"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold rounded-lg shadow-xs transition whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span className="hidden sm:inline">راهنما</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tier 2: Dedicated Full-Width Navigation Tabs Bar (Guaranteed NEVER to slip under buttons) */}
        <div className="bg-slate-50/95 border-t border-slate-100 backdrop-blur-xs">
          <div className="max-w-7xl mx-auto px-4 md:px-6">
            <nav className="flex items-center gap-1.5 text-xs font-semibold overflow-x-auto py-1.5 scrollbar-thin">
              <TabButton
                tab="REQUESTS"
                label="کارتابل خریدها"
                icon={<Layers className="w-3.5 h-3.5" />}
                activeClass="bg-slate-900 text-white shadow-xs"
                currentTab={currentTab}
                onTabChange={onTabChange}
              />

              {permissions.canMeetingMinutes && (
                <TabButton
                  tab="MINUTES"
                  label="صورت‌جلسات خرید"
                  icon={<FileText className="w-3.5 h-3.5" />}
                  activeClass="bg-indigo-600 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}

              {permissions.canCashRequisition && (
                <TabButton
                  tab="CASH_REQUISITIONS"
                  label="درخواست وجه تهران"
                  icon={<Send className="w-3.5 h-3.5" />}
                  activeClass="bg-blue-700 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}

              {permissions.canMeetingMinutes && (
                <TabButton
                  tab="MINUTES_CASH"
                  label="صورت‌جلسه درخواست وجه (واریز تهران)"
                  icon={<Banknote className="w-3.5 h-3.5" />}
                  activeClass="bg-emerald-700 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}

              {permissions.canAccessAnalytics && (
                <TabButton
                  tab="CALENDAR"
                  label="تقویم و تنخواه"
                  icon={<Calendar className="w-3.5 h-3.5" />}
                  activeClass="bg-indigo-700 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}

              {permissions.canAccessAnalytics && (
                <TabButton
                  tab="ANALYTICS"
                  label="نمودارها و وندورها"
                  icon={<BarChart3 className="w-3.5 h-3.5" />}
                  activeClass="bg-teal-700 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}

              {permissions.canAccessSettings && (
                <TabButton
                  tab="SETTINGS"
                  label="تنظیمات و کاربران"
                  icon={<SettingsIcon className="w-3.5 h-3.5" />}
                  activeClass="bg-slate-800 text-white shadow-xs"
                  currentTab={currentTab}
                  onTabChange={onTabChange}
                />
              )}
            </nav>
          </div>
        </div>
      </header>

      {/* Login / User Switcher Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                  <LogIn className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-sm md:text-base text-slate-900">
                    ورود به سامانه و انتخاب کاربر فعال
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    نام کاربر انتخاب‌شده به عنوان ثبت‌کننده در گردش خرید ثبت خواهد شد
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowLoginModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto">
              {allUsers.map((user) => {
                const isCurrent = currentUser?.id === user.id;
                const isVerifying = modalVerifyUserId === user.id;
                return (
                  <div
                    key={user.id}
                    className={`p-3 rounded-xl border transition text-xs ${
                      isCurrent
                        ? 'border-indigo-500 bg-indigo-50/70 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div
                        onClick={() => {
                          if (isCurrent) return;
                          setModalVerifyUserId(user.id);
                          setModalPasswordInput('');
                          setModalPasswordError(null);
                        }}
                        className="flex items-center gap-3 cursor-pointer flex-1"
                      >
                        <div
                          className={`w-10 h-10 rounded-full text-white font-bold flex items-center justify-center shrink-0 shadow-xs ${
                            user.avatarBg || 'bg-slate-700'
                          }`}
                        >
                          {user.name.slice(0, 2)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-900 text-sm">{user.name}</span>
                            {isCurrent && (
                              <span className="text-[10px] bg-indigo-600 text-white px-2 py-0.5 rounded font-bold">
                                کاربر فعال فعلی
                              </span>
                            )}
                          </div>
                          <span className="text-slate-500 text-[11px] block mt-0.5">
                            {user.title} ({user.department}) · نام کاربری: <code className="font-mono text-indigo-700 font-bold">{user.username}</code>
                          </span>
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        {isCurrent ? (
                          <span className="text-[10px] text-emerald-700 bg-emerald-100 font-bold px-2 py-1 rounded">
                            وارد شده
                          </span>
                        ) : !isVerifying ? (
                          <button
                            type="button"
                            onClick={() => {
                              setModalVerifyUserId(user.id);
                              setModalPasswordInput('');
                              setModalPasswordError(null);
                            }}
                            className="text-[11px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1 rounded-lg transition"
                          >
                            انتخاب و ورود
                          </button>
                        ) : null}
                      </div>
                    </div>

                    {/* Password Entry when switching to this user */}
                    {isVerifying && !isCurrent && (
                      <div className="mt-3 pt-3 border-t border-indigo-100 bg-indigo-50/60 p-3 rounded-lg space-y-2 animate-in fade-in">
                        <div className="flex items-center justify-between">
                          <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1">
                            <Key className="w-3.5 h-3.5 text-indigo-600" />
                            <span>رمز عبور کاربر (تعیین‌شده توسط مدیر):</span>
                          </label>
                          <span className="text-[10px] text-slate-400 font-mono">
                            پیش‌فرض: 123
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="password"
                            value={modalPasswordInput}
                            onChange={(e) => {
                              setModalPasswordInput(e.target.value);
                              setModalPasswordError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const correctPass = user.password || '123';
                                if (modalPasswordInput.trim() !== correctPass) {
                                  setModalPasswordError('رمز عبور نادرست است.');
                                  return;
                                }
                                if (onSelectUser) onSelectUser(user);
                                onRoleChange(user.role);
                                setModalVerifyUserId(null);
                                setShowLoginModal(false);
                              }
                            }}
                            placeholder="رمز عبور را وارد کنید"
                            className="flex-1 font-mono border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const correctPass = user.password || '123';
                              if (modalPasswordInput.trim() !== correctPass) {
                                setModalPasswordError('رمز عبور نادرست است.');
                                return;
                              }
                              if (onSelectUser) onSelectUser(user);
                              onRoleChange(user.role);
                              setModalVerifyUserId(null);
                              setShowLoginModal(false);
                            }}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs transition"
                          >
                            تایید
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalVerifyUserId(null);
                              setModalPasswordError(null);
                            }}
                            className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold px-2.5 py-1.5 rounded-lg text-xs transition"
                          >
                            انصراف
                          </button>
                        </div>

                        {modalPasswordError && (
                          <div className="text-[10px] font-bold text-rose-600">
                            {modalPasswordError}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500 text-[11px]">
                کلیه کاربران و رمزهای عبور از بخش <strong>تنظیمات و کاربران</strong> توسط مدیر مشخص می‌شوند.
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowLoginModal(false);
                  setModalVerifyUserId(null);
                }}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition"
              >
                بستن
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

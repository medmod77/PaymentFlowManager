import React, { useState } from 'react';
import {
  Lock,
  User,
  Key,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  Building2,
  CheckCircle2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { AppUser } from '../types';
import { authenticate } from '../utils/storage';

interface LoginPageProps {
  users: AppUser[];
  onLoginSuccess: (user: AppUser) => void;
  factoryName?: string;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  factoryName = 'کارخانه',
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);

    const cleanUsername = username.trim();
    const cleanPassword = password.trim();

    if (!cleanUsername) {
      setErrorMessage('لطفاً نام کاربری را وارد نمایید.');
      return;
    }
    if (!cleanPassword) {
      setErrorMessage('لطفاً رمز عبور را وارد نمایید.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await authenticate(cleanUsername, cleanPassword);
      onLoginSuccess(user);
    } catch (err: any) {
      setErrorMessage(err?.message || 'ورود ناموفق بود. اتصال به سرور را بررسی کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-linear-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col items-center justify-center p-4 sm:p-6"
    >
      {/* Background Decor */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(99,102,241,0.15),transparent_50%)] pointer-events-none" />

      <div className="relative w-full max-w-md bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden">
        {/* Top Header Branding Banner */}
        <div className="bg-linear-to-r from-indigo-700 via-indigo-600 to-blue-700 p-6 text-white text-center relative overflow-hidden">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-white/10 rounded-full blur-xl" />
          <div className="w-14 h-14 mx-auto mb-3 bg-white/15 backdrop-blur-xs rounded-2xl flex items-center justify-center border border-white/20 shadow-inner">
            <Building2 className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-lg font-black tracking-tight">
            سامانه جامع مدیریت و اولویت پرداخت
          </h1>
          <p className="text-xs text-indigo-100 mt-1 font-semibold leading-relaxed opacity-95">
            {factoryName}
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-white/15 backdrop-blur-xs rounded-full text-[11px] font-semibold text-white/95 border border-white/10">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            <span>ورود امن سازمانی با نام کاربری و پسورد</span>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-7 space-y-5">
          {errorMessage && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800 animate-in fade-in">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-semibold">{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            {/* Username Input */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5 text-xs">
                نام کاربری (تعیین‌شده توسط مدیر):
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="نام کاربری سازمانی خود را وارد نمایید..."
                  className="w-full pl-3 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                  autoFocus
                />
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {/* Password Input */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-slate-700 font-bold text-xs">
                  رمز عبور (Password):
                </label>
                <span className="text-[10px] text-slate-400">
                  مشخص‌شده توسط مدیر سیستم
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="رمز عبور خود را وارد نمایید"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition"
                />
                <Key className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-400 hover:text-slate-600 absolute left-3 top-2.5 p-0.5 rounded transition"
                  title={showPassword ? 'مخفی کردن' : 'نمایش رمز'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-extrabold rounded-xl shadow-md shadow-indigo-600/25 transition flex items-center justify-center gap-2 text-xs cursor-pointer"
            >
              <span>{isSubmitting ? 'در حال بررسی...' : 'ورود به سامانه'}</span>
              <ArrowRight className="w-4 h-4 rotate-180" />
            </button>
          </form>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px] text-slate-600 leading-relaxed">
            <span className="font-bold text-slate-800">راهنمای دسترسی:</span> نام کاربری، رمز عبور و مجوزهای ورود هر پرسنل منحصراً توسط مدیر اداری کارخانه در بخش <strong>تنظیمات و کاربران</strong> تعیین می‌شود.
          </div>
        </div>
      </div>

      <div className="mt-5 text-center space-y-1">
        <div className="text-xs text-slate-300 font-medium">
          کارخانه توس پیوند · سامانه اولویت پرداخت و گردش کارخانجات صنعتی
        </div>
        <div className="text-[11px] text-indigo-300/80 font-semibold">
          تولید شده توسط سید محمود سید محمدی
        </div>
      </div>
    </div>
  );
};

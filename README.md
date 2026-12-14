# PaymentFlowManager — سامانه اولویت پرداخت و صورت‌جلسات خرید کارخانه

سامانه شبکه محلی (بدون اینترنت) برای ثبت درخواست خرید انبار، تأیید الکترونیکی مدیر کارخانه، تکمیل مالی، درخواست وجه، صورت‌جلسه و اولویت‌بندی پرداخت.

- رابط کاربری: React 19 + TypeScript + Vite + Tailwind
- سرور: Node.js خالص (`node:http` + `node:sqlite`)، بدون هیچ پکیج npm در زمان اجرا
- پایگاه داده: SQLite در یک فایل
- نصب: یک فایل `setup.exe` که سرویس ویندوز هم می‌سازد
- سیستم‌عامل هدف: Windows Server 2025 / 2022 / 2019 / 2016، یا Windows 10/11 (۶۴ بیتی)

راهنمای نصب و بهره‌برداری برای کاربر نهایی: [`README-نصب.md`](README-نصب.md)

---

## ۱. ساختار پروژه

```
.
├── src/                        کد رابط کاربری (React + TypeScript)
│   ├── App.tsx                 چیدمان اصلی، تب‌ها و جریان کار
│   ├── components/             صفحه‌ها، جدول‌ها و مودال‌ها
│   ├── utils/storage.ts        لایه داده — ارتباط با سرور
│   ├── utils/priorityScorer.ts فرمول امتیاز اولویت (۷ عامل، قابل تنظیم)
│   ├── utils/permissions.ts    نقش‌ها و دسترسی‌ها
│   └── assets/fonts/           فونت وزیرمتن (محلی)
├── server/
│   ├── server.cjs              سرور برنامه (API + ورود کاربران + SQLite)
│   ├── public/                 خروجی ساخت رابط کاربری (خودکار، دست نزن)
│   └── data/                   پایگاه داده (خارج از گیت)
├── service/
│   ├── PfmService.cs           میزبان سرویس ویندوز
│   ├── PfmLauncher.cs          پنجره دسکتاپ روی سرور
│   ├── Setup.cs                نصب‌کننده
│   └── setup.manifest          درخواست دسترسی مدیر (UAC)
├── scripts/make_payload.py     بسته‌بندی فایل‌های نصب
├── build_all.sh                ساخت همه خروجی‌ها + setup.exe
├── index.html                  صفحه ورودی Vite
├── package.json
├── vite.config.ts              خروجی ساخت: server/public
└── e2e_test.mjs                تست دود مسیرهای اصلی API
```

---

## ۲. اجرای حالت توسعه

پیش‌نیاز: Node.js نسخه ۲۲ یا بالاتر (سرور از `node:sqlite` استفاده می‌کند).

```bash
npm install
node server/server.cjs          # سرور روی پورت ۳۰۰۰
./node_modules/.bin/vite        # رابط کاربری روی پورت ۵۱۷۳
```

در حالت توسعه، مرورگر را روی <http://localhost:5173> باز کن. درخواست‌های `/api` به پورت ۳۰۰۰ فرستاده می‌شوند.

---

## ۳. ساخت بسته نصب (`setup.exe`)

پیش‌نیازها: Node.js، Python 3، و کامپایلر C# ویندوز (`csc.exe` که همراه .NET Framework است).

```bash
bash build_all.sh
```

مراحل اسکریپت:

1. `vite build` — ساخت رابط کاربری در `server/public`
2. کامپایل `PfmService.exe` (میزبان سرویس ویندوز)
3. کامپایل `PfmLauncher.exe` (پنجره دسکتاپ)
4. چیدن فایل‌ها در `build/payload` همراه با `node.exe`
5. بسته‌بندی با `scripts/make_payload.py`
6. کامپایل `setup.exe` با همان بسته درونش

خروجی: `setup.exe` در ریشه پروژه. این فایل به اینترنت، `npm` یا نصب جداگانه Node.js روی سرور مقصد نیاز ندارد.

---

## ۴. متغیرهای محیطی سرور

| متغیر | پیش‌فرض | کاربرد |
|---|---|---|
| `PFM_PORT` | `3000` | پورت سرور |
| `PFM_HOST` | `0.0.0.0` | آدرس شنود (برای فقط لوکال: `127.0.0.1`) |
| `PFM_DATA_DIR` | `server/data` | مسیر پایگاه داده |
| `PFM_ADMIN_PASSWORD` | `admin123` | رمز کاربر `admin` هنگام اولین ساخت (نصب‌کننده یک رمز تصادفی می‌سازد و همین متغیر را به سرویس می‌دهد) |

---

## ۵. چه چیزی را کجا تغییر بدهم؟

| می‌خواهی چه کار کنی | فایل |
|---|---|
| فرمول امتیاز اولویت و وزن‌ها | `src/utils/priorityScorer.ts` |
| تب‌ها و جریان کار | `src/App.tsx` |
| فرم‌ها و جدول‌ها | `src/components/` |
| نقش‌ها و دسترسی‌ها | `src/utils/permissions.ts` |
| مسیرهای API و دیتابیس | `server/server.cjs` |
| نصب‌کننده و سرویس ویندوز | `service/*.cs` |
| متن راهنمای نصب | `README-نصب.md` |

بعد از هر تغییر در `src/`، دوباره `npm run build` یا `bash build_all.sh` را اجرا کن تا `server/public` به‌روز شود.

---

## ۶. ثبت تغییرات در گیت‌هاب

```bash
git add .
git commit -m "توضیح کوتاه تغییر"
git push
```

| شاخه | مخزن |
|---|---|
| `main` | https://github.com/medmod77/PaymentFlowManager |

`node_modules`، پایگاه داده (`server/data`)، لاگ‌ها و فایل‌های ساخت‌شده (`setup.exe`، `build/`) در گیت ذخیره نمی‌شوند؛ فایل `.gitignore` آن‌ها را رد می‌کند.

---

## ۷. نکات امنیتی

- سرور API بدون توکن و نشست است. هر کسی در شبکه می‌تواند داده‌ها را بخواند و تغییر دهد. برای محیط حساس، ورود با توکن را اضافه کن.
- رمز `admin` هنگام نصب به‌صورت تصادفی ساخته می‌شود و در `data/initial-admin-password.txt` نوشته می‌شود.
- سرور روی `0.0.0.0` گوش می‌دهد. اگر فقط دسترسی لوکال لازم است، `PFM_HOST=127.0.0.1` بگذار.
- پشتیبان‌گیری: فایل `server/data/paymentflow.db` را دوره‌ای کپی کن.

# PaymentFlowManager — سامانه اولویت‌بندی و پرداخت خرید کارخانه

سامانه ثبت درخواست خرید انبار، تأیید الکترونیکی مدیر کارخانه، تکمیل مالی، درخواست وجه، صورت‌جلسه و اولویت‌بندی پرداخت.
برنامه روی ویندوز سرور اجرا می‌شود و از شبکه محلی (LAN) در دسترس است.

- سرور: Node.js خالص، بدون هیچ پکیج بیرونی (`node:http` + `node:sqlite`)
- پایگاه داده: SQLite در فایل `app/data/paymentflow.db`
- رابط کاربری: صفحه React از پیش ساخته‌شده در `app/public`

---

## ۱. ساختار پروژه

```
.
├── app/
│   ├── server.cjs              ← کد کامل سرور (API + امتیازدهی + ورود کاربران)
│   ├── data/                   ← پایگاه داده SQLite (خارج از گیت)
│   └── public/
│       ├── index.html          ← صفحه ورودی
│       ├── priority.js         ← تب «اولویت‌بندی»
│       └── assets/             ← فایل‌های ساخته‌شده رابط کاربری (js, css, فونت)
├── runtime/
│   └── node.exe                ← Node.js پرتابل (خارج از گیت؛ با اسکریپت دانلود می‌شود)
├── scripts/
│   ├── fetch-runtime.ps1       ← دانلود Node.js در پوشه runtime
│   └── build-package.ps1       ← ساخت فایل ZIP آماده توزیع
├── install.bat                 ← نصب سرویس ویندوز + فایروال
├── uninstall.bat               ← حذف سرویس و فایروال
├── PfmLauncher.exe             ← میانبر اجرای برنامه روی سرور
├── PfmService.exe              ← اجرای برنامه به‌صورت سرویس
└── راهنمای-نصب.txt             ← راهنمای گام‌به‌گام نصب برای واحد IT
```

---

## ۲. اجرای آزمایشی روی سیستم خودت

پیش‌نیاز: Node.js نسخه ۲۲ یا بالاتر (نسخه فعلی بسته: v24).

```bat
runtime\node.exe app\server.cjs
```

سپس در مرورگر باز کن: <http://localhost:3000>

- اگر `runtime\node.exe` را نداری، اول این را اجرا کن:
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts\fetch-runtime.ps1
  ```
- اگر Node.js روی سیستم نصب است، می‌توانی از دستور `node app\server.cjs` هم استفاده کنی.

ورود اولیه: `admin` / `admin123` — بعد از اولین ورود رمز را عوض کن.

---

## ۳. ساخت بسته نصبی (ZIP)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-package.ps1
```

خروجی: `PaymentFlowManager-Server2025.zip` در ریشه پروژه. این فایل را روی سرور باز کن و `install.bat` را با دسترسی Administrator اجرا کن.
راهنمای کامل نصب در فایل `راهنمای-نصب.txt` است.

---

## ۴. متغیرهای محیطی

| متغیر | پیش‌فرض | کاربرد |
|---|---|---|
| `PFM_PORT` | `3000` | پورت سرور |
| `PFM_HOST` | `0.0.0.0` | آدرس شنود (برای فقط لوکال: `127.0.0.1`) |
| `PFM_DATA_DIR` | `app/data` | مسیر پایگاه داده |
| `PFM_ADMIN_PASSWORD` | `admin123` | رمز کاربر `admin` هنگام اولین ساخت |

---

## ۵. چه چیزی را چطور تغییر بدهم؟

| می‌خواهی چه کار کنی | فایل |
|---|---|
| فرمول امتیاز اولویت | `calculatePriorityScore` در `app/server.cjs` |
| افزودن یا تغییر API | `handleApi` در `app/server.cjs` |
| مجموعه‌های داده (requests، meetings و …) | آرایه `COLLECTIONS` در `app/server.cjs` |
| تب اولویت‌بندی (جدول، فیلتر، برچسب‌ها) | `app/public/priority.js` |
| متن یا تنظیمات نصب | `install.bat` / `uninstall.bat` |

⚠️ **محدودیت مهم:** فایل `app/public/assets/index-Ds9LB_9S.js` کد React است که **minify (فشرده) شده** و کد اصلی آن در این بسته نیست.
تغییر در آن سخت و پرخطر است. اگر می‌خواهی بخش‌های اصلی برنامه (فرم‌ها، تب‌ها، صفحه ورود) را توسعه بدهی، بهتر است رابط کاربری به‌صورت پروژه React با کد خوانا بازنویسی شود.

---

## ۶. همه‌چیز را در گیت‌هاب بگذار

```bat
git init
git add .
git commit -m "chore: initial commit of PaymentFlowManager"
git branch -M main
git remote add origin https://github.com/medmod77/PaymentFlowManager.git
git push -u origin main
```

ثبت تغییرات بعدی:

```bat
git add .
git commit -m "توضیح کوتاه تغییر"
git push
```

`runtime/node.exe`، پایگاه داده و فایل‌های ZIP به‌صورت خودکار نادیده گرفته می‌شوند (فایل `.gitignore`).

---

## ۷. نکته‌های امنیتی

- هیچ مسیر API توکن یا نشست (session) ندارد. هر کسی در شبکه می‌تواند داده‌ها را بخواند و تغییر دهد. برای استفاده واقعی، ورود با توکن لازم است.
- رمز پیش‌فرض `admin123` است و در نصب چاپ می‌شود. حتماً عوضش کن.
- پورت ۳۰۰۰ روی `0.0.0.0` باز است؛ اگر فقط سرور محلی لازم است `PFM_HOST=127.0.0.1` بگذار.
- پشتیبان‌گیری: هر هفته از `app/data/paymentflow.db` کپی بگیر (بهتر است سرویس را قبلش متوقف کنی).

---

## ۸. مجوز

مجوزی برای این پروژه تعیین نشده است. اگر مخزن عمومی است، یک فایل `LICENSE` اضافه کن.

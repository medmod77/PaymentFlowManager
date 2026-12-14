@echo off
setlocal enabledelayedexpansion

echo ============================================================
echo  PaymentFlowManager - نصب و راه‌اندازی سرویس ویندوز
echo  مناسب برای Windows Server 2025 / 2022 / 2019 / 2016
echo ============================================================
echo.

REM بررسی دسترسی ادمین
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo خطا: این اسکریپت نیاز به دسترسی Administrator دارد.
    echo لطفاً cmd یا PowerShell را با "Run as administrator" اجرا کنید.
    pause
    exit /b 1
)

set INSTALL_DIR=%~dp0
set SERVICE_NAME=PaymentFlowManager
set PORT=3000
set NODE_EXE=%INSTALL_DIR%runtime\node.exe
set SERVER_JS=%INSTALL_DIR%app\server.cjs
set DATA_DIR=%INSTALL_DIR%app\data

echo مسیر نصب: %INSTALL_DIR%
echo نام سرویس: %SERVICE_NAME%
echo پورت: %PORT%
echo.

REM بررسی وجود فایل‌های ضروری
if not exist "%NODE_EXE%" (
    echo خطا: فایل node.exe یافت نشد در %NODE_EXE%
    pause
    exit /b 1
)
if not exist "%SERVER_JS%" (
    echo خطا: فایل server.cjs یافت نشد در %SERVER_JS%
    pause
    exit /b 1
)

REM توقف و حذف سرویس قبلی در صورت وجود
echo بررسی و حذف سرویس قبلی...
sc stop %SERVICE_NAME% >nul 2>&1
timeout /t 2 /nobreak >nul
sc delete %SERVICE_NAME% >nul 2>&1

REM ایجاد پوشه داده
if not exist "%DATA_DIR%" mkdir "%DATA_DIR%"

REM ایجاد سرویس ویندوز
echo ایجاد سرویس ویندوز: %SERVICE_NAME%...
sc create %SERVICE_NAME% binPath= "\"%NODE_EXE%\" \"%SERVER_JS%\"" DisplayName= "PaymentFlowManager Server" start= auto
if %errorLevel% neq 0 (
    echo خطا در ایجاد سرویس.
    pause
    exit /b 1
)

REM تنظیم توضیحات سرویس
sc description %SERVICE_NAME% "PaymentFlowManager - سامانه اولویت‌بندی و پرداخت خرید کارخانه (پورت %PORT%)"

REM باز کردن پورت در فایروال ویندوز
echo باز کردن پورت %PORT% در فایروال ویندوز...
netsh advfirewall firewall add rule name="PaymentFlowManager" dir=in action=allow protocol=TCP localport=%PORT% profile=any
if %errorLevel% neq 0 (
    echo هشدار: خطا در تنظیم فایروال. ممکن است نیاز به تنظیم دستی باشد.
)

REM شروع سرویس
echo شروع سرویس...
sc start %SERVICE_NAME%
if %errorLevel% neq 0 (
    echo هشدار: سرویس ایجاد شد اما در شروع مشکل دارد. لطفاً Event Viewer را بررسی کنید.
) else (
    echo.
    echo ============================================================
    echo  نصب با موفقیت انجام شد!
    echo ============================================================
    echo.
    echo سرویس PaymentFlowManager در حال اجراست.
    echo برنامه در دسترس است از طریق:
    echo   - لوکال:   http://localhost:%PORT%
    echo   - شبکه:   http://[IP-Server]:%PORT%
    echo.
    echo ورود اولیه: admin / admin123
    echo پس از ورود حتماً رمز عبور را در تنظیمات تغییر دهید.
    echo.
)

echo برای مدیریت سرویس:
echo   sc query PaymentFlowManager   (بررسی وضعیت)
echo   sc stop PaymentFlowManager    (توقف)
echo   sc start PaymentFlowManager   (شروع مجدد)
echo.

pause
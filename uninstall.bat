@echo off
setlocal

echo ============================================================
echo  PaymentFlowManager - حذف کامل سرویس و فایل‌ها
echo ============================================================
echo.

REM بررسی دسترسی ادمین
net session >nul 2>&1
if %errorLevel% neq 0 (
    echo خطا: این اسکریپت نیاز به دسترسی Administrator دارد.
    pause
    exit /b 1
)

set SERVICE_NAME=PaymentFlowManager
set INSTALL_DIR=%~dp0

echo هشدار: این عملیات سرویس و تمام داده‌ها را حذف می‌کند.
echo مسیر: %INSTALL_DIR%
echo.
set /p CONFIRM="آیا مطمئن هستید؟ (Y/N): "
if /i not "%CONFIRM%"=="Y" (
    echo عملیات لغو شد.
    pause
    exit /b 0
)

echo.
echo توقف سرویس...
sc stop %SERVICE_NAME% >nul 2>&1
timeout /t 2 /nobreak >nul

echo حذف سرویس...
sc delete %SERVICE_NAME% >nul 2>&1

echo حذف قانون فایروال...
netsh advfirewall firewall delete rule name="PaymentFlowManager" >nul 2>&1

echo.
echo سرویس و قانون فایروال حذف شد.
echo برای حذف کامل فایل‌ها، پوشه %INSTALL_DIR% را به صورت دستی حذف کنید.
echo.
pause
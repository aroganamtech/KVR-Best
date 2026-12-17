@echo off
setlocal EnableDelayedExpansion
REM ============================================================
REM  KVR BEST - connect the phone to the backend over USB (no Wi-Fi, no internet needed)
REM  Runs:  adb reverse tcp:5000 tcp:5000   then verifies it.
REM  Usage: plug in the phone, run this file, keep "npm run dev" running in web\backend.
REM         Optional: connect-phone-usb.bat 5000   (another port)
REM ============================================================
set PORT=5000
if not "%~1"=="" set PORT=%~1

REM ---- 1. find adb ------------------------------------------------
set ADB=
where adb >nul 2>nul && set ADB=adb
if not defined ADB if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if not defined ADB if defined ANDROID_HOME if exist "%ANDROID_HOME%\platform-tools\adb.exe" set "ADB=%ANDROID_HOME%\platform-tools\adb.exe"
if not defined ADB if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platform-tools\adb.exe" set "ADB=%ANDROID_SDK_ROOT%\platform-tools\adb.exe"
if not defined ADB (
  echo [ERROR] ADB is not installed or not found.
  echo         Install "Android SDK Platform-Tools" ^(or Android Studio^) and run this file again.
  echo         Looked in PATH and %%LOCALAPPDATA%%\Android\Sdk\platform-tools
  goto :fail
)
echo [OK] ADB found: %ADB%

REM ---- 2. restart adb and look for a phone ------------------------
"%ADB%" kill-server >nul 2>nul
"%ADB%" start-server >nul 2>nul

set STATE=
set SERIAL=
for /f "skip=1 tokens=1,2" %%A in ('"%ADB%" devices') do (
  if not "%%B"=="" if not defined SERIAL (
    set SERIAL=%%A
    set STATE=%%B
  )
)
if not defined SERIAL (
  echo [ERROR] No Android phone detected.
  echo         - Plug the phone in with a data USB cable ^(not a charge-only cable^).
  echo         - Phone: Settings ^> About phone ^> tap "Build number" 7 times, then
  echo           Settings ^> Developer options ^> turn ON "USB debugging".
  goto :fail
)
if /i "!STATE!"=="unauthorized" (
  echo [ERROR] The phone is connected but NOT authorised.
  echo         Unlock the phone and tap "Allow" on the "Allow USB debugging?" prompt
  echo         ^(tick "Always allow from this computer"^), then run this file again.
  goto :fail
)
if /i "!STATE!"=="offline" (
  echo [ERROR] The phone shows as OFFLINE. Unplug and re-plug the cable, then run this file again.
  goto :fail
)
if /i not "!STATE!"=="device" (
  echo [ERROR] Unexpected phone state: !STATE!
  goto :fail
)
echo [OK] Phone detected and authorised: !SERIAL!

REM ---- 3. port forwarding -----------------------------------------
"%ADB%" -s !SERIAL! reverse tcp:%PORT% tcp:%PORT% >nul
if errorlevel 1 (
  echo [ERROR] adb reverse failed.
  goto :fail
)

REM ---- 4. verify ----------------------------------------------------
"%ADB%" -s !SERIAL! reverse --list | findstr /C:"tcp:%PORT%" >nul
if errorlevel 1 (
  echo [ERROR] Port forwarding could not be verified.
  goto :fail
)
echo [OK] adb reverse active:
"%ADB%" -s !SERIAL! reverse --list

REM ---- 5. is the backend running on this PC? ------------------------
powershell -NoProfile -Command "try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://localhost:%PORT%/api/health).StatusCode } catch { exit 1 }" >nul 2>nul
if errorlevel 1 (
  echo [WARN] The backend is not answering on this PC yet. Start it: npm run dev  ^(in web\backend^)
) else (
  echo [OK] Backend answers on http://localhost:%PORT%/api/health
)

echo.
echo SUCCESS - USB connection ready. The phone reaches the backend at http://127.0.0.1:%PORT%/api
echo This works without Wi-Fi or internet. In the app keep "Automatic" or choose "USB cable only".
echo Note: the backend also re-applies this forwarding by itself every few seconds while it runs.
echo.
pause
exit /b 0

:fail
echo.
echo FAILED - USB connection was not set up.
pause
exit /b 1

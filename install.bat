@echo off
rem SUNSET CMS one-click install (Windows)
rem Usage: double-click this file, or run:
rem   install.bat [-ResetData|-KeepData|-Yes] [-DryRun]
rem Existing data handling is chosen with Y/N (same concept as the
rem CMS_RESET_EXISTING_DATA=Y|N value in deploy\compose\install-options.env):
rem   Y (-ResetData, or -Yes): delete existing SUNSET CMS data (containers,
rem     volumes, secret .env, initial-admin file) and install everything fresh.
rem   N (-KeepData): keep existing data, build and deploy updated source only;
rem     anything not created yet is created.
rem With no choice given, existing data prompts Y/N at run time (default N);
rem non-interactive runs default to N and never delete data.
rem Installs Podman via winget, starts the Podman machine (WSL2),
rem builds images, applies the Y/N choice, prepares secrets, starts the stack.
rem See scripts\install.ps1 for details and exit codes.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
echo %* | findstr /I /C:"-DryRun" >nul
if "%EXIT_CODE%"=="0" if errorlevel 1 (
  echo.
  echo [install] Done. Check the admin account and URLs printed above, then press any key to close.
  pause
)
if "%EXIT_CODE%"=="9" (
  echo.
  echo [install] Cancelled or invalid Y/N choice. Existing data was kept.
  pause
) else if not "%EXIT_CODE%"=="0" (
  echo.
  echo [install] Failed with exit code %EXIT_CODE%. See the message above for the cause and next step.
  pause
)
exit /b %EXIT_CODE%

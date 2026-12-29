@echo off
rem SUNSET CMS one-click full setup (Windows)
rem Usage: double-click this file, or run: full-setup.bat [-Yes] [-DryRun]
rem WARNING: every run deletes existing SUNSET CMS data (containers,
rem volumes, secret .env, initial-admin file) and registers it fresh.
rem Existing data asks for confirmation first (default: cancel);
rem non-interactive runs abort unless -Yes is given.
rem Installs Podman via winget, starts the Podman machine (WSL2),
rem builds images, resets data, generates secrets, starts the stack.
rem See scripts\full-setup.ps1 for details and exit codes.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\full-setup.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
echo %* | findstr /I /C:"-DryRun" >nul
if "%EXIT_CODE%"=="0" if errorlevel 1 (
  echo.
  echo [full-setup] Done. Check the admin account and URLs printed above, then press any key to close.
  pause
)
if "%EXIT_CODE%"=="9" (
  echo.
  echo [full-setup] Cancelled. Existing data was kept.
  pause
) else if not "%EXIT_CODE%"=="0" (
  echo.
  echo [full-setup] Failed with exit code %EXIT_CODE%. See the message above for the cause and next step.
  pause
)
exit /b %EXIT_CODE%

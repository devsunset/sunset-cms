@echo off
rem Sunset CMS one-click full setup (Windows)
rem Usage: double-click this file, or run: full-setup.bat [-DryRun]
rem Installs Podman via winget, starts the Podman machine (WSL2),
rem generates secrets, builds images and starts the full stack.
rem See scripts\full-setup.ps1 for details and exit codes.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\full-setup.ps1" %*
set "EXIT_CODE=%ERRORLEVEL%"
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [full-setup] Failed with exit code %EXIT_CODE%. See the message above for the cause and next step.
  pause
)
exit /b %EXIT_CODE%

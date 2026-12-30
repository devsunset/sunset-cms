@echo off
rem SUNSET CMS worker module update (Windows)
rem Usage: run_deploy\update-worker.bat [-Pull] [-DryRun]
rem Delegates to run_deploy\update-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0.."
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_deploy\update-module.ps1" worker %*
exit /b %ERRORLEVEL%

@echo off
rem SUNSET CMS api-publish module update (Windows)
rem Usage: update-api-publish.bat [-Pull] [-DryRun]
rem Delegates to scripts\update-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update-module.ps1" api-publish %*
exit /b %ERRORLEVEL%

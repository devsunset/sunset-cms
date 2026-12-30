@echo off
rem SUNSET CMS api-author module update (Windows)
rem Usage: update-api-author.bat [-Pull] [-DryRun]
rem Delegates to scripts\update-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update-module.ps1" api-author %*
exit /b %ERRORLEVEL%

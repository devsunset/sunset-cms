@echo off
rem SUNSET CMS fe-author module update (Windows)
rem Usage: update-fe-author.bat [-Pull] [-DryRun]
rem Delegates to scripts\update-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0"
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\update-module.ps1" fe-author %*
exit /b %ERRORLEVEL%

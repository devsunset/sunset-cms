@echo off
rem SUNSET CMS api-publish module update (Windows)
rem Usage: run_deploy\update-api-publish.bat [-Pull] [-DryRun]
rem Delegates to run_deploy\update-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0.."
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_deploy\update-module.ps1" api-publish %*
exit /b %ERRORLEVEL%

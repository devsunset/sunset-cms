@echo off
rem SUNSET CMS api-author module deploy (Windows)
rem Usage: run_deploy\deploy-api-author.bat [-Pull] [-DryRun]
rem Delegates to run_deploy\deploy-module.ps1.
rem Other modules, data (volumes) and secrets are kept.
setlocal
cd /d "%~dp0.."
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy-module.ps1" api-author %*
exit /b %ERRORLEVEL%

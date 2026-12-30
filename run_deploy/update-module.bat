@echo off
rem SUNSET CMS module update (Windows)
rem Usage: run_deploy\update-module.bat <module...> [-Pull] [-DryRun]
rem        run_deploy\update-module.bat -List
rem Modules: api-author api-publish worker fe-author fe-publish
rem          publish-proxy nginx backend frontend all changed
rem Rebuilds only the named modules and replaces only their containers.
rem Data (volumes) and secrets (deploy\compose\.env) are kept.
rem For a fresh reset install use full-setup.bat instead.
rem See run_deploy\update-module.ps1 for details.
setlocal
cd /d "%~dp0.."
chcp 65001 >nul
if "%~1"=="" (
  powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_deploy\update-module.ps1"
  echo.
  echo [update-module] Specify a module, e.g. run_deploy\update-module.bat api-author
  pause
  exit /b 1
)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0run_deploy\update-module.ps1" %*
exit /b %ERRORLEVEL%

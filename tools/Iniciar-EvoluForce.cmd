@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js para iniciar o servidor local.
  pause
  exit /b 1
)
if exist "%~dp0abrir-pwa-local.cjs" (
  node "%~dp0abrir-pwa-local.cjs"
) else (
  node "%~dp0tools\abrir-pwa-local.cjs"
)
pause

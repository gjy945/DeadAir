@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22+ first. & pause & exit /b 1)
node -e "require.resolve('ws');require.resolve('resedit')" >nul 2>&1
if errorlevel 1 (
  call npm ci --omit=dev
  if errorlevel 1 (pause & exit /b 1)
)
node scripts\desktop.mjs
if errorlevel 1 (pause & exit /b 1)
start "" explorer.exe "%CD%\dist"

@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22+ first. & pause & exit /b 1)
if not exist node_modules\ws\wrapper.mjs call npm ci --omit=dev
node scripts\desktop.mjs
if errorlevel 1 (pause & exit /b 1)
start "" explorer.exe "%CD%\dist"

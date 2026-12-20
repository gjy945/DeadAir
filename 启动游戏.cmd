@echo off
chcp 65001 >nul
cd /d "%~dp0"
if exist "runtime\node.exe" (
  "runtime\node.exe" launch.mjs
) else (
  node launch.mjs
)
if errorlevel 1 pause

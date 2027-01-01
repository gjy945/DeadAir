@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul 2>&1
set "PYTHONUTF8=1"
set "PYTHONUNBUFFERED=1"
set "PYTHONIOENCODING=utf-8"
set "DA_BUILD_LOG=%TEMP%\DeadAir-Build-Windows.log"
set "DA_PUSHED="
set "rc=1"
echo Dead Air - Unreal Engine 5.7.4 - Windows
pushd "%~dp0"
if errorlevel 1 goto badpath
set "DA_PUSHED=yes"
if not exist "Saved\Logs\." mkdir "Saved\Logs" 2>nul
> "Saved\Logs\Build-Windows.log" echo Dead Air - Windows build
if errorlevel 1 goto badpath
set "DA_BUILD_LOG=%CD%\Saved\Logs\Build-Windows.log"
echo Log file "%DA_BUILD_LOG%"
if not exist "Tools\windows_release.py" goto incomplete
if not exist "DeadAir.uproject" goto incomplete
echo Checking for 64-bit Python 3.11...
set "probe=import sys;sys.exit(0 if sys.version_info[:2]==(3,11) and sys.maxsize>4294967296 else 1)"
py.exe -3.11 -c "%probe%" >>"%DA_BUILD_LOG%" 2>&1
if not errorlevel 1 goto usepy
set "exe=%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
if not exist "%exe%" goto machine
"%exe%" -c "%probe%" >>"%DA_BUILD_LOG%" 2>&1
if not errorlevel 1 goto usepython
:machine
set "exe=%ProgramFiles%\Python311\python.exe"
if not exist "%exe%" goto onpath
"%exe%" -c "%probe%" >>"%DA_BUILD_LOG%" 2>&1
if not errorlevel 1 goto usepython
:onpath
set "exe=python.exe"
"%exe%" -c "%probe%" >>"%DA_BUILD_LOG%" 2>&1
if not errorlevel 1 goto usepython
set "why=Python 3.11 x64 not found. Install Python 3.11 x64 with the Python Launcher and try again."
goto failed
:usepy
py.exe -3.11 -u "Tools\windows_release.py" %*
set "rc=%errorlevel%"
goto result
:usepython
"%exe%" -u "Tools\windows_release.py" %*
set "rc=%errorlevel%"
goto result
:badpath
set "why=Cannot open or write to the project folder. Extract the full repository to a writable local folder."
goto failed
:incomplete
set "why=Missing project files. Extract the complete repository before starting this script."
:failed
echo ERROR - %why%
>>"%DA_BUILD_LOG%" echo ERROR - %why%
:result
echo.
if not "%rc%"=="0" echo BUILD FAILED - exit code %rc%
>>"%DA_BUILD_LOG%" echo Exit code %rc%
echo Log file "%DA_BUILD_LOG%"
if defined DA_PUSHED popd
if not "%DEADAIR_BUILD_UNATTENDED%"=="1" pause
exit /b %rc%

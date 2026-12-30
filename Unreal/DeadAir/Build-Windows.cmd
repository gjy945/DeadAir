@echo off
setlocal
pushd "%~dp0" || exit /b 1
chcp 65001 >nul
set "PYTHONUTF8=1"
where py.exe >nul 2>&1
if errorlevel 1 (
    python Tools\windows_release.py %*
) else (
    py -3.11 Tools\windows_release.py %*
)
set "result=%errorlevel%"
if not "%result%"=="0" echo Build failed. See the first error above. Python 3.11 and UE 5.7.4 are required.
popd
pause
exit /b %result%

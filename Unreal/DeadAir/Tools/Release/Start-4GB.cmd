@echo off
setlocal EnableExtensions DisableDelayedExpansion
pushd "%~dp0" || exit /b 1
if not exist "DeadAir-UE.exe" if exist "DeadAir\DeadAir-UE.exe" cd /d "DeadAir"
if not exist "DeadAir\Binaries\Win64\DeadAir.exe" goto :missing
if exist ".deadair-update\pending.json" goto :pending
set "entry=DeadAir-UE.exe"
if not exist "%entry%" if not exist "DeadAir.update" set "entry=DeadAir.exe"
if not exist "%entry%" goto :missing
echo Dead Air - DirectX 11 / 1280 x 720 / low VRAM
".\%entry%" -dx11 -sm5 -windowed -ResX=1280 -ResY=720 -ForceRes -ini:Engine:[SystemSettings]:r.Streaming.PoolSize=768,[SystemSettings]:r.VolumetricFog.GridPixelSize=8,[SystemSettings]:r.VolumetricFog.GridSizeZ=96,[SystemSettings]:r.AntiAliasingMethod=2,[SystemSettings]:r.Shadow.Virtual.Enable=0,[SystemSettings]:r.Lumen.ScreenProbeGather.DownsampleFactor=16,[SystemSettings]:r.Lumen.ScreenProbeGather.TracingOctahedronResolution=8,[SystemSettings]:r.Lumen.Reflections.DownsampleFactor=2,[SystemSettings]:r.Lumen.TranslucencyReflections.FrontLayer.Enable=0,[SystemSettings]:fx.Cascade.GpuSpriteDynamicAllocations=1 %*
set "rc=%errorlevel%"
if not "%rc%"=="0" goto :failed
popd
exit /b 0

:pending
echo A game update is incomplete. Close the game and start the updater first.
goto :stop
:missing
echo Place Start-4GB.cmd in the extracted game folder next to DeadAir.exe.
goto :stop
:failed
echo The game closed with code %rc%.
echo See the most recent DeadAir.log under Saved\Logs.
:stop
popd
pause
exit /b 1

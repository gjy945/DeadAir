#include "PlayMeter.h"
#include "DAStation.h"
#include "HAL/PlatformApplicationMisc.h"
#include "HAL/FileManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "DynamicRHI.h"
#include "RenderTimer.h"
#include "RHI.h"
#include "RHIStats.h"

namespace {
FString MakeStatsFile() {
#if PLATFORM_WINDOWS
    const FString Root=FPaths::Combine(FPlatformProcess::UserSettingsDir(),TEXT("DeadAir"));
#else
    const FString Root=FPaths::ProjectSavedDir();
#endif
    const FString Directory=FPaths::Combine(Root,TEXT("Playtests"));
    if(!IFileManager::Get().MakeDirectory(*Directory,true))return {};
    const FString File=FPaths::Combine(Directory,FString::Printf(TEXT("run-%s-%u.csv"),
        *FDateTime::UtcNow().ToString(TEXT("%Y%m%d-%H%M%S")),FPlatformProcess::GetCurrentProcessId()));
    const FString Header=TEXT("level,mode,reason,width,height,screenPct,shadows,gi,reflections,frames,activeSec,fps,low1,p95Ms,p99Ms,worstMs,over50,over100,gameP95Ms,renderP95Ms,gpuP95Ms,localReads,localOver,localPeakMiB,minBudgetMiB,minFreeMiB,adapter\n");
    if(!FFileHelper::SaveStringToFile(Header,*File,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM))return {};
    UE_LOG(LogTemp,Display,TEXT("PlayStats %s"),*File);
    return File;
}
FString Number(double V) {return FString::Printf(TEXT("%.3f"),V);}
FString P95(DAPlayback::Times& Timings) {
    if(Timings.Samples.empty())return {};
    Timings.Finish();return Number(Timings.Rank(95));
}
}

TSharedPtr<FDAPlayMeter> FDAPlayMeter::Begin(const FString& Level) {
    const TCHAR* Cmd=FCommandLine::Get();
    if(!FParse::Param(Cmd,TEXT("DAPlayStats")) || !FApp::CanEverRender() ||
       FParse::Param(Cmd,TEXT("NullRHI")) || FParse::Param(Cmd,TEXT("DACrewProbe")) ||
       FParse::Param(Cmd,TEXT("DAStationCheck")) || FParse::Param(Cmd,TEXT("DATransferCheck")) ||
       FParse::Param(Cmd,TEXT("DADeskCheck")))return {};
    FString Still;
    if(FParse::Value(Cmd,TEXT("DAStill="),Still))return {};
    auto Meter=MakeShared<FDAPlayMeter>();
    Meter->Map=Level;
    return Meter;
}

void FDAPlayMeter::Tick(const ADADesk& Owner) {
    if(Failed.Load())return;
    if(Owner.Screen!=ADADesk::Page::Play || !Owner.GetPawn() || Owner.Caught() ||
       !FPlatformApplicationMisc::IsThisApplicationForeground()) {
        Cut(TEXT("inactive"));return;
    }
    const double Now=FPlatformTime::Seconds();
    if(Timer.Previous<0.) {
        if(File.IsEmpty()) {
            static const FString Path=MakeStatsFile();
            if(Path.IsEmpty()) {
                Failed=true;
                UE_LOG(LogTemp,Warning,TEXT("Cannot create local playtest file"));return;
            }
            File=Path;
        }
        Role=!Owner.InCrew()?TEXT("solo"):Owner.HasAuthority()?TEXT("host"):TEXT("guest");
        Owner.GetViewportSize(Size.X,Size.Y);
        auto Get=[](const TCHAR* Name) {
            auto* Var=IConsoleManager::Get().FindConsoleVariable(Name);
            return Var?Var->GetFloat():-1.f;
        };
        Shadow=int32(Get(TEXT("sg.ShadowQuality")));
        GI=int32(Get(TEXT("sg.GlobalIlluminationQuality")));
        Reflection=int32(Get(TEXT("sg.ReflectionQuality")));
        Scale=Get(TEXT("r.ScreenPercentage"));
    }
#if PLATFORM_WINDOWS
    if(Now>=NextRead) {
        DAMemory::Poll(Video);
        NextRead=Now+.12;
    }
#endif
    if(Timer.Previous<0.) {Timer.Advance(FPlatformTime::Seconds());return;}
    Frame.Add(Timer.Advance(Now));
    auto Sample=[](DAPlayback::Times& Counter,uint32 Cycles) {
        if(Cycles)Counter.Add(FPlatformTime::ToMilliseconds(Cycles));
    };
    Sample(Game,GGameThreadTime);Sample(Render,GRenderThreadTime);
    Sample(Gpu,RHIGetGPUFrameCycles());
    if(Frame.TotalMs>=30000.) {
        Cut(TEXT("interval"));
        // Keep the frame spanning two adjacent 30 s intervals. Only a
        // genuine pause, change of controller or loss of focus breaks time.
        Timer.Advance(Now);
    }
}

void FDAPlayMeter::Cut(const TCHAR* Reason) {
    Timer.Break();
    if(Frame.Samples.empty() || Failed.Load()) {Video={};NextRead=0.;return;}
    Frame.Finish();
    const FString GpuName=GRHIAdapterName.Replace(TEXT("\""),TEXT("\"\""));
    const auto MiB=[&](double Bytes){return Video.Reads?Number(Bytes/1048576.):FString();};
    const TArray<FString> Fields={Map,Role,FString(Reason),LexToString(Size.X),LexToString(Size.Y),
        Number(Scale),LexToString(Shadow),LexToString(GI),LexToString(Reflection),
        LexToString(Frame.Samples.size()),Number(Frame.TotalMs*.001),Number(Frame.Fps()),
        Number(Frame.LowOne()),Number(Frame.Rank(95)),Number(Frame.Rank(99)),Number(Frame.Rank(100)),
        LexToString(Frame.Long50),LexToString(Frame.Long100),P95(Game),P95(Render),P95(Gpu),
        LexToString(Video.Reads),Video.Reads?LexToString(Video.Over):FString(),MiB(Video.Peak),
        MiB(Video.MinimumBudget),MiB(Video.LeastFree),FString::Printf(TEXT("\"%s\""),*GpuName)};
    const FString Line=FString::Join(Fields,TEXT(","))+TEXT("\n");
    // No disk writes on an active frame. Wait for the ordered writes when
    // the controller releases this meter, including quit and map changes.
    Writes.Launch(UE_SOURCE_LOCATION,[this,Line] {
        if(!FFileHelper::SaveStringToFile(Line,*File,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,
            &IFileManager::Get(),FILEWRITE_Append)) {
            Failed.Store(true);
            UE_LOG(LogTemp,Warning,TEXT("Cannot append local playtest file %s"),*File);
        }
    },UE::Tasks::ETaskPriority::BackgroundNormal);
    Frame={};Gpu={};Game={};Render={};Video={};NextRead=0.;
}

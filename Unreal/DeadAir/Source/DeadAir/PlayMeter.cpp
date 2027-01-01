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
    const FString Introduction=TEXT("失频   实玩记录\r\n")
        TEXT("每行记录一个游玩片段。重新进关会重新计时。打开菜单、观战和切到别的窗口不计时。\r\n")
        TEXT("本次进关的平均帧率按总帧数和总时长计算。后面的帧时间、1% 低帧和显存只统计这一段。\r\n")
        TEXT("显存余量使用驱动在同一时刻给出的预算和占用。负数表示超过预算。没有读数时不作推断。\r\n");
    if(!FFileHelper::SaveStringToFile(Introduction,*FPaths::ChangeExtension(File,TEXT("txt")),FFileHelper::EEncodingOptions::ForceUTF8))
        UE_LOG(LogTemp,Warning,TEXT("Cannot create the optional playtest summary"));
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
    // Reuse the sorted samples. A fresh controller always starts a new visit,
    // including a retry of the same map. No global per-frame history.
    const bool First=Visit.Frames==0;
    Visit.Add(Frame);
    const int64 Decis=FMath::RoundToInt64(Visit.Milliseconds/100.);
    const FString Side=Role==TEXT("solo")?TEXT("单人"):Role==TEXT("host")?TEXT("房主"):TEXT("队友");
    const FString Stop=FCString::Strcmp(Reason,TEXT("ending"))==0?TEXT("片尾"):
        FCString::Strcmp(Reason,TEXT("travel"))==0?TEXT("转场"):
        FCString::Strcmp(Reason,TEXT("menu"))==0?TEXT("菜单"):
        FCString::Strcmp(Reason,TEXT("inactive"))==0?TEXT("中断"):
        FCString::Strcmp(Reason,TEXT("interval"))==0?TEXT("进行中"):TEXT("退出");
    FString Summary;
    if(First)Summary=FString::Printf(TEXT("\r\n%s    %s    %s\r\n"),*Map,*Side,*GRHIAdapterName);
    Summary+=FString::Printf(TEXT("  %s  本次进关 %lld分%04.1f秒  平均 %.1f FPS  超过100毫秒共 %u 帧\r\n"),
        *Stop,static_cast<long long>(Decis/600),double(Decis%600)/10.,Visit.Fps(),Visit.Long100);
    Summary+=FString::Printf(TEXT("    本段 %.1f秒  %d×%d  渲染 %.0f%%  阴影/全局光照/反射 %d/%d/%d  %.1f FPS  1%% 低帧 %.1f  帧时间 P95 %.1f 毫秒  最慢 %.1f 毫秒\r\n"),
        Frame.TotalMs*.001,Size.X,Size.Y,Scale,Shadow,GI,Reflection,Frame.Fps(),Frame.LowOne(),Frame.Rank(95),Frame.Rank(100));
    auto Cost=[](const DAPlayback::Times& Window) {
        return Window.Samples.empty()?FString(TEXT("无数据")):FString::Printf(TEXT("%.1f"),Window.Rank(95));
    };
    Summary+=FString::Printf(TEXT("    P95 毫秒  游戏线程 %s  渲染线程 %s  GPU %s    "),*Cost(Game),*Cost(Render),*Cost(Gpu));
    Summary+=Video.Reads?FString::Printf(TEXT("显存峰值 %.0f MiB  最少余量 %.0f MiB  超预算 %u/%u 次\r\n"),
        Video.Peak/1048576.,Video.LeastFree/1048576.,Video.Over,Video.Reads):FString(TEXT("显存无读数\r\n"));
    // No disk writes on an active frame. Wait for the ordered writes when
    // the controller releases this meter, including quit and map changes.
    Writes.Launch(UE_SOURCE_LOCATION,[this,Line,Summary=MoveTemp(Summary)] {
        if(!FFileHelper::SaveStringToFile(Line,*File,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,
            &IFileManager::Get(),FILEWRITE_Append)) {
            Failed.Store(true);
            UE_LOG(LogTemp,Warning,TEXT("Cannot append local playtest file %s"),*File);
        }
        if(!TextUnavailable.Load() && !FFileHelper::SaveStringToFile(Summary,*FPaths::ChangeExtension(File,TEXT("txt")),
            FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,&IFileManager::Get(),FILEWRITE_Append)) {
            TextUnavailable.Store(true);
            UE_LOG(LogTemp,Warning,TEXT("Cannot append local playtest summary"));
        }
    },UE::Tasks::ETaskPriority::BackgroundNormal);
    Frame={};Gpu={};Game={};Render={};Video={};NextRead=0.;
}

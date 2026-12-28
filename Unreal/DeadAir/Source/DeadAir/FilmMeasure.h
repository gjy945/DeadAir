#pragma once
#if WITH_EDITOR
#include "CoreMinimal.h"
#include "DynamicRHI.h"
#include "RenderUtils.h"
#include "RHI.h"
#include "RHIStats.h"
#include "RHICommandList.h"
#include "RenderingThread.h"
#include "Misc/CoreDelegates.h"
#include "Scalability.h"

// The harness measures game-loop intervals after shader compilation
// has finished. GPU times may be unavailable on a software/legacy Vulkan path.
struct FFilmMeasure {
    static void Configure() {
        if (!FParse::Param(FCommandLine::Get(),TEXT("DAHighest"))) return;
        Scalability::FQualityLevels Q;
        Q.SetFromSingleQualityLevelRelativeToMax(0);
        Q.ResolutionQuality=100.f;
        Scalability::SetQualityLevels(Q,true);
    }
    static void EndCapture() {
        // Never tear down the Vulkan query pools from DrawHUD while a
        // viewport is still drawing. The fence is outside the sample.
        static FDelegateHandle Pending;
        if (Pending.IsValid()) return;
        Pending=FCoreDelegates::OnEndFrame.AddLambda([] {
            FCoreDelegates::OnEndFrame.Remove(Pending);
            ENQUEUE_RENDER_COMMAND(DAFinishStill)([](FRHICommandListImmediate& Commands){
                Commands.SubmitAndBlockUntilGPUIdle();
            });
            FlushRenderingCommands();
            FPlatformMisc::RequestExit(false);
        });
    }
    static bool Finished(const FString& Label,int32 Width,int32 Height) {
        static int32 Frames=[]() {
            int32 Value=0;
            FParse::Value(FCommandLine::Get(),TEXT("DAFrames="),Value);
            return FMath::Clamp(Value,0,3600);
        }();
        if (!Frames) return true;
        static double Previous=0;
        static TArray<double> Intervals,Gpu;
        static uint64 Textures=0,Streaming=0;
        static int64 PoolOver=0;
        const double Now=FPlatformTime::Seconds();
        if (Previous>0) Intervals.Add((Now-Previous)*1000.);
        Previous=Now;
        const uint32 Cycles=RHIGetGPUFrameCycles();
        // RHIGetGPUFrameCycles returns Cycles32. On Linux the tick size of
        // Cycles64 differs, so using ToMilliseconds64 here underreports GPU time.
        if (Cycles) Gpu.Add(FPlatformTime::ToMilliseconds(Cycles));
        FTextureMemoryStats Heap;
        RHIGetTextureMemoryStats(Heap);
        Textures=FMath::Max(Textures,Heap.StreamingMemorySize+Heap.NonStreamingMemorySize);
        Streaming=FMath::Max(Streaming,Heap.StreamingMemorySize);
        if (Heap.IsUsingLimitedPoolSize())
            PoolOver=FMath::Max(PoolOver,int64(Heap.StreamingMemorySize)-Heap.TexturePoolSize);
        if (Intervals.Num()<Frames) return false;
        Intervals.Sort();
        Gpu.Sort();
        double Sum=0;
        for (double Ms:Intervals) Sum+=Ms;
        int32 SlowCount=FMath::DivideAndRoundUp(Frames,100);
        double SlowSum=0;
        for(int32 I=0;I<SlowCount;++I) SlowSum+=Intervals[Frames-1-I];
        auto Quantile=[](const TArray<double>& Values,double Q) {
            return Values.IsEmpty() ? -1. : Values[FMath::CeilToInt(Q*Values.Num())-1];
        };
        auto CVar=[](const TCHAR* Name) {
            const auto* Value=IConsoleManager::Get().FindConsoleVariable(Name);
            return Value ? Value->GetInt() : -1;
        };
        UE_LOG(LogTemp,Display,TEXT("FilmMeasure %s %dx%d n=%d fps=%.2f median=%.2f p95=%.2f p99=%.2f gpuP95=%.2f textureMiB=%.2f low1=%.2f streamingMiB=%.2f poolMiB=%.2f poolOverMiB=%.2f integrated=%d LumenCapable=%d GI=%d reflection=%d fog=%d shadow=%d resolution=%d"),
            *Label,Width,Height,Frames,Frames*1000./Sum,Quantile(Intervals,.5),Quantile(Intervals,.95),Quantile(Intervals,.99),
            Quantile(Gpu,.95),Textures/1048576.,SlowCount*1000./SlowSum,Streaming/1048576.,Heap.TexturePoolSize/1048576.,
            PoolOver/1048576.,int(GRHIDeviceIsIntegrated),int(DoesPlatformSupportLumenGI(GMaxRHIShaderPlatform)),
            CVar(TEXT("r.DynamicGlobalIlluminationMethod")),CVar(TEXT("r.ReflectionMethod")),CVar(TEXT("r.VolumetricFog")),
            CVar(TEXT("sg.ShadowQuality")),CVar(TEXT("r.ScreenPercentage")));
        return true;
    }
};
#endif

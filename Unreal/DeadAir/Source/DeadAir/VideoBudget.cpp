#include "VideoBudget.h"
#include "CoreMinimal.h"
#include "DynamicRHI.h"

#if PLATFORM_WINDOWS
#include "ID3D12DynamicRHI.h"

// This runs inside the game process. DXGI reports this process's usage only.
// Select the adapter that owns the active D3D12 device, not display #0.
void DAMemory::Poll(DAMemory::FWindow& Window) {
    if (GRHIDeviceIsIntegrated || !IsRHID3D12())return;
    static TRefCountPtr<IDXGIAdapter3> Adapter;
    static bool Tried=false;
    if (!Tried) {
        Tried=true;
        UE_LOG(LogTemp,Display,TEXT("FilmAdapter %s"),*GRHIAdapterName);
        auto* Device=GetID3D12DynamicRHI()->RHIGetDevice(0);
        TRefCountPtr<IDXGIFactory4> Factory;
        if (Device && SUCCEEDED(CreateDXGIFactory1(IID_PPV_ARGS(Factory.GetInitReference()))))
            Factory->EnumAdapterByLuid(Device->GetAdapterLuid(),IID_PPV_ARGS(Adapter.GetInitReference()));
    }
    if (!Adapter)return;
    DXGI_QUERY_VIDEO_MEMORY_INFO Local{};
    if (SUCCEEDED(Adapter->QueryVideoMemoryInfo(0,DXGI_MEMORY_SEGMENT_GROUP_LOCAL,&Local)))
        Window.Record(Local.CurrentUsage,Local.Budget);
}
#if WITH_EDITOR
void DAReadVideoBudget(const FString& Label,double Now,bool Last) {
    static DAMemory::FWindow Window;
    static double Next=0.;
    if(!Last && Now<Next)return;
    Next=Now+.1;
    DAMemory::Poll(Window);
    if (Last && Window.Reads)
        UE_LOG(LogTemp,Display,TEXT("VideoBudget %s reads=%u over=%u usedPeakMiB=%.2f minBudgetMiB=%.2f leastFreeMiB=%.2f"),
            *Label,Window.Reads,Window.Over,Window.Peak/1048576.,Window.MinimumBudget/1048576.,Window.LeastFree/1048576.);
}
#endif
#endif

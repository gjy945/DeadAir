#pragma once
#include "CoreMinimal.h"
#include "PlayInterval.h"
#include "VideoBudget.h"
#include "Tasks/Pipe.h"

class ADADesk;

// One opt-in recorder per local controller. Windows are cut at travel, menu
// and focus boundaries so loading screens do not count as playable time.
struct FDAPlayMeter {
    ~FDAPlayMeter() { Writes.WaitUntilEmpty(); }
    static TSharedPtr<FDAPlayMeter> Begin(const FString& Level);
    void Tick(const ADADesk& Owner);
    void Cut(const TCHAR* Reason);
private:
    FString File,Map,Role;
    FIntPoint Size=FIntPoint::ZeroValue;
    DAPlayback::Clock Timer;
    DAPlayback::Visit Visit;
    DAPlayback::Times Frame,Gpu,Game,Render;
    DAMemory::FWindow Video;
    double NextRead=0.;
    int32 Shadow=-1,GI=-1,Reflection=-1;
    float Scale=0.f;
    UE::Tasks::FPipe Writes{TEXT("Dead Air local playtest")};
    TAtomic<bool> Failed{false};
    TAtomic<bool> TextUnavailable{false};
};

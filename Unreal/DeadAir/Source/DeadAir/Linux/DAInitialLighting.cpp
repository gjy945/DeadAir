// UE 5.9 Vulkan builds can issue two first-use requests for the same radial
// light from separate RDG tasks (LightRendering.cpp, PSOPrecache.cpp:390).
// Order those draws during map startup only. Keep the PSO cache, every light
// and the player's quality settings intact.
#if PLATFORM_LINUX && !WITH_EDITOR
#include "CoreMinimal.h"
#include "Engine/World.h"
#include "HAL/IConsoleManager.h"
#include "Misc/App.h"
#include "Misc/CoreDelegates.h"
#include "Misc/DelayedAutoRegister.h"
#include "RHI.h"
#include "UObject/UObjectGlobals.h"

namespace DAInitialLighting {
static FDelegateHandle Pending;
static int32 FramesLeft;
static int32 PreviousMode;
static uint32 Priority;

static IConsoleVariable* ExecutionMode() {
    return IConsoleManager::Get().FindConsoleVariable(TEXT("r.RDG.ParallelExecute"));
}

static void EndFrame() {
    if (--FramesLeft > 0) return;
    FCoreDelegates::OnEndFrame.Remove(Pending);
    Pending.Reset();
    auto* Mode = ExecutionMode();
    // Respect a console or device-profile change made during these frames.
    if (!Mode || Mode->GetInt() != 0 || (Mode->GetFlags() & ECVF_SetByMask) != Priority) return;
    Mode->SetWithCurrentPriority(PreviousMode);
    UE_LOG(LogTemp, Display, TEXT("Initial lighting finished, RDG execution restored to %d"), Mode->GetInt());
}

static void Begin(UWorld* World) {
    if (!World || !World->IsGameWorld() || !FApp::CanEverRender() || GUsingNullRHI) return;
    constexpr int32 StartupFrames = 8;
    if (Pending.IsValid()) {
        FramesLeft = StartupFrames;
        return;
    }
    auto* Mode = ExecutionMode();
    if (!Mode || Mode->GetInt() <= 0) return;
    PreviousMode = Mode->GetInt();
    Mode->SetWithCurrentPriority(0);
    if (Mode->GetInt() != 0) return;
    Priority = Mode->GetFlags() & ECVF_SetByMask;
    FramesLeft = StartupFrames;
    Pending = FCoreDelegates::OnEndFrame.AddStatic(&EndFrame);
    UE_LOG(LogTemp, Display, TEXT("Initial lighting ordered for %d frames in %s"), FramesLeft, *World->GetName());
}

// Standalone Linux games are monolithic. Register once before the game
// instance loads the lobby, including when a test starts directly on a map.
static FDelayedAutoRegisterHelper Register(EDelayedRegisterRunPhase::ObjectSystemReady, [] {
    FCoreUObjectDelegates::PostLoadMapWithWorld.AddStatic(&Begin);
});
}
#endif

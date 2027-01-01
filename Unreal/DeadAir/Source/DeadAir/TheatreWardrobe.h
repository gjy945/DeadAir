#pragma once
#include "CoreMinimal.h"

// These materials are applied after the audience spawns. No placed actor
// references them, so use the same package list for cooking and playback.
namespace DAWardrobe {
inline constexpr const TCHAR* Packages[]={
    TEXT("/Game/Imported/Surfaces/M_FootlightsWine"),
    TEXT("/Game/Imported/Surfaces/M_FootlightsInk"),
    TEXT("/Game/Imported/Surfaces/M_FootlightsSmoke"),
    TEXT("/Game/Imported/Surfaces/M_FootlightsShell")
};
inline constexpr int32 Head=UE_ARRAY_COUNT(Packages)-1;
}

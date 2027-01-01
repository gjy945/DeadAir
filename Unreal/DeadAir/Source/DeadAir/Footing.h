#pragma once

#include "Components/PrimitiveComponent.h"
#include "GameFramework/Character.h"
#include "Misc/EngineVersionComparison.h"

// UE 5.8 added a second SetBase overload and moved the character's support
// to an interface. Both the skiff and the bus carry riders in deck space.
namespace DAFooting {
inline UPrimitiveComponent* Surface(const ACharacter* Rider) {
#if UE_VERSION_OLDER_THAN(5,8,0)
    return Rider->GetMovementBase();
#else
    return Cast<UPrimitiveComponent>(Rider->GetMovementBaseObject());
#endif
}
inline void Release(ACharacter* Rider) {
#if UE_VERSION_OLDER_THAN(5,8,0)
    Rider->SetBase(nullptr);
#else
    Rider->SetBase(static_cast<FMovementBaseInterfaceData*>(nullptr));
#endif
}
}

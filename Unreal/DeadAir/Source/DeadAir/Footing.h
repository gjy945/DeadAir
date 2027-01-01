#pragma once

#include "Components/PrimitiveComponent.h"
#include "GameFramework/Character.h"

// UE 5.8 added a second SetBase overload and moved the character's support
// to an interface. Both the skiff and the bus carry riders in deck space.
namespace DAFooting {
inline UPrimitiveComponent* Surface(const ACharacter* Rider) {
    return Cast<UPrimitiveComponent>(Rider->GetMovementBaseObject());
}
inline void Release(ACharacter* Rider) {
    Rider->SetBase(static_cast<FMovementBaseInterfaceData*>(nullptr));
}
}

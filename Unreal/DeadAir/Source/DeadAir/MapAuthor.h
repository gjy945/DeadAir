#pragma once

#include "CoreMinimal.h"
#include "Kismet/BlueprintFunctionLibrary.h"
#include "MapAuthor.generated.h"

// Avoid the editor placement API: its cursor hit-proxy needs a rendered viewport,
// and interactive snapping would move fixtures away from their measured positions.
UCLASS()
class UDAMapAuthor : public UBlueprintFunctionLibrary {
    GENERATED_BODY()
public:
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static AActor* PlacePiece(UWorld* World,TSubclassOf<AActor> Type,FVector Position,FRotator Rotation);
};

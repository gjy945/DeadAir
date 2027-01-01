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
#if WITH_EDITOR
    // Operates on generated materials only. Source assets remain intact for reimport.
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static TArray<UMaterialInterface*> ShareImportedTextures(const TArray<UMaterialInterface*>& Materials,bool Apply);
#endif
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static float GroundAt(AActor* Surface,FVector From,float Reach);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static int32 Plant(UWorld* World,UStaticMesh* Mesh,UMaterialInterface* Grain,const TArray<FTransform>& Transforms,bool Solid);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static int32 BuildMotorway(UWorld* World,const TMap<FString,UStaticMesh*>& Parts,UMaterialInterface* Water,const TArray<FVector>& Hubs);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static int32 BatchStructure(UWorld* World,UStaticMesh* Block);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static void UseSurfaceCollision(UStaticMesh* Mesh);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static void FitWheel(AActor* Vehicle,UStaticMesh* Wheel,FVector Hub);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static void ApplyFilm(AActor* Volume,AActor* Atmosphere,int32 Slot,UMaterialInterface* Lens,UTextureCube* Environment);
    UFUNCTION(BlueprintCallable,Category="DeadAir|Authoring")
    static AActor* PlacePiece(UWorld* World,TSubclassOf<AActor> Type,FVector Position,FRotator Rotation);
};

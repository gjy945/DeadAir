#include "MapAuthor.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"

AActor* UDAMapAuthor::PlacePiece(UWorld* World,TSubclassOf<AActor> Type,FVector Position,FRotator Rotation) {
#if WITH_EDITOR
    if (World && World->WorldType==EWorldType::Editor && Type) {
        FActorSpawnParameters Params;
        Params.ObjectFlags=RF_Transactional;
        Params.SpawnCollisionHandlingOverride=ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
        AActor* Result=World->SpawnActor<AActor>(Type,Position,Rotation,Params);
        if (Result) Result->MarkPackageDirty();
        return Result;
    }
#endif
    return nullptr;
}

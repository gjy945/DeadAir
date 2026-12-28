#include "MapAuthor.h"

#if WITH_EDITOR
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"
#endif

int32 UDAMapAuthor::Plant(UWorld* World,UStaticMesh* Mesh,UMaterialInterface* Grain,const TArray<FTransform>& Transforms,bool Solid) {
#if WITH_EDITOR
    if (!World || World->WorldType!=EWorldType::Editor || !Mesh || Transforms.IsEmpty()) return 0;
    auto* Holder=PlacePiece(World,AActor::StaticClass(),FVector::ZeroVector,FRotator::ZeroRotator);
    auto* Crop=NewObject<UHierarchicalInstancedStaticMeshComponent>(Holder,NAME_None,RF_Transactional);
    Holder->AddInstanceComponent(Crop);
    Holder->SetRootComponent(Crop);
    Crop->SetMobility(EComponentMobility::Static);
    Crop->SetStaticMesh(Mesh);
    Crop->SetCollisionProfileName(Solid?TEXT("BlockAll"):TEXT("NoCollision"));
    Crop->SetGenerateOverlapEvents(false);
    if (Grain) {
        Crop->SetMaterial(0,Grain);
        // Bounds include the maximum vertex displacement of the advancing wave.
        Crop->SetBoundsScale(1.05f);
        Holder->Tags.Add(TEXT("FarmWheat"));
    }
    Crop->AddInstances(Transforms,false,false,false);
    Crop->RegisterComponent();
    Holder->SetActorLabel(TEXT("Field_")+Mesh->GetName());
    Holder->MarkPackageDirty();
    return Crop->GetInstanceCount();
#else
    return 0;
#endif
}

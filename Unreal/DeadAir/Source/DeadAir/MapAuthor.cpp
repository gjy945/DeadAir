#include "MapAuthor.h"
#include "Misc/EngineVersionComparison.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"
#include "Engine/StaticMesh.h"
#include "Engine/TextureCube.h"
#if WITH_EDITOR
#include "Engine/StaticMeshActor.h"
#include "EngineUtils.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "PhysicsEngine/BodySetup.h"
#endif

void UDAMapAuthor::FitWheel(AActor* Vehicle,UStaticMesh* Wheel,FVector Hub) {
#if WITH_EDITOR
    if (!Vehicle || !Vehicle->GetRootComponent() || !Wheel) return;
    auto* Component=NewObject<UStaticMeshComponent>(Vehicle,NAME_None,RF_Transactional);
    Component->SetMobility(Vehicle->GetRootComponent()->Mobility);
    Component->SetupAttachment(Vehicle->GetRootComponent());
    Component->SetStaticMesh(Wheel);
    Component->SetRelativeLocation(Hub);
    Component->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Component->SetGenerateOverlapEvents(false);
    Component->ComponentTags.Add(TEXT("Hub"));
    Vehicle->AddInstanceComponent(Component);
    Component->RegisterComponent();
    Vehicle->MarkPackageDirty();
#endif
}

void UDAMapAuthor::UseSurfaceCollision(UStaticMesh* Mesh) {
#if WITH_EDITOR
    if (!Mesh) return;
    Mesh->CreateBodySetup();
    UBodySetup* Body=Mesh->GetBodySetup();
    Body->Modify();
    Body->RemoveSimpleCollision();
    Body->CollisionTraceFlag=CTF_UseComplexAsSimple;
    Body->InvalidatePhysicsData();
    Body->CreatePhysicsMeshes();
    Mesh->MarkPackageDirty();
#endif
}

int32 UDAMapAuthor::BatchStructure(UWorld* World,UStaticMesh* Block) {
    int32 Count=0;
#if WITH_EDITOR
    if (!World || World->WorldType!=EWorldType::Editor || !Block) return Count;
    // Keep the individual transformations and small spatial bounds. Any
    // interactable, light bank, moving beam or switch stays an independent actor.
    using FGroup=TPair<UMaterialInterface*,FIntPoint>;
    TMap<FGroup,TArray<AStaticMeshActor*>> Cells;
    for (TActorIterator<AStaticMeshActor> It(World);It;++It) {
        UStaticMeshComponent* Piece=It->GetStaticMeshComponent();
        // A hidden collision ribbon has no surface. Batching it as a visible
        // cube would put the engine checkerboard above the walking mesh.
        if (It->IsHidden() || !Piece->IsVisible() || Piece->bHiddenInGame ||
            Piece->GetStaticMesh()!=Block || !It->Tags.IsEmpty() || !It->GetActorEnableCollision() ||
            Piece->Mobility!=EComponentMobility::Static || Piece->GetCollisionProfileName()!=TEXT("BlockAll")) continue;
        const FVector Pos=It->GetActorLocation();
        const FIntPoint Cell(FMath::FloorToInt(Pos.X/1600.),FMath::FloorToInt(Pos.Y/1600.));
        Cells.FindOrAdd(FGroup(Piece->GetMaterial(0),Cell)).Add(*It);
    }
    for (const auto& Cell:Cells) {
        const auto& Pieces=Cell.Value;
        if (Pieces.Num()<4) continue;
        AActor* Group=PlacePiece(World,AActor::StaticClass(),FVector::ZeroVector,FRotator::ZeroRotator);
        if (!Group) continue;
        UInstancedStaticMeshComponent* Instances=NewObject<UInstancedStaticMeshComponent>(
            Group,TEXT("ArchitecturalBay"),RF_Transactional);
        Group->AddInstanceComponent(Instances);
        Group->SetRootComponent(Instances);
        Instances->SetMobility(EComponentMobility::Static);
        Instances->SetStaticMesh(Block);
        Instances->SetMaterial(0,Cell.Key.Key);
        Instances->SetCollisionProfileName(TEXT("BlockAll"));
        TArray<FTransform> Transforms;
        Transforms.Reserve(Pieces.Num());
        for (const auto* Piece:Pieces) Transforms.Add(Piece->GetActorTransform());
        Instances->AddInstances(Transforms,false,false,false);
        Instances->RegisterComponent();
        Group->SetActorLabel(FString::Printf(TEXT("Bay_%s_%d"),*GetNameSafe(Cell.Key.Key),Count));
        check(Instances->GetInstanceCount()==Pieces.Num());
        for (auto* Piece:Pieces) World->EditorDestroyActor(Piece,false);
        Count+=Pieces.Num()-1;
    }
#endif
    return Count;
}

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

#include "FilmLook.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Materials/MaterialInterface.h"

void UDAMapAuthor::ApplyFilm(AActor* Volume,AActor* Atmosphere,int32 Slot,UMaterialInterface* Lens,UTextureCube* Environment) {
#if WITH_EDITOR
    if (!Volume || !Atmosphere || Slot<0 || Slot>=UE_ARRAY_COUNT(DAFilm::Profiles)) return;
    auto* Film=CastChecked<APostProcessVolume>(Volume);
    auto* Fog=CastChecked<AExponentialHeightFog>(Atmosphere)->GetComponent();
    const auto& Look=DAFilm::Get(static_cast<DAFilm::Slot>(Slot));
    Film->bUnbound=true;
    Film->bEnabled=true;
    Film->BlendWeight=1;
    Film->Priority=5;
    FPostProcessSettings& S=Film->Settings;
#define FILM_SET(Field,Value) S.bOverride_##Field=true; S.Field=Value
    FILM_SET(IndirectLightingIntensity,Look.Bounce);
    FILM_SET(AutoExposureMinBrightness,Look.Ev-.17f);
    FILM_SET(AutoExposureMaxBrightness,Look.Ev+.17f);
    FILM_SET(AutoExposureBias,-.35f);
    FILM_SET(AutoExposureSpeedUp,1.0f);
    FILM_SET(AutoExposureSpeedDown,.48f);
    FILM_SET(LocalExposureHighlightContrastScale,.76f);
    FILM_SET(LocalExposureShadowContrastScale,.94f);
    FILM_SET(ColorContrast,FVector4(1,1,1,Look.Contrast));
    FILM_SET(ColorSaturation,FVector4(1,1,1,Look.Saturation));
    FILM_SET(ColorGainShadows,FVector4(.98,.99,1.,1.02));
    FILM_SET(ColorGammaShadows,FVector4(1.,1.,1.,1.07));
    FILM_SET(FilmToe,.51f);
    FILM_SET(WhiteTemp,Look.White);
    // Preserve the entire frame. The weakest light in the scene is still
    // surface-dependent so dark walls retain texture when the lamp is off.
    FILM_SET(VignetteIntensity,0.f);
    S.AmbientCubemap=Environment;
    FILM_SET(AmbientCubemapIntensity,Look.Environment);
    FILM_SET(AmbientCubemapTint,Slot==0?FLinearColor(1.f,.92f,.79f):FLinearColor(.67f,.83f,1.f));
    FILM_SET(FilmGrainIntensity,Look.Grain);
#if UE_VERSION_OLDER_THAN(5,8,0)
    FILM_SET(FilmGrainTexelSize,1.38f);
#else
    FILM_SET(FilmGrainScale,FVector2f(1.38f,1.38f));
#endif
    FILM_SET(FilmGrainIntensityShadows,1.f);
    FILM_SET(FilmGrainIntensityMidtones,.82f);
    FILM_SET(FilmGrainIntensityHighlights,.31f);
    FILM_SET(BloomIntensity,Look.Bloom);
    FILM_SET(BloomThreshold,1.24f);
    FILM_SET(LensFlareIntensity,0.f);
    FILM_SET(SceneFringeIntensity,Look.Fringe);
    FILM_SET(ChromaticAberrationStartOffset,.34f);
    FILM_SET(MotionBlurAmount,0.f);
    FILM_SET(AmbientOcclusionIntensity,.88f);
    FILM_SET(AmbientOcclusionRadius,58.f);
    FILM_SET(AmbientOcclusionRadiusInWS,true);
    FILM_SET(ScreenSpaceReflectionIntensity,85.f);
    FILM_SET(ScreenSpaceReflectionQuality,82.f);
    FILM_SET(ScreenSpaceReflectionMaxRoughness,.69f);
    FILM_SET(DepthOfFieldFocalDistance,425.f);
    FILM_SET(DepthOfFieldFstop,11.f);
#undef FILM_SET
    if (Lens) S.WeightedBlendables.Array.Add(FWeightedBlendable(1.f,Lens));
    Fog->SetFogDensity(Look.Density);
    Fog->SetFogHeightFalloff(Look.Height);
    Fog->SetFogMaxOpacity(.86f);
    Fog->SetStartDistance(Look.StartCm);
    Fog->SetFogInscatteringColor(FLinearColor(Look.Red,Look.Green,Look.Blue));
    Fog->SetVolumetricFog(true);
    Fog->SetVolumetricFogExtinctionScale(Look.Extinction);
    Fog->SetVolumetricFogStartDistance(30.f);
    Fog->SetVolumetricFogNearFadeInDistance(132.f);
    Fog->SetVolumetricFogDistance(Look.ReachCm);
    Fog->SetVolumetricFogScatteringDistribution(Look.Anisotropy);
    Fog->SetVolumetricFogAlbedo(FColor(206,211,216));
    Fog->SetVolumetricFogEmissive(FLinearColor(Look.Red,Look.Green,Look.Blue)*(Slot==2?.0024f:.0005f));
    Volume->MarkPackageDirty();
    Atmosphere->MarkPackageDirty();
#endif
}

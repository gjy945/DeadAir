#include "DAStation.h"

#if WITH_EDITOR
#include "Engine/World.h"
#include "Components/StaticMeshComponent.h"
#include "Components/LightComponent.h"
#include "Components/SpotLightComponent.h"
#include "DAPursuer.h"
#include "EngineUtils.h"
#include "FilmLook.h"
#include "Engine/PostProcessVolume.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/TextureCube.h"
#include "GameFramework/PlayerStart.h"
#include "Camera/CameraComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"

namespace {
// Probe the actual cooked collision bodies from PlayerStart, including the
// inclined landing. Keep separate heights under and on top of the catwalk.
TArray<FVector> ReachableFloor(UWorld* World,APawn* Pawn) {
    TArray<FVector> Queue;
    if (!Pawn) return Queue;
    const FCollisionQueryParams Walk(NAME_None,false,Pawn);
    const FCollisionShape Capsule=FCollisionShape::MakeCapsule(33.f,90.f);
    TSet<FIntVector> Visited;
    auto Offer=[&](const FVector& Base,const FVector& Previous) {
        FHitResult Floor;
        if (!World->LineTraceSingleByChannel(Floor,Base+FVector(0,0,24),Base-FVector(0,0,32),
            ECC_Visibility,Walk) || Floor.ImpactNormal.Z<.75) return;
        const FVector Feet=Floor.ImpactPoint;
        const FIntVector Key(FMath::RoundToInt(Feet.X/25),FMath::RoundToInt(Feet.Y/25),FMath::RoundToInt(Feet.Z/25));
        if (Visited.Contains(Key)) return;
        const FVector Lift(0,0,93);
        if (World->SweepTestByChannel(Previous+Lift,Feet+Lift,FQuat::Identity,ECC_Pawn,Capsule,Walk)
            || World->OverlapBlockingTestByChannel(Feet+Lift,FQuat::Identity,ECC_Pawn,Capsule,Walk)) return;
        Visited.Add(Key);
        Queue.Add(Feet);
    };
    const FVector Start=Pawn->GetActorLocation()-FVector(0,0,90);
    Offer(Start,Start);
    for (int32 I=0;I<Queue.Num() && Queue.Num()<155000;++I) {
        const FVector Base=Queue[I];
        for (const FVector& Step:{FVector(25,0,0),FVector(-25,0,0),FVector(0,25,0),FVector(0,-25,0)})
            Offer(Base+Step,Base);
    }
    return Queue;
}

bool CanReach(UWorld* World,AActor* Device,APawn* Pawn,const TArray<FVector>& Area,FVector* Stand=nullptr,FRotator* Look=nullptr) {
    FVector Centre,Extent;
    Device->GetActorBounds(true,Centre,Extent);
    const FCollisionQueryParams Trace(NAME_None,true,Pawn);
    for (const FVector& Feet:Area) {
        if (FVector::DistSquared2D(Feet,Centre)>FMath::Square(246.+Extent.Size2D())) continue;
        const FVector EyePos=Feet+FVector(0,0,163);
        const FVector Axis=(Centre-Feet).GetSafeNormal2D();
        for (double Z:{0.,-.6,.6}) for (double Width:{0.,-.5,.5}) {
            const FVector Target=Centre+FVector(-Axis.Y*Extent.X*Width,Axis.X*Extent.Y*Width,Extent.Z*Z);
            FHitResult Hit;
            if (World->LineTraceSingleByChannel(Hit,EyePos,EyePos+(Target-EyePos).GetSafeNormal()*246.,
                ECC_Visibility,Trace) && Hit.GetActor()==Device) {
                if (Stand) *Stand=Feet+FVector(0,0,93);
                if (Look) *Look=(Target-EyePos).Rotation();
                return true;
            }
        }
    }
    return false;
}

bool CheckLook(UWorld* World,DAFilm::Slot Slot) {
    const auto& Profile=DAFilm::Get(Slot);
    int32 Volumes=0,Fogs=0;
    for (TActorIterator<APostProcessVolume> It(World);It;++It) {
        const auto& S=It->Settings;
        if (It->bUnbound && It->bEnabled && S.bOverride_IndirectLightingIntensity &&
            FMath::IsNearlyEqual(S.IndirectLightingIntensity,Profile.Bounce) &&
            FMath::IsNearlyEqual(float(S.ColorContrast.W),Profile.Contrast) &&
            FMath::IsNearlyEqual(float(S.ColorSaturation.W),Profile.Saturation) &&
            FMath::IsNearlyEqual(S.BloomIntensity,Profile.Bloom) &&
            FMath::IsNearlyEqual(S.FilmGrainIntensity,Profile.Grain) &&
            FMath::IsNearlyEqual(S.SceneFringeIntensity,Profile.Fringe) &&
            S.bOverride_VignetteIntensity && S.VignetteIntensity==0.f &&
            S.AmbientCubemap && S.bOverride_AmbientCubemapIntensity &&
            FMath::IsNearlyEqual(S.AmbientCubemapIntensity,Profile.Environment) &&
            S.bOverride_AutoExposureMinBrightness && S.bOverride_AutoExposureMaxBrightness &&
            S.AutoExposureMaxBrightness-S.AutoExposureMinBrightness<.36f &&
            S.WeightedBlendables.Array.Num()==1 && S.WeightedBlendables.Array[0].Object &&
            S.bOverride_MotionBlurAmount && S.MotionBlurAmount==0.f) ++Volumes;
    }
    for(TActorIterator<AExponentialHeightFog> It(World);It;++It) {
        const auto* Fog=It->GetComponent();
        if (Fog->bEnableVolumetricFog && FMath::IsNearlyEqual(Fog->FogDensity,Profile.Density)) ++Fogs;
    }
    UE_LOG(LogTemp,Display,TEXT("FilmCheck slot=%d unbound=%d fog=%d"),int32(Slot),Volumes,Fogs);
    return Volumes==1 && Fogs==1;
}
}
// Run a separate game process through the real OpenLevel boundary. The
// interaction traces and capsule routes are covered in CheckStation.
void ADADesk::CheckTransfer() {
    const auto Map=UGameplayStatics::GetCurrentLevelName(this);
    auto* Agent=Cast<ADAOperator>(GetPawn());
    bool Valid=Agent!=nullptr;
    auto Act=[&](FName Tag) {
        TArray<AActor*> Found;
        UGameplayStatics::GetAllActorsWithTag(this,Tag,Found);
        if (Found.Num()==1) Use(Found[0]);
        else Valid=false;
    };
    if (Agent && Map==TEXT("L000")) {
        Show(Page::Play);
        Act(TEXT("Torch"));
        Agent->ToggleTorch();
        Valid&=Agent->Lit();
        Agent->Holster();
        for (const TCHAR* Tag:{TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("Breaker"),
                              Line.East?TEXT("East"):TEXT("West"),TEXT("Seam"),TEXT("Gate")}) Act(Tag);
        Valid&=Line.Done;
    } else if (Agent && InBay) {
        Valid&=Agent->Carrying() && !Agent->Equipped() && !Agent->Lit();
        Agent->Holster();
        Valid&=Agent->Lit();
        for (const TCHAR* Tag:{TEXT("Catcher"),TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch")}) Act(Tag);
        for (int I=0;I<1200 && !Bay.Docked;++I) TickBay(.1f);
        Act(TEXT("Exit"));
        Valid&=Bay.Finished;
    } else if (Agent && InPark) {
        Valid&=Agent->Carrying() && Agent->Equipped() && Agent->Lit() && Screen==Page::Play;
        Act(TEXT("JumpPack")); Act(TEXT("Roller"));
        for (int I=0;I<150 && !Parking.Powered;++I) TickPark(.1f);
        if (Parking.EntryTicket) Act(TEXT("Reverser"));
        Act(TEXT("Pay"));
        for (int I=0;I<30 && !Parking.Open();++I) TickPark(.1f);
        Act(TEXT("Grid"));
        Valid&=Parking.Finished && Screen==Page::End;
    } else Valid=false;
    UE_LOG(LogTemp,Display,TEXT("TransferCheck %s %s"),*Map,Valid?TEXT("PASS"):TEXT("FAIL"));
    if (!Valid || InPark) FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}

void ADADesk::CheckStation() {
    UWorld* World=GetWorld();
    const FString Map=UGameplayStatics::GetCurrentLevelName(this);
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (Map.StartsWith(TEXT("Review"))) {
        using DAFilm::Slot;
        const auto SlotId=Map==TEXT("ReviewBath") ? Slot::Bath : Map==TEXT("ReviewCave") ? Slot::Cave : Slot::Night;
        auto* Start=UGameplayStatics::GetActorOfClass(World,APlayerStart::StaticClass());
        bool Valid=Agent && Start && CheckLook(World,SlotId);
        if (Valid) {
            const FVector From=Agent->Eye->GetComponentLocation();
            FHitResult Hit;
            const bool Obstructed=World->LineTraceSingleByChannel(Hit,From,From+GetControlRotation().Vector()*600.,
                ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
            Valid=FVector::Dist(Start->GetActorLocation(),Agent->GetActorLocation())<16 &&
                  !Obstructed && Agent->Lit()==(SlotId==Slot::Cave);
            UE_LOG(LogTemp,Display,TEXT("FilmCheck eye=%s start=%s blocked=%d by=%s dist=%.1f"),
                *From.ToString(),*Start->GetActorLocation().ToString(),int(Obstructed),*GetNameSafe(Hit.GetActor()),Hit.Distance);
        }
        UE_LOG(LogTemp,Display,TEXT("StationCheck %s %s"),*Map,Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InPark) {
        auto Area=ReachableFloor(World,Agent);
        bool Valid=Agent && CheckLook(World,DAFilm::Slot::Works) && Area.Num()>0 && Area.Num()<155000;
        for (int32 Level=0;Level<6;++Level) {
            int32 Count=0;
            for (const auto& P:Area) if (FMath::Abs(P.Z-Level*300)<10) ++Count;
            UE_LOG(LogTemp,Display,TEXT("ParkCheck floor %d count=%d"),Level+1,Count);
            Valid&=Count>3000;
        }
        for (const TCHAR* Tag:{TEXT("Torch"),TEXT("Donor"),TEXT("JumpPack"),TEXT("Roller"),TEXT("Winch"),
                TEXT("Reverser"),TEXT("Pay"),TEXT("Grid")}) {
            TArray<AActor*> Found;
            UGameplayStatics::GetAllActorsWithTag(World,Tag,Found);
            const bool Reached=Found.Num()==1 && CanReach(World,Found[0],Agent,Area);
            UE_LOG(LogTemp,Display,TEXT("ParkCheck %s reach=%d"),Tag,int(Reached));
            Valid&=Reached!=(FString(Tag)==TEXT("Grid"));
        }
        Valid&=Traffic.Num()==6 && Vacant.Num()==8 && Mains.Num()==28 && BayClips.Num()==4;
        for (auto& Pair:BayClips) Valid&=IsValid(Pair.Value);
        Valid&=BlueLight.IsValid() && AmberLight.IsValid() && CircuitLight.IsValid() && LoopLight.IsValid();
        auto Rotating=[](AActor* Car) {
            int32 Count=0;
            TInlineComponentArray<UStaticMeshComponent*> Meshes(Car);
            for (auto* Mesh:Meshes) if (Mesh->ComponentHasTag(TEXT("Hub")) &&
                Mesh->GetStaticMesh() && !Mesh->GetRelativeRotation().IsNearlyZero()) ++Count;
            return Count==4;
        };
        if (Agent && Roller.IsValid() && EntryArm.IsValid() && ExitArm.IsValid()) {
            const auto Start=Agent->GetActorLocation();
            TArray<AActor*> Terminals,Grid;
            UGameplayStatics::GetAllActorsWithTag(World,TEXT("Pay"),Terminals);
            UGameplayStatics::GetAllActorsWithTag(World,TEXT("Grid"),Grid);
            for (auto& V:Traffic) {
                const FVector Rest=V.Body->GetActorLocation();
                V.Motion.Detect(0,0,0,true,false);
                for (int I=0;I<140 && V.Motion.Active();++I) TickTraffic(.04f);
                const FVector End=V.Body->GetActorLocation();
                const bool Moves=FMath::Abs(End.X-Rest.X)>2120 && Rotating(V.Body.Get()) && !V.Headlights && V.Lamps[0].IsValid() && V.Lamps[1].IsValid();
                UE_LOG(LogTemp,Display,TEXT("ParkCheck lane %s end=%.1f clear=%d"),*Rest.ToString(),End.X,int(Moves));
                Valid&=Moves;
                V.Body->SetActorLocation(Rest);
                V.Motion={}; V.Motion.X=Rest.X;
            }
            FVector Stand;
            FRotator Aim;
            // Aim once, then turn away before the first simulation step.
            if (CanReach(World,Roller.Get(),Agent,Area,&Stand,&Aim)) {
                Agent->SetActorLocation(Stand);
                Agent->Eye->SetWorldRotation(Aim);
                const bool Focus=Agent->Aim()==Roller.Get();
                Press(Binding(TEXT("Use")));
                Agent->Eye->SetWorldRotation(Aim+FRotator(0,135,0));
                Agent->SetActorLocation(Start);
                bool Lane=true;
                for (int I=0;I<160 && Parking.Running;++I) {
                    TickPark(.08f);
                    const FVector Center=Roller->GetActorLocation()+FVector(0,0,78);
                    const bool Solid=World->OverlapBlockingTestByChannel(Center,FQuat::Identity,ECC_Pawn,
                        FCollisionShape::MakeBox(FVector(232,98,36)),FCollisionQueryParams(NAME_None,false,Roller.Get()));
                    if (Lane && Solid) UE_LOG(LogTemp,Display,TEXT("ParkCheck ramp blocked at %s"),*Center.ToString());
                    Lane&=!Solid;
                }
                UE_LOG(LogTemp,Display,TEXT("ParkCheck single-press focus=%d powered=%d lane=%d end=%s"),int(Focus),
                    int(Parking.Powered),int(Lane),*Roller->GetActorLocation().ToString());
                Valid&=Focus && Parking.Powered && Lane && !Caught() && Rotating(Roller.Get());
            } else Valid=false;
            if (Terminals.Num()==1 && Grid.Num()==1 && Parking.Powered) {
                for (bool Entry:{false,true}) {
                    Parking.EntryTicket=Entry;
                    Parking.EntryCircuit=Entry;
                    Parking.Authorized=false;
                    Parking.GateTime=0;
                    EntryArm->SetActorRotation(FRotator::ZeroRotator);
                    ExitArm->SetActorRotation(FRotator::ZeroRotator);
                    Use(Terminals[0]);
                    TickPark(.1f);
                    bool Revealed=LightsOut && Filled;
                    for (auto& V:Vacant) Revealed&=V.IsValid() && !V->IsHidden() && V->GetActorEnableCollision();
                    for (int I=0;I<50;++I) TickPark(.05f);
                    const auto Open=ReachableFloor(World,Agent);
                    const bool Passage=CanReach(World,Grid[0],Agent,Open);
                    UE_LOG(LogTemp,Display,TEXT("ParkCheck %s reachable=%d filled=%d pitch=%.1f/%.1f"),
                           Entry?TEXT("entry"):TEXT("exit"),int(Passage),int(Revealed),
                           EntryArm->GetActorRotation().Pitch,ExitArm->GetActorRotation().Pitch);
                    Valid&=Passage && Revealed && !LightsOut && Parking.Open();
                    Valid&=BlueLight.IsValid() && AmberLight.IsValid() &&
                        BlueLight->IsVisible()==Entry && AmberLight->IsVisible()!=Entry;
                }
                Use(Grid[0]);
                Valid&=Parking.Finished && Screen==Page::End;
                // Test the real sensor, lamps and a swept interception. First
                // dodge into an adjacent bay, then remain in the return lane.
                auto* Trial=Traffic.FindByPredicate([](const auto& V) {
                    return V.Body.IsValid() && FMath::Abs(V.Body->GetActorLocation().Z-1200)<10;
                });
                if (Trial && Trial->Lamps[0].IsValid()) {
                    const float Y=Trial->Body->GetActorLocation().Y;
                    Agent->SetActorLocation(FVector(0,Y,1293));
                    TickTraffic(.02f);
                    const bool Warn=Trial->Headlights && Trial->Lamps[0]->IsVisible() && Hunted();
                    Agent->SetActorLocation(FVector(0,Y+220,1293));
                    for (int I=0;I<90;++I) TickTraffic(.1f);
                    const bool Safe=!Caught() && Trial->Body->GetActorLocation().X>1000 && !Trial->Headlights;
                    Agent->SetActorLocation(FVector(0,Y,1293));
                    for (int I=0;I<16 && !Caught();++I) TickTraffic(.30f);
                    const double Bumper=Trial->Body->GetActorLocation().X;
                    UE_LOG(LogTemp,Display,TEXT("ParkCheck warn=%d dodge=%d impact=%d stop=%.1f"),
                           int(Warn),int(Safe),int(Caught()),Bumper);
                    Valid&=Warn && Safe && Caught() && Bumper>266 && Bumper<295;
                } else Valid=false;
            } else Valid=false;
        } else Valid=false;
        UE_LOG(LogTemp,Display,TEXT("StationCheck L035 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    TArray<FName> Tags=InBay?
        TArray<FName>{TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch"),TEXT("Repair"),TEXT("Catcher"),TEXT("Brake"),TEXT("Exit")}:
        TArray<FName>{TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("East"),TEXT("West"),TEXT("Seam"),TEXT("Gate")};
    bool Valid=Agent && Bell && Relay && Panel && Screen==Page::Play &&
        CheckLook(World,InBay?DAFilm::Slot::Works:DAFilm::Slot::Hall);
    if (InBay) {
        Valid=Valid && Carriage.Num()==9 && Refuges.Num()==5 && Mains.Num()==36 && BayClips.Num()==5;
        for (const auto& Pair:BayClips) Valid=Valid && IsValid(Pair.Value);
        Valid=Valid && InAmber({850,2100,90}) && InAmber({1900,890,90}) && !InAmber({2150,2510,90});
    }
    Valid=Hunter && Hunter->Exercise() && Valid;
    const TArray<FVector> Closed=ReachableFloor(World,GetPawn());
    Valid=Valid && Closed.Num()>0 && Closed.Num()<100000;
    TArray<AActor*> Drops;
    UGameplayStatics::GetAllActorsWithTag(World,TEXT("Torch"),Drops);
    bool Kit=Agent && Agent->KitReady() && !Agent->Carrying() && !Agent->Lit() && Drops.Num()==1 &&
        CanReach(World,Drops[0],Agent,Closed);
    if (Kit) {
        Press(Binding(TEXT("Switch")));
        Kit=!Agent->Lit();
        Use(Drops[0]);
        Kit=Kit && Agent->Equipped() && !Agent->Lit() && !Drops[0]->GetActorEnableCollision();
        Press(Binding(TEXT("Switch")));
        Kit=Kit && Agent->Lit();
        Press(Binding(TEXT("Equip")));
        Kit=Kit && !Agent->Lit() && !Agent->Equipped();
        Press(Binding(TEXT("Equip")));
        Kit=Kit && Agent->Lit() && Agent->Equipped();
        Press(Binding(TEXT("Switch")));
        Kit=Kit && !Agent->Lit();
    }
    UE_LOG(LogTemp,Display,TEXT("FilmCheck pickupSwitchHolster=%d"),int(Kit));
    Valid=Valid && Kit;
    for (const FName Tag:Tags) {
        TArray<AActor*> Found;
        UGameplayStatics::GetAllActorsWithTag(World,Tag,Found);
        bool Reachable=Found.Num()==1 && CanReach(World,Found[0],GetPawn(),Closed);
        if (Tag==Tags.Last() && Panel && Found.Num()==1) {
            Valid=Valid && !Reachable;
            Panel->SetActorLocation(ClosedPosition+FVector(0,0,365));
            const TArray<FVector> Opened=ReachableFloor(World,GetPawn());
            UE_LOG(LogTemp,Display,TEXT("StationCheck floor closed=%d opened=%d exitBefore=%d"),
                Closed.Num(),Opened.Num(),int(Reachable));
            Reachable=Opened.Num()>Closed.Num() && CanReach(World,Found[0],GetPawn(),Opened);
        }
        UE_LOG(LogTemp,Display,TEXT("StationCheck %s count=%d reach=%d"),*Tag.ToString(),Found.Num(),int(Reachable));
        Valid=Valid && Reachable;
    }
    UE_LOG(LogTemp,Display,TEXT("StationCheck %s %s"),*UGameplayStatics::GetCurrentLevelName(this),Valid?TEXT("PASS"):TEXT("FAIL"));
    FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}
#endif

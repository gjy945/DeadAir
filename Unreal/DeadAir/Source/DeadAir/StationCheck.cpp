#include "DAStation.h"

#if WITH_EDITOR
#include "Engine/World.h"
#include "DAPursuer.h"
#include "EngineUtils.h"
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
    for (int32 I=0;I<Queue.Num() && Queue.Num()<100000;++I) {
        const FVector Base=Queue[I];
        for (const FVector& Step:{FVector(25,0,0),FVector(-25,0,0),FVector(0,25,0),FVector(0,-25,0)})
            Offer(Base+Step,Base);
    }
    return Queue;
}

bool CanReach(UWorld* World,AActor* Device,APawn* Pawn,const TArray<FVector>& Area) {
    FVector Centre,Extent;
    Device->GetActorBounds(true,Centre,Extent);
    const FCollisionQueryParams Trace(NAME_None,true,Pawn);
    for (const FVector& Feet:Area) {
        if (FVector::DistSquared2D(Feet,Centre)>FMath::Square(246.+Extent.Size2D())) continue;
        const FVector EyePos=Feet+FVector(0,0,160);
        const FVector Axis=(Centre-Feet).GetSafeNormal2D();
        for (double Z:{0.,-.6,.6}) for (double Width:{0.,-.5,.5}) {
            const FVector Target=Centre+FVector(-Axis.Y*Extent.X*Width,Axis.X*Extent.Y*Width,Extent.Z*Z);
            FHitResult Hit;
            if (World->LineTraceSingleByChannel(Hit,EyePos,EyePos+(Target-EyePos).GetSafeNormal()*246.,
                ECC_Visibility,Trace) && Hit.GetActor()==Device) return true;
        }
    }
    return false;
}
}
void ADADesk::CheckStation() {
    UWorld* World=GetWorld();
    TArray<FName> Tags=InBay?
        TArray<FName>{TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch"),TEXT("Repair"),TEXT("Catcher"),TEXT("Brake"),TEXT("Exit")}:
        TArray<FName>{TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("East"),TEXT("West"),TEXT("Seam"),TEXT("Gate")};
    bool Valid=GetPawn()!=nullptr && Bell && Relay && Panel && Screen==Page::Play;
    if (InBay) {
        Valid=Valid && Carriage.Num()==9 && Refuges.Num()==5 && Mains.Num()==24 && BayClips.Num()==5;
        for (const auto& Pair:BayClips) Valid=Valid && IsValid(Pair.Value);
    }
    if (InBay) {
        Valid=Valid && InAmber({850,2100,90}) && InAmber({1900,890,90}) && !InAmber({2150,2510,90});
    }
    Valid=Hunter && Hunter->Exercise() && Valid;
    const TArray<FVector> Closed=ReachableFloor(World,GetPawn());
    Valid=Valid && Closed.Num()>0 && Closed.Num()<100000;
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

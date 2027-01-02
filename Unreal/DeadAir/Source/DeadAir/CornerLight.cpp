#include "DAStation.h"
#include "DAPursuer.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/LightComponent.h"
#include "Engine/World.h"
#include "Materials/MaterialInstanceDynamic.h"

void FExchangeLamp::SetPower(float Fraction) const {
    if(Direct.IsValid())Direct->SetIntensity(DirectLumens*Fraction);
    if(Spill.IsValid())Spill->SetIntensity(SpillLumens*Fraction);
    if(Glass.IsValid())Glass->SetScalarParameterValue(TEXT("Mains"),Fraction);
}

void ADADesk::CacheHallTubes(UInstancedStaticMeshComponent* Run) {
    // The cooked run has one material for every tube. Pair the existing
    // instances once so that changing a single ballast never dims the hall.
    if(!Run || !Run->GetStaticMesh() || !Run->GetMaterial(1) ||
       Run->GetInstanceCount()!=2*HallLamps.Num() || HallLamps.IsEmpty())return;
    TArray<TArray<FTransform>> Pairs;
    Pairs.SetNum(HallLamps.Num());
    for(int32 I=0;I<Run->GetInstanceCount();++I) {
        FTransform T;
        if(!Run->GetInstanceTransform(I,T,true))return;
        const int32 Match=HallLamps.IndexOfByPredicate([&](const FExchangeLamp& Light) {
            return Light.Direct.IsValid() && FVector::Dist2D(Light.Direct->GetComponentLocation(),T.GetLocation())<22.;
        });
        if(Match==INDEX_NONE || Pairs[Match].Num()==2)return;
        Pairs[Match].Add(T);
    }
    for(int32 I=0;I<HallLamps.Num();++I) {
        auto* Glass=NewObject<UInstancedStaticMeshComponent>(Run->GetOwner());
        Glass->SetMobility(EComponentMobility::Static);
        Glass->SetStaticMesh(Run->GetStaticMesh());
        Glass->SetMaterial(0,Run->GetMaterial(0));
        HallLamps[I].Glass=Glass->CreateDynamicMaterialInstance(1,Run->GetMaterial(1));
        Glass->SetCastShadow(Run->CastShadow);
        Glass->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Glass->SetGenerateOverlapEvents(false);
        Glass->SetCanEverAffectNavigation(false);
        Glass->AddInstances(Pairs[I],false,true,false);
        Glass->RegisterComponent();
    }
    Run->SetVisibility(false);
}

int32 ADADesk::FindCornerLamp(FVector Listener,FVector Threat) const {
    // A short, walkable L around one wall. Do not hint across a thin wall
    // with no way round, or through the floor, or once the threat is visible.
    const double Walk=FMath::Abs(Threat.X-Listener.X)+FMath::Abs(Threat.Y-Listener.Y);
    if(Walk>830. || FMath::Abs(Listener.Z-Threat.Z)>100.)return INDEX_NONE;
    auto* World=GetWorld();
    FCollisionQueryParams Params(SCENE_QUERY_STAT(ExchangeCorner),false,GetPawn());
    if(Hunter)Params.AddIgnoredActor(Hunter);
    auto Clear=[&](FVector A,FVector B) {
        return !World->LineTraceTestByChannel(A,B,ECC_Visibility,Params);
    };
    if(Clear(Listener,Threat))return INDEX_NONE;
    auto Room=[&](FVector A,FVector B) {
        return !World->SweepTestByChannel(A,B,FQuat::Identity,ECC_Pawn,
            FCollisionShape::MakeCapsule(48.f,92.f),Params);
    };
    // Both endpoints are at head height. Check the turn at torso height,
    // including the legs, so a desk cannot stand in for an open passage.
    const FVector A(Listener.X,Listener.Y,104.),B(Threat.X,Threat.Y,104.);
    FVector Turn(A.X,B.Y,A.Z);
    if(!Room(A,Turn) || !Room(Turn,B)) {
        Turn=FVector(B.X,A.Y,A.Z);
        if(!Room(A,Turn) || !Room(Turn,B))return INDEX_NONE;
    }
    int32 Choice=INDEX_NONE;
    double Best=0.;
    for(int32 I=0;I<HallLamps.Num();++I) {
        const auto* Light=HallLamps[I].Direct.Get();
        if(!Light || !Light->IsVisible())continue;
        const FVector At=Light->GetComponentLocation();
        const double Near=FVector::Dist2D(At,A);
        if(Near>460.)continue;
        const double Score=FVector::Dist2D(At,Turn)+.45*Near;
        if((Choice==INDEX_NONE || Score<Best) && Clear(Listener,At)) {
            Choice=I;
            Best=Score;
        }
    }
    return Choice;
}

void ADADesk::ClearCornerLight() {
    if(HallLamps.IsValidIndex(DippingLamp))HallLamps[DippingLamp].SetPower(1.f);
    DippingLamp=INDEX_NONE;
    DipTime=0.f;
}

void ADADesk::TickCornerLight(float Dt) {
    // A local cue from the actual mirrored pose, never a second AI decision.
    // The breaker bank, telephone, deck lamps and global exposure are untouched.
    if(!IsValid(Hunter) || !Hunter->Ready() || !GetPawn() || Caught() || Hunter->Executing() || Screen!=Page::Play) {
        ClearCornerLight();
        return;
    }
    NextLampCheck-=Dt;
    if(DippingLamp!=INDEX_NONE) {
        DipTime+=Dt;
        if(DipTime>=.82f) {ClearCornerLight();return;}
        const float Drop=FMath::SmoothStep(0.f,.13f,DipTime)*(1.f-FMath::SmoothStep(.24f,.82f,DipTime));
        HallLamps[DippingLamp].SetPower(1.f-.72f*Drop);
        return;
    }
    const FVector Here=GetPawn()->GetPawnViewLocation();
    const FVector There=Hunter->GetActorLocation()+FVector(0,0,156.);
    const double RangeSq=FVector::DistSquared2D(Here,There);
    if(RangeSq>FMath::Square(925.))DipArmed=true;
    if(!DipArmed || NextLampCheck>0.f || RangeSq>FMath::Square(710.))return;
    NextLampCheck=.08f;
    DippingLamp=FindCornerLamp(Here,There);
    if(DippingLamp!=INDEX_NONE) {
        DipArmed=false;
        NextLampCheck=4.5f;
    }
}

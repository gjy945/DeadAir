#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"

namespace {
// Just below the hanging light, never inside the cargo's blocking geometry.
FVector Receiver(const DABay::State& Bay) {
    const auto P=Bay.Load();
    return {P.X,P.Y,284.};
}
}

bool ADADesk::UnderCarriage(FVector Here,const APawn* Visitor) const {
    const FVector At=Receiver(Bay);
    return FVector::DistSquared2D(Here,At)<=FMath::Square(DABay::State::PoolRadius) &&
        FMath::Abs(Here.Z-At.Z)<245. &&
        !GetWorld()->LineTraceTestByChannel(Here,At,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Visitor));
}

DABay::Guide ADADesk::GuideCarriage() const {
    using G=DABay::Guide;
    if(!Bay.NeedsGuide() || Bay.Dark())return G::None;
    const FVector At=Receiver(Bay);
    G Best=G::None;
    for(const auto* Reader:LivingReaders()) {
        const auto* Person=Cast<ADAOperator>(Reader->GetPawn());
        if(!Person || Reader->Caught() || Person->OnFilm())continue;
        const FVector Here=Person->GetActorLocation();
        if(UnderCarriage(Here,Person)) {
            // A runner in the pool sets the pace even if someone behind
            // them keeps the lamp lit. Never depend on controller order.
            Best=Bay.UnderLamp({float(Here.X),float(Here.Y)});
            if(Best==G::Lead)return Best;
            continue;
        }
        if(Best!=G::None)continue;
        const bool Local=Reader->IsLocalController();
        if(!(Local?Person->Lit():bool(Person->Wear&8)))continue;
        const FVector Eye=Local?Person->Eye->GetComponentLocation():Person->LeanEye(Person->Peek);
        const FVector Aim=Local?Person->Eye->GetForwardVector():Person->GetBaseAimRotation().Vector();
        const FVector To=At-Eye;
        if(DABay::State::BeamHits(To.SizeSquared(),FVector::DotProduct(To.GetSafeNormal(),Aim)) &&
            !GetWorld()->LineTraceTestByChannel(Eye,At,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Person)))
            Best=G::Beam;
    }
    return Best;
}

void ADADesk::ShowWorkLamp() {
    const float Skin=Bay.Ballast();
    if(FMath::IsNearlyEqual(Skin,LastBallast,.0005f))return;
    LastBallast=Skin;
    if(auto* Light=BayBulb.Get()) {
        Light->SetIntensity(WorkLumens*Skin);
        Light->SetTemperature(WorkWarmth+1140.f*(Skin-1.f));
    }
    if(auto* Glass=WorkGlass.Get())
        Glass->SetScalarParameterValueOnMaterials(TEXT("Ballast"),Skin);
}

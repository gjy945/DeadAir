#include "Highway.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#if WITH_EDITOR
#include "Components/SpotLightComponent.h"
#endif
#include "EngineUtils.h"

namespace {
FTransform MovingFrame(DAMotor::Frame P) {
    return FTransform(FRotator(0,FMath::RadiansToDegrees(P.Yaw)+90.,0),FVector(P.X*100.,P.Y*100.,.2));
}
}

bool ADAHighway::MapTraffic() {
    using namespace DAMotor;
    for(int I=0;I<3;++I) {
        const FName Tag(*FString::Printf(TEXT("Counterflow%d"),I));
        const auto Home=MovingFrame(Road(Traffic[I].Start,Traffic[I].Lane));
        auto& Rig=Vehicles[I];
        for(TActorIterator<AActor> It(GetWorld());It;++It) {
            if(!It->ActorHasTag(Tag))continue;
            auto* Part=It->FindComponentByClass<UInstancedStaticMeshComponent>();
            if(!Part || !Part->GetStaticMesh() || Part->Mobility!=EComponentMobility::Movable)return false;
            const auto Name=Part->GetStaticMesh()->GetFName();
            const int K=Name==TEXT("Sedan")?0:Name==TEXT("RimLeft")?1:Name==TEXT("RimRight")?2:-1;
            if(K<0 || Rig.Mesh[K].IsValid() || Part->GetInstanceCount()!=(K?2:1))return false;
            Rig.Mesh[K]=Part;
            for(int J=0;J<Part->GetInstanceCount();++J) {
                FTransform T;
                if(!Part->GetInstanceTransform(J,T,true))return false;
                Rig.Hub[K][J]=T.GetRelativeTransform(Home);
                if(Rig.Hub[K][J].GetLocation().Length()>(K?196.:1.))return false;
            }
        }
        for(const auto& Part:Rig.Mesh)if(!Part.IsValid())return false;
    }
    return true;
}

void ADAHighway::PoseTraffic() {
    using namespace DAMotor;
    for(int I=0;I<3;++I) {
        const bool Meeting=Car.Other.Id==I;
        const bool Ahead=Car.Next<Count && Beats[Car.Next].At<=Traffic[I].Start;
        auto& Rig=Vehicles[I];
        if(!Meeting && !Ahead) {
            // Only retire the car once both bumpers and the rear view clear.
            if(Rig.Mesh[0]->IsVisible())for(auto& Part:Rig.Mesh)Part->SetVisibility(false);
            continue;
        }
        if(!Rig.Mesh[0]->IsVisible())for(auto& Part:Rig.Mesh)Part->SetVisibility(true);
        if(!Meeting && Rig.AtRest)continue;
        const auto Base=MovingFrame(Meeting?Car.Other.Place():Road(Traffic[I].Start,Traffic[I].Lane));
        const FQuat Roll(FVector::ForwardVector,Meeting?-Car.Other.Travel()/.334:0.);
        for(int K=0;K<3;++K) {
            auto* Part=Rig.Mesh[K].Get();
            for(int J=0;J<(K?2:1);++J) {
                auto T=Rig.Hub[K][J];
                if(K)T.SetRotation(Roll*T.GetRotation());
                Part->UpdateInstanceTransform(J,T*Base,true,J==(K?1:0),!Meeting);
            }
        }
        Rig.AtRest=!Meeting;
    }
}

#if WITH_EDITOR
bool ADAHighway::CheckMeeting() const {
    if(!Car.Other.Live())return false;
    const auto& Rig=Vehicles[Car.Other.Id];
    const auto Pose=MovingFrame(Car.Other.Place());
    for(int K=0;K<3;++K) {
        auto* Part=Rig.Mesh[K].Get();
        if(!Part || !Part->IsVisible())return false;
        for(int J=0;J<(K?2:1);++J) {
            FTransform Actual;
            if(!Part->GetInstanceTransform(J,Actual,true))return false;
            const FVector Hub=Pose.TransformPosition(Rig.Hub[K][J].GetLocation());
            if(FVector::Dist(Hub,Actual.GetLocation())>.25)return false;
        }
    }
    for(int I=0;I<2;++I) {
        auto* Lamp=Lamps[I+2];
        if(!Lamp->IsVisible() || FVector::Dist(Lamp->GetComponentLocation(),
            Pose.TransformPosition({I?-68.:68.,252.,71.8}))>.25)return false;
    }
    return true;
}
#endif

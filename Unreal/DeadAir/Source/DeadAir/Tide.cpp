#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using Port=DATide::Device;
using Wake=DATide::Result;
constexpr double SwellSeconds=3.9026;
}
DATide::Device ADADesk::TideDevice(const AActor* Target) {
    if (!Target) return Port::None;
    if (Target->ActorHasTag(TEXT("TideGear"))) return Port::Brake;
    static const FName Names[]={TEXT("TideWest"),TEXT("TideEast"),TEXT("TideBrake"),TEXT("TideAnchor"),
        TEXT("TideBypass"),TEXT("TideFeed"),TEXT("TideWaste"),TEXT("TidePhone")};
    static_assert(UE_ARRAY_COUNT(Names)==int(Port::Phone));
    for (int I=0;I<UE_ARRAY_COUNT(Names);++I) if (Target->ActorHasTag(Names[I])) return Port(I+1);
    return Port::None;
}
void ADADesk::StartTide() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Field=Machinery->Attenuation;
    Field.bSpatialize=true;
    Field.AttenuationShapeExtents.X=94;
    Field.FalloffDistance=1960;
    Field.bEnableOcclusion=true;
    Field.OcclusionVolumeAttenuation=.29f;
    Field.OcclusionLowPassFilterFrequency=1580;
    for (auto* Cue:{TEXT("ShutLatch"),TEXT("OpenLatch"),TEXT("Runoff"),TEXT("Sluice"),TEXT("Chain"),
                    TEXT("Crank"),TEXT("Lift"),TEXT("Bell"),TEXT("Puddle"),TEXT("Catch"),TEXT("Wind")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    // Previously generated maps overrode the stair mesh with the generic
    // wood used by office counters. Remove only that obsolete override.
    for(TActorIterator<AStaticMeshActor> It(GetWorld());It;++It) {
        auto* Mesh=It->GetStaticMeshComponent();
        if(Mesh && Mesh->GetStaticMesh() && Mesh->GetStaticMesh()->GetFName()==TEXT("OakFlight") &&
            Mesh->GetMaterial(0) && Mesh->GetMaterial(0)->GetFName()==TEXT("M_SaltOak"))
            Mesh->SetMaterial(0,nullptr);
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Key=It->Tags[0];
        if(Key==TEXT("SaltLamp")) {
            const FVector At=It->GetActorLocation();
            if(auto* Lamp=It->FindComponentByClass<UPointLightComponent>()) {
                if(FMath::Abs(At.X-644.)<1. && FMath::Abs(At.Y-637.)<1.) {
                    // Broad indirect light coming up from the flooded shaft.
                    Lamp->SetIntensity(At.Z<-1200.?1360.f:1155.f);
                    Lamp->SetVolumetricScatteringIntensity(.18f);
                } else if(Lamp->CastShadows) {
                    Lamp->SetSourceRadius(5.f);
                    Lamp->SetSoftSourceRadius(12.f);
                    Lamp->ContactShadowLengthInWS=true;
                    Lamp->ContactShadowLength=10.f;
                    Lamp->SetVolumetricScatteringIntensity(.68f);
                    Lamp->MarkRenderStateDirty();
                } else if(Lamp->SpecularScale>0.f) {
                    Lamp->SetSourceRadius(22.f);
                    Lamp->SetSoftSourceRadius(35.f);
                    Lamp->SetSpecularScale(.67f);
                }
            }
        }
        if (!Key.ToString().StartsWith(TEXT("Tide"))) continue;
        TidePieces.Add(Key,*It);
        if (Key.ToString().StartsWith(TEXT("TideBridge"))) BridgeParts.Add(Key);
        TideOrigins.Add(Key,It->GetActorLocation());
    }
    if(auto* Owner=Tidal(TEXT("TideSump"))) {
        auto* SaltMist=NewObject<ULocalFogVolumeComponent>(Owner);
        SaltMist->SetMobility(EComponentMobility::Movable);
        SaltMist->SetWorldLocation({594,572,-1678});
        SaltMist->SetWorldScale3D(FVector(1.41));
        SaltMist->SetHeightFogExtinction(0.f);
        SaltMist->SetRadialFogExtinction(.71f);
        SaltMist->SetFogAlbedo(FLinearColor(.62,.75,.84));
        SaltMist->RegisterComponent();
    }
    Tide.Sea=FMath::RandRange(0,1);
    Tide.Mark=.26+.165*FMath::RandRange(0,2);
    // Sample the connected floors at their working height. The ward grille
    // is sweep-tested again while closed. The dog wakes when the span docks.
    Tide.Bridge=Tide.Door=1.;
    PoseTide();
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (!Hunter || (HasAuthority() && !Hunter->Prepare(GetPawn(),false,false,false,false,true)))
        UE_LOG(LogTemp,Error,TEXT("Tide well has no connected hunting path"));
    Tide.Bridge=Tide.Door=0.;
    Say(TEXT("Level 54    螺旋楼梯间    /    楼下有扇窗，一阵阵往里灌水。"),5.f);
#if WITH_EDITOR
    FString Frame;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Frame);
    if (Portrait) {
        const auto View=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            GetPawn()->FindComponentByClass<UCharacterMovementComponent>()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Tide.Time=3.61;Tide.Sea=0;Tide.Mark=.425;
        Tide.Vented=true;Tide.Sash=1.;
        if (Frame==TEXT("Descent")) View({-46,72,158},-19,11);
        if (Frame==TEXT("Seaward")) View({1393,-283,-78},-4,-111);
        if (Frame==TEXT("Hoist")) View({1438,1266,-316},-8,-18);
        if (Frame==TEXT("Trestle")) View({1152,1190,-322},-24,184);
        if (Frame==TEXT("Sounding")) View({1130,571,-1149},-4,-89);
        if (Frame==TEXT("Below")) View({28,3,-798},-19,43);
        if (Frame==TEXT("Bilge")) View({1402,1165,-1277},-9,5);
        if (Frame==TEXT("Infirmary")) {Tide.Door=1.;View({-185,44,-1757},-6,185);}
        if (Frame!=TEXT("Descent") && Frame!=TEXT("Hoist")) {
            Tide.Latched=true;Tide.Bridge=1.;
        }
        if (Hunter && Hunter->Ready()) {
            if (Frame==TEXT("Below")) Hunter->Portrait({489,489,-1133.4},FRotator(21,-135,0));
            if (Frame==TEXT("Sounding")) Hunter->Portrait({1202,155,-1200},FRotator(0,81,0));
        }
    }
#endif
    PoseTide();
}
void ADADesk::UseTide(AActor* Target) {
    if (!Target) return;
    const auto Part=TideDevice(Target);
    const FVector Here=Target->GetActorLocation();
    const auto Result=Tide.Use(Part);
    if(Result==Wake::Quiet)return;
    if(Result==Wake::End){TravelTo(TEXT("/Game/Generated/L109"));return;}
    const uint8 Detail=Tide.Between()?0:Tide.Water>Tide.Mark?1:2;
    TideCue(Result,Here,Detail);
    PoseTide();
}

void ADADesk::TideCue(DATide::Result Result,FVector Here,uint8 Detail) {
    SceneCue(Detail,uint8(Result),Here);
    switch(Result) {
    case Wake::Rattle:BaySound(TEXT("ShutLatch"),Here);Say(TEXT("这扇钉死了。隔壁窗缝里有蓝光。"));break;
    case Wake::Vent:
        BaySound(TEXT("OpenLatch"),Here);BaySound(TEXT("Wind"),Here,.67f);
        BaySound(TEXT("Chain"),{1885,1061,-341});
        Say(TEXT("海风进来了。下面绞车的摆锤动了。"));break;
    case Wake::Airlock:BaySound(TEXT("ShutLatch"),Here);Say(TEXT("摆锤没动。上层海窗还关着。"));break;
    case Wake::Slip:BaySound(TEXT("Catch"),Here);Say(TEXT("卡不住。等摆锤进到两片铁夹中间。"),2.7f);break;
    case Wake::Lower:
        BaySound(TEXT("Crank"),Here);BaySound(TEXT("Lift"),{602,1213,-238});
        Say(TEXT("吊桥在往下放。"));break;
    case Wake::Drop:
        BaySound(TEXT("Chain"),Here);
        Say(TEXT("锚绳松了。"));break;
    case Wake::Slow:BaySound(TEXT("Crank"),Here);Say(TEXT("旁通开了。下面的浮子会慢一点。"));break;
    case Wake::Fill:case Wake::Empty:case Wake::Fighting:case Wake::Shut:
        BaySound(TEXT("Crank"),Here);
        if (Result==Wake::Fighting) Say(TEXT("水从另一根管子流走了，两只阀都开着。"),2.9f);
        else if (Result==Wake::Empty || Result==Wake::Fill) {
            BaySound(TEXT("Runoff"),Here,.74f);
            Say(Result==Wake::Empty?TEXT("水位在降。浮子要停在两道亮线之间。"):TEXT("开始补水了。"),2.8f);
        } else if (Detail) Say(Detail==1?TEXT("还高了点。"):TEXT("太低了，得补点水。"),1.9f);
        break;
    case Wake::Flooded:Say(TEXT("听筒还泡在水里。先去楼上的泵房。"),2.3f);break;
    case Wake::Open:
        BaySound(TEXT("Lift"),{-212,0,-1778});
        BaySound(TEXT("Bell"),{-1221,-3,-1820},1.3f);
        Say(TEXT("水退了。最底下的闸门正在升起。"));break;
    case Wake::Splash:BaySound(TEXT("Sluice"),Here);break;
    default:break;
    }
}
void ADADesk::PoseTide() {
    auto Move=[this](FName Id,FVector Delta) {
        if (auto* Part=Tidal(Id)) Part->SetActorLocation(TideOrigins.FindRef(Id)+Delta);
    };
    const double Motion=Tide.Vented?Tide.Weight():0.;
    const double Beam=FMath::Asin(.5*Motion);
    const double Drift=Tide.Swell();
    for (int I=0;I<2;++I) {
        const bool Chosen=Tide.Sea==I;
        const double Gap=Chosen?FMath::SmoothStep(0.,1.,Tide.Sash):0.;
        Move(I?TEXT("TideEast"):TEXT("TideWest"),{0,0,Gap*148.+(Chosen?Drift*5:0.)});
        if (auto* Surf=Tidal(I?TEXT("TideSurf1"):TEXT("TideSurf0"))) Surf->SetActorHiddenInGame(!Chosen || Gap>.08);
        if (auto* Light=Tidal(I?TEXT("TideWave1"):TEXT("TideWave0")))
            if (auto* C=Light->FindComponentByClass<ULightComponent>())
                C->SetIntensity(Chosen?97+268*Drift+139*Gap:23);
    }
    Move(TEXT("TideBeam"),{0,30.5*Motion,61.*(1.-FMath::Cos(Beam))});
    if (auto* A=Tidal(TEXT("TideBeam"))) A->SetActorRotation(FRotator(0,0,-FMath::RadiansToDegrees(Beam)));
    Move(TEXT("TideWeight"),{0,61.*Motion,122.*(1.-FMath::Cos(Beam))});
    const double Fall=-423.*FMath::SmoothStep(0.,1.,Tide.Bridge);
    for (auto Tag:BridgeParts) Move(Tag,FVector(0,0,Fall));
    Move(TEXT("TideLatch"),{0,0,Tide.Docked()?-149.:0.});
    const FVector Surge(37*FMath::Sin(Tide.Time*.44),28*FMath::Cos(Tide.Time*.57),43.*Drift);
    Move(TEXT("TideBead"),Surge);Move(TEXT("TideGleam"),Surge);
    if(auto* Rope=Tidal(TEXT("TideAnchor"));Rope && Rope->IsHidden()!=Tide.Released) {
        Rope->SetActorHiddenInGame(Tide.Released);
        Rope->SetActorEnableCollision(!Tide.Released);
    }
    const double Drop=Tide.Chain*Tide.Chain;
    Move(TEXT("TideDropAnchor"),{0,0,-1480*Drop});
    Move(TEXT("TideDropCable"),{0,0,-740*Drop});
    if (auto* A=Tidal(TEXT("TideDropCable"))) A->SetActorScale3D({.06,.06,12.11+14.8*Drop});
    Move(TEXT("TideFloat"),{0,0,-89+145*Tide.Water});
    for (auto Tag:{TEXT("TideBand1"),TEXT("TideBand-1")}) Move(Tag,{0,0,-70+145*Tide.Mark});
    for (FName Tag:{TEXT("TideFeed"),TEXT("TideWaste"),TEXT("TideBypass")}) {
        if (auto* A=Tidal(Tag)) {
            const bool Turning=Tag==FName(TEXT("TideFeed"))?Tide.Fill:Tag==FName(TEXT("TideWaste"))?Tide.Dump:Tide.Bypassed;
            A->SetActorRotation(FRotator(0,0,Turning?117:0));
        }
    }
    const double Gate=FMath::SmoothStep(0.,1.,Tide.Door);
    for (auto Tag:{TEXT("TideGate"),TEXT("TideGateLip")}) Move(Tag,{0,0,298*Gate});
    const double Level=39*(Tide.Water-.86)+3.7*Drift-219*Gate;
    Move(TEXT("TideSump"),{0,0,Level}); Move(TEXT("TideDropBoat"),{0,0,Level+2.*Drift});
}
void ADADesk::ResetTide() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    const bool NearBridge=!Tide.Docked() || (Hunter && FVector::Dist(Hunter->GetActorLocation(),FVector(0,1200,-720))<895);
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(NearBridge?FVector(1190,1177,-387):FVector(-39,1207,-627),false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-7,NearBridge?180:-90,0));
    RetryAt=0;
    if (Hunter) Hunter->BreakOff();
    Tide.Fill=Tide.Dump=false;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.45f,FLinearColor::Black,true,false);
    if (!Tide.Docked()) Say(TEXT("前面断了。绞车还在平台上。"),3.f);
    else Say(Tide.Drained?TEXT("底下的闸门还开着。"):TEXT("慢点走，桥上有回声。"),3.f);
}
void ADADesk::TickTide(float Dt) {
    // Losing a footing only affects that climber. A spectator cannot
    // trigger the solo rescue or stop a partner from opening the gate.
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    for(auto* Reader:Players) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Here=Agent->GetActorLocation();
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        if (Feet<-1964 || (!Tide.Docked() && Feet<-539)) {
            TideCue(Wake::Splash,Here,0);
            if(InCrew()){DieHere(Agent);continue;}
            RetryAt=GetWorld()->GetTimeSeconds()+1.65f;
            Agent->GetCharacterMovement()->StopMovementImmediately();
            PlayerCameraManager->StartCameraFade(0.f,1.f,.38f,FLinearColor::Black,true,true);
            return;
        }
    }
    const auto Before=Tide;
    const auto Result=Tide.Tick(Dt);
    PoseTide();
    TideAmbience(Before);
    if(Result==Wake::Open)TideCue(Result,{-212,0,-1778},0);
    if(Tide.Docked()) {
        if(InCrew())HuntCrew(Dt);
        else TickHunt(Dt);
    }
    if (GetWorld()->GetTimeSeconds()>=Until) Feedback.Reset();
}

void ADADesk::TideAmbience(const DATide::State& Last) {
    const double Before=Last.Time;
    if (FMath::FloorToInt(Before/SwellSeconds)!=FMath::FloorToInt(Tide.Time/SwellSeconds)) {
        const auto* Bead=Tidal(TEXT("TideBead"));
        BaySound(TEXT("Sluice"),Tide.Vented && Bead?Bead->GetActorLocation():
            FVector(Tide.Sea?1369:1031,-710,-69),Tide.Vented?.52f:1.08f);
    }
    if (Tide.Vented && !Tide.Latched && FMath::FloorToInt((Before-Tide.CatchStart)*1.91/PI)!=
            FMath::FloorToInt((Tide.Time-Tide.CatchStart)*1.91/PI))
        BaySound(TEXT("Chain"),{1885,1061,-369},.6f);
    if (!Last.Docked() && Tide.Docked()) {
        BaySound(TEXT("Catch"),{999,1200,-480});
        Say(TEXT("桥接上了。下面有东西在刨木板。"),3.6f);
    }
    if (Last.Chain<1. && Tide.Chain>=1.) {
        BaySound(TEXT("Sluice"),{877,325,-1953});
        if (HasAuthority() && Hunter) Hunter->Hear({0,1200,-1680},6800.f);
    }

}

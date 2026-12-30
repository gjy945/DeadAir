#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Engine/Light.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

DAPower::Device ADADesk::PowerDevice(const AActor* Target) {
    if (Target) {
        static const FName Tags[]={TEXT("Diesel"),TEXT("Selector"),TEXT("PhaseDial"),
                                  TEXT("Purge"),TEXT("Tie"),TEXT("Road")};
        for (int I=0;I<UE_ARRAY_COUNT(Tags);++I)
            if (Target->ActorHasTag(Tags[I])) return static_cast<DAPower::Device>(I+1);
    }
    return DAPower::Device::None;
}

void ADADesk::StartPower() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Settings=Machinery->Attenuation;
    Settings.bSpatialize=true;
    Settings.bAttenuate=true;
    Settings.AttenuationShapeExtents.X=220;
    Settings.FalloffDistance=3050;
    Settings.bEnableOcclusion=true;
    Settings.OcclusionLowPassFilterFrequency=1600;
    Settings.OcclusionVolumeAttenuation=.48f;
    for (const TCHAR* Cue:{TEXT("SwitchArc"),TEXT("BleedHiss"),TEXT("Lift"),TEXT("Chain"),TEXT("Catch")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->ActorHasTag(TEXT("PowerDoor"))) {Panel=*It;ClosedPosition=It->GetActorLocation();}
        if (It->ActorHasTag(TEXT("Purge"))) Valve=*It;
        if (It->ActorHasTag(TEXT("BridgeLamp")) || It->ActorHasTag(TEXT("BridgeTube"))) BridgeLights.Add(*It);
        if (It->ActorHasTag(TEXT("LiveWater"))) WaterLights.Add(*It);
        if (It->ActorHasTag(TEXT("TunnelLight"))) TunnelLights.Add(*It);
        if (It->ActorHasTag(TEXT("PulseLeft"))) LeftPulse=*It;
        if (It->ActorHasTag(TEXT("PulseRight"))) RightPulse=*It;
    }
    UpdatePowerLights();
    Say(TEXT("Level 3    发电站    /    闸门断电了。先把柴油机打着。"),6.f);
}

void ADADesk::UpdatePowerLights() {
    auto Set=[](const TWeakObjectPtr<AActor>& Lamp,bool On) {
        if (!Lamp.IsValid()) return;
        if (auto* Light=Cast<ALight>(Lamp.Get())) Light->GetLightComponent()->SetVisibility(On);
        else Lamp->SetActorHiddenInGame(!On);
    };
    for (auto& Lamp:BridgeLights) Set(Lamp,Power.Source==DAPower::Feed::Bridge);
    for (auto& Lamp:WaterLights) Set(Lamp,Power.Live());
    for (auto& Lamp:TunnelLights) Set(Lamp,Power.Connected);
    Set(LeftPulse,Power.Left());
    Set(RightPulse,Power.Right());
}

void ADADesk::UsePower(AActor* Target) {
    using E=DAPower::Event;
    const auto D=PowerDevice(Target);
    if (D==DAPower::Device::None) return;
    const auto Event=Power.Use(D);
    const FVector At=Target->GetActorLocation();
    auto Noise=[&](FName Sound,FVector Point,float Range) {
        BaySound(Sound,Point);
        if (Hunter) Hunter->Hear(Point,Range);
    };
    UpdatePowerLights();
    switch (Event) {
    case E::Cold: Say(TEXT("没电。入口有台柴油机。"));break;
    case E::Started:
        Noise(TEXT("Lift"),At,4700);
        Say(TEXT("桥上来电了。要走下层，拨一下工具车旁的开关。"),6);break;
    case E::Fan:
        Noise(TEXT("BleedHiss"),{2660,3080,0},3800);
        Say(TEXT("积水断电了。蹲过风道，拧开红阀。"),5);break;
    case E::Bridge:
        BaySound(TEXT("Catch"),At);
        Say(TEXT("检修桥通电。两盏灯一起亮时合闸。"),5);break;
    case E::WrongFeed:
        Say(Power.Live()?TEXT("排风没开。桥上的同步箱有电。"):TEXT("桥上没电。下层的排风阀能用了。"));break;
    case E::Miss:
        Noise(TEXT("SwitchArc"),{At.X,620,310},4900);
        Say(TEXT("没对上。等两盏灯同时亮。"),2.5f);break;
    case E::Synced:
        Noise(TEXT("Catch"),{At.X,620,310},1450);
        Say(TEXT("两路电对上了。下桥，在卷闸旁送电。"));break;
    case E::Vent:
        Noise(TEXT("BleedHiss"),{3330,3230,0},4500);
        Say(TEXT("压力在降。卷闸旁的总闸能合了。"));break;
    case E::Draining: Say(TEXT("等压力降下来。"),1);break;
    case E::Isolated: Say(TEXT("这边接好了。总闸在卷闸旁。"));break;
    case E::NotReady:
        Say(Power.Source==DAPower::Feed::Fan?TEXT("先拧开下层的红阀。"):TEXT("检修桥上的两盏灯还没对上。"));break;
    case E::Raised:
        Noise(TEXT("Chain"),{4782,1900,0},5000);
        Say(TEXT("卷闸开了。上那辆车。"));break;
    case E::Locked: Say(TEXT("卷闸还没升到顶。"),1.2f);break;
    case E::Complete: TravelTo(TEXT("/Game/Generated/L069"));break;
    default:break;
    }
}

void ADADesk::TickPower(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || Caught()) return;
    const float Now=GetWorld()->GetTimeSeconds();
    if (Now>Until) Feedback.Reset();
    const FVector Here=Agent->GetActorLocation();
    const double Floor=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    const bool Contact=FMath::Abs(Here.X-2760)<319 && FMath::Abs(Here.Y-3080)<238 && Floor<8;
    const bool Left=Power.Left(),Right=Power.Right();
    const float PreviousLift=Power.Lift,PreviousTurn=Power.Valve;
    const auto Event=Power.Tick(Dt,Contact);
    if (Left!=Power.Left() || Right!=Power.Right()) UpdatePowerLights();
    RenderPower(PreviousLift,PreviousTurn);
    if (Event==DAPower::Event::Shock) {
        BaySound(TEXT("SwitchArc"),Here);
        Say(TEXT("水里有电！退回去！"),2);
    } else if (Event==DAPower::Event::Grounded) {
        RetryAt=Now+2.25f;
        Agent->GetCharacterMovement()->StopMovementImmediately();
        PlayerCameraManager->StartCameraFade(0.f,1.f,.34f,FLinearColor::Black,true,true);
        Say(TEXT("把电切给排风机，水里才安全。"),2.f);
    }
}

void ADADesk::RenderPower(float PreviousLift,float PreviousTurn) {
    const float Now=GetWorld()->GetTimeSeconds();
    const FVector Here=GetPawn()->GetActorLocation();
    if (Power.Live()) {
        if (Now>=NextArc) {
            NextArc=Now+FMath::FRandRange(2.3f,4.8f);
            if (FVector::DistSquared(Here,FVector(2740,3080,0))<1250.*1250.)
                BaySound(TEXT("SwitchArc"),{2540,3076,25},.51f);
        }
        for (auto& Lamp:WaterLights) if (auto* Light=Cast<ALight>(Lamp.Get()))
            Light->GetLightComponent()->SetIntensity(146.f+53.f*FMath::Sin(Now*27.f)+(NextArc-Now<.13f?380.f:0.f));
    }
    if (Valve.IsValid() && PreviousTurn!=Power.Valve)
        Valve->SetActorRotation(FRotator(0,180,327*FMath::SmoothStep(0.f,1.f,Power.Valve)));
    if (Panel && PreviousLift!=Power.Lift)
        Panel->SetActorLocation(ClosedPosition+FVector(0,0,365*FMath::SmoothStep(0.f,1.f,Power.Lift)));
}

void ADADesk::ShiftPower(float Dt) {
    const auto Prior=Power;
    Power.Tick(Dt,false);
    RenderPower(Prior.Lift,Prior.Valve);
    if(Prior.Left()!=Power.Left() || Prior.Right()!=Power.Right())UpdatePowerLights();
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It) {
        auto* Reader=Cast<ADADesk>(It->Get());
        auto* Agent=Reader?Cast<ADAOperator>(Reader->GetPawn()):nullptr;
        if(!Agent || Agent->Fallen || !Reader->Briefed)continue;
        const FVector Here=Agent->GetActorLocation();
        const double Floor=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const bool Contact=FMath::Abs(Here.X-2760)<319 && FMath::Abs(Here.Y-3080)<238 && Floor<8;
        auto Personal=Prior;Personal.Exposure=Reader->FollowExposure;
        const auto Result=Personal.Tick(Dt,Contact);
        Reader->FollowExposure=Personal.Exposure;
        if(Result==DAPower::Event::Shock) {
            BaySound(TEXT("SwitchArc"),Here);
            Reader->ClientInfo(TEXT("水里有电！退回去！"),1.8f);
        }
        if(Result==DAPower::Event::Grounded)DieHere(Agent);
    }
}

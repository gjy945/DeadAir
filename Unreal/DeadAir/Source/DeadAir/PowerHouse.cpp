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

#include "Components/StaticMeshComponent.h"

namespace {
using PD=DAPower::Device;
using PE=DAPower::Event;
const FName PowerTags[]={NAME_None,TEXT("Diesel"),TEXT("Selector"),TEXT("PhaseDial"),
    TEXT("Purge"),TEXT("Tie"),TEXT("Road"),TEXT("BranchOne"),TEXT("BranchTwo"),
    TEXT("BranchThree"),TEXT("CraneWest"),TEXT("CraneEast")};
static_assert(UE_ARRAY_COUNT(PowerTags)==int(PD::CraneEast)+1);
void Pilot(const TWeakObjectPtr<AActor>& Item,FVector Glow) {
    if(Item.IsValid())if(auto* Mesh=Item->FindComponentByClass<UStaticMeshComponent>())
        Mesh->SetVectorParameterValueOnMaterials(TEXT("Glow"),Glow);
}
}

PD ADADesk::PowerDevice(const AActor* Target) {
    if(Target)for(int I=1;I<UE_ARRAY_COUNT(PowerTags);++I)
        if(Target->ActorHasTag(PowerTags[I]))return PD(I);
    return PD::None;
}

const TCHAR* ADADesk::PowerVerb(const AActor* Target) const {
    switch(PowerDevice(Target)) {
    case PD::Diesel:return Power.Primed?nullptr:TEXT("启动柴油机");
    case PD::Selector:return Power.Ready() || Power.Bleeding?nullptr:
        Power.Source==DAPower::Feed::Fan?TEXT("切回检修桥"):TEXT("切到排风机");
    case PD::PhaseDial:return Power.Ready()?nullptr:Power.Unlatched?TEXT("合闸"):TEXT("拉开箱门");
    case PD::Purge:return Power.Bleeding || Power.Ready()?nullptr:TEXT("拧开泄压阀");
    case PD::Tie:return Power.Connected?nullptr:TEXT("给卷闸送电");
    case PD::Road:return TEXT("上车");
    case PD::BranchOne:case PD::BranchTwo:case PD::BranchThree:
        return Power.Isolated()?nullptr:TEXT("断开支路");
    case PD::CraneWest:case PD::CraneEast:return Power.Direction?nullptr:TEXT("开走天车");
    default:return nullptr;
    }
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
        if(It->ActorHasTag(TEXT("BusHinge")))BoxCover=*It;
        if(It->ActorHasTag(TEXT("PressureArm")))Manometer=*It;
        if(It->ActorHasTag(TEXT("CraneSpan")))CraneSpan=*It;
        if(It->ActorHasTag(TEXT("SyncLens0")))SyncLens[0]=*It;
        if(It->ActorHasTag(TEXT("SyncLens1")))SyncLens[1]=*It;
        static const FName Arms[]={TEXT("OpenBlade0"),TEXT("OpenBlade1"),TEXT("OpenBlade2")};
        static const FName Arcs[]={TEXT("ArcLamp0"),TEXT("ArcLamp1"),TEXT("ArcLamp2")};
        static const FName Boots[]={TEXT("Boot0"),TEXT("Boot1"),TEXT("Boot2")};
        static const FName Neons[]={TEXT("LiveBranch0"),TEXT("LiveBranch1"),TEXT("LiveBranch2")};
        for(int I=0;I<3;++I) {
            if(It->ActorHasTag(Arms[I]))Cutout[I]=*It;
            if(It->ActorHasTag(Arcs[I]))FaultGlow[I]=*It;
            if(It->ActorHasTag(Boots[I]))HotJacket[I]=*It;
            if(It->ActorHasTag(Neons[I]))BankPilot[I]=*It;
        }
    }
    if(HasAuthority()) {
#if WITH_EDITOR
        if(!Portrait)
#endif
            Power.Fault=FMath::RandRange(0,2);
    }
    CraneVisual=Power.Crab;
    InstallTread();
    UpdatePowerLights();
    MoveSwitchgear(0.f);
    Say(TEXT("Level 3    发电站    /    卷闸没电。先启动柴油机。"),5.f);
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

    for(int I=0;I<2;++I) {
        const bool On=I?Power.Right():Power.Left();
        Pilot(SyncLens[I],On?(Power.Matched?FVector(.16,3.7,1.3):FVector(5.4,2.8,.52)):FVector::ZeroVector);
    }
    for(int I=0;I<3;++I) {
        const bool Short=Power.Short(I);
        Set(FaultGlow[I],Short);
        Pilot(HotJacket[I],Short?FVector(.94,3.37,7.6):FVector::ZeroVector);
        Pilot(BankPilot[I],!Power.Primed?FVector::ZeroVector:
            Power.Rejected==I?FVector(5.7,.019,.009):
            (Power.Isolated() && I==Power.Fault)?FVector(.018,3.5,.65):FVector(2.2,.54,.084));
    }
}

void ADADesk::PlayPower(PD D,PE Event) {
    if(int(D)<1 || int(D)>=UE_ARRAY_COUNT(PowerTags))return;
    FName Cue;
    FVector At=FVector::ZeroVector;
    float Range=0;
    switch(Event) {
    case PE::Test:Cue=TEXT("Lift");Range=3500;break;
    case PE::Flashover:Cue=TEXT("SwitchArc");Range=4900;break;
    case PE::Started:Cue=TEXT("Catch");Range=1500;break;
    case PE::Fan:Cue=TEXT("BleedHiss");At={2660,3080,0};Range=3800;break;
    case PE::Bridge:case PE::Unlatched:Cue=TEXT("Catch");break;
    case PE::Miss:Cue=TEXT("SwitchArc");At={3100,620,310};Range=4900;break;
    case PE::Synced:Cue=TEXT("Catch");At={3100,620,310};Range=1450;break;
    case PE::Vent:Cue=TEXT("BleedHiss");At={3330,3230,0};Range=4500;break;
    case PE::Raised:Cue=TEXT("Chain");At={4782,1900,0};Range=5000;break;
    case PE::SendCrane:Cue=TEXT("Catch");break;
    default:return;
    }
    if(At.IsZero()) {
        AActor* Object=nullptr;
        for(TActorIterator<AActor> It(GetWorld());It;++It)
            if(It->ActorHasTag(PowerTags[int(D)])){Object=*It;break;}
        if(!Object)return;
        At=Object->GetActorLocation();
    }
    BaySound(Cue,At);
    if(HasAuthority() && Hunter && Range>0)Hunter->Hear(At,Range);
}

PE ADADesk::UsePower(AActor* Target) {
    const auto D=PowerDevice(Target);
    const auto Event=Power.Use(D);
    PlayPower(D,Event);
    UpdatePowerLights();
    switch(Event) {
    case PE::Cold:Say(TEXT("没电。入口有台柴油机。"));break;
    case PE::Test:Say(TEXT("一送电就跳闸了。去风道口看看哪根线打火。"),5.f);break;
    case PE::FindFault:Say(TEXT("数一数打火那根线的白瓷环。入口左手边有三路开关。"),5.f);break;
    case PE::Flashover:Say(TEXT("拉错了！看看打火那根线有几个白环。"),2.f);break;
    case PE::Resetting:Say(TEXT("跳闸了，等开关弹回来。"),1.2f);break;
    case PE::Started:Say(TEXT("故障线断开了。桥上有电了，也能在工具车旁切到排风机。"),6.f);break;
    case PE::Fan:Say(TEXT("积水断电了。蹲过风道，拧开红阀。"),4.f);break;
    case PE::Bridge:Say(TEXT("桥灯亮了。去打开桥上的同步箱。"));break;
    case PE::Unlatched:Say(TEXT("两盏灯一起亮时合闸。"),3.5f);break;
    case PE::WrongFeed:Say(Power.Live()?TEXT("排风没开。桥上的同步箱有电。"):TEXT("桥上没电。下层的排风阀能用了。"));break;
    case PE::Miss:Say(TEXT("错开了。等两盏灯一起亮。"),2.5f);break;
    case PE::Synced:Say(TEXT("两路电对上了。下桥，在卷闸旁送电。"));break;
    case PE::Vent:Say(Power.Weighted?TEXT("踏板压住了。等一声响。"):TEXT("听见漏气了？踩住冒白汽的铁板。"),4.5f);break;
    case PE::Draining:Say(Power.Weighted?TEXT("再踩一会儿。"):TEXT("压力没卸完，踩住冒白汽的铁板。"),2.6f);break;
    case PE::Isolated:Say(Power.Ready()?TEXT("去合卷闸旁的总闸。"):TEXT("这路已经断开了。"));break;
    case PE::NotReady:Say(Power.Source==DAPower::Feed::Fan?TEXT("先拧开下层的红阀。"):TEXT("检修桥上的两盏灯还没对上。"));break;
    case PE::Raised:Say(TEXT("卷闸开了。上那辆车。"));break;
    case PE::Locked:Say(TEXT("卷闸还没升到顶。"),1.2f);break;
    case PE::SendCrane:Say(Power.Direction>0?TEXT("天车开去卷闸那头了。"):TEXT("天车开回入口了。"),2.f);break;
    case PE::Moving:Say(TEXT("天车还没停稳。"),1.f);break;
    case PE::Parked:Say(TEXT("天车在对面，得从那边发车。"),2.5f);break;
    case PE::Complete:TravelTo(TEXT("/Game/Generated/L069"));break;
    default:break;
    }
    return Event;
}

void ADADesk::MoveSwitchgear(float Dt) {
    ShowExhaust(Dt);
    if(BoxCover.IsValid()) {
        const float Angle=108.f*FMath::SmoothStep(0.f,1.f,Power.Lid);
        if(!FMath::IsNearlyEqual(BoxCover->GetActorRotation().Yaw,double(Angle),.001))
            BoxCover->SetActorRotation(FRotator(0,Angle,0));
    }
    for(int I=0;I<3;++I) {
        if(!Cutout[I].IsValid())continue;
        float Target=(Power.Isolated() && I==Power.Fault) || Power.Rejected==I?-49.f:42.f;
        float Next=FMath::FInterpConstantTo(CutAngle[I],Target,Dt,417.f);
        if(Dt==0)Next=Target;
        if(Next!=CutAngle[I]){
            const auto Turn=FRotator(Next,0,0);
            const auto Hinge=FVector(1045,976+124*I,114);
            Cutout[I]->SetActorLocationAndRotation(Hinge+Turn.Vector()*8.4,Turn);
            CutAngle[I]=Next;
        }
    }
    if(Manometer.IsValid()) {
        const double Angle=-53.+286.*Power.Valve;
        const auto Turn=FRotator(Angle,-90,0);
        const auto Centre=FVector(3415,3299,186)+Turn.Vector()*8.6;
        if(!Manometer->GetActorLocation().Equals(Centre,.001))
            Manometer->SetActorLocationAndRotation(Centre,Turn);
    }
    if(!Power.Isolated()) {
        if(const auto Lamp=Cast<ALight>(FaultGlow[Power.Fault].Get())) {
            const float Now=GetWorld()->GetTimeSeconds();
            const float Arc=FMath::Fmod(Now,2.16f);
            const int Step=Arc<.09f?2:Arc>.16f && Arc<.245f?1:0;
            if(Step!=ArcStep) {
                ArcStep=Step;
                Lamp->GetLightComponent()->SetIntensity(Step==2?738.f:Step==1?515.f:147.f);
                Pilot(HotJacket[Power.Fault],FVector(1.5,3.38,7.7)*(Step?3.4f:1.f));
                if(Step==2)BaySound(TEXT("SwitchArc"),Lamp->GetActorLocation(),.75f);
            }
        }
    }
    if(CraneSpan.IsValid()) {
        if(HasAuthority() || !HasFrame || !Power.Direction)CraneVisual=Power.Crab;
        else CraneVisual=FMath::FInterpTo(CraneVisual,Power.Crab,Dt,17.f);
        auto Display=Power;
        Display.Crab=CraneVisual;
        auto Point=CraneSpan->GetActorLocation();
        if(FMath::Abs(Point.X-Display.CraneX())>.01) {
            Point.X=Display.CraneX();
            CraneSpan->SetActorLocation(Point);
        }
        if(Power.Direction || CraneRunning) {
            CraneBeat-=Dt;
            if(CraneBeat<=0.f || !Power.Direction) {
                CraneBeat=1.14f;
                BaySound(Power.Direction?TEXT("Lift"):TEXT("Chain"),Point,Power.Direction?.53f:1.13f);
                // Listen on the walkable floor below the moving motor. The
                // hound keeps its target during a chase and never warps.
                if(HasAuthority() && Hunter)Hunter->Hear(FVector(Point.X,1130.,0.),Power.Direction?4900.f:6700.f);
            }
        }
        CraneRunning=Power.Direction!=0;
        if(!CraneRunning)CraneBeat=0.f;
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
    const auto Prior=Power;
    const float PreviousLift=Power.Lift,PreviousTurn=Power.Valve;
    const auto Event=Power.Tick(Dt,Contact,WeighsOnTread(Agent));
    if (Prior.Left()!=Power.Left() || Prior.Right()!=Power.Right() || Prior.Rejected!=Power.Rejected) UpdatePowerLights();
    MoveSwitchgear(Dt);
    if(Prior.Valve<1 && Power.Valve>=1)Say(TEXT("压力归零。卷闸旁的总闸能合了。"));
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
        if (Power.Isolated() && Now>=NextArc) {
            NextArc=Now+FMath::FRandRange(2.3f,4.8f);
            if (FVector::DistSquared(Here,FVector(2740,3080,0))<1250.*1250.)
                BaySound(TEXT("SwitchArc"),{2540,3076,25},.51f);
        }
        for (auto& Lamp:WaterLights) if (auto* Light=Cast<ALight>(Lamp.Get()))
            Light->GetLightComponent()->SetIntensity(146.f+53.f*FMath::Sin(Now*27.f)+(NextArc-Now<.13f?380.f:0.f));
    }
    if (Valve.IsValid() && PreviousTurn!=Power.Valve && PreviousTurn<DAPower::BackPressure)
        Valve->SetActorRotation(FRotator(0,180,327*FMath::SmoothStep(0.f,DAPower::BackPressure,Power.Valve)));
    if (Panel && PreviousLift!=Power.Lift) {
        const FVector Rise(0,0,365*FMath::SmoothStep(0.f,1.f,Power.Lift));
        Panel->SetActorLocation(ClosedPosition+Rise);
        if(RollingSteel.IsValid())RollingSteel->SetWorldLocation(Rise);
        if(DoorGasket.IsValid())DoorGasket->SetWorldLocation(Rise);
    }
}

void ADADesk::ShiftPower(float Dt) {
    const auto Prior=Power;
    // Collect weight first. Even if the whole team is standing on the
    // pedal the shared pressure advances exactly once per server tick.
    bool Pressed=false;
    if(Power.Source==DAPower::Feed::Fan && !Power.Ready()) {
        for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It) {
            auto* Reader=Cast<ADADesk>(It->Get());
            if(Reader && Reader->Briefed && WeighsOnTread(Cast<ADAOperator>(Reader->GetPawn()))) {
                Pressed=true;
                break;
            }
        }
    }
    Power.Tick(Dt,false,Pressed);
    RenderPower(Prior.Lift,Prior.Valve);
    if(Prior.Left()!=Power.Left() || Prior.Right()!=Power.Right() || Prior.Rejected!=Power.Rejected)UpdatePowerLights();
    MoveSwitchgear(Dt);
    if(Prior.Valve<1 && Power.Valve>=1)Announce(TEXT("压力归零。卷闸旁的总闸能合了。"),3.5f);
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

// Level-specific channels on the existing compact party snapshot. The client
// mirrors the contacts the host actually sampled, including a latched fault
// and a crane already halfway down the rails when a player joins.
void ADADesk::SavePower(FDAWatchFrame& Frame) const {
    Frame.Panel=uint16(Power.Source) | Power.Matched<<2 | Power.Bleeding<<3 | Power.Connected<<4 | Power.Finished<<5 |
        Power.Primed<<6 | Power.Unlatched<<7 | Power.Fault<<8 | (Power.Rejected+1)<<10 | (Power.Direction+1)<<12 |
        Power.Weighted<<14;
    // Phasing and bleeding are mutually exclusive. Reuse the clock so a
    // late join sees the current plume, including the tail after latching.
    Frame.PowerTime=Power.Source==DAPower::Feed::Fan ?
        FMath::RoundToInt(Power.Steam*1000):FMath::RoundToInt(Power.Phase*1000);
    Frame.Travel=FMath::FloorToInt(Power.Valve*1023) | FMath::RoundToInt(Power.Lid*63)<<10;
    Frame.Door=FMath::RoundToInt(Power.Lift*255);
    Frame.Space=FMath::RoundToInt(Power.Crab*65535);
}

void ADADesk::ReceivePower(float Dt) {
    const auto Prior=Power;
    const int Bits=Shared.Panel;
    Power.Source=DAPower::Feed(Bits&3);
    Power.Matched=Bits&4;Power.Bleeding=Bits&8;Power.Connected=Bits&16;Power.Finished=Bits&32;
    Power.Primed=Bits&64;Power.Unlatched=Bits&128;
    Power.Fault=FMath::Min(2,(Bits>>8)&3);
    Power.Rejected=((Bits>>10)&3)-1;
    Power.Direction=((Bits>>12)&3)-1;
    Power.Crab=Shared.Space/65535.f;
    Power.Weighted=Bits&(1<<14);
    Power.Phase=Power.Source==DAPower::Feed::Fan?0.f:.001f*Shared.PowerTime;
    Power.Steam=Power.Source==DAPower::Feed::Fan?.001f*Shared.PowerTime:0.f;
    Power.Valve=(Shared.Travel&1023)/1023.f;
    Power.Lid=(Shared.Travel>>10)/63.f;
    Power.Lift=Shared.Door/255.f;
    RenderPower(Prior.Lift,Prior.Valve);
    if(!HasFrame || Prior.Primed!=Power.Primed || Prior.Fault!=Power.Fault || Prior.Rejected!=Power.Rejected ||
       Prior.Source!=Power.Source || Prior.Connected!=Power.Connected || Prior.Matched!=Power.Matched ||
       Prior.Left()!=Power.Left() || Prior.Right()!=Power.Right())UpdatePowerLights();
    MoveSwitchgear(Dt);
}

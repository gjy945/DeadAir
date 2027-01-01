#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Animation/AnimSequence.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using PipeAction=DACulvert::Action;
using Sight=DACulvert::Glare;
using Hazard=DACulvert::Wave;
}

PipeAction ADADesk::DrainAction(const AActor* Target) const {
    if (!InDrain || (!InCrew() && Caught()) || !Target || Target->Tags.IsEmpty()) return PipeAction::None;
    static const TMap<FName,PipeAction> Devices={
        {TEXT("DrainLine"),PipeAction::Test},{TEXT("DrainKnockL"),PipeAction::KnockLeft},
        {TEXT("DrainKnockR"),PipeAction::KnockRight},{TEXT("DrainLever"),PipeAction::Divert},
        {TEXT("DrainJam"),PipeAction::Wrench},{TEXT("DrainHandle"),PipeAction::Bypass},
        {TEXT("DrainTin"),PipeAction::Kick},{TEXT("DrainExit"),PipeAction::Ladder}};
    return Devices.FindRef(Target->Tags[0]);
}

const TCHAR* ADADesk::DrainPrompt(const AActor* Target) const {
    switch (DrainAction(Target)) {
    case PipeAction::Test:return TEXT("放开浮标");
    case PipeAction::KnockLeft:case PipeAction::KnockRight:return TEXT("敲暖气管");
    case PipeAction::Wrench:return Drain.Loose?nullptr:TEXT("抽出扳手");
    case PipeAction::Divert:return Drain.Diverted?nullptr:TEXT("转分水轮");
    case PipeAction::Bypass:return Drain.Vented?nullptr:TEXT("关回汽阀");
    case PipeAction::Kick:
        return Drain.Tin.Released<0. && Drain.Shift>=1. && Drain.Teeth.Mode==Sight::Gone?
            TEXT("把空油壶踢进水沟"):nullptr;
    case PipeAction::Ladder:return TEXT("爬上检修梯");
    default:return nullptr;
    }
}

void ADADesk::StartDrain() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=101;
    Echo.FalloffDistance=1960;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionVolumeAttenuation=.32f;
    Echo.OcclusionLowPassFilterFrequency=1490;
    for (auto Cue:{TEXT("Chain"),TEXT("Crank"),TEXT("Catch"),TEXT("Puddle"),TEXT("Sluice"),TEXT("Runoff"),
         TEXT("BleedHiss"),TEXT("Dirt"),TEXT("ClumpPalm"),TEXT("PassengerCry"),TEXT("PassengerClose"),TEXT("Tilt")}) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if(It->Tags.IsEmpty() || !It->Tags[0].ToString().StartsWith(TEXT("Drain")))continue;
        if(It->ActorHasTag(TEXT("DrainWake"))) {
            if(auto* Reach=It->FindComponentByClass<UStaticMeshComponent>()) {
                // One world-space normal field across six independent water sections.
                if(!OceanSkin)OceanSkin=Reach->CreateDynamicMaterialInstance(0);
                else Reach->SetMaterial(0,OceanSkin);
            }
            continue;
        }
        CulvertParts.Add(It->Tags[0],*It);
        if(It->Tags[0]!=TEXT("DrainBounce"))continue;
        auto* Lamp=It->FindComponentByClass<UPointLightComponent>();
        if(!Lamp)continue;
        const FVector At=It->GetActorLocation();
        const bool Shaft=FMath::Abs(At.Z-348.)<1.;
        if(Shaft) {
            // The reflected sky should pool below the shaft, not introduce
            // a second white highlight in the water at the player's feet.
            Lamp->SetSourceRadius(31.f);
            Lamp->SetSoftSourceRadius(39.f);
            Lamp->SetVolumetricScatteringIntensity(1.69f);
            Lamp->SetSpecularScale(.61f);
            auto* Mist=NewObject<ULocalFogVolumeComponent>(*It);
            Mist->SetMobility(EComponentMobility::Movable);
            Mist->SetWorldLocation(At-FVector(0,0,155));
            Mist->SetWorldScale3D(FVector(.57));
            Mist->SetHeightFogExtinction(0.f);
            Mist->SetRadialFogExtinction(.36f);
            Mist->SetFogAlbedo(FLinearColor(.54,.68,.72));
            Mist->RegisterComponent();
        } else if(!Lamp->CastShadows) {
            Lamp->SetSpecularScale(.27f);
            Lamp->SetSoftSourceRadius(28.f);
        }
        if(Lamp->CastShadows) {
            Lamp->ContactShadowLengthInWS=true;
            Lamp->ContactShadowLength=9.f;
            Lamp->MarkRenderStateDirty();
        }
    }
    Drain.Dry=FMath::RandBool()?1:-1;
    Drain.Clock=FMath::FRandRange(0.,6.9);
    Company=GetWorld()->SpawnActor<AActor>();
    auto* Root=NewObject<USceneComponent>(Company);
    Company->SetRootComponent(Root);
    Root->RegisterComponent();
    for (const bool Rat:{true,false}) {
        const FString Id=Rat?TEXT("Whisker"):TEXT("Passenger");
        const FString Base=FString::Printf(TEXT("/Game/Imported/Creatures/%s/%s/SkeletalMeshes/%s"),*Id,*Id,*Id);
        auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".")+Id));
        auto* Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.")+Id+TEXT("_Anim")));
        if (!Skin || !Motion || Motion->GetSkeleton()!=Skin->GetSkeleton()) {
            UE_LOG(LogTemp,Error,TEXT("Missing drainage cast %s"),*Id);continue;
        }
        for (int I=0;I<(Rat?DACulvert::Colony::Count:1);++I) {
            auto* Limb=NewObject<USkeletalMeshComponent>(Company);
            Limb->SetupAttachment(Root);
            Limb->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Limb->SetGenerateOverlapEvents(false);
            Limb->SetSkeletalMesh(Skin);
            Limb->SetRelativeScale3D(FVector(Rat?.87+.045*(I*7%5):.91));
            Limb->SetBoundsScale(1.3f);
            Limb->RegisterComponent();
            // Three stride phases, one independent leader skeleton per phase.
            if (Rat && I>=3) Limb->SetLeaderPoseComponent(Vermin[I%3].Get());
            else {
                Limb->PlayAnimation(Motion,false);
                Limb->SetPlayRate(0);
                Limb->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
            }
            if (Rat) Vermin.Add(Limb);
            else Lurker=Limb;
        }
    }
    if(HasAuthority()) {
        Hunter=GetWorld()->SpawnActor<ADAPursuer>();
        if (!Hunter || !Hunter->StartCulvert(GetPawn()))
            UE_LOG(LogTemp,Error,TEXT("Level 34 hound has no walkable ledge"));
    }
    Say(TEXT("Level 34    下水道    /    桶上还盘着一根测流绳。"),5.f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Drain.Dry=1;Drain.Clock=1.66;
    }
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"))) {
        Drain.Dry=-1;Drain.Clock=4.58;
    }
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw,bool Torch=false) {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
            if (Torch) Agent->CollectTorch(true);
        };
        Drain.Drift=1.52;
        if (Shot==TEXT("DayHole")) View({-101,426,138},8,-67);
        if (Shot==TEXT("Drift")) View({103,184,151},-12,93);
        if (Shot==TEXT("LowArch")) View({1094,1198,87},-5,83,true);
        if (Shot==TEXT("Vermin")) View({-496,2484,89},-9,-9,true);
        if (Shot==TEXT("Bypass")) View({-724,4021,151},-6,101);
        if (Shot==TEXT("SluiceWheel")) View({-1786,5514,143},-9,23,true);
        if (Shot==TEXT("Sighting") || Shot==TEXT("Blowdown") || Shot==TEXT("Cistern") || Shot==TEXT("HotWell")) {
            Drain.Loose=Drain.Diverted=true;Drain.Shift=Drain.Clearance=1.;
            Drain.Teeth.Mode=Sight::Gone;
        }
        if (Shot==TEXT("Sighting")) {
            Drain.Teeth.Mode=Sight::Closing;Drain.Teeth.Along=1533.;
            View({781,3928,151},-3,11);
        }
        if (Shot==TEXT("TinDrop") || Shot==TEXT("TinWake")) {
            Drain.Loose=Drain.Diverted=true;Drain.Shift=Drain.Clearance=1.;
            Drain.Teeth.Mode=Sight::Gone;
            if(Shot==TEXT("TinWake")) {
                Drain.Clock=8.;Drain.Tin.Released=5.35;
                View({2458,5366,91},-6,95);
            } else View({2367,5069,139},-26,63);
        }
        if (Shot==TEXT("Cistern")) {
            if (Hunter && Hunter->Ready()) Hunter->Portrait({2296,6472,1},{0,89,0});
            View({2341,7043,114},-7,-95,true);
        }
        if (Shot==TEXT("Blowdown")) View({300,7084,143},-3,82);
        if (Shot==TEXT("HotWell")) View({428,8610,150},1,101);
    }
#endif
    PoseDrain();
}

void ADADesk::UseDrain(AActor* Target,ADADesk* Caller) {
    if(!Caller)Caller=this;
    const auto Action=DrainAction(Target);
    if (Action==PipeAction::None) return;
    const FVector At=Target->GetActorLocation();
    if (!Drain.Touch(Action)) {
        if (Action==PipeAction::Divert && !Drain.Loose) Caller->ClientInfo(TEXT("轮辐里卡了把扳手。"),2.2f);
        if (Action==PipeAction::Ladder) Caller->ClientInfo(Drain.Shift<1.?TEXT("东边还在倒灌，分水轮没转到位。"):TEXT("背后还有脚步声。"),2.f);
        return;
    }
    if(Action==PipeAction::Ladder){TravelTo(TEXT("/Game/Generated/L002"));return;}
    DrainCue(Action,At);
    PoseDrain();
}

void ADADesk::DrainCue(PipeAction Action,FVector At) {
    SceneCue(0,uint8(Action),At);
    switch (Action) {
    case PipeAction::Test:
        BaySound(TEXT("Puddle"),{0,762,3});
        Say(TEXT("浮标顺着水走。另一边正往外倒灌。"),3.3f);break;
    case PipeAction::KnockLeft:case PipeAction::KnockRight:
        BaySound(TEXT("Catch"),At);BaySound(TEXT("Chain"),At,.68f);break;
    case PipeAction::Kick:BaySound(TEXT("Catch"),At,.68f);break;
    case PipeAction::Wrench:BaySound(TEXT("Crank"),At);Say(TEXT("分水轮松了。"),1.8f);break;
    case PipeAction::Divert:
        BaySound(TEXT("Sluice"),At,.97f);
        BaySound(TEXT("Chain"),{-800,4472,89});
        Say(TEXT("铁栅升起来了。来时的水沟在涨水！"),4.1f);break;
    case PipeAction::Bypass:
        BaySound(TEXT("Tilt"),At); Say(TEXT("回汽阀关了。等白汽散开。"),3.1f);
        if (HasAuthority() && Hunter) Hunter->Hear(At,1980.f);
        break;
    default:break;
    }
}

void ADADesk::PoseDrain(float Dt) {
    auto Raise=[&](FName Key,double Z) {
        if (auto* Piece=Sewer(Key)) {
            FVector P=Piece->GetActorLocation();
            if (FMath::Abs(P.Z-Z)>.02) {P.Z=Z;Piece->SetActorLocation(P);}
        }
    };
    // Four 1 m deep water volumes. Match the top face to the same elevation
    // that drives current damage; avoid per-frame string formatting.
    static const FName Water[]={TEXT("DrainWaterE"),TEXT("DrainWaterW"),TEXT("DrainWaterCut"),TEXT("DrainWaterLock")};
    static constexpr int Legs[]={1,-1,2,-2};
    for (int I=0;I<4;++I) Raise(Water[I],Drain.Water(Legs[I])-50.);
    if (auto* Tin=Sewer(TEXT("DrainTin"))) {
        const auto Age=Drain.Tin.Age(Drain.Clock);
        const bool Moored=Age<0.;
        if(Tin->GetActorEnableCollision()!=Moored)Tin->SetActorEnableCollision(Moored);
        const auto Hull=DACulvert::RattleCan::At(Age);
        const FVector Here(Hull.X,Hull.Y,Hull.Z);
        if(!Tin->GetActorLocation().Equals(Here,.001)) {
            Tin->SetActorLocationAndRotation(Here,FRotator(0.,90.,Hull.Roll));
            if(OceanSkin) {
                const double Tail=DACulvert::Ease((Age-.35)*4.)*DACulvert::Ease((DACulvert::RattleCan::End-Age)*1.4);
                OceanSkin->SetVectorParameterValue(TEXT("CanHull"),FLinearColor(Hull.X-24.6,Hull.Y,Tail,0.));
            }
        }
    }
    const double Bob=1.4*std::sin(Drain.Clock*3.);
    for (const auto* Id:{TEXT("DrainFloat"),TEXT("DrainFloatBand")}) if (auto* Buoy=Sewer(Id)) {
        const auto X=Drain.FloatX();
        Buoy->SetActorLocation({X,800.-43.*std::exp(-std::abs(X)/125.),(Buoy->ActorHasTag(TEXT("DrainFloat"))?-6.9:-1.5)+Bob});
        Buoy->SetActorRotation(FRotator(0,13.*std::sin(Drain.Clock*2.),0));
    }
    Raise(TEXT("DrainGrille"),-23.+261.*DACulvert::Ease(Drain.Clearance));
    Raise(TEXT("DrainRaft"),-12.+Bob);
    auto Rotate=[&](FName Key,double Roll) {
        if(auto* Handle=Sewer(Key)) {
            const FRotator Aim(0,-90,Roll);
            if(!Handle->GetActorRotation().Equals(Aim,.001))Handle->SetActorRotation(Aim);
        }
    };
    Rotate(TEXT("DrainLever"),431.*Drain.Shift);
    Rotate(TEXT("DrainHandle"),-307.*Drain.Bypass);
    if (auto* Jam=Sewer(TEXT("DrainJam"))) {
        if(Jam->IsHidden()!=Drain.Loose)Jam->SetActorHiddenInGame(Drain.Loose);
        if(Jam->GetActorEnableCollision()==Drain.Loose)Jam->SetActorEnableCollision(!Drain.Loose);
    }
    static const FName SteamJets[3][3]={
        {TEXT("DrainJet0_0"),TEXT("DrainJet0_1"),TEXT("DrainJet0_2")},
        {TEXT("DrainJet1_0"),TEXT("DrainJet1_1"),TEXT("DrainJet1_2")},
        {TEXT("DrainJet2_0"),TEXT("DrainJet2_1"),TEXT("DrainJet2_2")}};
    static const FName SteamLights[]={TEXT("DrainFume0"),TEXT("DrainFume1"),TEXT("DrainFume2")};
    for (int I=0;I<3;++I) {
        const double Pressure=Drain.Steam(I);
        for (int J=0;J<3;++J) if (auto* Jet=Sewer(SteamJets[I][J])) {
            const bool Hidden=Pressure<.015;
            if(Jet->IsHidden()!=Hidden)Jet->SetActorHiddenInGame(Hidden);
            if(Hidden)continue;
            Jet->SetActorScale3D(FVector(2.69*std::sqrt(Pressure+.001),(.32+.68*Pressure)*(1.43+J*.42),1.));
        }
        if (auto* Lamp=Sewer(SteamLights[I]))
            if (auto* C=Lamp->FindComponentByClass<ULightComponent>()) C->SetIntensity(59.f+Pressure*51.f);
    }
    const auto& Mice=Drain.Rats;
    for (int I=0;I<Vermin.Num();++I) if (auto* Body=Vermin[I].Get()) {
        const double X=Mice.X(I),Y=DACulvert::Colony::Y(I);
        const double DX=X-Body->GetComponentLocation().X;
        const double TargetYaw=Dt<=0. || FMath::Abs(DX)<.045 ?
            (I%2?90.:-90.)+36.*std::sin(I*1.64+Drain.Clock*.73) : (DX<0.?90.:-90.);
        const auto Angle=Dt>0.?FMath::RInterpConstantTo(Body->GetComponentRotation(),FRotator(0,TargetYaw,0),Dt,656.):FRotator(0,TargetYaw,0);
        const bool Centre=(I/3==1) || (I>=6 && (FMath::Abs(X)<61. || FMath::Abs(FMath::Abs(X)-1200.)<61.));
        Body->SetWorldLocationAndRotation(FVector(X,Y,Centre?-11.4:1.3),Angle);
        if (I<3) {
            const bool Idle=Dt<=0.f || FMath::Abs(DX)<.05;
            const double T=Idle?std::fmod(Drain.Clock+I*.65,2.98):
                (Mice.Running?4.2:3.1)+std::fmod(Mice.Distance/(Mice.Running?29.:18.5)+I*.31,.999);
            Body->SetPosition(T,false);
        }
    }
    if (Lurker.IsValid()) {
        const auto& Shadow=Drain.Teeth;
        Lurker->SetVisibility(Shadow.Mode!=Sight::Gone);
        const double Yaw=Shadow.Along>2304.?-90.:180.;
        Lurker->SetWorldLocationAndRotation({Shadow.X(),Shadow.Y(),1.},
            FRotator(0,Yaw+(Shadow.Mode==Sight::Leaving?90.:-90.),0));
        Lurker->SetPosition(Shadow.Warning() || Shadow.Mode==Sight::Leaving?
            4.2+std::fmod(Shadow.Travel/278.,.995):std::fmod(Drain.Clock,2.98),false);
    }
}

void ADADesk::ResetDrain() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    Drain.Retry();
    // Never move the pursuer to a player. If the second crossing is still
    // occupied, recover in the preceding alcove instead.
    const FVector Markers[]={{98,88,94},{105,3553,94},{-1339,5504,94},{2300,4495,94},{297,7094,94}};
    const double Headings[]={100.,90.,8.,90.,90.};
    int At=Drain.Anchor;
    if (Hunter) {
        Hunter->BreakOff();
        while (At>0 && FVector::Dist2D(Markers[At],Hunter->GetActorLocation())<810.) --At;
    }
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Agent->UnCrouch();
    Agent->SetActorLocation(Markers[At],false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-4,Headings[At],0));
    RetryAt=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.43f,FLinearColor::Black,true,false);
    PoseDrain();
}

void ADADesk::DrainStep(ADAOperator* Agent,bool Running,bool Landing) {
    const auto Here=Agent->GetActorLocation();
    if(Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()<-1.) {
        BaySound(TEXT("Puddle"),Here,Running?.45f:.24f);
        if(InCrew())for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
            if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
                Peer->ClientSplash(Here,Running);
    }
    if(Hunter && (Running || Landing))Hunter->Hear(Here-FVector(0,0,90),Landing?1840.f:1210.f);
}

void ADADesk::DrainLoss(Hazard Hit,FVector Here) {
    if(Hit==Hazard::Gaze) {
        BaySound(TEXT("PassengerClose"),Here);
        Say(TEXT("下次关掉灯，低头。别和它对视。"),2.1f);
    } else if(Hit==Hazard::Scald) {
        BaySound(TEXT("BleedHiss"),Here);
        Say(TEXT("白汽退下去再走。旁边还有根回汽管。"),2.1f);
    } else if(Hit==Hazard::Bite) {
        BaySound(TEXT("ClumpPalm"),Here,.61f);
        Say(TEXT("它们追着敲管子的声音跑。"),2.1f);
    } else {
        BaySound(TEXT("Sluice"),Here);
        Say(Drain.Anchor==0?TEXT("浮标没往这边走。"):TEXT("水太急。去找分水轮。"),2.1f);
    }
}

void ADADesk::TickDrain(float Dt) {
    if(!GetPawn() || Dt<=0.f || Drain.Finished)return;
    const auto Old=Drain;
    const auto Readers=LivingReaders();
    // Every hazard advances once per substep, independent of network size.
    // Damage clocks belong to the body in the stream, not to the room.
    struct Crossing {
        ADAOperator* Person;
        FVector Before,Here;
        DACulvert::Visit Look;
        Hazard Hit=Hazard::Still;
        bool Warn=false;
    };
    TArray<Crossing,TInlineAllocator<4>> People;
    for(auto* Reader:Readers) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const FVector Here=Agent->GetActorLocation();
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const FVector Eye=Reader==this?Agent->Eye->GetComponentLocation():Here+FVector(0,0,Agent->bIsCrouched?47:70);
        const bool Seeing=FMath::Abs(Here.Y-4000.)<190. && Here.X>0. &&
            !GetWorld()->LineTraceTestByChannel(Eye,{Drain.Teeth.X(),Drain.Teeth.Y(),148},ECC_Visibility,
                                              FCollisionQueryParams(NAME_None,false,Agent));
        const auto Before=FVector::Dist(Reader->PreviousFeet,Here)>300.?Here:Reader->PreviousFeet;
        People.Add(Crossing{Agent,Before,Here,{Here.X,Here.Y,Feet,
            FRotator::NormalizeAxis(Reader->GetControlRotation().Pitch),
            InCrew()?bool(Agent->Wear&8):Agent->Lit(),Seeing,Agent->GetVelocity().Size2D()>350.}});
        Reader->PreviousFeet=Here;
    }
    TArray<DACulvert::Visit,TInlineAllocator<4>> Present;
    const int Steps=FMath::Max(1,FMath::CeilToInt(Dt*60.f));
    const double Step=double(Dt)/Steps;
    for(int I=0;I<Steps;++I) {
        Present.Reset();
        for(auto& C:People)if(C.Hit==Hazard::Still) {
            const FVector P=FMath::Lerp(C.Before,C.Here,(I+1.)/Steps);
            C.Look.X=P.X;C.Look.Y=P.Y;
            Present.Add(C.Look);
        }
        if(Present.IsEmpty())break;
        Drain.Advance(Step,Present.GetData(),Present.Num());
        for(int K=0;K<People.Num();++K) {
            auto& C=People[K];
            if(C.Hit!=Hazard::Still)continue;
            auto& Body=Readers[K]->Drain;
            const double Pull=Body.Pull;
            C.Hit=Drain.Contact(Step,C.Look,Body);
            C.Warn|=Pull==0. && Body.Pull>0.;
        }
    }
    PoseDrain(Dt);
    if(GetWorld()->GetTimeSeconds()>Until)Feedback.Reset();
    for(int K=0;K<People.Num();++K) {
        const auto& C=People[K];
        auto* Reader=Readers[K];
        if(C.Hit!=Hazard::Still || C.Look.Feet<-175.) {
            if(InCrew()) {
                DieHere(C.Person);
                Reader->ClientScene(1,uint8(C.Hit),C.Here);
                continue;
            }
            RetryAt=GetWorld()->GetTimeSeconds()+2.22f;
            C.Person->GetCharacterMovement()->StopMovementImmediately();
            DrainLoss(C.Hit,C.Here);
            PlayerCameraManager->StartCameraFade(0.f,1.f,.31f,FLinearColor::Black,true,true);
            return;
        }
        if(C.Warn)Reader->ClientScene(2,0,C.Here);
    }
    DrainAmbience(Old);
    if(InCrew())HuntCrew(Dt);
    else if(Hunter && Hunter->Ready())TickHunt(Dt);
}

void ADADesk::DrainAmbience(const DACulvert::Route& Old) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent)return;
    const auto Here=Agent->GetActorLocation();
    if(!LowWarning && Here.Y>1080 && Here.Y<1480 && !Agent->bIsCrouched) {
        LowWarning=true;
        Say(TEXT("前面得蹲着过。  ")+Binding(TEXT("Duck")).GetDisplayName().ToString(),3.f);
    }
    // One crossing per beat, independent of frame rate. A new listener joins
    // at the current position without replaying earlier impacts.
    Drain.Tin.Impacts(Old.Clock,Drain.Clock,[&](int I,const DACulvert::RattleCan::Hull& Hull) {
        const FVector Where(Hull.X-24.6,Hull.Y,4.);
        const bool Last=I==4;
        BaySound(TEXT("Puddle"),Where,I==0?.96f:.48f);
        if(I>0)BaySound(Last?TEXT("Chain"):TEXT("Catch"),Where,Last?.96f:.78f);
        if(HasAuthority() && Hunter)Hunter->Hear(Where,I==0?1150.f:Last?4230.f:3050.f);
    });
    if (Old.Shift<1. && Drain.Shift>=1.) {
        BaySound(TEXT("Catch"),{-800,4472,167});
        Say(TEXT("东边的急流停了。"),2.9f);
    }
    if (Drain.Teeth.Mode!=Old.Teeth.Mode) {
        if (Drain.Teeth.Mode==Sight::Peering) {
            BaySound(TEXT("PassengerClose"),{Drain.Teeth.X(),Drain.Teeth.Y(),147});
            Say(TEXT("关灯，低头。"),2.f);
        }
        if (Drain.Teeth.Mode==Sight::Closing)
            BaySound(TEXT("PassengerCry"),{Drain.Teeth.X(),Drain.Teeth.Y(),158});
        if (Drain.Teeth.Mode==Sight::Gone) BaySound(TEXT("Puddle"),{2302,4372,7},.74f);
    }
    for (int I=0;I<3;++I) if (Old.Steam(I)<.11 && Drain.Steam(I)>=.11) {
        const FVector Source(400,7500+360*I,93);
        BaySound(TEXT("BleedHiss"),Source,.84f);
        if (!WarnedJet && FVector::Dist2D(Here,Source)<830.) {
            WarnedJet=true;
            Say(TEXT("先漏气，接着就喷了。"),2.3f);
        }
    }
    if (Drain.Clock>=NextSkitter) {
        NextSkitter=Drain.Clock+(Drain.Rats.Running?.32f:.84f);
        const FVector Nest(Drain.Rats.Centre,2400,9);
        if (FVector::Dist2D(Here,Nest)<1560.) BaySound(TEXT("Dirt"),Nest,Drain.Rats.Running?.81f:.43f);
        if (Drain.Teeth.Mode==Sight::Closing) BaySound(TEXT("Puddle"),{Drain.Teeth.X(),Drain.Teeth.Y(),2},.74f);
    }
    if (Drain.Clock>=NextTone) {
        NextTone=Drain.Clock+3.35f;
        for (const FVector Mouth:{FVector(0,795,0),FVector(1100,4000,0),FVector(-2000,4770,0),FVector(2400,6050,0)})
            if (FVector::Dist2D(Mouth,Here)<1930.) BaySound(TEXT("Runoff"),Mouth,.55f);
    }
}

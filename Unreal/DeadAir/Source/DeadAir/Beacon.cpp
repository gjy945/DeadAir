#include "DAStation.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/AudioComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using Response97=DABeacon::Event;
FName CapeName(const TCHAR* Stem,int I) {return FName(*FString::Printf(TEXT("Cape%s%d"),Stem,I));}
FName CapeTag(const AActor* A) {return A && !A->Tags.IsEmpty()?A->Tags[0]:NAME_None;}
FVector Lens97() {return FVector(0.,0.,DABeacon::LensZ*100.);}
FRotator Project97(const DABeacon::Night& N,int I) {
    return FRotator(N.Diverted()?N.Aim:-24.-12.*I,N.Yaw,0.);
}
const TCHAR* Knocks97(int I) {
    return I==0?TEXT("长、短、短"):I==1?TEXT("短、长、短"):TEXT("短、短、长");
}
}

void ADADesk::StartBeacon() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    DeckStart=Agent->GetActorLocation();
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;
    Att.AttenuationShapeExtents.X=180.f;
    Att.FalloffDistance=2850.f;
    Att.bEnableOcclusion=true;
    Att.OcclusionLowPassFilterFrequency=1850.f;
    Att.OcclusionVolumeAttenuation=.46f;
    for (const auto Cue:{TEXT("Surf"),TEXT("Puddle"),TEXT("Wind"),TEXT("Chain"),TEXT("Static"),TEXT("Relay"),
            TEXT("Crank"),TEXT("DeckTape"),TEXT("Snap"),TEXT("CallBell"),TEXT("WatchBell"),TEXT("SwitchArc"),TEXT("BleedHiss"),
            TEXT("ClumpPalm"),TEXT("ClumpCry"),TEXT("ClumpHit"),TEXT("ClumpThroat"),TEXT("OakCreak"),
            TEXT("OakStep1"),TEXT("OakStep2"),TEXT("SandStep1"),TEXT("SandStep2"),TEXT("SandStep3")}) {
        auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        const FName Id=CapeTag(*It);
        if (Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Cape")))continue;
        ErgParts.Add(Id,{*It,It->GetActorTransform()});
        if (auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>()) {
            if (Id==TEXT("CapeWater"))OceanSkin=Mesh->CreateDynamicMaterialInstance(0);
            if (Id==TEXT("CapeGround"))SandBed=Mesh;
        }
    }
    Watch.Order=FMath::RandRange(0,2);
    Watch.LongBeat=FMath::RandRange(0,2);
    Watch.Leak=FMath::RandRange(0,1);
    SetControlRotation(FRotator(-13.,-65.,0.));
    const FString Base=TEXT("/Game/Imported/Creatures/Castaway/Castaway/SkeletalMeshes/Castaway");
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".Castaway")));
    auto* Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.Castaway_Anim")));
    if (!Skin || !Motion || Motion->GetSkeleton()!=Skin->GetSkeleton() || !SandBed.IsValid()) {
        UE_LOG(LogTemp,Error,TEXT("Level 97 missing ground, castaway or motion"));return;
    }
    auto* Host=GetWorld()->SpawnActor<AActor>();
    auto* Root=NewObject<USceneComponent>(Host);
    Host->SetRootComponent(Root);
    Root->RegisterComponent();
    // Thin banks collect below the ridge. The general distance fog and
    // the local veil over the graves lift separately when the lamp dies.
    for (const FVector Site:{FVector(-41.,-17.,1.),FVector(-44.,16.,2.),FVector(-15.,52.,-3.),
            FVector(19.,36.,-.8),FVector(30.,-42.,.4),FVector(-39.,-45.,.6),FVector(-72.,15.,-3.)}) {
        auto* Mist=NewObject<ULocalFogVolumeComponent>(Host);
        Mist->SetMobility(EComponentMobility::Movable);
        Mist->SetWorldLocation(Site*100.);
        Mist->SetWorldScale3D(FVector(3.9));
        Mist->SetHeightFogExtinction(.05f);
        Mist->SetRadialFogExtinction(.53f);
        Mist->SetFogAlbedo(FLinearColor(.61,.73,.81));
        Mist->SetFogEmissive(FLinearColor(.026,.041,.054));
        Mist->RegisterComponent();
        Plumes.Add(Mist);
    }
    for (TActorIterator<AExponentialHeightFog> It(GetWorld());It;++It)
        ErgParts.Add(TEXT("CapeMist"),{*It,It->GetActorTransform()});
    for (FVector Spot:{FVector(3910,1870,0),FVector(3630,-2470,0),FVector(-3110,650,0),FVector(-720,4450,0),
                       FVector(-1850,-3890,0)}) {
        if (!DuneHeight(Spot)) {UE_LOG(LogTemp,Error,TEXT("Missing ground at %s"),*Spot.ToString());continue;}
        FCastaway& S=Ghouls.AddDefaulted_GetRef();
        S.Home=S.Last=S.Feet=Spot;
        S.Angle=Ghouls.Num()==3?-143.:171.;
        auto* Body=NewObject<USkeletalMeshComponent>(Host);
        Body->SetupAttachment(Root);
        Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Body->SetGenerateOverlapEvents(false);
        Body->SetSkeletalMesh(Skin);
        Body->SetBoundsScale(1.36f);
        Body->RegisterComponent();
        Body->PlayAnimation(Motion,false);
        Body->SetPlayRate(0);
        Body->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
        S.Body=Body;
    }
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Chain=FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"));
    if(Portrait || Chain || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Watch.Order=1;Watch.LongBeat=Chain?0:2;Watch.Leak=Chain?1:0;
    }
    if (Portrait) {
        auto Frame=[&](FVector At,double Pitch,double Yaw,double Search) {
            Agent->SetActorLocation(At*100.-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
            Watch.Time=11.1;Watch.Yaw=Search;
        };
        if(Shot==TEXT("CastOff"))Frame({-79.12,-.56,4.75},-13.,-65.,158.);
        if(Shot==TEXT("SignalHill"))Frame({-58.,-3.52,4.21},9.,5.,-161.);
        if(Shot==TEXT("Seventeen"))Frame({-45.,-5.13,6.27},-5.,-5.,-153.);
        if(Shot==TEXT("SeaWatch"))Frame({-54.,-23.,4.99},6.,142.,-146.);
        if(Shot==TEXT("DeadLine"))Frame({30.,19.5,7.1},-14.,-32.,24.);
        if(Shot==TEXT("LastWatch")) {
            Frame({-34.23,5.71,5.93},-4.,15.,163.);
            Ghouls[2].Angle=-165.;Ghouls[2].Pursuit=true;Ghouls[2].Stride=.41;
        }
        if(Shot==TEXT("WindKey")) {
            Watch.Wind();
            Frame({-22.17,18.43,7.75},-20.,88.,141.);
        }
        if(Shot==TEXT("WakeStone")) {
            Watch.Wind();Watch.Bell=10.;
            Frame({-26.13,17.08,7.69},-7.,32.,140.);
        }
        if(Shot==TEXT("LowMoon"))Frame({-21.43,41.35,6.15},0.,-17.,117.);
    }
#endif
    PoseBeacon();
    PoseCastaways();
    Say(TEXT("Level 97    灯塔    /    船上的电台还在响。"),5.2f);
}

const TCHAR* ADADesk::BeaconPrompt(const AActor* Target) const {
    if (!InBeacon)return nullptr;
    if (CapeHeld())return TEXT("挣脱");
    return CapeObject(Target);
}

const TCHAR* ADADesk::CapeObject(const AActor* Target)const {
    const auto Id=CapeTag(Target);
    if (Id==TEXT("CapeClock"))return Watch.CanWind()?TEXT("给闹钟上弦"):nullptr;
    if (Id==TEXT("CapeRadio"))return TEXT("听船台");
    if (Id==TEXT("CapeDive"))return TEXT("背上潜水袋");
    if (Id==TEXT("CapeRecord"))return Watch.Copied?TEXT("听回放"):TEXT("录下井里的声音");
    if (Id==TEXT("CapeBreak"))return Watch.Off?nullptr:TEXT("拉下总闸");
    if (Id==TEXT("CapePump"))return Watch.Full?nullptr:Watch.Running?TEXT("停泵"):TEXT("开气泵");
    for (int I=0;I<3;++I) {
        if (Id==CapeName(TEXT("Grave"),I))return Watch.Found?nullptr:TEXT("掀开铭牌");
        if (I==2)break;
        if (Id==CapeName(TEXT("Earth"),I) || Id==CapeName(TEXT("Iron"),I)) {
            if (!Watch.Sweeping() || Watch.Grounded)return nullptr;
            if (Watch.Decoy==I)return TEXT("取回录音机");
            return Watch.Decoy<0?TEXT("把录音机绑在锚环上"):nullptr;
        }
        if (Id==CapeName(TEXT("Valve"),I))return Watch.Full?nullptr:Watch.Shut[I]?TEXT("开阀"):TEXT("关阀");
    }
    return nullptr;
}
void ADADesk::ReleaseGrip() {
    if(!Watch.Held())return;
    auto& S=Ghouls[Watch.Hand];
    // Leave enough time to turn back to the deck, start it again, and
    // capture a complete 3.8 second phrase even after a network round trip.
    S.LongStun=Watch.Found && !Watch.Copied && FVector::Dist2D(S.Feet,FVector(-1500,4000,0))<520.;
    if(S.LongStun) {
        if(ADADesk* Reader=InCrew()?Captive.Get():this)Reader->Watch.RepelAtWell(Watch.Time);
    }
    S.Stunned=S.LongStun?DABeacon::ReplayWindow:DABeacon::NormalStun;
    S.Pursuit=S.Seen=false;S.Search=S.Memory=0.;S.Trail.Reset();
    S.Quarry.Reset();
    const auto Result=Watch.Release();
    if(InCrew()) {
        if(auto* Victim=Captive.Get()) {
            Victim->CapeGrace=Watch.Grace;
            Victim->CapeExposure=0.;
            Victim->PinnedAtCape=false;
        }
        Watch.Grace=0.;
        Captive.Reset();
    }
    BeaconEvent(Result,S.Feet);
}

void ADADesk::UseBeacon(AActor* Target,ADADesk* Reader) {
    if(!Reader)Reader=this;
    if(Reader->CapeHeld()) {
        if(!InCrew() || Captive.Get()==Reader)ReleaseGrip();
        return;
    }
    if(!Target || Target->IsHidden() || !CapeObject(Target) || Watch.Done)return;
    auto Hint=[&](const FString& Advice,float Duration=3.f) {
        if(InCrew())Reader->ClientInfo(Advice,Duration);
        else Say(Advice,Duration);
    };
    using E=Response97;
    auto Event=E::None;
    const auto Id=CapeTag(Target);
    if (Id==TEXT("CapeClock"))Event=Watch.Wind();
    else if (Id==TEXT("CapeRadio"))Event=Watch.Radio();
    else if (Id==TEXT("CapeDive")) {
        Event=Watch.Board();
        if (Event==E::None)Hint(!Watch.Full?TEXT("气瓶空了。沿着跳板旁的粗管子找泵。"):TEXT("水下还有亮光。得先把塔灯关了。"),4.f);
    } else if (Id==TEXT("CapeRecord")) {
        Event=Watch.Record();
        if(Event==E::Silence)TapeReader=Reader;
        if (!Watch.Found)Hint(TEXT("机子里没磁带。墓地里那三盏灯还在闪。"),4.f);
        if (Watch.Copied)Event=E::Copied;
    } else if (Id==TEXT("CapeBreak")) {
        Event=Watch.Breaker();
        if (Event==E::None)Hint(TEXT("闸刀焊死了。两根地线一直通到锚上。"),4.f);
    } else if (Id==TEXT("CapePump"))Event=Watch.Pump();
    else for (int I=0;I<3;++I) {
        if (Id==CapeName(TEXT("Grave"),I)) {
            Event=Watch.Answer(I);
            if (!Watch.Heard)Hint(TEXT("三盏灯的节奏不一样。先听船台。"));
        }
        if (I==2)break;
        if (Id==CapeName(TEXT("Valve"),I))Event=Watch.Valve(I);
        if (Id==CapeName(TEXT("Earth"),I) || Id==CapeName(TEXT("Iron"),I)) {
            Event=Watch.Decoy==I?Watch.Retrieve(I):Watch.LeaveTape(I);
            if (Event==E::None) Hint(Watch.Copied?TEXT("录音机还绑在锚上。"):TEXT("锚环上缠着半截磁带。旁边有根地线。"));
        }
    }
    BeaconEvent(Event,Target->GetActorLocation());
    PoseBeacon();
}

void ADADesk::BeaconEvent(DABeacon::Event Event,FVector At) {
    using E=Response97;
    auto Play=[&](FName Cue){JourneySound(Cue,At,.91f);};
    auto Tell=[&](const FString& Message,float Duration=3.f) {
        if(InCrew())Announce(Message,Duration);
        else Say(Message,Duration);
    };
    switch(Event) {
    case E::Wound:
        Play(TEXT("Crank"));Tell(TEXT("发条拧紧了。离开桶边，马上要响了。"),2.7f);break;
    case E::Call:
        Play(TEXT("Static"));
        Tell(FString(TEXT("船台敲了三下，"))+Knocks97(Watch.LongBeat)+TEXT("。墓地里有盏灯在回它。"),6.f);break;
    case E::Miss:
        Play(TEXT("Chain"));Tell(TEXT("声音对不上。石墙后面有东西在爬。"));
        Ghouls[2].Last=At;Ghouls[2].Listen=6.;Ghouls[2].NextPath=0.;break;
    case E::Found:Play(TEXT("Snap"));Tell(TEXT("铭牌下压着一盒空带。壳上写着「井边，录三下」。海边的井亮着灯。"),6.f);break;
    case E::Silence:Play(TEXT("DeckTape"));Tell(TEXT("在井边停几秒，别把脚步录进去。"),4.f);break;
    case E::Interrupted:Play(TEXT("Snap"));Tell(TEXT("脚步声盖住了敲击声。站稳再录。"));break;
    case E::Copied:Play(TEXT("DeckTape"));Tell(TEXT("回放里还有句话。「塔后面有两只锚。挑一只，绑好机子就跑，去电箱等我。」"),8.f);break;
    case E::Set:Play(TEXT("Static"));Tell(TEXT("录音在响。沿地线去白塔背后的电箱。"),5.f);break;
    case E::Recovered:Play(TEXT("Snap"));Tell(TEXT("录音机收回来了。磁带还能用。"));break;
    case E::Pin:Play(TEXT("ClumpCry"));Tell(TEXT("它抱住了录音机。塔灯在往锚上转。"));break;
    case E::Tripped:Play(TEXT("SwitchArc"));Tell(TEXT("地线烧红了！趁灯灭着，快拉总闸。"),5.f);break;
    case E::Reset:Play(TEXT("Relay"));Tell(TEXT("塔灯又亮了。备用带还能用，再引它去抱锚。"),5.f);break;
    case E::Open:Play(TEXT("Relay"));Tell(Watch.Full?TEXT("灯灭了。回船拿潜水袋。"):TEXT("灯灭了。沿跳板右边那根粗管找气泵，给潜水袋充气。"),6.f);break;
    case E::Free:Play(TEXT("ClumpHit"));
        Tell(Watch.Found && !Watch.Copied && FVector::Dist2D(At,FVector(-1500,4000,0))<520.?
            TEXT("它松手了，趁现在重新录。"):TEXT("松手了，跑！"),2.2f);break;
    case E::Pump:Play(TEXT("Crank"));Tell(TEXT("有一路在漏气。靠近阀门，听是哪边。"),4.f);break;
    case E::Vent:Play(TEXT("BleedHiss"));Tell(TEXT("两边都关死了。把通往船上的那一路打开，再开泵。"),4.f);break;
    case E::Empty:Play(TEXT("Crank"));Tell(TEXT("气泵停了。"));break;
    case E::Closed:case E::Turned:Play(TEXT("Crank"));Tell(Watch.Running && Watch.Shut[Watch.Leak] && !Watch.Shut[1-Watch.Leak]?
        TEXT("漏气声停了。瓶里有压力了。"):Event==E::Closed?TEXT("阀门关上了。"):TEXT("阀门开了。"));break;
    case E::Air:Play(TEXT("Snap"));Tell(Watch.Off?TEXT("气瓶满了。回船取潜水袋。"):TEXT("气瓶满了。下水前还得切掉塔灯。"),5.f);break;
    case E::Depart:Play(TEXT("Puddle"));TravelTo(TEXT("/Game/Generated/L007"));break;
    case E::Burn:
        if (Caught())return;
        GetPawn()->GetMovementComponent()->StopMovementImmediately();
        RetryAt=GetWorld()->GetTimeSeconds()+1.8f;
        PlayerCameraManager->StartCameraFade(0.f,1.f,.33f,FLinearColor::Black,true,true);
        Play(TEXT("SwitchArc"));Say(Watch.Held()?TEXT("被抓住时按交互键挣脱。"):TEXT("退到石墙的背光面。"),2.f);break;
    default:break;
    }
}

void ADADesk::ResetBeacon() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Watch.Restart();RetryAt=0.;OnDeck=true;LightAlarm=false;
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(DeckStart,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-13.,-65.,0));
    for (auto& S:Ghouls) {
        S.Trail.Reset();S.Pursuit=S.Bait=S.Seen=false;
        S.NextPath=S.Memory=S.Search=S.Listen=S.Stunned=0.;
    }
    PoseBeacon();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.38f,FLinearColor::Black,true,false);
    Say(Watch.Off?TEXT("船上的灯还亮着。"):Watch.Copied?TEXT("回到甲板。录音还在。"):TEXT("回到甲板。躲开扫过来的光。"),3.f);
}

void ADADesk::PoseBeacon() {
    if (OceanSkin)OceanSkin->SetScalarParameterValue(TEXT("SurfTime"),Watch.Time);
    auto Hide=[&](FName Id,bool Hidden) {
        if (auto* A=Landmark(Id);A && A->IsHidden()!=Hidden)A->SetActorHiddenInGame(Hidden);
    };
    auto Flash=[&](FName Id,bool On) {
        auto* A=Landmark(Id);
        if (!A)return;
        auto* Lamp=A->FindComponentByClass<UPointLightComponent>();
        if (Lamp && Lamp->IsVisible()!=On)Lamp->SetVisibility(On);
        Hide(FName(*(Id.ToString()+TEXT("Bulb"))),!On);
    };
    if(const auto* Clock=ErgParts.Find(TEXT("CapeClock")))if(auto* A=Clock->Actor.Get()) {
        const double Rattle=Watch.Ringing()?1.:0.;
        const double Tilt=Rattle*1.93*sin(Watch.Time*68.)+3.25*FMath::Max(0.,1.-Watch.TakeAt()/.24);
        const auto Axis=Clock->Rest.GetRotation()*FRotator(0.,0.,Tilt).Quaternion();
        A->SetActorLocationAndRotation(Clock->Rest.GetLocation()+FVector(0.,0.,.16*FMath::Abs(Tilt)),Axis);
    }
    Hide(TEXT("CapeLens"),!Watch.Sweeping());
    Flash(TEXT("CapeLantern"),Watch.Sweeping());
    Flash(TEXT("CapeFuse"),Watch.Trip<=0. || std::fmod(Watch.Time,.44)<.24);
    for (int I=0;I<3;++I) {
        if (auto* Ray=Landmark(CapeName(TEXT("Ray"),I))) {
            const bool On=Watch.Sweeping() && (!Watch.Diverted() || I==1);
            auto* Cone=Ray->FindComponentByClass<UPointLightComponent>();
            if (Cone && Cone->IsVisible()!=On)Cone->SetVisibility(On);
            if (On) {
                auto Axis=Project97(Watch,I);
                Ray->SetActorLocationAndRotation(Lens97()+Axis.Vector()*477.,Axis);
            }
        }
        Flash(CapeName(TEXT("Pulse"),I),Watch.Found?Watch.Pattern(I)==Watch.LongBeat:
            DABeacon::Signal(Watch.Pattern(I),Watch.Time));
    }
    for (int I=0;I<2;++I) {
        Hide(CapeName(TEXT("Decoy"),I),Watch.Decoy!=I);
        Flash(CapeName(TEXT("Air"),I),Watch.Running && !Watch.Shut[I] &&
              (Watch.Leak!=I || std::fmod(Watch.Time,.64)<.22));
        Flash(CapeName(TEXT("Shunt"),I),Watch.Decoy!=I || DABeacon::Signal(Watch.LongBeat,Watch.Time));
        const FName Id=CapeName(TEXT("Valve"),I);
        if (auto* AirWheel=Landmark(Id)) {
            auto Spin=ErgParts.FindChecked(Id).Rest.Rotator();
            if (Watch.Shut[I])Spin.Pitch+=121.;
            if (!AirWheel->GetActorRotation().Equals(Spin,.01))AirWheel->SetActorRotation(Spin);
        }
    }
}
bool ADADesk::BeaconLit(FVector At,const AActor* Subject) const {
    if (!Watch.Sweeping() || DABeacon::SafeDeck(At.X*.01,At.Y*.01))return false;
    const FVector Ray=At-Lens97();
    const FVector Unit=Ray.GetSafeNormal();
    // The three shadow maps and exposure use the same lens centres. Ignore
    // the glass around the bulb; the rest of the tower still casts a shadow.
    for (int I=0;I<3;++I) {
        if (Watch.Diverted() && I!=1)continue;
        const FVector Axis=Project97(Watch,I).Vector();
        const FVector From=Lens97()+Axis*477.;
        if (Axis.Dot(Unit)<.979 || Axis.Dot((At-From).GetSafeNormal())<.9936)continue;
        if (!GetWorld()->LineTraceTestByChannel(From,At,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Subject?Subject:GetPawn())))
            return true;
    }
    return false;
}
void ADADesk::TickBeacon(float Delta) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Here=Agent->GetActorLocation();
    const FVector Eye=Agent->Eye->GetComponentLocation();
    const FVector Feet=Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    const bool Safe=DABeacon::SafeDeck(Here.X*.01,Here.Y*.01);
    if (OnDeck && !Safe && !Watch.Off)Say(TEXT("塔灯正往这边扫。找石墙，站到背光面。"),4.f);
    OnDeck=Safe;
    if (Feet.Z< -105.) {
        BeaconEvent(Response97::Burn,Feet);Say(TEXT("下面太深。得带上充满气的潜水袋。"));return;
    }
    // Resolve at most 1/30 s per step, even if a frame stalls as the
    // narrow edge of a searchlight crosses the operator.
    for (double Left=Delta;Left>1.e-6 && !Caught();) {
        const double Dt=FMath::Min(Left,1./30.);
        Left-=Dt;
        MoveCastaways(Dt);
        const FVector Target=Watch.Grounded?
            Landmark(CapeName(TEXT("Decoy"),Watch.Decoy))->GetActorLocation():Here;
        const auto Aim=(Target-Lens97()).Rotation();
        BeaconEvent(Watch.Turn(Dt,Aim.Yaw,Aim.Pitch),Target);
        const bool Lit=BeaconLit(Eye) || BeaconLit(Here);
        if (Lit && !LightAlarm && Watch.Grace<=0. && !Watch.Held())Say(TEXT("快躲到阴影里！"),1.5f);
        LightAlarm=Lit;
        BeaconEvent(Watch.Expose(Dt,Lit),Here);
        if (Caught())break;
        const bool Quiet=FVector::Dist2D(Here,FVector(-1500,4000,0))<315. && Agent->GetVelocity().Size2D()<56.;
        BeaconEvent(Watch.Equipment(Dt,Quiet),Watch.Recording?FVector(-1500,4000,532):FVector(-2800,-3400,510));
    }
    CapeLocal(Delta);
}
void ADADesk::CapeLocal(float Delta) {
    // A late arrival seeks into the same physical take. No repeat on packet
    // retransmission. Restarting the chapter also cuts off the old sound.
    if(Watch.Bell<=0. || Watch.Bell>BellTail+.42 || BellTail<=0.) {
        if(IsValid(WatchBell))WatchBell->Stop();
        WatchBell=nullptr;
        if(Watch.Bell>0. && IsLocalController())if(auto* Clock=Landmark(TEXT("CapeClock")))
            WatchBell=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("WatchBell")),
                Clock->GetActorLocation(),FRotator::ZeroRotator,.93f,1.f,float(Watch.TakeAt()),Machinery);
    }
    BellTail=Watch.Bell;
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Here=Agent->GetActorLocation();
    const FVector Feet=Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    const bool Safe=DABeacon::SafeDeck(Here.X*.01,Here.Y*.01);
    const double Lead=DABeacon::Wrap(Here.Rotation().Yaw-Watch.Yaw);
    if (!Safe && !Watch.Diverted() && Watch.Sweeping() && Lead>12 && Lead<32 &&
        Here.Size2D()>1780. && Watch.Time>WarningAt) {
        WarningAt=Watch.Time+5.;
        BaySound(TEXT("OakCreak"),Here+FRotator(0,Watch.Yaw-90.,0).Vector()*310.,.82f);
        if (GetWorld()->GetTimeSeconds()>=Until)Say(TEXT("石头上有光移过来。"),1.7f);
    }
    if (Watch.Off && QuietSea<1.) {
        QuietSea=FMath::Min(1.,QuietSea+Delta/7.);
        if (auto* Mist=Cast<AExponentialHeightFog>(Landmark(TEXT("CapeMist")))) {
            auto* Fog=Mist->GetComponent();
            Fog->SetFogDensity(.078f-.062f*QuietSea);
            Fog->SetFogMaxOpacity(.56f-.4f*QuietSea);
        }
        for (const auto& Cloud:Plumes) {
            Cloud->SetRadialFogExtinction(.53f*(1.-QuietSea));
            Cloud->SetHeightFogExtinction(.05f*(1.-QuietSea));
            if (QuietSea>=1.)Cloud->SetVisibility(false);
        }
    }
    if (Watch.Time>=WashAt) {
        WashAt=Watch.Time+3.57;
        BaySound(TEXT("Surf"),Feet.GetSafeNormal2D()*6750.,.57f);
        if (Feet.Size2D()<5230.)BaySound(TEXT("Wind"),Here+FVector(330,-109,140),.31f);
    }
    if (Watch.Time>=NextLeak && Watch.Running && !Watch.Shut[Watch.Leak]) {
        NextLeak=Watch.Time+.91;
        BaySound(TEXT("BleedHiss"),Landmark(CapeName(TEXT("Valve"),Watch.Leak))->GetActorLocation(),.86f);
    }
    if (Watch.Time>=NextKnock && Watch.Decoy>=0) {
        NextKnock=Watch.Time+1.91;
        BaySound(TEXT("DeckTape"),Landmark(CapeName(TEXT("Decoy"),Watch.Decoy))->GetActorLocation(),1.f);
    }
    const int Beat=int(std::fmod(Watch.Time,5.4)/1.24);
    if (Beat<3 && LastKnock!=Beat) {
        auto Knock=[&](FName Key,int Pattern){
            BaySound(Pattern==Beat?TEXT("OakCreak"):TEXT("Snap"),Landmark(Key)->GetActorLocation(),.76f);
        };
        if (Safe)Knock(TEXT("CapeRadio"),Watch.LongBeat);
        if (!Watch.Found && !Safe) {
            int Closest=-1;
            double Range=740.;
            for (int I=0;I<3;++I) {
                const double R=FVector::Dist2D(Here,Landmark(CapeName(TEXT("Grave"),I))->GetActorLocation());
                if (R<Range){Closest=I;Range=R;}
            }
            if (Closest>=0)Knock(CapeName(TEXT("Grave"),Closest),Watch.Pattern(Closest));
        }
        if (Watch.Found && !Watch.Copied)Knock(TEXT("CapeRecord"),Watch.LongBeat);
    }
    LastKnock=Beat;
    PoseCastaways();
    PoseBeacon();
}

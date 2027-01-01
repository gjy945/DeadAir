#include "DAStation.h"
#if WITH_EDITOR
#include "StrandTrial.h"
#endif
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/BoxComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using CoastAction=DAStrand::Action;
using CoastResult=DAStrand::Result;
bool Mooring(FName Id) {
    return Id==TEXT("SurfBoat") || Id==TEXT("SurfPainter") || Id==TEXT("SurfBollard") || Id==TEXT("SurfHorn");
}
FName SlipName(const TCHAR* Prefix,int I) {
    return FName(*FString::Printf(TEXT("Surf%s%d"),Prefix,I));
}
}
void ADADesk::StartStrand() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Sound=Machinery->Attenuation;
    Sound.bSpatialize=true;
    Sound.AttenuationShapeExtents.X=230.f;
    Sound.FalloffDistance=4250.f;
    Sound.bEnableOcclusion=true;
    Sound.OcclusionLowPassFilterFrequency=2100.f;
    Sound.OcclusionVolumeAttenuation=.48f;
    for(const auto Cue:{TEXT("Surf"),TEXT("Puddle"),TEXT("Sluice"),TEXT("Crank"),TEXT("Chain"),
        TEXT("OakCreak"),TEXT("Static"),TEXT("Relay"),TEXT("Snap"),TEXT("Drape"),TEXT("Tilt"),
        TEXT("OakStep1"),TEXT("OakStep2"),TEXT("SandStep1"),TEXT("SandStep2"),TEXT("SandStep3"),TEXT("Wind")}) {
        auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    // SaltOak is shared with the office. Give only this shore's planks
    // the weathered deck scan, including pre-existing imported maps.
    auto* DeckPaint=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Shore/M_TidalDeck.M_TidalDeck"));
    int PierCount=0;
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(DeckPaint)if(auto* Surface=It->FindComponentByClass<UStaticMeshComponent>()) {
            const auto* Paint=Surface->GetMaterial(0);
            if(Paint && Paint->GetFName()==TEXT("M_SaltOak")) {
                Surface->SetMaterial(0,DeckPaint);
                ++PierCount;
            }
        }
        if(It->Tags.IsEmpty())continue;
        auto Id=It->Tags[0];
        if(Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Surf")))continue;
        ErgParts.Add(Id,{*It,It->GetActorTransform()});
        if(auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>()) {
            // A thin coil on a cask. The centre and the gaps between turns
            // belong to the same handhold. Keep movement on the real mesh.
            if(Id==TEXT("SurfCleat0") || Id==TEXT("SurfCleat1")) {
                FVector Hub,Radius;
                It->GetActorBounds(false,Hub,Radius);
                auto* Coil=NewObject<UBoxComponent>(*It);
                Coil->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
                Coil->SetGenerateOverlapEvents(false);
                Coil->SetCollisionResponseToAllChannels(ECR_Ignore);
                Coil->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
                Coil->SetBoxExtent(Radius+FVector(1.5,1.5,3.));
                Coil->SetWorldLocation(Hub);
                Coil->RegisterComponent();
            }
            if(Id==TEXT("SurfSea"))OceanSkin=Mesh->CreateDynamicMaterialInstance(0);
            if(Id==TEXT("SurfDome"))SkyTime=Mesh->CreateDynamicMaterialInstance(0);
            if(Id==TEXT("SurfFlat"))SandSkin=Mesh->CreateDynamicMaterialInstance(0);
        }
    }
    UE_LOG(LogTemp,Display,TEXT("Shore deck bindings %d"),PierCount);
    Strand.Offset=FMath::FRandRange(0.f,56.f);
    Strand.Loaded=FMath::RandRange(0,1);
    Strand.Mark=34.*(FMath::RandRange(0,4)-2);
    SetControlRotation(FRotator(-9.,77.,0.));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Chain=FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"));
    if(Portrait || Chain || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Strand.Offset=Chain?4.:0.;
        Strand.Loaded=Chain?0:1;
        Strand.Mark=Chain?-68.:34.;
    }
    if(Portrait) {
        auto Frame=[&](FVector At,double Pitch,double Yaw) {
            Agent->SetActorLocation(At*100.-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Strand.Time=36.;
        if(Shot==TEXT("Verandah"))Frame({-89.6,-33.,4.88},-7.,89.);
        if(Shot==TEXT("SaltGlass"))Frame({-84.3,-12.,3.03},-2.,65.);
        if(Shot==TEXT("Undertow")) {
            Frame({-82,-9.31,2.67},4.,68.);
            Strand.Lens=true;Strand.Current=DAStrand::Mode::Scope;
            Agent->Eye->SetFieldOfView(37.);
        }
        if(Shot==TEXT("ShellLine"))Frame({-41.,-5.61,2.08},-16.,143.);
        if(Shot==TEXT("TidalRoad"))Frame({-24.6,8.54,1.5},-3.,9.);
        if(Shot==TEXT("CableSpan")) {
            Strand.Hoist=true;Strand.Raise=1.;
            Frame({-14.91,-23.26,9.23},-6.,-1.);
        }
        if(Shot==TEXT("WinchHouse"))Frame({65.,-23.,4.57},-7.,-56.);
        if(Shot==TEXT("Slipway"))Frame({74.55,-8.44,2.66},-5.,66.);
        if(Shot==TEXT("PushOff") || Shot==TEXT("Keel")) {
            Strand.Current=DAStrand::Mode::Pilot;Cockpit=1.;
            Strand.Contact=Strand.Cast=true;Strand.Slip=1.;
            Strand.X=DAStrand::BankX;Strand.Y=DAStrand::BankY;Strand.Time=41.42;
            Strand.Heading=87.;Strand.Speed=1.65;Strand.Scull=3.91;
            Agent->SetActorEnableCollision(false);
            Agent->SetActorHiddenInGame(true);
            if(Shot==TEXT("PushOff"))Frame({107.14,104.92,1.67},-13.,33.);
            else Frame({111.5,107.59,1.26},-23.,153.);
        }
        if(Shot==TEXT("CoastRun")) {
            Strand.Current=DAStrand::Mode::Pilot;Cockpit=1.;
            Strand.Time=DAStrandTrial::Start;
            Strand.Contact=Strand.Cast=true;Strand.Slip=1.;
            Strand.ContactTime=14.;
            Agent->SetActorEnableCollision(false);
            Agent->SetActorHiddenInGame(true);
            Frame({Strand.X,Strand.Y,Strand.Level()+1.23},-2.,Strand.Heading);
        }
        if(Shot==TEXT("Soundings") || Shot==TEXT("Lightfall")) {
            Strand.Current=DAStrand::Mode::Pilot;Cockpit=1.;
            Strand.Contact=Strand.Cast=true;Strand.Slip=1.;
            Strand.X=Shot==TEXT("Soundings")?76.:135.;
            Strand.Y=Shot==TEXT("Soundings")?30.:238.;
            Strand.Heading=Shot==TEXT("Soundings")?74.:78.;
            Frame({Strand.X,Strand.Y,Strand.Level()+1.23},Shot==TEXT("Lightfall")?6.:-3.,Strand.Heading);
        }
    }
#endif
    PoseStrand();
    Say(TEXT("海上有一艘渔船。桌上的镜子能打信号。"),5.2);
}

const TCHAR* ADADesk::StrandPrompt(const AActor* Target) const {
    if(!InStrand || Strand.Done)return nullptr;
    if(Strand.Aiming())return TEXT("反光");
    if(Strand.Pilot())return Strand.AtPier()?TEXT("靠岸"):Strand.CanPush()?TEXT("撑桨脱浅"):nullptr;
    if(!Target || Target->IsHidden() || Target->Tags.IsEmpty())return nullptr;
    const FName Key=Target->Tags[0];
    if(Key==TEXT("SurfMirror") && !Strand.Lens)return TEXT("拿信号镜");
    if(Key==TEXT("SurfGlass") && !Strand.Contact)return TEXT("架镜");
    if((Key==TEXT("SurfCleat0") || Key==TEXT("SurfCleat1")) && !Strand.Rescue)return TEXT("解绳");
    if((Key==TEXT("SurfBrake-1") || Key==TEXT("SurfBrake1")) && !Strand.Hoist)return TEXT("松开配重");
    if(Key==TEXT("SurfRadio"))return TEXT("接通海事台");
    if(Key==TEXT("SurfCapstan") && !Strand.Cast)return Strand.Spinning?TEXT("刹车"):TEXT("松开绞盘");
    if(Mooring(Key))return TEXT("上船");
    return nullptr;
}

void ADADesk::ShoreView(bool Active) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    Move->StopMovementImmediately();
    Strand.Current=Active?DAStrand::Mode::Scope:DAStrand::Mode::Walk;
    if(!IsLocalController()) {
        if(Active)Move->DisableMovement();
        else Move->SetMovementMode(MOVE_Walking);
        return;
    }
    if(!InCrew())Agent->SetActorHiddenInGame(Active);
    if(Active) {
        LandAim=GetControlRotation();SightReady=false;
        Move->DisableMovement();
        const FRotator Aim(2.,54.,0.);
        SetControlRotation(Aim);
        Agent->Eye->SetWorldLocationAndRotation(StrandLens(),Aim);
        Agent->Eye->SetFieldOfView(37.);
    } else {
        Strand.LeaveScope();
        SetControlRotation(LandAim);
        Agent->Eye->SetWorldLocationAndRotation(Agent->GetActorLocation()+FVector(0.,0.,Agent->bIsCrouched?47.:70.),LandAim);
        Agent->Eye->SetFieldOfView(83.);
        Move->SetMovementMode(MOVE_Walking);
        Move->bForceNextFloorCheck=true;
    }
}

void ADADesk::UseStrand(AActor* Target) {
    ShoreOperate(Target,this,GetControlRotation().Vector());
}

void ADADesk::ShoreOperate(AActor* Target,ADADesk* Reader,FVector Sight) {
    using A=CoastAction;
    if(Strand.Done)return;
    A Act=A::Brake;
    if(Strand.Pilot())Act=A::Call;
    else if(Reader->Strand.Aiming())Act=A::Shutter;
    else {
        if(!Target || Target->IsHidden() || Target->Tags.IsEmpty())return;
        const auto Id=Target->Tags[0];
        if(Id==TEXT("SurfMirror"))Act=A::Mirror;
        else if(Id==TEXT("SurfGlass"))Act=A::Stand;
        else if(Id==TEXT("SurfCleat0"))Act=A::LeftLine;
        else if(Id==TEXT("SurfCleat1"))Act=A::RightLine;
        else if(Id==TEXT("SurfRadio"))Act=A::Radio;
        else if(Id==TEXT("SurfCapstan"))Act=A::Clutch;
        else if(Mooring(Id))Act=A::Boat;
        else if(Id!=TEXT("SurfBrake-1") && Id!=TEXT("SurfBrake1"))return;
        if(InCrew() && Act==A::Boat && Strand.Cast && Strand.Slip>=1.) {
            for(auto* Peer:LivingReaders()) {
                const auto Delta=Peer->GetPawn()->GetActorLocation()-FVector(7900,380,190);
                if(Peer->CanHoldEquipment() && (Delta.Size2D()>720. || FMath::Abs(Delta.Z)>280.)) {
                    Announce(TEXT("还有人没到。到栈桥头集合，再解缆。"),3.f);
                    return;
                }
            }
        }
    }
    const auto View=Sight.Rotation();
    const auto Result=Strand.Operate(Act,Reader->Strand.Current,View.Yaw,View.Pitch);
    if(Strand.Contact)for(auto* Peer:LivingReaders())if(Peer->Strand.Aiming())Peer->ShoreView(false);
    StrandEvent(Result,Reader);
    PoseStrand();
}

void ADADesk::StrandEvent(CoastResult What,ADADesk* Reader) {
    using R=CoastResult;
    if(What==R::None)return;
    if(!Reader)Reader=this;
    auto Tell=[&](const FString& Message,float Seconds=4.f){
        if(!InCrew())Say(Message,Seconds);
        else if(What==R::NoKit || What==R::Sighting || What==R::Miss || What==R::Slack ||
                What==R::SetBrake || What==R::SignalFirst || What==R::BrakeSlip)Reader->ClientInfo(Message,Seconds);
        else Announce(Message,Seconds);
    };
    auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
    const FVector Here=Agent->GetActorLocation();
    auto Play=[&](FName Cue,float Level=.71f){JourneySound(Cue,Here,Level);};
    switch(What) {
    case R::Kit:
        Play(TEXT("Snap"));
        Tell(TEXT("阳台下有三脚架。把镜子装上去。"));break;
    case R::NoKit:Tell(TEXT("镜架空着。刚才那间房的桌上有镜子。"));break;
    case R::Sighting:
        Play(TEXT("Crank"));
        Reader->ShoreView(true);
        Tell(TEXT("两座礁石中间，日头正好能照到船。移动可以放下镜子。"),5.f);break;
    case R::Miss:Play(TEXT("Snap"));Tell(TEXT("没回应。镜心对着落日再试一次。"),2.6f);break;
    case R::Answered:
        Reader->ShoreView(false);Play(TEXT("Relay"));
        Tell(TEXT("船上有人回了灯。顺海滩往左，东湾有下水的船台。"),5.5f);break;
    case R::Slack:Play(TEXT("Drape"));Tell(TEXT("这根是松的。另一根绷在网上。"),2.9f);break;
    case R::Free:
        Play(TEXT("OakCreak"));Play(TEXT("Sluice"),.35f);
        Tell(Strand.Contact?TEXT("网松了。它游向了沙洲。"):TEXT("渔船看见了浮绳。东湾小屋里有台电台。"),4.7f);break;
    case R::Hauling:Play(TEXT("Chain"));Tell(TEXT("配重落下去了。桥面正在升起。"));break;
    case R::Spanned:Play(TEXT("OakCreak"));Tell(TEXT("桥面齐了。东湾船台在坡下。"));break;
    case R::RadioContact:
        Play(TEXT("Static"),.4f);Tell(TEXT("「这边能看到你。船放下去，沿着扫光往白塔走。」"),5.4f);break;
    case R::SignalFirst:
        Play(TEXT("Static"),.24f);
        Tell(Strand.Rescue?TEXT("接一下东湾小屋的电台，船上有人在叫。"):
            TEXT("海上没人接应。西滩有信号镜，渔网下也压着一条浮绳。"),5.5f);break;
    case R::SetBrake:Tell(TEXT("船还卡在滑轨上。绞盘在栈桥左边。"));break;
    case R::RunDrum:Play(TEXT("Chain"));Tell(TEXT("等指针和那颗黄灯碰到一起，再刹车。"));break;
    case R::BrakeSlip:Play(TEXT("Crank"));Tell(TEXT("没卡进槽。等它转回来。"),2.2f);break;
    case R::Launch:
        Play(TEXT("Tilt"));Tell(TEXT("小船下水了。到栈桥尽头，拉住缆绳上船。"));break;
    case R::Board: {
        Play(TEXT("OakCreak"));
        if(InCrew()) {
            Skipper=Reader;CastOff=Strand.Time;
            BoardSkiff(Reader);
            for(auto* Peer:LivingReaders())if(Peer!=Reader)BoardSkiff(Peer);
            SeatCrew();
            break;
        }
        Agent->GetCharacterMovement()->StopMovementImmediately();
        Agent->GetCharacterMovement()->DisableMovement();
        Agent->SetActorEnableCollision(false);
        Agent->SetActorHiddenInGame(true);
        RideStart=Here;LandAim=GetControlRotation();Cockpit=0.;
        auto K=[this](const TCHAR* N){return Binding(N).GetDisplayName().ToString();};
        Tell(FString::Printf(TEXT("%s 前进   %s 倒船   %s / %s 掌舵   %s 问方位。往白塔走。"),
            *K(TEXT("Forward")),*K(TEXT("Back")),*K(TEXT("Left")),*K(TEXT("Right")),*K(TEXT("Use"))),7.6f);
        break;
    }
    case R::Grounded:
        Play(TEXT("OakCreak"),.81f);
        Tell(TEXT("船底刮到沙了。撑一桨，或者倒船。"),3.f);break;
    case R::Push:
        Play(TEXT("Puddle"),.81f);
        Tell(TEXT("桨撑住了，趁现在过浅滩。"),2.2f);break;
    case R::Rock:Play(TEXT("OakCreak"),.88f);Play(TEXT("Puddle"),.36f);
        Tell(TEXT("船底蹭礁了。倒一点再打舵。"),2.67f);break;
    case R::Fix: {
        Play(TEXT("Static"),.32f);
        const double Angle=Strand.TowerBearing(),Arc=FMath::Abs(Angle);
        const TCHAR* Side=Arc<12.?TEXT("船头正前方"):Arc>156.?TEXT("船尾方向"):
            Arc>97.?(Angle<0.?TEXT("左后方"):TEXT("右后方")):
            Arc>61.?(Angle<0.?TEXT("左舷"):TEXT("右舷")):(Angle<0.?TEXT("左前方"):TEXT("右前方"));
        Tell(FString::Printf(TEXT("「白塔在你%s，约%d米。%s」"),Side,FMath::RoundToInt32(Strand.Range()*.1)*10,
            Strand.ReefAhead()?TEXT("当心，船头有礁。"):TEXT("")),3.6f);
        break;
    }
    case R::Beacon:if(!DockNotice){Tell(TEXT("船底碰到缆绳了。可以靠岸。"),3.f);DockNotice=true;}break;
    case R::Moored:Play(TEXT("Chain"));TravelTo(TEXT("/Game/Generated/L097"));break;
    default:break;
    }
}

void ADADesk::PoseStrand() {
    using namespace DAStrand;
    const double T=Strand.Time,Z=Strand.Level(),Mist=Strand.Haze();
    if(OceanSkin) {
        OceanSkin->SetScalarParameterValue(TEXT("SeaLevel"),Z);
        OceanSkin->SetScalarParameterValue(TEXT("SurfTime"),T);
        OceanSkin->SetScalarParameterValue(TEXT("Haze"),Mist);
    }
    if(SandSkin)SandSkin->SetScalarParameterValue(TEXT("SeaLevel"),Z);
    if(SkyTime)SkyTime->SetScalarParameterValue(TEXT("Haze"),Mist);
    auto Place=[this](FName Id,FVector Where,FRotator Aim) {
        if(auto* Part=Landmark(Id))Part->SetActorLocationAndRotation(Where,Aim);
    };
    if(auto* Mirror=Landmark(TEXT("SurfMirror"))) {
        Mirror->SetActorHiddenInGame(Strand.Lens);
        Mirror->SetActorEnableCollision(!Strand.Lens);
    }
    const double Route=Strand.Contact?Ease((T-Strand.ContactTime)*.024):0.;
    FVector Boat(-4720.+8320.*Route,7800.+2300.*Route,100.*(Z-3.05+.062*sin(T*1.24)));
    Place(TEXT("SurfTrawler"),Boat,FRotator(1.2*sin(.92*T),97.-157.*Route,1.84*cos(T*.84)));
    if(auto* Lamp=Landmark(TEXT("SurfReply"))) {
        Lamp->SetActorLocation(Boat+FVector(0,0,960.));
        Lamp->SetActorHiddenInGame(!Strand.Contact || FMath::Fmod(T-Strand.ContactTime,2.35)>1.14);
    }
    const double Freedom=Strand.Rescue?Clamp((T-Strand.FreedAt)/13.):0.;
    const double Rise=Strand.Rescue?Ease((T-Strand.FreedAt)*.84):0.;
    const double Drift=Freedom*Freedom*22.;
    if(auto* Turtle=Landmark(TEXT("SurfTurtle"))) {
        const double U=-44.+Drift*.57,V=-3.+Drift;
        double Bed=.52;
        if(Drift>.02 && Freedom<1.) {
            FHitResult Hit;
            FCollisionQueryParams Query(NAME_None,true,GetPawn());
            Query.AddIgnoredActor(Turtle);
            if(GetWorld()->LineTraceSingleByChannel(Hit,FVector(U*100.,V*100.,350.),
                FVector(U*100.,V*100.,-560.),ECC_Visibility,Query))Bed=Hit.ImpactPoint.Z*.01;
        }
        const double H=FMath::Max(Bed+.013,Strand.Surface(U,V)-.175)-.95*Ease(3.*Freedom-2.);
        Place(TEXT("SurfTurtle"),FVector(U,V,H)*100.,FRotator(.72*sin(T*2.),178.-28.*Rise+3.*sin(T*3.1),1.62*sin(T*3.)));
        Turtle->SetActorHiddenInGame(Freedom>=1.);
    }
    Place(TEXT("SurfNet"),FVector(-4400.-56.*Rise,-300.-32.*Rise,67.+71.*Rise),FRotator(0,15.,Rise*32.));
    auto Rope=[&](FName Id,FVector A,FVector B,double Width) {
        if(auto* Part=Landmark(Id)) {
            const auto Delta=B-A;
            const auto Rot=FRotationMatrix::MakeFromZ(Delta).Rotator();
            Part->SetActorScale3D(FVector(Width,Width,Delta.Size()*.01));
            Part->SetActorLocationAndRotation((A+B)*.5,Rot);
        }
    };
    for(int i=0;i<2;++i) {
        const FVector Post(-4586.+372.*i,-412.,136.);
        const FVector End=i==Strand.Loaded?FVector(-4400.-56.*Rise,-300.-32.*Rise,77.+71.*Rise):
            FVector(Post.X+(i?-52.:52.),-365.,54.);
        Rope(SlipName(TEXT("Line"),i),Post,End,.031);
    }
    const double Offset=(Ease(Strand.Raise)-1.)*674.;
    for(int i=0;i<5;++i) {
        const auto Id=i==4?FName(TEXT("SurfLift")):SlipName(TEXT("Deck"),i);
        if(auto* Part=Landmark(Id)) {
            Part->SetActorLocation(ErgParts[Id].Rest.GetLocation()+FVector(0,0,Offset));
            if(i==4)Part->SetActorEnableCollision(Strand.Raise>=.9995);
        }
        if(i<4) {
            const FVector Bottom(i%2?843.:-843.,i<2?-2528.:-2272.,742.+Offset);
            Rope(SlipName(TEXT("Cable"),i),Bottom,FVector(Bottom.X,Bottom.Y,941.),.053);
        }
    }
    for(int i:{-1,1})if(auto* Wheel=Landmark(SlipName(TEXT("Brake"),i)))
        Wheel->SetActorRotation(FRotator(0.,90.,Strand.Raise*635.));
    auto Dial=[&](const TCHAR* Key,double Angle,double Length,double Y) {
        Place(Key,FVector(7700.+Length*sin(Angle*Rad),Y,175.4+Length*cos(Angle*Rad)),FRotator(-Angle,0,0));
    };
    Dial(TEXT("SurfGate"),Strand.Mark,46.5,-406.2);
    Dial(TEXT("SurfNeedle"),Strand.Needle,23.5,-405.3);
    if(auto* Handle=Landmark(TEXT("SurfCapstan")))Handle->SetActorRotation(FRotator(0.,-90.,Strand.Needle));
    const double Launch=Ease(Strand.Slip);
    const double U=Strand.X,V=Strand.Pilot()?Strand.Y:-1.35+5.17*Launch;
    const double H=FMath::Lerp(.52,Strand.Waterline(Strand.Surface(U,V))-.345,Launch);
    const FRotator Attitude(1.75*sin(T)*Launch,Strand.Heading-90.,(2.3*cos(T*1.1)-Strand.Rudder*4.)*Launch);
    const FVector Hull=FVector(U,V,H)*100.;
    Place(TEXT("SurfBoat"),Hull,Attitude);
    // Imported blades are folded along -Y. Lift and swing them only once
    // clear of the slip. Advance the handles on the inside of each turn.
    const double Spread=Strand.Pilot()?Ease((V-6.2)/3.6):0.;
    const double Bracing=Ease(Strand.Scull/.54)*Ease((SweepSeconds-Strand.Scull)/.29);
    const double Travel=Clamp(FMath::Abs(Strand.Speed)*.53);
    for(int32 i=0;i<2;++i) {
        const double Side=i?-1.:1.;
        const double Beat=T*3.74+Side*.094;
        const double Pull=Clamp(Travel+.53*Bracing-.55*Side*Strand.Rudder);
        const double Sweep=(105.+(Strand.Speed<0.?-1.:1.)*25.*cos(Beat)*Pull-9.*Strand.Rudder*Side);
        const double Dig=FMath::Min(4.+(6.+12.*sin(Beat))*Pull+15.*Bracing,
            37.-16.*Strand.Shelf());
        const auto Socket=FVector(Side*68.996,-21.726,57.991);
        const auto Pivot=Attitude.Quaternion()*FRotator(0.,Side*Spread*Sweep,-Spread*Dig).Quaternion();
        Place(i?TEXT("SurfStarboard"):TEXT("SurfPort"),Hull+Attitude.RotateVector(Socket),Pivot.Rotator());
        const double BuoyX=BankX+Side*8.41;
        Place(i?TEXT("SurfDrumWest"):TEXT("SurfDrumEast"),FVector(BuoyX,BankY,Strand.Surface(BuoyX,BankY)-.38)*100.,
              FRotator(5.*sin(T*1.27+Side),23.*Side,6.*cos(.93*T+Side)));
    }
    if(auto* Skiff=Landmark(TEXT("SurfBoat")))Skiff->SetActorEnableCollision(!Strand.Pilot());
    for(int i=0;i<2;++i)
        Place(i?TEXT("SurfBowLight"):TEXT("SurfBow"),Hull+Attitude.RotateVector(FVector(0,134,i?67.:55.)),Attitude);
    if(auto* Painter=Landmark(TEXT("SurfPainter"))) {
        Painter->SetActorHiddenInGame(Strand.Pilot());
        Painter->SetActorEnableCollision(!Strand.Pilot());
    }
    if(auto* Tie=Landmark(TEXT("SurfTie"))) {
        Tie->SetActorHiddenInGame(Strand.Pilot() || Launch<.999);
        if(!Tie->IsHidden())Rope(TEXT("SurfTie"),FVector(7778.,426.,141.),
            Hull+Attitude.RotateVector(FVector(-72.,35.,68.)),.027);
    }
    const double Sweep=Wrap(T*31.-112.);
    if(auto* Search=Landmark(TEXT("SurfSearch")))Search->SetActorRotation(FRotator(-9.,Sweep,0.));
    if(auto* Lamp=Landmark(TEXT("SurfBeacon"))) {
        Lamp->SetActorScale3D(FVector(1.24+2.24*Ease((cos((Sweep+90.)*Rad)-.88)/.12)));
    }
    if(Strand.Pilot()) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        // Keep the horizon stable. Only the hull and its storm lantern roll.
        const FVector Seat=FRotator(0.,Strand.Heading,0.).RotateVector(FVector(-43.,0.,0.));
        // Keep a grounded observer above the gravel too. Preserve the
        // detached survey camera during the two shallow-water stills.
        bool MoveRider=!InCrew();
#if WITH_EDITOR
        if(Portrait && Strand.Scull>0.)MoveRider=false;
#endif
        if(MoveRider)
            Agent->SetActorLocation(FMath::Lerp(RideStart,FVector(U*100.,V*100.,Strand.Waterline(Z)*100.+54.)+Seat,Ease(Cockpit)));
        if(auto* Sun=Landmark(TEXT("SurfSun"))) {
            if(auto* Lamp=Sun->FindComponentByClass<UDirectionalLightComponent>())Lamp->SetIntensity(40.-36.*Mist);
        }
    }
}

void ADADesk::TickStrand(float Dt) {
    const double Drive=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Rudder=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    AdvanceStrand(Dt,Drive,Rudder);
}

void ADADesk::AdvanceStrand(float Dt,double Drive,double Rudder) {
    if(Strand.Done)return;
    const double Before=Strand.Heading;
    const bool Embarking=Strand.Pilot() && Cockpit<1.;
    const auto Change=Strand.Tick(Dt,Embarking?0.:Drive,Embarking?0.:Rudder);
    if(Change!=CoastResult::None)StrandEvent(Change);
    if(Strand.Aiming()) {
        if(!Drive && !Rudder)SightReady=true;
        else if(SightReady)ShoreView(false);
    } else if(Strand.Pilot()) {
        FRotator Turn=GetControlRotation();
        if(Embarking) {
            Cockpit=DAStrand::Clamp(Cockpit+Dt/.72);
            Turn=FQuat::Slerp(LandAim.Quaternion(),FRotator(-5.,Strand.Heading,0.).Quaternion(),
                DAStrand::Ease(Cockpit)).Rotator();
        } else Turn.Yaw+=DAStrand::Wrap(Strand.Heading-Before);
        SetControlRotation(Turn);
    }
    ShoreLocal(Dt);
    PoseStrand();
}

void ADADesk::ShoreWade(ADADesk* Reader) {
    auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
    const double Depth=Strand.Level()-(Agent->GetActorLocation().Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight())*.01;
    Reader->WadeSpeed=1.-.67*DAStrand::Ease((Depth-.03)/.68);
}

void ADADesk::ShoreLocal(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto Here=Agent->GetActorLocation()*.01;
    if(Strand.Pilot()) {
        if(Strand.Time>BoatFoot && FMath::Abs(Strand.Speed)>.64) {
            BoatFoot=Strand.Time+1.31;
            BaySound(TEXT("Puddle"),Agent->GetActorLocation()+Agent->GetActorRightVector()*82.,.19);
        }
    } else if(!Strand.Aiming()) {
        auto* Move=Agent->GetCharacterMovement();
        const double Heel=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()*.01;
        const double Depth=Strand.Level()-Heel;
        ShoreWade(this);
        const bool InCut=FMath::Abs(Here.X)<28. && Here.Y>4.4 && Here.Y<17.;
        if(!NetNotice && !Strand.Rescue && std::hypot(Here.X+44.,Here.Y+3.)<7.8) {
            NetNotice=true;Say(TEXT("网下有只海龟。看哪根绳一直绷到网边。"));
        }
        if(!BarNotice && (Here.X>-38. && Here.X< -22.) && Here.Y>-22.) {
            BarNotice=true;Say(TEXT("木桩露出两道白漆才能过。水高就走坡上的吊桥。"),5.6f);
        }
        if(!BridgeNotice && FMath::Abs(Here.X)<17. && FMath::Abs(Here.Y+24.)<4. && !Strand.Hoist) {
            BridgeNotice=true;Say(TEXT("桥落在下面。木桶旁有个锁配重的手轮。"));
        }
        if(!EngineNotice && Here.X>47. && Here.Y>-16.) {
            EngineNotice=true;
            Say(Strand.Contact?TEXT("小船在滑轨上。左边木桶上有个绞盘。"):TEXT("先去坡上的小屋听听电台。"));
        }
        // Water pushes continuously toward a beach. The submerged passage
        // never teleports a player or interrupts their aim.
        if(Depth>.52 && Move->IsMovingOnGround()) {
            const auto Flow=InCut?FVector(Here.X<0.?-1.:1.,-.052,0.):FVector(0,-1.,0.);
            const double Push=FMath::Min(1.,(Depth-.52)*5.);
            if(!InCrew())Move->AddForce(Flow*(Move->Mass*5900.*Push));
            if(!FlowWarning) {
                FlowWarning=true;
                Say(InCut?TEXT("潮水漫过第二道白漆了。往最近的岸上走。"):TEXT("水深了，脚下站不住。"),2.91f);
            }
        } else if(Depth<.17)FlowWarning=false;
    }
    if(Strand.Time>WashAt) {
        WashAt=Strand.Time+3.21+.39*sin(Strand.Time*.213);
        const FVector Breaker(Here.X*100.+303.*sin(.53*Strand.Time),
            Strand.Pilot()?Here.Y*100.+470.:FMath::Max(170.,Here.Y*100.-148.),Strand.Level()*100.);
        BaySound(TEXT("Surf"),Breaker,Strand.Pilot()?.52:.76);
    }
}

#if WITH_EDITOR
// Fixed physical steps keep the entire voyage identical for every capture
// length. The rendered frames sample the trajectory without changing it.
void ADADesk::SailSample(int32 Count) {
    const int32 Target=(RideSamples+1)*DAStrandTrial::Ticks/Count;
    double Throttle=0.,Helm=0.;
    while(CoastTick<Target && DAStrandTrial::Drive(Strand,CoastLeg,Throttle,Helm)) {
        Strand.Tick(DAStrandTrial::Step,Throttle,Helm);
        ++CoastTick;
    }
    SetControlRotation(FRotator(-2.,Strand.Heading,0.));
    PoseStrand();
}
void ADADesk::QueueCoastSample(int32 Count,bool Done) {
    if(!Done && Count>0){RideSampleStep=1.f;return;}
    double Throttle=0.,Helm=0.;
    const bool Arrived=!DAStrandTrial::Drive(Strand,CoastLeg,Throttle,Helm) &&
        CoastLeg==DAStrandTrial::Legs && Strand.AtPier() && Strand.Haze()>.99 && !Strand.Strikes;
    const FVector EyePoint=PlayerCameraManager->GetCameraLocation();
    const bool Valid=InStrand && Arrived && RideSamples==Count && CoastTick==DAStrandTrial::Ticks &&
        FMath::Abs(Strand.Distance*100.-DAStrandTrial::TravelCm)<.05 &&
        FVector::Dist2D(EyePoint,GetPawn()->GetActorLocation())<2.;
    UE_LOG(LogTemp,Display,TEXT("CoastRun steps=%d travel=%.1f %s"),
        RideSamples,Strand.Distance*100.,Valid?TEXT("PASS"):TEXT("FAIL"));
}
#endif

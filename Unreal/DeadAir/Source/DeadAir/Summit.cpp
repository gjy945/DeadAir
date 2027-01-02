#include "DAStation.h"
#include "FilmLook.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/BoxComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using SnowEvent=DASummit::Event;
using SnowItem=DASummit::Item;
using SnowStage=DASummit::Stage;
FName AlpTag(const TCHAR* What,int32 Number) {
    return FName(FString::Printf(TEXT("Alp%s%d"),What,Number));
}
}

void ADADesk::StartSummit() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    Rescue.Pocket=FMath::RandRange(0,2);
    Rescue.GoodAnchor=FMath::RandRange(0,1);
    Rescue.Channel=FMath::RandRange(140,148);
    Rescue.Azimuth=FMath::RandBool()?-31:34;
    Rescue.Occupied=FMath::RandRange(0,9)<3;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=160;
    Echo.FalloffDistance=3400;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionLowPassFilterFrequency=1680;
    Echo.OcclusionVolumeAttenuation=.41f;
    for (auto Cue:{TEXT("SnowStep1"),TEXT("SnowStep2"),TEXT("SnowStep3"),TEXT("IceStep1"),
                   TEXT("IceStep2"),TEXT("IceStep3"),TEXT("Wind"),TEXT("Boots"),TEXT("Snap"),
                   TEXT("HoundBark"),TEXT("HoundSnarl"),TEXT("Static"),TEXT("Pages"),
                   TEXT("Crank"),TEXT("Crack"),TEXT("BleedHiss"),TEXT("Chain"),TEXT("DullerBreath")}) {
        const auto Asset=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Asset));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        FName Tag;
        if (It->IsA<AExponentialHeightFog>()) Tag=TEXT("AlpFog");
        else if (!It->Tags.IsEmpty())Tag=It->Tags[0];
        if (!Tag.ToString().StartsWith(TEXT("Alp")) && Tag!=TEXT("Torch"))continue;
        ErgParts.Add(Tag,FMovingPart{*It,It->GetActorTransform()});
        // Aiming through the spokes still grabs the rim. Keep the grip
        // inside the wheel's bounds apart from 2 cm of hand clearance.
        if(Tag==TEXT("AlpJack0") || Tag==TEXT("AlpJack1")) {
            FVector Hub,Radius;
            It->GetActorBounds(false,Hub,Radius);
            auto* Grip=NewObject<UBoxComponent>(*It);
            Grip->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Grip->SetGenerateOverlapEvents(false);
            Grip->SetCollisionResponseToAllChannels(ECR_Ignore);
            Grip->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Grip->SetBoxExtent(Radius+FVector(2.));
            Grip->SetWorldLocation(Hub);
            Grip->RegisterComponent();
            Grip->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
        }
        if (Tag==TEXT("AlpGround"))SandBed=It->FindComponentByClass<UStaticMeshComponent>();
        if (Tag==TEXT("AlpSky"))
            if (auto* Dome=It->FindComponentByClass<UStaticMeshComponent>())SkyTime=Dome->CreateDynamicMaterialInstance(0);
    }
    SnowInputs.Add(TEXT("AlpKit"),{SnowItem::Receiver});
    SnowInputs.Add(TEXT("AlpCharge"),{SnowItem::Lanyard});
    SnowInputs.Add(TEXT("AlpTag"),{SnowItem::Tag});
    SnowInputs.Add(TEXT("AlpDish"),{SnowItem::Dish});
    for(int i=0;i<2;++i)SnowInputs.Add(AlpTag(TEXT("Jack"),i),{SnowItem::Spreader,i});
    SnowInputs.Add(TEXT("AlpTune0"),{SnowItem::Down});
    SnowInputs.Add(TEXT("AlpTune1"),{SnowItem::Up});
    SnowInputs.Add(TEXT("AlpSend"),{SnowItem::Send});
    for (int i=0;i<3;i++) SnowInputs.Add(AlpTag(TEXT("Crust"),i),{SnowItem::Drift,i});
    for (int i=0;i<2;i++) SnowInputs.Add(AlpTag(TEXT("Cord"),i),{SnowItem::Anchor,i});
    for (int i=0;i<13;i+=2) if (auto* A=Landmark(AlpTag(TEXT("Slide"),i))) {
        auto* Cloud=NewObject<ULocalFogVolumeComponent>(A);
        Cloud->SetMobility(EComponentMobility::Movable);
        Cloud->SetWorldScale3D(FVector(2.3));
        Cloud->SetHeightFogExtinction(0.f);
        Cloud->SetRadialFogExtinction(3.9f);
        Cloud->SetFogAlbedo(FLinearColor(.78,.86,.97));
        Cloud->SetFogEmissive(FLinearColor(.11,.16,.25));
        Cloud->SetVisibility(false);
        Cloud->RegisterComponent();
        Plumes.Add(Cloud);
    }
    SnowDog.Home=FVector(12800,1030,0);
    DuneHeight(SnowDog.Home);
    SnowDog.Feet=SnowDog.Home;SnowDog.Angle=-114.;
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (Hunter && Agent) {
        Hunter->StartGuide(Agent,SnowDog.Home);
        Hunter->SetActorHiddenInGame(true);
    }
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Transfer=FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"));
    if (Portrait || Transfer || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Rescue.Pocket=Transfer?2:1;Rescue.GoodAnchor=Transfer?1:0;
        Rescue.Channel=Transfer?141:147;Rescue.Azimuth=Transfer?34:-31;Rescue.Occupied=true;
    }
    if (Portrait && Agent) {
        auto View=[&](FVector Eye,double Pitch,double Yaw,SnowStage Phase,double Time) {
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
            Rescue.Time=Time;Rescue.At=Phase;
        };
        if (Shot==TEXT("TreeLine"))View({-170,-165,177},0,10,SnowStage::Camp,10.);
        if (Shot==TEXT("SnowSearch"))View({2900,-413,826},4,19,SnowStage::Search,39.);
        if (Shot==TEXT("RopeSpan"))View({5330,823,1786},-5,-2,SnowStage::Crossing,84.);
        if (Shot==TEXT("PowderRun")) {
            Rescue.SlideAge=5.74;
            View({8550,-1277,2211},3,21,SnowStage::Slide,111.);
        }
        if (Shot==TEXT("RedTent")) {
            View({12231,744,3107},-2,31,SnowStage::CampTwo,226.);
            Rescue.Disturbed=true;Rescue.HoundAge=2.4;
            if (Hunter)Hunter->ClimbTo(SnowDog.Home,FRotator(0,-145,0),.033f);
        }
        if (Shot==TEXT("IceChute")) View({14420,-1179,3593},2,11,SnowStage::Glacier,317.);
        if (Shot==TEXT("Spreaders") || Shot==TEXT("BleedOff")) {
            const bool Vent=Shot==TEXT("BleedOff");
            View(Vent?FVector(15230,-1200,3660):FVector(14678,-1334,3665),
                 Vent?18.:-7.,Vent?2.:16.,SnowStage::Glacier,Vent?326.6:324.6);
            Rescue.ProppedLane=0;Rescue.BleedAt=327.6;
        }
        if (Shot==TEXT("AlpineRadio"))View({19716,1225,4634},3,32,SnowStage::Relay,401.);
        if (Shot==TEXT("CloudWalk"))View({21745,-80,5089},-4,3,SnowStage::Escape,630.);
    }
#endif
    PoseSummit();
}

DASummit::Walker ADADesk::Climber(const ADADesk* Reader) const {
    const auto* Agent=CastChecked<ADAOperator>(Reader?Reader->GetPawn():GetPawn());
    const auto Here=Agent->GetActorLocation();
    DASummit::Walker W;
    W.Feet={Here.X*.01,Here.Y*.01};
    W.Height=(Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight())*.01;
    W.Running=Agent->GetVelocity().Size2D()>332.;
    W.Airborne=Agent->GetCharacterMovement()->IsFalling();
    W.Low=Agent->bIsCrouched;
    if (Rescue.At==SnowStage::Slide && DASummit::Lee(W.Feet)) {
        FHitResult Hit;
        GetWorld()->LineTraceSingleByChannel(Hit,Here,Here+FVector(940,0,66),ECC_Visibility,
            FCollisionQueryParams(NAME_None,false,Agent));
        W.Occluded=Hit.GetActor() && (Hit.GetActor()==Landmark(TEXT("AlpRock0")) || Hit.GetActor()==Landmark(TEXT("AlpRock1")));
    }
    return W;
}

bool ADADesk::HoldingDish()const {
    return Rescue.Aiming && (!InCrew() || !HasAuthority() || DishHand.Get()==this);
}
DASummit::Use ADADesk::SummitAction(const AActor* Focus,const ADADesk* Reader) const {
    if (!Reader)Reader=this;
    if (!InSummit || Reader->Caught())return {};
    if (Rescue.Aiming && (InCrew() && HasAuthority()?DishHand.Get()==Reader:HoldingDish()))return {SnowItem::Dish};
    if (!Focus || Focus->IsHidden() || Focus->Tags.IsEmpty())return {};
    const auto Action=SnowInputs.FindRef(Focus->Tags[0]);
    using I=SnowItem;using S=SnowStage;
    switch(Action.Id) {
    case I::Anchor:if (Rescue.At>S::Rig)return {};break;
    case I::Drift:if (Rescue.At>S::Search)return {};break;
    case I::Spreader:if(Rescue.At!=S::Glacier || Rescue.ProppedLane>=0)return {};break;
    case I::Lanyard:if (Rescue.At!=S::Release)return {};break;
    case I::Send:case I::Up:case I::Down:case I::Dish:if (Rescue.At>S::Relay)return {};break;
    default:break;
    }
    return Action;
}
const TCHAR* ADADesk::SummitPrompt(const AActor* Focus) const {
    using I=SnowItem;
    switch(SummitAction(Focus).Id) {
    case I::Receiver:return TEXT("拿起搜救接收机");
    case I::Drift:return TEXT("刨开积雪");
    case I::Anchor:return TEXT("挂上保护绳");
    case I::Lanyard:return TEXT("拉掉引雪索");
    case I::Tag:return TEXT("翻看队员卡");
    case I::Spreader:return TEXT("开阀撑住冰缝");
    case I::Dish:return HoldingDish()?TEXT("固定天线"):TEXT("转动天线");
    case I::Send:return TEXT("呼叫 09 队");
    case I::Down:return TEXT("调低频率");
    case I::Up:return TEXT("调高频率");
    default:return nullptr;
    }
}

FString ADADesk::SummitDial() const {
    if (!InSummit || Caught() || !GetPawn())return {};
    const auto P=Climber().Feet;
    if (Rescue.At==SnowStage::Search) {
        const auto Q=DASummit::Cache[Rescue.Pocket];
        const double Bearing=FMath::FindDeltaAngleDegrees(double(GetControlRotation().Yaw),
            FMath::RadiansToDegrees(std::atan2(Q.Y-P.Y,Q.X-P.X)));
        const auto* Arrow=FMath::Abs(Bearing)<13.?TEXT("↑"):Bearing<0?TEXT("←"):TEXT("→");
        return FString::Printf(TEXT("09    %s   %.1f m"),Arrow,DASummit::Distance(P,Q));
    }
    if (Rescue.At==SnowStage::Relay && DASummit::Distance(P,{200.,14.})<7.)
        return FString::Printf(TEXT("CH %d      %03d°      %d%%"),Rescue.Dial,
            (360+FMath::RoundToInt32(Rescue.DishYaw))%360,FMath::RoundToInt32(Rescue.Reception()*100.));
    return {};
}
void ADADesk::UseSummit(AActor* Focus,ADADesk* Reader) {
    if(!Reader)Reader=this;
    const auto Action=SummitAction(Focus,Reader);
    if (Action.Id==SnowItem::Nothing)return;
    if(Action.Id==SnowItem::Dish && Rescue.Aiming && DishHand.Get()!=Reader) {
        Reader->ClientInfo(TEXT("有人在转天线。旁边能调频。"),2.f);
        return;
    }
    const auto Event=Rescue.Act(Action);
    if(Event==SnowEvent::Aim)DishHand=Reader;
    if(!Rescue.Aiming)DishHand.Reset();
    SummitNotice(Event,Reader);
    PoseSummit();
}

void ADADesk::SummitNotice(SnowEvent What,ADADesk* Reader) {
    using E=SnowEvent;
    using S=SnowStage;
    if(!Reader)Reader=this;
    const auto Here=Reader->GetPawn()->GetActorLocation();
    auto Sound=[&](FName Cue,float Volume=.65f){JourneySound(Cue,Here,Volume);};
    const bool Share=What==E::Picked || What==E::Buckle || What==E::Tied || What==E::Rumble ||
        What==E::Clear || What==E::Read || What==E::Reply || What==E::Propped;
    auto Tell=[&](const FString& Words,float Duration=3.f) {
        if(!InCrew())Say(Words,Duration);
        else if(Share)Announce(Words,Duration);
        else Reader->ClientInfo(Words,Duration);
    };
    auto Card=[&](){
        Tell(FString::Printf(TEXT("09 队    CH %d    冰缝轮流开。两边的撑杆共用一瓶气。"),Rescue.Channel),6.f);
    };
    switch(What) {
    case E::Hint:
        switch(Rescue.At) {
        case S::Camp:Tell(TEXT("山脚的木箱上有台接收机。"));break;
        case S::Search:Tell(TEXT("跟着接收机走。雪铲旁边埋着东西。"));break;
        case S::Rig:Tell(TEXT("桥头有两捆绳，找桩子没歪的那捆。"));break;
        case S::Crossing:Tell(TEXT("绳扣还在。慢慢过桥。"));break;
        case S::Release:Tell(TEXT("去三脚架旁拉引雪索。先看好哪块大石头能挡住雪。"),5);break;
        case S::CampTwo:Tell(TEXT("去红帐篷旁边找队员卡。脚步放轻。"));break;
        case S::Glacier:Card();break;
        case S::Relay:Tell(FString::Printf(TEXT("山顶电台调到 CH %d。转动天线，信号稳了再呼叫。"),Rescue.Channel),5);break;
        case S::Escape:Tell(TEXT("沿木桥进云里。"));break;
        default:break;
        }
        break;
    case E::Picked:Sound(TEXT("Snap"));Tell(TEXT("接收机响了。09 队的信号在上坡，看看雪铲边上。"),5);break;
    case E::Rock:Sound(TEXT("SnowStep3"));Tell(TEXT("底下只有石头。"));break;
    case E::Buckle:Sound(TEXT("Chain"));Tell(TEXT("挖出一个绳扣。去桥头找没歪的绳桩。"),5);break;
    case E::Weak:Sound(TEXT("Crack"));Tell(TEXT("桩子一拉就松了。"));break;
    case E::Tied:Sound(TEXT("Snap"));Tell(InCrew()?TEXT("绳扣锁好了。有人在桥头蹲下拉住绳，其他人就能跑过去。"):TEXT("绳扣锁好了。桥上风大，别跑。"),4.f);break;
    case E::Arrested:Sound(TEXT("Chain"));Tell(TEXT("绳子绷住了！"),1.1f);break;
    case E::Across:SummitNotice(E::Hint,Reader);break;
    case E::Rumble:Sound(TEXT("Crack"),1.f);Tell(TEXT("雪下来了！躲在大石头下坡那一侧！"),4);break;
    case E::Clear:Tell(TEXT("雪停了。红帐篷旁边有张队员卡，轻点走。"),5);break;
    case E::Bark:JourneySound(TEXT("HoundBark"),SnowDog.Home+FVector(0,0,59),1.f);break;
    case E::Frozen:JourneySound(TEXT("Crack"),SnowDog.Feet,.72f);break;
    case E::Read:Sound(TEXT("Pages"));Card();break;
    case E::TooNarrow:Sound(TEXT("Snap"),.42f);Tell(TEXT("杆头卡住了，等冰缝再开大点。"),2.f);break;
    case E::Propped:Sound(TEXT("Crank"),.93f);Tell(TEXT("撑住了。听到漏气就快走！"),2.1f);break;
    case E::Ridge:SummitNotice(E::Hint,Reader);break;
    case E::Breath:Sound(TEXT("DullerBreath"));Tell(TEXT("喘不上气了。慢点走。"),2.5f);break;
    case E::Air:Tell(TEXT("呼吸稳了。"),1.3f);break;
    case E::Tuning:Sound(TEXT("Snap"),.41f);break;
    case E::Aim:
        DialStart=Reader->GetControlRotation().Yaw-Rescue.DishYaw;
        Sound(TEXT("Crank"));
        Tell(TEXT("左右转动天线。信号到九成就能发报。"),3.5f);
        break;
    case E::Lost:Sound(TEXT("Snap"));Tell(TEXT("天线固定了。"),1.4f);break;
    case E::Static:
        Sound(TEXT("Static"),.54f);
        Tell(Rescue.Dial!=Rescue.Channel?FString::Printf(TEXT("队员卡上写的是 CH %d。"),Rescue.Channel):
            FString(TEXT("听不清，再转一点天线。")));break;
    case E::Reply:Sound(TEXT("Static"),.34f);Tell(TEXT("“09 收到。我们在云里的木桥上。”"),4.5f);break;
    case E::Exit:TravelTo(TEXT("/Game/Generated/L063"));break;
    case E::Attack:
        Snatch(CastChecked<ADAOperator>(Reader->GetPawn()),Hunter);
        break;
    case E::Squeezed:case E::Unclipped:case E::Buried:case E::Fall:
        if (Reader->Caught())break;
        if(InCrew()) {
            Sound(What==E::Attack?TEXT("HoundSnarl"):What==E::Buried?TEXT("SnowStep3"):TEXT("Crack"),.94f);
            DieHere(CastChecked<ADAOperator>(Reader->GetPawn()));
            Reader->ClientInfo(What==E::Unclipped?TEXT("没挂保护绳。"):What==E::Fall?TEXT("脚下踩空了。"):
                What==E::Squeezed?TEXT("冰缝合上了。"):What==E::Buried?TEXT("被雪埋住了。"):TEXT("猎犬追上来了。"),2.f);
            break;
        }
        RetryAt=GetWorld()->GetTimeSeconds()+2.1f;
        CastChecked<ADAOperator>(GetPawn())->GetCharacterMovement()->StopMovementImmediately();
        PlayerCameraManager->StartCameraFade(0.f,1.f,.38f,FLinearColor::Black,true,true);
        Sound(What==E::Attack?TEXT("HoundSnarl"):What==E::Buried?TEXT("SnowStep3"):TEXT("Crack"),.94f);
        Say(What==E::Unclipped?TEXT("没挂保护绳。"):What==E::Fall?TEXT("脚下踩空了。"):
            What==E::Squeezed?TEXT("冰缝合上了。"):What==E::Buried?TEXT("被雪埋住了。"):TEXT("猎犬追上来了。"),2.f);
        break;
    default:break;
    }
}

void ADADesk::PoseSummit() {
    using S=SnowStage;
    auto Place=[&](FName Key,FVector Offset=FVector::ZeroVector,bool Visible=true,bool Collide=true) {
        const auto* Part=ErgParts.Find(Key);
        if (!Part || !Part->Actor.IsValid())return;
        auto* Actor=Part->Actor.Get();
        if (Actor->IsHidden()==Visible)Actor->SetActorHiddenInGame(!Visible);
        if (Actor->GetActorEnableCollision()!=(Visible && Collide))Actor->SetActorEnableCollision(Visible && Collide);
        if (!Visible)return;
        const auto Goal=Part->Rest.GetLocation()+Offset;
        if (!Actor->GetActorLocation().Equals(Goal,.01))Actor->SetActorLocation(Goal);
    };
    Place(TEXT("AlpKit"),{},Rescue.At==S::Camp);
    Place(AlpTag(TEXT("Crust"),Rescue.Pocket),FVector(0,0,Rescue.At>=S::Rig?-67.:0.));
    for (int I=0;I<2;++I) {
        if (auto* A=Landmark(AlpTag(TEXT("Safe"),I))) {
            auto Pose=ErgParts.FindChecked(AlpTag(TEXT("Safe"),I)).Rest.Rotator();
            if (I!=Rescue.GoodAnchor)Pose.Roll+=43.;
            if (!Pose.Equals(A->GetActorRotation(),.01))A->SetActorRotation(Pose);
        }
        Place(AlpTag(TEXT("Cord"),I),FVector(0,0,I==Rescue.GoodAnchor && Rescue.At>=S::Crossing?18.:0.));
    }
    Place(TEXT("AlpCharge"),FVector(0,0,Rescue.At>=S::Slide?-104.:0.));
    if (auto* Dish=Landmark(TEXT("AlpDish"))) {
        auto Angle=ErgParts.FindChecked(TEXT("AlpDish")).Rest.Rotator();
        Angle.Yaw+=Rescue.DishYaw;
        if (!Angle.Equals(Dish->GetActorRotation(),.01))Dish->SetActorRotation(Angle);
    }
    const bool Slide=Rescue.At==S::Slide;
    const double Front=DASummit::Front(Rescue.SlideAge);
    const double Snow=Slide?DASummit::Ease((Rescue.SlideAge-.3)/1.67)*DASummit::Ease((11.4-Rescue.SlideAge)/1.35):0.;
    const double Melt=Rescue.At>S::Slide?1.:Slide?DASummit::Ease((106.-Front)/5.5):0.;
    for (int I=0;I<7;++I)Place(AlpTag(TEXT("Plug"),I),FVector(0,0,-850.*Melt),Melt<.99);
    for (int I=0;I<13;++I) {
        const auto Key=AlpTag(TEXT("Slide"),I);
        if (Snow<.001) {Place(Key,{},false,false);continue;}
        auto* Base=ErgParts.Find(Key);
        if (!Base)continue;
        auto Target=Base->Rest.GetLocation();
        Target.X=100.*Front+FMath::Sin(1.72*I+Rescue.Time)*74.;
        DuneHeight(Target);
        // A wave crosses several pitches in a few seconds. Align its
        // footprint with the current slope, not with the spawn point.
        FVector Down=Target-FVector(153,0,0),Up=Target+FVector(153,0,0);
        DuneHeight(Down);
        DuneHeight(Up);
        if (AActor* Wave=Base->Actor.Get()) {
            const auto Tilt=FRotator(FMath::Clamp((Up-Down).Rotation().Pitch,-34.,34.),0.,0.).Quaternion();
            Wave->SetActorRotation(Tilt*Base->Rest.GetRotation());
        }
        Target.Z+=-89.-463.*(1.-Snow)+21.*FMath::Sin(Rescue.Time*6.3+I);
        Place(Key,Target-Base->Rest.GetLocation(),true,false);
        if (I%2==0 && Plumes.IsValidIndex(I/2)) {
            auto* Cloud=Plumes[I/2].Get();
            Cloud->SetWorldLocation(Target+FVector(-137,0,339));
            Cloud->SetRadialFogExtinction(6.7f*Snow);
        }
    }
    for (auto& Cloud:Plumes)if (Cloud->IsVisible()!=(Snow>.001))Cloud->SetVisibility(Snow>.001);
    for (int I=0;I<12;++I) {
        const double Side=(I%6)<3?-1.:1.;
        Place(AlpTag(TEXT("Ice"),I),FVector(0,Side*50.*Rescue.Opening(I/6),0));
    }
    for(int Lane=0;Lane<2;++Lane) {
        const bool Used=Rescue.ProppedLane==Lane;
        const double Lift=Used?DASummit::Ease((Rescue.Time-Rescue.BleedAt+10.)/.30):0.;
        const double Grip=Lift*Rescue.Stay(Lane)/2.32;
        for(int Side=0;Side<2;++Side) {
            // Telescoping steel halves track both moving ice faces.
            const double Sign=Side?1.:-1.;
            const double Wall=50.*Rescue.Opening(Lane);
            const double Reach=FMath::Max(1.,(Wall+22.)*Lift);
            const double Position=Sign*(Wall+9.-.5*Reach);
            const bool Visible=Grip>.002 && Wall>6.;
            const int Index=Lane*2+Side;
            const FName Barrel=AlpTag(TEXT("Piston"),Index);
            Place(Barrel,FVector(0,Position,0),Visible,false);
            if(Visible)if(auto* Cylinder=Landmark(Barrel)) {
                auto Scale=Cylinder->GetActorScale3D();
                if(FMath::Abs(Scale.Z-Reach*.01)>.0001) {
                    Scale.Z=Reach*.01;
                    Cylinder->SetActorScale3D(Scale);
                }
            }
            Place(AlpTag(TEXT("Pad"),Index),FVector(0,Sign*(Wall+5.),0),Visible,false);
            Place(AlpTag(TEXT("Gland"),Index),FVector(0,Sign*(Wall-5.),0),Visible,false);
            if(!Side)Place(AlpTag(TEXT("Seal"),Lane),FVector(0,Reach-Wall-12.,0),Visible,false);
        }
        Place(AlpTag(TEXT("Flag"),Lane),FVector(0,0,47.*Grip),true,false);
        const FName Handle=AlpTag(TEXT("Jack"),Lane);
        if(auto* Wheel=Landmark(Handle)) {
            auto Turn=ErgParts.FindChecked(Handle).Rest.Rotator();
            Turn.Roll+=Lift*127.;
            if(!Turn.Equals(Wheel->GetActorRotation(),.01))Wheel->SetActorRotation(Turn);
        }
    }
    if (Hunter)Hunter->SetActorHiddenInGame(!(Rescue.Disturbed && Rescue.Occupied));
    const double Mist=FMath::Max(.64*Snow,DASummit::Ease((Rescue.Time-42.)/97.)*(.14+.21*DASummit::Gust(Rescue.Time*.19)));
    if (FMath::Abs(Mist-LastMist)>.001) {
        LastMist=Mist;
        if (SkyTime)SkyTime->SetScalarParameterValue(TEXT("Squall"),Mist);
        if (auto* Fog=Cast<AExponentialHeightFog>(Landmark(TEXT("AlpFog"))))
            Fog->GetComponent()->SetFogDensity(DAFilm::Get(DAFilm::Slot::Day).Density+.046*Mist);
        if (auto* Sun=Landmark(TEXT("AlpSun")))
            if (auto* Light=Sun->FindComponentByClass<UDirectionalLightComponent>())
                Light->SetIntensity(53.*(1.-.61*Mist));
    }
}

void ADADesk::SnowHound(float Dt) {
    if (!Hunter || !Hunter->Ready() || !Rescue.HoundAwake()) {
        SnowDog.Pursuit=SnowDog.Seen=false;
        SnowDog.Trail.Reset();
        return;
    }
    const FVector Head=SnowDog.Feet+FVector(0,0,57);
    const auto Forward=FRotator(0,SnowDog.Angle,0).Vector();
    double Best=DBL_MAX;
    bool Seen=false,Audible=false;
    FVector Here=FVector::ZeroVector;
    ADADesk* Victim=nullptr;
    for(auto* Reader:LivingReaders()) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Chest=Agent->GetActorLocation();
        const auto Eyes=Reader==this?Agent->Eye->GetComponentLocation():Chest+FVector(0,0,Agent->bIsCrouched?47:70);
        const FVector Difference=Chest-SnowDog.Feet;
        const double Range=Difference.Size2D();
        const FCollisionQueryParams Test(NAME_None,true,Agent);
        auto Open=[&](const FVector& End) {return !GetWorld()->LineTraceTestByChannel(Head,End,ECC_Visibility,Test);};
        const bool Visible=Range<1820. && Forward.Dot(Difference.GetSafeNormal2D())>.24 &&
            (Open(Chest+FVector(0,0,19)) || Open(Eyes));
        const bool Lit=InCrew()?bool(Agent->Wear&8):Agent->Lit();
        const bool Flash=Lit && !Reader->PreviousBeam && (!InCrew() || GetWorld()->GetTimeSeconds()-Reader->FlashTime<.18);
        Reader->PreviousBeam=Lit;
        const FVector Beam=InCrew()?Reader->LampDirection:Agent->Eye->GetForwardVector();
        // Two distinct switches may come from two climbers. Changing target
        // or keeping a light on must never create another flash.
        if (Rescue.Time>=RetreatUntil && Flash && Visible && Range<1350. &&
            (Head-Eyes).GetSafeNormal().Dot(Beam)>.963 && Open(Eyes)) {
            if (Rescue.Time<BeamUntil) {
                RetreatUntil=Rescue.Time+4.;
                BeamUntil=-1.;
                SnowDog.Seen=SnowDog.Pursuit=false;
                SnowDog.Trail.Reset();
                const auto Away=(SnowDog.Feet-Chest).GetSafeNormal2D();
                for (double Offset:{0.,-42.,42.,-83.,83.}) {
                    const auto Target=SnowDog.Feet+Away.RotateAngleAxis(Offset,FVector::UpVector)*1320.;
                    if (TraceWadi(SnowDog.Feet,Target,SnowDog.Trail))break;
                }
                JourneySound(TEXT("HoundSnarl"),Head,.68f);
            } else BeamUntil=Rescue.Time+4.5;
        }
        const bool Heard=Agent->GetVelocity().Size2D()>332. && Agent->GetCharacterMovement()->IsMovingOnGround() &&
            Range<1150. && (Range<580. || Open(Chest));
        if(!Visible && !Heard)continue;
        const double Score=Range+(Visible?0.:2000.);
        if(Score>=Best)continue;
        Best=Score;Seen=Visible;Audible=Heard;Here=Chest;
        Victim=Visible && Range<109. && FMath::Abs(Difference.Z-91.)<103. && Open(Chest)?Reader:nullptr;
    }
    const bool Retreat=Rescue.Time<RetreatUntil;
    if (!Retreat) {
        if (Seen || Audible) {
            if (!SnowDog.Pursuit || (Seen && !SnowDog.Seen))SnowDog.NextPath=0.;
            SnowDog.Pursuit=true;
            SnowDog.Last=Here;
            SnowDog.Search=4.;
            if (Victim) {
                SummitNotice(SnowEvent::Attack,Victim);
                return;
            }
        }
        SnowDog.Seen=Seen;
        if (SnowDog.Pursuit && Rescue.Time>=SnowDog.NextCry) {
            JourneySound(TEXT("HoundSnarl"),Head,.81f);
            SnowDog.NextCry=Rescue.Time+2.98;
        }
        const bool Search=SnowDog.Pursuit && !Seen && !Audible && (FVector::Dist2D(SnowDog.Last,SnowDog.Feet)<103. ||
            (SnowDog.Trail.IsEmpty() && SnowDog.NextPath>Rescue.Time));
        if (Search) {
            SnowDog.Trail.Reset();
            SnowDog.Angle+=Dt*73.*FMath::Sin(Rescue.Time*2.8);
            SnowDog.Search-=Dt;
            if (SnowDog.Search<=0.) {SnowDog.Pursuit=false;SnowDog.NextPath=0.;}
        } else if (Rescue.Time>=SnowDog.NextPath) {
            auto Goal=SnowDog.Pursuit?SnowDog.Last:SnowDog.Home;
            if (!SnowDog.Pursuit && FVector::Dist2D(SnowDog.Feet,Goal)<190.)
                Goal+=FVector(479.*FMath::Cos(.52*Rescue.Time),-397.,0.);
            TraceWadi(SnowDog.Feet,Goal,SnowDog.Trail);
            SnowDog.NextPath=Rescue.Time+(SnowDog.Trail.IsEmpty()?.54:SnowDog.Pursuit?.21:1.7);
        }
    }
    double Budget=Dt*(Retreat?516.:SnowDog.Pursuit?439.:117.);
    const double Distance=Budget;
    while (Budget>.01 && !SnowDog.Trail.IsEmpty()) {
        const auto Delta=SnowDog.Trail[0]-SnowDog.Feet;
        if (Delta.SizeSquared2D()<.25) {SnowDog.Trail.RemoveAt(0,1,EAllowShrinking::No);continue;}
        const double Step=FMath::Min3(Budget,17.,Delta.Size2D());
        auto Next=SnowDog.Feet+Delta.GetSafeNormal2D()*Step;
        if (!DuneHeight(Next) || !SandEdge(SnowDog.Feet,Next)) {SnowDog.Trail.Reset();break;}
        SnowDog.Feet=Next;
        SnowDog.Angle=FMath::FixedTurn(SnowDog.Angle,Delta.Rotation().Yaw,Step*(Retreat?1.35:SnowDog.Pursuit?.94:1.7));
        Budget-=Step;
    }
    // The guide's animation emits paw sounds on the actual half-strides.
    // Sample a body length along the slope, independent of the frame rate.
    FVector Nose=SnowDog.Feet+FRotator(0,SnowDog.Angle,0).Vector()*91.;
    const double Pitch=Distance>Budget && DuneHeight(Nose)?FMath::Clamp((Nose-SnowDog.Feet).Rotation().Pitch,-27.,27.):0.;
    SnowDog.Rise=FMath::FInterpTo(SnowDog.Rise,Pitch,Dt,7.f);
    Hunter->ClimbTo(SnowDog.Feet,FRotator(SnowDog.Rise,SnowDog.Angle,0),Dt);
}

void ADADesk::TickSummit(float Dt) {
    if (!GetPawn() || (!InCrew() && Caught()) || Dt<=0.f || Rescue.At==SnowStage::End)return;
    const auto Team=LivingReaders();
    if (Rescue.Aiming) {
        auto* Operator=DishHand.Get();
        if (!Operator || !Team.Contains(Operator) || !Operator->CanHoldEquipment() ||
            DASummit::Distance(Climber(Operator).Feet,{201.31,15.68})>3.7) {
            Rescue.Aiming=false;
            DishHand.Reset();
            if(Operator && Team.Contains(Operator))SummitNotice(SnowEvent::Lost,Operator);
        } else Rescue.DishYaw=FRotator::NormalizeAxis(Operator->GetControlRotation().Yaw-DialStart);
    }
    const int Before=DASummit::Phase(Rescue.Time);
    const double Pressure=Rescue.BleedAt-Rescue.Time;
    const bool Frozen=Rescue.Weather(Dt);
    if(Rescue.ProppedLane>=0 && Pressure>2. && Pressure-Dt<=2.)
        JourneySound(TEXT("BleedHiss"),FVector(15610,DASummit::LaneY(Rescue.ProppedLane)*100.,3610.),.98f);
    bool Supported=false;
    TArray<DASummit::Walker,TInlineAllocator<4>> Walkers;
    for(auto* Reader:Team) {
        const auto W=Climber(Reader);
        Walkers.Add(W);
        const bool Brace=Rescue.At>=SnowStage::Crossing && !W.Airborne && W.Height>14. &&
            W.Height<17.7 && DASummit::Brace(W.Feet,W.Low);
        if(Brace && !Reader->Belaying && InCrew())Reader->ClientInfo(TEXT("绳子拉紧了。等队友过桥再松手。"),2.5f);
        Reader->Belaying=Brace;
        Supported|=Brace;
    }
    for(int I=0;I<Team.Num();++I) {
        auto* Reader=Team[I];
        auto& W=Walkers[I];
        W.Braced=Supported && !Reader->Belaying;
        const auto What=Rescue.Assess(Dt,W,Reader->Rescue);
        if (What==SnowEvent::None && !Rescue.HoundAwake() && Rescue.At!=SnowStage::Slide) {
            if (W.Feet.X>143. && Rescue.At==SnowStage::CampTwo && !Reader->Rescue.MissedCard) {
                Reader->Rescue.MissedCard=true;
                Reader->ClientInfo(TEXT("没记下搜救队的频道。队员卡在红帐篷外，紧挨着背包。"),5.f);
            } else if (W.Feet.X>215. && Rescue.At==SnowStage::Relay && !Reader->Rescue.MissedCall) {
                Reader->Rescue.MissedCall=true;
                SummitNotice(SnowEvent::Hint,Reader);
            } else if (Before!=DASummit::Phase(Rescue.Time)) {
                Reader->ClientInfo(FString::Printf(TEXT("温度计降到了 %d °C。"),DASummit::Temperature(Rescue.Time)),3.f);
            }
        }
        if (What==SnowEvent::Bark) {
            SnowDog.NextCry=Rescue.Time+1.94;
            SnowDog.Last=Reader->GetPawn()->GetActorLocation();
            SnowDog.Pursuit=true;
            SnowDog.Search=4.;
            for(auto* Member:Team) {
                const auto* Who=CastChecked<ADAOperator>(Member->GetPawn());
                Member->PreviousBeam=InCrew()?bool(Who->Wear&8):Who->Lit();
            }
        }
        if(What!=SnowEvent::None)SummitNotice(What,Reader);
        if ((!InCrew() && Caught()) || Rescue.At==SnowStage::End)return;
    }
    if(Rescue.Settle())SummitNotice(SnowEvent::Clear);
    if(Frozen)SummitNotice(SnowEvent::Frozen);
    SnowHound(Dt);
    SummitAmbience();
}

void ADADesk::SummitAmbience() {
    const auto Here=GetPawn()->GetActorLocation();
    const auto W=Climber();
    if (Rescue.Time>=NextGust && (!IsValid(DesertWind) || !DesertWind->IsPlaying())) {
        DesertWind=UGameplayStatics::SpawnSound2D(this,BayClips.FindRef(TEXT("Wind")),.13f);
        NextGust=Rescue.Time+.5;
    }
    if (IsValid(DesertWind))DesertWind->SetVolumeMultiplier(.12f+.17f*DASummit::Gust(Rescue.Time)+
        (Rescue.At==SnowStage::Slide?.39f:0.f));
    if (Rescue.Time>=NextPulse) {
        if (Rescue.At==SnowStage::Search) {
            const double Strength=Rescue.Signal(W.Feet);
            BaySound(TEXT("Static"),Here,.052+.23*Strength);
            NextPulse=Rescue.Time+1.83-1.29*Strength;
        } else if (HoldingDish()) {
            BaySound(TEXT("Static"),Here,.25-.22*Rescue.Reception());
            NextPulse=Rescue.Time+.87;
        } else if (W.Feet.X>143. && W.Feet.X<171.) {
            const int Lane=W.Feet.Y>-8.;
            BaySound(TEXT("IceStep3"),FVector(15610,DASummit::LaneY(Lane)*100.,3491.),.79f);
            NextPulse=Rescue.Time+1.62;
        }
    }
    PoseSummit();
}

void ADADesk::ResetSummit() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Rescue.Recover();
    const FVector Camps[]={{88,0,0},{5190,789,0},{7820,550,0},{11631,309,0},{17411,-230,0}};
    auto Here=Camps[Rescue.Checkpoint()];
    DuneHeight(Here);
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(Here+FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()+5.),
        false,nullptr,ETeleportType::TeleportPhysics);
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Agent->GetCharacterMovement()->bForceNextFloorCheck=true;
    Agent->Stamina=1.f;
    RetryAt=0;
    SnowDog.Pursuit=SnowDog.Seen=false;
    SnowDog.Trail.Reset();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.38f,FLinearColor::Black,true,false);
    PoseSummit();
    SummitNotice(SnowEvent::Hint);
}

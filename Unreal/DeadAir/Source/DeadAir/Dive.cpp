#include "DAStation.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/SkeletalMesh.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using DiveResult=DADive::Result;
FName DiveTag(const AActor* A) {return A && !A->Tags.IsEmpty()?A->Tags[0]:NAME_None;}
const FVector LampBase(7.47,6.13,-49.1);
const FVector Snare(-12.,-6.,-63.);
const FVector ValveBank(17.,9.,-40.);
FVector BuoyCord(int Cable,double Z) {
    const auto Site=DADive::Guide::At(Cable,Z);
    return {Site.X,Site.Y,Site.Z};
}
FQuat RoomAxis(double Fraction) {return FRotator(-90.*Fraction,0.,0.).Quaternion();}
}

void ADADesk::PlaceDiveEye() {
    if (auto* Agent=Cast<ADAOperator>(GetPawn()))
        Agent->Eye->SetWorldLocationAndRotation(Agent->GetActorLocation(),RoomAxis(Dive.Tilt())*GetControlRotation().Quaternion());
}

void ADADesk::StartDive() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(InCrew()) {
        if(HasAuthority() && Agent)DiverSpawn();
    } else {
        check(Agent);
        Agent->GetCharacterMovement()->DisableMovement();
        Agent->bUseControllerRotationYaw=false;
        Agent->Eye->bUsePawnControlRotation=false;
        Agent->GetCapsuleComponent()->SetCapsuleSize(32,34);
        Agent->SetActorLocation(FVector(0,8,1112));
        SetControlRotation(FRotator(-8.,0.,0.));
    }
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;
    Att.AttenuationShapeExtents.X=235.f;
    Att.FalloffDistance=3840.f;
    Att.bEnableOcclusion=true;
    Att.OcclusionLowPassFilterFrequency=1250.f;
    Att.OcclusionVolumeAttenuation=.56f;
    for (const auto Cue:{TEXT("Surf"),TEXT("Puddle"),TEXT("Runoff"),TEXT("Chain"),TEXT("Crank"),TEXT("Bell"),
            TEXT("Snap"),TEXT("Sluice"),TEXT("OakStep1"),TEXT("OakStep2"),TEXT("BleedHiss"),TEXT("OakCreak"),
            TEXT("Rasp"),TEXT("ClumpThroat"),TEXT("ClumpHit"),TEXT("DullerBreath"),TEXT("DullerCry")}) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        FName Id=DiveTag(*It);
        if (It->IsA<AExponentialHeightFog>())Id=TEXT("DiveFog");
        if (It->IsA<APostProcessVolume>())Id=TEXT("DiveGrade");
        if (Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Dive")))continue;
        ErgParts.Add(Id,{*It,It->GetActorTransform()});
        // Separate the warm pendant from the cool, broad window return.
        // Keep the low spill on the floor instead of flooding the doorway.
        if (auto* Light=It->FindComponentByClass<UPointLightComponent>()) {
            if(Id==TEXT("DivePendant")) {
                Light->SetIntensity(725.f);
                Light->SetSourceRadius(16.f);
                Light->SetAttenuationRadius(526.f);
            } else if(Id==TEXT("DiveSash")) {
                Light->SetIntensity(1270.f);
                Light->SetSourceRadius(28.f);
                Light->SetSourceLength(72.f);
            } else if(Id==TEXT("DiveTube")) {
                Light->SetIntensity(448.f);
                Light->SetSourceRadius(8.f);
                Light->SetSourceLength(88.f);
            } else if(Id==TEXT("DiveSide")) {
                Light->SetCastShadows(true);
                Light->SetSourceRadius(9.f);
                Light->SetAttenuationRadius(344.f);
            }
        }
        if (Id==TEXT("DiveWater"))
            OceanSkin=It->FindComponentByClass<UStaticMeshComponent>()->CreateDynamicMaterialInstance(0);
    }
    auto* Host=GetWorld()->SpawnActor<AActor>();
    auto* Root=NewObject<USceneComponent>(Host);
    Host->SetRootComponent(Root);
    Root->RegisterComponent();
    auto Creature=[&](const FString& Name)->USkeletalMeshComponent* {
        const FString Path=TEXT("/Game/Imported/Creatures/")+Name+TEXT("/")+Name+TEXT("/SkeletalMeshes/")+Name;
        auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Path+TEXT(".")+Name));
        auto* Take=LoadObject<UAnimSequence>(nullptr,*(Path+TEXT("_Anim.")+Name+TEXT("_Anim")));
        if (!Skin || !Take || Take->GetSkeleton()!=Skin->GetSkeleton()) {
            UE_LOG(LogTemp,Error,TEXT("Missing swimming performance for %s"),*Name);return nullptr;
        }
        auto* Body=NewObject<USkeletalMeshComponent>(Host);
        Body->SetupAttachment(Root);
        Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Body->SetGenerateOverlapEvents(false);
        Body->SetSkeletalMesh(Skin);
        Body->SetBoundsScale(1.43f);
        Body->RegisterComponent();
        Body->PlayAnimation(Take,false);
        Body->SetPlayRate(0);
        Body->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
        return Body;
    };
    SpearBody=Creature(TEXT("Spearfisher"));
    DarkBody=Creature(TEXT("Agnathan"));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait && Agent) {
        Dive.Time=12.7;
        auto View=[&](FVector From,FVector To) {
            Agent->SetActorLocation(From*100.);
            SetControlRotation(RoomAxis(Dive.Tilt()).UnrotateVector(To-From).Rotation());
        };
        if (Shot!=TEXT("SideRoom")){Dive.Tied=Dive.Open=true;Dive.Fall=3.;}
        if (Shot!=TEXT("Sill") && Shot!=TEXT("SideRoom"))Dive.Where=DADive::Stage::Ocean;
        if (Shot==TEXT("Sill"))View({.13,-.39,6.15},{1.26,.65,1.2});
        if (Shot==TEXT("Flotsam"))View({10.,-5.,1.38},{19.,-12.,2.26});
        if (Shot==TEXT("SoundLine"))View({39.,8.5,1.13},{32.,1.,.75});
        if (Shot==TEXT("Tiny")) {
            DiverFish={29.,6.,-7.};DiverFace=FRotator(4.,-143.,0.);
            Dive.Track=1.;View({25.8,3.1,-7.61},DiverFish);
        }
        if (Shot==TEXT("Handline")) {
            Dive.Grip=1;
            auto Tie=BuoyCord(1,-14.);
            View(Tie+FVector(-.76,-.32,.0),Tie+FVector(.04,.09,-.26));
        }
        if (Shot==TEXT("TwoLeads"))View({29.,1.,-10.4},{35.,6.,-18.8});
        if (Shot==TEXT("Wreck"))View({29.,1.,-16.2},{41.,9.,-23.6});
        if (Shot==TEXT("DepthBell")) {
            Dive.Clear=true;View({10.6,11.2,-47.5},{5.85,4.76,-50.1});
        }
        if (Shot==TEXT("DiveTeam")) {
            Dive.Clear=true;
            View({11.82,8.14,-47.39},{8.23,8.12,-48.2});
            auto* Buddy=GetWorld()->SpawnActor<ADAOperator>(FVector(887,829,-4785),FRotator::ZeroRotator);
            if(Buddy) {
                Buddy->GetCharacterMovement()->DisableMovement();
                Buddy->SetActorEnableCollision(false);
                Buddy->Eye->bUsePawnControlRotation=false;
                Buddy->DivePose=(1u<<24)|(1u<<25)|FRotator::CompressAxisToByte(-127.)|
                    (uint32(FRotator::CompressAxisToByte(-16.))<<8);
                Buddy->Wear=9;
                Buddy->StandIn();
            }
        }
        if (Shot==TEXT("LongJaw")) {
            DarkFish={-5.,2.,-55.};DarkFace=FRotator(5.,-12.,0.);
            View({2.4,6.,-55.5},DarkFish+FVector(-1.7,0.,-.51));
        }
        if (Shot==TEXT("IntoChalk")) {Dive.Torn=true;View({-9.,-4.7,-62.3},{-17.,-6.,-63.8});}
    }
#endif
    if(Agent) {PlaceDiveEye();PoseDive();}
}

FString ADADesk::DiveDial() const {
    if (!Dive.Swimming())return {};
    const double Z=GetPawn()->GetActorLocation().Z*.01;
    if (Z>-.18 && Dive.Breath>=95.)return {};
    return FString::Printf(TEXT("%02.0f m    %.0f bar"),FMath::Max(0.,-Z),Dive.Breath*2.08);
}
int ADADesk::DiveCord(FVector Forward) const {
    using G=DADive::Guide;
    if(!GetPawn() || !Dive.Swimming() || Dive.Aiming || Dive.Done)return 0;
    const FVector Eye=GetPawn()->GetActorLocation()*.01;
    if(!G::Within(Eye.Z) || Eye.X<20. || Eye.X>37.)return 0;
    const FVector Palm=Eye+Forward.GetSafeNormal()*1.38;
    double Shortest=.148;
    int Found=0;
    for(int Cable:{1,2}) {
        if(FVector::Dist2D(Eye,BuoyCord(Cable,Eye.Z))>1.61)continue;
        FVector A=BuoyCord(Cable,Eye.Z+1.6);
        for(int I=0;I<16;++I) {
            const auto B=BuoyCord(Cable,Eye.Z+1.4-.2*I);
            FVector Sight,Touch;
            FMath::SegmentDistToSegmentSafe(Eye,Palm,A,B,Sight,Touch);
            A=B;
            const double Miss=FVector::Dist(Sight,Touch);
            if(Miss>=Shortest || FVector::DotProduct(Forward,Touch-Eye)<=.015)continue;
            if(GetWorld()->LineTraceTestByChannel(Eye*100.,Touch*100.,ECC_Visibility,
                FCollisionQueryParams(NAME_None,true,GetPawn())))continue;
            Found=Cable;Shortest=Miss;
        }
    }
    return Found;
}

const TCHAR* ADADesk::DivePrompt(const AActor* Target) const {
    if (!InDive || Dive.Moving() || Dive.Done)return nullptr;
    if (Dive.Aiming)return TEXT("放出诱灯");
    if (InCrew() && LowPartner(GetControlRotation().Vector()))return TEXT("给队友分气");
    if (Dive.Grip)return TEXT("松开潜绳");
    const FName Id=DiveTag(Target);
    if (Id==TEXT("DiveReel") && !Dive.Tied)return TEXT("系好安全绳");
    if ((Id==TEXT("DiveDoor") || Id==TEXT("DiveRight")) && !Dive.Open)return TEXT("推开门");
    if (Id==TEXT("DiveGrip") && Dive.Ready() && !Dive.Swimming())return TEXT("沿绳下水");
    if (Id==TEXT("DiveFoot") && Dive.Swimming())return TEXT("爬回客厅");
    if (Id==TEXT("DiveSpear") && !Dive.Spear && !HasHarpoon && !Dive.Clear)return TEXT("拿鱼叉");
    if (Id==TEXT("DiveGong") && Dive.Echo<=0.)return TEXT("敲响铜管");
    if (Id==TEXT("DiveWinch") && !Dive.Clear)return Dive.Spear&&!Dive.Loose?TEXT("割开渔网"):TEXT("收起绞索");
    if (Id==TEXT("DiveAir") && Dive.Winded<=0.)return TEXT("接上备用气瓶");
    if (Id==TEXT("DiveAim") && !Dive.Set && !Dive.Torn && !AimOccupied)return TEXT("转动探灯");
    if (Dive.Spear && Dive.Track>0.) {
        const FVector Ray=DiverFish-GetPawn()->GetActorLocation()*.01;
        if (Dive.CanStrike(Ray.Size(),FVector::DotProduct(GetControlRotation().Vector(),Ray.GetSafeNormal())))
            return TEXT("用鱼叉敲气瓶");
    }
    return DiveCord(GetControlRotation().Vector())?TEXT("抓住潜绳"):nullptr;
}

void ADADesk::UseDive(AActor* Target) {
    if (!DivePrompt(Target))return;
    const FName Id=DiveTag(Target);
    if (Dive.Grip)DiveEvent(Dive.Hand(0,0.));
    else if (Dive.Aiming) {
        const FVector Forward=GetControlRotation().Vector();
        const FVector Start=LampBase+Forward*1.6;
        const FVector End=LampBase+Forward*18.;
        FHitResult Hit;
        const bool Blocked=GetWorld()->LineTraceSingleByChannel(Hit,Start*100.,End*100.,ECC_Visibility,
            FCollisionQueryParams(NAME_None,true,GetPawn()));
        GlowEnd=Blocked?Hit.ImpactPoint*.01-Forward*.58:End;
        const bool Good=FVector::Dist(GlowEnd,LampBase)>10. && FVector::Dist(GlowEnd,Snare)>26. &&
                        GlowEnd.Z< -39. && GlowEnd.Z> -65.;
        DiveEvent(Dive.Throw(Good));
    } else if (Id==TEXT("DiveReel"))DiveEvent(Dive.Tie());
    else if (Id==TEXT("DiveDoor") || Id==TEXT("DiveRight"))DiveEvent(Dive.Door());
    else if (Id==TEXT("DiveGrip") || Id==TEXT("DiveFoot")) {
        DiveFrom=GetPawn()->GetActorLocation()*.01;DiveEvent(Dive.Rope());
    } else if (Id==TEXT("DiveSpear"))DiveEvent(Dive.Salvage());
    else if (Id==TEXT("DiveGong"))DiveEvent(Dive.Sound());
    else if (Id==TEXT("DiveWinch"))DiveEvent(Dive.Winch());
    else if (Id==TEXT("DiveAir"))DiveEvent(Dive.Bottle());
    else if (Id==TEXT("DiveAim"))DiveEvent(Dive.Project());
    else {
        const FVector Ray=DiverFish-GetPawn()->GetActorLocation()*.01;
        const auto Dot=FVector::DotProduct(GetControlRotation().Vector(),Ray.GetSafeNormal());
        if(Dive.CanStrike(Ray.Size(),Dot))DiveEvent(Dive.Strike(Ray.Size(),Dot));
        else DiveEvent(Dive.Hand(DiveCord(GetControlRotation().Vector()),GetPawn()->GetActorLocation().Z*.01));
    }
    PoseDive();
}

void ADADesk::DiveEvent(DiveResult Value,ADADesk* Reader) {
    using R=DiveResult;
    if(Value==R::None)return;
    if(!Reader)Reader=this;
    auto Tell=[&](const FString& Message,float Duration=3.f) {
        const bool SharedCue=Value==R::Rig || Value==R::Ring || Value==R::Freed || Value==R::Quiet ||
            Value==R::Cast || Value==R::Strike || Value==R::Miss;
        if(!InCrew())Say(Message,Duration);
        else if(SharedCue)Announce(Message,Duration);
        else Reader->ClientInfo(Message,Duration);
    };
    auto Play=[&](FName Cue,FName Id,float Gain=1.f) {
        const auto* Source=Landmark(Id);
        JourneySound(Cue,Source?Source->GetActorLocation():Reader->GetPawn()->GetActorLocation(),Gain);
    };
    switch (Value) {
    case R::Rig:Play(TEXT("Crank"),TEXT("DiveReel"));Tell(TEXT("绳子系牢了。"),2.f);break;
    case R::Slip:Tell(TEXT("门外没地板。茶几上有卷绳子。"));break;
    case R::Unlatch:Play(TEXT("OakCreak"),TEXT("DiveDoor"));break;
    case R::Up:
    case R::Down:Play(TEXT("Chain"),TEXT("DiveGrip"));break;
    case R::Water:
        Play(TEXT("Puddle"),TEXT("DiveFoot"));
        if(!InCrew() || Reader==this)Tell(Binding(TEXT("Jump")).GetDisplayName().ToString()+TEXT(" 上浮    ")+
            Binding(TEXT("Duck")).GetDisplayName().ToString()+TEXT(" 下潜。浮标下面拴着东西。"),6.f);
        break;
    case R::Hold:Play(TEXT("Snap"),NAME_None,.43f);break;
    case R::Release:Play(TEXT("Rasp"),NAME_None,.31f);break;
    case R::Inside:Play(TEXT("OakStep1"),TEXT("DiveGrip"));break;
    case R::Barbed:Play(TEXT("Snap"),TEXT("DiveSpear"));Tell(TEXT("叉尖能割网。它追近了，就对着它敲气瓶。"),5.f);break;
    case R::Repel:Play(TEXT("Chain"),NAME_None);Play(TEXT("BleedHiss"),NAME_None);Tell(TEXT("它退了。气瓶漏了点气。"),2.f);break;
    case R::Ring:
        Play(TEXT("Bell"),TEXT("DiveGong"));
        if(FVector::Dist(DiverFish,FVector(33.,2.,0.))<23.)Reader->Dive.Tar=3.3;
        Tell(TEXT("铜管一响，它就退了。浮标底下的绳子松开了。"));break;
    case R::Snag:Play(TEXT("Chain"),TEXT("DiveWinch"));Tell(TEXT("渔网绷得太紧。去浮标上松绳，或找利器割开。"));break;
    case R::Quiet:
    case R::Freed:Play(Value==R::Quiet?TEXT("Snap"):TEXT("Crank"),TEXT("DiveWinch"));
        Tell(TEXT("绞索松了。下面那艘潜艇的灯亮了。"));break;
    case R::Refill:Play(TEXT("BleedHiss"),TEXT("DiveAir"));Tell(TEXT("气瓶充满。这里有备用呼吸器。"));break;
    case R::Empty:Tell(TEXT("灯线卡在沉船边的绞盘里。"));break;
    case R::Hook:Play(TEXT("Crank"),TEXT("DiveAim"));Tell(TEXT("把灯投向开阔的深水，离洞口远点。"),5.f);break;
    case R::LineShort:Tell(TEXT("这里绳子拉不直。朝深水里再放一次。"));break;
    case R::Cast:Play(TEXT("Chain"),TEXT("DiveAim"));Tell(TEXT("诱灯和网拴在一起。别站在绳子中间。"));break;
    case R::Strike:Play(TEXT("Snap"),TEXT("DiveFlash"));Play(TEXT("Sluice"),TEXT("DiveShelf"));
        Tell(TEXT("洞口的网被扯开了。跟着黄灯走。"),5.f);break;
    case R::Miss:Play(TEXT("Crank"),TEXT("DiveAim"));Tell(TEXT("线收回来了，换个方向。"));break;
    case R::Low:Play(TEXT("DullerBreath"),NAME_None,.62f);Tell(TEXT("气压快见底了。蓝灯旁有备用气瓶。"));break;
    case R::Drown:
    case R::Taken:
        if(InCrew()) {
            Play(Value==R::Drown?TEXT("DullerBreath"):TEXT("ClumpHit"),NAME_None);
            DieHere(CastChecked<ADAOperator>(Reader->GetPawn()));
            break;
        }
        if (Caught())break;
        RetryAt=GetWorld()->GetTimeSeconds()+1.85f;
        Play(Value==R::Drown?TEXT("DullerBreath"):TEXT("ClumpHit"),NAME_None);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.47f,FLinearColor::Black,true,true);break;
    case R::Escape:Play(TEXT("Runoff"),NAME_None);TravelTo(TEXT("/Game/Generated/L008"));break;
    default:break;
    }
}

void ADADesk::ResetDive() {
    Dive.Restart();
    RetryAt=0.;
    const FVector Respawn=Dive.Charged?FVector(16.,8.23,-39.18):FVector(0.,0.,.48);
    GetPawn()->SetActorLocation(Respawn*100.,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(Dive.Charged?FRotator(-38.,-156.,0.):FRotator(-6.,2.,0.));
    PlaceDiveEye();
    PoseDive();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.42f,FLinearColor::Black,true,false);
    Say(Dive.Charged?TEXT("回到蓝灯旁。") : TEXT("回到客厅下的绳子旁。"),2.7f);
}

void ADADesk::TickDive(float Dt) {
    const auto Axis=[&](FName A,FName B){return double(Held(A))-double(Held(B));};
    const FRotator Yaw(0.,GetControlRotation().Yaw,0.);
    FVector Wish=(Dive.Swimming()?GetControlRotation():Yaw).Vector()*Axis(TEXT("Forward"),TEXT("Back"))+
                 Yaw.RotateVector(FVector::RightVector)*Axis(TEXT("Right"),TEXT("Left"));
    if (Dive.Swimming())Wish.Z+=Axis(TEXT("Jump"),TEXT("Duck"));
    if (!Dive.Swimming())Wish=RoomAxis(1.).RotateVector(Wish);
    const int Count=FMath::Max(1,FMath::CeilToInt(Dt*60.f));
    for (int I=0;I<Count && Screen==Page::Play && !Caught();++I)
        Swim(Dt/Count,Wish.GetClampedToMaxSize(1.),Held(TEXT("Run")));
    PlaceDiveEye();
    PoseDive();
}

void ADADesk::Swim(double Dt,FVector Input,bool Boost) {
    if (Caught() || Dive.Done)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto Before=Agent->GetActorLocation()*.01;
    const bool Stroke=!Input.IsNearlyZero() && !Dive.Moving() && !Dive.Aiming;
    const bool Fast=Stroke && Boost && !Dive.Grip;
    const bool Sliding=Dive.Moving();
    const double Previous=Dive.Fall;
    const auto Result=Dive.Step(Dt,Before.Z,Fast);
    DiveEvent(Result);
    if (Caught())return;
    if (Previous<1.47 && Dive.Fall>=1.47)BaySound(TEXT("Puddle"),FVector(11,42,5));
    if(Sliding){DiveSlide();return;}
    if(Stroke || (Dive.Swimming() && !Dive.Grip && Before.Z< -8.6 && Before.Z> -19.4))
        DiveTravel(Dt,Input,Fast,Held(TEXT("Duck")));
    const FVector Here=Agent->GetActorLocation()*.01;
    const double Travelled=FVector::Dist(Here,Before);
    const bool Moving=Travelled>Dt*.07;
    if(Moving)DiveFootage(Travelled,Here);
    if(!Dive.Swimming())return;
    DiveHint(Here);
    HuntDive(Dt,Here,Moving && Fast,Moving && Stroke);
    if (!Caught() && Here.X< -17.25 && Here.X> -22. && FMath::Abs(Here.Y+6.)<1.62 &&
        Here.Z< -62.1 && Here.Z> -65.8)DiveEvent(Dive.Leave());
}

void ADADesk::DiveSlide() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const bool Down=Dive.Where==DADive::Stage::Descending || Dive.Swimming();
    const FVector End(0.,0.,Down?.48:5.83);
    Agent->SetActorLocation(FMath::Lerp(DiveFrom,End,Down?1.-Dive.Tilt():Dive.Tilt())*100.);
}

void ADADesk::DiveTravel(double Dt,FVector Input,bool Fast,bool Duck) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Before=Agent->GetActorLocation()*.01;
    const bool Ocean=Dive.Swimming();
    const double Speed=Ocean?(Fast?3.67:1.86)*(Dive.Tar>0.?.58:1.):(Fast?3.56:1.8);
    FVector To=Before+Input.GetClampedToMaxSize(1.)*Speed*Dt;
    if (Ocean && Dive.Grip) {
        // Keep the side the swimmer approached from. Pull on the line
        // without warping the capsule or rotating the player's camera.
        using G=DADive::Guide;
        const auto Tie=BuoyCord(Dive.Grip,Before.Z);
        auto Radius=Before-Tie;
        Radius.Z=0.;
        if(Radius.Size()>1.88 || !G::Within(Before.Z)) {Dive.Grip=0;return;}
        const auto Down=(BuoyCord(Dive.Grip,Before.Z-.08)-Tie).GetSafeNormal();
        double Pull=FMath::Clamp(-Input.Z,-1.,1.);
        if(FMath::Abs(Pull)<.12)Pull=FVector::DotProduct(Input,Down);
        if(FMath::Abs(Pull)<.08)return;
        const double Depth=FMath::Clamp(Before.Z+Down.Z*Pull*Dt*1.74*(Dive.Tar>0.?.58:1.),G::Bottom,G::Top);
        const double Length=Radius.Size();
        const auto Side=Length>.01?Radius/Length:FVector(-1.,0.,0.);
        To=BuoyCord(Dive.Grip,Depth)+Side*(Length+FMath::Clamp(.59-Length,-Dt*.84,Dt*.84));
    } else if (Ocean) {
        // The crown is a real sloped mesh. Blend eye height over the
        // lip so the swimmer can climb onto the washed-up furniture.
        const double R=FMath::Sqrt(FMath::Square((To.X-19.)*.84)+FMath::Square((To.Y+12.)*1.16));
        const double Bank=1.-FMath::SmoothStep(4.76,6.45,R);
        if (Before.Z>-.23 && Bank>0.)To.Z=FMath::Max(To.Z,.39+Bank*2.31);
        if (Before.Z>-.19 && Input.Z>=-.01)To.Z=FMath::Min(.48+Bank*2.31,To.Z+Dt*1.16);
        To.Z=FMath::Clamp(To.Z,-74.,.48+Bank*2.31);
        // A lateral surge crosses the suspended cable. The lee of the
        // bow is calm. At the cable the current reverses twice a cycle.
        To.Y+=Dt*Dive.Drift(To.X,To.Y,To.Z);
        if (!Dive.Torn && To.X< -11.6 && To.X> -12.42 && FMath::Abs(To.Y+6.)<3.36 &&
            To.Z< -60.1 && To.Z> -67.)To.X=Before.X;
    } else {
        To.Z=FMath::Clamp(To.Z,5.04,12.27);
        To.Y=FMath::Clamp(To.Y,-3.12,3.12);
        To.X=Duck?FMath::Max(-.42,Before.X-1.8*Dt):FMath::Min(0.,Before.X+1.8*Dt);
    }
    if(To.Equals(Before,1.e-8))return;
    FHitResult Hit;
    Agent->SetActorLocation(To*100.,true,&Hit);
    if (Hit.IsValidBlockingHit()) {
        const FVector Remaining=To*100.-Agent->GetActorLocation();
        Agent->AddActorWorldOffset(FVector::VectorPlaneProject(Remaining,Hit.Normal),true);
    }
    if(Dive.Grip && !DADive::Guide::Within(Agent->GetActorLocation().Z*.01))Dive.Grip=0;
}

void ADADesk::DiveFootage(double Travelled,FVector Here) {
    auto Cue=[&](FName Key,FVector At,float Gain) {
        if(InCrew())FloorDesk()->JourneySound(Key,At,Gain);
        else BaySound(Key,At,Gain);
    };
    if ((SeaStep+=Travelled)>(Dive.Swimming()?1.86:1.26)) {
        if (!Dive.Swimming() || Here.Z>1.3)
            Cue(FMath::Sin(Dive.Time*4.)<0.?TEXT("OakStep1"):TEXT("OakStep2"),Here*100.,.33f);
        else Cue(Here.Z<-.35?TEXT("Runoff"):TEXT("Puddle"),Here*100.,Here.Z<-.35?.18f:.47f);
        SeaStep=0.;
    }
}

void ADADesk::DiveHint(FVector Here) {
    if (!Dive.Swimming())return;
    if (!DiveAdvice && Here.Z< -4.) {
        DiveAdvice=true;Say(TEXT("抓着绳子潜，别踢水。它听得见。"),3.f);
    }
    if (!DeepAdvice && Here.Z< -35.) {
        DeepAdvice=true;Say(TEXT("深处那条长影，一直跟着灯光。"),4.f);
    }
    if (!BellAdvice && Here.Z< -45. && FVector::Dist(Here,LampBase)<6.) {
        BellAdvice=true;Say(TEXT("潜艇顶上有盏探灯，线一直通到洞口。"),4.f);
    }
}

void ADADesk::HuntDive(double Dt,FVector Here,bool Fast,bool Stroke) {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FCollisionQueryParams Params(NAME_None,true,Agent);
    auto Clear=[&](FVector A,FVector B) {
        return !GetWorld()->LineTraceTestByChannel(A*100.,B*100.,ECC_Visibility,Params);
    };
    auto Pursue=[&](FVector& At,FRotator& Face,FVector To,double Speed,double Radius) {
        const FVector Delta=To-At;
        if (Delta.SizeSquared()<.01)return;
        // Probe in front of the head. Slide along the reef when a turn would
        // put the head under the sea floor. No relocation to a hidden player.
        const FVector Path=Delta.GetClampedToMaxSize(Speed*Dt);
        FHitResult Hit;
        const auto Body=FCollisionShape::MakeSphere(float(Radius*100.));
        auto Blocked=[&](FVector Move) {
            return GetWorld()->SweepSingleByChannel(Hit,At*100.,(At+Move)*100.,FQuat::Identity,ECC_Visibility,Body,Params);
        };
        FVector Move=Path;
        if (Blocked(Path)) {
            const FVector Normal=Hit.Normal;
            const FVector Tangent=FVector::VectorPlaneProject(Path.GetSafeNormal(),Normal);
            // Along an overhang, bias away from the hit plane. An upward
            // bias alone would pin a hunter to the underside of the hull.
            FVector Across,Other;
            Normal.FindBestAxisVectors(Across,Other);
            bool Found=false;
            for (FVector Axis:{Tangent,Across,Other,-Across,-Other,Normal}) {
                if (Axis.IsNearlyZero())continue;
                Move=(Axis.GetSafeNormal()+Normal*.24).GetSafeNormal()*Path.Size();
                if (!Blocked(Move)) {Found=true;break;}
            }
            if (!Found)return;
        }
        Face=FMath::RInterpConstantTo(Face,Move.Rotation(),Dt,Radius<1.?168.:64.);
        At+=Move;
    };
    const double Time=Dive.Time;
    const bool Team=InCrew();
    const auto People=LivingReaders();
    ADADesk* SoundSource=nullptr;
    ADADesk* LightSource=nullptr;
    double BestSound=DBL_MAX,BestLight=DBL_MAX;
    auto Cry=[&](FName Name,FVector At,float Volume) {
        if(Team)JourneySound(Name,At,Volume);else BaySound(Name,At,Volume);
    };
    // One trajectory per animal. The shallow hunter follows the strongest
    // audible stroke. The deep hunter can pursue a different lit diver.
    for(auto* Peer:People) {
        auto& Body=Peer->Dive;
        if(!Body.Swimming() || Peer->AtAirPocket)continue;
        const auto* Person=CastChecked<ADAOperator>(Peer->GetPawn());
        const auto Spot=Team?Person->GetActorLocation()*.01:Here;
        const bool Loud=Team?Time-Peer->LastBoost<.14:Fast;
        const bool Kicking=Team?Time-Peer->LastStroke<.14:Stroke;
        const double Range=FVector::Dist(DiverFish,Spot);
        const double Weight=Range/(Loud?3.3:Kicking?1.:.23)-(FinTarget.Get()==Peer?.65:0.);
        if(Weight<BestSound && Body.Hears(Range,Loud,Kicking,Spot.Z) && Clear(DiverFish,Spot)) {
            BestSound=Weight;SoundSource=Peer;
        }
        const double Distance=FVector::Dist(DarkFish,Spot);
        const double Rank=Distance-(JawTarget.Get()==Peer?2.4:0.);
        if(Rank<BestLight && Body.Sees(Distance,Team?(Person->Wear&8)!=0:Person->Lit(),Spot.Z) && Clear(DarkFish,Spot)) {
            BestLight=Rank;LightSource=Peer;
        }
    }
    if(SoundSource) {
        if(!Dive.Track)Cry(TEXT("Rasp"),DiverFish*100.,.93f);
        Dive.Track=4.36;FinTarget=SoundSource;
        DiverLast=SoundSource->GetPawn()->GetActorLocation()*.01;
        DiverLast.Z=FMath::Min(-.87,DiverLast.Z);
    } else if(!Dive.Track)FinTarget.Reset();
    if(LightSource) {
        if(!Dive.Gleam)Cry(TEXT("DullerCry"),DarkFish*100.,.94f);
        Dive.Gleam=4.69;JawTarget=LightSource;
        DarkLast=LightSource->GetPawn()->GetActorLocation()*.01;
    } else if(!Dive.Gleam)JawTarget.Reset();
    const double Near=FVector::Dist(DiverFish,Team?DiverLast:Here);
    const bool Flee=Dive.Echo>0.;
    const FVector Patrol(23.+10.*FMath::Cos(Time*.123),9.+5.*FMath::Sin(Time*.123),-6.+3.*FMath::Cos(Time*.24));
    FVector Goal=Flee?FVector(46.,19.,-13.):Dive.Track>0.?DiverLast:Patrol;
    if (Dive.Track>0. && Dive.Track<3.6 && Near>2.)Goal+=FVector(1.8*FMath::Sin(Time),1.8*FMath::Cos(Time),0.);
    Pursue(DiverFish,DiverFace,Goal,Flee?5.45:Dive.Track>0.?3.26:1.47,.49);
    if (Dive.Track>0. && Time>NextFin) {
        Cry(TEXT("ClumpThroat"),DiverFish*100.,.67f);NextFin=Time+2.44;
    }
    const FVector Loop(-4.+12.3*FMath::Cos(Time*.095),9.+10.8*FMath::Sin(Time*.095),-55.+3.2*FMath::Sin(Time*.17));
    const FVector Chum=Dive.Set?FMath::Lerp(LampBase,GlowEnd,FMath::Clamp((19.-Dive.Lure)*.63,0.,1.)):LampBase;
    const FVector Target=Dive.Set?Chum:Dive.Cold>0.?FVector(7.,29.,-58.):Dive.Gleam>0.?DarkLast:Loop;
    Pursue(DarkFish,DarkFace,Target,Dive.Set?5.56:Dive.Gleam>0.?4.05:1.83,1.35);
    if (Dive.Set && Dive.Lure<17.4 && FVector::Dist(DarkFish,GlowEnd)<2.45) {
        const auto Result=Dive.Break();
        DiveEvent(Result);
    }
    for(auto* Peer:People) {
        auto& Body=Peer->Dive;
        if(!Body.Swimming() || Peer->AtAirPocket)continue;
        if(Peer!=this)Body.ReadSea(Dive);
        const auto Spot=Team?Peer->GetPawn()->GetActorLocation()*.01:Here;
        const bool Deep=Spot.Z< -34.;
        const FVector Head=Deep?DarkFish:DiverFish;
        const double Gap=FVector::Dist(Head,Spot);
        if(Deep && Gap<21. && Time>DiveCall) {
            Cry(TEXT("DullerBreath"),DarkFish*100.,.68f);DiveCall=Time+3.34;
        }
        const bool Closing=Deep?(Dive.Gleam>0. && Gap<2.5):(Dive.Track>0. && Gap<1.6 && Spot.Z<.88);
        const auto Result=Body.Contact(Dt,Gap,Closing && Clear(Head,Spot),Deep);
        if(Team) {
            if(Result==DiveResult::Taken)DiveEvent(Result,Peer);
        } else DiveEvent(Result);
    }
}

void ADADesk::PoseDive() {
    // A short wrapped loop follows the bent lead, including the other
    // divers seen through a teammate's camera. It cannot block a sight ray.
    int32 Shown=0;
    auto Wrap=[&](const ADAOperator* Owner,int Cable) {
        if(!Owner || Owner->Fallen || !Cable || Shown>=4)return;
        const double Z=Owner->GetActorLocation().Z*.01-.24;
        if(auto* Loop=Landmark(FName(*FString::Printf(TEXT("DiveLoop%d"),Shown++)))) {
            const auto Tie=BuoyCord(Cable,Z);
            const auto Along=(BuoyCord(Cable,Z+.1)-Tie).GetSafeNormal();
            Loop->SetActorLocationAndRotation(Tie*100.,FQuat::FindBetweenNormals(FVector::UpVector,Along));
            Loop->SetActorHiddenInGame(false);
        }
    };
    Wrap(Cast<ADAOperator>(GetPawn()),Dive.Grip);
    if(InCrew())for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
        if(*It!=GetPawn() && It->InSea())Wrap(*It,(It->DivePose>>29)&3u);
    for(;Shown<4;++Shown)if(auto* Loop=Landmark(FName(*FString::Printf(TEXT("DiveLoop%d"),Shown))))
        Loop->SetActorHiddenInGame(true);
    if (OceanSkin)OceanSkin->SetScalarParameterValue(TEXT("SurfTime"),Dive.Time);
    const double Z=(Fallen() && Observing.IsValid()?Observing->GetActorLocation():GetPawn()->GetActorLocation()).Z*.01;
    if (auto* Body=SpearBody.Get()) {
        const bool Strike=Dive.Track>0. && FVector::Dist(DiverFish,DiverLast)<2.4;
        Body->SetWorldLocationAndRotation((DiverFish-FVector(0.,0.,1.17))*100.,
            DiverFace.Quaternion()*FRotator(0.,-90.,0.).Quaternion());
        Body->SetPosition(Strike?4.2+FMath::Frac(Dive.Time*1.3):
            Dive.Echo>0. || Dive.Track>0.?3.1+FMath::Frac(Dive.Time*1.26):FMath::Fmod(Dive.Time*.81,3.),false);
    }
    // The two-sided ocean is opaque. Above the highest crest the
    // submerged 600k-triangle specimen cannot contribute to the image.
    if (auto* Body=DarkBody.Get();Body && Body->IsVisible()!=(Z<.38))Body->SetVisibility(Z<.38);
    if (auto* Body=DarkBody.Get();Body && Body->IsVisible()) {
        const FQuat Aim=DarkFace.Quaternion();
        Body->SetWorldLocationAndRotation((DarkFish-Aim.RotateVector(FVector(0.,0.,3.155)))*100.,
            Aim*FRotator(0.,90.,0.).Quaternion());
        Body->SetPosition(FMath::Fmod(Dive.Time,5.2),false);
    }
    auto Hide=[&](FName Id,bool Hidden,bool Solid=false) {
        if (auto* A=Landmark(Id)) {
            if (A->IsHidden()!=Hidden)A->SetActorHiddenInGame(Hidden);
            if (Solid && A->GetActorEnableCollision()==Hidden)A->SetActorEnableCollision(!Hidden);
        }
    };
    auto Light=[&](FName Id,bool On) {
        if (auto* A=Landmark(Id)) {
            auto* Lamp=A->FindComponentByClass<UPointLightComponent>();
            if (Lamp && Lamp->IsVisible()!=On)Lamp->SetVisibility(On);
        }
    };
    Hide(TEXT("DiveRope"),!Dive.Open);
    Hide(TEXT("DiveGrip"),!Dive.Ready(),true);
    Hide(TEXT("DiveFoot"),!Dive.Ready(),true);
    Hide(TEXT("DiveSpear"),Dive.Spear || HasHarpoon,true);
    if (Dive.Open) {
        auto Shift=[&](FName Id,FVector Offset,FRotator Spin) {
            if (auto* A=Landmark(Id)) {
                const auto& Base=ErgParts[Id].Rest;
                A->SetActorLocationAndRotation(Base.GetLocation()+Offset,Spin.Quaternion()*Base.GetRotation());
            }
        };
        const double Door=FMath::SmoothStep(0.,.57,Dive.Fall);
        Shift(TEXT("DiveDoor"),FVector(0.,-117.*Door,0.),FRotator::ZeroRotator);
        Shift(TEXT("DiveRight"),FVector(0.,117.*Door,0.),FRotator::ZeroRotator);
        const double Tip=FMath::SmoothStep(.38,1.46,Dive.Fall);
        Shift(TEXT("DiveChair"),FVector(106.*Tip,-118.*Tip,-563.*Tip+7.*Tip*FMath::Sin(Dive.Time)),
              FRotator(35.*Tip,16.*Tip,62.*Tip));
    }
    Light(TEXT("DiveBell"),Dive.Clear);
    Light(TEXT("DiveControl"),Dive.Clear);
    Hide(TEXT("DiveControlGlass"),!Dive.Clear);
    const bool Aimed=Dive.Aiming || (InCrew() && AimOccupied);
    Light(TEXT("DiveFlash"),Aimed || Dive.Set);
    Hide(TEXT("DiveBait"),!Aimed && !Dive.Set);
    if (Aimed || Dive.Set) {
        const FVector At=Aimed?LampBase+(Dive.Aiming?GetControlRotation().Vector():LureSight)*2.13:
            FMath::Lerp(LampBase,GlowEnd,FMath::Clamp((19.-Dive.Lure)*.63,0.,1.));
        for (const auto* Key:{TEXT("DiveBait"),TEXT("DiveFlash")})
            if (auto* A=Landmark(Key))A->SetActorLocation(At*100.);
    }
    if (Dive.Torn) {
        for (int I=0;I<25;++I) {
            const FName Id(*FString::Printf(TEXT("DiveNet%d"),I));
            if (auto* A=Landmark(Id);A && !A->IsHidden())A->SetActorHiddenInGame(true);
        }
    }
    const double Depth=FMath::Clamp(-Z,0.,75.);
    const double Water=FMath::SmoothStep(-.21,.44,-Z);
    const float Midnight=FMath::SmoothStep(21.,58.,Depth);
    const double Black=Dive.Tar>0.?FMath::SmoothStep(0.,1.74,Dive.Tar):0.;
    if (FMath::Abs(Z-LastDepth)<.018 && !Black)return;
    LastDepth=Black?100.:Z;
    if (auto* Mist=Cast<AExponentialHeightFog>(Landmark(TEXT("DiveFog")))) {
        auto* Fog=Mist->GetComponent();
        Fog->SetFogHeightFalloff(.013f);
        Fog->SetFogDensity(.023f+Water*(.114f+.066f*Midnight+Black*.31f));
        Fog->SetStartDistance(282.-Water*196.);
        Fog->SetFogMaxOpacity(.74+.213*Water);
        Fog->SetFogInscatteringColor(FMath::Lerp(FLinearColor(.35,.46,.51),
            FMath::Lerp(FLinearColor(.028,.147,.18),FLinearColor(.012,.047,.078),Midnight),float(Water)));
        Fog->SetVolumetricFogExtinctionScale(.91+Water*.67);
        Fog->SetVolumetricFogAlbedo(FColor(201-96*Water,216-28*Water,222-12*Water));
    }
    if (auto* Grade=Cast<APostProcessVolume>(Landmark(TEXT("DiveGrade")))) {
        auto& S=Grade->Settings;
        S.AmbientCubemapTint=FMath::Lerp(FLinearColor(.67,.83,1.),FLinearColor(.22,.54,.74),float(Water));
        S.AmbientCubemapIntensity=.52f-Water*(.18+.22*Midnight);
        S.bOverride_ColorGain=true;
        S.ColorGain=FVector4(1.-Water*(.29+.14*Midnight),1.-Water*.067,1.+Water*.06,1.);
    }
}

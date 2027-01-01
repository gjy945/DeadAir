#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Engine/StaticMesh.h"
#include "EngineUtils.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using GCall=DACanopy::Call;
using GStop=DACanopy::Landing;
FName BudId(const AActor* Part) {return Part && !Part->Tags.IsEmpty()?Part->Tags[0]:NAME_None;}
FName BudSide(const TCHAR* Base,int Side) {return FName(*(FString(Base)+(Side<0?TEXT("A"):TEXT("B"))));}
FName BudNum(const TCHAR* Base,int I) {return FName(*FString::Printf(TEXT("%s%d"),Base,I));}
FVector Rider(const DACanopy::Point& Pt) {return FVector(Pt.X,Pt.Y,Pt.Z+1.096)*100.;}
// Hang fittings on the actual moving deck. The rope, lantern and warm
// pool move as one, without adding another interactive or blocking shape.
void OutfitPannier(AActor* Deck) {
    if(!Deck)return;
    auto Lash=[&](const TCHAR* Asset,FVector Location,double Size,double Angle) {
        auto* Shape=LoadObject<UStaticMesh>(nullptr,Asset);
        if(!Shape)return;
        auto* Prop=NewObject<UStaticMeshComponent>(Deck);
        Prop->SetMobility(EComponentMobility::Movable);
        Prop->SetStaticMesh(Shape);Prop->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Prop->SetGenerateOverlapEvents(false);Prop->SetCanEverAffectNavigation(false);
        Prop->SetupAttachment(Deck->GetRootComponent());
        Prop->SetAbsolute(false,false,true);
        Prop->RegisterComponent();
        Location.Z-=Shape->GetBoundingBox().Min.Z*Size;
        Prop->SetWorldTransform(FTransform(FRotator(0,Angle,0),Location,FVector(Size)));
    };
    Lash(TEXT("/Game/Imported/Summit/StormLight/StormLight/StaticMeshes/StormLight.StormLight"),
        {1502.,-94.,114.},1.05,31.);
    Lash(TEXT("/Game/Imported/Tide/BoatLine/BoatLine/StaticMeshes/BoatLine.BoatLine"),
        {1320.,-78.,114.},1.21,-24.);
    auto* Glow=NewObject<UPointLightComponent>(Deck);
    Glow->SetMobility(EComponentMobility::Movable);
    Glow->SetupAttachment(Deck->GetRootComponent());
    Glow->SetAbsolute(false,false,true);
    Glow->SetIntensityUnits(ELightUnits::Lumens);
    Glow->SetIntensity(173.f);Glow->SetAttenuationRadius(526.f);Glow->SetSourceRadius(10.f);
    Glow->SetLightColor(FLinearColor(1.f,.51f,.208f));
    Glow->SetVolumetricScatteringIntensity(.38f);Glow->SetCastShadows(true);
    Glow->ComponentTags.Add(TEXT("BasketLantern"));
    Glow->RegisterComponent();Glow->SetWorldLocation({1493.,-85.,142.});
}

// Catch the upper landing through the holes between the trunks. The two
// shafts land at different heights and leave the rest of the crown in shade.
void SlantLight(AActor* Bank,FVector Source,FVector Target,float Lumens,float Outer) {
    if(!Bank)return;
    auto* Shaft=NewObject<USpotLightComponent>(Bank);
    Shaft->SetMobility(EComponentMobility::Movable);
    Shaft->SetupAttachment(Bank->GetRootComponent());
    Shaft->SetAbsolute(true,true,true);
    Shaft->SetWorldLocationAndRotation(Source,(Target-Source).Rotation());
    Shaft->SetIntensityUnits(ELightUnits::Lumens);Shaft->SetIntensity(Lumens);
    Shaft->SetUseTemperature(true);Shaft->SetTemperature(6450.f);
    Shaft->SetInnerConeAngle(Outer*.36f);Shaft->SetOuterConeAngle(Outer);
    Shaft->SetAttenuationRadius((Target-Source).Size()+1190.f);
    Shaft->SetSourceRadius(64.f);Shaft->SetVolumetricScatteringIntensity(1.14f);
    Shaft->SetCastShadows(true);Shaft->RegisterComponent();
}

}

void ADADesk::StartGrove() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Grove.Wet=FMath::RandBool()?1:-1;
    Grove.SpotY=-1.62*Grove.Wet;Grove.SpotZ=1.29;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;Att.AttenuationShapeExtents.X=249.f;Att.FalloffDistance=3860.f;
    Att.bEnableOcclusion=true;Att.OcclusionLowPassFilterFrequency=1540.f;Att.OcclusionVolumeAttenuation=.52f;
    for(const auto* Cue:{TEXT("HoundBark"),TEXT("HoundSnarl"),TEXT("Puddle"),TEXT("Boots"),TEXT("OakCreak"),
            TEXT("OakStep1"),TEXT("OakStep2"),TEXT("Frond1"),TEXT("Frond3"),TEXT("Static"),TEXT("DeckTape"),
            TEXT("Wings"),TEXT("Crank"),TEXT("Lament"),TEXT("PassengerClose"),TEXT("Chain"),TEXT("Drape"),
            TEXT("Sluice"),TEXT("Lift"),TEXT("Snap"),TEXT("Runoff"),TEXT("BleedHiss"),TEXT("GlassHit")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        const FName Id=BudId(*It);
        const auto Label=Id.ToString();
        if (!Label.StartsWith(TEXT("Bud")) && Id!=TEXT("Torch"))continue;
        ErgParts.Add(Id,FMovingPart{*It,It->GetActorTransform()});
        if (Id==TEXT("BudSpillway")) {
            if(auto* Skin=It->FindComponentByClass<UStaticMeshComponent>())
                OceanSkin=Skin->CreateDynamicMaterialInstance(0);
        }
        if (Id==TEXT("BudCrownBank"))SandBed=It->FindComponentByClass<UStaticMeshComponent>();
        // A sight trace can pass between spokes or through a handle. Cover
        // those holes on the use channel only. Leave pawn collision intact.
        if(Label.StartsWith(TEXT("BudGate")) || Label.StartsWith(TEXT("BudLens")) ||
           Label.StartsWith(TEXT("BudTape")) || Id==TEXT("BudHandle") || Id==TEXT("BudCup") ||
           Id==TEXT("BudRun") || Id==TEXT("BudHeart") || Id==TEXT("BudWell")) {
            FVector Mid,Extent;
            It->GetActorBounds(false,Mid,Extent);
            auto* Sense=NewObject<UBoxComponent>(*It);
            Sense->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Sense->SetGenerateOverlapEvents(false);
            Sense->SetCollisionResponseToAllChannels(ECR_Ignore);
            Sense->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Sense->SetBoxExtent(Extent+FVector(Id==TEXT("BudHandle")?12.:5.));
            Sense->SetWorldLocation(Mid);Sense->RegisterComponent();
            Sense->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
        }
    }
    OutfitPannier(Landmark(TEXT("BudCar")));
    auto* Bank=Landmark(TEXT("BudCrownBank"));
    SlantLight(Bank,{3940.,-474.,2740.},{4850.,-1360.,1520.},12480.f,28.f);
    SlantLight(Bank,{4240.,723.,2580.},{5260.,1860.,1690.},10320.f,31.f);
    SnowDog.Home=FVector(6740,348,1900);
    DuneHeight(SnowDog.Home);
    SnowDog.Feet=SnowDog.Home;SnowDog.Angle=-155.;
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (Hunter)Hunter->StartGuide(Agent,SnowDog.Home);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait) {
        Grove.Wet=-1;Grove.SpotY=1.4;Grove.Time=5.24;
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector A,FVector B) {
            Agent->SetActorLocation(A*100.-FVector(0,0,70));
            SetControlRotation((B-A).Rotation());
        };
        if(Shot==TEXT("FernGrotto"))View({.9,.36,1.72},{14.,-.4,4.58});
        if(Shot==TEXT("PollenDock"))View({8.22,1.26,2.14},{18.,.03,4.6});
        if(Shot==TEXT("CrownRide")) {
            Grove.Arm=-1;Grove.T=.48;
            auto A=Rider(Grove.Basket())*.01;
            View(A+FVector(-.51,0,.65),{54.,-13.7,20.4});
        }
        if(Shot==TEXT("Wicker")) {
            Grove.Arm=-1;Grove.T=.38;
            const auto A=Rider(Grove.Basket())*.01;
            View(A+FVector(-1.28,.74,.64),A+FVector(1.,-.66,-.62));
        }
        if(Shot==TEXT("RootWalk"))View({32.7,25.39,12.57},{52.,25.48,20.1});
        if(Shot==TEXT("TapedVoices"))View({54.86,-14.31,20.72},{61.,-14.5,20.79});
        if(Shot==TEXT("SapDial"))View({63.73,-15.51,20.73},{72.27,-15.6,21.23});
        if(Shot==TEXT("HollowDog")) {
            SnowDog.Feet={6440.,385.,1900};DuneHeight(SnowDog.Feet);
            if(Hunter)Hunter->ClimbTo(SnowDog.Feet,FRotator(0.,-102.,0.),.022f);
            View({64.,-.54,20.34},{64.4,3.85,19.65});
        }
        if(Shot==TEXT("RainDoor") || Shot==TEXT("AfterRain")) {
            Grove.Pipe=true;Grove.Pressure=1.;
            SnowDog.Feet={6150.,-1556.,1900.};DuneHeight(SnowDog.Feet);
            if(Hunter)Hunter->ClimbTo(SnowDog.Feet,FRotator(0.,175.,0.),.022f);
            if(Shot==TEXT("RainDoor"))View({56.34,-15.94,20.64},{60.35,-15.36,20.26});
            else View({60.97,-14.95,20.73},{58.86,-15.73,20.02});
        }
        if(Shot==TEXT("RainJar")) {Grove.Pipe=true;Grove.Pressure=1.;View({56.07,.05,20.5},{57.46,-1.5,20.26});}
        if(Shot==TEXT("HeartRun")) {Grove.Pipe=true;Grove.Pressure=1.;View({54.31,-.26,20.72},{40.,0.,11.93});}
        if(Shot==TEXT("WarmRift")) {Grove.Restored=true;Grove.Drip=1.;View({31.38,-.7,1.05},{44.,.55,.31});}
    }
#endif
    PoseGrove();
}

const TCHAR* ADADesk::GrovePrompt(const AActor* Target) const {
    if(!InGrove || Caught() || Grove.Complete)return nullptr;
    if(Grove.Lens)return TEXT("松开反光盘");
    if(Grove.Heavy() || !Target || Target->IsHidden())return nullptr;
    const auto Id=BudId(Target);
    if(Id==TEXT("BudGateA"))return Grove.AtBasin()?TEXT("接上左索"):TEXT("收回空篮");
    if(Id==TEXT("BudGateB"))return Grove.AtBasin()?TEXT("接上右索"):TEXT("收回空篮");
    if((Id==TEXT("BudCar") || Id==TEXT("BudHandle")) && !Grove.Direction)
        return Grove.AtBasin()?TEXT("乘篮上树"):TEXT("回到河床");
    if(Id==TEXT("BudTapeA") || Id==TEXT("BudTapeB"))return Grove.Lure<=0.?TEXT("播放旧磁带"):nullptr;
    if(!Grove.Pipe && (Id==TEXT("BudLensA") || Id==TEXT("BudLensB")))return GlassBusy?TEXT("队友在调反光盘"):TEXT("接手反光盘");
    if(Id==TEXT("BudCup") && !JarOut && !Grove.Ladle && !Grove.Restored)return TEXT("用陶壶接水");
    if(Id==TEXT("BudRun"))return Grove.Pipe?(InCrew() || Grove.Ladle || Grove.Restored?TEXT("顺水槽滑下去"):TEXT("检查水槽")):TEXT("查看干槽");
    if(Id==TEXT("BudHeart") && !Grove.Restored)return TEXT("给水之心灌水");
    if(Id==TEXT("BudWell"))return TEXT("潜入泉眼");
    return nullptr;
}

void ADADesk::UseGrove(AActor* Target) {
    if(!GrovePrompt(Target))return;
    const auto Id=BudId(Target);
    GCall Action=GCall::None;
    if(Grove.Lens)Action=Grove.Focus(0);
    else if(Id==TEXT("BudGateA") || Id==TEXT("BudGateB"))
        Action=Grove.SetSluice(Id==TEXT("BudGateA")?-1:1);
    else if(Id==TEXT("BudHandle") || Id==TEXT("BudCar"))
        Action=Grove.Ride(Grove.AtBasin()?GStop::Basin:Grove.Bank(Grove.Arm));
    else if(Id==TEXT("BudTapeA") || Id==TEXT("BudTapeB"))Action=Grove.Spool();
    else if(Id==TEXT("BudLensA") || Id==TEXT("BudLensB"))Action=Grove.Focus(Id==TEXT("BudLensA")?-1:1);
    else if(Id==TEXT("BudCup")) {
        Action=Grove.CatchRain();
        if(Action==GCall::None)Say(Grove.Pipe?TEXT("水快到了。"):TEXT("壶是干的。水声在那群飞虫下面。"));
    } else if(Id==TEXT("BudRun")) {
        Action=Grove.Mount();
        if(Action==GCall::None)Say(Grove.Pipe?TEXT("先带上旁边那壶水，再滑下去。"):TEXT("槽底全是干苔。上头有东西把水截住了。"));
    } else if(Id==TEXT("BudHeart")) {
        Action=Grove.Share();
        if(Action==GCall::None)Say(TEXT("树心干裂了。接雨的陶壶还挂在上面。"));
    } else if(Id==TEXT("BudWell")) {
        Action=Grove.Dive();
        if(Action==GCall::None)Say(TEXT("底下的根缠死了。得先让树心吸上水。"));
    }
    GroveEvent(Action);PoseGrove();
}


void ADADesk::GroveEvent(GCall Action) {
    if(Action==GCall::None)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Here=Agent->GetActorLocation();
    auto* M=Agent->GetCharacterMovement();
    auto Read=[this](const TCHAR* Key){return Binding(FName(Key)).GetDisplayName().ToString();};
    switch(Action) {
    case GCall::Route:
    case GCall::Recall:
        BaySound(TEXT("Crank"),Here);
        Say(Action==GCall::Recall?TEXT("空篮往下走了。"):Grove.Choice<0?TEXT("挂上了左索。"):TEXT("挂上了右索。"),1.88f);break;
    case GCall::Board:case GCall::Return:case GCall::Slide:
        M->StopMovementImmediately();M->DisableMovement();
        RideOffset=Here-Rider(Action==GCall::Slide?Grove.Chute():Grove.Basket());
        BaySound(Action==GCall::Slide?TEXT("Sluice"):TEXT("Chain"),Here);NextPail=Grove.Time+.84;
        break;
    case GCall::Dock:case GCall::Disembark:
        if(Action==GCall::Disembark) {
            M->SetMovementMode(MOVE_Walking);
            if(Grove.AtTop())Say(Grove.Arm==Grove.Wet?TEXT("这边有滴水声。"):TEXT("这条槽干了。隔壁还在滴水。"),2.37f);
        }
        BaySound(TEXT("OakCreak"),Rider(Grove.Basket()));break;
    case GCall::Cry:
        BaySound(TEXT("DeckTape"),Here);BaySound(TEXT("Lament"),{7020.,0.,2150.},1.29f);
        Say(TEXT("磁带里传来一句「这只是时间问题」。树皮下有什么在叫。"),3.7f);
        SnowDog.Search=0.;SnowDog.NextPath=0.;SnowDog.Trail.Reset();
        SnowDog.Seen=SnowDog.Pursuit=false;break;
    case GCall::Lure:BaySound(TEXT("Lament"),{7020.,0.,2150.});break;
    case GCall::Quiet:SnowDog.NextPath=0.;break;
    case GCall::WrongLeaf:BaySound(TEXT("OakCreak"),Here,.58f);Say(TEXT("盘底落了一层灰。去另一座拱门看看。"));break;
    case GCall::Sight:
        M->StopMovementImmediately();BaySound(TEXT("Crank"),Here);
        Say(Read(TEXT("Left"))+TEXT(" / ")+Read(TEXT("Right"))+TEXT(" 横转    ")+Read(TEXT("Forward"))+
            TEXT(" / ")+Read(TEXT("Back"))+TEXT(" 俯仰。把光照到绳圈里的树脂上。"),7.2f);break;
    case GCall::LetGo:BaySound(TEXT("Drape"),Here);Feedback.Reset();break;
    case GCall::Drain:
        BaySound(TEXT("Snap"),FVector(7230,1550*Grove.Wet,2030));
        BaySound(TEXT("Runoff"),{5918.,1550.*Grove.Wet,1940.},.88f);
        Say(TEXT("门洞开始漏水了。去中间看看接水的陶壶。"),4.22f);
        if(Grove.Lure<=0.) {
            SnowDog.Last=Here;SnowDog.Pursuit=true;SnowDog.Search=4.;
            SnowDog.NextPath=0.;SnowDog.NextCry=0.;
        }
        break;
    case GCall::Sip:
        BaySound(TEXT("Puddle"),Here);Say(TEXT("水装好了。沿槽滑下去就是干裂的树心。"));break;
    case GCall::Shore:
        M->SetMovementMode(MOVE_Walking);BaySound(TEXT("Sluice"),Here,.87f);break;
    case GCall::Pour:
        BaySound(TEXT("Runoff"),Here);Say(TEXT("缠住泉眼的根松开了。"));break;
    case GCall::Full:BaySound(TEXT("BleedHiss"),FVector(4280.,0.,0.));break;
    case GCall::Spring:BaySound(TEXT("Sluice"),Here,.64f);TravelTo(TEXT("/Game/Generated/L027"));break;
    case GCall::Scald:
        if(Caught())return;
        RetryAt=GetWorld()->GetTimeSeconds()+1.72f;
        BaySound(SnowDog.Pursuit?TEXT("HoundSnarl"):TEXT("Snap"),Here,1.08f);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.43f,FLinearColor::Black,true,true);break;
    default:break;
    }
}

void ADADesk::ResetGrove() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    RetryAt=0.;Grove.PlayerLost();
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    const bool Up=HighCamp && !Grove.Restored && !Grove.Ladle;
    // Keep the animal where it was. The raised return pad is sheltered for
    // the first few seconds after death, never an attractive noise source.
    const FVector At=Up?FVector(5500,GroveShelter*1550,2010):
        Grove.Ladle||Grove.Restored?FVector(2590,60,114):FVector(57,54,113);
    Agent->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-4,0,0));
    Protection=Grove.Time+4.5;
    SnowDog.Seen=SnowDog.Pursuit=false;SnowDog.Trail.Reset();SnowDog.NextPath=0.;
    PoseGrove();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.47f,FLinearColor::Black,true,false);
    Say(Up?TEXT("回到了上层的篮站。"):Grove.Restored?TEXT("泉眼还在冒热气。"):Grove.Ladle?
        TEXT("陶壶里的水还在。"):TEXT("又回到洞口了。"),2.5f);
}

void ADADesk::TickGrove(float Dt) {
    const double Along=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Across=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    const int N=FMath::Max(1,FMath::CeilToInt(60*Dt));
    for(int I=0;I<N && !Caught() && Screen==Page::Play;++I)StepGrove(Dt/N,Along,Across);
    PoseGrove();
}

void ADADesk::StepGrove(double Dt,double Along,double Across) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const bool Lifted=Grove.Aboard,Streamed=Grove.Stream>=0.;
    const GCall Change=Grove.Step(Dt);
    if(Lifted || Streamed) {
        const double F=Streamed?(Change==GCall::Shore?1.:Grove.Stream):Grove.Direction<0?1.-Grove.T:
            Change==GCall::Disembark?1.:Grove.T;
        const double Mix=1.-DACanopy::Ease(FMath::Min(1.,F*(Streamed?8.2:17.)));
        const auto Pt=Change==GCall::Shore?DACanopy::Point{27.5,0.,.05}:Streamed?Grove.Chute():Grove.Basket();
        const auto Target=Rider(Pt)+RideOffset*Mix;
        FHitResult Hit;
        Agent->SetActorLocation(Target,true,&Hit);
        if(Hit.IsValidBlockingHit() && FVector::Dist(Target,Agent->GetActorLocation())>16.) {
            UE_LOG(LogTemp,Warning,TEXT("Canopy blocked by %s at %s wanted %s"),*GetNameSafe(Hit.GetActor()),
                *Hit.ImpactPoint.ToString(),*Target.ToString());
            GroveEvent(GCall::Scald);return;
        }
        if(Grove.Time>=NextPail) {
            BaySound(Streamed?TEXT("Sluice"):TEXT("OakCreak"),Target,.45f);
            NextPail=Grove.Time+(Streamed?1.67:2.26);
        }
    }
    GroveEvent(Change);
    if(Grove.Lens) {
        const auto Event=Grove.Aim(Dt,Along,Across);
        if(Grove.Heat>0. && LastHeat<=0.)BaySound(TEXT("BleedHiss"),Agent->GetActorLocation(),.68f);
        LastHeat=Grove.Heat;GroveEvent(Event);
    }
    const auto Here=Agent->GetActorLocation();
    if(Here.Z< -345. || (!Grove.Heavy() && Agent->GetVelocity().Z< -1470. &&
        Agent->GetCharacterMovement()->IsFalling())) {GroveEvent(GCall::Scald);return;}
    if(!HighCamp && Here.X>5300. && Here.Z>1960. && !Grove.Heavy()) {
        HighCamp=true;GroveShelter=Here.Y<0.?-1:1;
    }
    if(Grove.Time>=NextWhisper) {
        const auto At=Here.X<3200.?FVector(1270.,Grove.Wet*179.,307.):FVector(6700.,Grove.Wet*1550.,2180.);
        BaySound(TEXT("Wings"),At,.36f);
        if(Grove.Time>3.)BaySound(TEXT("PassengerClose"),At,.115f);
        NextWhisper=Grove.Time+5.21;
    }
    GroveHunt(Dt,Here);
}


void ADADesk::GroveHunt(double Dt,FVector Here) {
    if(!Hunter || !Hunter->Ready())return;
    auto& Dog=SnowDog;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const double Now=Grove.Time;
    const auto Head=Dog.Feet+FVector(0,0,61);
    const FVector Eyes=Agent->Eye->GetComponentLocation();
    const double Range=FVector::Dist2D(Here,Dog.Feet);
    const bool Above=Here.Z>1880. && Here.X>5294.;
    const auto Forward=FRotator(0,Dog.Angle,0).Vector();
    const FCollisionQueryParams Test(NAME_None,true,Agent);
    auto Free=[&](FVector To) {
        return !Grove.CrossesWater({Head.X*.01,Head.Y*.01,Head.Z*.01},{To.X*.01,To.Y*.01,To.Z*.01}) &&
            !GetWorld()->LineTraceTestByChannel(Head,To,ECC_Visibility,Test);
    };
    const bool Spotted=Above && Now>Protection && Range<1850. && Forward.Dot((Here-Dog.Feet).GetSafeNormal2D())>.18 &&
        (Free(Eyes) || Free(Here+FVector(0,0,19)));
    const bool Running=Above && Now>Protection && Agent->GetVelocity().Size2D()>360. &&
        Agent->GetCharacterMovement()->IsMovingOnGround() && Range<1250. && Range<100.*Grove.Hearing({Here.X*.01,Here.Y*.01,Here.Z*.01},Free(Here));
    const bool Glint=Agent->Lit() && !PreviousBeam;
    PreviousBeam=Agent->Lit();
    if (Glint && Now>=RetreatUntil && Above && Range<1330. &&
        (Head-Eyes).GetSafeNormal().Dot(Agent->Eye->GetForwardVector())>.962 && Free(Eyes)) {
        if (Now<BeamUntil) {
            RetreatUntil=Now+5.7;BeamUntil=-1.;
            Dog.Seen=Dog.Pursuit=false;Dog.NextPath=0.;Dog.Trail.Reset();
            Dog.Last=FVector(6690.,Here.Y>0.?-1860.:1860.,1900.);
            BaySound(TEXT("HoundSnarl"),Head,.7f);
        } else {
            BeamUntil=Now+4.6;
            BaySound(TEXT("HoundBark"),Head,.56f);
        }
    }
    const bool Afraid=Now<RetreatUntil;
    const bool Lured=!Afraid && Grove.Lure>0. && !(Spotted && Range<235.);
    if(Afraid || Lured) {
        Dog.Seen=Dog.Pursuit=false;
    } else {
        if(Spotted || Running) {
            if(!Dog.Pursuit || (!Dog.Seen && Spotted)) {Dog.NextPath=0.;Dog.NextCry=0.;}
            Dog.Last=Here;Dog.Pursuit=true;Dog.Search=4.12;
            if(Spotted && Range<112. && FMath::Abs(Here.Z-Dog.Feet.Z-91.)<93. && Free(Here)) {
                GroveEvent(GCall::Scald);return;
            }
        }
        Dog.Seen=Spotted;
        if(Dog.Pursuit && Now>=Dog.NextCry) {
            BaySound(Dog.NextCry==0.?TEXT("HoundBark"):TEXT("HoundSnarl"),Head,.97f);
            Dog.NextCry=Now+2.36;
        }
    }
    GuideGardenHound(Dt,Afraid,Lured,Spotted,Running);
}

// Local and shared hunts use identical path clearance, turning and search.
void ADADesk::GuideGardenHound(double Dt,bool Afraid,bool Lured,bool Spotted,bool Running) {
    auto& Dog=SnowDog;
    const double Now=Grove.Time;
    const bool Search=Dog.Pursuit && !Spotted && !Running && (FVector::Dist2D(Dog.Feet,Dog.Last)<102. ||
        (Dog.Trail.IsEmpty() && Dog.NextPath>Now));
    if(Search) {
        Dog.Trail.Reset();Dog.Search-=Dt;
        Dog.Angle+=Dt*89.*FMath::Sin(Now*2.43);
        if(Dog.Search<=0.) {Dog.Pursuit=false;Dog.NextPath=0.;}
    } else if(Now>=Dog.NextPath) {
        const FVector Path[]={{6430.,-1130.,1900.},{6300.,460.,1900.},{6670.,1210.,1900.},{6780.,-260.,1900.}};
        const bool Patrol=!Dog.Pursuit && !Afraid && !Lured;
        if(Patrol && FVector::Dist2D(Dog.Feet,Path[RoamIndex])<124.)RoamIndex=(RoamIndex+1)%4;
        const FVector Goal=Lured?FVector(6870.,20.,1900.):Patrol?Path[RoamIndex]:Dog.Last;
        const bool Routed=FVector::Dist2D(Goal,Dog.Feet)>63. && TraceWadi(Dog.Feet,Goal,Dog.Trail);
        if(!Routed) {
            Dog.Trail.Reset();
            if(Patrol)RoamIndex=(RoamIndex+1)%4;
        }
        Dog.NextPath=Now+(Routed?(Dog.Pursuit?.21:1.58):.53);
    }
    double Budget=Dt*(Afraid?521.:Lured?398.:Dog.Pursuit?456.:104.);
    while(Budget>.01 && !Dog.Trail.IsEmpty()) {
        const FVector Delta=Dog.Trail[0]-Dog.Feet;
        if(Delta.SizeSquared2D()<.25) {Dog.Trail.RemoveAt(0,1,EAllowShrinking::No);continue;}
        const double Pace=FMath::Min3(Budget,16.,Delta.Size2D());
        FVector Next=Dog.Feet+Pace*Delta.GetSafeNormal2D();
        if(!DuneHeight(Next) || !SandEdge(Dog.Feet,Next)) {Dog.Trail.Reset();break;}
        Dog.Feet=Next;Dog.Angle=FMath::FixedTurn(Dog.Angle,Delta.Rotation().Yaw,Pace*(Dog.Pursuit?1.21:1.75));
        Budget-=Pace;
    }
    Hunter->ClimbTo(Dog.Feet,FRotator(0,Dog.Angle,0),float(Dt));
}


void ADADesk::PoseGrove() {
    auto Visible=[this](FName Id,bool On,bool Solid=false) {
        if(auto* Obj=Landmark(Id)) {
            if(Obj->IsHidden()==On)Obj->SetActorHiddenInGame(!On);
            if(Obj->GetActorEnableCollision()!=(On && Solid))Obj->SetActorEnableCollision(On && Solid);
        }
    };
    auto Shift=[this](FName Id,FVector By) {
        if(const auto* Part=ErgParts.Find(Id))if(auto* Obj=Part->Actor.Get())
            Obj->SetActorLocation(Part->Rest.GetLocation()+By*100.);
    };
    auto At=[this](FName Id,FVector To) {
        if(auto* Obj=Landmark(Id))Obj->SetActorLocation(To*100.);
    };
    auto SetFlux=[this](FName Id,double Lumens) {
        if(auto* Obj=Landmark(Id))if(auto* Lamp=Obj->FindComponentByClass<UPointLightComponent>())
            Lamp->SetIntensity(float(Lumens));
    };
    const auto P=Grove.Basket();
    const FVector Delta(P.X-14.,P.Y,P.Z-1.);
    for(const auto* Name:{TEXT("BudCar"),TEXT("BudHandle"),TEXT("BudLoad"),TEXT("BudAxle"),TEXT("BudLink"),TEXT("BudBrace"),
                           TEXT("BudRail-1"),TEXT("BudRail1"),TEXT("BudSkirt-1"),TEXT("BudSkirt1")})
        Shift(Name,Delta);
    for(int I=0;I<4;++I) {
        Shift(BudNum(TEXT("BudStay"),I),Delta);
        Shift(BudNum(TEXT("BudBar"),I),Delta);
    }
    const bool Still=Grove.Direction==0;
    Visible(TEXT("BudCar"),true,Still);Visible(TEXT("BudHandle"),true,Still);
    At(TEXT("BudFlag"),{11.74,1.361*Grove.Choice,2.12});
    const double Now=Grove.Time;
    for(int Side:{-1,1}) {
        const bool Wet=Side==Grove.Wet;
        auto Id=[Side](const TCHAR* Key){return BudSide(Key,Side);};
        const auto Veil=Id(TEXT("BudVeil"));
        const double Height=Wet?Grove.FallingWater():0.;
        Visible(Veil,Height>.01);
        if(Height>.01)if(auto* Sheet=Landmark(Veil)) {
            const FVector Scale(Height,2.53,1.);
            if(!Sheet->GetActorScale3D().Equals(Scale,.0001)) {
                Sheet->SetActorScale3D(Scale);
                At(Veil,{DACanopy::Water::SillX,Side*15.5,DACanopy::Water::Lip-.5*Height});
            }
        }
        const double Unwind=DACanopy::Ease(Grove.Drip);
        Shift(Id(TEXT("BudKnot")),FVector(.39*Unwind,Side*2.15*Unwind,-.63*Unwind));
        Shift(Id(TEXT("BudTangle")),FVector(.31*Unwind,Side*1.82*Unwind,-.86*Unwind));
        if(auto* Wheel=Landmark(Id(TEXT("BudGate"))))
            Wheel->SetActorRotation(FRotator(0.,0.,Side==Grove.Choice?61.:0.));
        if(auto* Mirror=Landmark(Id(TEXT("BudMirror")))) {
            // The normal bisects the ray up to the canopy and the reflected
            // ray. Prism is pivoted at its centre, with glass on local +Y.
            const FVector Pivot=Mirror->GetActorLocation()*.01;
            const FVector In=(FVector(68.4,15.5*Side-2.5,34.5)-Pivot).GetSafeNormal();
            const FVector Out=(FVector(72.1,15.5*Side+Grove.SpotY,21.85+Grove.SpotZ)-Pivot).GetSafeNormal();
            const FVector Normal=Wet?(In+Out).GetSafeNormal():FVector(.22,Side*.77,.6);
            Mirror->SetActorRotation(FRotationMatrix::MakeFromYZ(Normal,FVector::UpVector).ToQuat());
        }
        const FVector SunPatch(0.,Grove.SpotY,Grove.SpotZ);
        Visible(Id(TEXT("BudSpot")),Wet && !Grove.Pipe);
        Visible(Id(TEXT("BudSap")),Wet && !Grove.Pipe);
        Visible(Id(TEXT("BudCoil")),Wet && !Grove.Pipe);
        Visible(Id(TEXT("BudJam")),Wet);
        if(Wet) {
            Shift(Id(TEXT("BudSpot")),SunPatch);
            Shift(Id(TEXT("BudFocus")),SunPatch);
            const double Released=DACanopy::Ease(FMath::Min(1.,Grove.Pressure*4.));
            Shift(Id(TEXT("BudJam")),FVector(0.,Released*1.92,-1.39*Released));
            if(auto* Lever=Landmark(Id(TEXT("BudLens"))))
                Lever->SetActorRotation(FRotator(0.,0.,Grove.SpotZ*58.+Grove.SpotY*123.));
        }
        SetFlux(Id(TEXT("BudFocus")),Wet && !Grove.Pipe?455.+Grove.Heat*903.:0.);
    }
    // The nearest colony moves first, followed by the glints along the
    // correct cable. Movement and spatial sound supplement the hue.
    for(int I=0;I<36;++I) {
        const int Index=I/12;
        const double Phase=Now*1.91+I*2.17,Wave=FMath::Fmod(Now*.19+I*.016,1.);
        FVector Base=Index==0?FVector(8.1+5.83*Wave,Grove.Wet*(.16+1.77*Wave),2.11+1.24*Wave):
            Index==1?FVector(14.+40.*Wave,Grove.Wet*15.5*Wave,DACanopy::Water::Cable(Wave)+3.77):
            FVector(57.13+10.6*Wave,Grove.Wet*15.45,20.66+.57*Wave);
        if(Grove.Pipe)Base=Index==0?FVector(25.-2.*Wave,-1.7,1.54):Index==1?
            FVector(53.9-23.*Wave,0.,20.2-18.4*DACanopy::Ease(Wave)):FVector(57.39,-1.37,20.74);
        if(Grove.Restored) {
            // Skirt the actual lip of the flume, where it meets the water.
            // The centre line would lead straight into the end grain.
            const double Turn=DACanopy::Ease(FMath::Min(1.,Wave*9.));
            Base=FVector(25.+18.*Wave,-4.14*Turn*(1.-DACanopy::Ease(Wave))+.36*FMath::Sin(I*3.),1.23-.67*Wave);
        }
        At(BudNum(TEXT("BudBee"),I),Base+FVector(.24*FMath::Cos(Phase),.42*FMath::Sin(Phase),.31*FMath::Sin(Phase*1.34)));
        if(I%12==4)At(BudNum(TEXT("BudSwarm"),Index),Base);
    }
    for(int I=0;I<14;++I) {
        const auto Key=BudNum(TEXT("BudRain"),I);
        Visible(Key,Grove.Pressure>.45);
        if(Grove.Pressure>.45)
            At(Key,FVector(57.41+.08*FMath::Sin(3.*I),-1.42+.12*FMath::Cos(3.*I),
                23.97-4.22*FMath::Square(FMath::Fmod(Now*1.15+.193*I,1.))));
    }
    if(OceanSkin)OceanSkin->SetScalarParameterValue(TEXT("Rain"),float(Grove.Pressure));
    const bool JarHere=!JarOut && !Grove.Ladle && !Grove.Restored;
    Visible(TEXT("BudCup"),JarHere,JarHere);
    SetFlux(TEXT("BudCry"),Grove.Chorus>0.?702.+332.*FMath::Sin(21.*Now):0.);
    SetFlux(TEXT("BudSpring"),208.+Grove.Drip*1680.);
    for(int Side:{-1,1})for(int I=0;I<5;++I) {
        const FName Id(*FString::Printf(TEXT("BudMist%d_%d"),Side,I));
        Visible(Id,I==0 || Grove.Restored);
        Shift(Id,FVector(.33*FMath::Sin(Now*.46+I),0.,.38*FMath::Sin(Now*.8+I)+.31*Grove.Drip));
    }
}

#include "DAStation.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/AudioComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/SkyLightComponent.h"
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
using ErgThing=DAErg::Thing;
using ErgStep=DAErg::Step;
using ErgReply=DAErg::Reply;
FName ErgMark(const TCHAR* Kind,int Index) {return FName(FString::Printf(TEXT("Erg%s%d"),Kind,Index));}
}

DAErg::Point ADADesk::DesertPosition() const {
    const auto P=GetPawn()->GetActorLocation();
    return {P.X,P.Y};
}

void ADADesk::StartDesert() {
    Erg.Key=FMath::RandRange(0,2);
    Erg.Star=FMath::RandRange(0,2);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=162;
    Echo.FalloffDistance=3840;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionVolumeAttenuation=.33f;
    Echo.OcclusionLowPassFilterFrequency=1730;
    for (auto Cue:{TEXT("Wind"),TEXT("SandStep1"),TEXT("SandStep2"),TEXT("SandStep3"),TEXT("Lament"),TEXT("Runoff"),TEXT("Puddle"),TEXT("Sluice"),
                   TEXT("Drape"),TEXT("Crank"),TEXT("Pages"),TEXT("Snap"),TEXT("Chain"),TEXT("OpenLatch"),
                   TEXT("Catch"),TEXT("Stride"),TEXT("Rasp"),TEXT("Lift")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        FName Tag;
        if (It->IsA<APostProcessVolume>()) Tag=TEXT("ErgFilm");
        else if (It->IsA<AExponentialHeightFog>()) Tag=TEXT("ErgFog");
        else if (!It->Tags.IsEmpty()) Tag=It->Tags[0];
        if (!Tag.ToString().StartsWith(TEXT("Erg")) && Tag!=TEXT("Torch"))continue;
        ErgParts.Add(Tag,FMovingPart{*It,It->GetActorTransform()});
        if (Tag==TEXT("ErgGround"))SandBed=It->FindComponentByClass<UStaticMeshComponent>();
        if (Tag==TEXT("ErgSky"))
            if (auto* Dome=It->FindComponentByClass<UStaticMeshComponent>())
                SkyTime=Dome->CreateDynamicMaterialInstance(0);
    }
    if(SandBed.IsValid())WetSand=SandBed->CreateDynamicMaterialInstance(0);
    // A band of suspended grains sits over each dry stream bed. Its
    // density is tied to the storm, not to camera distance or screen UV.
    for (int I=0;I<16;++I) if (auto* Site=Landmark(ErgMark(TEXT("Dust"),I))) {
        auto* Cloud=NewObject<ULocalFogVolumeComponent>(Site);
        Cloud->SetMobility(EComponentMobility::Movable);
        Cloud->SetWorldLocation(Site->GetActorLocation()+FVector(0,0,75));
        Cloud->SetWorldScale3D(FVector(2.85+.81*(I%3)));
        Cloud->SetHeightFogExtinction(0.f);
        Cloud->SetRadialFogExtinction(1.15f);
        Cloud->SetFogAlbedo(FLinearColor(.94,.68,.42));
        Cloud->SetFogEmissive(FLinearColor(.031,.016,.007));
        Cloud->SetVisibility(false);
        Cloud->RegisterComponent();
        Plumes.Add(Cloud);
    }
    using D=ErgThing;
    ErgInputs.Add(TEXT("ErgBottle"),{D::Bottle});
    ErgInputs.Add(TEXT("ErgChart"),{D::Chart});
    ErgInputs.Add(TEXT("ErgLog"),{D::Chart});
    ErgInputs.Add(TEXT("ErgWeight"),{D::Chart});
    ErgInputs.Add(TEXT("ErgBearing"),{D::Bearing});
    ErgInputs.Add(TEXT("ErgRefill"),{D::Refill});
    ErgInputs.Add(TEXT("ErgDraw"),{D::Draw});
    ErgInputs.Add(TEXT("ErgPour"),{D::Pour});
    ErgInputs.Add(TEXT("ErgDrain"),{D::Drain});
    ErgInputs.Add(TEXT("ErgLine"),{D::Line});
    ErgInputs.Add(TEXT("ErgPeg"),{D::Peg});
    ErgInputs.Add(TEXT("ErgScope"),{D::Scope});
    ErgInputs.Add(TEXT("ErgCatch"),{D::Catch});
    for (int I=0;I<3;++I) {
        ErgInputs.Add(ErgMark(TEXT("Cache"),I),{D::Refill});
        ErgInputs.Add(ErgMark(TEXT("Column"),I),{D::Channel,I});
        ErgInputs.Add(ErgMark(TEXT("Channel"),I),{D::Channel,I});
    }
    const FString Base=TEXT("/Game/Imported/Creatures/SandSpirit/SandSpirit/SkeletalMeshes/SandSpirit");
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".SandSpirit")));
    auto* Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.SandSpirit_Anim")));
    if (!Skin || !Motion || Motion->GetSkeleton()!=Skin->GetSkeleton() || !SandBed.IsValid()) {
        UE_LOG(LogTemp,Error,TEXT("Level 46 missing terrain, spirit or motion"));return;
    }
    auto* Host=GetWorld()->SpawnActor<AActor>();
    auto* Anchor=NewObject<USceneComponent>(Host);
    Host->SetRootComponent(Anchor);
    Anchor->RegisterComponent();
    // Fixed dens under the lee slopes. A spirit that has disappeared cannot
    // re-emerge nearby during the same storm, even if its quarry moves away.
    for (FVector Site:{FVector(3310,-2060,0),FVector(6440,-1120,0),FVector(9330,950,0),FVector(12020,1300,0)}) {
        if (!DuneHeight(Site)) {UE_LOG(LogTemp,Error,TEXT("Missing dune at %s"),*Site.ToString());continue;}
        FSpirit& S=Spirits.AddDefaulted_GetRef();
        S.Home=S.Feet=S.Last=Site;
        S.Angle=Spirits.Num()==4?126.:171.;
        auto* Limb=NewObject<USkeletalMeshComponent>(Host);
        Limb->SetupAttachment(Anchor);
        Limb->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Limb->SetGenerateOverlapEvents(false);
        Limb->SetSkeletalMesh(Skin);
        Limb->SetBoundsScale(1.25f);
        Limb->RegisterComponent();
        Limb->PlayAnimation(Motion,false);
        Limb->SetPlayRate(0);
        Limb->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::OnlyTickPoseWhenRendered;
        S.Body=Limb;
        PoseSpirit(S);
    }
    Say(TEXT("Level 46    阿拉伯沙漠    /    营地还留着水壶和测绘图。"),5.f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {Erg.Key=1;Erg.Star=2;}
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"))) {Erg.Key=2;Erg.Star=0;}
    if (Portrait) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        auto View=[&](FVector Here,double Pitch,double Yaw,double Time) {
            Agent->SetActorLocation(Here-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
            Erg.Time=Time;
        };
        if (Shot==TEXT("RoseCamp")) View({-109,-38,233},-6,2,7.);
        if (Shot==TEXT("Bluff")) View({2730,-1313,625},-10,-38,21.);
        if (Shot==TEXT("Oasis")) View({3770,-3050,74},-5,-35,92.);
        if (Shot==TEXT("Vessels")) View({4498,-3292,65},-24,-77,113.);
        if (Shot==TEXT("Meridian")) View({7040,-879,486},-2,19,126.);
        if (Shot==TEXT("Windward")) View({10990,2040,686},-2,37,16.);
        if (Shot==TEXT("DustWall") && Spirits.Num()==4) {
            Erg.At=ErgStep::Stars;
            FSpirit& S=Spirits[3];
            S.Rise=1.;S.Pursuit=true;S.Stride=.31;S.Angle=130.;
            PoseSpirit(S);
            FVector Here=S.Home+FVector(-340,424,0);
            DuneHeight(Here);
            View(Here+FVector(0,0,164),-1,-49,46.);
        }
        if (Shot==TEXT("WetTrack") || Shot==TEXT("Evaporating")) {
            Erg.At=ErgStep::Stars;
            const auto Centre=Spirits[3].Home;
            FVector Eye=Centre+FVector(-212.,258.,0.);
            DuneHeight(Eye);
            View(Eye+FVector(0.,0.,154.),-19,-49,44.);
            Erg.Pool[0]={{Centre.X,Centre.Y},Erg.Time+(Shot==TEXT("WetTrack")?8.:.59)};
        }
        if (Shot==TEXT("Observatory")) {Erg.At=ErgStep::Stars;View({13100,-1152,889},11,5,209.);}
        if (Shot==TEXT("FrostPass")) {Erg.At=ErgStep::Pass;Erg.Bolt=1.;View({15562,-887,642},-1,1,19.);}
    }
#endif
    PoseDesert();
}

DAErg::Use ADADesk::DesertAction(const AActor* Focus) const {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!InDesert || !Agent)return {};
    return SandRay(Focus,Agent,Erg.Viewing,Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

DAErg::Use ADADesk::SandRay(const AActor* Focus,ADAOperator* Agent,bool Viewing,FVector Eye,FVector Sight)const {
    using D=ErgThing;
    DAErg::Use Nearby;
    if (Focus && !Focus->IsHidden() && !Focus->Tags.IsEmpty())Nearby=ErgInputs.FindRef(Focus->Tags[0]);
    const FCollisionQueryParams Trace(NAME_None,true,Agent);
    if (Viewing) {
        if (Nearby.Id==D::Scope)return Nearby;
        for (int I=0;I<3;++I) if (AActor* Star=Landmark(ErgMark(TEXT("Star"),I))) {
            const auto P=Star->GetActorLocation();
            if ((P-Eye).GetSafeNormal().Dot(Sight)>.9989 && !GetWorld()->LineTraceTestByChannel(Eye,P,ECC_Visibility,Trace))
                return {D::Beacon,I};
        }
        return {D::Beacon,-1};
    }
    int Closest=-1;
    double Limit=817.;
    for (int I=0;I<Spirits.Num();++I) {
        const auto& S=Spirits[I];
        if (S.Rise<.5 || S.Wet || !Erg.InStorm)continue;
        const FVector Chest=S.Feet+FVector(0,0,132);
        const double Range=FVector::Dist(Chest,Eye);
        if (Range<Limit && (Chest-Eye).GetSafeNormal().Dot(Sight)>.906 &&
            !GetWorld()->LineTraceTestByChannel(Eye,Chest,ECC_Visibility,Trace)) {Limit=Range;Closest=I;}
    }
    if(Closest>=0)return {D::Splash,Closest};
    if(Nearby.Id==D::None && Erg.InStorm && !Agent->GetCharacterMovement()->IsFalling() &&
       Sight.Z<-.58 && SandBed.IsValid() && Focus==SandBed->GetOwner()) {
        FHitResult Hit;
        if(GetWorld()->LineTraceSingleByChannel(Hit,Eye,Eye+Sight*246.,ECC_Visibility,Trace) &&
           Hit.GetComponent()==SandBed.Get() && Hit.ImpactNormal.Z>.76)
            return {D::Soak,0,{Hit.ImpactPoint.X,Hit.ImpactPoint.Y}};
    }
    return Nearby;
}

const TCHAR* ADADesk::DesertPrompt(const AActor* Focus) const {
    if (!InDesert)return nullptr;
    using D=ErgThing;
    switch (DesertAction(Focus).Id) {
    case D::Bottle:return Erg.At==ErgStep::Camp?TEXT("拿水壶"):nullptr;
    case D::Chart:return TEXT("读测绘记录");
    case D::Bearing:return TEXT("校准罗盘");
    case D::Refill:return TEXT("补满水壶");
    case D::Draw:return Erg.Measured?nullptr:TEXT("给大罐打满水");
    case D::Pour:return Erg.Measured?nullptr:TEXT("大罐倒进小罐");
    case D::Drain:return Erg.Measured?nullptr:TEXT("倒空小罐");
    case D::Channel:return Erg.At<=ErgStep::Court?TEXT("压下引水盘"):nullptr;
    case D::Line:return TEXT("取井绳");
    case D::Peg:return Erg.At==ErgStep::Signal && Erg.Now().Wind>=.56?TEXT("绳已绷紧 · 松开"):TEXT("试试风绳");
    case D::Scope:return Erg.Viewing?TEXT("放下望远镜"):TEXT("举起望远镜");
    case D::Beacon:return TEXT("核对灯数");
    case D::Catch:return Erg.At<ErgStep::Pass?TEXT("拉动绞盘"):nullptr;
    case D::Soak:return Erg.Water?TEXT("泼湿沙地"):TEXT("壶空了");
    case D::Splash:return Erg.Water?TEXT("泼水"):TEXT("壶空了");
    default:return nullptr;
    }
}

void ADADesk::UseDesert(AActor* Target) {
    const auto Act=DesertAction(Target);
    if (Act.Id==ErgThing::None)return;
    DesertOperate(Act,this,Target?Target->GetActorLocation():GetPawn()->GetActorLocation());
}

void ADADesk::SandSpray(FVector Where) {
    SprayUntil=Erg.Time+.31;
    if (AActor* Spray=Landmark(TEXT("ErgSpray")))Spray->SetActorLocation(Where);
}

void ADADesk::DesertOperate(DAErg::Use Act,ADADesk* Reader,FVector At) {
    if(Act.Id==ErgThing::None)return;
    const ErgReply Result=Erg.Operate(Act,Reader->DesertPosition(),Reader->Erg);
    if(InCrew() && (Result==ErgReply::Kit || Result==ErgReply::Found)) {
        for(auto* Person:LivingReaders()) {
            if(Result==ErgReply::Kit)Person->Erg.Water=3;
            else Person->Erg.Viewing=false;
        }
    }
    if(Result==ErgReply::Soaked) {
        At=FVector(Act.Ground.X,Act.Ground.Y,0.);
        DuneHeight(At);At.Z+=8.;
        SandSpray(At);SceneCue(254,0,At);
        for(auto& S:Spirits) {S.Trail.Reset();S.NextPath=0.;}
    }
    if (Result==ErgReply::Scatter && Spirits.IsValidIndex(Act.N)) {
        auto& S=Spirits[Act.N];
        S.Wet=true;S.Pursuit=false;S.Seen=false;S.Trail.Reset();
        At=S.Feet+FVector(0,0,128);
        SandSpray(At);
        SceneCue(254,0,At);
    }
    DesertNotice(Result,At,Reader);
    PoseDesert();
}

void ADADesk::DesertNotice(ErgReply Result,FVector Where,ADADesk* Reader) {
    using R=ErgReply;
    using S=ErgStep;
    const bool Private=Reader && (Result==R::Hint || Result==R::Focus || Result==R::Away || Result==R::Wrong ||
        Result==R::Dry || Result==R::Full || Result==R::Saturated || Result==R::Scatter || Result==R::Short || Result==R::Loose ||
        Result==R::Shelter || Result==R::Recover || Result==R::Heat || Result==R::Cold);
    auto Tell=[&](const FString& Text,float Seconds=4.f) {
        if(!InCrew() || !HasAuthority())Say(Text,Seconds);
        else if(Private)Reader->ClientInfo(Text,Seconds);
        else Announce(Text,Seconds);
    };
    auto Sound=[&](FName Cue,float Gain=.72f) {JourneySound(Cue,Where,Gain);};
    auto Bearings=[&]() {
        switch (Erg.At) {
        case S::Camp:Tell(TEXT("先带上石墩上的水壶。沙子里有东西，怕水。"));break;
        case S::Survey:
            if (Erg.Measured)Tell(TEXT("水够了。罗盘留在营地和绿洲之间的坡顶。"));
            else if (Erg.Aligned)Tell(TEXT("绿洲边有一大一小两个罐。大罐里得正好留下四升。"));
            else Tell(TEXT("坡顶校罗盘，绿洲量四升水。往营地左前方走。"),5);
            break;
        case S::Court:Tell(TEXT("到两排石柱中间。挑影子最短的那根，按下底座的铜盘。"),5);break;
        case S::Rope:Tell(TEXT("东南边的井里进水了，绳圈浮上来了。"));break;
        case S::Signal:Tell(TEXT("高地上那座铁塔还在晃。等绳子吃上风再松。"));break;
        case S::Stars:Tell(FString::Printf(TEXT("观测台的记录上画了 %d 盏灯。用望远镜找同样的灯组。"),Erg.Star+1),5);break;
        case S::Door:Tell(TEXT("山口的绞盘解锁了。沿着雪线走。"));break;
        case S::Pass:Tell(TEXT("石门升起来了。穿过积雪的山口。"));break;
        default:break;
        }
    };
    switch (Result) {
    case R::Hint:Sound(TEXT("Pages"));Bearings();break;
    case R::Kit:Sound(TEXT("Catch"));Tell(TEXT("水壶装满了，能泼三次。沙暴里有东西靠近，瞄准它泼水。坡顶和绿洲都得去。"),7);break;
    case R::Compass:Sound(TEXT("Snap"));Bearings();break;
    case R::Measure:Sound(TEXT("Runoff"));Tell(FString::Printf(TEXT("大罐  %d / 5 升     小罐  %d / 3 升     砝码刻着 4 升"),Erg.Large,Erg.Small),4.6f);break;
    case R::Balanced:case R::Both:Sound(TEXT("Crank"));Bearings();break;
    case R::Short:Sound(TEXT("Catch"));Tell(TEXT("铜盘弹回来了。再比比三根石柱的高度。"));break;
    case R::Tide:Sound(TEXT("Sluice"));Bearings();break;
    case R::Rig:Sound(TEXT("Drape"));Bearings();break;
    case R::Loose:Sound(TEXT("Drape"));Tell(TEXT("绳子还松着。等风把它拉直。"),1.4f);break;
    case R::Rising:Sound(TEXT("Lift"));Bearings();break;
    case R::Focus:Sound(TEXT("Snap"));Bearings();break;
    case R::Away:Tell(TEXT("放下了望远镜。"),1.3f);break;
    case R::Wrong:Sound(TEXT("Snap"));Tell(FString::Printf(TEXT("没对上。找一组亮着 %d 盏灯的石峰。"),Erg.Star+1));break;
    case R::Found:Sound(TEXT("Catch"));Bearings();break;
    case R::Open:Sound(TEXT("Chain"));Bearings();break;
    case R::Full:Sound(TEXT("Runoff"));Tell(TEXT("水壶满了，还能泼三次。"),2.4f);break;
    case R::Dry:Tell(TEXT("一滴也没了。帐篷边有备用水。"));break;
    case R::Soaked:Sound(TEXT("Puddle"),.92f);Tell(TEXT("脚下的沙湿了，趁它绕路快走。"),2.6f);break;
    case R::Saturated:Tell(TEXT("沙还湿着，省点水。"),1.7f);break;
    case R::Scatter:Sound(TEXT("Puddle"),1.f);Tell(FString::Printf(TEXT("它缩回沙里了。还能泼 %d 次。"),Reader?Reader->Erg.Water:Erg.Water),2.4f);break;
    case R::Dust:Tell(TEXT("起沙了。往帐篷或绿洲靠。"),2.6f);break;
    case R::Shelter:Tell(Erg.Now().Moon>.48?TEXT("手已经冻僵了。去火盆边暖一暖。"):TEXT("晒得头晕，先去柱子底下躲躲。"));break;
    case R::Recover:Tell(TEXT("缓过来了。"),1.2f);break;
    case R::Cold:case R::Heat:
        if(InCrew() && Reader) {
            DieHere(Cast<ADAOperator>(Reader->GetPawn()));
            Tell(Result==R::Cold?TEXT("夜里失温了。"):TEXT("在烈日下倒下了。"),2.f);
            break;
        }
        if (Caught())break;
        RetryAt=GetWorld()->GetTimeSeconds()+2.1f;
        CastChecked<ADAOperator>(GetPawn())->GetCharacterMovement()->StopMovementImmediately();
        PlayerCameraManager->StartCameraFade(0.f,1.f,.38f,FLinearColor::Black,true,true);
        Tell(Result==R::Cold?TEXT("夜里失温了。"):TEXT("在烈日下倒下了。"),2.);
        break;
    case R::Exit:TravelTo(TEXT("/Game/Generated/L093"));break;
    default:break;
    }
}

void ADADesk::PoseDesert() {
    if(WetSand) {
        static const FName SeepParameters[]={TEXT("SeepA"),TEXT("SeepB"),TEXT("SeepC")};
        for(int I=0;I<DAErg::PatchCount;++I) {
            const auto& Spot=Erg.Pool[I];
            const float SoakStrength=DAErg::Blend(Spot.Until-Erg.Time,0.,1.34);
            WetSand->SetVectorParameterValue(SeepParameters[I],FLinearColor(Spot.Centre.X,Spot.Centre.Y,SoakStrength,1.f));
        }
    }
    const auto W=Erg.Now();
    auto Raise=[&](FName Tag,double Dz,bool Visible=true,bool Solid=false) {
        auto* Part=ErgParts.Find(Tag);
        if (!Part || !Part->Actor.IsValid())return;
        auto* A=Part->Actor.Get();
        if (Visible==A->IsHidden())A->SetActorHiddenInGame(!Visible);
        if (Solid && A->GetActorEnableCollision()!=Visible)A->SetActorEnableCollision(Visible);
        if (!Visible)return;
        const auto Destination=Part->Rest.GetLocation()+FVector(0,0,Dz);
        if (!Destination.Equals(A->GetActorLocation(),.02))A->SetActorLocation(Destination);
    };
    Raise(TEXT("ErgBottle"),0,Erg.At==ErgStep::Camp,true);
    Raise(TEXT("ErgFloat"),51*Erg.Float);
    Raise(TEXT("ErgLine"),51*Erg.Float,Erg.At<ErgStep::Signal,true);
    Raise(TEXT("ErgWeight"),92*Erg.Rock,true,true);
    Raise(TEXT("ErgLevel0"),8.2*Erg.Large,Erg.Large>0);
    Raise(TEXT("ErgLevel1"),11.4*Erg.Small,Erg.Small>0);
    Raise(TEXT("ErgFlag"),947*Erg.Flag,Erg.At>=ErgStep::Stars);
    Raise(TEXT("ErgWind"),9+64*W.Wind,Erg.At<ErgStep::Stars);
    Raise(TEXT("ErgPeg"),Erg.At==ErgStep::Signal?13*W.Wind:0);
    Raise(TEXT("ErgBolt"),891*DAErg::Blend(Erg.Bolt,0.,1.));
    if (AActor* Spray=Landmark(TEXT("ErgSpray"))) {
        Spray->SetActorHiddenInGame(Erg.Time>=SprayUntil);
        if (SprayUntil>Erg.Time)Spray->SetActorScale3D(FVector(1.62-4.*(SprayUntil-Erg.Time),1.08,.58));
    }
    // The three drums have matching bases. Low, full and broken shafts
    // identify the choice by silhouette even in a moonlit storm.
    for (int I=0;I<3;++I) {
        if (auto* Column=Landmark(ErgMark(TEXT("Column"),I))) {
            const FVector Scale(.81,.81,1.47+1.23*((I+3-Erg.Key)%3));
            if (!Column->GetActorScale3D().Equals(Scale,.001))Column->SetActorScale3D(Scale);
        }
    }
    // Update lighting only as the physical weather changes. No view bob,
    // screen-space blackout or vignette is added when exposed to the sun.
    const double WeatherKey=W.Sun+4*W.Moon+11*W.Storm;
    if (LastDusk==WeatherKey)return;
    LastDusk=WeatherKey;
    if (SkyTime) {
        SkyTime->SetScalarParameterValue(TEXT("Noon"),W.Sun);
        SkyTime->SetScalarParameterValue(TEXT("Night"),W.Moon);
        SkyTime->SetScalarParameterValue(TEXT("Storm"),.77*W.Storm);
    }
    if (AActor* Sun=Landmark(TEXT("ErgSun"))) {
        Sun->SetActorRotation(FRotator(-27.-36.*W.Sun-6.*W.Moon,-64.-42.*W.Sun,0));
        if (auto* Source=Sun->FindComponentByClass<UDirectionalLightComponent>()) {
            Source->SetIntensity(FMath::Lerp(62.+24.*W.Sun,2.41,W.Moon)*(1.-.74*W.Storm));
            const auto Hue=FMath::Lerp(FLinearColor(1.,.69,.4),FLinearColor(1.,.91,.75),W.Sun);
            Source->SetLightColor(FMath::Lerp(Hue,FLinearColor(.44,.63,1.),W.Moon));
        }
    }
    if (auto* Ambient=Landmark(TEXT("ErgDiffuse")))
        if (auto* Bounce=Ambient->FindComponentByClass<USkyLightComponent>())
            Bounce->SetIntensity((.73-.59*W.Moon+.11*W.Sun)*(1.-.26*W.Storm));
    if (auto* Grade=Cast<APostProcessVolume>(Landmark(TEXT("ErgFilm")))) {
        auto& Settings=Grade->Settings;
        Settings.AmbientCubemapTint=FMath::Lerp(FLinearColor(.64,.68,.72),FLinearColor(.073,.115,.19),W.Moon);
        Settings.AutoExposureMinBrightness=3.16+.92*W.Sun-2.43*W.Moon-.47*W.Storm;
        Settings.AutoExposureMaxBrightness=Settings.AutoExposureMinBrightness+.34;
    }
    if (auto* Fog=Cast<AExponentialHeightFog>(Landmark(TEXT("ErgFog")))) {
        // Sunlit dust separates the dunes from the distant table rock. At
        // night retain both the silhouette and the three signal clusters.
        const auto AirHue=FMath::Lerp(FLinearColor(.75,.593,.432),FLinearColor(.091,.134,.216),W.Moon);
        const double Clear=.047-.012*W.Moon;
        Fog->GetComponent()->SetFogHeightFalloff(.093f);
        Fog->GetComponent()->SetVolumetricFogDistance(19500.f);
        Fog->GetComponent()->SetVolumetricFogNearFadeInDistance(338.f);
        Fog->GetComponent()->SetFogInscatteringColor(FMath::Lerp(AirHue,FLinearColor(.55,.32,.159),W.Storm));
        Fog->GetComponent()->SetFogDensity(FMath::Lerp(Clear,.257,W.Storm));
        Fog->GetComponent()->SetVolumetricFogExtinctionScale(1.46+.81*W.Storm);
        Fog->GetComponent()->SetVolumetricFogAlbedo(FMath::Lerp(FLinearColor(.88,.81,.72),FLinearColor(.87,.48,.23),W.Storm).ToFColor(true));
        Fog->GetComponent()->SetFogMaxOpacity(.74+.23*W.Storm);
    }
    for (int I=0;I<10;++I) if (AActor* Bowl=Landmark(ErgMark(TEXT("Lamp"),I)))
        if (auto* Fire=Bowl->FindComponentByClass<UPointLightComponent>())Fire->SetIntensity(680+1670*W.Moon+970*W.Storm);
    for (const auto& Cloud:Plumes) {
        Cloud->SetVisibility(W.Storm>.01);
        Cloud->SetRadialFogExtinction(1.42f*W.Storm);
    }
    for (int I=0;I<16;++I)Raise(ErgMark(TEXT("Dust"),I),-170*(1.-W.Storm),W.Storm>.09);
}

void ADADesk::TickDesert(float Dt) {
    if(!GetPawn() || (!InCrew() && Caught()) || Dt<=0 || Erg.At==ErgStep::End)return;
    const auto Weather=Erg.AdvanceSky(Dt);
    if(Weather!=ErgReply::None)DesertNotice(Weather,GetPawn()->GetActorLocation());
    for(auto* Reader:LivingReaders()) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const FVector Here=Agent->GetActorLocation();
        if(Erg.Time>=Reader->NextShadow) {
            Reader->NextShadow=Erg.Time+.143;
            if(auto* Sun=Landmark(TEXT("ErgSun")))
                Reader->Shaded=GetWorld()->LineTraceTestByChannel(Here,Here-18000*Sun->GetActorForwardVector(),
                    ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
        }
        const auto Event=Erg.Expose(Dt,Reader->DesertPosition(),Reader->Shaded,Reader->Erg);
        if(Event!=ErgReply::None)DesertNotice(Event,Here,Reader);
        if(Erg.At==ErgStep::End || (!InCrew() && Caught()))return;
    }
    MoveSpirits(Dt);
    DesertAmbience(Dt);
}

void ADADesk::DesertAmbience(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    // Keep one wind recording alive across changes in weather. Replaying
    // this 14-second take per gust would stack four copies in a storm.
    if (Erg.Time>=NextGust && (!IsValid(DesertWind) || !DesertWind->IsPlaying())) {
        DesertWind=UGameplayStatics::SpawnSound2D(this,BayClips.FindRef(TEXT("Wind")),.12f);
        NextGust=Erg.Time+.5;
    }
    if (IsValid(DesertWind))DesertWind->SetVolumeMultiplier(.12f+.37f*Erg.Now().Storm);
    Agent->Eye->SetFieldOfView(FMath::FInterpTo(Agent->Eye->FieldOfView,Erg.Viewing?34.f:83.f,Dt,8.f));
    PoseDesert();
}

void ADADesk::ResetDesert() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Camps[]={{0,0,0},{4395,-3290,0},{9260,2110,0},{13270,-1110,0}};
    auto Here=Camps[Erg.Checkpoint()];
    DuneHeight(Here);
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(Here+FVector(0,0,95),false,nullptr,ETeleportType::TeleportPhysics);
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Agent->GetCharacterMovement()->bForceNextFloorCheck=true;
    Agent->Stamina=1;
    Agent->Eye->SetFieldOfView(83.f);
    Erg.Recover();
    for (auto& S:Spirits) {
        S.Pursuit=false;S.Seen=false;S.Trail.Reset();S.Search=0.;
        if (FVector::Dist2D(Here,S.Feet)<1200)S.Wet=true;
    }
    RetryAt=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.38f,FLinearColor::Black,true,false);
    PoseDesert();
    DesertNotice(ErgReply::Hint,Here);
}

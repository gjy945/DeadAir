#include "Highway.h"
#if WITH_EDITOR
#include "MotorCheck.h"
#endif
#include "DAStation.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundBase.h"

namespace {
FVector Metres(DAMotor::Frame P,double Height) {return {P.X*100,P.Y*100,Height};}
double Degrees(DAMotor::Frame P) {return FMath::RadiansToDegrees(P.Yaw);}
}

ADAHighway::ADAHighway() {
    RootComponent=CreateDefaultSubobject<USceneComponent>(TEXT("Chassis"));
    Witness=CreateDefaultSubobject<USkeletalMeshComponent>(TEXT("OtherDriver"));
    Witness->SetupAttachment(RootComponent);
    Witness->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Witness->SetGenerateOverlapEvents(false);
    Witness->SetCastShadow(true);
    Witness->SetBoundsScale(1.5f);
    Digits=CreateDefaultSubobject<UTextRenderComponent>(TEXT("AM"));
    Digits->SetupAttachment(RootComponent);
    Digits->SetHorizontalAlignment(EHTA_Center);
    Digits->SetVerticalAlignment(EVRTA_TextCenter);
    Digits->SetTextRenderColor(FColor(255,190,112));
    Digits->SetWorldSize(3.2f);
    Digits->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Digits->SetCastShadow(false);
}

bool ADAHighway::Ready() const {
    return Mapped && Agent && Desk && Coach.IsValid() && Wheel.IsValid() && Wiper.IsValid() &&
        Screen.IsValid() && Glass && Mist && Witness->GetSkeletalMeshAsset() &&
        Witness->GetSingleNodeInstance() && Lamps.Num()==9 && Bounce.Num()==3 && Clips.Num()==8 &&
        Phones[0].IsValid() && Phones[1].IsValid() && Phones[2].IsValid() &&
        TailDoors[0].IsValid() && TailDoors[1].IsValid() && TailDoors[2].IsValid();
}

void ADAHighway::BeginDrive(ADADesk* Driver) {
    Desk=Driver;
    Agent=Cast<ADAOperator>(Desk->GetPawn());
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->ActorHasTag(TEXT("Coach"))) Coach=*It;
        if (It->ActorHasTag(TEXT("ScreenGlass"))) Screen=*It;
        if (It->ActorHasTag(TEXT("Steering"))) Wheel=*It;
        if (It->ActorHasTag(TEXT("Wiper"))) Wiper=*It;
        if (auto* Fog=Cast<AExponentialHeightFog>(*It)) Mist=Fog->GetComponent();
        for (int I=0;I<3;++I) {
            if (It->ActorHasTag(*FString::Printf(TEXT("HighwayPhone%d"),I))) Phones[I]=*It;
            if (It->ActorHasTag(*FString::Printf(TEXT("RoadTail%d"),I))) TailDoors[I]=*It;
        }
    }
    if (Screen.IsValid()) if (auto* Pane=Screen->FindComponentByClass<UStaticMeshComponent>()) {
        Glass=Pane->CreateDynamicMaterialInstance(0);
        Pane->SetCastShadow(false);
    }
    const FString Dir=TEXT("/Game/Imported/Creatures/Passenger/Passenger/SkeletalMeshes/");
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Dir+TEXT("Passenger.Passenger")));
    auto* Take=LoadObject<UAnimSequence>(nullptr,*(Dir+TEXT("Passenger_Anim.Passenger_Anim")));
    if (Skin && Take) {
        Witness->SetSkeletalMesh(Skin);
        Witness->PlayAnimation(Take,true);
        Witness->SetPlayRate(0);
    }
    for (const TCHAR* Key:{TEXT("Drive"),TEXT("GlassHit"),TEXT("Crank"),TEXT("Sluice"),
                            TEXT("PassengerCry"),TEXT("PassengerClose"),TEXT("ImpactCar"),TEXT("Snap")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Key,Key);
        if (auto* Cue=LoadObject<USoundBase>(nullptr,*Path)) Clips.Add(Key,Cue);
    }
    Mapped=MapTraffic();
    LightRig();
    if (!Ready()) {UE_LOG(LogTemp,Error,TEXT("Failed to load driving rig"));return;}
    StashedHand=Desk->Satchel.Hand;
    if(!Desk->InCrew())Desk->Satchel.Hand=DABag::Quick;
    Desk->SyncPack(false);
    Agent->GetCharacterMovement()->DisableMovement();
    Agent->SetActorEnableCollision(false);
    Car.Station=FMath::RandRange(0,2);
    if(Desk->HasAuthority())
        Desk->Say(TEXT("Level 69    苦难之路    /    ")+Desk->Binding(TEXT("Use")).GetDisplayName().ToString()+TEXT(" 点火"),8);
    else Desk->Say(TEXT("等驾驶员点火。你可以帮忙照路和刮水。"),8);
#if WITH_EDITOR
    using namespace DAMotor;
    FString Label;
    if (FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Label)) {
        Car.Station=1;
        Car.Started=true;
        Car.Speed=12.;
        if (Label==TEXT("RoadRun"))DAMotor::RainRun::Setup(Car);
        if (Label==TEXT("Drive") || Label==TEXT("Navigator") || Label==TEXT("LeftSeat") || Label==TEXT("BackSeat")) {
            Car.D=53;Car.X=-1.4;Car.High=true;
            SeatView=Label==TEXT("Navigator")?1:Label==TEXT("LeftSeat")?2:Label==TEXT("BackSeat")?3:0;
        }
        if (Label==TEXT("Spray") || Label==TEXT("Brush")) {
            Car.D=1837;Car.Wet=.84;Car.X=.28;Car.High=true;
            if (Label==TEXT("Brush")) Car.Sweep=.81;
        }
        if (Label==TEXT("DoubleBeam") || Label==TEXT("CounterSteer")) {
            Car.D=Traffic[1].Start-121;Car.High=true;Car.Speed=12.3;
            while (Car.Next<Count && Beats[Car.Next].At<Car.D) ++Car.Next;
            for (int I=0;I<540 && !Car.Dead;++I) {
                if (I==318 && Label==TEXT("CounterSteer"))Car.Use();
                Car.Tick(1./90.,{});
                if(Car.Other.Live() && Car.Other.D()-Car.D<(Label==TEXT("DoubleBeam")?37.:12.))break;
            }
        }
        if (Label==TEXT("Passenger")) {Car.D=1910;Car.X=1.4;Time=.45;}
        if (Label==TEXT("Exit")) {Car.D=6116;Car.X=3.4;Car.High=true;Glance.Yaw=8;}
        if (Label==TEXT("Bore")) {Car.Bore=427;Car.EnterX=4.6;}
        if (Label==TEXT("Layby") || Label==TEXT("Hotline")) {Car.Bore=StopAt;Car.EnterX=4.6;Car.Speed=0;Car.Stopped=true;}
        while (Car.Next<Count && Beats[Car.Next].At<Car.D) ++Car.Next;
        Car.Spot();
    }
#endif
    UpdatePose();
#if WITH_EDITOR
    if (Label==TEXT("Layby") || Label==TEXT("Hotline")) Event(Car.Use());
    if (Label==TEXT("Hotline")) {
        Agent->SetActorLocation({616754,89034,95});
        Desk->SetControlRotation(FRotator(-6.,94.,0.));
    }
#endif
}

void ADAHighway::LightRig() {
    // Two headlamps, two oncoming lights, five pools around the player.
    for (int I=0;I<9;++I) {
        auto* L=NewObject<USpotLightComponent>(this);
        L->SetupAttachment(RootComponent);
        L->SetMobility(EComponentMobility::Movable);
        L->SetIntensityUnits(ELightUnits::Lumens);
        L->SetUseTemperature(true);
        L->SetVisibility(false);
        L->SetCastShadows(I<2);
        L->SetSourceRadius(I<4?9:23);
        L->SetInnerConeAngle(I<4?10:23);
        L->SetOuterConeAngle(I<4?26:64);
        L->SetVolumetricScatteringIntensity(I<4?.28f:.82f);
        L->RegisterComponent();
        Lamps.Add(L);
    }
    for (int I=0;I<3;++I) {
        auto* Fill=NewObject<UPointLightComponent>(this);
        Fill->SetupAttachment(RootComponent);
        Fill->SetMobility(EComponentMobility::Movable);
        Fill->SetIntensityUnits(ELightUnits::Lumens);
        Fill->SetCastShadows(false);
        Fill->SetVolumetricScatteringIntensity(0);
        Fill->SetAttenuationRadius(I==0?159:491);
        Fill->SetLightColor(I==0?FLinearColor(1,.52,.21):FLinearColor(.74,.83,1.));
        Fill->RegisterComponent();
        Bounce.Add(Fill);
    }
}

void ADAHighway::Illuminate(const FVector& Base,FRotator Turn) {
    using namespace DAMotor;
    const bool Tunnel=Car.Inside();
    const double Density=Tunnel?0.:Bank(Car.D);
    Mist->SetFogDensity(float(Tunnel?.013+.065*(1.-Saturate(Car.Bore/165.)):.078+.091*Density));
    const bool Live=Car.Other.Live();
    const bool Opposite=!Tunnel && (Live || (Car.Next<Count && Beats[Car.Next].Type==Risk::Glare && Car.Remaining()<152));
    const bool Echo=Live && Car.Other.Id==1 && Car.High;
    for (int I=0;I<2;++I) {
        auto* Head=Lamps[I];
        const double Side=I?1.:-1.;
        Head->SetVisibility(Car.Started && !Car.Stopped);
        Head->SetWorldLocationAndRotation(Base+Turn.RotateVector({229,Side*68,81}),
            FRotator(Car.High?-2.9:-6.4,Turn.Yaw+Side*3.3,0));
        Head->SetAttenuationRadius(Car.High?10700:5560);
        Head->SetOuterConeAngle(Car.High?17:29);
        Head->SetTemperature(Car.High?5360:4220);
        Head->SetIntensity(Car.High?4200:2330);
        Head->SetVolumetricScatteringIntensity(float(Car.High?.43+Density*1.15:.21));
        auto* Glare=Lamps[2+I];
        Glare->SetVisibility(Opposite);
        if (Opposite) {
            const auto P=Live?Car.Other.Place():Road(Beats[Car.Next].At,Beats[Car.Next].Lane*4.);
            const FRotator Yaw(0,180+Degrees(P),0);
            Glare->SetWorldLocationAndRotation(Metres(P,72)+Yaw.RotateVector({252,Side*68,0}),
                FRotator(Echo?-2.7:-6.7,Yaw.Yaw+Side*2.1,0));
            Glare->SetAttenuationRadius(Echo?7640:5740);
            Glare->SetOuterConeAngle(Echo?16:26);
            Glare->SetIntensity(Echo?2540:Live?1220:2010);
            Glare->SetTemperature(Echo?5360:3830);
            Glare->SetVolumetricScatteringIntensity(Echo?.102f:.18f);
        }
    }
    const auto Here=Car.Place();
    const double Progress=Tunnel?std::abs(Here.Y):Car.D;
    const int Spacing=Tunnel?20:84;
    const int Nearest=FMath::RoundToInt(Progress/Spacing);
    for (int I=-2;I<=2;++I) {
        auto* Pool=Lamps[6+I];
        const int Index=Nearest+I;
        const double D=Index*Spacing;
        const bool BoreLight=Tunnel && D>=20 && D<840;
        const bool Street=!Tunnel && D<5760;
        Pool->SetVisibility(BoreLight || Street);
        if (!BoreLight && !Street) continue;
        const int Side=Index%2?1:-1;
        const auto P=Tunnel?DAMotor::Tunnel(Car.Station,D):Road(D,Side*5.42);
        Pool->SetWorldLocationAndRotation(Metres(P,Tunnel?621:936),
            FRotator(Tunnel?-90:-72,Degrees(P)-90.*Side,0));
        Pool->SetAttenuationRadius(Tunnel?2020:2860);
        Pool->SetTemperature(Tunnel?4890:Index%3?3180:4190);
        const float Flicker=(!Tunnel && Index%7==2 && FMath::Sin(Time*13)>.75)?.25f:1.f;
        Pool->SetIntensity(float(Tunnel?1300+Progress*3.25:5900*Flicker));
    }
    Bounce[0]->SetWorldLocation(Base+Turn.RotateVector({90,7,112}));
    Bounce[0]->SetIntensity(Car.Started?10.5f:3.5f);
    Bounce[1]->SetWorldLocation(Base+Turn.RotateVector({280,0,116}));
    Bounce[1]->SetIntensity(Car.Started && !Car.Stopped?87.f:0.f);
}

void ADAHighway::UpdatePose() {
    if (!Ready()) return;
    using namespace DAMotor;
    const Frame Here=Car.Place();
    const FRotator Turn(0,Degrees(Here),0),Model(0,Turn.Yaw-90,0);
    const FVector Base=Metres(Here,1);
    Coach->SetActorLocationAndRotation(Base,Model);
    Screen->SetActorLocationAndRotation(Base,Model);
    const auto Spin=FQuat(FVector(1,0,-.28).GetSafeNormal(),Car.Steer*.89);
    Wheel->SetActorLocationAndRotation(Base+Turn.RotateVector({94.4,0,79.95}),Turn.Quaternion()*Spin*FRotator(0,-90,0).Quaternion());
    const auto Arc=FQuat(FVector(.20,0,.98).GetSafeNormal(),FMath::Sin(Car.Sweep*Pi)*1.32);
    Wiper->SetActorLocationAndRotation(Base+Turn.RotateVector({142.7,-65.1,108.24}),Turn.Quaternion()*Arc*FRotator(0,-90,0).Quaternion());
    Glass->SetScalarParameterValue(TEXT("Wet"),Car.Wet);
    Glass->SetScalarParameterValue(TEXT("Blade"),Car.Sweep);
    Glass->SetScalarParameterValue(TEXT("Rain"),Car.Inside()?0.:.34+.56*Bank(Car.D));
    Digits->SetWorldLocationAndRotation(Base+Turn.RotateVector({117,0,94}),FRotator(0,Turn.Yaw+180,0));
    const int Speed=FMath::RoundToInt(Car.Speed*3.6),Code=Car.Inside()?Car.Hour():Car.Radio();
    if (Speed!=LastSpeed || Code!=LastCode) {
        const FString Text=Car.Inside()?FString::Printf(TEXT("%02d:17    %02d"),Code,Speed):
            FString::Printf(TEXT("%02d   AM %d"),Speed,Code);
        Digits->SetText(FText::FromString(Text));
        LastSpeed=Speed;LastCode=Code;
    }
    PoseTraffic();
    Illuminate(Base,Turn);
    if (!Car.Walking) {
        const FRotator Camera=Turn+Glance+FRotator(-4,0,0);
        Desk->SetControlRotation(Camera);
        static const FVector Seats[]={{32,0,54.6},{18,42,53},{18,-42,53},{19,0,52}};
        Agent->SetActorLocation(Base+Turn.RotateVector(Seats[SeatView]));
        Agent->Eye->SetWorldRotation(Camera);
    }
    Witness->SetVisibility(Car.Visible);
    Bounce[2]->SetVisibility(Car.Visible);
    if (Car.Visible) {
        const auto P=Road(Car.EnemyD,Car.EnemyX);
        const FVector At=Metres(P,0);
        const double Relative=Car.EnemyD-Car.D;
        const double HeadTurn=FMath::RadiansToDegrees(std::atan2(Car.EnemyX-Car.X,FMath::Max(1.,FMath::Abs(Relative))));
        // Under dipped beams the witness plants a foot and turns toward
        // the verge. Its gait follows displacement, even on the clients.
        const double Sidestep=Car.Charging?0.:Car.AvoidSide*FMath::SmoothStep(0.,1.,(23.-Relative)/7.);
        const double Facing=Car.FromRear?-90-HeadTurn:90+HeadTurn*(1.-FMath::Abs(Sidestep))-64.*Sidestep;
        const double Phase=std::fmod(Car.Stride,.997);
        const double Pose=Car.Charging?4.2+Phase:Car.AvoidSide?3.1+Phase:std::fmod(Time,2.995);
        Witness->SetWorldLocationAndRotation(At,FRotator(0,Degrees(P)+Facing,0));
        Witness->SetPosition(Pose,false);
        Bounce[2]->SetWorldLocation(At+FVector(-65,27,176));
        Bounce[2]->SetIntensity(8);
    }
    if (IsValid(Motor)) Motor->SetPitchMultiplier(float(.71+Car.Speed*.037));
}

void ADAHighway::Sound(FName Key,float Volume) {
    if (auto* Cue=Clips.FindRef(Key).Get()) UGameplayStatics::PlaySound2D(this,Cue,Volume);
}

void ADAHighway::Leave() {
    if (IsValid(Motor)) Motor->Stop();
    TailDoors[Car.Station]->SetActorHiddenInGame(false);
    TailDoors[Car.Station]->SetActorEnableCollision(true);
    Coach->SetActorEnableCollision(true);
    if (auto* Body=Coach->FindComponentByClass<UStaticMeshComponent>()) Body->SetCollisionProfileName(TEXT("BlockAllDynamic"));
    if(Desk->InCrew())Desk->SettleRoad();
    else {
        Board(Desk);
        Desk->Satchel.Hand=StashedHand;
    }
    Desk->SyncPack();
    Sound(TEXT("Crank"),.56f);
    Desk->Say(TEXT("从前面那盏黄灯下，传来了电话声。"));
    UGameplayStatics::PlaySoundAtLocation(this,LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Bell.Bell")),
        Phones[Car.Station]->GetActorLocation(),.58f);
}

bool ADAHighway::IsExit(AActor* Target) const {
    return Car.Walking && Target && Phones[Car.Station].Get()==Target;
}

void ADAHighway::Input(FKey Key) {
    if (Car.Dead) return;
    if(!Desk->HasAuthority()) {
        if(!Car.Started)return;
        if(Car.Stopped) {
            if(Key==Desk->Binding(TEXT("Use")))Desk->ServerCabin(3);
        } else if(Key==Desk->Binding(TEXT("Use")) || Key==Desk->Binding(TEXT("Switch")))Desk->ServerCabin(Car.High?0:1);
        else if(Key==Desk->Binding(TEXT("Wipe")))Desk->ServerCabin(2);
        return;
    }
    if (Key==Desk->Binding(TEXT("Use")) || (Car.Started && !Car.Stopped && Key==Desk->Binding(TEXT("Switch"))))
        Change(Car.Use());
    else if (Key==Desk->Binding(TEXT("Wipe"))) Change(Car.Wipe());
}

void ADAHighway::Look(double Yaw,double Pitch) {
    Glance.Yaw=FMath::Clamp(Glance.Yaw+Yaw,-92.,92.);
    Glance.Pitch=FMath::Clamp(Glance.Pitch-Pitch,-23.,18.);
}

void ADAHighway::Event(DAMotor::Event Action) {
    using E=DAMotor::Event;
    using namespace DAMotor;
    auto Key=[&](FName Name){return Desk->Binding(Name).GetDisplayName().ToString();};
    switch (Action) {
    case E::Ignition:
        Sound(TEXT("Crank"),.75f);
        Motor=UGameplayStatics::SpawnSound2D(this,Clips.FindRef(TEXT("Drive")),.27f);
        if(!Desk->HasAuthority()) {
            Desk->Say(Key(TEXT("Use"))+TEXT(" 切远近光    ")+Key(TEXT("Wipe"))+TEXT(" 刮水    帮驾驶员留意隧道编号。"),6);
            break;
        }
        Desk->Say(Key(TEXT("Forward"))+TEXT(" 加速    ")+Key(TEXT("Back"))+TEXT(" 刹车    ")+
            Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 转向    ")+Key(TEXT("Use"))+TEXT(" 切远近光"),5.f);break;
    case E::High: case E::Low:
        Sound(TEXT("Snap"),.6f); Desk->Say(Car.High?TEXT("远光"):TEXT("近光"),.9f);break;
    case E::Wipe: Sound(TEXT("Snap"),.38f);break;
    case E::Walk:Leave();break;
    case E::Shoulder:Sound(TEXT("ImpactCar"),.52f);break;
    case E::Water:
        Sound(TEXT("Sluice"),.89f);
        Desk->Say(TEXT("水溅上来了。按 ")+Key(TEXT("Wipe"))+TEXT(" 刮一下。"),3.6f);break;
    case E::Laugh:
        Sound(TEXT("PassengerCry"),.8f);
        Desk->Say(Car.FromRear?TEXT("后窗有动静。快开！"):Car.High?TEXT("它在追光。切回近光！"):TEXT("它过来了。快开！"),2.1f);break;
    case E::Warn:
        if (Car.Next<Count) {
            const auto& Evt=Beats[Car.Next];
            switch (Evt.Type) {
            case Risk::Debris:
                if (Car.Next==0) Desk->Say(TEXT("三颗反光钉，正对着断墙的缺口。"),3.f);
                break;
            case Risk::Flood:
                if (!LowWarning) {Desk->Say(TEXT("前面有水。避开，或者减到三十。"),3.5f); LowWarning=true;}
                break;
            case Risk::Stalker:
                if (Car.High) Desk->Say(TEXT("有人站在路中间。关远光。"),2.3f);
                break;
            default:break;
            }
        }
        break;
    case E::Enter:
        Sound(TEXT("Snap"),.52f);
        Desk->Say(TEXT("收音机没声了。看一下钟。"),3.5f);break;
    case E::EngineOut:
        if (IsValid(Motor)) Motor->FadeOut(.5f,0);
        Sound(TEXT("Crank"));
        Desk->Say(TEXT("熄火了。按 ")+Key(TEXT("Use"))+TEXT(" 下车。"),30.f);break;
    case E::Miss:
        if (!Car.Dead) {Desk->Say(TEXT("频率对不上。继续往前。"),2.f);break;}
        Desk->Say(TEXT("错过了。提前靠向和收音机同号的洞口。"),2.4f);break;
    case E::Mirror:
        Desk->Say(TEXT("一开远光，那辆车就往这边靠！"),2.3f);break;
    case E::HeadOn:
        Sound(TEXT("GlassHit"));Sound(TEXT("ImpactCar"));
        Desk->Say(Car.Other.Id==1?TEXT("它跟着远光变道。早点把灯压低。"):TEXT("迎面撞上了。给对面留条道。"),2.f);break;
    case E::Broken:
        Sound(TEXT("GlassHit"));Sound(TEXT("ImpactCar"));
        Desk->Say(TEXT("撞上了。看清缺口，提前变道。"),2.f);break;
    case E::Strike:
        Sound(TEXT("PassengerClose"));
        Desk->Say(!Car.FromRear && Car.High?TEXT("远光把它引过来了。"):TEXT("不能停在雾里。"),2.f);break;
    default:break;
    }
    if (Car.Dead && !Desk->Caught()) {
        if (IsValid(Motor)) Motor->FadeOut(.28f,0);
        Desk->RetryAt=GetWorld()->GetTimeSeconds()+2.5f;
        Desk->PlayerCameraManager->StartCameraFade(0.f,1.f,.45f,FLinearColor::Black,true,true);
    }
}

void ADAHighway::TickDrive(float Dt) {
    if (!Ready()) return;
    if (GetWorld()->GetTimeSeconds()>Desk->Until) Desk->Feedback.Reset();
    if (Car.Walking) return;
    Time+=Dt;
    DAMotor::Input Keys{Desk->Held(TEXT("Forward")),Desk->Held(TEXT("Back")),
        double(Desk->Held(TEXT("Right")))-double(Desk->Held(TEXT("Left")))};
    const auto Step=Car.Tick(Dt,Keys);
    UpdatePose();
    Change(Step);
    Roadside();
}

void ADAHighway::Roadside() {
    if (!RadioOn && Car.D>=5750 && !Car.Dead && !Car.Inside()) {
        RadioOn=true;
        Desk->Say(TEXT("前面有岔路。看看路牌，再看收音机上的数字。"),4.1f);
    }
}

#if WITH_EDITOR
void ADAHighway::SampleRain(int32 Index,int32 Samples) {
    DAMotor::RainRun::Sample(Car,Index,Samples,[this](DAMotor::Event Action){Event(Action);});
    Time=(Index+1)*10./Samples;
    UpdatePose();
    if(Car.Wet>.5 && !Car.Charging && Car.Sweep==0)RainSeen|=1;
    if(Car.Wet>0 && Car.Sweep>0 && Car.Charging && Witness->IsVisible())RainSeen|=2;
    if(!Car.High && !Car.Charging && Car.Visible && Car.Sweep==0 && Car.Wet==0)RainSeen|=4;
}
void ADAHighway::QueueRain(int32 Samples,bool Done) {
    if(!Done && Samples>0){Desk->RideSampleStep=10.f/Samples;return;}
    const auto Travel=(Car.D-DAMotor::RainRun::Start)*100.;
    const auto Camera=Desk->PlayerCameraManager->GetCameraLocation();
    const bool Pass=Desk->RideSamples==Samples && Samples>=32 && RainSeen==7 && !Car.Dead &&
        Car.EnemyD-Car.D>8. && Car.EnemyD-Car.D<9. && Car.Next==10 &&
        FMath::Abs(Travel-12121.34)<.05 && FVector::Dist(Camera,Agent->Eye->GetComponentLocation())<1.;
    UE_LOG(LogTemp,Display,TEXT("RoadRun steps=%d travel=%.1f %s"),Desk->RideSamples,Travel,Pass?TEXT("PASS"):TEXT("FAIL"));
    UE_LOG(LogTemp,Display,TEXT("RoadRun effects=%d gap=%.2f"),int(RainSeen),Car.EnemyD-Car.D);
}
bool ADAHighway::Exercise() {
    using namespace DAMotor;
    if (!Ready() || Car.Started || !Desk->Driving() || Agent->GetActorEnableCollision()) return false;
    const auto Use=Desk->Binding(TEXT("Use"));
    Desk->Press(Use);
    Desk->Press(Desk->Binding(TEXT("Switch")));
    if (!Car.Started || !Car.High) return false;
    Desk->Press(Use);
    Desk->Press(Desk->Binding(TEXT("Wipe")));
    if (Car.High || Car.Sweep==0.) return false;
    bool InBore=false,WasStopped=false;
    int Passed=0;
    int Frames=0;
    for (;Frames<24000 && !Car.Stopped && !Car.Dead;++Frames) {
        const auto Action=DAMotor::TestDriver(Car);
        if (Action!=DAMotor::Event::None || Frames%15==0) {
            UpdatePose();
            if(Car.Other.Live()) {
                if(!CheckMeeting())return false;
                if(Car.Other.D()<Car.D)Passed|=1<<Car.Other.Id;
            }
        }
        if (Action==DAMotor::Event::Enter) InBore=true;
        if (Action==DAMotor::Event::EngineOut) WasStopped=true;
        Event(Action);
    }
    UE_LOG(LogTemp,Display,TEXT("MotorCheck counterflow=%d"),Passed);
    if (Passed!=7 || !InBore || !WasStopped || Car.Dead || Car.Hour()!=17 || !Car.Stopped || Car.Next!=DAMotor::Count) return false;
    const FVector Seat=Agent->GetActorLocation();
    Desk->Press(Use);
    UE_LOG(LogTemp,Display,TEXT("MotorCheck AM=%d frames=%d dismount=%.1f"),Car.Radio(),Frames,
        FVector::Dist2D(Seat,Agent->GetActorLocation()));
    return Car.Walking && !Desk->Driving() && Agent->GetActorEnableCollision() &&
        Agent->GetCharacterMovement()->IsWalking() && Coach->GetActorEnableCollision() &&
        FMath::IsNearlyEqual(FVector::Dist2D(Seat,Agent->GetActorLocation()),std::hypot(224.,32.),1.);
}
#endif

#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using HD=DAHotel::Device;
using HR=DAHotel::Result;
using HF=DAHotel::Flight;
constexpr double BoilerFloor=-620.;
const FVector Shade(4308,663,142);
const FVector MothBait(6664,-740,BoilerFloor);
const FVector Perch(8390,721,BoilerFloor);
const FVector BellKey(4559,34,116);
const FVector CarLights[2]={{5350,-120,228},{5350,120,228}};
const FName WingTags[2][5]={
    {TEXT("InnMoth0Imago"),TEXT("InnMoth0ForeL"),TEXT("InnMoth0ForeR"),TEXT("InnMoth0HindL"),TEXT("InnMoth0HindR")},
    {TEXT("InnMoth1Imago"),TEXT("InnMoth1ForeL"),TEXT("InnMoth1ForeR"),TEXT("InnMoth1HindL"),TEXT("InnMoth1HindR")}};
double CabY(int I) {return I==0?-120.:120.;}
FVector ScoutPlace(const DAHotel::State& Route) {
    const double Blend=FMath::SmoothStep(0.,1.,Route.Slide);
    return FMath::Lerp(BellKey,Shade+FVector(10,-74,18),Blend)
        + FVector(-125.*FMath::Sin(PI*Blend),8.*FMath::Sin(Route.Clock*3),114.*FMath::Sin(PI*Blend)+5.*FMath::Cos(Route.Clock*4));
}
}

DAHotel::Device ADADesk::HotelDevice(const AActor* Target) {
    if (!Target) return HD::None;
    if (Target->ActorHasTag(TEXT("InnRinse"))) return HD::Rinse;
    if (Target->ActorHasTag(TEXT("InnBook"))) return HD::Ledger;
    if (Target->ActorHasTag(TEXT("InnButton0"))) return HD::PanelL;
    if (Target->ActorHasTag(TEXT("InnButton1"))) return HD::PanelR;
    if (Target->ActorHasTag(TEXT("InnKey")) || Target->ActorHasTag(TEXT("InnTiles"))) return HD::Table;
    if (Target->ActorHasTag(TEXT("InnPressure"))) return HD::Bypass;
    static const FName Tags[]={TEXT("InnLedger"),TEXT("InnCase0"),TEXT("InnCase1"),TEXT("InnCase2"),
        TEXT("InnService"),TEXT("InnTable"),TEXT("InnPiano"),TEXT("InnSide"),TEXT("InnPanel0"),TEXT("InnPanel1"),
        TEXT("InnHandle"),TEXT("InnBait"),TEXT("InnStarter"),TEXT("InnReceiver")};
    static_assert(UE_ARRAY_COUNT(Tags)==int(HD::Receiver));
    for (int I=0;I<UE_ARRAY_COUNT(Tags);++I) if (Target->ActorHasTag(Tags[I])) return HD(I+1);
    return HD::None;
}

void ADADesk::StartHotel() {
    Hotel.Guest=FMath::RandRange(0,2);
    Hotel.Express=FMath::RandRange(0,1);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& S=Machinery->Attenuation;
    S.bSpatialize=true;
    S.AttenuationShapeExtents.X=156;
    S.FalloffDistance=2320;
    S.bEnableOcclusion=true;
    S.OcclusionVolumeAttenuation=.28f;
    S.OcclusionLowPassFilterFrequency=1770;
    for (auto* Cue:{TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Bell"),TEXT("Pages"),TEXT("Catch"),
        TEXT("SwitchArc"),TEXT("Wings"),TEXT("Rasp"),TEXT("Crank"),TEXT("Elevator"),TEXT("Discard"),
        TEXT("Static"),TEXT("Lift"),TEXT("Chain"),TEXT("BleedHiss"),TEXT("Snap")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Id=It->Tags[0];
        if(Id==TEXT("WallLight") || Id==TEXT("InnChandelier")) {
            // The glass bays are cold, broad sources. A smaller warm
            // filament hangs over the marble; keep its reflected streak.
            const FVector At=It->GetActorLocation();
            if(auto* Lamp=It->FindComponentByClass<UPointLightComponent>();Lamp &&
                (At.X<1400. || At.X>3800.) && At.Z>0.) {
                if(FMath::Abs(FMath::Abs(At.Y)-699.)<1. && FMath::Abs(At.Z-315.)<1.) {
                    const bool Window=At.X<200. || FMath::Abs(At.X-4400.)<1.;
                    Lamp->SetSourceRadius(42.f);
                    Lamp->SetSoftSourceRadius(64.f);
                    Lamp->SetTemperature(7070.f);
                    Lamp->SetIntensity(Window?1640.f:At.X<1400.?934.f:551.f);
                    Lamp->SetAttenuationRadius(Window?1060.f:779.f);
                    Lamp->SetVolumetricScatteringIntensity(.51f);
                } else if(FMath::Abs(At.Y)<1. && FMath::Abs(At.Z-355.)<1.) {
                    Lamp->SetSourceRadius(21.f);
                    Lamp->SetSoftSourceRadius(36.f);
                    Lamp->SetTemperature(2920.f);
                } else if(FMath::Abs(At.Y)<1. && FMath::Abs(At.Z-484.)<1.) {
                    Lamp->SetIntensity(908.f);
                    Lamp->SetSpecularScale(0.f);
                }
            }
        }
        if (!Id.ToString().StartsWith(TEXT("Inn"))) continue;
        HotelPieces.Add(Id,*It);
        if (Id.ToString().StartsWith(TEXT("InnLeaf"))) StreetDoors.Add(FStreetDoor{*It,It->GetActorRotation()});
    }
    for(int I=0;I<2;++I) {
        auto* VentActor=Inn(I?TEXT("InnHeat1"):TEXT("InnHeat0"));
        if (!VentActor) continue;
        auto* Plume=NewObject<ULocalFogVolumeComponent>(VentActor);
        Plume->SetMobility(EComponentMobility::Movable);
        Plume->SetWorldLocation({7480,I?820.:-820.,-473});
        Plume->SetWorldScale3D(FVector(.405));
        Plume->SetHeightFogExtinction(0.f);
        Plume->SetRadialFogExtinction(1.64f);
        Plume->SetFogAlbedo(FLinearColor(.86,.87,.82,1));
        Plume->SetVisibility(false);
        Plume->RegisterComponent();
        Plumes.Add(Plume);
    }
    if (auto* VentActor=Inn(TEXT("InnCold"))) {
        auto* Mist=NewObject<ULocalFogVolumeComponent>(VentActor);
        Mist->SetMobility(EComponentMobility::Movable);
        Mist->SetWorldLocation({DAHotel::State::JetX,DAHotel::State::JetY,DAHotel::State::JetZ});
        Mist->SetWorldScale3D(FVector(.47));
        Mist->SetHeightFogExtinction(0.f);
        Mist->SetRadialFogExtinction(2.67f);
        Mist->SetFogAlbedo(FLinearColor(.70,.81,.89,1));
        Mist->SetVisibility(false);
        Mist->RegisterComponent();
        Plumes.Add(Mist);
    }
    Matron.Feet=Matron.Last=Perch;
    Matron.Angle=180;
    OrderDoors();
    Matron.Ready=HasAuthority() && Matron.Graph.Build(GetWorld(),GetPawn(),Perch,66.,110.);
    if (HasAuthority() && !Matron.Ready) UE_LOG(LogTemp,Error,TEXT("Inn nest has no flight path"));
    Say(TEXT("Level 5    恐怖旅馆    /    前台还压着一张寄存单。"),5.f);
#if WITH_EDITOR
    FString Frame;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Frame);
    if (Portrait) {
        const auto View=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            GetPawn()->FindComponentByClass<UCharacterMovementComponent>()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Hotel.Clock=2.94;Hotel.Express=0;
        if (Frame==TEXT("Foyer")) View({-21,185,165},4,-23);
        if (Frame==TEXT("Guest")) {
            auto* Door=Inn(TEXT("InnLeaf0"));
            if (Door)Door->SetActorRotation(FRotator(0,-87,0));
            View({1505,115,161},-1,-9);
        }
        if (Frame==TEXT("Suite")) View({1812,-333,165},-8,-94);
        if (Frame==TEXT("CheckIn")) View({775,-191,151},-17,-119);
        if (Frame==TEXT("Beverly")) View({3864,82,165},6,-4);
        if (Frame==TEXT("Scout")) View({4354,-41,157},-10,19);
        if (Frame==TEXT("Lift")) {
            Hotel.Key=Hotel.Side=true; Hotel.Overhead=false;
            Hotel.Slide=1.; Hotel.Signal=3.;
            View({4835,307,160},1,-28);
        }
        if (Frame==TEXT("InSpray") || Frame==TEXT("ColdWater") || Frame==TEXT("Rinse") || Frame==TEXT("Furnace") || Frame==TEXT("Nest") || Frame==TEXT("Linen") || Frame==TEXT("Stairwell")) {
            Hotel.Phase=DAHotel::Lift::Docked;
            Hotel.Key=true;Hotel.Car=Frame==TEXT("Linen")?1:0;
            Hotel.Depth=Hotel.Back=Hotel.Sealed=1.;Hotel.Drive=1.3;
            if (Frame==TEXT("Rinse")) View({6057,107,-152},-6,-70);
            if (Frame==TEXT("ColdWater") || Frame==TEXT("InSpray")) {
                Hotel.Drained=true;Hotel.Rinse=16.2;Matron.Feet={8450,745,BoilerFloor};Matron.Angle=183.;
                if(Frame==TEXT("InSpray"))View({8150,741,-459},-5,6);
                else View({7510,901,-462},-3,-9);
            }
            if (Frame==TEXT("Linen")) View({5742,-80,-143},-7,33);
            if (Frame==TEXT("Furnace")) View({6441,172,-458},2,-17);
            if (Frame==TEXT("Nest")) {
                Matron.Feet={8104,764,BoilerFloor};Matron.Angle=203;
                View({7710,644,-473},3,16);
            }
            if (Frame==TEXT("Stairwell")) {Hotel.Shutter=1.;Hotel.Fan=true;View({9041,-103,-457},14,83);}
        }
    }
#endif
    PoseHotel();
}

bool ADADesk::InsideCar(int Car,const APawn* Rider) const {
    if(!Rider)Rider=GetPawn();
    if (Car<0 || !Rider) return false;
    const FVector Here=Rider->GetActorLocation();
    return Here.X>5604. && Here.X<5718. && FMath::Abs(Here.Y-CabY(Car))<80. && Here.Z<182. && Here.Z>0.;
}

// A rider in either cabin closes the same interlock. Leaving a threshold
// before the gates have shut cancels the trip for both cars.
int ADADesk::Boarding(const FReaders& Readers)const {
    int Cars=0;
    for(const auto* Rider:Readers) {
        if(InsideCar(0,Rider->GetPawn()))Cars|=1;
        else if(InsideCar(1,Rider->GetPawn()))Cars|=2;
        else return 0;
    }
    return Cars;
}

void ADADesk::HotelSound(HR Event,FVector At) {
    switch(Event) {
    case HR::Slip:BaySound(TEXT("Pages"),At);break;
    case HR::WrongRoom:BaySound(TEXT("Bell"),{732,-382,140});break;
    case HR::Delivered:BaySound(TEXT("OpenLatch"),At);break;
    case HR::Lie:BaySound(TEXT("Static"),At);break;
    case HR::Moth:BaySound(TEXT("Wings"),At);break;
    case HR::Light:case HR::Blackout:case HR::Lure:BaySound(TEXT("Snap"),At);break;
    case HR::Key:BaySound(TEXT("Discard"),At);break;
    case HR::Ride:case HR::FalseStop:BaySound(TEXT("Lift"),At);break;
    case HR::Flush:case HR::Divert:BaySound(TEXT("Crank"),At);break;
    case HR::Steam:BaySound(TEXT("SwitchArc"),At);break;
    case HR::Draught:BaySound(TEXT("Chain"),At);break;
    default:return;
    }
    SceneCue(0,uint8(Event),At);
}

void ADADesk::UseHotel(AActor* Target,ADADesk* Caller) {
    if (!Target) return;
    if(!Caller)Caller=this;
    if (IsStreetDoor(Target)) {UseStreet(Target,Caller->GetPawn());return;}
    const FVector Where=Target->GetActorLocation();
    const HD Device=HotelDevice(Target);
    const bool IsPanel=Device==HD::PanelL || Device==HD::PanelR;
    const bool Inside=IsPanel && InsideCar(Device==HD::PanelL?0:1,Caller->GetPawn());
    const int Aboard=IsPanel && InCrew()?Boarding(LivingReaders()):0;
    if(InCrew() && Inside && Hotel.Key && Hotel.Phase==DAHotel::Lift::Waiting && !Aboard) {
        Announce(TEXT("电梯在等人。都进到轿厢里，可以分开坐。"));
        return;
    }
    const HR Result=Hotel.Use(Device,Inside,Aboard);
    auto Tell=[&](const TCHAR* LineText,float Duration=4.f){
        if(!InCrew()){Say(LineText,Duration);return;}
        switch(Result) {
        case HR::Empty:case HR::NeedSlip:case HR::NeedCase:case HR::UseKey:case HR::StandClear:case HR::Moth:
            Caller->ClientInfo(LineText,Duration);break;
        default:Announce(LineText,Duration);break;
        }
    };
    HotelSound(Result,Where);
    switch (Result) {
    case HR::Slip: {
        static const TCHAR* Notes[]={TEXT("寄存单背面写着「钢琴调律师的箱子还在床上。」"),
            TEXT("寄存单背面写着「留着那台摄影机。箱子在床上。」"),
            TEXT("寄存单背面写着「收音机修好了。把床上的箱子带来。」")};
        Tell(Notes[Hotel.Guest],6.f);break;
    }
    case HR::NeedSlip:Tell(TEXT("箱子上没名字。先去前台看看寄存单。"));break;
    case HR::WrongRoom:
        Tell(TEXT("锁没开。前台的电话响了。"));break;
    case HR::Delivered:
        Tell(TEXT("箱子里只有一张牌。纸条上写着「去舞厅，别碰趴在钥匙上的蛾子。」"),6.5f);break;
    case HR::Lie:
        Tell(Hotel.Express?TEXT("听筒里有人说「左边那部先到，您先上。」"):TEXT("听筒里有人说「右边那部先到，您先上。」"),4.3f);break;
    case HR::NeedCase:Tell(TEXT("牌桌缺一张牌。前台有张没领走的寄存单。"));break;
    case HR::Moth:
        Tell(Hotel.Overhead?TEXT("飞蛾不肯挪窝。钢琴旁边有吊灯开关。"):TEXT("它追光。让对面的台灯亮起来。"));break;
    case HR::Light:case HR::Blackout:
        if (Device==HD::Piano && !Hotel.Overhead) Tell(TEXT("吊灯灭了。蛾子在找光。"));
        else if (Device==HD::SideLamp && Hotel.Side && Hotel.Overhead) Tell(TEXT("台灯亮了，吊灯还是更亮。"));
        break;
    case HR::Key:
        Tell(TEXT("拿到电梯钥匙。牌底刻着「第一部不去锅炉房」。"),5.f);break;
    case HR::UseKey:Tell(TEXT("钥匙孔里卡着一小片蛾翅。"));break;
    case HR::StandClear:Tell(TEXT("站到轿厢中间再按。"));break;
    case HR::Ride:case HR::FalseStop:
        Tell(Aboard==3?TEXT("两部电梯一起动了。到底下碰头。"):Result==HR::FalseStop?TEXT("楼层灯跳了一格就停了。"):TEXT("轿厢里有股煤烟味。"));break;
    case HR::Flush:Tell(TEXT("右边的管子出冷雾了。关灯，趁现在过去。"));break;
    case HR::Empty:Tell(TEXT("水箱空了。"),1.7f);break;
    case HR::Divert:
        Tell(Hotel.Diverted?TEXT("蒸汽转到右管。等嘶声停下，去排风机旁边。"):TEXT("左管又在冒汽。压力往上走了。"));break;
    case HR::Lure:Tell(TEXT("工作灯亮了。翅膀声在往这边靠。"));break;
    case HR::Steam:Tell(Hotel.Diverted?TEXT("压力还没降下来。"):TEXT("排风机跳闸了。先拧锅炉前的红轮。"));break;
    case HR::Draught:Tell(TEXT("风机转了，防火卷帘在往上收。"));break;
    case HR::End:TravelTo(TEXT("/Game/Generated/L054"));break;
    default:break;
    }
    PoseHotel();
}

void ADADesk::PoseHotel() {
    auto SetLamp=[&](FName Tag,float Value) {
        if (auto* Piece=Inn(Tag)) if (auto* Bulb=Piece->FindComponentByClass<ULightComponent>())
            if (Bulb->Intensity!=Value) Bulb->SetIntensity(Value);
    };
    auto Move=[&](FName Tag,double Y,double Z) {
        if (auto* Piece=Inn(Tag)) {
            const FVector To(Piece->GetActorLocation().X,Y,Z);
            if (!To.Equals(Piece->GetActorLocation(),.002)) Piece->SetActorLocation(To);
        }
    };
    SetLamp(TEXT("InnChandelier"),Hotel.Overhead?(Hotel.Scare>0. && FMath::Sin(Hotel.Clock*18.)<-.62?920:3250):0);
    SetLamp(TEXT("InnShade"),Hotel.Side?2120:0);
    if (auto* Key=Inn(TEXT("InnKey"))) {
        Key->SetActorHiddenInGame(Hotel.Key);
        Key->SetActorEnableCollision(!Hotel.Key);
    }
    if (auto* Switch=Inn(TEXT("InnPiano"))) {
        const FRotator Rot(0,-90,Hotel.Overhead?3.:-5.);
        if (!Switch->GetActorRotation().Equals(Rot,.01)) Switch->SetActorRotation(Rot);
    }
    static const FName Cases[]={TEXT("InnCase0"),TEXT("InnCase1"),TEXT("InnCase2")};
    for (int I=0;I<3;++I) {
        auto* Case=Inn(Cases[I]);
        if (!Case) continue;
        const double Pulse=Hotel.Checked==I?FMath::Sin(PI*Hotel.Latch/.46):0.;
        const bool Released=Hotel.Delivered && Hotel.Guest==I;
        const FRotator Lean(0.,-7.+8*I+(Released?8.:0.),(Released?-11.:-3.)*Pulse);
        if (!Case->GetActorRotation().Equals(Lean,.01)) Case->SetActorRotation(Lean);
    }
    static const FName Face[2][2]={{TEXT("InnSlide00"),TEXT("InnSlide01")},{TEXT("InnSlide10"),TEXT("InnSlide11")}};
    static const FName Front[]={TEXT("InnGate0"),TEXT("InnGate1")};
    static const FName Back[]={TEXT("InnBack0"),TEXT("InnBack1")};
    static const FName Platform[]={TEXT("InnCar0"),TEXT("InnCar1")};
    static const FName Indicator[]={TEXT("InnSignal0"),TEXT("InnSignal1")};
    for (int I=0;I<2;++I) {
        const double Y=CabY(I),Open=Hotel.Door(I);
        const bool Chosen=Hotel.Carries(I);
        const double Z=Hotel.Z(I);
        Move(Face[I][0],Y-50*Open,0);
        Move(Face[I][1],Y+50*Open,0);
        Move(Platform[I],Y,Z-9);
        const double Side=I?1.:-1.;
        Move(I?TEXT("InnPanel1"):TEXT("InnPanel0"),Side*228.,Z+99.);
        Move(I?TEXT("InnButton1"):TEXT("InnButton0"),Side*222.,Z+111.);
        Move(I?TEXT("InnRoof1"):TEXT("InnRoof0"),Y,Z+243.);
        Move(I?TEXT("InnCage1"):TEXT("InnCage0"),Side*218.,Z+171.);
        Move(I?TEXT("InnGlow1"):TEXT("InnGlow0"),Side*171.,Z+185.);
        const bool Shut=Chosen && Hotel.Sealed>=1.;
        if (auto* Door=Inn(Front[I])) {
            Door->SetActorHiddenInGame(!Shut);
            Door->SetActorEnableCollision(Shut);
        }
        Move(Front[I],Y,117+Z);
        Move(Back[I],Y,117+Z+(Chosen?249.*Hotel.Back:0.));
        SetLamp(Indicator[I],Open*(I==Hotel.Express?354:182));
    }
    for (int I=0;I<2;++I) {
        const bool Active=Hotel.Down() && Hotel.Hot(CabY(I));
        if (Plumes.IsValidIndex(I)) Plumes[I]->SetVisibility(Active);
        if (auto* Steam=Inn(I?TEXT("InnFog1"):TEXT("InnFog0"));Steam && Steam->IsHidden()==Active)
            Steam->SetActorHiddenInGame(!Active);
        SetLamp(I?TEXT("InnHeat1"):TEXT("InnHeat0"),Active?1102.+100.*FMath::Cos(Hotel.Drive*7.):0.);
    }
    const bool Fog=Hotel.Spray();
    if (Plumes.IsValidIndex(2)) Plumes[2]->SetVisibility(Fog);
    if (auto* Spray=Inn(TEXT("InnMist"));Spray && Spray->IsHidden()==Fog)
        Spray->SetActorHiddenInGame(!Fog);
    SetLamp(TEXT("InnCold"),Fog?1470.+71.*FMath::Sin(Hotel.Clock*11.):39.);
    SetLamp(TEXT("InnRinseLamp"),Hotel.Drained?(Fog?83.:12.):198.);
    if (auto* Wheel=Inn(TEXT("InnRinse"))) {
        const double Turn=Hotel.Drained?FMath::SmoothStep(0.,.57,DAHotel::State::Capacity-Hotel.Rinse):0.;
        Wheel->SetActorRotation(FRotator(0.,90.,-151.*Turn));
    }
    SetLamp(TEXT("InnBaitBulb"),Hotel.Lure>0.?2650:73);
    Move(TEXT("InnShutter"),0,-460+309*Hotel.Shutter);
    if (auto* Wheel=Inn(TEXT("InnHandle"))) Wheel->SetActorRotation(FRotator(0,0,Hotel.Diverted?130.-Hotel.Pressure*118.:0));
    if (auto* Fan=Inn(TEXT("InnFan"))) {
        const FQuat Turn(FVector::ForwardVector,FMath::Fmod(Hotel.Fan?Hotel.Clock*10.:0.,2.*PI));
        const FVector Pivot(8823,-391,-430.8);
        Fan->SetActorLocationAndRotation(Pivot+Turn.RotateVector({0,0,-61.2}),Turn*FRotator(0,90,0).Quaternion());
    }
    for(int I=0;I<2;++I) {
        const bool Large=I==1;
        const double Time=Hotel.Clock,Phase=Time*(Large?(Brood.Hunting()?31.:17.):(Hotel.Slide>0.?29.:13.));
        const double Facing=Large?Matron.Angle:FMath::Lerp(192.,119.,Hotel.Slide);
        const FQuat BodyTurn=FRotator(Large?-7.:6.,90.+Facing,6.*FMath::Sin(Phase*.25)).Quaternion();
        const FVector Centre=Large?Matron.Feet+FVector(0,0,154.+11.*FMath::Sin(Phase*.49)):ScoutPlace(Hotel);
        for (int K=0;K<5;++K) {
            AActor* Part=Inn(WingTags[I][K]);
            if (!Part) continue;
            const double Swing=K?(K%2==1?1.:-1.)*((K>2?.41:.72)*FMath::Sin(Phase-(K>2?.48:0.))+.14):0.;
            Part->SetActorLocationAndRotation(Centre,BodyTurn*FQuat(FVector::RightVector,Swing));
        }
    }
}

void ADADesk::FlyHotel(double Dt) {
    if (!Matron.Ready || !Hotel.Down() || (!InCrew() && Caught())) return;
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    const FVector Position=Matron.Feet+FVector(0,0,151);
    ADAOperator* Seen=nullptr;
    double Best=DBL_MAX,Gap=DBL_MAX,NearestSignal=DBL_MAX;
    FVector Food=MothBait;
    for(auto* Reader:Players) {
        auto* Rider=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Flare=Reader->LightBait();
        const auto Dist=FVector::DistSquared(Flare,Position);
        if(Flare.Z<-389 && Flare.X>6430 && Flare.X<8760 && FMath::Abs(Flare.Y)<1090 &&
            Dist<NearestSignal && !GetWorld()->LineTraceTestByChannel(Position,Flare,ECC_Visibility,
                FCollisionQueryParams(NAME_None,false,Rider))) {
            NearestSignal=Dist;Food={Flare.X,Flare.Y,BoilerFloor};
        }
        const auto Here=Rider->GetActorLocation();
        if(Here.X<=6360 || Here.X>=8900 || Here.Z>=-393)continue;
        const auto Head=Reader==this?Rider->Eye->GetComponentLocation():Here+FVector(0,0,Rider->bIsCrouched?47:70);
        const auto Ray=Head-Position;
        const double Range=Ray.Size();
        const bool Front=(FRotator(0,Matron.Angle,0).Vector()|Ray.GetSafeNormal2D())>.24;
        const bool Fast=Rider->GetVelocity().Size2D()>340;
        const bool Lit=InCrew()?bool(Rider->Wear&8):Rider->Lit();
        const bool Alarm=Hotel.Alarm>0 || Reader->FootAlarm>0;
        if (!Brood.Notice(true,Front,Fast,Lit,Rider->bIsCrouched,Alarm,Range*.01))continue;
        if (Hotel.Obscured(Position.X,Position.Y,Position.Z,Head.X,Head.Y,Head.Z,Lit,Fast,Alarm))continue;
        if(GetWorld()->LineTraceTestByChannel(Position,Head,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Rider)))continue;
        // Contact and a nearby face always outweigh the lure. Hysteresis
        // only breaks ties between more distant visible passengers.
        const double Rating=Range-(Range>350 && Matron.Tracked==Rider?110.:0.);
        if(Rating<Best){Seen=Rider;Best=Rating;Gap=Range;}
    }
    const HF Before=Brood.Mode;
    if (Seen) {
        const auto Here=Seen->GetActorLocation();
        Matron.Last={FMath::Clamp(Here.X,6480.,8710.),FMath::Clamp(Here.Y,-1084.,1084.),BoilerFloor};
        if(Matron.Tracked!=Seen)Matron.Repath=LostPath=0.;
        Matron.Tracked=Seen;
    }
    const bool Arrived=FVector::Dist2D(Matron.Last,Matron.Feet)<72. || LostPath>1.1;
    Brood.Tick(Dt,Seen!=nullptr,Hotel.Lure>0 || NearestSignal<DBL_MAX,Gap<224,Arrived,FVector::Dist2D(Matron.Feet,Perch)<41.);
    if (Brood.Mode!=Before) {
        Matron.Repath=LostPath=0.;
        Matron.Points.Reset();Matron.Next=0;
    }
    if (Seen && Gap<110 && Brood.Hunting()) {
        if(InCrew())DieHere(Seen);else FailHotel(false);
        return;
    }
    if (Brood.Mode==HF::Search || Brood.Mode==HF::Watch) {
        Matron.Angle=Brood.Mode==HF::Search?Matron.Angle+Dt*64.:181.+34.*FMath::Sin(Hotel.Clock*.85);
        return;
    }
    const FVector Goal=Brood.Mode==HF::Feeding?Food:Brood.Mode==HF::Return?Perch:Matron.Last;
    Matron.Repath-=Dt;
    if (FVector::Dist2D(Goal,Matron.Feet)<24) return;
    if (Matron.Repath<=0) {
        Matron.Repath=.21;
        Matron.Points.Reset();Matron.Next=0;
        if (!Matron.Graph.Path(Matron.Feet,Goal,Matron.Points)) Matron.Points.Reset();
    }
    double Left=Dt*(Brood.Mode==HF::Hunt?436.:Brood.Mode==HF::Feeding?322.:196.);
    const FVector Original=Matron.Feet;
    while (Left>0 && Matron.Points.IsValidIndex(Matron.Next)) {
        const FVector Delta=Matron.Points[Matron.Next]-Matron.Feet;
        if (Delta.Size()<.5) {++Matron.Next;continue;}
        const double Step=FMath::Min3(Left,Delta.Size(),24.);
        const FVector To=Matron.Feet+Delta.GetSafeNormal()*Step;
        if (!Matron.Graph.Free(Matron.Feet,To)) {Matron.Repath=0;break;}
        Matron.Feet=To;Left-=Step;
    }
    const FVector Motion=Matron.Feet-Original;
    if (Motion.Size2D()<.03) LostPath+=Dt;
    else {
        LostPath=0.;
        Matron.Angle=FMath::FixedTurn(Matron.Angle,Motion.Rotation().Yaw,360.*Dt);
    }
}

void ADADesk::FailHotel(bool Steam) {
    if (Caught()) return;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    Agent->GetCharacterMovement()->StopMovementImmediately();
    RetryAt=GetWorld()->GetTimeSeconds()+2.12;
    PlayerCameraManager->StartCameraFade(0.f,1.f,.43f,FLinearColor::Black,true,true);
    Say(Steam?TEXT("管子在喷汽。等一阵，或者换边走。"):TEXT("听见振翅就关灯，别把它往身边引。"),2.f);
}
void ADADesk::ResetHotel() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation({6040,0,BoilerFloor+93},false,nullptr,ETeleportType::TeleportPhysics);
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    SetControlRotation(FRotator::ZeroRotator);
    Brood.Mode=HF::Return;
    Hotel.Alarm=Heat=LostPath=RetryAt=0;
    Matron.Points.Reset();Matron.Repath=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.45f,FLinearColor::Black,true,false);
    Say(Hotel.Fan?TEXT("卷帘还开着。"):TEXT("台灯还通电。按亮它，快走。"),3.f);
}

void ADADesk::HotelAmbience(const DAHotel::State& Before,HF Prior) {
    if(!GetPawn())return;
    const auto Here=GetPawn()->GetActorLocation();
    if (Before.Signal<1.6 && Hotel.Signal>=1.6) BaySound(TEXT("Elevator"),CarLights[Hotel.Express]);
    if (Before.Signal==0. && Hotel.Signal>0.) BaySound(TEXT("Chain"),CarLights[1-Hotel.Express]);
    if (Before.Phase==DAHotel::Lift::Closing && Hotel.Phase==DAHotel::Lift::Waiting)
        Say(TEXT("有人退了出去，电梯门又开了。"));
    if (Before.Phase==DAHotel::Lift::Moving && Hotel.Down()) {
        BaySound(TEXT("Catch"),Here);
        const int Riding=Here.Y>0.?1:0;
        Say(Riding!=Hotel.Express?TEXT("布草间。顺着运床单的斜槽往下。"):TEXT("锅炉房。灯下的飞蛾在守巢。"),4.f);
    }
    if (Hotel.CanSpin() && !Before.CanSpin()) {
        BaySound(TEXT("Catch"),{8793,-387,-497});
        Say(TEXT("压力降下来了。排风机能启动了。"));
    }
    if(Brood.Mode==HF::Hunt && Prior!=HF::Hunt && Prior!=HF::Search) {
        BaySound(TEXT("Rasp"),Matron.Feet+FVector(0,0,151),.94f);
        NextChirp=Hotel.Clock+2.9;
    }
    if(Hotel.Clock>NextChirp && Brood.Hunting()) {
        BaySound(TEXT("Rasp"),Matron.Feet+FVector(0,0,151),.68f);
        NextChirp=Hotel.Clock+3.8;
    }
    if (Hotel.Clock>NextFlutter) {
        const FVector Sound=Hotel.Down()?Matron.Feet+FVector(0,0,153):ScoutPlace(Hotel);
        if (FVector::Dist(Here,Sound)<2250.) BaySound(TEXT("Wings"),Sound,Hotel.Down()?.91f:.46f);
        NextFlutter=Hotel.Clock+(Brood.Hunting()?.39:Hotel.Down()?.72:1.28);
    }
    if (Hotel.Spray() && !Before.Spray())
        BaySound(TEXT("BleedHiss"),{DAHotel::State::JetX,DAHotel::State::JetY,DAHotel::State::JetZ},.65f);
    if (Hotel.Down() && Hotel.PipeOn() && Hotel.Clock>NextSteam) {
        BaySound(TEXT("BleedHiss"),{7480,Hotel.Diverted?820.:-820.,-432},.86f);
        NextSteam=Hotel.Clock+1.2;
    }
}

void ADADesk::TickHotel(float Dt) {
    if(!InCrew() && Caught())return;
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    SwingDoors(Dt,Players,Matron.Feet);
    bool Lit=false;
    for(auto* Reader:Players) {
        Reader->FootAlarm=FMath::Max(0.,Reader->FootAlarm-Dt);
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        if(Lit || Hotel.Key || !(InCrew()?bool(Agent->Wear&8):Agent->Lit()))continue;
        const auto Eye=Reader==this?Agent->Eye->GetComponentLocation():Agent->GetActorLocation()+FVector(0,0,Agent->bIsCrouched?47:70);
        const auto Aim=Reader==this?Agent->Eye->GetForwardVector():Reader->GetControlRotation().Vector();
        const auto ToShade=Shade-Eye;
        FCollisionQueryParams LampTrace(NAME_None,false,Agent);
        LampTrace.AddIgnoredActor(Inn(TEXT("InnSide")));
        Lit=ToShade.Size()<1090. && (ToShade.GetSafeNormal()|Aim)>.971 &&
            !GetWorld()->LineTraceTestByChannel(Eye,Shade,ECC_Visibility,LampTrace);
    }
    const auto Before=Hotel;
    const auto Prior=Brood.Mode;
    const bool Ready=Hotel.Phase!=DAHotel::Lift::Closing || Boarding(Players)==Hotel.Cabins;
    Hotel.Tick(Dt,Ready,Lit);
    for(auto* Reader:Players) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Here=Agent->GetActorLocation();
        const bool Scald=Hotel.Down() && Here.Z<-352 && FMath::Abs(Here.X-7480)<153 &&
            FMath::Abs(FMath::Abs(Here.Y)-820)<201 && Hotel.Hot(Here.Y);
        const double OldHeat=Reader->Heat;
        Reader->Heat=FMath::Clamp(OldHeat+Dt*(Scald?1.:-.81),0.,2.);
        if(OldHeat<.16 && Reader->Heat>=.16) {
            if(Reader==this)Say(TEXT("烫！快离开白汽！"),1.2f);
            else Reader->ClientInfo(TEXT("烫！快离开白汽！"),1.2f);
        }
        if(Reader->Heat>1.45) {
            if(InCrew())DieHere(Agent);
            else {FailHotel(true);return;}
        }
    }
    FlyHotel(Dt);
    HotelAmbience(Before,Prior);
    PoseHotel();
}

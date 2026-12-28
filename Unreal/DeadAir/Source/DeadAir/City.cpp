#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using CAct=DACity::Action;
using CEvent=DACity::Result;
using CTrip=DACity::Journey;
using CCar=DACity::Car;
FName CityId(const TCHAR* Root,int I) {return FName(*FString::Printf(TEXT("City%s%d"),Root,I));}
const TCHAR* Badge(int I) {return I==0?TEXT("三角"):I==1?TEXT("菱形"):TEXT("十字");}
void RollCity(AActor* Vehicle,double Travel,double Radius) {
    if (FMath::Abs(Travel)<.001) return;
    TInlineComponentArray<UStaticMeshComponent*> Components(Vehicle);
    for (auto* C:Components) if (C->ComponentHasTag(TEXT("Hub")))
        C->AddLocalRotation(FQuat(FVector::ForwardVector,-Travel/Radius));
}
}

DACity::Device ADADesk::CityDevice(const AActor* Target) const {
    if (!InCity || Caught()) return {};
    // The cord runs the length of the bus. Once aboard the player can
    // watch the passing water towers without aiming back at the switch.
    if (City.Inside()) return {CAct::Cord};
    if (!Target || Target->Tags.IsEmpty()) return {};
    static const TMap<FName,DACity::Device> Devices={
        {TEXT("CityABell"),{CAct::Arrival}}, {TEXT("CityMap"),{CAct::Notice}},
        {TEXT("CityPunch0"),{CAct::Punch,0}}, {TEXT("CityPunch1"),{CAct::Punch,1}},
        {TEXT("CityPunch2"),{CAct::Punch,2}}, {TEXT("CityReader"),{CAct::Reader}},
        {TEXT("CityRideBell"),{CAct::Cord}}, {TEXT("CityVent"),{CAct::Bleed}},
        {TEXT("CityPump"),{CAct::Pump}}, {TEXT("CityCover"),{CAct::Cover}},
        {TEXT("CityLadder"),{CAct::Ladder}}};
    return Devices.FindRef(Target->Tags[0]);
}

const TCHAR* ADADesk::CityPrompt(const AActor* Focus) const {
    const auto D=CityDevice(Focus);
    switch (D.Kind) {
    case CAct::Arrival:return City.Ticket?TEXT("看票根"):TEXT("按铃取票");
    case CAct::Notice:return City.Stamped?TEXT("核对车票"):TEXT("看改线单");
    case CAct::Punch:return City.Stamped?nullptr:TEXT("打孔");
    case CAct::Reader:return City.Board?nullptr:TEXT("验票");
    case CAct::Cord:
        if (City.Phase==CTrip::Docked || City.Phase==CTrip::Closing || City.Requested) return nullptr;
        if (City.Late()) return TEXT("扳紧急开门把手");
        return City.Phase==CTrip::Riding?TEXT("拉下车铃"):City.Board?TEXT("拉发车铃"):nullptr;
    case CAct::Bleed:return City.Equalized?nullptr:City.Outlet?TEXT("切到进水"):TEXT("切到排水");
    case CAct::Pump:return City.Equalized?nullptr:City.Running?TEXT("停泵"):TEXT("启泵");
    case CAct::Cover:return City.Opened?nullptr:TEXT("掀井盖");
    case CAct::Ladder:return City.Cover>=1.?TEXT("顺梯子下去"):nullptr;
    default:return nullptr;
    }
}

void ADADesk::StartCity() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Field=Machinery->Attenuation;
    Field.bSpatialize=true;
    Field.AttenuationShapeExtents.X=131;
    Field.FalloffDistance=2130;
    Field.bEnableOcclusion=true;
    Field.OcclusionVolumeAttenuation=.36f;
    Field.OcclusionLowPassFilterFrequency=1870;
    for (auto Cue:{TEXT("Pages"),TEXT("Snap"),TEXT("Relay"),TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Crank"),
            TEXT("ImpactCar"),TEXT("Drive"),TEXT("Chain"),TEXT("Tilt"),TEXT("Runoff"),TEXT("BleedHiss"),
            TEXT("Sluice"),TEXT("Catch"),TEXT("CallBell"),TEXT("Wind")}) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FString Name=It->Tags[0].ToString();
        if (!Name.StartsWith(TEXT("City"))) continue;
        CityParts.Add(It->Tags[0],*It);
        const bool Shuttle=Name.StartsWith(TEXT("CityRide"));
        if (!Shuttle && !Name.StartsWith(TEXT("CityAdoor"))) continue;
        double Slide=0.;
        if (Name.Contains(TEXT("door"))) {
            if (Name.EndsWith(TEXT("FrontA"))) Slide=48.;
            else if (Name.EndsWith(TEXT("FrontB"))) Slide=-51.;
            else Slide=Name.EndsWith(TEXT("Centre"))?-136.:105.;
        }
        TransitPieces.Add({*It,It->GetActorLocation(),Slide,Shuttle});
    }
    City.Notches=FMath::RandRange(0,2);
    City.Change=FMath::RandRange(0,2);
    City.Clock=FMath::FRandRange(0.,12.f);
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (!Hunter || !Hunter->StartGuide(GetPawn(),{City.GuideX,City.Cross,11}))
        UE_LOG(LogTemp,Error,TEXT("City guide could not load"));
    Say(TEXT("Level 11    无垠城市    /    驾驶座上没人。车门关着。"),4.6f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        City.Notches=1;City.Change=2;City.Clock=3.52;
    }
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"))) {
        City.Notches=2;City.Change=2;City.Clock=.93;
    }
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            GetPawn()->FindComponentByClass<UCharacterMovementComponent>()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        if (Shot==TEXT("Aboard")) View({-2531,-1962,198},-7,33);
        else {City.FirstDoor=1.; City.Ticket=true;}
        if (Shot==TEXT("Timetable")) {City.Studied=true;View({-1889,-1704,177},-5,78);}
        if (Shot==TEXT("RoadIsland")) View({-1021,-993,177},-3,32);
        if (Shot==TEXT("Interchange")) View({1504,-1883,176},-2,64);
        if (Shot==TEXT("Guide")) {
            City.GuideX=-1010;City.Leg=1;
            View({-1440,-1064,139},-9,25);
        }
        if (Shot==TEXT("Shuttle")) {
            City.Board=true;City.Door=1.;
            View({2856,-815,179},-4,146);
        }
        if (Shot==TEXT("StopRequest")) {
            City.Board=true; City.Phase=CTrip::Riding;
            City.Ride=11.1;
            View({2165,City.Position()+38,198},1,8);
        }
        if (Shot==TEXT("CityRide")) {
            City.Board=City.Studied=City.Stamped=true;
            City.GuideX=1280.; City.Leg=5;
            City.Door=1.; City.Phase=CTrip::Closing;
            BusSeat=FVector(5.,38.,128.15);
            View({2165,City.Position()+38.,198.15},-3,8);
        }
        if (Shot==TEXT("TankFarm") || Shot==TEXT("BelowGrade") || Shot==TEXT("Runoff")) {
            City.Ride=City.RideSeconds;City.Board=true;City.Door=1.;City.Phase=CTrip::Docked;
            if (Shot==TEXT("TankFarm")) View({2581,8590,174},-6,8);
            if (Shot==TEXT("Runoff")) View({4623,8680,-44},-5,31);
            if (Shot==TEXT("BelowGrade")) {
                City.Opened=true;City.Cover=1.;
                View({5380,8721,-60},-51,48);
            }
        }
    }
#endif
    PoseCity(0,true);
    PreviousFeet=GetPawn()->GetActorLocation();
}

#if WITH_EDITOR
void ADADesk::QueueRideSample(int32 Count,bool Done) {
    // Queue one movement update for the next player tick after warm-up.
    // Replaying a fixed journey never changes the wall clock used for FPS.
    if (!Done && Count>0) {RideSampleStep=(DACity::Route::RideSeconds+1.50)/Count;return;}
    const double Travel=GetPawn()->GetActorLocation().Y-BusSeat.Y-City.Origin;
    const bool Pass=InCity && RideSamples==Count && City.Requested && City.Phase==CTrip::Docked &&
        City.Door==1. && FMath::Abs(Travel-(City.Destination-City.Origin))<.1;
    UE_LOG(LogTemp,Display,TEXT("CityRide steps=%d travel=%.1f %s"),RideSamples,Travel,Pass?TEXT("PASS"):TEXT("FAIL"));
}
#endif

void ADADesk::UseCity(AActor* Target) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    const auto Device=CityDevice(Target);
    const auto At=Agent->GetActorLocation();
    const bool Aboard=City.Inside() || (FMath::Abs(At.X-2160.)<83 && FMath::Abs(At.Y-City.Position())<510 &&
        Agent->GetMovementBase() && Agent->GetMovementBase()->GetOwner()==StopPart(TEXT("CityRideDeck")));
    const auto Here=City.Inside() || !Target?At:Target->GetActorLocation();
    const bool HadStub=City.Ticket;
    const auto Result=City.Touch(Device,Aboard);
    switch (Result) {
    case CEvent::Slip:
        if (!HadStub) BaySound(TEXT("OpenLatch"),Here);
        BaySound(TEXT("Pages"),Here,.71f);
        Say(FString::Printf(TEXT("票根上有%d个缺口。背面盖着报亭的章。"),City.Notches+1),4.1f);break;
    case CEvent::Bare:
        Say(Device.Kind==CAct::Reader?TEXT("票没打孔。街对面的报亭还开着。"):TEXT("先把票根压在改线单上。"));break;
    case CEvent::Study:
        BaySound(TEXT("Pages"),Here);
        Say(City.Stamped?FString::Printf(TEXT("车票上多了一个%s孔。"),Badge(City.Stop())):
            FString::Printf(TEXT("票根压在第%d行。线路从左往右看。"),City.Notches+1),4.4f);break;
    case CEvent::Wrong:
        BaySound(TEXT("Catch"),Here);
        Say(TEXT("压不下去。两条线交叉的地方没有换乘点。"),2.9f);break;
    case CEvent::Stamped:
        BaySound(TEXT("Snap"),Here);
        Say(FString::Printf(TEXT("打出了%s孔。对面站台的验票机亮了。"),Badge(City.Stop())),3.6f);break;
    case CEvent::Admit:
        BaySound(TEXT("OpenLatch"),{2282,-350,137});
        Say(TEXT("车门开了。车厢里挂着一根发车铃绳。"),3.8f);break;
    case CEvent::Inside:Say(TEXT("在车厢过道里站稳再拉铃。"),1.6f);break;
    case CEvent::Depart:
        Agent->GetCharacterMovement()->StopMovementImmediately();
        Agent->GetCharacterMovement()->DisableMovement();
        BusSeat=At-FVector(2160,City.Position(),0);
        BaySound(TEXT("ShutLatch"),Here);
        Say(TEXT("排水站要提前按铃。看右窗，等那座亮着灯的水塔。"),5.4f);break;
    case CEvent::Early:BaySound(TEXT("Snap"),Here);Say(TEXT("灯没对上，铃绳松了。"),1.32f);break;
    case CEvent::Requested:
        BaySound(TEXT("CallBell"),Here);Say(TEXT("下车灯亮了。前面是排水站。"),2.6f);break;
    case CEvent::Recover:
        Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        BaySound(TEXT("Crank"),Here);Say(TEXT("门锁松了。下坡能听见水声。"),3.1f);break;
    case CEvent::Flush:case CEvent::Close:
        BaySound(TEXT("Crank"),Here);Say(City.Outlet?TEXT("水流转向了出水管。"):TEXT("进水管接通了。"),2.2f);break;
    case CEvent::Hold:BaySound(TEXT("Relay"),Here);Say(TEXT("泵在转。表针经过绿漆时停泵。"),3.1f);break;
    case CEvent::Full:BaySound(TEXT("Catch"),Here);
        Say(City.Level>City.Band()?TEXT("井里水压太高。得排点水。"):TEXT("水排多了。把阀门拧回进水。"),2.8f);break;
    case CEvent::Equal:BaySound(TEXT("BleedHiss"),Here);Say(TEXT("压力稳了。井盖底下响了一声。"),2.8f);break;
    case CEvent::Lift:BaySound(TEXT("Chain"),Here);break;
    case CEvent::Climb:TravelTo(TEXT("/Game/Generated/L034"));break;
    default:return;
    }
    PoseCity(City.Clock,true);
}

void ADADesk::PoseCity(double Before,bool Force) {
    auto Visible=[&](FName Tag,bool On) {
        if (auto* Part=StopPart(Tag);Part && Part->IsHidden()==On) Part->SetActorHiddenInGame(!On);
    };
    auto Place=[&](FName Tag,FVector At) {
        if (auto* Part=StopPart(Tag);Part && !Part->GetActorLocation().Equals(At,.001)) Part->SetActorLocation(At);
    };
    const double Travel=City.Position()-City.Origin;
    for (const auto& Part:TransitPieces) if (auto* Mesh=Part.Actor.Get()) {
        const double Gap=Part.Shuttle?City.Door:City.FirstDoor;
        const double Slide=FMath::SmoothStep(0.,1.,Gap);
        FVector New=Part.StartingPoint;
        New.Y+=(Part.Shuttle?Travel:0.)+Part.Slide*Slide;
        if (Part.Slide!=0.) New.X+=12.*FMath::Min(1.,Slide*5.);
        const auto Old=Mesh->GetActorLocation();
        if (!New.Equals(Old,.001)) {
            if (Mesh->ActorHasTag(TEXT("CityRideShell"))) RollCity(Mesh,New.Y-Old.Y,42.);
            Mesh->SetActorLocation(New);
        }
    }
    Place(TEXT("CityExitGate"),{2160,3190,184+391*FMath::SmoothStep(0.,1.,City.Ride)});
    if (Force) {
        // The interior lamps switch to travel power when the doors close.
        // Keep the window frames and cord visible in the flyover's shadow.
        if (auto* Light=StopPart(TEXT("CityRideLight")))
            if (auto* C=Light->FindComponentByClass<ULightComponent>()) C->SetIntensity(City.Inside()?1350.f:185.f);
        Visible(TEXT("CitySlip"),!City.Ticket);
        Visible(TEXT("CityValid"),City.Stamped);
        Visible(TEXT("CityRideLit"),City.Requested);
        for (int I=0;I<3;++I) {
            Visible(CityId(TEXT("Cut"),I),I<=City.Notches);
            Visible(CityId(TEXT("Label"),I),I==City.Stop());
            Visible(CityId(TEXT("Tower"),I),I==City.Tank());
            if (auto* Light=StopPart(CityId(TEXT("Halo"),I)))
                if (auto* C=Light->FindComponentByClass<ULightComponent>()) C->SetVisibility(I==City.Tank());
            for(int J=0;J<3;++J) Visible(FName(*FString::Printf(TEXT("CityPath%d%d"),I,J)),I==City.Change);
            for(int J=0;J<(I==0?3:I==1?4:2);++J) Visible(FName(*FString::Printf(TEXT("CityCode%d%d"),I,J)),I==City.Stop());
        }
        Place(TEXT("CityGaugeBand"),{5381,9432,-99.+120.*City.Band()});
        if (auto* Vent=StopPart(TEXT("CityVent"))) Vent->SetActorRotation(FRotator(0,90,City.Outlet?130:0));
        Visible(TEXT("CityPowered"),City.Running);
    }
    if (Force || City.Running) Place(TEXT("CityGaugeHand"),{5356,9430,-99.+120.*City.Level});
    if (Force || City.Opened) {
        const double Gap=FMath::SmoothStep(0.,1.,City.Cover);
        Place(TEXT("CityCover"),{5450+105*Gap,8800,-211+15*FMath::Min(1.,Gap*7.)});
    }
    const bool Sign=City.WalkSign();
    static const FName Cars[]={TEXT("CityCar0"),TEXT("CityCar1"),TEXT("CityCar2"),TEXT("CityCar3")};
    static const FName Signs[]={TEXT("CitySignal0"),TEXT("CitySignal1"),TEXT("CitySignal2"),TEXT("CitySignal3")};
    static const FName TrafficLights[]={TEXT("CityTraffic0"),TEXT("CityTraffic1"),TEXT("CityTraffic2"),
        TEXT("CityTraffic3"),TEXT("CityTraffic4"),TEXT("CityTraffic5")};
    for (int I=0;I<4;++I) {
        Visible(Signs[I],(I%2==1)==Sign);
        if (auto* Car=StopPart(Cars[I])) {
            const double New=CCar::Y(I,City.Clock),Old=Car->GetActorLocation().Y;
            if (FMath::Abs(New-Old)>.001) {
                if (FMath::Abs(New-Old)<4900) RollCity(Car,CCar::Direction(I)*(New-Old),33.4);
                Car->SetActorLocation(FVector(CCar::Lanes[I],New,1));
            }
        }
    }
    const int Colour=Sign?0:std::fmod(City.Clock,10.4)>9.21?1:2;
    for(int I=0;I<6;++I) Visible(TrafficLights[I],I%3==Colour);
    if (Hunter) {
        const double X=City.GuideX;
        const double Height=1.+10*FMath::SmoothStep(773.,821.,FMath::Abs(X))+
            14.1*(1.-FMath::SmoothStep(63.,108.,FMath::Abs(X)));
        Hunter->GuideTo({X,City.Cross,Height},
            float(FMath::Max(0.,City.Clock-Before)),City.Leg==1 || City.Leg==3,City.Leg==5);
    }
}

void ADADesk::ResetCity() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    PreviousFeet=City.Phase==CTrip::Docked?FVector(2596,8755,104):FVector(-1353,-1040,104);
    Agent->SetActorLocation(PreviousFeet,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-3,0,0));
    PlayerCameraManager->StartCameraFade(1.f,0.f,.39f,FLinearColor::Black,true,false);
    RetryAt=0;
    Say(City.Stamped?TEXT("车票还在。先看路，再看灯。"):TEXT("报亭在马路这边。"),2.6f);
}

void ADADesk::TickCity(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || !(Dt>0)) return;
    const FVector Current=Agent->GetActorLocation();
    const double Before=City.Clock;
    const bool Riding=City.Inside();
    const bool NearTower=City.BesideLight();
    const bool HadDoor=City.Door<1.;
    const double Feet=Current.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    CEvent Result=CEvent::None;
    // Fixed upper bound on each moving overlap. No loss of elapsed time
    // when the machine is too slow to render a frame in one simulation step.
    const int Blocks=FMath::Max(1,FMath::CeilToInt(Dt*30.f));
    bool Contact=false;
    for (int I=0;I<Blocks;++I) {
        const double Old=City.Clock;
        const auto State=City.Step(double(Dt)/Blocks);
        if (State!=CEvent::None) Result=State;
        if (!Riding && FMath::Abs(Current.X)<1050 && Feet<144 && Feet>-68) {
            const FVector A=FMath::Lerp(PreviousFeet,Current,double(I)/Blocks);
            const FVector B=FMath::Lerp(PreviousFeet,Current,double(I+1)/Blocks);
            for (int Lane=0;Lane<4;++Lane) Contact|=CCar::Hit(Lane,Old,City.Clock,A.X,A.Y,B.X,B.Y);
        }
    }
    PoseCity(Before,Result==CEvent::Arrived);
    if (Riding) {
        Agent->SetActorLocation(BusSeat+FVector(2160,City.Position(),0));
        const auto Here=Agent->GetActorLocation();
        if (Result==CEvent::Arrived) {
            Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
            BaySound(TEXT("OpenLatch"),Here);
            Say(TEXT("排水站到了。车门外有条下坡路。"),3.8f);
        } else if (Result==CEvent::Missed) {
            BaySound(TEXT("Catch"),Here);
            Say(TEXT("车停了，门还锁着。拉一下紧急把手。"),4.4f);
        } else if (!City.Requested && City.BesideLight() && !NearTower) {
            BaySound(TEXT("Relay"),Here,.46f);
        }
    }
    if (!Riding && (Contact || Current.Z<-380.)) {
        RetryAt=GetWorld()->GetTimeSeconds()+1.86f;
        Agent->GetCharacterMovement()->StopMovementImmediately();
        if (Contact) BaySound(TEXT("ImpactCar"),Current);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.22f,FLinearColor::Black,true,true);
        Say(Contact?TEXT("没听见引擎声。它就这么滑过来了。"):TEXT("脚底踩空了。"),1.8f);
    }
    if (HadDoor && City.Door==1. && City.Phase==CTrip::Boarding) {
        BaySound(TEXT("Relay"),{2241,-304,165},.78f);
    }
    if (City.Clock>=NextTone) {
        if (City.Phase==CTrip::Docked) {
            BaySound(City.Running?TEXT("Sluice"):TEXT("Runoff"),{5450,8800,-210},City.Running?.73f:.42f);
            NextTone=City.Clock+(City.Running?1.9:4.3);
        } else if (Riding) {
            BaySound(TEXT("Tilt"),Current,.18f);
            NextTone=City.Clock+4.82;
        } else {
            BaySound(TEXT("Wind"),{110,310,340},.31f);
            NextTone=City.Clock+7.4;
        }
    }
    PreviousFeet=Agent->GetActorLocation();
    if (GetWorld()->GetTimeSeconds()>=Until) Feedback.Reset();
}

#include "DAStation.h"
#include "DAPursuer.h"
#include "Footing.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "Materials/MaterialInterface.h"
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
// Caps and fittings have no collision. Keep the existing box as the single
// target for the ticket and stop request, including during spring travel.
void FitCallBell(AActor* Button,AActor* Plate) {
    if(!Button || !Plate)return;
    auto* Cap=Button->FindComponentByClass<UStaticMeshComponent>();
    auto* Back=Plate->FindComponentByClass<UStaticMeshComponent>();
    auto Finish=[](const TCHAR* Name) {
        return LoadObject<UMaterialInterface>(nullptr,*FString::Printf(
            TEXT("/Game/Imported/Surfaces/M_Transit%s.M_Transit%s"),Name,Name));
    };
    auto* Red=Finish(TEXT("Red"));
    auto* Seal=Finish(TEXT("Ink"));
    auto* Metal=Finish(TEXT("Alloy"));
    auto* Ochre=Finish(TEXT("Handle"));
    if(!Cap || !Back || !Red || !Seal || !Metal || !Ochre)return;
    Cap->SetMobility(EComponentMobility::Movable);
    Cap->SetMaterial(0,Red);
    Cap->SetCastShadow(true);
    Button->SetActorScale3D(FVector(.086,.035,.086));
    Back->SetMaterial(0,Ochre);
    const FVector Centre=Button->GetActorLocation();
    auto Fitting=[&](FVector Offset,FVector Size,UMaterialInterface* Material,double Pitch=0.) {
        auto* C=NewObject<UStaticMeshComponent>(Plate);
        C->SetMobility(EComponentMobility::Movable);
        C->SetStaticMesh(Cap->GetStaticMesh());
        C->SetMaterial(0,Material);
        C->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        C->SetCanEverAffectNavigation(false);
        C->SetGenerateOverlapEvents(false);
        C->SetWorldTransform(FTransform(FRotator(Pitch,0,0),Centre+Offset,Size*.01));
        C->AttachToComponent(Back,FAttachmentTransformRules::KeepWorldTransform);
        C->ComponentTags.Add(TEXT("BellTrim"));
        C->RegisterComponent();
    };
    Fitting({0,.96,0},{12.6,3.54,12.6},Metal);
    Fitting({0,.41,0},{10.44,2.72,10.44},Seal);
    for(double Side:{-1.,1.}) {
        FVector Point(6.25*Side,1.36,Side*10.1-1.);
        Fitting(Point,{1.35,.74,1.35},Metal);
        Fitting(Point-FVector(0,.34,0),{1.02,.086,.14},Seal,Side>0.?32.:-13.);
    }
}
void RollCity(AActor* Vehicle,double Travel,double Radius) {
    if (FMath::Abs(Travel)<.001) return;
    TInlineComponentArray<UStaticMeshComponent*> Components(Vehicle);
    for (auto* C:Components) if (C->ComponentHasTag(TEXT("Hub")))
        C->AddLocalRotation(FQuat(FVector::ForwardVector,-Travel/Radius));
}
}

DACity::Device ADADesk::CityDevice(const AActor* Target) const {
    if (!InCity || (!InCrew() && Caught())) return {};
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
        {TEXT("CityLadder"),{CAct::Ladder}},
        {TEXT("CityRequest0"),{CAct::Crossing,0}}, {TEXT("CityRequest1"),{CAct::Crossing,1}}};
    return Devices.FindRef(Target->Tags[0]);
}

const TCHAR* ADADesk::CityPrompt(const AActor* Focus) const {
    const auto D=CityDevice(Focus);
    switch (D.Kind) {
    case CAct::Crossing:return City.Ticket && !City.Pending() && City.Phase==CTrip::Boarding?
        TEXT("拉下过街开关"):nullptr;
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
        if(Name==TEXT("TransitFill") || Name==TEXT("CityRideLight") || Name==TEXT("CityALight")) {
            if(auto* Lamp=It->FindComponentByClass<UPointLightComponent>()) {
                const FVector At=It->GetActorLocation();
                if(At.Y>7500. && At.Z>100.) {
                    // The three pump-room lights are fluorescent tubes. Keep
                    // their highlights aligned with the metal housings.
                    Lamp->SetWorldRotation(FRotator(90,0,0));
                    Lamp->SetSourceLength(94.f);
                    Lamp->SetSourceRadius(5.8f);
                    Lamp->SetSoftSourceRadius(13.f);
                    Lamp->SetSpecularScale(.83f);
                    Lamp->SetVolumetricScatteringIntensity(.52f);
                    Lamp->SetTemperature(At.Y>9000.?5670.f:At.X<5300.?3670.f:4310.f);
                    if(At.X>5300.) {
                        Lamp->SetCastShadows(true);
                        Lamp->ContactShadowLengthInWS=true;
                        Lamp->ContactShadowLength=12.f;
                        Lamp->MarkRenderStateDirty();
                    }
                } else if(Name!=TEXT("TransitFill")) {
                    Lamp->SetWorldRotation(FRotator(0,0,90));
                    Lamp->SetSourceRadius(9.f);
                    Lamp->SetSourceLength(232.f);
                    Lamp->SetAttenuationRadius(451.f);
                    Lamp->SetTemperature(4470.f);
                    Lamp->SetSpecularScale(.56f);
                }
            }
        }
        if (!Name.StartsWith(TEXT("City"))) continue;
        CityParts.Add(It->Tags[0],*It);
        const bool Shuttle=Name.StartsWith(TEXT("CityRide"));
        if (Name==TEXT("CityRideButton") || (!Shuttle && !Name.StartsWith(TEXT("CityAdoor")))) continue;
        double Slide=0.;
        if (Name.Contains(TEXT("door"))) {
            if (Name.EndsWith(TEXT("FrontA"))) Slide=48.;
            else if (Name.EndsWith(TEXT("FrontB"))) Slide=-51.;
            else Slide=Name.EndsWith(TEXT("Centre"))?-136.:105.;
        }
        TransitPieces.Add({*It,It->GetActorLocation(),Slide,Shuttle});
    }
    FitCallBell(StopPart(TEXT("CityAButton")),StopPart(TEXT("CityABack")));
    FitCallBell(StopPart(TEXT("CityRideButton")),StopPart(TEXT("CityRideBack")));
    if(auto* Pump=StopPart(TEXT("CityPump"))) {
        auto* Mist=NewObject<ULocalFogVolumeComponent>(Pump);
        Mist->SetMobility(EComponentMobility::Movable);
        Mist->SetWorldLocation({5448,8771,-153});
        Mist->SetWorldScale3D(FVector(.87));
        Mist->SetHeightFogExtinction(0.f);
        Mist->SetRadialFogExtinction(.24f);
        Mist->SetFogAlbedo(FLinearColor(.55,.65,.69));
        Mist->RegisterComponent();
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
        if (Shot==TEXT("Refuge") || Shot==TEXT("Standstill")) {
            City.RequestAt=2.;City.Clock=18.;
            if(Shot==TEXT("Refuge"))View({-1026,1287,162},-7,-58);
            else View({-1240,1810,181},-5,-9);
        }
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

bool ADADesk::OnShuttleDeck(const ADAOperator* Person)const {
    if(!Person || Person->Fallen)return false;
    const FVector At=Person->GetActorLocation();
    const auto* BaseComponent=DAFooting::Surface(Person);
    return FMath::Abs(At.X-2160.)<83. && FMath::Abs(At.Y-City.Position())<510. &&
        BaseComponent && BaseComponent->GetOwner()==StopPart(TEXT("CityRideDeck"));
}

void ADADesk::UseCity(AActor* Target,ADADesk* Caller) {
    if(!Caller)Caller=this;
    auto* Agent=Cast<ADAOperator>(Caller->GetPawn());
    if(!Agent || Agent->Fallen)return;
    const auto Device=CityDevice(Target);
    const auto At=Agent->GetActorLocation();
    const bool Aboard=City.Inside()?(!InCrew() || Agent->OnShuttle):OnShuttleDeck(Agent);
    const auto Here=City.Inside() || !Target?At:Target->GetActorLocation();
    if(InCrew() && Device.Kind==CAct::Cord && City.Phase==CTrip::Boarding && Aboard) {
        for(auto* Reader:LivingReaders())if(!OnShuttleDeck(Cast<ADAOperator>(Reader->GetPawn()))) {
            Announce(TEXT("还有人没上车。站进车厢过道，再拉铃。"),2.4f);
            return;
        }
    }
    const bool HadStub=City.Ticket;
    const auto Result=City.Touch(Device,Aboard);
    if(Result==CEvent::None)return;
    if(Result==CEvent::Climb){TravelTo(TEXT("/Game/Generated/L034"));return;}
    if(Result==CEvent::Depart) {
        if(InCrew()) {
            for(auto* Reader:LivingReaders()) {
                auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
                Who->Aisle=Who->GetActorLocation()-FVector(2160,City.Position(),0);
                Who->MoveWithDeck(City.Position(),true);
                Who->ForceNetUpdate();
            }
        } else {
            Agent->GetCharacterMovement()->StopMovementImmediately();
            Agent->GetCharacterMovement()->DisableMovement();
            BusSeat=At-FVector(2160,City.Position(),0);
        }
    }
    if(Result==CEvent::Recover) {
        if(InCrew())CarryRiders();
        else Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    }
    const uint8 Details=City.Notches | (City.Stop()<<2) | (HadStub<<4) | ((Device.Kind==CAct::Reader)<<5) |
        (City.Stamped<<6) | ((Result==CEvent::Full?City.Level>City.Band():City.Outlet)<<7);
    CityCue(Result,Here,Details);
    PoseCity(City.Clock,true);
}

void ADADesk::CityCue(CEvent Result,FVector Here,uint8 Details) {
    SceneCue(Details,uint8(Result),Here);
    switch (Result) {
    case CEvent::Slip:
        if (!(Details&16)) BaySound(TEXT("OpenLatch"),Here);
        BaySound(TEXT("Pages"),Here,.71f);
        Say(FString::Printf(TEXT("票根上有%d个缺口。背面盖着报亭的章。"),(Details&3)+1),4.1f);break;
    case CEvent::Bare:
        Say((Details&32)?TEXT("票没打孔。街对面的报亭还开着。"):TEXT("先把票根压在改线单上。"));break;
    case CEvent::Study:
        BaySound(TEXT("Pages"),Here);
        Say((Details&64)?FString::Printf(TEXT("车票上多了一个%s孔。"),Badge((Details>>2)&3)):
            FString::Printf(TEXT("票根压在第%d行。线路从左往右看。"),(Details&3)+1),4.4f);break;
    case CEvent::Wrong:
        BaySound(TEXT("Catch"),Here);
        Say(TEXT("压不下去。两条线交叉的地方没有换乘点。"),2.9f);break;
    case CEvent::Stamped:
        BaySound(TEXT("Snap"),Here);
        Say(FString::Printf(TEXT("打出了%s孔。对面站台的验票机亮了。"),Badge((Details>>2)&3)),3.6f);break;
    case CEvent::Admit:
        BaySound(TEXT("OpenLatch"),{2282,-350,137});
        Say(TEXT("车门开了。车厢里挂着一根发车铃绳。"),3.8f);break;
    case CEvent::Inside:Say(TEXT("在车厢过道里站稳再拉铃。"),1.6f);break;
    case CEvent::Depart:
        BaySound(TEXT("ShutLatch"),Here);
        Say(TEXT("排水站要提前按铃。看右窗，等那座亮着灯的水塔。"),5.4f);break;
    case CEvent::Early:BaySound(TEXT("Snap"),Here);Say(TEXT("灯没对上，铃绳松了。"),1.32f);break;
    case CEvent::Requested:
        BaySound(TEXT("CallBell"),Here);Say(TEXT("下车灯亮了。前面是排水站。"),2.6f);break;
    case CEvent::Recover:
        BaySound(TEXT("Crank"),Here);Say(TEXT("门锁松了。下坡能听见水声。"),3.1f);break;
    case CEvent::Flush:case CEvent::Close:
        BaySound(TEXT("Crank"),Here);Say((Details&128)?TEXT("水流转向了出水管。"):TEXT("进水管接通了。"),2.2f);break;
    case CEvent::Hold:BaySound(TEXT("Relay"),Here);Say(TEXT("泵在转。表针经过绿漆时停泵。"),3.1f);break;
    case CEvent::Full:BaySound(TEXT("Catch"),Here);
        Say((Details&128)?TEXT("井里水压太高。得排点水。"):TEXT("水排多了。把阀门拧回进水。"),2.8f);break;
    case CEvent::Equal:BaySound(TEXT("BleedHiss"),Here);Say(TEXT("压力稳了。井盖底下响了一声。"),2.8f);break;
    case CEvent::Lift:BaySound(TEXT("Chain"),Here);break;
    case CEvent::Arrived:
        BaySound(TEXT("OpenLatch"),Here);Say(TEXT("排水站到了。车门外有条下坡路。"),3.8f);break;
    case CEvent::Missed:
        BaySound(TEXT("Catch"),Here);Say(TEXT("车停了，门还锁着。拉一下紧急把手。"),4.4f);break;
    case CEvent::Waiting:
        BaySound(TEXT("Snap"),Here);Say(TEXT("灯还没变。等四辆车都停下。"),2.75f);break;
    case CEvent::Released:
        BaySound(TEXT("Relay"),Here);Say(TEXT("报亭北面的车都停了。"),2.6f);break;
    case CEvent::Impact:BaySound(TEXT("ImpactCar"),Here);break;
    default:return;
    }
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
    // The first door and the dispatch bell already share replicated clocks.
    // Compress immediately, then let the switch return in 0.17 seconds.
    auto PlungerPosition=[&](FName Key,FName Base,double Time) {
        auto* Back=StopPart(Base);
        if(!Back)return;
        const double Depth=.64*(1.-FMath::SmoothStep(.045,.215,Time));
        Place(Key,Back->GetActorLocation()+FVector(0,-1.9+Depth,1.));
    };
    PlungerPosition(TEXT("CityAButton"),TEXT("CityABack"),City.Ticket?City.FirstDoor*.69:1.);
    PlungerPosition(TEXT("CityRideButton"),TEXT("CityRideBack"),City.Phase==CTrip::Closing?(1.-City.Door)*.69:1.);
    Place(TEXT("CityExitGate"),{2160,3190,184+391*FMath::SmoothStep(0.,1.,City.Ride)});
    if (Force) {
        // The interior lamps switch to travel power when the doors close.
        // Keep the window frames and cord visible in the flyover's shadow.
        if (auto* Light=StopPart(TEXT("CityRideLight")))
            if (auto* C=Light->FindComponentByClass<ULightComponent>()) C->SetIntensity(City.Inside()?1460.f:354.f);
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
    static const FName Handles[]={TEXT("CityPedal0"),TEXT("CityPedal1")};
    if(Force || City.Pending() || Before-City.RequestAt<DACity::Route::Period) {
        const double T=City.Clock-City.RequestAt;
        const double Dip=FMath::SmoothStep(0.,.16,T)*(1.-FMath::SmoothStep(37.,39.,T));
        for(auto Key:Handles)if(auto* Lever=StopPart(Key))Lever->SetActorRotation(FRotator(0,0,58.*Dip));
    }
    static const FName Cars[]={TEXT("CityCar0"),TEXT("CityCar1"),TEXT("CityCar2"),TEXT("CityCar3")};
    static const FName Signs[]={TEXT("CitySignal0"),TEXT("CitySignal1"),TEXT("CitySignal2"),TEXT("CitySignal3")};
    static const FName TrafficLights[]={TEXT("CityTraffic0"),TEXT("CityTraffic1"),TEXT("CityTraffic2"),
        TEXT("CityTraffic3"),TEXT("CityTraffic4"),TEXT("CityTraffic5")};
    for (int I=0;I<4;++I) {
        Visible(Signs[I],(I%2==1)==Sign);
        if (auto* Car=StopPart(Cars[I])) {
            const double New=CCar::Y(I,City.TrafficTime(I,City.Clock)),Old=Car->GetActorLocation().Y;
            if (FMath::Abs(New-Old)>.001) {
                if (FMath::Abs(New-Old)<4900) RollCity(Car,CCar::Direction(I)*(New-Old),33.4);
                Car->SetActorLocation(FVector(CCar::Lanes[I],New,1));
            }
        }
    }
    const int Colour=City.Pending()?(Sign?0:City.Stopped()?1:2):
        Sign?0:std::fmod(City.Clock,10.4)>9.21?1:2;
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

bool ADADesk::TrafficHit(FVector Start,FVector End,double Feet,double Prior,double Dt)const {
    if(Feet>=144. || Feet<=-68.)return false;
    // A new spawn or an explicit test placement has no meaningful swept
    // path from its old map position. Real crossings test both endpoints.
    if(FVector::Dist2D(Start,End)>FMath::Max(300.,720.*Dt))Start=End;
    if(FMath::Min(Start.X,End.X)>1050 || FMath::Max(Start.X,End.X)<-1050)return false;
    const int Count=FMath::Max(1,FMath::CeilToInt(Dt*30.));
    for(int I=0;I<Count;++I) {
        const double A=double(I)/Count,B=double(I+1)/Count;
        const FVector P=FMath::Lerp(Start,End,A),Q=FMath::Lerp(Start,End,B);
        for(int Lane=0;Lane<4;++Lane)if(CCar::Hit(Lane,
            City.TrafficTime(Lane,Prior+Dt*A),City.TrafficTime(Lane,Prior+Dt*B),P.X,P.Y,Q.X,Q.Y))return true;
    }
    return false;
}

void ADADesk::TickCity(float Dt) {
    if(!GetPawn() || !(Dt>0))return;
    const auto Old=City;
    CEvent Result=CEvent::None;
    const int Blocks=FMath::Max(1,FMath::CeilToInt(double(Dt)*30.));
    for(int I=0;I<Blocks;++I) {
        const auto State=City.Step(double(Dt)/Blocks);
        if(State!=CEvent::None)Result=State;
    }
    PoseCity(Old.Clock,Result==CEvent::Arrived);
    if (!Old.Safe() && City.Safe() && City.Phase==CTrip::Boarding)CityCue(CEvent::Released,{-929,1134,169},0);
    if(Old.Inside()) {
        if(InCrew())CarryRiders();
        else {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation(BusSeat+FVector(2160,City.Position(),0));
            if(Result==CEvent::Arrived)Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        }
        if(Result!=CEvent::None)CityCue(Result,{2160,City.Position(),163},0);
    }
    for(auto* Reader:LivingReaders()) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const FVector Here=Agent->GetActorLocation();
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const bool Contact=!Old.Inside() && TrafficHit(Reader->PreviousFeet,Here,Feet,Old.Clock,Dt);
        Reader->PreviousFeet=Here;
        if(Old.Inside() || (!Contact && Here.Z>=-380.))continue;
        if(Contact)CityCue(CEvent::Impact,Here,0);
        if(InCrew()) {
            DieHere(Agent);
            Reader->ClientInfo(Contact?TEXT("车没出声，过街先看两边。"):TEXT("脚底踩空了。"),2.4f);
            continue;
        }
        RetryAt=GetWorld()->GetTimeSeconds()+1.86f;
        Agent->GetCharacterMovement()->StopMovementImmediately();
        PlayerCameraManager->StartCameraFade(0.f,1.f,.22f,FLinearColor::Black,true,true);
        Say(Contact?TEXT("没听见引擎声。它就这么滑过来了。"):TEXT("脚底踩空了。"),1.8f);
    }
    CityAmbience(Old);
    if(GetWorld()->GetTimeSeconds()>=Until)Feedback.Reset();
}

void ADADesk::CityAmbience(const DACity::Route& Old) {
    const FVector Current(2160,City.Position()+98.,165);
    if(City.Phase==CTrip::Riding && !City.Requested && City.BesideLight() && !Old.BesideLight())
        BaySound(TEXT("Relay"),Current,.46f);
    if (Old.Door<1. && City.Door==1. && City.Phase==CTrip::Boarding) {
        BaySound(TEXT("Relay"),{2241,-304,165},.78f);
    }
    if (City.Clock>=NextTone) {
        if (City.Phase==CTrip::Docked) {
            BaySound(City.Running?TEXT("Sluice"):TEXT("Runoff"),{5450,8800,-210},City.Running?.73f:.42f);
            NextTone=City.Clock+(City.Running?1.9:4.3);
        } else if (City.Inside()) {
            BaySound(TEXT("Tilt"),Current,.18f);
            NextTone=City.Clock+4.82;
        } else {
            BaySound(TEXT("Wind"),{110,310,340},.31f);
            NextTone=City.Clock+7.4;
        }
    }
}

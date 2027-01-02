#include "DAStation.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/LightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Light.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"
#include "Materials/MaterialInstanceDynamic.h"

namespace {
void RollTyres(AActor* Body,double SignedCm) {
    // Radius of the source tyre is 33.4 cm. The local Y axis faces forward.
    TInlineComponentArray<UStaticMeshComponent*> Meshes(Body);
    const FQuat Turn(FVector::ForwardVector,-SignedCm/33.4);
    for (auto* Mesh:Meshes) if (Mesh->ComponentHasTag(TEXT("Hub"))) Mesh->AddLocalRotation(Turn);
}

void ParkFinish(AActor* Body,FDeckVehicle* Car=nullptr) {
    // Tint the imported body map, keeping its own UVs, AO and clear coat.
    // Use bay coordinates so a late join sees the same row of parked cars.
    const FLinearColor Tints[]={{2.9f,2.08f,1.32f},{.92f,1.38f,.78f},{3.4f,.68f,.42f},
        {1.24f,1.17f,1.02f},{4.1f,2.3f,1.03f},{.73f,.88f,1.f},{1.8f,1.6f,1.f}};
    const auto Place=Body->GetActorLocation();
    const int32 Pick=FMath::Abs(FMath::RoundToInt(Place.X/100. + Place.Z/60.))%UE_ARRAY_COUNT(Tints);
    TInlineComponentArray<UStaticMeshComponent*> Parts(Body);
    for(auto* Part:Parts)if(!Part->ComponentHasTag(TEXT("Hub"))) {
        for(int I=0;I<Part->GetNumMaterials();++I) {
            auto* Source=Part->GetMaterial(I);
            if(!Source)continue;
            const auto Key=Source->GetFName();
            if(Key==TEXT("paint_body") || Key==TEXT("paint")) {
                if(auto* Coat=Part->CreateDynamicMaterialInstance(I)) {
                    FLinearColor Base;
                    if(Source->GetVectorParameterValue(FMaterialParameterInfo(TEXT("BaseColorFactor")),Base))
                        Coat->SetVectorParameterValue(TEXT("BaseColorFactor"),Base*Tints[Pick]);
                    Coat->SetScalarParameterValue(TEXT("ClearCoatRoughnessFactor"),.11f+.025f*(Pick%4));
                    Coat->SetScalarParameterValue(TEXT("RoughnessFactor"),.32f+.043f*(Pick%3));
                }
            } else if(Key==TEXT("light_front") || Key==TEXT("light_rear")) {
                if(auto* Lamp=Part->CreateDynamicMaterialInstance(I)) {
                    Lamp->SetVectorParameterValue(TEXT("EmissiveFactor"),FLinearColor::Black);
                    if(Car)(Key==TEXT("light_front")?Car->FrontGlass:Car->RearGlass)=Lamp;
                }
            }
        }
    }
}
}

DAPark::Device ADADesk::ParkDevice(const AActor* Target) {
    if (Target) {
        static const FName Tags[]={TEXT("Donor"),TEXT("JumpPack"),TEXT("Roller"),TEXT("Winch"),
                                    TEXT("Reverser"),TEXT("Pay"),TEXT("Grid"),TEXT("GroundCall"),TEXT("RelayCall")};
        for (int I=0;I<UE_ARRAY_COUNT(Tags);++I)
            if (Target->ActorHasTag(Tags[I])) return static_cast<DAPark::Device>(I+1);
    }
    return DAPark::Device::None;
}

void FDeckVehicle::Lights(bool On) {
    if (Headlights==On || !Body.IsValid()) return;
    Headlights=On;
    const float Facing=Body->GetActorRightVector().X>0 ? 1.f : -1.f;
    const bool Reverse=Facing!=Motion.Sign;
    if(auto* Lens=FrontGlass.Get())Lens->SetVectorParameterValue(TEXT("EmissiveFactor"),
        On && !Reverse?FLinearColor(4.4f,3.75f,2.63f):FLinearColor::Black);
    if(auto* Lens=RearGlass.Get())Lens->SetVectorParameterValue(TEXT("EmissiveFactor"),
        On && Reverse?FLinearColor(3.6f,.35f,.13f):FLinearColor::Black);
    for (int I=0;I<2;++I) if (auto* Light=Lamps[I].Get()) {
        if (On) {
            Light->SetRelativeLocation(FVector(I?64:-64,Reverse?-249:249,Reverse?81:64));
            Light->SetRelativeRotation(FRotator(-6,Reverse?-90:90,0));
            Light->SetLightColor(Reverse?FLinearColor(1,.23f,.11f):FLinearColor(1,.84f,.62f));
            Light->SetIntensity(Reverse?725.f:1310.f);
        }
        Light->SetVisibility(On);
    }
}

void ADADesk::StartPark() {
    Parking.EntryTicket=FMath::RandBool();
    for (const TCHAR* Cue:{TEXT("EngineCar"),TEXT("ImpactCar"),TEXT("Chain"),TEXT("Lift"),TEXT("Bell")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->ActorHasTag(TEXT("ExitBank")) || It->ActorHasTag(TEXT("LitStrip"))) Mains.Add(*It);
        if (auto* Lamp=Cast<ALight>(*It)) {
            if (It->ActorHasTag(TEXT("CallLight"))) BellLights.Add(Lamp->GetLightComponent());
            if (It->ActorHasTag(TEXT("ExitBank")) &&
                FVector::DistSquared2D(It->GetActorLocation(),FVector(DAPark::StripX,DAPark::AisleY,0))<30.*30.) {
                RoadLight=Lamp->GetLightComponent();
                RoadLumens=RoadLight->Intensity;
                RoadTint=RoadLight->GetLightColor();
            }
            if (It->ActorHasTag(TEXT("LoopLamp"))) LoopLight=Lamp->GetLightComponent();
            if (It->ActorHasTag(TEXT("CircuitLamp"))) CircuitLight=Lamp->GetLightComponent();
            if (It->ActorHasTag(TEXT("GateBlue"))) BlueLight=Lamp->GetLightComponent();
            if (It->ActorHasTag(TEXT("GateAmber"))) AmberLight=Lamp->GetLightComponent();
        }
        if (It->ActorHasTag(TEXT("CallHandle"))) PullHandles.Add(*It);
        auto Lens=[&](const TCHAR* Tag,TWeakObjectPtr<UStaticMeshComponent>& Slot) {
            if(It->ActorHasTag(Tag))Slot=It->FindComponentByClass<UStaticMeshComponent>();
        };
        Lens(TEXT("CallLens"),CallLens); Lens(TEXT("LoopLens"),LoopLens);
        Lens(TEXT("CircuitLens"),CircuitLens); Lens(TEXT("BlueLens"),BlueLens); Lens(TEXT("AmberLens"),AmberLens);
        if (It->ActorHasTag(TEXT("EntryArm"))) EntryArm=*It;
        if (It->ActorHasTag(TEXT("ExitArm"))) ExitArm=*It;
        if (It->ActorHasTag(TEXT("Occupied"))) {Vacant.Add(*It);ParkFinish(*It);}
        if (It->ActorHasTag(TEXT("Roller"))) {Roller=*It;ParkFinish(*It);}
        if (!It->ActorHasTag(TEXT("Traffic"))) continue;
        auto& V=Traffic.AddDefaulted_GetRef();
        V.Body=*It;
        ParkFinish(*It,&V);
        V.Motion.X=It->GetActorLocation().X;
        TInlineComponentArray<UStaticMeshComponent*> Parts(*It);
        for(const auto* Part:Parts)if(Part->ComponentHasTag(TEXT("Hub"))) {
            const float Offset=Part->GetComponentLocation().X-V.Motion.X;
            V.AxleLow=FMath::Min(V.AxleLow,Offset);
            V.AxleHigh=FMath::Max(V.AxleHigh,Offset);
        }
        for (auto& Lamp:V.Lamps) {
            auto* C=NewObject<USpotLightComponent>(*It);
            C->SetMobility(EComponentMobility::Movable);
            C->SetupAttachment(It->GetRootComponent());
            C->SetVisibility(false);
            C->SetIntensityUnits(ELightUnits::Lumens);
            C->SetInnerConeAngle(13);
            C->SetOuterConeAngle(32);
            C->SetSourceRadius(8);
            C->ContactShadowLengthInWS=true;
            C->ContactShadowLength=14.f;
            C->SetAttenuationRadius(2020);
            C->SetVolumetricScatteringIntensity(1.45f);
            C->SetCastShadows(true);
            C->RegisterComponent();
            Lamp=C;
        }
    }
    if(InCrew()) {
        // Ordering comes from fixed bay coordinates, never UObject creation order.
        Traffic.Sort([](const FDeckVehicle& A,const FDeckVehicle& B) {
            const auto X=A.Body->GetActorLocation(),Y=B.Body->GetActorLocation();
            return X.Z==Y.Z?X.Y<Y.Y:X.Z<Y.Z;
        });
        Vacant.Sort([](const auto& A,const auto& B){return A->GetActorLocation().X<B->GetActorLocation().X;});
    }
    InstallAxleStrip();
    UpdateParkLamps();
    UpdateCall(0);
    Say(TEXT("Level 35   停车楼    /    烧坏的车里还夹着一张票。"),5.f);
}

// Reuse the garage's fitted steel, hazard paint, screws and ribbed glass.
// The strip is flush with the apron. It never obstructs the chassis sweep.
void ADADesk::InstallAxleStrip() {
    const double X=DAPark::StripX,Y=DAPark::AisleY;
    FHitResult Ground;
    const double Z=GetWorld()->LineTraceSingleByChannel(Ground,FVector(X,Y,24),FVector(X,Y,-12),ECC_Pawn)
        ? Ground.ImpactPoint.Z : 5.;
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(!It->ActorHasTag(TEXT("ParkDetail")))continue;
        const bool Steel=It->ActorHasTag(TEXT("Supports"));
        const bool Mark=It->ActorHasTag(TEXT("Corners"));
        const bool Bolt=It->ActorHasTag(TEXT("Fasteners"));
        const bool Lens=It->ActorHasTag(TEXT("CallLens"));
        if(!Steel && !Mark && !Bolt && !Lens)continue;
        auto* Original=It->FindComponentByClass<UInstancedStaticMeshComponent>();
        if(!Original || !Original->GetStaticMesh())continue;
        auto* Run=NewObject<UInstancedStaticMeshComponent>(*It);
        Run->SetMobility(EComponentMobility::Static);
        Run->SetStaticMesh(Original->GetStaticMesh());
        Run->SetMaterial(0,Original->GetMaterial(0));
        Run->SetCanEverAffectNavigation(false);
        Run->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Run->SetGenerateOverlapEvents(false);
        Run->SetCastShadow(false);
        auto Add=[&](double Dx,double Dy,double Dz,double W,double L,double H) {
            Run->AddInstance(FTransform(FQuat::Identity,FVector(X+Dx,Y+Dy,Z+Dz),FVector(W,L,H)*.01),true);
        };
        if(Steel) {
            Add(0,0,.16,21,265,.72);
            for(int Side:{-1,1}) {
                Add(0,Side*122,.5,27,19,1.25);
                Add(Side*9,0,.56,1.7,244,.29);
            }
        } else if(Mark) {
            for(int I=-5;I<=5;++I)Add(0,I*20,.53,13,14,.15);
        } else if(Bolt) {
            for(int I=-3;I<=3;++I)for(int Side:{-1,1})Add(Side*8.95,I*33,.77,1.4,1.4,.31);
        } else {
            for(int Side:{-1,1})for(int End:{-1,1})Add(End*6,Side*122,1.14,8,8,.6);
            StripGlass=Run;
        }
        Run->RegisterComponent();
    }
}

void ADADesk::UpdateAxleStrip() {
    const int32 State=Parking.NeedsCar() ? (Parking.Axles.First || Parking.Axles.Passed?2:1) :
        Parking.Tripped && Parking.Authorized ? 3 : 0;
    if(State!=LastStrip) {
        LastStrip=State;
        const FVector Glow[]={FVector::ZeroVector,FVector(5.4,1.5,.09),FVector(7.,3.6,.26),FVector(.12,3.,.92)};
        if(StripGlass.IsValid())StripGlass->SetVectorParameterValueOnMaterials(TEXT("Glow"),Glow[State]);
        if(auto* Spot=RoadLight.Get()) {
            Spot->SetLightColor(State==1 || State==2 ? FLinearColor(1.f,.35f,.052f) : RoadTint);
            Spot->SetIntensity(RoadLumens*(State==1?1.64f:State==2?2.2f:1.f));
        }
    }
    const int32 BellState=LastCall==0 && Parking.NeedsCar()?3:LastCall;
    if(BellState!=LastBellGlow && BellState>=0) {
        LastBellGlow=BellState;
        const FLinearColor Colors[]={FLinearColor(1,.59f,.255f),FLinearColor(1,.12f,.04f),
            FLinearColor(.13f,1,.47f),FLinearColor(1,.32f,.04f)};
        for(auto Lamp:BellLights)if(auto* Bulb=Lamp.Get()) {
            Bulb->SetLightColor(Colors[BellState]);
            Bulb->SetIntensity(BellState==0?97.f:215.f);
        }
    }
}

void ADADesk::UpdateParkLamps() {
    auto Set=[](ULightComponent* Light,bool On,bool Blue) {
        if (!Light) return;
        Light->SetVisibility(On);
        Light->SetLightColor(Blue?FLinearColor(.08f,.54f,1.f):FLinearColor(1.f,.39f,.053f));
    };
    const bool Live=Parking.Powered && !Parking.Blackout() && !Parking.NeedsCar();
    const int32 Circuit=int(Parking.Powered) | Live<<1 | Parking.EntryCircuit<<2 | Parking.EntryTicket<<3;
    if(Circuit==LastCircuit)return;
    LastCircuit=Circuit;
    auto Pilot=[](UStaticMeshComponent* Lens,bool On,bool Blue) {
        if(Lens)Lens->SetVectorParameterValueOnMaterials(TEXT("Glow"),On?
            (Blue?FVector(.14,2.5,6.):FVector(5.,1.35,.04)):FVector::ZeroVector);
    };
    Pilot(LoopLens.Get(),Parking.Powered,Parking.EntryTicket);
    Pilot(CircuitLens.Get(),Live,Parking.EntryCircuit);
    Pilot(BlueLens.Get(),Live && Parking.EntryCircuit,true);
    Pilot(AmberLens.Get(),Live && !Parking.EntryCircuit,false);
    Set(LoopLight.Get(),Parking.Powered,Parking.EntryTicket);
    Set(CircuitLight.Get(),Live,Parking.EntryCircuit);
    Set(BlueLight.Get(),Live && Parking.EntryCircuit,true);
    Set(AmberLight.Get(),Live && !Parking.EntryCircuit,false);
}

bool ADADesk::CallTraffic(FVector At) {
    bool Answered=false;
    for(auto& V:Traffic)if(auto* Body=V.Body.Get()) {
        const FVector Here=Body->GetActorLocation();
        if(!V.Motion.Answer(At.X,At.Y-Here.Y,At.Z-Here.Z))continue;
        V.Lights(true);
        BaySound(TEXT("EngineCar"),Here,.78f);
        Answered=true;
    }
    if(Answered)UpdateCall(0);
    return Answered;
}

DAPark::Event ADADesk::UsePark(DAPark::Device Device) {
    using D=DAPark::Device;
    using E=DAPark::Event;
    if(Device!=D::GroundCall && Device!=D::RelayCall)return Parking.Use(Device);
    if(Parking.Finished)return E::None;
    // Both switches power the bell at the unoccupied end of the ground aisle.
    // Its emergency circuit survives the brief outage when the boom lifts.
    for(const auto& V:Traffic)if(V.Body.IsValid() && V.Body->GetActorLocation().Z<50.) {
        const bool East=V.Motion.X<0;
        if(CallTraffic(FVector(East?1670.:-1670.,706.,5.)))return East?E::CallEast:E::CallWest;
    }
    return E::Busy;
}

void ADADesk::UpdateCall(float Dt) {
    for(const auto& V:Traffic)if(V.Body.IsValid() && V.Body->GetActorLocation().Z<50.) {
        const auto& Car=V.Motion;
        const bool Pulled=Car.Lured && Car.Active();
        const int32 State=Car.Active()?1:(Car.Mode==DAPark::Phase::Cooling?2:0);
        if(State!=LastCall) {
            LastCall=State;
            const FVector Tint[]={FVector(2.8,.85,.08),FVector(6.,.045,.015),FVector(.06,3.,.83)};
            if(CallLens.IsValid())CallLens->SetVectorParameterValueOnMaterials(TEXT("Glow"),Tint[State]);
        }
        const float Next=FMath::FInterpConstantTo(PullAngle,Pulled?41.f:0.f,Dt,185.f);
        if(Next!=PullAngle) {
            PullAngle=Next;
            for(auto& Handle:PullHandles)if(Handle.IsValid())Handle->SetActorRotation(FRotator(0,0,PullAngle));
        }
        break;
    }
    UpdateAxleStrip();
}

void ADADesk::ParkEvent(DAPark::Event Event) {
    if (Event==DAPark::Event::None) return;
    UpdateParkLamps();
    using E=DAPark::Event;
    const FVector Ramp=Roller.IsValid()?Roller->GetActorLocation():FVector::ZeroVector;
    switch(Event) {
    case E::CallEast: case E::CallWest:
        BaySound(TEXT("Bell"),FVector(Event==E::CallEast?1670.:-1670.,706.,170.),1.1f);
        Say(Event==E::CallEast?TEXT("一楼的车往闸口冲了。等绿灯再过。"):TEXT("一楼的车开走了。等绿灯再过。"),3.6f);
        break;
    case E::Busy: Say(LastCall==2?TEXT("车停了，趁现在。"):TEXT("车还没停，先别过。"),1.35f);break;
    case E::Ticket:
        Say(Parking.EntryTicket ? TEXT("票上盖了蓝章，走入口。背面写着“四楼，松手刹”。"):
                                  TEXT("票上盖了黄章，走出口。背面写着“四楼，松手刹”。"),6.f);break;
    case E::Battery: Say(TEXT("搭电宝还有两格电。"));break;
    case E::Coast:
        BaySound(TEXT("Chain"),Ramp);
        Say(TEXT("手刹松了，快让开坡道！"));break;
    case E::Ignition:
        BaySound(TEXT("EngineCar"),Ramp);
        Say(TEXT("车打着了。顺着坡，跟在车后。"));break;
    case E::Pull: BaySound(TEXT("Lift"),Ramp); Say(TEXT("绞盘开始收线。别站在坡底！"));break;
    case E::Rolling: Say(TEXT("先让车过去。"),1.6f);break;
    case E::Powered:
        BaySound(TEXT("ImpactCar"),Ramp,.62f);
        Say(Parking.EntryTicket?TEXT("车停在线圈上了。蓝灯亮了，二楼能换闸。"):
                                TEXT("车停在线圈上了。黄灯亮了，二楼能换闸。"),5.f);break;
    case E::NoPower: Say(TEXT("感应线圈上没车。三楼坡底有台绞盘。"));break;
    case E::SetEntry: Say(TEXT("蓝灯，入口通电。"));break;
    case E::SetExit: Say(TEXT("黄灯，出口通电。"));break;
    case E::Mismatch: case E::MissingTicket:
        BaySound(TEXT("ImpactCar"),FVector(1201,953,108));
        Say(Event==E::Mismatch ? TEXT("接反了。闸机只认车了，得让车压过黄灯下的铁条。") :
                                  TEXT("没票。黄灯下有条压线，得让车从上面开过去。"),5.f);break;
    case E::NeedCar:
        Say(TEXT("柱子上有个红色拉盒。车一响，贴着柱子躲。"),3.8f);break;
    case E::ReadEntry: case E::ReadExit:
        BaySound(TEXT("Lift"),FVector(1625,1200,100),.55f);
        Say(Event==E::ReadEntry?TEXT("车过线了，蓝闸在抬。"):TEXT("车过线了，黄闸在抬。"),1.8f);break;
    case E::Wait: Say(TEXT("等闸杆抬起。"),1.2f);break;
    case E::Lift:
        BaySound(TEXT("Lift"),FVector(1625,1200,100),.48f);
        Say(TEXT("别站在车头前！"),1.8f);break;
    case E::Released:
        Say(Parking.EntryCircuit ? TEXT("蓝灯那边抬杆了。沿电缆走。"):TEXT("黄灯那边抬杆了。沿电缆走。"));break;
    case E::Complete: TravelTo(TEXT("/Game/Generated/L003"));break;
    default: break;
    }
}

void ADADesk::Impact() {
    if (Caught()) return;
    RetryAt=GetWorld()->GetTimeSeconds()+2.25f;
    if (auto* Agent=Cast<ADAOperator>(GetPawn())) Agent->GetCharacterMovement()->StopMovementImmediately();
    BaySound(TEXT("ImpactCar"),GetPawn()->GetActorLocation());
    PlayerCameraManager->StartCameraFade(0.f,1.f,.24f,FLinearColor::Black,true,true);
    Say(TEXT("车灯亮时，往旁边躲。"),2.f);
}

void ADADesk::TickTraffic(float Dt) {
    TArray<ADAOperator*,TInlineAllocator<4>> Drivers;
    if(InCrew()) {
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(!It->Fallen)Drivers.Add(*It);
    } else if(auto* Solo=Cast<ADAOperator>(GetPawn()))Drivers.Add(Solo);
    if(!Drivers.Num())return;
    for (auto& V:Traffic) {
        auto* Body=V.Body.Get();
        if (!Body) continue;
        auto& Car=V.Motion;
        const FVector Here=Body->GetActorLocation();
        const bool AtRest=Car.Mode==DAPark::Phase::Parked;
        if(Car.Mode==DAPark::Phase::Parked)for(auto* Agent:Drivers) {
            const FVector Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
            if(Agent->Fallen || FMath::Abs(Feet.Z-Here.Z)>=145 || FMath::Abs(Feet.Y-Here.Y)>=134)continue;
            FCollisionQueryParams Query(NAME_None,false,Body);
            Query.AddIgnoredActor(Agent);
            const FVector Eye=Here+FVector(0,0,83);
            const bool Clear=!GetWorld()->LineTraceTestByChannel(Eye,Feet+FVector(0,0,74),ECC_Visibility,Query);
            if (Car.Detect(Feet.X,Feet.Y-Here.Y,Feet.Z-Here.Z,Clear,Parking.Alarm())) {
                BaySound(TEXT("EngineCar"),Here,.75f);
                V.Lights(true);
                break;
            }
        }
        // The first visible warning frame belongs to the player. Do not
        // subtract a slow frame accumulated before they entered the lane.
        if(AtRest)continue;
        const bool Moving=Car.Active();
        Car.Advance(Dt);
        if (FMath::Abs(Here.X-Car.X)>.001) {
            FHitResult Hit;
            // Imported tyre contact patches sit on the slab. Sweeping the
            // bounding box of the entire wheel mesh also hits that slab.
            // Sweep the chassis instead, leaving 7 cm under the sill.
            const FVector Lift(0,0,75), Step(Car.X-Here.X,0,0);
            const bool Blocked=GetWorld()->SweepSingleByChannel(Hit,Here+Lift,Here+Lift+Step,
                FQuat::Identity,ECC_Pawn,FCollisionShape::MakeBox(FVector(245,104,68)),
                FCollisionQueryParams(NAME_None,false,Body));
            Body->SetActorLocation(Here+Step*(Blocked?Hit.Time:1.f));
            if(InCrew())StrikeCars(Here+Lift,Body->GetActorLocation()+Lift,FVector(245,104,68));
            RollTyres(Body,(Body->GetActorLocation().X-Here.X)*Body->GetActorRightVector().X);
            if (Blocked) {
                Car.X=Body->GetActorLocation().X;
                Car.Brake();
                if (!InCrew() && Hit.GetActor()==GetPawn()) {Impact();return;}
            }
        }
        if(Moving && Parking.NeedsCar()) {
            const auto Change=Parking.CrossStrip(Here.X,Body->GetActorLocation().X,Here.Y,Here.Z,
                V.AxleLow,V.AxleHigh,!Car.Active());
            if(Change!=DAPark::Event::None)BroadcastPark(Change);
        }
        if (Moving && !Car.Active()) {
            BaySound(TEXT("ImpactCar"),Body->GetActorLocation(),.64f);
            V.Lights(false);
        }
    }
}

void ADADesk::BroadcastPark(DAPark::Event Event) {
    ParkEvent(Event);
    if(InCrew() && Event!=DAPark::Event::None)
        for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
            if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)Peer->ClientPulse(0,uint8(Event));
}

void ADADesk::TickPark(float Dt) {
    if (!GetPawn()) return;
    if (GetWorld()->GetTimeSeconds()>Until) Feedback.Reset();
    const bool WasRolling=Parking.Running;
    const auto Event=Parking.Advance(Dt);
    RenderGarage(WasRolling,Event);
    BroadcastPark(Event);
    TickTraffic(Dt);
    UpdateCall(Dt);
}
void ADADesk::RenderGarage(bool WasRolling,DAPark::Event Event) {
    if (WasRolling && Roller.IsValid()) {
        // The imported car body includes four wheels. Use its actual axle
        // height on the ramp and sweep the chassis against the player.
        FVector Next(Parking.X(),-338,Parking.Z()+1.8f);
        FVector From=Roller->GetActorLocation();
        FHitResult Hit;
        FCollisionQueryParams Query(NAME_None,false,Roller.Get());
        if(InCrew() && HasAuthority())StrikeCars(From+FVector(0,0,76),Next+FVector(0,0,76),FVector(238,99,38));
        if (!InCrew() && GetWorld()->SweepSingleByChannel(Hit,From+FVector(0,0,76),Next+FVector(0,0,76),
                FQuat::Identity,ECC_Pawn,FCollisionShape::MakeBox(FVector(238,99,38)),Query) &&
                Hit.GetActor()==GetPawn()) {Impact();return;}
        Roller->SetActorLocationAndRotation(Next,FRotator(0,90,Parking.Roll()));
        RollTyres(Roller.Get(),FVector::Dist(From,Next));
    }
    if (Parking.Blackout()!=LightsOut) {
        LightsOut=Parking.Blackout();
        UpdateParkLamps();
        for (auto& Weak:Mains) if (auto* A=Weak.Get()) {
            if (auto* L=Cast<ALight>(A)) L->GetLightComponent()->SetVisibility(!LightsOut);
            else if(auto* Fixture=A->FindComponentByClass<UStaticMeshComponent>()) {
                // Only the phosphor loses power. Keep the frame and dark tube.
                if(auto* Tube=Fixture->CreateDynamicMaterialInstance(1))
                    Tube->SetScalarParameterValue(TEXT("Mains"),LightsOut?0.f:1.f);
            }
        }
    }
    if (!Filled && LightsOut && HasAuthority()) {
        Filled=true;
        for (auto& Weak:Vacant) if (auto* A=Weak.Get()) {
            // Anyone standing in a stall when the power fails keeps their
            // hiding place. Never materialise a parked car around a player.
            bool Taken=false;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                const auto P=A->GetActorTransform().InverseTransformPosition(It->GetActorLocation());
                if(FMath::Abs(P.X)<148 && FMath::Abs(P.Y)<292 && P.Z<252 && P.Z>-80)Taken=true;
            }
            if(Taken)continue;
            A->SetActorHiddenInGame(false);
            A->SetActorEnableCollision(true);
        }
    }
    if (Parking.Authorized && !Parking.Finished && (Event==DAPark::Event::Released || !Parking.Open())) {
        if (auto* Arm=(Parking.EntryCircuit?EntryArm:ExitArm).Get())
            Arm->SetActorRotation(FRotator((Parking.EntryCircuit?-84.f:84.f)*Parking.Lift(),0,0));
    }
}

void ADADesk::StrikeCars(FVector From,FVector To,FVector Box) {
    // Other operators do not block one another. Still query pawn bodies
    // explicitly so that running into a moving bumper never grants immunity.
    TArray<FHitResult> Hits;
    GetWorld()->SweepMultiByObjectType(Hits,From,To,FQuat::Identity,FCollisionObjectQueryParams(ECC_Pawn),
        FCollisionShape::MakeBox(Box),FCollisionQueryParams(SCENE_QUERY_STAT(CrewBumper),false));
    for(const auto& Hit:Hits)
        if(auto* Victim=Cast<ADAOperator>(Hit.GetActor());Victim && !Victim->Fallen) {
            BaySound(TEXT("ImpactCar"),Victim->GetActorLocation());
            DieHere(Victim);
        }
}

void ADADesk::SavePark(FDAWatchFrame& Frame) {
    Frame.Panel=int(Parking.Ticket) | Parking.Battery<<1 | Parking.Running<<2 | Parking.Powered<<3 |
        Parking.EntryCircuit<<4 | Parking.EntryTicket<<5 | Parking.Tripped<<6 | Parking.Authorized<<7 |
        Parking.Finished<<8 | Filled<<9 | (Parking.Axles.First!=0)<<10 | Parking.Axles.Passed<<11;
    Frame.PowerTime=FMath::RoundToInt(Parking.TripLeft*1000);
    Frame.Travel=FMath::RoundToInt(Parking.Travel*10);
    Frame.Door=FMath::RoundToInt(255.f*FMath::Clamp(Parking.GateTime/2.05f,0.f,1.f));
    Frame.Space=0;
    for(int I=0;I<Vacant.Num() && I<16;++I)
        if(Vacant[I].IsValid() && !Vacant[I]->IsHidden())Frame.Space|=1<<I;
    Frame.Convoy.SetNum(Traffic.Num());
    for(int I=0;I<Traffic.Num();++I) {
        const auto& Car=Traffic[I].Motion;
        Frame.Convoy[I]=FMath::Clamp(FMath::RoundToInt(Car.X)+2048,0,4095) | (int(Car.Mode)<<12) | ((Car.Sign<0)<<14) | (int(Car.Lured)<<15);
    }
}
void ADADesk::ReceivePark(float Dt) {
    const auto Old=Parking;
    const int B=Shared.Panel;
    Parking.Ticket=B&1;Parking.Battery=B&2;Parking.Running=B&4;Parking.Powered=B&8;
    Parking.EntryCircuit=B&16;Parking.EntryTicket=B&32;Parking.Tripped=B&64;Parking.Authorized=B&128;
    Parking.Finished=B&256;Filled=B&512;
    // Guests only display the contact. The host owns direction and release.
    Parking.Axles.First=(B&1024)?1:0;
    Parking.Axles.Passed=B&2048;
    Parking.TripLeft=Shared.PowerTime*.001f;
    const float Target=Shared.Travel*.1f;
    Parking.Travel=(!HasFrame || Parking.Powered)?Target:FMath::FInterpTo(Old.Travel,Target,Dt,24);
    Parking.GateTime=Shared.Door==255?2.05f:2.05f*Shared.Door/255.f;
    if(!Old.Battery && Parking.Battery)
        for(TActorIterator<AActor> It(GetWorld());It;++It)if(It->ActorHasTag(TEXT("JumpPack"))) {
            It->SetActorHiddenInGame(true);It->SetActorEnableCollision(false);
        }
    if(Filled)for(int I=0;I<Vacant.Num() && I<16;++I)if(auto* Body=Vacant[I].Get()) {
        const bool ShowCar=Shared.Space&(1<<I);
        if(Body->IsHidden()==ShowCar) {
            Body->SetActorHiddenInGame(!ShowCar);
            Body->SetActorEnableCollision(ShowCar);
        }
    }
    if(Traffic.Num()==Shared.Convoy.Num())for(int I=0;I<Traffic.Num();++I) {
        auto& V=Traffic[I];
        if(!V.Body.IsValid())continue;
        auto& Car=V.Motion;
        const auto Packed=Shared.Convoy[I];
        const bool Before=Car.Active();
        Car.Sign=Packed&(1<<14)?-1:1;
        Car.Mode=DAPark::Phase((Packed>>12)&3);
        Car.Lured=(Packed&(1<<15))!=0;
        const float Final=float(int(Packed&4095)-2048);
        const auto Here=V.Body->GetActorLocation();
        Car.X=(!HasFrame || !Car.Active())?Final:FMath::FInterpTo(float(Here.X),Final,Dt,30);
        if(FMath::Abs(Here.X-Car.X)>.01) {
            V.Body->SetActorLocation(FVector(Car.X,Here.Y,Here.Z));
            RollTyres(V.Body.Get(),(Car.X-Here.X)*V.Body->GetActorRightVector().X);
        }
        if(Before!=Car.Active()) {
            V.Lights(Car.Active());
            BaySound(Car.Active()?TEXT("EngineCar"):TEXT("ImpactCar"),Here,.72f);
        }
    }
    RenderGarage(Parking.Travel!=Old.Travel,Parking.Open()?DAPark::Event::Released:DAPark::Event::None);
    UpdateParkLamps();
    UpdateCall(Dt);
}

#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/CameraActor.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using Act=DAUtility::Key;
using Reply=DAUtility::Result;
FName PartNumber(const TCHAR* Prefix,int I) {
    return FName(FString::Printf(TEXT("Util%s%d"),Prefix,I));
}
}

Act ADADesk::UtilityAction(const AActor* Target) const {
    if (!InUtility || (!InCrew() && Caught()) || !Target || Target->IsHidden() || Target->Tags.IsEmpty()) return Act::None;
    static const TMap<FName,Act> Inputs={
        {TEXT("UtilWheel0"),Act::West},{TEXT("UtilWheel1"),Act::East},
        {TEXT("UtilCarBrake"),Act::Brake},{TEXT("UtilCarPin"),Act::Brake},{TEXT("UtilPull"),Act::Brake},
        {TEXT("UtilSend"),Act::Send},{TEXT("UtilRecall0"),Act::Recall},{TEXT("UtilRecall1"),Act::Recall},
        {TEXT("UtilDoor0"),Act::LeftDoor},{TEXT("UtilDoor1"),Act::RightDoor},
        {TEXT("UtilDoorGrip0_-1"),Act::LeftDoor},{TEXT("UtilDoorGrip0_1"),Act::LeftDoor},
        {TEXT("UtilDoorGrip1_-1"),Act::RightDoor},{TEXT("UtilDoorGrip1_1"),Act::RightDoor},
        {TEXT("UtilPhone0"),Act::Phone},{TEXT("UtilPhone1"),Act::Phone}};
    return Inputs.FindRef(Target->Tags[0]);
}

const TCHAR* ADADesk::UtilityPrompt(const AActor* Focus) const {
    const auto Key=UtilityAction(Focus);
    switch(Key) {
    case Act::West:case Act::East:return Utility.Vented?nullptr:TEXT("转动回油阀");
    case Act::Brake:return Utility.Docked()?nullptr:Utility.Released?TEXT("拉闸停车"):TEXT("松开车闸");
    case Act::Send:case Act::Recall:return Utility.Outbound?TEXT("收回检修灯"):TEXT("送出检修灯");
    case Act::LeftDoor:case Act::RightDoor:return Utility.Open[Key==Act::RightDoor]?TEXT("关门"):TEXT("推开移门");
    case Act::Phone:return TEXT("接电话");
    default:return nullptr;
    }
}

void ADADesk::StartUtility() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=121;
    Echo.FalloffDistance=2680;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionVolumeAttenuation=.43f;
    Echo.OcclusionLowPassFilterFrequency=1650;
    for (auto Cue:{TEXT("Chain"),TEXT("Crank"),TEXT("Catch"),TEXT("BleedHiss"),TEXT("ImpactCar"),
         TEXT("Relay"),TEXT("Buzz"),TEXT("Bell"),TEXT("PassengerClose"),TEXT("OpenLatch"),TEXT("ShutLatch")}) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const auto Id=It->Tags[0];
        const FString Label=Id.ToString();
        if (!Label.StartsWith(TEXT("Util"))) continue;
        UtilityParts.Add(Id,*It);
        const FMovingPart Piece{*It,It->GetActorTransform()};
        if (Label.StartsWith(TEXT("UtilCar"))) Trolley.Add(Piece);
        else if (Label.StartsWith(TEXT("UtilBridge"))) Span.Add(Piece);
        else if (Label.StartsWith(TEXT("UtilShutter"))) Barrier.Add(Piece);
        else if (Label.StartsWith(TEXT("UtilLamp"))) Carrier.Add(Piece);
        else if (Label.StartsWith(TEXT("UtilDoor"))) {
            const bool Right=Label.StartsWith(TEXT("UtilDoor1")) || Label.StartsWith(TEXT("UtilDoorGrip1"));
            OfficePanel[Right].Add(Piece);
        }
    }
    Utility.Live=FMath::RandBool()?1:0;
    Utility.Office=FMath::RandBool()?1:0;
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Utility.Live=0;Utility.Office=1;
    }
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"))) {
        Utility.Live=1;Utility.Office=0;
    }
#endif
    // Sample both aisles while all moving edges are open. Every actual
    // crossing is swept again with the current shield and door positions.
    Utility.Bridge=Utility.Panels[0]=Utility.Panels[1]=1.;
    PoseUtility();
    for (auto& Piece:Trolley) if (auto* A=Piece.Actor.Get()) A->SetActorEnableCollision(false);
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    SecondSmile=GetWorld()->SpawnActor<ADAPursuer>();
    for (auto* Smile:{Hunter.Get(),SecondSmile.Get()})
        if (!Smile || (HasAuthority() && !Smile->StartUtility(GetPawn(),Smile==SecondSmile.Get())))
            UE_LOG(LogTemp,Error,TEXT("Missing walkable smile patrol"));
    for (auto& Piece:Trolley) if (auto* A=Piece.Actor.Get())
        A->SetActorEnableCollision(!A->ActorHasTag(TEXT("UtilCarCable")) && !A->ActorHasTag(TEXT("UtilCarStripe")));
    Utility.Bridge=Utility.Panels[0]=Utility.Panels[1]=0.;
    Say(TEXT("Level 2    废弃公共带    /    车闸上还顶着油压。"),5.f);
#if WITH_EDITOR
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw) {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Utility.Clock=1.34;
        if (Shot==TEXT("OilHouse")) View({-103,-112,401},-2,8);
        if (Shot==TEXT("ReturnDial")) View({711,-127,393},-1,-39);
        if (Shot==TEXT("CartRun")) {
            auto* Camera=GetWorld()->SpawnActor<ACameraActor>();
            Dolly=Camera;
            Camera->GetCameraComponent()->SetFieldOfView(82.f);
            Camera->GetCameraComponent()->SetConstraintAspectRatio(false);
            FollowTrolley();
            SetViewTarget(Camera);
            Utility.Use(Act::West);
            Utility.Use(Act::Brake);
        } else if (Shot==TEXT("Runaway") || Shot==TEXT("GantryView") || Shot==TEXT("PipeSmile")) {
            Utility.Vented=Utility.Released=true;Utility.Bleed=1.;Utility.Cart=3798.;
            View({3101,-177,333},-4,10);
            if (Shot==TEXT("GantryView")) View({3494,-484,656},-22,24);
            if (Shot==TEXT("PipeSmile")) {
                Hunter->Portrait({4045,361,DAUtility::Height(4045)},FRotator(0,-128,0));
                View({3833,-168,262},-4,61);
            }
        } else if (Shot!=TEXT("OilHouse") && Shot!=TEXT("ReturnDial")) {
            Utility.Cart=DAUtility::Route::End;Utility.Bridge=1.;
            Utility.Vented=true;Utility.Bleed=1.;
            if (Shot==TEXT("Deadweight")) View({6401,-205,167},-5,7);
            if (Shot==TEXT("WireTurn")) View({8627,1218,156},1,56);
            if(Shot==TEXT("TestFeed") || Shot==TEXT("DeadRail")) {
                Utility.Sent=Utility.Outbound=true;Utility.Beacon=10330.;
                Utility.Pedal=1.;Utility.Weighted=true;Utility.ReturnAt=Utility.Clock+Utility.Delay;
                if(Shot==TEXT("TestFeed"))View({9592,1946,147},-27,42);
                else {
                    SecondSmile->Portrait({13712,2050,0},FRotator(0,12,0));
                    View({12943,1844,151},1,13);
                }
            }
            if (Shot==TEXT("LampChase")) {
                Utility.Sent=Utility.Outbound=true;Utility.Beacon=11176.;Utility.Beam=1.;
                SecondSmile->Portrait({10920,1988,0},FRotator(0,129,0));
                View({10120,1913,149},1,6);
            }
            if (Shot==TEXT("OfficeGlass") || Shot==TEXT("ReceiverRoom")) {
                Utility.Sent=Utility.Connected=true;Utility.Panels[1]=Utility.Open[1]=1.;
                if (Shot==TEXT("OfficeGlass")) View({13043,1908,159},0,34);
                else View({13526,2392,152},-5,52);
            }
        }
    }
#endif
    PoseUtility();
}

#if WITH_EDITOR
void ADADesk::FollowTrolley() {
    // A separate travelling camera keeps the operator at the real start.
    // Both patrols, the acoustic response, all moving collision and the
    // counterweight run through the same tick path used during play.
    if (!Dolly.IsValid()) return;
    const double X=Utility.Cart-328.;
    Dolly->SetActorLocationAndRotation({X,-153,DAUtility::Height(X)+165.},FRotator(-6,14,0));
}

void ADADesk::QueueCartSample(int32 Count,bool Done) {
    if (!Done && Count>0) {RideSampleStep=22.75f/Count;return;}
    const double Travel=Utility.Cart-DAUtility::Route::Start;
    const bool Pass=InUtility && RideSamples==Count && Utility.Docked() && Utility.Ready() &&
        Hunter && Hunter->Ready() && SecondSmile && SecondSmile->Ready() && !Caught() &&
        Dolly.IsValid() && GetViewTarget()==Dolly.Get() &&
        FMath::Abs(PlayerCameraManager->GetCameraLocation().X-(DAUtility::Route::End-328.))<1.;
    UE_LOG(LogTemp,Display,TEXT("CartRun steps=%d travel=%.1f %s"),RideSamples,Travel,Pass?TEXT("PASS"):TEXT("FAIL"));
}
#endif

void ADADesk::PoseUtility() {
    auto Shift=[](const TArray<FMovingPart>& Group,FVector Offset,FQuat Q=FQuat::Identity,FVector Pivot=FVector::ZeroVector) {
        for (const auto& Item:Group) if (auto* A=Item.Actor.Get()) {
            const auto Point=Offset+Pivot+Q.RotateVector(Item.Rest.GetLocation()-Pivot);
            const auto Facing=Q*Item.Rest.GetRotation();
            if (!A->GetActorLocation().Equals(Point,.002) || !A->GetActorQuat().Equals(Facing,.000001))
                A->SetActorLocationAndRotation(Point,Facing);
        }
    };
    Shift(Trolley,{Utility.Cart-2070.,0,DAUtility::Height(Utility.Cart)-240.},
          FRotator(FMath::RadiansToDegrees(Utility.Grade()),0,0).Quaternion(),{2070,20,240});
    Shift(Span,{},FRotator(-38.*(1.-DAUtility::Ease(Utility.Bridge*1.27)),0,0).Quaternion(),{7350,-148,0});
    Shift(Barrier,{0,0,263.*DAUtility::Ease((Utility.Bridge-.74)/.26)});
    Shift(Carrier,{Utility.Beacon-DAUtility::Route::Home,0,0});
    if (auto* A=PlantPiece(TEXT("UtilLampLight"))) if (auto* Light=A->FindComponentByClass<ULightComponent>())
        Light->SetIntensity(Utility.Diverted()?0.f:float(280.+1390.*Utility.Beam));
    const bool Bypass=Utility.Diverted();
    if(auto* Lamp=PlantPiece(TEXT("UtilLampLens")))Lamp->SetActorHiddenInGame(Bypass);
    for(const auto Id:{TEXT("UtilTestLight"),TEXT("UtilPlateLight")})
        if(auto* A=PlantPiece(Id))if(auto* L=A->FindComponentByClass<ULightComponent>())
            if(L->IsVisible()!=Bypass) {
                L->SetVisibility(Bypass);
                const bool Test=A->ActorHasTag(TEXT("UtilTestLight"));
                if(auto* Shade=PlantPiece(Test?TEXT("UtilFeedCage"):TEXT("UtilFeedPilot")))
                    if(auto* Mesh=Shade->FindComponentByClass<UStaticMeshComponent>())
                        Mesh->SetScalarParameterValueOnMaterials(TEXT("Feed"),Bypass?1.f:0.f);
            }
    if(auto* Tread=PlantPiece(TEXT("UtilTread"))) {
        const double Z=1.76-1.58*DAUtility::Ease(Utility.Pedal);
        if(FMath::Abs(Tread->GetActorLocation().Z-Z)>.001)
            Tread->SetActorLocation(FVector(Utility.PlateX,Utility.PlateY,Z));
    }
    for (int I=0;I<2;++I) {
        if (auto* Dial=PlantPiece(PartNumber(TEXT("Dial"),I))) {
            const int Side=DAUtility::Sign(I);
            const FRotator Angle(90.-Side*Utility.Dial(I)*1.52,0,0);
            const FVector Origin(891.+141.*I,Side*306.6,418.);
            Dial->SetActorLocationAndRotation(Origin+Angle.Vector()*6.8,Angle);
        }
        if (auto* Wheel=PlantPiece(PartNumber(TEXT("Wheel"),I)))
            Wheel->SetActorRotation(FRotator(0,-90.*DAUtility::Sign(I),I==Utility.Live?
                DAUtility::Ease(Utility.Bleed)*292.:Utility.Rattle*15.*std::sin(Utility.Clock*23.)));
        Shift(OfficePanel[I],{184.*DAUtility::Ease(Utility.Panels[I]),0,0});
        const bool Ringing=Utility.Connected && I==Utility.Office;
        if (auto* A=PlantPiece(PartNumber(TEXT("Phone"),I))) {
            if (A->IsHidden()!=(I!=Utility.Office)) A->SetActorHiddenInGame(I!=Utility.Office);
            if (A->GetActorEnableCollision()!=(I==Utility.Office)) A->SetActorEnableCollision(I==Utility.Office);
        }
        if (auto* A=PlantPiece(PartNumber(TEXT("Cold"),I))) A->SetActorHiddenInGame(!Ringing);
        if (auto* A=PlantPiece(PartNumber(TEXT("Warm"),I))) A->SetActorHiddenInGame(Ringing);
        if (auto* A=PlantPiece(PartNumber(TEXT("Guide"),I))) if (auto* L=A->FindComponentByClass<ULightComponent>())
            L->SetVisibility(Ringing);
    }
}

void ADADesk::UseUtility(AActor* Target,ADADesk* Caller) {
    const auto Key=UtilityAction(Target);
    if (Key==Act::None) return;
    const FVector At=Target->GetActorLocation();
    const auto Result=Utility.Use(Key);
    if(Result==Reply::Ignore)return;
    const uint8 Device=uint8(Key)|(int(Utility.Open[Key==Act::RightDoor])<<4)|(Utility.Outbound<<5);
    if(Result==Reply::Locked && Caller && Caller!=this) {
        Caller->ClientScene(Device,uint8(Result),At);
        return;
    }
    UtilityCue(Device,Result,At);
    if(Result!=Reply::Locked)SceneCue(Device,uint8(Result),At);
    if(Result==Reply::Finish){TravelTo(TEXT("/Game/Generated/L004"));return;}
    PoseUtility();
}

void ADADesk::UtilityCue(uint8 Device,Reply Result,FVector At) {
    const auto Key=Act(Device&15);
    switch (Result) {
    case Reply::Ignore:return;
    case Reply::Wrong:
        BaySound(TEXT("Catch"),At);
        Say(TEXT("空管。另一边的表针还在抖。"),2.6f);
        if (HasAuthority() && Hunter) Hunter->Hear(At-FVector(0,0,105),3460);
        break;
    case Reply::Vent:
        BaySound(TEXT("BleedHiss"),At);
        Say(TEXT("油压下来了。车闸能动了。"),2.8f);break;
    case Reply::Locked:
        BaySound(TEXT("Relay"),At);
        if (Key==Act::Phone) Say((Device&32)?TEXT("等灯经过窗前。"):TEXT("听筒里没声。门边有个送电开关。"),2.6f);
        else Say(TEXT("闸把压不下去。检查回油阀。"),3.f);break;
    case Reply::Rolling:case Reply::Braking:
        BaySound(TEXT("Crank"),At);
        Say(Result==Reply::Rolling?TEXT("车动了。挡板后面能藏人。"):TEXT("车闸拉住了。"),2.4f);break;
    case Reply::Outbound:case Reply::Inbound:
        BaySound(TEXT("Relay"),At);
        if(Utility.Diverted())Say(TEXT("电还在尽头。松开踏板，等继电器复位。"),2.8f);
        else Say(Result==Reply::Outbound?TEXT("灯往里走了。"):TEXT("检修灯正往回走。"),1.8f);
        break;
    case Reply::Door:
        BaySound((Device&16)?TEXT("OpenLatch"):TEXT("ShutLatch"),At);
        for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) if (HasAuthority() && Smile) Smile->Reconsider();
        break;
    case Reply::Finish:BaySound(TEXT("Relay"),At);break;
    }
}

void ADADesk::ResetUtility() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Utility.Retry();
    const FVector Anchors[]={{-182,-65,335},{1715,-167,335},{8465,-117,94},{8823,1834,94}};
    int Index=Utility.Safe;
    for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) if (Smile) Smile->BreakOff();
    while (Index>0 && ((Hunter && FVector::Dist2D(Anchors[Index],Hunter->GetActorLocation())<810.) ||
                      (SecondSmile && FVector::Dist2D(Anchors[Index],SecondSmile->GetActorLocation())<810.))) --Index;
    auto* Move=Agent->GetCharacterMovement();
    Move->StopMovementImmediately();
    Move->SetMovementMode(MOVE_Walking);
    Agent->UnCrouch();
    Agent->SetActorLocation(Anchors[Index],false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-3,Index==2?79:Index==3?26:0,0));
    RetryAt=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.41f,FLinearColor::Black,true,false);
    PoseUtility();
}

void ADADesk::TickUtility(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || !(Dt>0.f) || Utility.Done) return;
    const FVector Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    const auto Eye=Agent->Eye->GetComponentLocation();
    const bool Down=Feet.Z<-132.;
    const auto Old=Utility;
    TArray<DAUtility::Body,TInlineAllocator<4>> Bodies;
    if(InCrew()) {
        for(auto* Reader:LivingReaders()) {
            auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
            const auto Point=Who->GetActorLocation()-FVector(0,0,Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
            if(Point.Z<-132.) {
                DieHere(Who);
                Reader->ClientScene(255,0,Point);
            } else Bodies.Add(DAUtility::Body{Point.X,Point.Y,Point.Z});
        }
    } else Bodies.Add(DAUtility::Body{Feet.X,Feet.Y,Feet.Z});
    const int Count=FMath::Max(1,FMath::CeilToInt(Dt*60.));
    for (int I=0;I<Count;++I) {
        bool Blocked=false;
        for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) if (Smile) {
            const FVector At=Smile->GetActorLocation();
            if (At.X>Utility.Cart && At.X<Utility.Cart+179. && FMath::Abs(At.Y-20.)<128. &&
                At.Z<DAUtility::Height(Utility.Cart)+211.) Blocked=true;
            for (int S=0;S<2;++S)
                if (Utility.Panels[S]>0. && FMath::Abs(At.X-DAUtility::Portal(S))<144. &&
                    FMath::Abs(At.Y-2000.-DAUtility::Sign(S)*239.)<81.) Utility.Open[S]=1.;
        }
        Utility.Advance(double(Dt)/Count,Bodies.GetData(),Bodies.Num(),Blocked);
    }
    PoseUtility();
    UtilityAmbience(Old);
    if(InCrew()) {
        HuntShift(Dt,Hunter,Quarry);
        HuntShift(Dt,SecondSmile,SecondQuarry);
        return;
    }
    const auto Source=Utility.Bait();
    const FVector Bulb(Source.X,Source.Y,Source.Z);
    const FVector Thrown=LightBait();
    const FPrey TargetPrey{Feet,Eye,false,false,Agent->Eye->GetForwardVector(),Agent->Lit(),
                       Agent->GetVelocity().Size2D(),Bulb,Thrown};
    bool Hit=Down;
    for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) if (Smile && !Hit) {
        Hit=Smile->Advance(Dt,TargetPrey);
        if(Hit) {Snatch(Agent,Smile);return;}
        if (!WarnedStare && Smile->HoldingGaze()) {
            Say(TEXT("它停了。看着它，慢慢往后退。"),2.f);WarnedStare=true;
        }
    }
    if (!Hit) return;
    RetryAt=GetWorld()->GetTimeSeconds()+2.24f;
    Agent->GetCharacterMovement()->StopMovementImmediately();
    BaySound(Down?TEXT("ImpactCar"):TEXT("PassengerClose"),Eye);
    Say(Down?TEXT("等桥面放平。"):TEXT("关掉灯。盯着它的眼睛往后退。"),2.1f);
    PlayerCameraManager->StartCameraFade(0.f,1.f,.32f,FLinearColor::Black,true,true);
}

void ADADesk::UtilityAmbience(const DAUtility::Route& Old) {
    const bool Docked=Old.Docked(),Ready=Old.Ready(),LivePhone=Old.Connected;
    if (GetWorld()->GetTimeSeconds()>Until) Feedback.Reset();
    if (Utility.Speed>4. && Utility.Clock>=NextAxle) {
        BaySound(TEXT("Chain"),{Utility.Cart,20,DAUtility::Height(Utility.Cart)+23},.47f);
        // The rails transmit the noise to the neighbouring inspection
        // aisle. A clank can divert a patrol, never cancel an active chase.
        if (HasAuthority() && Hunter) Hunter->Hear({Utility.Cart,417,DAUtility::Height(Utility.Cart)},2090.f);
        NextAxle=Utility.Clock+1.42;
    }
    if ((HasAuthority() || HasFrame) && !Docked && Utility.Docked()) BaySound(TEXT("ImpactCar"),{6993,20,88},.67f);
    if ((HasAuthority() || HasFrame) && !Ready && Utility.Ready()) {
        BaySound(TEXT("Catch"),{7349,-139,155});
        Say(TEXT("配重压到底了。桥面已放平。"),2.9f);
        for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) if (HasAuthority() && Smile) Smile->Reconsider();
    }
    if ((HasAuthority() || HasFrame) && !LivePhone && Utility.Connected) {
        BaySound(TEXT("Relay"),{DAUtility::Portal(Utility.Office)-337.,2000,356});
        Say(TEXT("有间值班室来电了。"),2.f);
    }
    if((HasAuthority() || HasFrame) && Old.Diverted()!=Utility.Diverted()) {
        BaySound(TEXT("Relay"),{Utility.PlateX,Utility.PlateY,27.});
        if(Utility.Diverted()) {
            BaySound(TEXT("Buzz"),{Utility.TestX,Utility.TestY,Utility.TestZ},.69f);
            Say(TEXT("踏板把电切到走廊尽头了。"),2.0f);
        } else if(Utility.Sent && !Utility.Connected)Say(TEXT("检修灯又动了。"),1.6f);
    }
    if (Utility.Connected && Utility.Clock>=NextDeskCall) {
        if (auto* Desk=PlantPiece(PartNumber(TEXT("Phone"),Utility.Office)))
            BaySound(TEXT("Bell"),Desk->GetActorLocation(),1.27f);
        NextDeskCall=Utility.Clock+4.8;
    }
    const FVector Bulb(Utility.Beacon,2000,240);
    if (Utility.Gliding() && Utility.Clock>=NextCable) {
        BaySound(TEXT("Buzz"),Bulb,.49f);
        NextCable=Utility.Clock+2.9;
    }
}

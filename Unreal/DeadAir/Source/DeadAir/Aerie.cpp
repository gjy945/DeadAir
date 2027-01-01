#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/BoxComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using OakEvent=DAAerie::Event;
using Passage=DAAerie::Ride;
FName AirName(const TCHAR* Stem,int A,int B=-1) {
    return FName(*(B<0?FString::Printf(TEXT("Air%s%d"),Stem,A):FString::Printf(TEXT("Air%s%d_%d"),Stem,A,B)));
}
bool AtBrake(const APawn* Agent) {
    return Agent && FVector::DistSquared(Agent->GetActorLocation(),FVector(5972.,83.,1095.))<FMath::Square(260.);
}
constexpr double DeckHeight=1093.;
}

void ADADesk::StartAerie() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(Agent)SafePlank=Agent->GetActorLocation();
    Crossing.Calm=FMath::RandBool()?1:-1;
    Crossing.Order=FMath::RandRange(0,5);
    Crossing.Weave=FMath::RandRange(0,5);
    Crossing.Outlet=FMath::RandRange(0,2);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=180.f;
    Echo.FalloffDistance=2730.f;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionLowPassFilterFrequency=1900.f;
    Echo.OcclusionVolumeAttenuation=.75f;
    for (auto Cue:{TEXT("OakStep1"),TEXT("OakStep2"),TEXT("Frond1"),TEXT("Frond2"),TEXT("Frond3"),
                   TEXT("OakCreak"),TEXT("Runoff"),TEXT("Wind"),TEXT("Chain"),TEXT("Snap"),TEXT("Drape")}) {
        auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty())continue;
        const FName Key=It->Tags[0];
        if (!Key.ToString().StartsWith(TEXT("Air")) && Key!=TEXT("Torch"))continue;
        FMovingPart Part{*It,It->GetActorTransform()};
        ErgParts.Add(Key,Part);
        if (Key.ToString().StartsWith(TEXT("AirSpan")) || Key==TEXT("AirHinge"))Turntable.Add(Part);
        // A ray through the space between two rungs must find the same
        // ladder. This target is query-only and cannot block the player.
        if (Key.ToString().StartsWith(TEXT("AirTackle")) || Key==TEXT("AirClimb0") || Key==TEXT("AirClimb1") ||
            Key==TEXT("AirGrip0") || Key==TEXT("AirGrip1") || Key==TEXT("AirGlass") || Key==TEXT("AirLatch")) {
            FVector Centre,Extent;
            It->GetActorBounds(false,Centre,Extent);
            auto* Reach=NewObject<UBoxComponent>(*It);
            Reach->SetGenerateOverlapEvents(false);
            Reach->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Reach->SetCollisionResponseToAllChannels(ECR_Ignore);
            Reach->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Reach->SetBoxExtent(Extent+FVector(3.,3.,4.));
            Reach->SetWorldLocation(Centre);
            Reach->RegisterComponent();
            Reach->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
            if (Key.ToString().StartsWith(TEXT("AirTackle"))) {
                if(auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>())
                    Mesh->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
            }
        }
        if (Key==TEXT("AirSky"))
            if (auto* Dome=It->FindComponentByClass<UStaticMeshComponent>())SkyTime=Dome->CreateDynamicMaterialInstance(0);
    }
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Transfer=FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"));
    if (Portrait || Transfer || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Crossing.Calm=Transfer?1:-1;
        Crossing.Order=Transfer?5:2;
        Crossing.Weave=Transfer?4:3;
        Crossing.Outlet=Transfer?0:1;
    }
    if (Portrait && Agent) {
        auto View=[&](FVector At,double Pitch,double Yaw,double T,double Dock=-1.) {
            Agent->SetActorLocation(At-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
            Crossing.Time=T;
            Crossing.Rotation=Dock;
            Crossing.LadderDown=At.X>3510;
            if (Dock>=0.)Crossing.Progress=3;
        };
        if (Shot==TEXT("StillAir"))View({-114,51,162},-4,-8,10.);
        if (Shot==TEXT("Crosswind"))View({1403,1543,162},5.,6.,42.);
        if (Shot==TEXT("SkyTackle"))View({2980,86,521},32.,-12.,54.);
        if (Shot==TEXT("VineGlass"))View({4286,-1054,1168},7.,-16.,91.62);
        if (Shot==TEXT("OakKeys"))View({5189,2,1165},-9.,-1.,109.);
        if (Shot==TEXT("Turning"))View({5760,-132,1164},-3.,9.,135.,.56);
        if (Shot==TEXT("Overhand"))View({8188,-19,1165},4.,11.,253.,1.);
        if (Shot==TEXT("Underpass"))View({8380,1573,843},2.,2.,360.,1.);
        if (Shot==TEXT("LeafGust") || Shot==TEXT("LeafDrop")) {
            Crossing.Across=true;
            if(Shot==TEXT("LeafGust"))View({11469,-8,1134},3.,-3.,407.,1.);
            else View({12560,-81,1161},-12.,6.,412.,1.);
            Crossing.BreezeAt=Crossing.Time-(Shot==TEXT("LeafGust")?2.17:4.94);
        }
        if (Shot==TEXT("WindowWell")) {
            Crossing.Heard=true;Crossing.Across=true;
            View({12815,-15,1162},-56.,4.,417.,1.);
        }
    }
#endif
    AerieLamps();
    PoseAerie();
}

void ADADesk::AerieLamps() {
    for(int i=0;i<3;++i)for(int k=0;k<3;++k)if(auto* Lamp=Landmark(AirName(TEXT("Count"),i,k)))
        Lamp->SetActorHiddenInGame(k>Crossing.Mark(i));
}

const TCHAR* ADADesk::AeriePrompt(const AActor* Target) const {
    if (!InAerie)return nullptr;
    if (Binoculars())return TEXT("放下望远镜");
    if (MyLine)return TEXT("松开绳子");
    if (CloudRide==Passage::LowerSeat || CloudRide==Passage::UpperSeat)return TEXT("起身");
    if (CloudRide==Passage::Bars)return TEXT("松手");
    if (Crossing.Swinging && AtBrake(GetPawn()))return Crossing.Aligned()?TEXT("落闸！"):TEXT("压住桥闸");
    if (Bridging() || !Target || Target->Tags.IsEmpty())return nullptr;
    const FName Key=Target->Tags[0];
    if (Key==TEXT("AirRest") || Key==TEXT("AirListen"))return TEXT("坐下听");
    if (!Crossing.LadderDown && Crossing.HeldLine<0 && Key.ToString().StartsWith(TEXT("AirTackle")))return TEXT("抓住绳子");
    if (Crossing.LadderDown && (Key==TEXT("AirClimb0") || Key==TEXT("AirClimb1")))return TEXT("爬上木梯");
    if (Key==TEXT("AirGlass"))return TEXT("看藤墙");
    if (Key==TEXT("AirLatch") && Crossing.Rotation<0.)return TEXT("解开桥索");
    if (Key==TEXT("AirGrip0") || Key==TEXT("AirGrip1"))return TEXT("攀过横杆");
    return nullptr;
}

void ADADesk::StopTraverse() {
    CloudRide=Passage::Free;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    Agent->Eye->SetFieldOfView(83.f);
    Move->StopMovementImmediately();
    Move->SetMovementMode(MOVE_Walking);
    Move->bForceNextFloorCheck=true;
    SeatDrop=0;
    Crossing.Sight=0.;
    Crossing.Listening=0.;
}

void ADADesk::UseAerie(AActor* Target,ADADesk* Reader) {
    if(!Reader)Reader=this;
    if (Reader->Bridging()) {
        if (Reader->CloudRide!=Passage::Ladder)Reader->StopTraverse();
        return;
    }
    auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    if (Hauler.Get()==Reader) {
        Reader->MyLine=false;
        Hauler.Reset();
        AerieFeedback(Crossing.LetGo(),Reader);
        return;
    }
    if (!Move->IsMovingOnGround())return;
    if (Crossing.Swinging && AtBrake(Agent)) {
        AerieFeedback(Crossing.Brake(),Reader);
        PoseAerie();
        return;
    }
    if(!Target || Target->IsHidden() || Target->Tags.IsEmpty())return;
    const FName Key=Target->Tags[0];
    for(int i=0;i<3;++i)if (Key==AirName(TEXT("Tackle"),i)) {
        const auto At=Agent->GetActorLocation()*.01;
        const auto Grip=Crossing.CatchLine(i,{At.X,At.Y,At.Z-.9});
        if(Grip==OakEvent::Grip){Hauler=Reader;Reader->MyLine=true;PoseAerie();}
        AerieFeedback(Grip,Reader);
        return;
    }
    if (Key==TEXT("AirLatch")) {
        AerieFeedback(Crossing.Untie(),Reader);
        PoseAerie();
        return;
    }
    const bool Ladder=Key==TEXT("AirClimb0") || Key==TEXT("AirClimb1");
    const bool Bars=Key==TEXT("AirGrip0") || Key==TEXT("AirGrip1");
    if (Key==TEXT("AirGlass")) {
        Reader->CloudRide=Passage::Glass;
        Reader->ClientInfo(TEXT("两边的藤要分开了。看里面挂着几盏灯。"),3.);
    } else if (Key==TEXT("AirRest") || Key==TEXT("AirListen")) {
        Reader->CloudRide=Key==TEXT("AirRest")?Passage::LowerSeat:Passage::UpperSeat;
        JourneySound(TEXT("OakCreak"),Target->GetActorLocation(),.43f);
        if(Key==TEXT("AirListen") && Crossing.Stir()) {
            JourneySound(TEXT("Frond2"),FVector(11606,0,1269),.66f);
            PoseAerie();
        }
    } else if ((Ladder && Crossing.LadderDown) || Bars) {
        Reader->CloudRide=Ladder?Passage::Ladder:Passage::Bars;
        JourneySound(TEXT("OakStep1"),Agent->GetActorLocation(),.61f);
    } else return;
    Reader->RideStart=Agent->GetActorLocation();
    Reader->SkyLook=Reader->GetControlRotation();
    Reader->SeatAge=0.;
    Reader->Returning=Key==TEXT("AirGrip1");
    Agent->UnCrouch();
    Move->StopMovementImmediately();
    Move->DisableMovement();
}

void ADADesk::AerieFeedback(OakEvent What,ADADesk* Reader) {
    using E=OakEvent;
    if(!Reader)Reader=this;
    const auto Here=Reader->GetPawn()->GetActorLocation();
    const bool Share=What==E::Tied || What==E::Step || What==E::Slip || What==E::Released ||
        What==E::Turning || What==E::Latched || What==E::Water;
    auto Tell=[&](const FString& Words,float Duration) {
        if(!InCrew())Say(Words,Duration);
        else if(Share)Announce(Words,Duration);
        else Reader->ClientInfo(Words,Duration);
    };
    auto Sound=[&](FName Name,float Level=.68f){JourneySound(Name,Here,Level);};
    switch(What) {
    case E::Idle:break;
    case E::Lean:
        Tell(Crossing.Calm<0?TEXT("左边的藤几乎不动。右边风大，得蹲低。"):TEXT("右边的藤几乎不动。左边风大，得蹲低。"),4.5);
        break;
    case E::Grip:Sound(TEXT("Drape"));Tell(TEXT("抓住了。往后走，看看哪件东西在降。"),3.);break;
    case E::Crate:Sound(TEXT("OakCreak"));Tell(TEXT("这根绳吊着行李。"),2.8);break;
    case E::ReturnLine:Sound(TEXT("Drape"),.38f);break;
    case E::Tied:Sound(TEXT("Chain"));Tell(TEXT("木梯落到底了，棘爪已经卡住。"),3.4);break;
    case E::Look:Tell(TEXT("桥索还绷着。转轴边有三块能踩下去的板。"),4.);break;
    case E::Sight:
        Tell(FString::Printf(TEXT("从左往右，%d 盏、%d 盏、%d 盏。桥头的绳圈也分了三组。"),
            1+Crossing.Mark(0),1+Crossing.Mark(1),1+Crossing.Mark(2)),7.);
        break;
    case E::Step:Sound(TEXT("OakCreak"));Tell(TEXT("脚下的木板扣住了。"),1.4);break;
    case E::Slip:Sound(TEXT("Drape"));Tell(TEXT("木板弹了回来。看一眼藤后那几串灯。"),2.9);break;
    case E::Released:Sound(TEXT("Snap"));Tell(TEXT("三只卡扣都松了。现在能解桥索了。"),4.);break;
    case E::Turning:Sound(TEXT("Chain"));Tell(TEXT("桥在转。等两头的栏杆对齐，再落闸。"),4.);break;
    case E::TooSoon:Sound(TEXT("OakCreak"));Tell(TEXT("没扣上。等桥摆回来。"),2.);break;
    case E::Latched:Tell(TEXT("闸扣上了，能走了。"),2.);JourneySound(TEXT("OakCreak"),FVector(6110,0,1000),.98f);break;
    case E::Across:Tell(TEXT("下面有条廊桥。横杆能抄近路。"),3.5);break;
    case E::Water:Tell(TEXT("就是这边。雾散了，断口下面有一排窗。"),3.7);break;
    case E::Miss: {
        if(Hauler.Get()==Reader){Crossing.LetGo();Hauler.Reset();Reader->MyLine=false;}
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        Reader->StopTraverse();
        if(Reader==this && PlayerCameraManager)PlayerCameraManager->StartCameraFade(.92f,0,.42f,FLinearColor(.77f,.87f,.94f),false,false);
        Agent->SetActorLocation(Reader->SafePlank,false,nullptr,ETeleportType::TeleportPhysics);
        ++Reader->LandingSerial;
        Tell(Here.X>12300.?TEXT("风又把我送回来了。得找有水声的那一头。"):TEXT("又站回桥上了。"),2.9);
        break;
    }
    case E::Exit:TravelTo(TEXT("/Game/Generated/L188"));break;
    }
}

void ADADesk::PoseAerie() {
    const double T=Crossing.Time;
    // The server sends one launch time, never individual transforms.
    // Once the last leaf is gone, leave the whole group asleep.
    const bool Gust=Crossing.Drifting();
    if(Gust || GustWasVisible) {
        for(int side=0;side<3;++side)for(int leaf=0;leaf<DAAerie::LeafCount;++leaf) {
            auto* A=Landmark(AirName(TEXT("Loose"),side,leaf));
            if(!A)continue;
            const auto Drift=DAAerie::SampleLeaf(Crossing.GustAge(),side,leaf,Crossing.Outlet);
            const bool Show=Drift.Radius>.004;
            if(A->IsHidden()==Show)A->SetActorHiddenInGame(!Show);
            if(!Show)continue;
            const auto& P=Drift.Place;
            A->SetActorTransform(FTransform(FRotator(Drift.Pitch,Drift.Yaw,Drift.Roll),
                FVector(100.*P.X,100.*P.Y,100.*P.Z),FVector(.489*Drift.Radius,Drift.Radius,1.)));
        }
        GustWasVisible=Gust;
    }
    // One pivot for the floor ribbon, its five board modules and both rails.
    if(LastDock!=Crossing.Rotation) {
        const FVector Pivot(7110,0,1000);
        const FQuat Turn(FVector::UpVector,(1.-FMath::Max(0.,Crossing.Rotation))*UE_HALF_PI);
        for(const auto& Part:Turntable)if(auto* A=Part.Actor.Get()) {
            const auto Where=Pivot+Turn.RotateVector(Part.Rest.GetLocation()-Pivot);
            A->SetActorLocationAndRotation(Where,Turn*Part.Rest.GetRotation(),false,nullptr,ETeleportType::TeleportPhysics);
            if(!A->ActorHasTag(TEXT("AirSpanSwag")))A->SetActorEnableCollision(Crossing.Docked());
        }
        LastDock=Crossing.Rotation;
    }
    auto Offset=[&](FName Key,const FVector& Delta) {
        if(auto* Part=ErgParts.Find(Key))if(auto* A=Part->Actor.Get())
            A->SetActorLocation(Part->Rest.GetLocation()+Delta);
    };
    // Run the hauled line from the hand, over a pair of fixed sheaves,
    // down to the actual load. Following it overhead works for every weave.
    auto Cable=[&](FName Key,const FVector& A,const FVector& B) {
        if (auto* Rope=Landmark(Key)) {
            const double Width=Key.ToString().StartsWith(TEXT("AirSwing"))?4.2:3.4;
            Rope->SetActorTransform(FTransform(FRotationMatrix::MakeFromZ(B-A).ToQuat(),
                (A+B)*.5,FVector(Width,Width,FVector::Dist(A,B))*.01));
        }
    };
    for(int i=0;i<3;++i) {
        const int load=Crossing.LoadFor(i);
        const double lift=342.*(1.-(load==1 && Crossing.LadderDown?1.:
                               i==Crossing.HeldLine?Crossing.Pull:0.));
        const FVector head(3321.,139.*(i-1),1437.-9*i);
        const FVector tail(3502.,164.*(load-1),1437.-9*i);
        FVector Knot(3321.,head.Y,454.);
        if (i==Crossing.HeldLine) {
            if(auto* Hand=Hauler.Get();Hand && Hand->GetPawn()) {
                const auto Aim=Hand->GetControlRotation();
                KnotPosition=Hand->GetPawn()->GetActorLocation()+Aim.RotateVector(FVector(64.,-24.,28.));
            }
            Knot=KnotPosition;
        } else if(Crossing.LadderDown) Knot.Z+=305.;
        if(auto* Handle=Landmark(AirName(TEXT("Tackle"),i))) {
            Handle->SetActorEnableCollision(!Crossing.LadderDown && Crossing.HeldLine<0);
            Handle->SetActorLocation(Knot);
        }
        Cable(AirName(TEXT("Cord"),i),Knot,head);
        Cable(AirName(TEXT("Swing"),i),head,tail);
        Cable(AirName(TEXT("Fall"),i),tail,FVector(tail.X,tail.Y,(load==1?1000.:453.)+lift));
        if(load==1)for(int j=0;j<2;++j)Offset(AirName(TEXT("Climb"),j),FVector(0.,0.,lift));
        else Offset(AirName(TEXT("Bale"),load),FVector(0.,0.,lift));
    }
    for(int side:{-1,1}) {
        const double push=Crossing.Load(side);
        for(int j=0;j<4;++j) {
            const auto Key=AirName(TEXT("Leaf"),side,j);
            if(auto* Part=ErgParts.Find(Key))if(auto* A=Part->Actor.Get()) {
                const double Angle=side*(push*1.23+.037*FMath::Sin(T*2.61+j));
                const FVector Tip=Part->Rest.GetLocation()+FVector(0,0,224);
                FQuat Bend(FVector::ForwardVector,Angle);
                A->SetActorLocationAndRotation(Tip+Bend.RotateVector(FVector(0,0,-224)),Bend*Part->Rest.GetRotation());
            }
        }
        for(int j=0;j<7;++j) {
            const double gap=-439.*(1.-DAAerie::Aperture(T));
            Offset(AirName(TEXT("Shade"),side,j),FVector(0,side*gap,27.*FMath::Sin(.78*T+j)));
        }
    }
    for(int i=0;i<3;++i) {
        bool down=false;
        for(int k=0;k<Crossing.Progress;++k)down|=Crossing.Mark(k)==i;
        Offset(AirName(TEXT("Plate"),i),FVector(0,0,down?-7.:0.));
        for(int j=0;j<=i;++j)Offset(AirName(TEXT("Coil"),i,j),FVector(0,0,down?-7.:0.));
        Offset(AirName(TEXT("Bell"),i),FVector(0,0,down?91.:0.));
        if(auto* Fog=Landmark(AirName(TEXT("Break"),i))) {
            if(auto* C=Fog->FindComponentByClass<ULocalFogVolumeComponent>()) {
                const bool open=i==Crossing.Outlet;
                C->SetRadialFogExtinction(open?(Crossing.Heard?.14f:1.46f):7.95f);
            }
        }
    }
    if (auto* A=Landmark(TEXT("AirLatch"))) {
        A->SetActorHiddenInGame(Crossing.Rotation>=0.);
        A->SetActorEnableCollision(Crossing.Rotation<0.);
    }
    if (SkyTime) {
        SkyTime->SetScalarParameterValue(TEXT("Hour"),float(T*.00172));
        SkyTime->SetScalarParameterValue(TEXT("Sunset"),.16f+.61f*float(DAAerie::Ease(T/510.)));
    }
    if(auto* Sun=Landmark(TEXT("AirSun")))
        Sun->SetActorRotation(FRotator(-19.-11.*FMath::Sin(T*.006),119.+T*.09855,0));
}

void ADADesk::TickAerie(float Dt) {
    if(!GetPawn() || Dt<=0.f || Crossing.Done)return;
    const auto Team=LivingReaders();
    Crossing.AdvanceBridge(Dt);
    if(Crossing.HeldLine>=0) {
        auto* Holder=Hauler.Get();
        if(!Holder || !Team.Contains(Holder) || !Holder->CanHoldEquipment()) {
            if(Holder)Holder->MyLine=false;
            Crossing.LetGo();
            Hauler.Reset();
        }
    }
    unsigned Boards=0;
    for(auto* Reader:Team) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Here=Agent->GetActorLocation();
        const auto Feet=Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const DAAerie::Point P{Feet.X*.01,Feet.Y*.01,Feet.Z*.01};
        if(Reader->Bridging()){Reader->Traverse(Dt);continue;}
        const bool Standing=Agent->GetCharacterMovement()->IsMovingOnGround();
        const auto What=Crossing.Landing(P,Standing);
        if(What!=OakEvent::Idle)AerieFeedback(What,Reader);
        if(Crossing.Done)return;
        if(What==OakEvent::Miss)continue;
        if(Hauler.Get()==Reader) {
            const auto Load=Crossing.Haul(P);
            if(Crossing.HeldLine<0){Reader->MyLine=false;Hauler.Reset();}
            if(Load!=OakEvent::Idle)AerieFeedback(Load,Reader);
        }
        if(!Standing)continue;
        const int Plate=DAAerie::Plate(P);
        if(Plate>=0)Boards|=1u<<Plate;
        Reader->RememberPlank(Here);
        if(!InCrew()) {
            const double Load=Crossing.Wind(P,Agent->bIsCrouched);
            if(Load!=0.) {
                FHitResult Hit;
                Agent->AddActorWorldOffset(FVector(0,Load*Dt*100.,0),true,&Hit);
            }
        }
        Reader->AerieHints(P);
    }
    const auto Strike=Crossing.Footfall(Boards);
    if(Strike!=OakEvent::Idle)AerieFeedback(Strike);
    AerieAmbience();
}

void ADADesk::ServerSkyLook_Implementation(uint16 Yaw,uint16 Pitch) {
    if(!InAerie || !Briefed || Fallen() || (CloudRide!=Passage::Glass && CloudRide!=Passage::UpperSeat))return;
    SkyLook=FRotator(FRotator::DecompressAxisFromShort(Pitch),FRotator::DecompressAxisFromShort(Yaw),0);
}
void ADADesk::ServerRise_Implementation() {
    if(InAerie && GetPawn() && (CloudRide==Passage::LowerSeat || CloudRide==Passage::UpperSeat || CloudRide==Passage::Glass))
        StopTraverse();
}

void ADADesk::Traverse(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Lead=InCrew() && HasAuthority()?FloorDesk():this;
    const auto Here=Agent->GetActorLocation();
    const double Prev=SeatAge;
    SeatAge+=Dt;
    const bool Still=CloudRide==Passage::LowerSeat || CloudRide==Passage::UpperSeat;
    const bool Glass=CloudRide==Passage::Glass;
    if(Still || Glass) {
        if(IsLocalController()) {
            SkyLook=GetControlRotation();
            if(!HasAuthority() && (Glass || CloudRide==Passage::UpperSeat) && SeatAge>=NextLook) {
                ServerSkyLook(FRotator::CompressAxisToShort(SkyLook.Yaw),FRotator::CompressAxisToShort(SkyLook.Pitch));
                NextLook=SeatAge+.06;
            }
        }
        if(Still)SeatDrop=47.f*DAAerie::Ease(SeatAge/.41);
        if(Glass)Agent->Eye->SetFieldOfView(FMath::Lerp(83.,31.,DAAerie::Ease(SeatAge/.28)));
        if(Still && SeatAge>=.78 && Prev<.78) {
            if(CloudRide==Passage::UpperSeat) {
                NextWater=0.;
                if(HasAuthority() && !Lead->Crossing.Heard)ClientInfo(TEXT("听听桥下的水声。留意往下落的叶子。"),4.);
            } else if(HasAuthority())Lead->AerieFeedback(OakEvent::Lean,this);
        }
        if(HasAuthority() && Glass) {
            const auto Eye=IsLocalController()?Agent->Eye->GetComponentLocation():Here+FVector(0,0,70);
            const auto Away=FVector(6500,-1800,1526)-Eye;
            const bool Center=FVector::DotProduct(SkyLook.Vector(),Away.GetSafeNormal())>.996;
            Crossing.Time=Lead->Crossing.Time;
            if(Crossing.Observe(Dt,Center)==OakEvent::Sight)Lead->AerieFeedback(OakEvent::Sight,this);
        }
        if(HasAuthority() && CloudRide==Passage::UpperSeat && SeatAge>.78 && !Lead->Crossing.Heard) {
            const FVector Water(12850,100*DAAerie::Jetty(Lead->Crossing.Outlet),752);
            const auto Axis=SkyLook.Vector().GetSafeNormal2D();
            const auto Bearing=(Water-Here).GetSafeNormal2D();
            if(Crossing.Listen(Dt,FVector::DotProduct(Axis,Bearing)>.956)==OakEvent::Water) {
                Lead->Crossing.Heard=true;
                Lead->AerieFeedback(OakEvent::Water,this);
            }
        }
        if(IsLocalController() && SeatAge>.4 && !RiseSent && (Held(TEXT("Forward")) || Held(TEXT("Back")) ||
            (Still && (Held(TEXT("Left")) || Held(TEXT("Right")))))) {
            if(HasAuthority())StopTraverse();
            else {RiseSent=true;ServerRise();}
        }
        return;
    }
    const bool Up=CloudRide==Passage::Ladder;
    const double Duration=Up?4.28:8.73;
    const double Phase=FMath::Min(1.,SeatAge/Duration);
    FVector At;
    if(Up) {
        // Approach the ladder, clear the lip vertically, then step
        // over it. The eye retains the player's pitch and heading.
        const FVector Base(3440,0,453),Top(3440,0,1111),End(3604,0,DeckHeight);
        At=FMath::Lerp(RideStart,Base,DAAerie::Ease(Phase/.144));
        At+=FVector(0,0,Top.Z-Base.Z)*DAAerie::Ease((Phase-.12)/.72);
        At+=(End-Top)*DAAerie::Ease((Phase-.84)/.16);
    } else {
        const FVector First(Returning?10478.:8674.,0,1124),Last(Returning?8674.:10478.,0,1124);
        const FVector End(Returning?8537.:10612.,0,DeckHeight);
        At=FMath::Lerp(RideStart,First,DAAerie::Ease(Phase/.094));
        const double Walk=FMath::Clamp((Phase-.094)/.812,0.,1.);
        At+=(Last-First)*(Walk-.003*FMath::Sin(Walk*56.*UE_PI));
        At+=(End-Last)*DAAerie::Ease((Phase-.906)/.094);
    }
    Agent->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
    if(HasAuthority() && int(SeatAge/.41)!=int(Prev/.41))
        Lead->JourneySound(int(SeatAge/.41)%2?TEXT("OakStep1"):TEXT("OakStep2"),At+FVector(0,0,78),.31f);
    if(Phase>=1. && HasAuthority()) {
        StopTraverse();
        SafePlank=At;
        ++LandingSerial;
        if(Up)ClientInfo(TEXT("左边的望远镜正对着藤墙。"),3.4f);
    }
}

void ADADesk::RememberPlank(FVector Here) {
    // Recovery always returns to a landing on the actual route, never
    // to a moving rail, a pressure board, or the edge of the drop.
    for(const FVector& Stop:{FVector(1400,0,93),FVector(1400,-1800,93),FVector(1400,1800,93),
        FVector(3200,1800,453),FVector(3200,-1800,453),FVector(3200,0,453),
        FVector(4320,0,1093),FVector(4320,-1100,1093),FVector(5400,0,1093),FVector(8420,0,1093),
        FVector(8430,1600,773),FVector(10730,1600,773),FVector(10730,0,1093),FVector(11500,0,1093)}) {
        if (FVector::DistSquared(Stop,Here)<FMath::Square(146.))SafePlank=Stop;
    }
}

void ADADesk::AerieHints(DAAerie::Point P) {
    const auto& World=InCrew()?FloorDesk()->Crossing:Crossing;
    if(!WindNotice && P.X>8.4 && P.X<=16.) {
        WindNotice=true;
        ClientInfo(TEXT("看桥边的藤。蹲下能顶住横风。"),3.2f);
    }
    if(!HoistNotice && P.X>29. && P.X<34. && FMath::Abs(P.Y)<7. && !World.LadderDown) {
        HoistNotice=true;
        ClientInfo(TEXT("梯子收在上面。顺着滑轮找绳头。"),4.);
    }
    if(!ScopeNotice && P.X>50. && P.X<57. && !Crossing.Saw && !World.Freed()) {
        ScopeNotice=true;
        ClientInfo(TEXT("三块板上都有绳圈。望远镜那边挂着三串灯。"),4.5f);
    }
    if(!LandingNotice && P.X>110. && !World.Heard) {
        LandingNotice=true;
        ClientInfo(TEXT("下面有水声。坐下，等风静一静。"),3.8f);
    }
}

void ADADesk::AerieAmbience() {
    const auto P=GetPawn()->GetActorLocation()*.01;
    const double T=Crossing.Time;
    const bool Still=CloudRide==Passage::LowerSeat || CloudRide==Passage::UpperSeat;
    if(IsValid(MusicBox))MusicBox->SetVolumeMultiplier(Still?.041f:.335f);
    if(!IsValid(AirStream) || !AirStream->IsPlaying())
        AirStream=UGameplayStatics::SpawnSound2D(this,BayClips.FindRef(TEXT("Wind")),.09f);
    if(IsValid(AirStream))AirStream->SetVolumeMultiplier(Still?.005f:.094f+.107f*DAAerie::Strength(T));
    if(T>=NextRustle && P.X<37.) {
        int Side=-Crossing.Calm;
        if(auto* A=Landmark(AirName(TEXT("Leaf"),Side,int(T)%4))) {
            FName Foliage[]={TEXT("Frond1"),TEXT("Frond2"),TEXT("Frond3")};
            BaySound(Foliage[int(T*2.3)%3],A->GetActorLocation()+FVector(0,0,150),Still?.92f:.45f+.34f*Crossing.Load(Side));
        }
        NextRustle=T+1.57-.91*DAAerie::Strength(T);
    }
    if(T>=NextWater && P.X>104.) {
        BaySound(TEXT("Runoff"),FVector(12850,100*DAAerie::Jetty(Crossing.Outlet),752),Still?1.13f:.68f);
        auto* Audio=BayClips.FindRef(TEXT("Runoff")).Get();
        NextWater=T+(Audio?FMath::Max(.67f,Audio->GetDuration()):3.f)+.35;
    }
    PoseAerie();
}

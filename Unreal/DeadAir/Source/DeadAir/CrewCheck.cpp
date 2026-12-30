#include "DAStation.h"
#if WITH_EDITOR
#include "DAWatch.h"
#include "DAPursuer.h"
#include "TapeStore.h"
#include "Camera/CameraComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "EngineUtils.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "InputKeyEventArgs.h"
#include "Camera/CameraActor.h"
#include "GameFramework/PlayerStart.h"
#include "Engine/Light.h"
#include "Components/LightComponent.h"
extern bool CrewReachPoint(AActor*,ADAOperator*,FVector&,FRotator&);

void ADADesk::CrewProbe(float Dt) {
    if(!DATape::PrivateProfile()) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck requires private profiles"));
        FPlatformMisc::RequestExitWithStatus(false,1);return;
    }
    auto Fail=[](const TCHAR* What) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck failed %s"),What);
        FPlatformMisc::RequestExitWithStatus(false,1);
    };
    const double Now=FPlatformTime::Seconds();
    FString Endpoint;
    const bool Guest=FParse::Value(FCommandLine::Get(),TEXT("DAJoin="),Endpoint);
    const bool Fifth=FParse::Param(FCommandLine::Get(),TEXT("DAFullRoom"));
    const bool Four=FParse::Param(FCommandLine::Get(),TEXT("DACrewFour"));
    FString Private;
    FParse::Value(FCommandLine::Get(),TEXT("userdir="),Private);
    const bool Leave=Four && FPaths::FileExists(Private/TEXT("leave-room"));
    if(!InCrew()) {
        if(Leave && Screen==Page::Title) {
            if(ProbePhase!=99)UE_LOG(LogTemp,Display,TEXT("CrewCheck returned to menu PASS"));
            ProbePhase=99;return;
        }
        if(Fifth && InRoom() && Feedback.Contains(TEXT("房间已满"))) {
            if(ProbePhase!=5)UE_LOG(LogTemp,Display,TEXT("CrewCheck no vacancy PASS"));
            ProbePhase=5;return;
        }
        if(ProbePhase!=0)return;
        ProbePhase=1;
        static bool Tried=false;
        if(Tried)return Fail(TEXT("unexpected return to title"));
        Tried=true;
        if(Screen!=Page::Title)return Fail(TEXT("main menu"));
        SelectRow(Lines().Num()-2);
        Press(EKeys::Enter);
        if(!InRoom())return Fail(TEXT("room page"));
        if(Guest) {
            FString Normal;
            if(!UDANightShift::Endpoint(Endpoint,Normal) || !Normal.StartsWith(TEXT("127.0.0.1:")))return Fail(TEXT("loopback"));
            RoomAddress=Normal;SelectRow(2);
        }
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dial %s"),Guest?TEXT("join"):TEXT("host"));
        Press(EKeys::Enter);
        return;
    }
    // During a pending connection GetNetMode can already return NM_Client.
    if(Fifth) {
        if(HasFrame)return Fail(TEXT("fifth player admitted"));
        return;
    }
    auto* Me=Cast<ADAOperator>(GetPawn());
    if(!Me || !Me->Suit || (!InPark && (!Hunter || !Hunter->Ready())))return;
    if(Me->Joints.Bind.Num()<90)return Fail(TEXT("wardrobe"));
    ADAOperator* Other=nullptr;
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(*It!=Me)Other=*It;
    if(!Other || !Other->Suit || Other->Joints.Bind.Num()<90)return;
    auto* Partner=Cast<ADADesk>(Other->GetController());
    if((Guest && !HasFrame) || (!Guest && (!Partner || !Partner->Briefed)))return;
    if(ProbePhase==0) {
        ProbePhase=1;ProbeAt=Now;
        UE_LOG(LogTemp,Display,TEXT("CrewCheck pair %s local=%s other=%s Bones=%d"),Guest?TEXT("guest"):TEXT("host"),
            *Me->GetActorLocation().ToString(),*Other->GetActorLocation().ToString(),Me->Joints.Bind.Num());
    }
    auto Phase=[&](int I){
        ProbeAt=Now;ProbePhase=I;
        UE_LOG(LogTemp,Display,TEXT("CrewCheck %s phase=%d"),*UGameplayStatics::GetCurrentLevelName(this),I);
    };
    auto Since=[&](){return Now-ProbeAt;};
    if(Since()>(Four?95.:22.))return Fail(TEXT("wait for partner action"));
    if(ProbePhase==1 && Since()>.4) {
        Phase(2);UE_LOG(LogTemp,Display,TEXT("CrewCheck handshake PASS"));
    }
    if(ProbePhase<2)return;
    auto Tagged=[&](FName Tag)->AActor* {
        for(TActorIterator<AActor> It(GetWorld());It;++It)if(It->ActorHasTag(Tag))return *It;
        return nullptr;
    };
    auto Click=[&](AActor* Target,FRotator Gaze){
        SetControlRotation(Gaze);Me->Eye->SetWorldRotation(Gaze);
        if(Me->Aim()!=Target) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck failed aim %s saw %s at %s"),*GetNameSafe(Target),*GetNameSafe(Me->Aim()),*Me->GetActorLocation().ToString());
            return false;
        }
        Press(Binding(TEXT("Use")));
        // Same-tick turn. No later trace can hit the intended target.
        const auto Away=FRotator(0,Gaze.Yaw+160,0);
        SetControlRotation(Away);Me->Eye->SetWorldRotation(Away);
        return true;
    };
    auto Reach=[&](FName Tag,ADAOperator* Person)->bool {
        AActor* Device=Tagged(Tag);
        FVector Stand;FRotator Face;
        if(!Device || !CrewReachPoint(Device,Person,Stand,Face) || Person->Fallen) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck station %s device=%s fallen=%d at=%s"),*Tag.ToString(),*GetNameSafe(Device),
                int(Person->Fallen),*Person->GetActorLocation().ToString());
            return false;
        }
        Person->GetCharacterMovement()->StopMovementImmediately();
        Person->SetActorLocation(Stand,false,nullptr,ETeleportType::TeleportPhysics);
        if(Person==Me)return Click(Device,Face);
        Partner->ClientSetLocation(Stand,Face);
        return true;
    };
    auto TryAt=[&](AActor* Device) {
        if(!Device)return false;
        FVector C,R;Device->GetActorBounds(true,C,R);
        const auto From=Me->Eye->GetComponentLocation();
        if(FVector::Dist(From,C)>260+R.Size())return false;
        for(double H:{0.,.5,-.6,.85,-.86})for(double X:{0.,-.5,.5})for(double Y:{0.,-.5,.5}) {
            const auto Dir=(C+FVector(X*R.X,Y*R.Y,H*R.Z)-From).Rotation();
            Me->Eye->SetWorldRotation(Dir);
            if(Me->Aim()==Device)return Click(Device,Dir);
        }
        return false;
    };
    auto MoveKey=[&](FKey Key,EInputEvent E){
        InputKey(FInputKeyEventArgs(nullptr,FInputDeviceId::CreateFromInternalId(0),Key,E,E==IE_Pressed?1.f:0.f,false,FPlatformTime::Cycles64()));
    };
    if(Four) {
        // The first guest claims the lamp before either late joiner connects.
        // Check all four rigs, separate spawn points, the shared pickup and
        // its one owner on every process, including each new client.
        const bool First=Guest && !FParse::Param(FCommandLine::Get(),TEXT("DALate"));
        if(First && ProbePhase==2) {
            if(!TryAt(Tagged(TEXT("Torch"))))return Fail(TEXT("first guest aim"));
            Phase(3);
        }
        if(First && ProbePhase==3 && Satchel.Held()==DABag::Lamp && FixedKit[DABag::Lamp]->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck first claim PASS"));Phase(4);
        }
        if(ProbePhase==5 && First && Leave) {
            Press(EKeys::Escape);SelectRow(Lines().Num()-2);Press(EKeys::Enter);
            if(Screen!=Page::Leave)return Fail(TEXT("leave confirmation"));
            SelectRow(1);Press(EKeys::Enter);Phase(6);return;
        }
        if(ProbePhase==5 && !First) {
            int Players=0,Drops=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It)++Players;
            for(const auto& Pair:Supplies)
                if(Cast<ADALooseKit>(Pair.Key.Get()) && Pair.Value==DABag::Lamp)++Drops;
            if(Players==3 && Drops==1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck departure loot PASS"));Phase(6);
            }
        }
        if(ProbePhase>=5 || !FixedKit[DABag::Lamp]->IsHidden())return;
        int Owners=0;
        TArray<FVector> Spots;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
            if(!It->Suit || It->Joints.Bind.Num()<90 || It->Fallen)return;
            if(!Guest) {
                auto* Desk=Cast<ADADesk>(It->GetController());
                if(!Desk || !Desk->Briefed)return;
            }
            Owners+=((It->Wear&7)==DABag::Lamp);
            for(const auto& Prev:Spots)
                if(FVector::Dist2D(Prev,It->GetActorLocation())<64.)return;
            Spots.Add(It->GetActorLocation());
        }
        if(Spots.Num()==4 && Owners==1 && (Satchel.Find(DABag::Lamp)>=0)==First) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck full room PASS"));Phase(5);
        }
        return;
    }
    static bool Lost=false;
    if(InPark || InPower) {
        if(ProbePhase==2 && (Me->Fallen || (Guest && Satchel.Held()!=DABag::Lamp))) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck lost equipment at %s held=%d lamp=%d wear=%d"),*UGameplayStatics::GetCurrentLevelName(this),
                int(Satchel.Held()),int(RoomLamp),int(Me->Wear));
            return Fail(TEXT("missing entry items"));
        }
    }
    if(InPark) {
        if(Traffic.Num()!=6 || Vacant.Num()!=8)return Fail(TEXT("garage population"));
        if(!Guest) {
            if(ProbePhase==2 && Since()>.45) {
                if(!Reach(TEXT("Donor"),Me) || !Parking.Ticket)return Fail(TEXT("garage ticket"));
                if(!Reach(TEXT("JumpPack"),Other))return Fail(TEXT("jump pack reach"));
                Phase(3);
            }
            if(ProbePhase==3 && Parking.Battery && Since()>.2) {
                if(!Reach(TEXT("Roller"),Me) || !Parking.Running)return Fail(TEXT("roller ignition"));
                // Keep both people outside the car's sweep during accelerated travel.
                const FVector Roof(-1309,492,1593);
                Other->SetActorLocation(Roof);Partner->ClientSetLocation(Roof,FRotator::ZeroRotator);
                Me->SetActorLocation(FVector(932,104,992));
                Phase(4);
            }
            if(ProbePhase==4 && Since()>1.1) {
                for(int I=0;I<100 && !Parking.Powered;++I)TickPark(.095f);
                if(!Parking.Powered)return Fail(TEXT("roller position"));
                if(Parking.EntryTicket && !Reach(TEXT("Reverser"),Me))return Fail(TEXT("circuit switch"));
                Phase(5);
            }
            if(ProbePhase==5 && Since()>.52) {
                if(!Reach(TEXT("Pay"),Me) || !Parking.Authorized)return Fail(TEXT("pay terminal"));
                Phase(6);
            }
            if(ProbePhase==6 && Parking.Open() && Since()>2.86) {
                if(Other->Fallen || Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("guest lost at garage"));
                if(!Reach(TEXT("Grid"),Me) || !Parking.Finished)return Fail(TEXT("garage gate"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared park PASS"));Phase(7);
            }
        } else {
            if(ProbePhase==2 && TryAt(Tagged(TEXT("JumpPack"))))Phase(3);
            if(ProbePhase==3 && Parking.Ticket && Parking.Battery && Parking.Running && Parking.Travel>80 &&
                Tagged(TEXT("JumpPack"))->IsHidden() && Roller->GetActorLocation().X<1430.)Phase(4);
            if(ProbePhase==4 && Parking.Powered && Parking.Blackout() && LightsOut && Filled && Shared.Space!=0)Phase(5);
            if(ProbePhase==5 && Parking.Open() && !LightsOut && FMath::Abs(Roller->GetActorLocation().X+1510.)<1. &&
               FMath::Abs((Parking.EntryCircuit?EntryArm:ExitArm)->GetActorRotation().Pitch)>80.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared park PASS"));Phase(6);
            }
        }
        return;
    }
    if(InPower) {
        if(!Guest) {
            if(ProbePhase==2 && Since()>.5) {
                // One player is the nearer target. Their partner, behind
                // them, has the lamp and must land two distinct flashes.
                const FVector TorchAt(2110,2160,93);
                Me->SetActorLocation(FVector(1970,2160,93));SetControlRotation(FRotator::ZeroRotator);
                Other->SetActorLocation(TorchAt,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(TorchAt,FRotator(-15,180,0));
                Hunter->Portrait(FVector(1660,2160,0),FRotator::ZeroRotator);
                Phase(51);
            }
            if(ProbePhase==51 && Hunter->Repelled()) {
                if(Quarry.Get()!=Me || Me->Fallen || Other->Fallen || Since()<.52 || Hunter->Pursuing())
                    return Fail(TEXT("support light and independent target"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck partner flash PASS"));Phase(52);
            }
            if(ProbePhase==52 && Since()>.38) {
                if(!Reach(TEXT("Diesel"),Other))return Fail(TEXT("diesel location"));
                Me->SetActorLocation(FVector(184,1765,93));Phase(3);
            }
            if(ProbePhase==3 && Power.Source==DAPower::Feed::Bridge && Since()>.8) {
                if(!Reach(TEXT("Selector"),Me) || Power.Source!=DAPower::Feed::Fan)return Fail(TEXT("fan source"));
                Phase(4);
            }
            if(ProbePhase==4 && Since()>.6) {
                if(!Reach(TEXT("Purge"),Me) || !Power.Bleeding)return Fail(TEXT("red valve"));
                Phase(5);
            }
            if(ProbePhase==5 && Power.Ready() && Since()>1.4) {
                if(!Reach(TEXT("Tie"),Me) || !Power.Connected)return Fail(TEXT("power up"));
                // Wait by the starting bay while the noisy shutter attracts the hound.
                Me->SetActorLocation(FVector(184,1765,93));
                Phase(6);
            }
            if(ProbePhase==6 && Power.Open() && Since()>3.) {
                if(!Reach(TEXT("Road"),Me) || !Power.Finished)return Fail(TEXT("road switch"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared power PASS"));Phase(7);
            }
        } else {
            if(ProbePhase==2 && FVector::Dist2D(Me->GetActorLocation(),FVector(2110,2160,93))<15) {
                if(!Me->Lit())return Fail(TEXT("carried torch on arrival"));
                Press(Binding(TEXT("Switch")));Phase(51);
            }
            if(ProbePhase>=51 && ProbePhase<=53) {
                SetControlRotation((FVector(1712,2160,52)-Me->Eye->GetComponentLocation()).Rotation());
                const bool NeedOn=ProbePhase!=52;
                if(Me->Lit()!=NeedOn && Since()>(NeedOn?.21:.36)) {
                    Press(Binding(TEXT("Switch")));Phase(ProbePhase+1);
                }
            }
            if(ProbePhase==54 && Me->Lit() && TryAt(Tagged(TEXT("Diesel"))))Phase(3);
            if(ProbePhase==3 && Power.Source==DAPower::Feed::Bridge)Phase(4);
            if(ProbePhase==4 && Power.Source==DAPower::Feed::Fan && Power.Bleeding && Power.Valve>.2f)Phase(5);
            if(ProbePhase==5 && Power.Open() && Panel->GetActorLocation().Z>ClosedPosition.Z+360 && AtTrialEnd) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared power PASS"));Phase(6);
            }
        }
        return;
    }
    if(!InBay) {
        if(!Guest) {
            if(ProbePhase==2 && Since()>.24) {
                auto* Drink=FixedKit[DABag::Water].Get();
                Me->SetActorLocation(FVector(245,3078,92));
                if(!Drink || !Click(Drink,(Drink->GetActorLocation()+FVector(0,0,12)-Me->Eye->GetComponentLocation()).Rotation()) ||
                    Satchel.Held()!=DABag::Water)return Fail(TEXT("host canteen pickup"));
                Phase(3);
            }
            if(ProbePhase==3 && Other->Wear==9 && Other->GetActorLocation().Y<3074.) {
                if(Partner->Satchel.Held()!=DABag::Lamp || Supplies.Contains(FixedKit[DABag::Water]))return Fail(TEXT("item split"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck replicated movement PASS speed=%.2f"),Other->GetVelocity().Size2D());
                Phase(4);
            }
            if(ProbePhase==4 && Other->bIsCrouched && Other->Joints.Duck>.8f) {
                const double Boots=Other->Suit->GetComponentLocation().Z;
                if(FMath::Abs(Boots)>6.)return Fail(TEXT("replicated feet below floor"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck crouch PASS boots=%.2f"),Boots);
                Phase(40);
            }
            if(ProbePhase==40 && !Other->bIsCrouched && Since()>.65) {
                if(!Reach(TEXT("Call"),Other))return Fail(TEXT("call stand"));
                Phase(5);
            }
            if(ProbePhase==5 && Line.Answered) {
                if(!Reach(TEXT("Breaker"),Me) || !Line.Quiet)return Fail(TEXT("switch down"));
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.65) {
                if(!Reach(TEXT("Recorder"),Me) || !Line.Heard)return Fail(TEXT("playback"));
                Phase(7);
            }
            if(ProbePhase==7 && Since()>.35) {
                if(!Reach(TEXT("Breaker"),Me) || Line.Quiet)return Fail(TEXT("switch up"));
                Phase(8);
            }
            if(ProbePhase==8 && Since()>.35) {
                if(!Reach(Line.East?TEXT("East"):TEXT("West"),Me) || !Line.Patched)return Fail(TEXT("connect call"));
                Phase(9);
            }
            if(ProbePhase==9 && Since()>.35) {
                if(!Reach(TEXT("Seam"),Me) || !Line.Open)return Fail(TEXT("open seam"));
                Phase(10);
            }
            if(ProbePhase==10 && Progress>=1 && Since()>2.1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hall PASS"));
                if(!Reach(TEXT("Gate"),Me) || !Line.Done)return Fail(TEXT("warehouse travel"));
                Phase(11);
            }
        } else {
            if(ProbePhase==2 && Since()>.22) {
                if(!TryAt(Tagged(TEXT("Torch"))))return Fail(TEXT("client torch ray"));
                Phase(3);
            }
            if(ProbePhase==3 && Satchel.Held()==DABag::Lamp) {
                Press(Binding(TEXT("Pack")));
                if(Screen!=Page::Pack || UGameplayStatics::IsGamePaused(this))return Fail(TEXT("bag did not leave world running"));
                PackFocus=0;Press(EKeys::Enter);PackFocus=4;Press(EKeys::Enter);Phase(4);
            }
            if(ProbePhase==4 && Satchel.Item[4]==DABag::Lamp) {
                Press(EKeys::SpaceBar);Press(EKeys::Escape);Phase(5);
            }
            if(ProbePhase==5 && Satchel.Held()==DABag::Lamp && (Other->Wear&7)==DABag::Water) {
                Press(Binding(TEXT("Switch")));
                SetControlRotation(FRotator(0,-90,0));
                MoveKey(Binding(TEXT("Run")),IE_Pressed);MoveKey(Binding(TEXT("Forward")),IE_Pressed);
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.43) {
                MoveKey(Binding(TEXT("Run")),IE_Released);MoveKey(Binding(TEXT("Forward")),IE_Released);
                if(!Me->Lit() || !FixedKit[DABag::Water]->IsHidden() || !FixedKit[DABag::Lamp]->IsHidden() ||
                    Me->GetActorLocation().Y>=3074.)return Fail(TEXT("client movement and collected props"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck client kit PASS"));
                MoveKey(Binding(TEXT("Duck")),IE_Pressed);
                Phase(70);
            }
            if(ProbePhase==70 && Me->bIsCrouched && Since()>.55) {
                MoveKey(Binding(TEXT("Duck")),IE_Released);
                Phase(7);
            }
            if(ProbePhase==7 && TryAt(Tagged(TEXT("Call"))))Phase(8);
            if(ProbePhase==8 && Line.Answered && Line.Quiet) {
                int Lamps=0;
                for(TActorIterator<ALight> It(GetWorld());It;++It)if(It->ActorHasTag(TEXT("Bank"))) {
                    if(It->GetLightComponent()->IsVisible())return Fail(TEXT("lit bank on guest"));
                    ++Lamps;
                }
                if(Lamps<1)return Fail(TEXT("bank was not found"));
                Phase(9);
            }
            if(ProbePhase==9 && Line.Open && Line.Patched && Line.Heard && !Line.Quiet && Progress>=1. &&
                Panel && Panel->GetActorLocation().Z-ClosedPosition.Z>350.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hall PASS"));Phase(10);
            }
        }
        return;
    }
    if(ProbePhase==2) {
        if(Satchel.Held()!=(Guest?DABag::Lamp:DABag::Water) || Me->Lit()!=Guest)return Fail(TEXT("per-player arrival kit"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck %s PASS"),Lost?TEXT("team restore"):TEXT("server travel"));
        Phase(Lost?20:3);
    }
    if(!Lost) {
        if(!Guest) {
            if(ProbePhase==3 && Since()>1.) {
                // Spawn a test encounter at the patrol's actual floor mark,
                // then allow normal sight, pursuit and collision to resolve.
                const auto Spot=FVector(2380,2040,93);
                Other->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Spot,FRotator::ZeroRotator);
                Hunter->Portrait(FVector(2560,2040,0),FRotator(0,180,0));Phase(4);
            }
            if(ProbePhase==4 && Other->Fallen) {
                if(Partner->Satchel.Find(DABag::Lamp)!=-1 || Me->Fallen)return Fail(TEXT("isolated death"));
                Phase(5);
            }
            if(ProbePhase==5 && Since()>2.) {
                AActor* Lamp=nullptr;
                for(const auto& Pair:Supplies)if(Pair.Value==DABag::Lamp)Lamp=Pair.Key.Get();
                if(!Lamp)return Fail(TEXT("missing dropped lamp"));
                Me->SetActorLocation(Lamp->GetActorLocation()+FVector(-79,0,92));
                if(!Click(Lamp,(Lamp->GetActorLocation()+FVector(0,0,5)-Me->Eye->GetComponentLocation()).Rotation()) ||
                   Satchel.Find(DABag::Lamp)<0)return Fail(TEXT("pick up teammate lamp"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck recovered loot PASS"));
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.7) {
                Hunter->Portrait(FVector(2560,2040,0),FRotator(0,180,0));Phase(7);
            }
            if(ProbePhase==7 && Me->Fallen) {Lost=true;Phase(8);}
        } else {
            if(ProbePhase==3 && Me->Fallen && Observing.Get()==Other && ViewRig && GetViewTarget()==ViewRig) {
                int Loot=0;for(const auto& Pair:Supplies)if(Pair.Value==DABag::Lamp)++Loot;
                if(Loot==1 && Satchel.Find(DABag::Lamp)<0) {
                    Press(Binding(TEXT("Use")));Press(Binding(TEXT("Pack")));
                    if(Screen!=Page::Play)return Fail(TEXT("dead player equipped gear"));
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck spectate PASS"));Phase(4);
                }
            }
            if(ProbePhase==4 && Other->Fallen) {Lost=true;Phase(8);}
        }
        return;
    }
    if(ProbePhase<20)return;
    if(!Guest) {
        if(ProbePhase==20 && Since()>.45) {
            if(!Reach(TEXT("Catcher"),Other))return Fail(TEXT("catcher stand"));
            Phase(21);
        }
        if(ProbePhase==21 && Bay.Hook) {
            const FVector Safe(436,2120,93);
            Other->SetActorLocation(Safe);Partner->ClientSetLocation(Safe,FRotator::ZeroRotator);
            if(!Reach(TEXT("Starter"),Me) || !Bay.Powered)return Fail(TEXT("start"));
            Phase(22);
        }
        if(ProbePhase==22 && Since()>.25) {
            if(!Reach(TEXT("Diverter"),Me) || !Bay.Spur)return Fail(TEXT("spur"));
            Phase(23);
        }
        if(ProbePhase==23 && Since()>.25) {
            if(!Reach(TEXT("Dispatch"),Me) || !Bay.Dispatched)return Fail(TEXT("dispatch"));
            Phase(24);
        }
        if(ProbePhase==24 && Since()>.75) {
            for(int I=0;I<1000 && !Bay.Docked;++I)TickBay(.1f);
            if(!Bay.Docked)return Fail(TEXT("bay stop"));
            Phase(25);
        }
        if(ProbePhase==25 && Since()>2.6) {
            if(Other->Fallen || Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("guest lost at bay"));
            if(!Reach(TEXT("Exit"),Me) || !Bay.Finished)return Fail(TEXT("exit"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bay PASS"));Phase(26);
        }
    } else {
        if(ProbePhase==20 && TryAt(Tagged(TEXT("Catcher"))))Phase(21);
        if(ProbePhase==21 && Bay.Hook && Bay.Spur && Bay.Dispatched && Bay.TravelCm>30)Phase(22);
        if(ProbePhase==22 && Bay.Docked && Progress>=1.f && Panel->GetActorLocation().Z>ClosedPosition.Z+350 &&
            FMath::Abs(Bay.TravelCm-Bay.Dock())<2.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bay PASS"));Phase(23);
        }
    }
}
#endif

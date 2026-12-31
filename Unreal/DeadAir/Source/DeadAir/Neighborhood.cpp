#include "DAStation.h"
#include "DAPursuer.h"
#include "Components/CapsuleComponent.h"
#include "Components/AudioComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

void FStreetDoor::Swing(float Dt,const FVector& Player,const FVector& Hound,TConstArrayView<FVector> Others) {
    if (!Body.IsValid() || Angle==Goal) return;
    const FVector Pivot=Body->GetActorLocation();
    auto Distance=[&](const FVector& Here,float Yaw){
        const FVector Leaf=FRotator(0,Shut.Yaw+Yaw,0).Vector();
        return FVector::Dist2D(Here,Pivot+Leaf*FMath::Clamp((Here-Pivot)|Leaf,0.,91.));
    };
    // Sweep the length of the leaf, even on a long frame. Resume when the
    // threshold clears. Never move the pawn to make room for an animation.
    float Limit=FMath::Min(198.f,Dt*235.f);
    while (Limit>0 && Angle!=Goal) {
        const float Next=FMath::FInterpConstantTo(Angle,Goal,1.f,FMath::Min(5.f,Limit));
        auto Blocks=[&](const FVector& Here,float R){
            const double Gap=Distance(Here,Next);
            return Here.Z<Pivot.Z+293 && Gap<R && Gap<Distance(Here,Angle);
        };
        if (Blocks(Player,38) || Blocks(Hound,60) ||
            Others.ContainsByPredicate([&](const FVector& Here){return Blocks(Here,38);})) break;
        Angle=Next;
        Limit-=5;
    }
    Body->SetActorRotation(Shut+FRotator(0,Angle,0));
}

DASuburb::Device ADADesk::StreetDevice(const AActor* Target) {
    using D=DASuburb::Device;
    if (Target) {
        static const FName Tags[]={TEXT("StreetMonitor"),TEXT("StreetRadioWest"),TEXT("StreetRadioEast"),
            TEXT("StreetTapeWest"),TEXT("StreetTapeEast"),TEXT("StreetBell"),TEXT("StreetTelephone"),
            TEXT("StreetFuse"),TEXT("StreetWinch")};
        static_assert(UE_ARRAY_COUNT(Tags)==static_cast<int>(D::Winch));
        for (int I=0;I<UE_ARRAY_COUNT(Tags);++I)
            if (Target->ActorHasTag(Tags[I])) return static_cast<D>(I+1);
    }
    return D::None;
}

bool ADADesk::IsStreetDoor(const AActor* Target) const {
    return Target && StreetDoors.ContainsByPredicate([&](const FStreetDoor& Door){return Door.Body.Get()==Target;});
}

void ADADesk::StartStreet() {
    Street.First=FMath::RandBool()?0:1;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Falloff=Machinery->Attenuation;
    Falloff.bSpatialize=true;
    Falloff.AttenuationShapeExtents.X=180;
    Falloff.FalloffDistance=3240;
    Falloff.bEnableOcclusion=true;
    Falloff.OcclusionLowPassFilterFrequency=1350;
    Falloff.OcclusionVolumeAttenuation=.41f;
    for (auto* Cue:{TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Static"),TEXT("DeckTape"),
            TEXT("Tilt"),TEXT("Puddle"),TEXT("Buzz"),TEXT("Snap"),TEXT("Catch"),TEXT("Chain"),TEXT("Wings"),TEXT("Rasp")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    BayClips.Add(TEXT("Bell"),Bell);
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Tag=It->Tags[0];
        if (Tag.ToString().StartsWith(TEXT("HouseDoor"))) StreetDoors.Add(FStreetDoor{*It,It->GetActorRotation()});
        else if (Tag==TEXT("BulbWest") || Tag==TEXT("BulbEast")) {
            if (auto* Pole=It->FindComponentByClass<UStaticMeshComponent>())
                Diffusers[Tag==TEXT("BulbEast")?1:0]=Pole->CreateDynamicMaterialInstance(1);
        }
        else if (Tag.ToString().StartsWith(TEXT("StreetWing"))) FindStreetWing(*It,Tag);
        else if (Tag==TEXT("Porch") && It->GetActorLocation().Y<0)
            CallLamps[It->GetActorLocation().X<3380?0:1]=It->FindComponentByClass<ULightComponent>();
        else if (Tag==TEXT("StreetGate")) {StreetGate=*It;FenceClosed=It->GetActorLocation();}
        else if (Tag==TEXT("StreetShutter")) {StreetShutter=*It;GarageClosed=It->GetActorQuat();}
        else if (Tag==TEXT("StreetPlate")) PressurePad=It->GetComponentsBoundingBox();
        else if (Tag==TEXT("StreetWater")) Puddles.Add(It->GetComponentsBoundingBox(true));
        else if (auto* Light=It->FindComponentByClass<ULightComponent>()) StreetLights.Add(Tag,Light);
    }
    // Tags, not actor iteration order, identify the six swinging leaves on the network.
    OrderDoors();
    Say(TEXT("Level 9    郊区    /    那栋两层楼，楼上的电视还亮着。"),7.f);
#if WITH_EDITOR
    FString Shot;
    if (FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot)) {
        auto Frame=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Street.First=0;
        if (Shot==TEXT("Verge")) Frame({132,46,163},-2,-3);
        if (Shot==TEXT("Twin")) {Street.Monitor=true;Frame({1350,-236,164},5,-65);}
        if (Shot==TEXT("Attic")) {Street.Monitor=true;Frame({3584,1381,483},-2,-92.5);}
        if (Shot==TEXT("TapeDeck")) {Street.Monitor=Street.Matched=true; Frame({5440,-1535,152},-11,-45);}
        if (Shot==TEXT("Garage")) Frame({6070,545,163},-3,43);
        if (Shot==TEXT("FlyBy")) {
            Frame({1980,-306,161},8,17);
            Street.Monitor=Street.Matched=true;
            Street.First=1;
            StreetFlock.X=23.28;StreetFlock.Y=-1.88;StreetFlock.Z=2.29;
            StreetFlock.Turn=-2.86;StreetFlock.Mode=DASuburb::Flight::Dive;StreetFlock.Clock=1.29;
        }
        if (Shot==TEXT("DoorLight")) {
            Frame({2560,78,162},4,-115);
            Street.Monitor=true;Street.Bell=5.5;BellAt={2086,-1227,170};
            StreetFlock.Tick(2.,nullptr,0,20.86,true,0);
        }
        if (Shot==TEXT("StreetHound") && Hunter && Hunter->Ready()) {
            Street.Monitor=true;
            Frame({1540,-135,160},-9,3);
            Hunter->Portrait({2130,-112,0},FRotator(0,180,0));
        }
    }
#endif
    UpdateStreetLights();
    PoseStreetFlight();
}

bool ADADesk::StreetDark(FVector Here) const {
    for (FName Tag:{TEXT("DropWest"),TEXT("DropEast"),TEXT("ApproachLamp"),TEXT("LandingLamp"),TEXT("GarageLamp")}) {
        if (const auto* Beam=StreetLights.FindRef(Tag).Get();Beam && Beam->IsVisible()) {
            const FVector At=Beam->GetComponentLocation();
            const FVector LightFootprint=At-Beam->GetForwardVector()*(At.Z/Beam->GetForwardVector().Z);
            if (FVector::DistSquared2D(LightFootprint,Here)<690*690) return false;
        }
    }
    return true;
}

bool ADADesk::StreetSplash(FVector Here,bool Running) {
    if (Here.Z>107 || !Puddles.ContainsByPredicate([&](const FBox& Box){return Box.IsInsideXY(Here);})) return false;
    const FVector Water(Here.X,Here.Y,1);
    BaySound(TEXT("Puddle"),Water,Running?.88f:.48f);
    Hunter->Hear(Water,Running?3180:1620);
    if(InCrew())for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
            Peer->ClientSplash(Water,Running);
    return true;
}

void ADADesk::UpdateStreetLights() {
    auto Set=[&](FName Tag,float Level) {
        if (auto* Light=StreetLights.FindRef(Tag).Get()) {
            if (Level>0 && !FMath::IsNearlyEqual(Light->Intensity,Level)) Light->SetIntensity(Level);
            if (Light->IsVisible()!=(Level>0)) Light->SetVisibility(Level>0);
        }
    };
    for (int I=0;I<2;++I) {
        if (Diffusers[I].IsValid() && BulbOn[I]!=Street.Lit(I)) {
            BulbOn[I]=Street.Lit(I);
            Diffusers[I]->SetVectorParameterValue(TEXT("EmissiveFactor"),
                BulbOn[I]?FLinearColor(1.f,.72f,.44f):FLinearColor::Black);
        }
    }
    // A ringing door makes the sconce pulse without overriding either
    // of the two blackouts the player has to see from the upstairs window.
    for(int I=0;I<2;++I) if (auto* Lamp=CallLamps[I].Get()) {
        const bool Called=Street.Bell>0 && FMath::Abs(BellAt.X-(2086+3000*I))<8.;
        const float Value=Called?810.f+245.f*float(FMath::Cos(Street.Bell*7.8)):137.f;
        if(!FMath::IsNearlyEqual(Lamp->Intensity,Value))Lamp->SetIntensity(Value);
    }
    Set(TEXT("DropWest"),Street.Lit(0)?3380:0);
    Set(TEXT("DropEast"),Street.Lit(1)?3380:0);
    Set(TEXT("ReceiverGlow"),Street.Monitor?28:57);
    const float SignalLevel=Street.Matched?91:30+420*FMath::Square(Street.Strength());
    Set(TEXT("TunerWest"),Street.First==0?SignalLevel:30);
    Set(TEXT("TunerEast"),Street.First==1?SignalLevel:30);
    const float TapeLevel=Street.Saved?12:Street.Recording?76+44*FMath::Sin(Street.Tape*12.):Street.Matched?140:23;
    Set(TEXT("TapeGlowWest"),Street.First==1?TapeLevel:23);
    Set(TEXT("TapeGlowEast"),Street.First==0?TapeLevel:23);
    Set(TEXT("GarageInside"),Street.Released?270:0);
    const bool Alarm=Street.Released && !Street.Bypassed && Street.Garage<1.;
    Set(TEXT("GarageTorch"),Alarm?(FMath::Sin(21*Street.Time)>0?440:0):Street.Saved?300:107);
}

void ADADesk::UseStreet(AActor* Target,APawn* Caller) {
    if (!Target) return;
    const FVector Where=Target->GetActorLocation();
    for (auto& Door:StreetDoors) if (Door.Body.Get()==Target) {
        const bool Opening=Door.Goal==0;
        const FVector Out=Door.Shut.RotateVector(FVector::RightVector);
        APawn* Who=Caller;
        if(!Who)Who=GetPawn();
        Door.Goal=Opening?(((Who->GetActorLocation()-Where)|Out)>0?-98.f:98.f):0.f;
        BaySound(Opening?TEXT("OpenLatch"):TEXT("ShutLatch"),Where,.78f);
        if (Hunter && (!InStage || (Stage.Playing && !Stage.Clapping() && !Stage.Open))) Hunter->Hear(Where,740);
        return;
    }
    const auto Result=Street.Use(StreetDevice(Target));
    StreetEvent(Result,Where);
    UpdateStreetLights();
}

void ADADesk::StreetEvent(DASuburb::Event Result,FVector Where) {
    using E=DASuburb::Event;
    if(InCrew() && HasAuthority() && Result!=E::None && Result!=E::Done)
        for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
            if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
                Peer->ClientStreet(uint8(Result),Where);
    auto Noise=[&](FName Clip,float Range) {
        BaySound(Clip,Where);
        StreetNoise=.5f;
        if (Hunter && HasAuthority()) Hunter->Hear(Where,Range);
    };
    if ((Result==E::Disturbance || Result==E::Saved) && IsValid(TapeAudio))
        TapeAudio->FadeOut(.09f,0.f);
    switch (Result) {
    case E::NoPower: Say(Street.Monitor?TEXT("没信号。先调好收音机。"):TEXT("没电。只有对街二楼的电视还亮着。")); break;
    case E::Sequence:
        BaySound(TEXT("Snap"),Where,.4f);
        Say(TEXT("看窗外。先灭灯的那家，收音机有信号。"),7);break;
    case E::Hiss: Noise(TEXT("Static"),4410);Say(TEXT("全是杂音。去另一家。"));break;
    case E::Scanning: RadioAt=Where;BaySound(TEXT("Static"),Where,.55f);Say(TEXT("指示灯最亮时，再按一次。"),6);break;
    case E::Tuning: BaySound(TEXT("Static"),Where,.5f);Say(TEXT("还差一点。等灯亮。"),2);break;
    case E::Received:
        if (IsValid(DialAudio)) DialAudio->FadeOut(.14f,0.f);
        BaySound(TEXT("Catch"),Where);Say(TEXT("听清了。去另一家，用卧室的录音机录下来。"),6);break;
    case E::WrongTape: Say(TEXT("这里干扰太大。试试另一家的录音机。"));break;
    case E::Recording:
        RecorderAt=Where;
        TapeAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("DeckTape")),Where,
            FRotator::ZeroRotator,.48f,1.f,0.f,Machinery);
        Say(TEXT("正在录音。关灯，别出声。"));break;
    case E::Disturbance:
        BaySound(TEXT("Static"),Where,.6f);
        Say(Street.Bell>0?TEXT("录坏了，里面全是铃声。等铃停了再录。"):TEXT("录坏了。关掉手电，等周围安静了再录。"));break;
    case E::Saved: BaySound(TEXT("Catch"),Where);Say(TEXT("录到了车库的开门信号。街尾那盏灯亮了。"),6);break;
    case E::Ring: BellAt=Where;Noise(TEXT("Bell"),6750);Say(Where.Y<0?TEXT("门灯亮了。飞蛾在往这边靠。"):TEXT("铃声会把猎犬引来。"),2.8f);break;
    case E::Unplug: BaySound(TEXT("Snap"),Where);Say(TEXT("车库警铃已断电。"));break;
    case E::Quiet: BaySound(TEXT("Tilt"),Where,.54f);Say(TEXT("车库门开了。"));break;
    case E::Alarm: BellAt=Where;Street.Bell=5.5;Noise(TEXT("Bell"),7800);BaySound(TEXT("Tilt"),Where);Say(TEXT("警铃响了！快进车库。"));break;
    case E::DoorOpen: BaySound(TEXT("Catch"),Where,.6f);Say(TEXT("地上有块活动钢板。"));break;
    case E::StandBack: BaySound(TEXT("Chain"),FenceClosed);Say(TEXT("通往麦田的栅栏打开了。"),5);break;
    case E::Locked: Say(TEXT("车库锁着。旁边的接收器在等信号。"));break;
    case E::Done: TravelTo(TEXT("/Game/Generated/L010"));break;
    default: break;
    }
}

void ADADesk::TickStreet(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    const FVector Here=Agent->GetActorLocation();
    const FVector Dog=Hunter?Hunter->GetActorLocation():FVector(0,0,10000);
    bool Noisy=Street.Bell>0 || StreetNoise>0 || (Hunted() && FVector::DistSquared(Dog,RecorderAt)<510*510);
    bool Contact=false,Beyond=false;
    TArray<FVector,TInlineAllocator<3>> Others;
    auto Inspect=[&](ADAOperator* Who) {
        if(!Who || Who->Fallen)return;
        const auto Spot=Who->GetActorLocation();
        const auto Feet=Spot-FVector(0,0,Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        if(Who!=Agent)Others.Add(Spot);
        // A partner across the street can keep the dog busy. A running
        // partner or an active inspection lamp in the bedroom ruins the tape.
        if(Street.Recording && (!InCrew() || FVector::DistSquared(RecorderAt,Spot)<540.*540.))
            Noisy|=(InCrew()?bool(Who->Wear&8):Who->Lit()) || Who->GetVelocity().Size2D()>170;
        Contact|=PressurePad.IsValid && PressurePad.IsInsideXY(Feet) && FMath::Abs(Feet.Z-PressurePad.Max.Z)<6;
        Beyond|=Spot.X>7660 && FMath::Abs(Spot.Y)<300;
    };
    Inspect(Agent);
    if(InCrew())for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)Inspect(Cast<ADAOperator>(Peer->GetPawn()));
    const FVector Offstage(0,0,10000);
    for (auto& Door:StreetDoors) Door.Swing(Dt,Agent->Fallen?Offstage:Here,Dog,Others);
    const auto Before=Street;
    TickStreetFlight(Dt);
    const auto Result=Street.Tick(Dt,Noisy,Contact);
    StreetNoise=FMath::Max(0.f,StreetNoise-Dt);
    PresentStreet(Before);
    if (Result!=DASuburb::Event::None)
        StreetEvent(Result,Result==DASuburb::Event::DoorOpen && StreetShutter.IsValid()?StreetShutter->GetActorLocation():RecorderAt);
    if (Street.Gate>=1. && Beyond)StreetEvent(Street.Use(DASuburb::Device::Crossing),Here);
}

void ADADesk::PresentStreet(const DASuburb::Route& Before) {
    const double Shutter=Before.Garage,Gate=Before.Gate,Phase=Before.Phase,Ringing=Before.Bell;
    const bool Tuned=Before.Strength()>=.77;
    if (Street.Scanning && !Tuned && Street.Strength()>=.77)
        DialAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("Buzz")),RadioAt,
            FRotator::ZeroRotator,.56f,1.f,0.f,Machinery);
    if (Tuned && Street.Strength()<.77 && IsValid(DialAudio)) DialAudio->FadeOut(.16f,0.f);
    if ((Ringing>3.4 && Street.Bell<=3.4) || (Ringing>1.3 && Street.Bell<=1.3)) {
        BaySound(TEXT("Bell"),BellAt);
        if (Hunter && HasAuthority()) Hunter->Hear(BellAt,6600);
    }
    if (Street.Monitor && !Street.Matched && Phase<1.7 && Street.Phase>=1.7) {
        auto* Lamp=StreetLights.FindRef(Street.First?TEXT("DropEast"):TEXT("DropWest")).Get();
        if (Lamp) BaySound(TEXT("Snap"),Lamp->GetComponentLocation(),.67f);
    }
    if (Street.Garage!=Shutter && StreetShutter.IsValid())
        StreetShutter->SetActorRotation(GarageClosed*FQuat(FVector::ForwardVector,-Street.Garage*UE_DOUBLE_HALF_PI));
    if (Street.Gate!=Gate && StreetGate.IsValid())
        StreetGate->SetActorLocation(FenceClosed+FVector(0,Street.Gate*424,0));
    UpdateStreetLights();
    PoseStreetFlight();
}

void ADADesk::ClientStreet_Implementation(uint8 Action,FVector_NetQuantize Where) {
    if(!InStreet || HasAuthority() || Action>=uint8(DASuburb::Event::Done))return;
    StreetEvent(DASuburb::Event(Action),Where);
}
void ADADesk::ClientSplash_Implementation(FVector_NetQuantize Where,bool Running) {
    if(InStreet && !HasAuthority())BaySound(TEXT("Puddle"),Where,Running?.88f:.48f);
    if(InDrain && !HasAuthority())BaySound(TEXT("Puddle"),Where,Running?.45f:.24f);
}

void ADADesk::SaveStreet(FDAWatchFrame& Out) {
    Out.Panel=Street.First | (Street.Monitor<<1) | (Street.Scanning<<2) | (Street.Matched<<3) |
        (Street.Recording<<4) | (Street.Saved<<5) | (Street.Bypassed<<6) | (Street.Released<<7) |
        (Street.Driven<<8) | (Street.Finished<<9);
    Out.Door=FMath::RoundToInt(Street.Garage*255);
    Out.Travel=FMath::RoundToInt(Street.Gate*1000);
    Out.PowerTime=Street.Monitor && !Street.Matched?FMath::RoundToInt(Street.Phase*1000):0;
    Out.Space=FMath::RoundToInt((Street.Scanning?Street.Dial:Street.Tape)*1000);
    auto& Parts=Out.Convoy;
    SaveDoors(Parts,StreetWords);
    WriteStreetFlight(Parts);
    Parts[0]=FMath::RoundToInt(Street.Bell*1000);
    Parts[1]=Street.Bell>0?FMath::RoundToInt(BellAt.X):0;
}

void ADADesk::OrderDoors() {
    StreetDoors.Sort([](const FStreetDoor& A,const FStreetDoor& B){
        return A.Body->Tags[0].LexicalLess(B.Body->Tags[0]);
    });
}
void ADADesk::SwingDoors(float Dt,const FReaders& Players,FVector Predator) {
    if(Players.IsEmpty() || StreetDoors.IsEmpty())return;
    TArray<FVector,TInlineAllocator<4>> Others;
    for(int I=1;I<Players.Num();++I)Others.Add(Players[I]->GetPawn()->GetActorLocation());
    const auto Here=Players[0]->GetPawn()->GetActorLocation();
    for(auto& Door:StreetDoors)Door.Swing(Dt,Here,Predator,Others);
}

void ADADesk::SaveDoors(TArray<uint16>& Parts,int Base)const {
    Parts.SetNum(StreetDoors.Num()+Base);
    for(int I=0;I<StreetDoors.Num();++I) {
        const auto& Leaf=StreetDoors[I];
        Parts[I+Base]=FMath::RoundToInt((Leaf.Angle+98.f)*10.f) | (Leaf.Goal<0?2048:Leaf.Goal>0?4096:0);
    }
}

void ADADesk::ReceiveStreet(float Dt) {
    const auto& Parts=Shared.Convoy;
    if(Parts.Num()!=StreetDoors.Num()+StreetWords)return;
    const auto Before=Street;
    const uint16 State=Shared.Panel;
    Street.First=State&1;Street.Monitor=State&2;Street.Scanning=State&4;Street.Matched=State&8;
    Street.Recording=State&16;Street.Saved=State&32;Street.Bypassed=State&64;Street.Released=State&128;
    Street.Driven=State&256;Street.Finished=State&512;
    Street.Garage=Shared.Door/255.;Street.Gate=Shared.Travel*.001;
    Street.Phase=Shared.PowerTime*.001;Street.Time+=Dt;
    Street.Bell=Parts[0]*.001;
    if(Street.Scanning)Street.Dial=Shared.Space*.001;
    else Street.Tape=Shared.Space*.001;
    if(!HasFrame) {
        // A new listener missed earlier location cues. Rebind the sound
        // to the device that actually started it, even halfway through a take.
        for(TActorIterator<AActor> It(GetWorld());It;++It) {
            const auto D=StreetDevice(*It);
            if(D==Street.Receiver())RadioAt=It->GetActorLocation();
            if(D==Street.Recorder())RecorderAt=It->GetActorLocation();
            if(Street.Bell>0 && (D==DASuburb::Device::Bell || D==DASuburb::Device::Winch ||
                D==DASuburb::Device::Telephone) && FMath::Abs(It->GetActorLocation().X-Parts[1])<1.)
                BellAt=It->GetActorLocation();
        }
        if(Street.Recording && !IsValid(TapeAudio))
            TapeAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("DeckTape")),RecorderAt,
                FRotator::ZeroRotator,.48f,1.f,Street.Tape,Machinery);
    }
    ReadStreetFlight(Parts,Dt);
    ReceiveDoors(Parts,StreetWords);
    PresentStreet(Before);
}

void ADADesk::ReceiveDoors(const TArray<uint16>& Parts,int Base) {
    if(Parts.Num()!=StreetDoors.Num()+Base)return;
    for(int I=0;I<StreetDoors.Num();++I) {
        auto& Leaf=StreetDoors[I];
        const int Bits=Parts[I+Base];
        const float Goal=Bits&2048?-98.f:Bits&4096?98.f:0.f;
        const float Angle=(Bits&2047)*.1f-98.f;
        if(!Leaf.Body.IsValid())continue;
        if(HasFrame && Leaf.Goal!=Goal)BaySound(Goal?TEXT("OpenLatch"):TEXT("ShutLatch"),Leaf.Body->GetActorLocation(),.78f);
        Leaf.Goal=Goal;
        if(Leaf.Angle!=Angle) {
            Leaf.Angle=Angle;
            Leaf.Body->SetActorRotation(Leaf.Shut+FRotator(0,Angle,0));
        }
    }
}

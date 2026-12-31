#include "DAStation.h"
#include "Highway.h"
#include "Camera/PlayerCameraManager.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"

// One simulation, four independent views. Never feed a passenger's WASD
// into the driver's steering, or the driver's camera into a passenger's look.
void ADADesk::ServerCabin_Implementation(uint8 Request) {
    auto* Lead=FloorDesk();
    if(!Briefed || !GetPawn() || Fallen() || !Lead || !Lead->Driving() ||
       GetGameInstance<UDANightShift>()->Moving)return;
    auto* Road=Lead->Motorway.Get();
    auto& Car=Road->Car;
    if(!Car.Started || Car.Dead || Car.Walking)return;
    if(Car.Stopped) {
        if(Request==3)Road->Change(Car.Use());
        return;
    }
    if(Request==2)Road->Change(Car.Wipe());
    // Send the desired beam. Two people dipping at the same instant must
    // never switch the high beams straight back on.
    if(Request<=1 && Car.High!=bool(Request))Road->Change(Car.Use());
}

void ADADesk::SettleRoad() {
    // Restore movement on the host and the owning client in the same place.
    // Simulated proxies receive their own transforms through normal CMC replication.
    if(HasAuthority()) {
        TSet<FGuid> Aboard;
        for(FConstPlayerControllerIterator I=GetWorld()->GetPlayerControllerIterator();I;++I)
            if(auto* Peer=Cast<ADADesk>(I->Get()))Aboard.Add(Peer->CrewTicket);
        auto& Saved=GetGameInstance<UDANightShift>()->Checkpoint;
        int Pile=0;
        const auto P=Motorway->Car.Place();
        for(auto It=Saved.CreateIterator();It;++It) {
            if(Aboard.Contains(It.Key()))continue;
            for(auto Item:It.Value().Pack.Item)if(Item!=DABag::Empty) {
                const FVector Here=FVector(P.X*100.,P.Y*100.,1)+FRotator(0,FMath::RadiansToDegrees(P.Yaw),0)
                    .RotateVector({87.+(Pile%6)*39.,-166.-(Pile/6)*26.,0});
                if(auto* Drop=GetWorld()->SpawnActor<ADALooseKit>(Here,FRotator::ZeroRotator))Drop->Configure(Item,true);
                ++Pile;
            }
            It.RemoveCurrent();
        }
    }
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
        if(auto* Rider=Cast<ADADesk>(It->GetController());Rider && (Rider->Briefed || Rider==this))
            Motorway->Board(Rider);
        else if(!HasAuthority())It->Ride(false);
    }
}

void ADAHighway::Board(ADADesk* Rider) {
    auto* Person=Cast<ADAOperator>(Rider->GetPawn());
    if(!Person)return;
    if(!Car.Walking) {Person->Ride(true);return;}
    const auto Place=Car.Place();
    const FRotator Yaw(0,FMath::RadiansToDegrees(Place.Yaw),0);
    const FVector Base(Place.X*100.,Place.Y*100.,95.);
    const uint8 I=Rider->RoadSeat;
    const auto Seat=Base+Yaw.RotateVector({I<2?0.:-147.,I%2?224.:-224.,0});
    Person->SetActorLocationAndRotation(Seat,Yaw,false,nullptr,ETeleportType::TeleportPhysics);
    Rider->SetControlRotation(Yaw);
    Person->Ride(false);
    Person->SetActorEnableCollision(true);
    Person->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Person->ForceNetUpdate();
}

void ADADesk::RelayRoad(uint8 Action) {
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)Peer->ClientPulse(0,Action);
}

void ADAHighway::Change(DAMotor::Event Action) {
    using E=DAMotor::Event;
    if(Action==E::None)return;
    if(Car.Dead)Crash=uint8(Action);
    Event(Action);
    // State transitions are reconstructed from the snapshot, including on
    // late join. Only short-lived impacts and warnings need a separate cue.
    if(Desk->InCrew() && !Car.Dead && (Action==E::Shoulder || Action==E::Water || Action==E::Laugh ||
        Action==E::Miss || Action==E::Warn || Action==E::Mirror))Desk->RelayRoad(uint8(Action));
}

void ADAHighway::Restore() {
    Car.Restore(Car.Check);
    Crash=0;
    RadioOn=LowWarning=false;
    Desk->RetryAt=0;
    UpdatePose();
    Desk->PlayerCameraManager->StartCameraFade(1.f,0.f,.43f,FLinearColor::Black,true,false);
    Desk->Say(Desk->HasAuthority()?TEXT("回到停车带。按 ")+Desk->Binding(TEXT("Use")).GetDisplayName().ToString()+
        TEXT(" 点火。"):FString(TEXT("回到停车带。等驾驶员点火。")),6);
}

void ADAHighway::SaveRide(FDARoadFrame& Out,uint8 Place)const {
    auto Cm=[](double X){return FMath::RoundToInt(X*100.);};
    Out.Cm=Cm(Car.D);
    Out.Tunnel=Car.Inside()?Cm(Car.Bore):-1;
    Out.Offset=Cm(Car.X);Out.Mouth=Cm(Car.EnterX);Out.Slip=Cm(Car.Lateral);
    Out.Speed=Cm(Car.Speed);
    Out.Wheel=FMath::RoundToInt(127.+Car.Steer*127.);
    Out.Glass=FMath::RoundToInt(Car.Wet*255.);
    Out.Wiper=FMath::RoundToInt(Car.Sweep*255.);
    Out.Flags=Car.Station | (Place<<2) | (Car.Started<<4) | (Car.High<<5) | (Car.Stopped<<6) |
        (Car.Walking<<7) | (Car.Visible<<8) | (Car.FromRear<<9) | (Car.Charging<<10) | ((Car.AvoidSide+1)<<11) |
        ((Car.Other.Id+1)<<13);
    Out.MeetingMs=FMath::RoundToInt(Car.Other.Time*1000.);
    Out.MeetingX=Cm(Car.Other.X);
    Out.MeetingDrift=Cm(Car.Other.Slide);
    Out.Next=Car.Next;Out.Check=Car.Check;Out.Crash=Crash;
    if(Car.Visible) {
        Out.Figure=Cm(Car.EnemyD);Out.Shadow=Cm(Car.EnemyX);
        Out.Stride=FMath::RoundToInt(std::fmod(Car.Stride,.997)*255.);
    }
}

void ADAHighway::Follow(const FDARoadFrame& Sample,float Dt) {
    if(!Ready() || Car.Walking)return;
    using E=DAMotor::Event;
    const auto Bits=Sample.Flags;
    SeatView=Desk->RoadSeat=(Bits>>2)&3;
    Car.Station=Bits&3;
    Car.Check=Sample.Check;
    const bool Restart=Car.Dead && !Sample.Crash;
    if(Restart)Restore();
    const auto Before=Car;
    const bool Cut=FirstFrame || Restart || (Before.Inside()!=(Sample.Tunnel>=0)) ||
        (Bits&64) || Sample.Crash || std::abs(Before.D-Sample.Cm*.01)>8.;
    Time+=Dt;
    Car.Started=Bits&16;Car.High=Bits&32;Car.Stopped=Bits&64;
    Car.Visible=Bits&256;Car.FromRear=Bits&512;Car.Charging=Bits&1024;
    Car.AvoidSide=((Bits>>11)&3)-1;
    Car.Dead=Sample.Crash!=0;
    Car.Next=Sample.Next;Car.EnterX=Sample.Mouth*.01;
    Car.Speed=Sample.Speed*.01;
    Car.Wet=Sample.Glass/255.;Car.Sweep=Sample.Wiper/255.;
    // Advance between packets for at most 120 ms. Never run the collision
    // rules on a passenger or continue driving through an interrupted link.
    const bool Update=Sample.Cm!=PriorCm || Sample.Tunnel!=PriorTunnel;
    Age=Update || Cut?0.:FMath::Min(.12,Age+Dt);
    PriorCm=Sample.Cm;PriorTunnel=Sample.Tunnel;
    const double Alpha=Cut?1.:1.-FMath::Exp(-24.*Dt);
    const double Advance=Cut?0.:Car.Speed*FMath::Min(double(Dt),Update?.12:Age<.12?double(Dt):0.);
    auto Distance=[&](double Previous,double To) {
        if(Cut)return To;
        return FMath::Max(Previous,FMath::Lerp(Previous+Advance,To+Age*Car.Speed,Alpha));
    };
    Car.D=Sample.Tunnel<0?Distance(Before.D,Sample.Cm*.01):Sample.Cm*.01;
    Car.Bore=Sample.Tunnel<0?-1.:FMath::Min(DAMotor::StopAt,Distance(Before.Bore,Sample.Tunnel*.01));
    const int Passing=((Bits>>13)&3)-1;
    if(Passing<0)Car.Other={};
    else {
        const bool Start=Cut || Passing!=Before.Other.Id;
        const double Clock=Sample.MeetingMs*.001;
        const double Blend=Start?1.:Alpha;
        const double Elapsed=Update || Age<.12?FMath::Min(.12,double(Dt)):0.;
        // Extrapolate the other car's clock separately. Its forward speed
        // has no relationship to the driver's accelerator pedal.
        Car.Other.Id=Passing;
        Car.Other.Time=Start?Clock:FMath::Clamp(FMath::Lerp(Before.Other.Time+Elapsed,Clock+Age,Blend),
            Before.Other.Time,FMath::Max(Before.Other.Time,Clock+.12));
        Car.Other.Slide=FMath::Lerp(Before.Other.Slide,Sample.MeetingDrift*.01,Blend);
        Car.Other.X=FMath::Lerp(Before.Other.X+Car.Other.Slide*Elapsed,Sample.MeetingX*.01+Car.Other.Slide*Age,Blend);
    }
    Car.Steer=FMath::Lerp(Before.Steer,(Sample.Wheel-127)/127.,Alpha);
    Car.Lateral=FMath::Lerp(Before.Lateral,Sample.Slip*.01,Alpha);
    Car.X=FMath::Lerp(Before.X,Sample.Offset*.01,Alpha);
    if(Car.Visible) {
        const double Blend=Before.Visible?Alpha:1.;
        Car.EnemyD=FMath::Lerp(Before.EnemyD,Sample.Figure*.01,Blend);
        Car.EnemyX=FMath::Lerp(Before.EnemyX,Sample.Shadow*.01,Blend);
        Car.Stride=Sample.Stride/255.;
    }
    UpdatePose();
    if(Car.Started && !Before.Started && !Car.Stopped && !Car.Dead)Event(E::Ignition);
    if(Car.High!=Before.High && !Car.Inside())Event(Car.High?E::High:E::Low);
    if(Car.Sweep>Before.Sweep)Event(E::Wipe);
    if(Car.Inside() && !Before.Inside() && !Car.Stopped)Event(E::Enter);
    if(Car.Stopped && !Before.Stopped && !(Bits&128))Event(E::EngineOut);
    if(!Before.Dead && Car.Dead)Event(E(Sample.Crash));
    if(Bits&128) {Car.Walking=true;Event(E::Walk);}
    else if(!Car.Inside() && !Car.Dead)Roadside();
    FirstFrame=false;
}

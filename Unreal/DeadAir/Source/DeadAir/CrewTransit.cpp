#include "DAStation.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerState.h"

namespace {
template<class T> T EncodeTravel(double Value) {
    constexpr int Max=TNumericLimits<T>::Max();
    return Value>=1.?Max:T(FMath::Clamp(FMath::RoundToInt(Value*Max),0,Max-1));
}

// Predict a small amount of continuous motion between packets. A missing
// sample cannot rewind a bus or make traffic loop across an intersection.
// Door locks, terminal stops and damage always come from the listen server.
double LocalClock(double Previous,double Sample,double Dt,bool Initial,APlayerState* Player) {
    const double Transit=Player?FMath::Clamp(Player->GetPingInMilliseconds()*.0005,0.,.15):0.;
    const double Target=Sample+Transit;
    if(Initial || Target>Previous+.4)return Target;
    const double Correct=FMath::Clamp((Target-Previous-Dt)*.12,-Dt*.14,Dt*.14);
    return FMath::Max(Previous,FMath::Min(Target+.095,Previous+Dt+Correct));
}
}

void ADADesk::SaveCity(FDAWatchFrame& Frame)const {
    auto& F=Frame.Transit;
    F.Clock=City.Clock;
    F.State=City.Notches | (City.Change<<2) | (City.Leg<<4) | (uint32(City.Phase)<<7) |
        (City.Ticket<<10) | (City.Studied<<11) | (City.Stamped<<12) | (City.Board<<13) |
        (City.Requested<<14) | (City.Running<<15) | (City.Outlet<<16) | (City.Equalized<<17) |
        (City.Opened<<18) | (City.Finished<<19);
    F.Guide=FMath::RoundToInt(City.GuideX*10.);
    F.Ride=EncodeTravel<uint16>(City.Ride/City.RideSeconds);
    F.Level=EncodeTravel<uint16>(City.Level);
    F.Entrance=EncodeTravel<uint8>(City.FirstDoor);
    F.Door=EncodeTravel<uint8>(City.Door);
    F.Cover=EncodeTravel<uint8>(City.Cover);
}

void ADADesk::ReceiveCity(float Dt) {
    const auto Old=City;
    const auto& F=Shared.Transit;
    const uint32 S=F.State;
    City.Clock=LocalClock(Old.Clock,F.Clock,Dt,!HasFrame,PlayerState);
    City.Notches=S&3;City.Change=(S>>2)&3;City.Leg=(S>>4)&7;
    City.Phase=DACity::Journey((S>>7)&7);
    City.Ticket=S&1024;City.Studied=S&2048;City.Stamped=S&4096;City.Board=S&8192;
    City.Requested=S&16384;City.Running=S&32768;City.Outlet=S&65536;City.Equalized=S&131072;
    City.Opened=S&262144;City.Finished=S&524288;
    City.FirstDoor=F.Entrance/255.;City.Door=F.Door/255.;City.Cover=F.Cover/255.;
    City.Level=F.Level/65535.;
    City.GuideX=F.Guide*.1;
    const double Time=F.Ride*(City.RideSeconds/65535.);
    City.Ride=City.Phase==DACity::Journey::Riding?
        FMath::Clamp(Time+City.Clock-F.Clock,Old.Ride,City.RideSeconds):Time;
    const bool Changed=!HasFrame || Old.Ticket!=City.Ticket || Old.Stamped!=City.Stamped ||
        Old.Requested!=City.Requested || Old.Phase!=City.Phase || Old.Outlet!=City.Outlet ||
        Old.Running!=City.Running || Old.Opened!=City.Opened;
    PoseCity(HasFrame?Old.Clock:City.Clock,Changed);
    if(City.Inside() || Old.Inside())CarryRiders();
    if(HasFrame)CityAmbience(Old);
}

// A passenger is not walking at road speed. Replicate the initial deck
// offset once. Even simulated proxies render relative to their local deck.
void ADAOperator::MoveWithDeck(double Y,bool Moving) {
    if(Fallen || Aisle.Z<=0. || (!Moving && !OnShuttle))return;
    auto* Motion=GetCharacterMovement();
    if(!OnShuttle) {
        OnShuttle=true;
        Motion->StopMovementImmediately();
        SetBase(nullptr);
        Motion->DisableMovement();
        Motion->SetComponentTickEnabled(false);
        if(HasAuthority())SetReplicateMovement(false);
    }
    SetActorLocation(FVector(2160,Y,0)+Aisle);
    if(!Moving) {
        OnShuttle=false;
        Motion->SetComponentTickEnabled(true);
        Motion->SetMovementMode(MOVE_Walking);
        Joints.Last=LastStep=GetActorLocation();
        StepDistance=0;
        if(HasAuthority()){SetReplicateMovement(true);ForceNetUpdate();}
    }
}

void ADADesk::CarryRiders() {
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
        It->MoveWithDeck(City.Position(),City.Inside());
}

void ADADesk::JoinShuttle(ADADesk* Reader) {
    if(City.Phase==DACity::Journey::Boarding)return;
    auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
    if(City.Inside()) {
        // A late join must not strand a newcomer on the far bank. The new
        // passenger uses an empty part of the aisle, never another body.
        for(double Y:{-270.,-167.,-64.,39.,142.,245.,329.}) {
            bool Taken=false;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
                Taken|=It->OnShuttle && FMath::Abs(It->Aisle.Y-Y)<78.;
            if(Taken)continue;
            Who->Aisle=FVector(0,Y,128.);
            Who->MoveWithDeck(City.Position(),true);
            Who->ForceNetUpdate();
            return;
        }
    }
    const FVector Landing(2600,8755,104);
    Who->SetActorLocation(Landing,false,nullptr,ETeleportType::TeleportPhysics);
    Reader->ClientSetLocation(Landing,FRotator::ZeroRotator);
}

void ADADesk::SaveDrain(FDAWatchFrame& Frame)const {
    auto& F=Frame.Channel;
    F.Clock=Drain.Clock;
    F.State=(Drain.Dry>0) | (Drain.Loose<<1) | (Drain.Diverted<<2) | (Drain.Vented<<3) |
        (Drain.Finished<<4) | (int(Drain.Teeth.Mode)<<5) | (Drain.Rats.Running<<8) |
        (Drain.Anchor<<9);
    F.FloatTime=Drain.Drift<0.?0:1+FMath::RoundToInt(FMath::Min(Drain.Drift,3.2)*1000.);
    F.Gate=EncodeTravel<uint8>(Drain.Clearance);
    F.Shift=EncodeTravel<uint8>(Drain.Shift);
    F.Bypass=EncodeTravel<uint8>(Drain.Bypass);
    F.Nest=FMath::RoundToInt(Drain.Rats.Centre*10.);
    F.Stride=Drain.Rats.Distance;
    F.Along=FMath::Clamp(FMath::RoundToInt((Drain.Teeth.Along+100.)*10.),0,65535);
    F.Travel=Drain.Teeth.Travel;
}

void ADADesk::ReceiveDrain(float Dt) {
    const auto Old=Drain;
    const auto& F=Shared.Channel;
    const uint16 S=F.State;
    Drain.Clock=LocalClock(Old.Clock,F.Clock,Dt,!HasFrame,PlayerState);
    Drain.Dry=(S&1)?1:-1;Drain.Loose=S&2;Drain.Diverted=S&4;Drain.Vented=S&8;
    Drain.Finished=S&16;Drain.Teeth.Mode=DACulvert::Glare((S>>5)&7);
    Drain.Rats.Running=S&256;Drain.Anchor=(S>>9)&7;
    Drain.Drift=F.FloatTime?(F.FloatTime-1)*.001:-1.;
    Drain.Shift=F.Shift/255.;Drain.Clearance=F.Gate/255.;Drain.Bypass=F.Bypass/255.;
    auto Smooth=[&](double Previous,double New){
        return !HasFrame || FMath::Abs(Previous-New)>130.?New:FMath::FInterpTo(Previous,New,Dt,27.);
    };
    Drain.Rats.Centre=Smooth(Old.Rats.Centre,F.Nest*.1);
    Drain.Rats.Distance=Smooth(Old.Rats.Distance,F.Stride);
    Drain.Teeth.Along=Smooth(Old.Teeth.Along,F.Along*.1-100.);
    Drain.Teeth.Travel=Smooth(Old.Teeth.Travel,F.Travel);
    PoseDrain(HasFrame?Dt:0.f);
    if(HasFrame)DrainAmbience(Old);
}

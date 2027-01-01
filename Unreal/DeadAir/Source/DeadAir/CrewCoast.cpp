#include "DAStation.h"
#include "CrewClock.h"
#include "Footing.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"

// The tide, capstan and hull are shared. The telescope and the controls
// shown to each passenger belong to that passenger alone.
void ADADesk::SaveStrand(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Strand;
    F.Time=Strand.Time;F.Offset=Strand.Offset;F.FreedAt=Strand.FreedAt;F.ContactTime=Strand.ContactTime;
    F.State=int(Strand.Lens) | Strand.Contact<<1 | Strand.Rescue<<2 | Strand.Hoist<<3 | Strand.Spinning<<4 |
        Strand.Cast<<5 | Strand.Done<<6 | Strand.Loaded<<7 | Reader->Strand.Aiming()<<8 |
        Strand.Pilot()<<9 | (Skipper.Get()==Reader)<<10 | Strand.StrokeFrame()<<11;
    F.Mark=int8(Strand.Mark);
    F.Raise=EncodeTravel<uint8>(Strand.Raise);F.Slip=EncodeTravel<uint8>(Strand.Slip);
    F.Flash=EncodeTravel<uint8>(Strand.Flash/.21);
    F.Tension=uint16(Strand.WireSample(EncodeTravel<uint16>(Strand.Tension/7.2)));
    if(!Strand.Pilot())return;
    F.Boat=FVector(Strand.X*100.,Strand.Y*100.,0.);
    F.Heading=FRotator::CompressAxisToShort(Strand.Heading);
    F.Speed=FMath::RoundToInt(Strand.Speed*1000.);
    F.Rudder=FMath::RoundToInt(Strand.Rudder*127.);
}

void ADADesk::BoardSkiff(ADADesk* Reader) {
    auto* Person=CastChecked<ADAOperator>(Reader->GetPawn());
    if(Person->OnSkiff)return;
    // Offsets replicate like the seats on the city bus. A late arrival
    // takes an unoccupied bench, without moving players already aboard.
    for(double X:{-44.,41.})for(double Y:{-37.,37.}) {
        const FVector Bench(X,Y,78.);
        bool Taken=false;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
            if(*It!=Person && It->Aisle.Equals(Bench,1.)){Taken=true;break;}
        if(Taken)continue;
        Person->Aisle=Bench;
        Person->ForceNetUpdate();
        Reader->Strand.Current=DAStrand::Mode::Pilot;
        if(Reader==this) {
            RideStart=Person->GetActorLocation();LandAim=GetControlRotation();
            LastHeading=Strand.Heading;Cockpit=0.;AtHelm=Skipper.Get()==this;
            HelmNotice();
        }
        return;
    }
}

void ADADesk::SeatCrew() {
    const FRotator Turn(0.,Strand.Heading,0.);
    const FVector Hull(Strand.X*100.,Strand.Y*100.,Strand.Waterline(Strand.Level())*100.);
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
        if(It->Fallen || It->Aisle.Z<=0.)continue;
        if(!It->OnSkiff) {
            It->OnSkiff=true;
            auto* Motion=It->GetCharacterMovement();
            Motion->StopMovementImmediately();
            DAFooting::Release(*It);
            Motion->DisableMovement();Motion->SetComponentTickEnabled(false);
            It->SetActorEnableCollision(false);
            if(HasAuthority())It->SetReplicateMovement(false);
        }
        const FVector Bench=Hull+Turn.RotateVector(It->Aisle);
        if(It->IsLocallyControlled())
            It->SetActorLocation(FMath::Lerp(RideStart,Bench,DAStrand::Ease(Cockpit)));
        else It->SetActorLocationAndRotation(Bench,Turn);
    }
}

void ADADesk::HelmNotice() {
    auto K=[this](const TCHAR* Key){return Binding(Key).GetDisplayName().ToString();};
    if(AtHelm)Say(FString::Printf(TEXT("你掌舵。%s / %s 进退，%s / %s 转向。%s 问白塔方位。"),
        *K(TEXT("Forward")),*K(TEXT("Back")),*K(TEXT("Left")),*K(TEXT("Right")),*K(TEXT("Use"))),6.5f);
    else Say(FString::Printf(TEXT("帮忙看着暗礁。按 %s 问方位，到了白塔可以系缆。"),*K(TEXT("Use"))),5.4f);
}

void ADADesk::ServerHelm_Implementation(int8 Throttle,int8 Turn) {
    auto* Lead=FloorDesk();
    if(!Lead || !Briefed || !InStrand || !GetPawn() || Fallen() ||
       !Lead->Strand.Pilot() || Lead->Skipper.Get()!=this || Throttle==MIN_int8 || Turn==MIN_int8)return;
    Lead->PowerOrder=Throttle;Lead->TurnOrder=Turn;
    Lead->OrderTime=Lead->Strand.Time;
}

void ADADesk::SkiffView(float Dt) {
    if(Fallen())return;
    const bool Playable=Screen==Page::Play;
    const int8 Throttle=Playable?int8(Held(TEXT("Forward")))-int8(Held(TEXT("Back"))):0;
    const int8 Turn=Playable?int8(Held(TEXT("Right")))-int8(Held(TEXT("Left"))):0;
    if(Strand.Aiming()) {
        if(!Throttle && !Turn)SightReady=true;
        else if(SightReady) {
            SightReady=false;
            if(HasAuthority())ShoreView(false);else ServerLowerLens();
        }
        return;
    }
    if(!Strand.Pilot())return;
    FRotator View=GetControlRotation();
    if(Cockpit<1.) {
        Cockpit=DAStrand::Clamp(Cockpit+Dt/.72);
        View=FQuat::Slerp(LandAim.Quaternion(),FRotator(-5.,Strand.Heading,0.).Quaternion(),
            DAStrand::Ease(Cockpit)).Rotator();
    } else View.Yaw+=DAStrand::Wrap(Strand.Heading-LastHeading);
    LastHeading=Strand.Heading;
    SetControlRotation(View);
    if(AtHelm) {
        if(HasAuthority()) {
            PowerOrder=Throttle*127;TurnOrder=Turn*127;OrderTime=Strand.Time;
        } else if(Strand.Time-OrderTime>=.05 || PowerOrder!=Throttle || TurnOrder!=Turn) {
            OrderTime=Strand.Time;PowerOrder=Throttle;TurnOrder=Turn;
            ServerHelm(Throttle*127,Turn*127);
        }
    }
    SeatCrew();
}

void ADADesk::TickSkiff(float Dt) {
    if(Strand.Done || !GetPawn())return;
    if(Strand.Pilot()) {
        if(!Skipper.IsValid() || !Skipper->CanHoldEquipment() || !Skipper->GetPawn() || Skipper->Fallen()) {
            OrderTime=-1.;PowerOrder=TurnOrder=0;
            Skipper.Reset();
            for(auto* Peer:LivingReaders())if(Peer->CanHoldEquipment() && Peer->Strand.Pilot()) {
                Skipper=Peer;break;
            }
            AtHelm=Skipper.Get()==this;
            if(AtHelm)HelmNotice();
        }
    } else for(auto* Peer:LivingReaders())if(Peer!=this)ShoreWade(Peer);
    // Missing input releases the throttle before network timeout. A stale
    // packet or an old pilot must never keep the rudder locked.
    const bool Control=Strand.Pilot() && Strand.Time-CastOff>=.72 && Strand.Time-OrderTime<.4;
    const auto Change=Strand.Tick(Dt,Control?PowerOrder/127.:0.,Control?TurnOrder/127.:0.);
    if(Change!=DAStrand::Result::None)StrandEvent(Change);
    SkiffView(Dt);
    ShoreLocal(Dt);
    PoseStrand();
}

void ADADesk::ReceiveStrand(float Dt) {
    const auto& F=Shared.Strand;
    const auto S=F.State;
    const bool Afloat=S&512;
    const bool Embark=Afloat && !Strand.Pilot();
    Strand.Time=DACrewClock::LocalClock(Strand.Time,F.Time,Dt,!HasFrame,PlayerState);
    Strand.Offset=F.Offset;Strand.FreedAt=F.FreedAt;Strand.ContactTime=F.ContactTime;
    Strand.Lens=S&1;Strand.Contact=S&2;Strand.Rescue=S&4;Strand.Hoist=S&8;Strand.Spinning=S&16;
    Strand.Cast=S&32;Strand.Done=S&64;Strand.Loaded=(S>>7)&1;
    Strand.Mark=F.Mark;Strand.Raise=F.Raise/255.;Strand.Slip=F.Slip/255.;
    Strand.Flash=F.Flash*(.21/255.);
    const double Age=FMath::Clamp(Strand.Time-F.Time,0.,.22);
    Strand.ReadStroke(S>>11,Age);
    Strand.Tension=7.2*F.Tension/65535.+(Strand.Spinning?Age:0.);
    if(Strand.Spinning || Strand.Cast)Strand.Needle=DAStrand::Passage::DialAt(Strand.Tension);
    if(Afloat) {
        Strand.Current=DAStrand::Mode::Pilot;
        Strand.Speed=F.Speed*.001;Strand.Rudder=F.Rudder/127.;
        const double Yaw=DAStrand::Wrap(FRotator::DecompressAxisFromShort(F.Heading));
        const double Blend=Embark?1.:1.-exp(-Dt*23.);
        Strand.Heading=DAStrand::Wrap(Strand.Heading+Blend*DAStrand::Wrap(Yaw-Strand.Heading));
        Strand.X=FMath::Lerp(Strand.X,F.Boat.X*.01+Age*Strand.Speed*cos(Yaw*DAStrand::Rad),Blend);
        Strand.Y=FMath::Lerp(Strand.Y,F.Boat.Y*.01+Age*Strand.Speed*sin(Yaw*DAStrand::Rad),Blend);
        if(Embark) {
            RideStart=GetPawn()->GetActorLocation();LandAim=GetControlRotation();
            LastHeading=Strand.Heading;
            Cockpit=HasFrame?0.:1.;
            if(!HasFrame)SetControlRotation(FRotator(-5.,Strand.Heading,0.));
        }
        if(Embark || AtHelm!=bool(S&1024)) {
            AtHelm=S&1024;
            HelmNotice();
        }
    } else if(Strand.Aiming()!=bool(S&256))ShoreView(S&256);
    SkiffView(Dt);
    ShoreLocal(Dt);
    PoseStrand();
}

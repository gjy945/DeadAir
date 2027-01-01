#include "DAStation.h"
#include "CrewClock.h"

void ADADesk::ServerLowerLens_Implementation() {
    if(!Briefed || !GetPawn() || Fallen())return;
    if(ViewingCourt())CourtView(DACourt::View::Walk);
    if(InStrand && Strand.Aiming())ShoreView(false);
}

void ADADesk::ServerCourtGaze_Implementation(FVector_NetQuantizeNormal Sight) {
    const auto* Lead=FloorDesk();
    if(!Lead || (!InCourt && !InSpring) || !Briefed || !GetPawn() || Fallen() ||
        Sight.ContainsNaN() || !FMath::IsNearlyEqual(Sight.SizeSquared(),1.,.02))return;
    GuestLook=Sight.GetSafeNormal();
    LookAtTime=InSpring?Lead->Spring.Time:Lead->Yard.Time;
}

void ADADesk::SaveCourt(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Court;
    F.Time=Yard.Time;
    F.State=int(Yard.Camera) | Yard.Image<<1 | Yard.Called<<2 | Yard.Timed<<3 | Yard.Printed<<4 |
        Yard.Changed<<5 | Yard.Solved<<6 | Yard.Done<<7 | Yard.Phone<<8 | Yard.Hour<<10 |
        Yard.Flip<<14 | Yard.Lights<<16 | Yard.SetTo<<19 | int(Reader->Yard.Mode)<<23 |
        Yard.Rolls<<25 | Yard.Doors[0].Open<<26 | (Yard.Doors[0].Direction<0)<<27 |
        Yard.Doors[1].Open<<28 | (Yard.Doors[1].Direction<0)<<29 | Reader->PaneVisitor.Alarm<<30 | uint32(Yard.Rolling())<<31;
    F.Dark=EncodeTravel<uint8>(Yard.Dark);
    F.Reveal=EncodeTravel<uint8>(Yard.Reveal);
    F.Bed=EncodeTravel<uint16>(Yard.Bed);
    F.Leaf0=EncodeTravel<uint8>(Yard.Doors[0].Angle);
    F.Leaf1=EncodeTravel<uint8>(Yard.Doors[1].Angle);
    F.Visitor=FMath::RoundToInt(PaneVisitor.X*10.);
    F.Face=FMath::RoundToInt(VisitorFace*10.);
    F.Reach=EncodeTravel<uint8>(VisitorArm);
}

void ADADesk::ReceiveCourt(float Dt) {
    const auto& F=Shared.Court;
    const auto S=F.State;
    const bool FirstPrint=!Yard.Printed && (S&16);
    Yard.Time=DACrewClock::LocalClock(Yard.Time,F.Time,Dt,!HasFrame,PlayerState);
    Yard.Camera=S&1;Yard.Image=S&2;Yard.Called=S&4;Yard.Timed=S&8;Yard.Printed=S&16;
    Yard.Solved=S&64;Yard.Done=S&128;
    Yard.Phone=(S>>8)&3;Yard.Hour=(S>>10)&15;Yard.Flip=(S>>14)&3;
    Yard.Lights=(S>>16)&7;Yard.SetTo=(S>>19)&15;Yard.Rolls=(S>>25)&1;
    for(int i=0;i<2;++i) {
        auto& D=Yard.Doors[i];
        D.Open=(S>>(26+2*i))&1;D.Direction=(S>>(27+2*i))&1?-1:1;
        D.Angle=(i?F.Leaf1:F.Leaf0)/255.;
    }
    PaneVisitor.Alarm=(S>>30)&1;
    Yard.WheelsFree=(S>>31)&1;
    Yard.Dark=F.Dark/255.;Yard.Reveal=F.Reveal/255.;Yard.Bed=F.Bed/65535.;
    VisitorArm=F.Reach/255.;VisitorFace=F.Face*.1;
    PaneVisitor.X=HasFrame?FMath::FInterpTo(PaneVisitor.X,F.Visitor*.1,Dt,27.):F.Visitor*.1;
    // A late joiner must develop the old photograph, not a picture of the
    // moved curtain. Capture the original pose before presenting live state.
    if(FirstPrint) {
        Yard.Changed=false;
        PoseCourt(0);
        CaptureCourt();
    }
    Yard.Changed=S&32;
    const auto Mode=DACourt::View((S>>23)&3);
    if(Yard.Mode!=Mode && !Fallen())CourtView(Mode);
    if(Yard.Mode==DACourt::View::Clock)Yard.Zoom=FMath::Min(1.,Yard.Zoom+3.1*Dt);
    if(!Fallen() && GetPawn()->GetActorLocation().Z>920 && Yard.Time>=LookAtTime) {
        // A stationary user can turn a camera without sending walking moves.
        ServerCourtGaze(GetControlRotation().Vector());
        LookAtTime=Yard.Time+.056;
    }
    CourtLocal(Dt);
    PoseCourt(Dt);
}

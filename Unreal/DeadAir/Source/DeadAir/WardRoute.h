#pragma once
#include <algorithm>
#include <cmath>

// Units are seconds and centimetres. These are the actual moving leaves, not a
// second, delayed interaction volume. Door access is shared by both occupants.
namespace DAWard {
enum class Use { None, Bed, Desk, Viewer, Turn, Slide, Phone, Cart, Rescue, Bus, Door, Call };
struct Device { Use Kind=Use::None; int Index=0; };
enum class Event { Quiet, Opening, Closing, Blocked, Dispatch, FalseCall, Film, ReadDesk,
    NoFilm, Mounted, Move, Aligned, NoLine, WrongLine, Rolling, Out, Beacon, City, End, Ring, PickedUp, Seal, TwoShut, Echo };

struct Leaf {
    double Travel=0;
    bool Open=false;
    Event Toggle(bool Occupied) {
        if (Open && Occupied) return Event::Blocked;
        Open=!Open;
        return Open?Event::Opening:Event::Closing;
    }
    bool Advance(double Seconds,bool Occupied) {
        const bool Retry=!Open && Travel>0 && Occupied;
        if (Retry) Open=true;
        Travel=std::clamp(Travel+(Open?1.:-1.)*Seconds/.48,0.,1.);
        return Retry;
    }
    double Gap() const {return Travel*Travel*(3.-2.*Travel);}
};
struct Route {
    static constexpr int Doors=10;
    Leaf Door[Doors];
    int Bed=0, Line=0, Angle=1, Offset=1;
    bool Film=false, Mounted=false, Read=false, Called=false, Beacon=false, Finished=false;
    double Time=0., Gate=0., Shutter=0., Cart=0.;
    bool Across=false;
    // 0 idle, 1 laboratory, 2 supply room. Dialling never opens a door.
    // A second press at the source closes the two leaves at the far end.
    // The recipient can take the call instead, leaving both tracks alone.
    int Page=0;
    double HangUp=0.;
    int Receiving() const {return Page-1;}
    Event Switchboard(int From,bool Occupied) {
        if (From<0 || From>1) return Event::Quiet;
        if (!Page) {
            const int To=1-From;
            if (!Door[4+To].Open && !Door[8+To].Open) return Event::TwoShut;
            Page=To+1;HangUp=Time+15.;return Event::Ring;
        }
        const int To=Receiving();
        if (To==From) {Page=0;return Event::PickedUp;}
        if (Occupied) return Event::Blocked;
        Door[4+To].Open=Door[8+To].Open=false;
        Page=0;return Event::Seal;
    }
    Event CheckBell(double Before) {
        if (!Page) return Event::Quiet;
        if (Time>=HangUp) {Page=0;return Event::PickedUp;}
        // Repeat twice at the actual receiver. A visible chase wins over noise.
        for (double Left:{11.6,8.2}) if (Before<HangUp-Left && Time>=HangUp-Left)
            return Event::Echo;
        return Event::Quiet;
    }
    void Set(int Empty,int Room,int Clockwise,int Shift) {
        Bed=Empty; Line=Room; Angle=Clockwise; Offset=Shift;
    }
    double Drip(int I) const {return std::fmod(Time*(.69+.057*I)+I*.182,1.);}
    // Three pulses coincide with a falling drop. The fourth one lands in
    // the middle of a dark interval. Independent rates rule out guessing
    // by comparing a single frame across the whole room.
    bool Lamp(int I) const {return !(Film && I==Bed) && std::fmod(Drip(I)+(Bed==I?.5:0.),1.)<.26;}
    bool Register() const {return Angle==0 && Offset==0;}
    Event Touch(Device D,bool Occupied=false) {
        using E=Event;
        if (Finished) return E::Quiet;
        switch (D.Kind) {
        case Use::Door:
            if (D.Index<0 || D.Index>=Doors) return E::Quiet;
            return Door[D.Index].Toggle(Occupied);
        case Use::Bed:
            if (Film) return E::Quiet;
            if (D.Index!=Bed) return E::FalseCall;
            Film=true;return E::Film;
        case Use::Desk:return E::ReadDesk;
        case Use::Call:return Switchboard(D.Index,Occupied);
        case Use::Viewer:
            if (!Film) return E::NoFilm;
            if (Mounted) return Read?E::Aligned:E::Move;
            Mounted=true;
            if (Register()) {Read=true;return E::Aligned;}
            return E::Mounted;
        case Use::Turn:case Use::Slide:
            if (!Mounted) return E::NoFilm;
            if (Read) return E::Quiet;
            if (D.Kind==Use::Turn) Angle=(Angle+1)%4;
            else Offset=Offset==1?-1:Offset+1;
            if (Register()) {Read=true;return E::Aligned;}
            return E::Move;
        case Use::Phone:
            if (Called) return E::Quiet;
            if (!Read) return E::NoLine;
            if (D.Index!=Line) return E::WrongLine;
            Called=true;return E::Dispatch;
        case Use::Cart:
            if (Occupied) return E::Blocked;
            Across=!Across;return E::Rolling;
        case Use::Rescue:
            if (!Called || Gate<1 || Beacon) return E::Quiet;
            Beacon=true;return E::Beacon;
        case Use::Bus:
            if (Shutter<1 || !Beacon) return E::Quiet;
            Finished=true;return E::End;
        default:return E::Quiet;
        }
    }
    Event Advance(double Dt,bool CartBlocked=false) {
        Time+=Dt;
        if (!CartBlocked) Cart=std::clamp(Cart+(Across?1.:-1.)*Dt/1.2,0.,1.);
        if (Called && Gate<1.) {
            Gate=std::min(1.,Gate+Dt/2.15);
            if (Gate==1.) return Event::Out;
        }
        if (Beacon && Shutter<1.) {
            Shutter=std::min(1.,Shutter+Dt/3.25);
            if (Shutter==1.) return Event::City;
        }
        return Event::Quiet;
    }
};

// Reach is fixed at wind-up, not retargeted to follow a sidestep. Check
// both the swept corridor and the end pose of the longest fingers.
struct Snatch {
    static constexpr double Reach=243.84;
    double Time=0,Wait=0,X=1,Y=0;
    bool Active=false,HitTested=false;
    bool Commit(double DX,double DY) {
        const double D=std::hypot(DX,DY);
        if (Active || Wait>0 || D>Reach || D<.01) return false;
        X=DX/D;Y=DY/D;
        Active=true;Time=0;HitTested=false;
        return true;
    }
    double Pose() const {return Active?std::min(1.,Time):0.;}
    bool Contains(double DX,double DY) const {
        return DX*X+DY*Y>0 && std::hypot(DX,DY)<=Reach && std::abs(DX*Y-DY*X)<48.;
    }
    bool Tick(double Dt,double DX,double DY,bool Clear) {
        Wait=std::max(0.,Wait-Dt);
        if (!Active) return false;
        Time+=Dt;
        bool Hit=false;
        if (Time>=.60 && !HitTested) {
            HitTested=true;
            Hit=Clear && Contains(DX,DY);
        }
        if (Time>=1.) {Active=false; Wait=.57;}
        return Hit;
    }
};
}

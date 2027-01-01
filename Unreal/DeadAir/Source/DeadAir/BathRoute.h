#pragma once
#include <algorithm>
#include <array>
#include <cmath>

// The high and low routes are hydraulic consequences of the same sluice.
// Lengths in metres. Progress can only be made by travelling on the level.
namespace DABath {
struct Point { double X,Y,Z; };
inline double Length(Point A,Point B) {return std::hypot(A.X-B.X,A.Y-B.Y,A.Z-B.Z);}
inline double Ease(double T) {T=std::clamp(T,0.,1.);return T*T*(3.-2.*T);}
// Two acoustic shadows. The first swallows the wall echo, the second is
// confined to the submerged passage. Keep the sluice cues directional.
inline double Hush(double X,double Y) {
    const double Arch=Ease((X-9.72)/1.18)*Ease((15.7-X)/1.24);
    const double Pipe=Ease((Y-3.1)/1.3)*Ease((X-30.8)/1.15)*Ease((35.5-X)/1.16);
    return 1.-.94*std::max(Arch,Pipe);
}
inline double To(double Start,double End,double Step) {return Start+std::clamp(End-Start,-Step,Step);}
inline double Wave(double X,double Y,double Time) {
    return .023*std::sin(X*1.83+Time*1.63)+.017*std::sin(Y*2.41-Time*1.01);
}
enum class Cue { None, Toss, Drift, Caught, Freed, Warning, Back, Swept, Crank, Shut, Drain, Fill, Low, High, Clutch,
                 Wake, Retreat, Bank, Submerged, Step, Paper, Lost, Released, Found, Rungs, Out, Archive };
enum class Task { Free, Dial, Raft, Stream, Ladder };

struct Basin {
    int Clear=1;      // Water carries the beach ball into the open colonnade.
    // The bend is the first 360 ms boundary at or after the second tap.
    // Three bits suffice to share a continuous trajectory with late joiners.
    unsigned Bend=0;
    static constexpr double CatchAt=8.,PopAt=21.;
    double BallEnd()const{return Bend?24.:9.5;}
    bool CanTip()const{return !Busy() && !Bend && Ball>=.24 && Ball<2.52;}
    bool Plugged()const{return Bend && Ball>=CatchAt && Ball<PopAt;}
    bool Draw(double X,double Y)const{return !Plugged() && X>11.32 && X<17.96 && Y*Clear< -4.3;}
    int Mirror=1;     // Left and right outfalls can exchange their pull.
    Task Mode=Task::Free;
    double Time=0.,Ball=-1.,Risk=0.,Valve=0.,Offset=0.,Throw=0.,Ride=0.;
    double PaperTime=-1.,Lateral=0.,Speed=0.,Lift=0.,Hand=0.;
    bool Warned=false,Over=false,ThroughDrain=false,Arrived=false,Ledger=false,Complete=false;
    bool Busy()const{return Mode!=Task::Free;}
    bool Low()const{return Offset<-.72;}
    bool High()const{return Offset>1.86;}
    // The western pool is isolated by a raised sill. A different body of
    // water in the hall above receives the displaced water.
    double Level()const{return .43+Offset;}
    double Header()const{return 3.215-.162*Offset;}
    double Depth(double X,double Z)const {
        return (X<25.5?.43:X<40.5?Level():X<61.49?Header():-5.)-Z;
    }
    double Draft()const{return Ball<0.?0.:Ease((Ball-1.2)/4.12);}
    Point Buoy()const {
        const double T=std::max(Ball,0.);
        double X=1.46+14.54*Ease(T/9.5);
        double Y=.25*(1.-Draft())+Clear*(6.*Draft()+.14*std::sin(T*1.84));
        if(!Bend)return {X,Y,.445+Wave(X,Y,Time)};
        const double Turn=Ease((T-.36*Bend)/2.78);
        const double Away=Ease((T-PopAt)/3.);
        const double Seat=Ease((T-7.32)/.68)*(1.-Ease((T-PopAt)/.59));
        X+=(13.67-X)*Ease((T-5.74)/2.26)+2.33*Away;
        Y+=(-6.*Clear-Y)*Turn+.13*Away*std::sin(T*2.88);
        const double Burst=std::clamp((T-PopAt)/.84,0.,1.);
        return {X,Y,.445+(1.-Seat)*Wave(X,Y,Time)-.159*Seat+.83*Burst*(1.-Burst)};
    }
    Cue Launch() {
        if(CanTip()) {
            Bend=std::clamp(unsigned(std::ceil(Ball/.36)),1u,7u);
            return Cue::Toss;
        }
        if(Busy() || Ball>=0.)return Cue::None;
        Ball=0.;return Cue::Toss;
    }
    // Step away from a wrong arch to arrest the buildup. Splash, a change in
    // surface speed and loss of foot contact precede a pull, never a hidden kill box.
    Cue Exposure(double Dt,Point Feet,bool HeadBelow) {
        if(Busy() || Complete)return Cue::None;
        const bool Shaft=Draw(Feet.X,Feet.Y);
        const bool WetTunnel=Feet.X>26. && Feet.X<38.2 && Feet.Y>3.22 && !Low();
        const bool Rising=HeadBelow || Shaft || WetTunnel;
        Risk=std::clamp(Risk+Dt*(Rising?(Shaft?.234:.149):-.396),0.,1.);
        if(Risk>=1.)return Cue::Swept;
        if(Risk>.087 && !Warned) {Warned=true;return WetTunnel?Cue::Submerged:Cue::Warning;}
        if(Risk==0. && Warned) {Warned=false;return Cue::Back;}
        return Cue::None;
    }
    Cue Turn() {
        if(Mode==Task::Dial) {Mode=Task::Free;return Cue::Shut;}
        if(Busy() || Arrived)return Cue::None;
        Mode=Task::Dial;return Cue::Crank;
    }
    Point Pontoon()const {
        const double F=Ease(Ride);
        return {26.56+12.88*F,-4.5+.62*std::sin(6.283185*Ride),Level()+.25+Wave(26.56+12.88*F,-4.5,Time)};
    }
    Point Rider(Point BoardingOffset,Point Seat,double Step)const {
        const Point Deck=Pontoon();
        const double Boarding=1.-Ease(Ride/.215),Bank=Ease((Ride-.81)/.19);
        // A falling wave can make the boarding offset negative. Apply the
        // sill clearance last, or a passenger still on the tiles sweeps
        // into the floor and the obstruction is mistaken for a drowning.
        return {Deck.X+Seat.X+Boarding*BoardingOffset.X+Step*Bank,
                Deck.Y+Seat.Y+Boarding*BoardingOffset.Y,
                std::max(Deck.Z+Boarding*BoardingOffset.Z,2.73+.14*std::sin(3.141592653589793*Bank))};
    }
    Cue Take() {
        if(Busy() || Arrived || !High() || Ride>0.)return Cue::None;
        Mode=Task::Raft;return Cue::Clutch;
    }
    Cue Climb() {
        if(Busy() || Complete)return Cue::None;
        Mode=Task::Ladder;Hand=0.;return Cue::Rungs;
    }
    // Walk onto the stone before letting go. The painted ladder is on
    // the water side of the retaining wall, not the centre of the wall.
    Point Rung()const {
        return {26.32-1.37*Ease((Hand-.74)/.26),-.725,-.66+3.51*Ease(Hand/.74)};
    }
    Cue Shore(Point Feet) {
        if(Busy() || Arrived || Feet.X<40.06 || Feet.Z<2.28)return Cue::None;
        if(!Over && !(Low() && Feet.Y>2.4))return Cue::None;
        Arrived=true;ThroughDrain=!Over;return Cue::Step;
    }
    // A return current from an unoccupied pontoon cannot strand the player.
    void Rescue() {
        Risk=0.;Warned=false;Mode=Task::Free;Ride=0.;
        if(!Arrived)Over=false;
        if(!Ledger)PaperTime=-1.;
    }
    Cue Stamp() {
        if(Mode==Task::Stream) {Mode=Task::Free;PaperTime=-1.;return Cue::Released;}
        if(Busy() || !Arrived || Ledger)return Cue::None;
        Mode=Task::Stream;PaperTime=0.;Lateral=Speed=0.;
        return Cue::Paper;
    }
    // The slip glides down the gutter. A pair of return jets oscillate
    // between the sides. A/D tilts the removable grating and therefore sets
    // the current, rather than directly moving the slip on the screen.
    double Crossflow()const {
        return Mirror*(.82*std::sin(.81*PaperTime+.29)+.44*std::sin(1.77*PaperTime+.37));
    }
    Point Leaf()const {
        const double F=std::max(0.,PaperTime)/16.;
        return {46.27+11.75*F,Lateral,Header()+.019+Wave(46.27+11.75*F,Lateral,Time)};
    }
    double Outlet()const{return Mirror*(ThroughDrain?-.91:.91);}
    Cue End() {
        if(!Ledger || Busy() || Complete)return Cue::None;
        Complete=true;return Cue::Archive;
    }
    Cue Tow(double Dt,double Along) {
        Ride=std::clamp(Ride+Along*Dt/11.8,0.,1.);
        if(Ride<=0. && Along<0.) {Mode=Task::Free;return Cue::Retreat;}
        if(Ride>=1.) {Over=true;Mode=Task::Free;return Cue::Bank;}
        return Cue::None;
    }
    Cue FloatSlip(double Dt,double Across) {
        const double Prior=PaperTime;
        PaperTime=std::min(16.,PaperTime+Dt);
        Speed=To(Speed,1.33*Across+.81*Crossflow(),Dt*2.36);
        Lateral=std::clamp(Lateral+Speed*Dt,-2.18,2.18);
        // The first grate deflects the slip. The dry return slot at the
        // far end must catch it. Uncaught slips recirculate, without
        // resetting the pool, respawning the player, or destroying a key.
        if(Prior<7.96 && PaperTime>=7.96 && std::abs(Lateral)<.55) {
            Speed=Mirror*1.12;Lateral=Mirror*.59;return Cue::Wake;
        }
        if(PaperTime>=16.) {
            Mode=Task::Free;
            if(std::abs(Lateral-Outlet())<=.61) {Ledger=true;return Cue::Found;}
            PaperTime=-1.;return Cue::Lost;
        }
        return Cue::None;
    }
    Cue Tick(double Dt,double Along,double Across) {
        Time+=Dt;
        Cue Result=Cue::None;
        if(Ball>=0. && Ball<BallEnd()) {
            const double Prior=Ball;
            Ball=std::min(BallEnd(),Ball+Dt);
            if(!Bend && Ball>=9.5)Result=Cue::Drift;
            if(Bend && Prior<CatchAt && Ball>=CatchAt)Result=Cue::Caught;
            if(Bend && Prior<PopAt && Ball>=PopAt)Result=Cue::Freed;
        }
        if(Mode==Task::Dial) {
            Valve=std::clamp(Valve+Across*Dt*.64,-1.,1.);
            // Re-gripping an end stop must leave time for the opposite input.
            if((Across<0. && Valve<=-.995) || (Across>0. && Valve>=.995)) {
                Mode=Task::Free;
                Valve=Valve<0.?-1.:1.;
                Result=Valve<0.?Cue::Drain:Cue::Fill;
            }
        }
        // Only the fully engaged dogs drive the sluice. An unfinished turn
        // cannot leave either exit permanently unavailable.
        if(std::abs(Valve)>.996)Throw=Valve<0.?-.91:2.05;
        const bool WasLow=Low(),WasHigh=High();
        Offset=To(Offset,Throw,Dt*.39);
        if(!WasLow && Low())Result=Cue::Low;
        if(!WasHigh && High())Result=Cue::High;
        if(Mode==Task::Ladder) {
            Hand=std::min(1.,Hand+Dt/3.85);
            if(Hand>=1.) {Mode=Task::Free;return Cue::Out;}
        }
        if(Mode==Task::Raft) {
            const Cue Move=Tow(Dt,Along);
            if(Move!=Cue::None)return Move;
        }
        if(Mode==Task::Stream) {
            const Cue Move=FloatSlip(Dt,Across);
            if(Move!=Cue::None)return Move;
        }
        Lift=To(Lift,Ledger?1.:0.,Dt*.58);
        return Result;
    }
};

// Only this copy advances the vents, ball, pontoon and return gutter. Personal
// footholds, exposure and free hands stay on each individual reader.
struct SharedPool {
    Basin Water;
    int Toward=0;
    bool HasRoute=false;
    void Read(Basin& To)const {
        const auto& W=Water;
        To.Time=W.Time;To.Clear=W.Clear;To.Mirror=W.Mirror;To.Ball=W.Ball;To.Bend=W.Bend;
        To.Valve=W.Valve;To.Offset=W.Offset;To.Throw=W.Throw;To.Ride=W.Ride;
        To.Speed=W.Speed;To.Lateral=W.Lateral;To.PaperTime=W.PaperTime;
        To.Ledger=W.Ledger;To.Lift=W.Lift;To.Complete=W.Complete;
        To.ThroughDrain=W.ThroughDrain;
    }
    void FirstLanding(bool LowRoute) {
        if(HasRoute)return;
        Water.ThroughDrain=LowRoute;HasRoute=true;
    }
    // Never flood the siphon on top of another reader. Keep the drain
    // available at any time, even when a swimmer is in trouble.
    bool Interlock(bool Occupied,bool Tunnel)const {
        return Occupied || (Water.Low() && Tunnel);
    }
    Cue Sluice(double Dt,bool Turn,int Across) {
        Water.Mode=Turn?Task::Dial:Task::Free;
        const Cue Result=Water.Tick(Dt,0.,Across);
        Water.Mode=Task::Free;
        return Result;
    }
    Cue Boat(double Dt,bool Occupied,int Votes) {
        Toward=Occupied?(Votes>0)-(Votes<0):0;
        if(Occupied)return Water.Tow(Dt,Toward);
        // A continuous trip back along the same cable, including when the
        // last rider disconnects. Never reset a reader on the far bank.
        if(Water.Ride>0.) {
            Toward=-2;Water.Ride=To(Water.Ride,0.,Dt/5.9);
            if(Water.Ride==0.)return Cue::Retreat;
        }
        return Cue::None;
    }
    Cue Paper(double Dt,bool Held,int Across) {
        if(Water.Ledger)return Cue::None;
        if(!Held) {Water.PaperTime=-1.;return Cue::None;}
        return Water.FloatSlip(Dt,Across);
    }
    static Point Seat(int Index) {
        return {Index>2?-.38:.38,Index%2?-.42:.42,0.};
    }
};
}

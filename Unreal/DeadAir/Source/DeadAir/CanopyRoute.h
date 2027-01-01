#pragma once
#include <algorithm>
#include <cmath>

namespace DACanopy {
enum class Landing { Basin, Archive, SplitPipe };
enum class Call { None, Route, Recall, Board, Return, Disembark, Dock, Cry, Lure, Quiet, Drain, Sip, Pour, Full, Spring, Sight, LetGo, WrongLeaf, Slide, Shore, Scald };
struct Point { double X,Y,Z; };
inline Point Seat(Point P,int Slot) {
    if(Slot) {
        P.X+=((Slot-1)&1)?.49:-.49;
        P.Y+=((Slot-1)&2)?.43:-.43;
    }
    return P;
}
inline double Span(Point A,Point B) {
    return std::hypot(A.X-B.X,A.Y-B.Y,A.Z-B.Z);
}
inline double Ease(double X) {
    return X*X*(3.-2.*X);
}

struct Water {
    // The wet arm is readable by watching where the airborne colony feeds.
    // Left/right is rolled once per visit and survives deaths.
    int Wet=1, Choice=1, Arm=1, Direction=0;
    bool Aboard=false, Pipe=false, Ladle=false, Restored=false, Complete=false;
    int Tape=0, Lens=0;
    double SpotY=0.,SpotZ=0.,Heat=0.,Stream=-1.;
    bool Heavy() const {return Aboard || Lens!=0 || Stream>=0.;}
    bool OnTarget() const {return std::hypot(SpotY,SpotZ)<.438;}
    Point Chute() const {
        const double X=54.14-26.64*Ease(std::clamp(Stream,0.,1.));
        return {X,0.,.05+19.*Ease(std::clamp((X-27.5)/25.4,0.,1.))};
    }
    Call Mount() {
        if (Heavy() || !Pipe || (!Ladle && !Restored))return Call::None;
        Stream=0.;return Call::Slide;
    }
    Call Focus(int Side) {
        if (Lens) {Lens=0;return Call::LetGo;}
        if (Heavy() || Pipe)return Call::None;
        if (Wet!=Side)return Call::WrongLeaf;
        Lens=Side;
        return Call::Sight;
    }
    Call Aim(double Dt,double Along,double Across) {
        if (!Lens)return Call::None;
        SpotY=std::clamp(SpotY+Across*Dt*1.74,-1.96,1.96);
        SpotZ=std::clamp(SpotZ+Along*Dt*1.53,-1.18,1.91);
        Heat=std::clamp(Heat+Dt*(OnTarget()?.97:-1.6),0.,1.);
        if (Heat<1.)return Call::None;
        Lens=0;
        return ClearBough(Landing::SplitPipe);
    }
    double T=0., Pressure=0., Time=0., Chorus=0., Lure=0., Drip=0.;
    static constexpr double Duration=15.6;
    // The water runs down only the broken side. The same moving lower edge
    // drives the mesh, sight rays, and the area in which splashes mask steps.
    static constexpr double SillX=59.18, Lip=21.98, Drop=3.02;
    double FallingWater()const {
        return Pipe?Drop*Ease(std::clamp((Pressure-.034)/.30,0.,1.)):0.;
    }
    bool CrossesWater(Point From,Point To)const {
        if(!Pipe || (From.X-SillX)*(To.X-SillX)>=0. || Span(From,To)<1.38)return false;
        const double U=(SillX-From.X)/(To.X-From.X);
        const double Y=From.Y+U*(To.Y-From.Y), Z=From.Z+U*(To.Z-From.Z);
        return std::abs(Y-15.5*Wet)<1.04 && Z<Lip && Z>Lip-FallingWater()+.055;
    }
    double Hearing(Point Feet,bool Open)const {
        const double Far=Open?12.5:6.8;
        if(!Pipe || Feet.Z<18.95 || Feet.Z>21.2)return Far;
        const double Radius=std::hypot(Feet.X-SillX,Feet.Y-15.5*Wet);
        const double Wash=Ease(std::clamp((FallingWater()-2.66)/.35,0.,1.));
        return Far-(Far-2.34)*Wash*Ease(std::clamp((4.05-Radius)/2.18,0.,1.));
    }

    Landing Bank(int A) const {return A==Wet?Landing::SplitPipe:Landing::Archive;}
    bool AtBasin() const {return T==0. && Direction==0;}
    bool AtTop() const {return T==1. && Direction==0;}
    static double Cable(double U) {
        // The last two metres run flat over the upper sill. Match position
        // and slope to the sag outside the station.
        if(U<.75)return 1.+18.*U-9.2*U*(1.-U);
        const double V=std::clamp((U-.75)/.21,0.,1.);
        return 12.775+6.225*Ease(V)+4.746*V*(1.-V)*(1.-V);
    }
    Point Basket() const {
        const double U=Ease(T);
        // Both runs meet the same lower rail. Change arms only while docked.
        return {14.+40.*U,Arm*15.5*U,Cable(U)};
    }
    // The low controls recall an empty basket. On foot, the mossy stair
    // reaches the high catwalk independently of the basket's position.
    Call SetSluice(int Side) {
        if (Heavy() || (Side!=-1 && Side!=1))return Call::None;
        Choice=Side;
        if (AtBasin()) {Arm=Choice;return Call::Route;}
        Direction=-1;
        return Call::Recall;
    }
    Call Ride(Landing Here) {
        if (Heavy() || Direction)return Call::None;
        if (AtBasin() && Here==Landing::Basin) {
            Arm=Choice; Aboard=true;Direction=1;return Call::Board;
        }
        if (Here!=Landing::Basin && AtTop() && Here==Bank(Arm)) {
            Aboard=true; Direction=-1;return Call::Return;
        }
        return Call::None;
    }
    Call PlayerLost() {
        Aboard=false;Chorus=Lure=0.;Stream=-1.;Lens=0;Heat=0.;
        if (!AtBasin())Direction=-1;
        return Call::Quiet;
    }
    // A sentence on the spool wakes the buried voices at the recording,
    // not at the explorer's current position. Never read microphone frames.
    Call Spool() {
        if (Chorus>0. || Lure>0.)return Call::None;
        ++Tape;Chorus=3.3;Lure=11.4;return Call::Cry;
    }
    Call ClearBough(Landing Here) {
        if (Here!=Landing::SplitPipe || Pipe || Aboard || Heat<1.)return Call::None;
        Pipe=true;return Call::Drain;
    }
    Call CatchRain() {
        if (Aboard || Pressure<.72 || Ladle || Restored)return Call::None;
        Ladle=true;return Call::Sip;
    }
    Call Share() {
        if (Aboard || Restored || !Ladle)return Call::None;
        Restored=true;Ladle=false;return Call::Pour;
    }
    Call Dive() {
        if (Aboard || !Restored || Complete || Drip<1.)return Call::None;
        Complete=true;return Call::Spring;
    }
    // In company only the river advances the pressure, rope and echo clocks.
    // Each player keeps their own lens, seat, jar and slide progress.
    void ReadRiver(const Water& W) {
        Wet=W.Wet;Choice=W.Choice;Arm=W.Arm;Direction=W.Direction;
        Pipe=W.Pipe;Restored=W.Restored;Complete=W.Complete;Tape=W.Tape;
        SpotY=W.SpotY;SpotZ=W.SpotZ;Heat=W.Heat;
        T=W.T;Pressure=W.Pressure;Time=W.Time;Chorus=W.Chorus;Lure=W.Lure;Drip=W.Drip;
    }
    Call SlideStep(double Dt) {
        if(Stream<0.)return Call::None;
        Stream+=Dt/6.55;
        if(Stream<1.)return Call::None;
        Stream=-1.;return Call::Shore;
    }
    Call FlowStep(double Dt) {
        Time+=Dt;
        const bool Singing=Chorus>0., Divert=Lure>0., Flow=Drip>=1.;
        Chorus=std::max(0.,Chorus-Dt);
        Lure=std::max(0.,Lure-Dt);
        Pressure=std::min(1.,Pressure+(Pipe?Dt*.21:0.));
        Drip=std::min(1.,Drip+(Restored?Dt*.38:0.));
        if (Direction) {
            T=std::clamp(T+Direction*Dt/Duration,0.,1.);
            if (T==0. || T==1.) {
                Direction=0;
                if (T==0.)Arm=Choice;
                return Call::Dock;
            }
        }
        if (Singing && Chorus==0.)return Call::Lure;
        if (Divert && Lure==0.)return Call::Quiet;
        if (!Flow && Drip>=1.)return Call::Full;
        return Call::None;
    }
    Call Step(double Dt) {
        const Call Changed=FlowStep(Dt);
        const Call LandingEvent=SlideStep(Dt);
        if(Changed==Call::Dock && Aboard) {Aboard=false;return Call::Disembark;}
        return LandingEvent==Call::None?Changed:LandingEvent;
    }
};
}

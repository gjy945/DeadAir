#pragma once
#include <algorithm>
#include <cmath>

namespace DAThermal {
struct Point { double X,Y,Z; };
inline double Smooth(double A) {
    const double U=std::clamp(A,0.,1.);
    return U*U*(3.-2.*U);
}
inline double Span(Point A,Point B) {
    return std::hypot(A.X-B.X,A.Y-B.Y,A.Z-B.Z);
}
inline double Channel(double X) {
    return .67+1.24*std::sin((X-6.2)*.39)*Smooth((X-5.)/2.)*(1.-Smooth((X-18.)/5.));
}
inline double Shoal(double X) {
    const double T=std::clamp((X-22.)/29.,0.,1.);
    return .67+2.33*Smooth(T)-4.63*std::sin(2.*3.141592653589793*T)*std::sin(3.141592653589793*T);
}
inline double Ridge(double X) {
    return 5.18+2.37*Smooth((X-23.)/22.);
}

// The first fall feeds the bath. Partially diverting it beyond the crest
// sends the second fall down the drain, leaving its uphill feeder exposed.
// At natural low flow there is also time to get both hands on the rock.
enum class Cue { None, Dial, Released, Hush, Surge, Grip, Dip, Upstream,
    Exposed, Shade, ReadBack, Developed, Hot, Recovered, Lift, Sky, Closed,
    Play, Coffee, Rim, Through };
enum class Hold { Free, Wheel, Climb, Ascend };
struct Spring {
    Hold Mode=Hold::Free;
    double Time=0.,Flow=0.,Valve=0.,SetPoint=.44,Grip=0.,Steam=0.,Charge=0.;
    bool Diverted=false,Upstream=false,Film=false,Recording=false;
    bool Outside=false,Sealed=false,Coffee=false,Arch=false,Complete=false;
    // A buried patch of stormstone, just off the quiet line to the cup.
    // The fuse belongs to the ground. Entering or leaving its radius can
    // never add time, and a second runner cannot discharge the site twice.
    static constexpr Point Stone{62.45,.45,19.06};
    static constexpr double Delay=2.2;
    double Strike=-1.;
    bool Busy() const {return Mode!=Hold::Free;}
    bool Charged()const {return Strike>=0. && Strike<Delay;}
    bool ExposedGate()const {return Coffee || Strike>=Delay;}
    bool Stamp(Point Feet,double Speed,bool Grounded) {
        if(Strike>=0. || Coffee || Arch || !Grounded || Speed<=3.82 || Span(Feet,Stone)>1.06)return false;
        Strike=0.;return true;
    }
    bool Discharge(double Dt) {
        if(Strike<0. || Strike>=Delay+.63)return false;
        const bool Was=Charged();
        Strike=std::min(Strike+Dt,Delay+.63);
        return Was && !Charged();
    }
    static bool WithinBlast(Point Feet) {return Span(Feet,Stone)<2.28;}
    unsigned StrikeBits()const {
        if(Strike<0.)return 0;
        if(Charged())return 1u+std::min(10u,unsigned(11.*Strike/Delay));
        if(Strike>=Delay+.63)return 15u;
        return 12u+std::min(2u,unsigned((Strike-Delay)/.21));
    }
    void FromStrike(unsigned Code,double Lag) {
        if(Code==0)Strike=-1.;
        else if(Code<12)Strike=std::min(Delay-.001,(Code-1)*Delay/11.+Lag);
        else Strike=std::min(Delay+.63,Delay+(Code-12)*.21+Lag);
    }
    double Temperature() const {return 32.2+(SetPoint-Valve)*10.8;}
    double Pulse() const {return .5+.5*std::cos((Time+Flow)*.71);}
    bool Slack() const {return Diverted || Pulse()<.22;}
    Cue Handle() {
        if (Mode==Hold::Wheel) {Mode=Hold::Free;return Cue::Released;}
        if (Busy() || Upstream || Diverted)return Cue::None;
        Mode=Hold::Wheel;return Cue::Dial;
    }
    Cue Fall() {
        if(Busy() || Upstream)return Cue::None;
        if(!Slack())return Cue::Surge;
        // A successful press hooks the ledge before the flow changes.
        Mode=Hold::Climb;Grip=0.;return Cue::Grip;
    }
    Cue Read() {
        if(Busy() || Recording)return Cue::None;
        Recording=true;return Cue::Play;
    }
    Cue Plate() {
        if(Busy() || Outside || !Upstream)return Cue::None;
        if(!Film) {Film=true;return Cue::Exposed;}
        return Cue::ReadBack;
    }
    Cue Rescue() {
        if(Busy() || !Upstream || Outside)return Cue::None;
        // Following the cord through the glare also works without the plate.
        Mode=Hold::Ascend;Grip=0.;return Cue::Lift;
    }
    Cue Turn(double Distance,bool FacingOpening) {
        if(!Outside || Sealed || Distance<5.6 || FacingOpening)return Cue::None;
        Sealed=true;return Cue::Closed;
    }
    Cue Cup() {
        if(!Outside || Busy() || Coffee)return Cue::None;
        Coffee=true;return Cue::Coffee;
    }
    Cue Develop(bool Looking, double Distance) {
        if(!ExposedGate() || !Sealed || Arch || Looking || Distance<4.5)return Cue::None;
        Arch=true;return Cue::Developed;
    }
    Cue Cross() {
        if(Complete || !Outside || !Arch || Busy())return Cue::None;
        Complete=true;return Cue::Through;
    }
    Point Hands(bool Short) const {
        const double U=Smooth(Grip/.74),V=Smooth((Grip-.74)/.26);
        if(Short)return {1.12+2.53*V,.67,.135+3.27*U};
        return {50.7+8.23*V,3.,7.71+11.51*U};
    }
    Point Hands() const {return Hands(Mode==Hold::Climb);}
    // Two fissures out of phase leave an open shoulder on the other side
    // of the crest. A warning plume appears before the water is hot.
    double Plume(int Side) const {
        return Smooth((Side*std::sin(Time*1.27)-.08)*1.42);
    }
    Cue Exposure(double Dt,Point Feet) {
        if(!Upstream || Busy() || Outside)return Cue::None;
        const int Side=Feet.Y<Shoal(Feet.X)?-1:1;
        const bool Wet=Feet.X>=33.6 && Feet.X<=38.4;
        const double Old=Steam;
        Steam=std::clamp(Steam+Dt*(Wet && Plume(Side)>.62?1.16:-.94),0.,1.);
        if(Steam>=1.)return Cue::Hot;
        if(Steam>=.18 && Old<.18)return Cue::Shade;
        if(!Steam && Old>0.)return Cue::Recovered;
        return Cue::None;
    }
    // Flow, the negative and the disappearing opening belong to the room.
    // A climber, someone in the steam, and the person at the valve can be
    // in three different states at the same instant.
    void CopyBasin(const Spring& Pool) {
        Time=Pool.Time;Flow=Pool.Flow;Valve=Pool.Valve;SetPoint=Pool.SetPoint;
        Strike=Pool.Strike;Charge=Pool.Charge;Diverted=Pool.Diverted;Film=Pool.Film;
        Recording=Pool.Recording;Coffee=Pool.Coffee;Sealed=Pool.Sealed;
        Arch=Pool.Arch;Complete=Pool.Complete;
    }
    Cue Tick(double Dt,double Along,double Across) {
        Time+=Dt;
        return Operate(Dt,Along,Across);
    }
    Cue Operate(double Dt,double Along,double Across) {
        if(Mode==Hold::Wheel) {
            Valve=std::clamp(Valve+Across*Dt*.34,0.,1.);
            Charge=std::clamp(Charge+Dt*(std::abs(Temperature()-32.2)<.54?1.9:-3.),0.,1.);
            if(Charge>=1.) {
                Diverted=true;Mode=Hold::Free;return Cue::Hush;
            }
        } else if(Mode==Hold::Climb || Mode==Hold::Ascend) {
            const bool Short=Mode==Hold::Climb;
            Grip=std::clamp(Grip+Along*Dt/(Short?4.75:12.6),0.,1.);
            if(Grip<=0. && Along<0.) {Mode=Hold::Free;return Short?Cue::Dip:Cue::Rim;}
            if(Grip>=1.) {
                Mode=Hold::Free;
                if(Short) {Upstream=true;return Cue::Upstream;}
                Outside=true;return Cue::Sky;
            }
        }
        return Cue::None;
    }
    // Project the view of each living explorer before changing the landscape.
    struct Witnesses {
        bool AtRim=true,CanCover=true,CanDevelop=true,Assembled=true;
        int Count=0;
        void Include(bool OnRock,bool SeesRig,bool SeesTile,bool ByPool) {
            ++Count;
            AtRim&=OnRock;CanCover&=!SeesRig;CanDevelop&=!SeesTile;Assembled&=ByPool;
        }
        bool Cover()const {return Count && AtRim && CanCover;}
        bool Develop()const {return Count && AtRim && CanDevelop;}
        bool Cross()const {return Count && AtRim && Assembled;}
    };
    void Restore() {
        Mode=Hold::Free;Steam=Charge=Grip=0.;
    }
};
}

#pragma once
#include <algorithm>
#include <cmath>

// Distances in metres. This chapter has no attacker. The wind, the three
// spring boards, the turntable and the sound beneath the last pier are shared.
namespace DAAerie {
struct Point {double X=0,Y=0,Z=0;};
constexpr int Orders[6][3]={{0,1,2},{0,2,1},{1,0,2},{1,2,0},{2,0,1},{2,1,0}};
enum class Ride {Free,LowerSeat,UpperSeat,Glass,Ladder,Bars};
enum class Event {Idle,Lean,Grip,Crate,ReturnLine,Tied,Look,Sight,Step,Slip,Released,Turning,TooSoon,Latched,Across,Water,Miss,Exit};
inline double Ease(double t) { t=std::clamp(t,0.,1.);return t*t*(3.-2.*t); }
inline double Strength(double t) {
    const double swell=.5+.5*std::sin(1.14*t+.28*std::sin(.271*t));
    return swell*swell*(.84+.16*std::cos(2.28*t));
}
inline double Aperture(double t) {return .5+.5*std::sin(t*.84);}
inline double Jetty(int lane) {return (lane-1)*13.;}
// Leaves are loose under the last trellis. They fan out over the three
// piers, clearing the planks before entering the lift or the downdraft.
inline constexpr int LeafCount=13;
inline constexpr double GustLength=8.;
struct Drift {
    Point Place;
    double Radius=0.,Roll=0.,Yaw=0.,Pitch=0.;
};
inline Drift SampleLeaf(double age,int lane,int leaf,int outlet) {
    if(age<0. || age>=GustLength)return {};
    const double seed=leaf*2.399963+lane*1.663;
    const double lag=.121*leaf+.071*(1.+std::sin(seed));
    const double t=age-lag;
    if(t<=0.)return {};
    const double flight=3.41+.23*std::sin(seed*7.3);
    const double r=std::min(1.,t/flight);
    const double curl=std::max(0.,t-flight);
    const double fade=Ease(t/.39)*(1.-Ease((curl-1.39)/.89));
    if(fade<=0.)return {};
    const double bend=std::sin(r*3.14159265359);
    const double eddy=seed+t*(3.41+.88*std::cos(seed));
    const double x=116.06+13.79*r+.47*std::cos(seed)+.18*std::sin(eddy)+.86*curl;
    const double y=Jetty(lane)*(.04+.96*Ease(r))+.49*std::cos(seed*3.11)
        +.26*std::sin(eddy)+bend*.48*std::sin(seed+t);
    const double h=12.69-1.18*Ease(r*2.1)+.4*std::sin(seed)+.18*std::cos(eddy)+.53*bend;
    const double z=h+(lane==outlet?-3.68:1.85)*curl*curl;
    return {{x,y,z},(.294+.057*std::cos(seed*7.9))*fade,
            41.*std::sin(eddy)+26.*std::cos(seed),94.*seed+65.*t+38.*std::cos(eddy),
            24.*std::cos(eddy*.79)+27.*std::sin(eddy)+curl*(lane==outlet?-49.:38.)};
}
inline int Plate(Point p) {
    if (p.X<55.70 || p.X>58.02 || p.Z<9.9 || p.Z>10.36)return -1;
    for(int i=0;i<3;++i) if (std::abs(p.Y-(i-1)*2.58)<.95)return i;
    return -1;
}
inline bool OverEnd(Point p,int lane) {
    return p.X>=128.89 && p.X<139.1 && std::abs(p.Y-Jetty(lane))<3.15;
}
struct Journey {
    int Calm=-1,Order=0,Outlet=1;
    int Contact=-1,Progress=0;
    int Weave=0,HeldLine=-1;
    bool LadderDown=false;
    double Pull=0.,RunOut=0.;
    int LoadFor(int i) const { return Orders[Weave][i]; }
    Event CatchLine(int i,Point feet) {
        if(i<0 || i>2 || LadderDown || HeldLine>=0 || Pull>0.)return Event::Idle;
        HeldLine=i;
        RunOut=std::hypot(feet.X-33.21,feet.Y-1.39*(i-1));
        return Event::Grip;
    }
    Event LetGo() {
        if(HeldLine<0)return Event::Idle;
        HeldLine=-1;
        Pull=0.;
        return Event::ReturnLine;
    }
    Event Haul(Point p) {
        if (HeldLine<0)return Event::Idle;
        if (std::abs(p.Y)>3.2 || p.X>34.22 || p.Z<2.9)return LetGo();
        const double old=Pull;
        Pull=std::clamp((std::hypot(p.X-33.21,p.Y-(HeldLine-1)*1.39)-RunOut)/3.66,0.,1.);
        if(LoadFor(HeldLine)!=1) {
            if(old<.31 && Pull>=.31)return Event::Crate;
        } else if(Pull>=1.) {
            LadderDown=true;
            HeldLine=-1;
            Pull=0.;
            return Event::Tied;
        }
        return Event::Idle;
    }
    bool Saw=false,Heard=false,Across=false,Done=false;
    double Time=0.,Sight=0.,Listening=0.,Rotation=-1.,TurnTime=0.,Friction=0.;
    bool Swinging=false;
    double BreezeAt=-2.*GustLength;
    double GustAge() const {return Time-BreezeAt;}
    bool Drifting() const {return GustAge()>=0. && GustAge()<GustLength;}
    bool Stir() {
        if(!Across || Done || Drifting())return false;
        BreezeAt=Time;
        return true;
    }
    // The high byte of the bridge word carries age in 40 ms steps. Zero
    // always clears a previous gust, including on a reused late-join frame.
    unsigned GustSample() const {return Drifting()?1u+unsigned(GustAge()*25.):0u;}
    void ReceiveGust(unsigned value,double stamp) {
        BreezeAt=value && value<=200 ?stamp-.04*(value-1):Time-2.*GustLength;
    }
    int Mark(int index) const {return Orders[Order][index];}
    bool Docked() const {return !Swinging && Rotation==1.;}
    bool Aligned() const {return Swinging && std::abs(Rotation-1.)<.092;}
    Event Brake() {
        if(!Swinging)return Event::Idle;
        if(!Aligned()) {
            Friction=.53;
            return Event::TooSoon;
        }
        Swinging=false;
        Rotation=1.;
        return Event::Latched;
    }
    Event Listen(double dt,bool facing) {
        if (Heard)return Event::Idle;
        Listening=facing?Listening+dt:0.;
        if (Listening<.49)return Event::Idle;
        Heard=true;
        return Event::Water;
    }
    bool Freed() const {return Progress==3;}
    // Long vines hang down on the sheltered side. A low stance neutralises
    // most of the lateral load. The same signal drives the visual and sound.
    double Load(int Side) const {return (Side==Calm?.09:.99)*Strength(Time);}
    double Wind(Point feet,bool crouching) const {
        if (feet.X<15.95 || feet.X>30.15 || std::abs(std::abs(feet.Y)-18.)>1.83 || feet.Z>4.4)return 0.;
        int side=feet.Y>0.?1:-1;
        return side*Load(side)*(crouching?.17:1.31);
    }
    Event Observe(double dt,bool framed) {
        if (Saw)return Event::Idle;
        Sight=framed && Aperture(Time)>.58 ? Sight+dt:0.;
        if (Sight<.22)return Event::Idle;
        Saw=true;
        return Event::Sight;
    }
    Event StepOn(int now) {
        if (Freed() || now==Contact)return Event::Idle;
        Contact=now;
        if (now<0)return Event::Idle;
        if (now==Mark(Progress)) {
            ++Progress;
            return Freed()?Event::Released:Event::Step;
        }
        // Keep the first beat if the new note also starts the next phrase.
        Progress=now==Mark(0)?1:0;
        return Event::Slip;
    }
    Event Untie() {
        if (Rotation>=0.)return Event::Idle;
        if (!Freed())return Event::Look;
        Rotation=0.;
        Swinging=true;
        return Event::Turning;
    }
    void AdvanceBridge(double dt) {
        Time+=dt;
        if (Swinging) {
            const double drag=std::min(dt,Friction);
            Friction-=drag;
            TurnTime+=dt-drag*.71;
            // A damped turntable rocks past both sides of the recess. After
            // the first swing, the brake has a wider window on each return.
            const double amplitude=.19+.81*std::exp(-.081*TurnTime);
            Rotation=1.-amplitude*std::cos(TurnTime*.374);
        }
    }
    Event Landing(Point p,bool grounded) {
        if (!Across && Docked() && grounded && p.X>81.75 && p.Z>=9.9) {
            Across=true;
            return Event::Across;
        }
        if (!grounded && Across && p.Z<5.7 && OverEnd(p,Outlet)) {
            Done=true;
            return Event::Exit;
        }
        if (!grounded && (p.Z< -5.5 || (p.X>35.4 && p.Z<2.8)))return Event::Miss;
        return Event::Idle;
    }
    // A board is a mechanical contact. A second pair of boots arriving on
    // a depressed board, or somebody stepping off another one, is silent.
    unsigned Occupied=0;
    Event Footfall(unsigned boards) {
        const unsigned arrivals=boards&~Occupied;
        Occupied=boards;
        if(!arrivals || Freed())return Event::Idle;
        if(arrivals&(arrivals-1)) {Progress=0;return Event::Slip;}
        Contact=-1;
        return StepOn(arrivals==1?0:arrivals==2?1:2);
    }
    Event Tick(double dt,Point p,bool grounded) {
        if (Done)return Event::Idle;
        AdvanceBridge(dt);
        const auto e=Landing(p,grounded);
        if(e!=Event::Idle)return e;
        if(HeldLine>=0)return Haul(p);
        return StepOn(grounded?Plate(p):-1);
    }
};
}

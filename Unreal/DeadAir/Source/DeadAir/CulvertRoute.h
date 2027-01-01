#pragma once
#include <algorithm>
#include <array>
#include <cmath>

// Distances in centimetres, seconds from entering the level. The same
// piecewise curves place the props and decide whether a crossing is safe.
namespace DACulvert {
enum class Action { None, Test, KnockLeft, KnockRight, Wrench, Divert, Bypass, Ladder, Kick };
enum class Wave { Still, Wash, Bite, Gaze, Scald };
enum class Glare { Waiting, Peering, Closing, Listening, Leaving, Gone };
struct Visit {
    double X=0,Y=0,Feet=0,Pitch=0;
    bool Light=false,Visible=false,Running=false;
};
inline double Move(double from,double to,double step) {
    return from+std::clamp(to-from,-step,step);
}
inline double Ease(double value) {
    const double t=std::clamp(value,0.,1.);
    return t*t*(3.-2.*t);
}

struct Colony {
    // A continuous drain runs east-west. Rats can cross at the bridge,
    // but never cut across the solid corner between adjacent tunnels.
    static constexpr int Count=9;
    double Centre=0,Alarm=0,LastNoise=0,Lure=0,Sound=0,Distance=0;
    bool Running=false;
    static constexpr std::array<double,Count> Offsets{-131.,-36.,104., -192.,-11.,91., -101.,36.,162.};
    static constexpr std::array<double,Count> Tracks{2316.,2282.,2308.,2381.,2427.,2389.,2518.,2482.,2511.};
    double X(int i) const {return Centre+Offsets[i]+std::sin((i+1)*3.44+Distance*.007)*16.;}
    static double Y(int i) {return Tracks[i];}
    void Echo(int direction) {
        Lure=direction*961.;
        Sound=10.;
        Alarm=0.;
    }
    bool Nearby(const Visit& p) const {
        return std::abs(p.Y-2400.)<169. && std::abs(p.X)<1192.;
    }
    void Advance(double dt,const Visit* group,int count,double clock) {
        Sound=std::max(0.,Sound-dt);
        Alarm=std::max(0.,Alarm-dt);
        // A pipe knock overrides the whole pack. Otherwise follow the strongest
        // audible disturbance, remembering its source after the runner leaves.
        double best=1.;
        if (!Sound) for (int i=0;i<count;++i) {
            const auto& p=group[i];
            if (!Nearby(p)) continue;
            const double score=std::abs(p.X-Centre)/(p.Running?904.:p.Light?521.:316.);
            if (score<best || (score==best && best<1. && p.X<LastNoise)) {
                best=score; Alarm=1.65; LastNoise=std::clamp(p.X,-1040.,1040.);
            }
        }
        const double goal=Sound>0?Lure:Alarm>0?LastNoise:113.*std::sin(clock*.72);
        const double old=Centre;
        Centre=Move(Centre,goal,dt*((Sound>0||Alarm>0)?271.:81.));
        Distance+=std::abs(Centre-old);
        Running=std::abs(old-Centre)>dt*99.;
    }
    bool Bites(const Visit& p) const {
        if (Nearby(p) && p.Feet<41.) for (int i=0;i<Count;++i) {
            const double a=p.X-X(i),b=p.Y-Y(i);
            if (a*a+b*b<69.*69.) return true;
        }
        return false;
    }
};

struct Smile {
    // Wait around the corner at chainage 2630. Leave by the same route.
    Glare Mode=Glare::Waiting;
    double Along=2630.,Cover=0.,Duration=0.,LastSeen=0.,Travel=0.;
    double X() const {return std::min(2304.,Along);}
    double Y() const {return 4101.+std::max(0.,Along-2304.);}
    bool Warning() const {return Mode==Glare::Peering || Mode==Glare::Closing || Mode==Glare::Listening;}
    void Return() {Mode=Glare::Leaving;Duration=0.;}
    static bool Gallery(const Visit& p) {
        return std::abs(p.Y-4000.)<181 && p.X>-55 && p.X<2560;
    }
    static bool Hiding(const Visit& p) {return !p.Light && p.Pitch<=-27.;}
    static bool Exposed(const Visit& p) {return Gallery(p) && p.Visible && !Hiding(p);}
    // Everyone in the gallery has to lower their light. A teammate hiding
    // behind the wheel cannot send the visitor away for a visible runner.
    int Target(const Visit* group,int count) const {
        int chosen=-1;
        double best=1.e9;
        for(int i=0;i<count;++i) {
            const auto& p=group[i];
            if(!Gallery(p) || (Mode==Glare::Waiting && p.X<360.)) continue;
            const double score=std::abs(X()-p.X)+(Exposed(p)?0.:Hiding(p)?20000.:10000.);
            if(score<best || (score==best && p.X<group[chosen].X)) {chosen=i;best=score;}
        }
        return chosen;
    }
    void Advance(double dt,const Visit& p,bool open) {
        if (Mode==Glare::Gone) return;
        const bool gallery=Gallery(p);
        if (Mode==Glare::Waiting) {
            if (!open || !gallery || p.X<360.) return;
            Mode=Glare::Peering;
            Duration=0.;
        }
        Duration+=dt;
        const double initial=Along;
        if (Mode==Glare::Leaving) {
            Along=Move(Along,2700.,dt*539.);
            if (Along>=2700.) Mode=Glare::Gone;
        } else if (Mode==Glare::Peering && Along>2150.) {
            Along=Move(Along,2150.,dt*348.);
            Duration=0.;
        } else {
            const bool hiding=gallery && Hiding(p);
            Cover=hiding?Cover+dt:0.;
            if (Cover>=1.38) {Return();return;}
            const bool seen=gallery && p.Visible && !hiding;
            if (seen) LastSeen=std::clamp(p.X,-55.,2304.);
            if (Mode==Glare::Peering && Duration>1.68) {
                Mode=seen?Glare::Closing:Glare::Listening;Duration=0.;
            }
            if (Mode==Glare::Closing && !seen) {Mode=Glare::Listening;Duration=0.;}
            if (Mode==Glare::Listening && seen) {Mode=Glare::Closing;Duration=0.;}
            if (Mode==Glare::Closing || Mode==Glare::Listening) {
                Along=Move(Along,LastSeen,dt*(seen?(p.Light?527.:372.):204.));
                if (!seen && Duration>=4.) Return();
            }
        }
        Travel+=std::abs(initial-Along);
    }
    bool Reaches(const Visit& p) const {
        return Warning() && Along<=2150. && Exposed(p) &&
            std::abs(X()-p.X)<(Mode==Glare::Closing?139.:99.);
    }
};

// A discarded can travels down the east race. Use the same contact times for
// the sound, AI and rendered hull. The bottom pivot rolls around its centre.
struct RattleCan {
    static constexpr double Slip=.58, Bank=2.10, End=Slip+4.*Bank;
    static constexpr std::array<double,5> Beats{Slip,Slip+Bank,Slip+2.*Bank,Slip+3.*Bank,End};
    struct Hull {double X,Y,Z,Roll;};
    double Released=-1.;
    double Age(double now) const {return Released<0.?-1.:std::clamp(now-Released,0.,End);}
    static Hull At(double age) {
        if(age<=0.)return {2486.,5250.,1.,0.};
        constexpr double pi=3.141592653589793;
        const double t=std::clamp(age-Slip,0.,End-Slip);
        const double push=Ease(age/Slip);
        const double tilt=Ease((age-.085)/(Slip-.085));
        const double roll=tilt*(87.+std::sin(t*8.)*(3.+10.*std::exp(-t*3.)));
        // At full heel the pivot is 24.6 cm to the right of the centre.
        const double x=2486.-push*(86.+31.*std::cos(pi*t/Bank));
        const double u=t/(End-Slip);
        const double y=5250.+push*41.+1950.*u*(1.+.22*(1.-u));
        const double z=1.+tilt*(-6.+std::cos(6.*t)*1.24)+std::sin(tilt*pi)*2.;
        return {x+24.6*std::sin(pi*roll/180.),y,z,roll};
    }
    bool Start(double now) {
        if(Released>=0.)return false;
        Released=now;return true;
    }
    template<typename F> void Impacts(double from,double to,F apply)const {
        if(Released<0.)return;
        for(int i=0;i<int(Beats.size());++i) {
            const double beat=Released+Beats[i];
            if(from<beat && to>=beat)apply(i,At(Beats[i]));
        }
    }
};

struct Exposure {
    double Pull=0.,Bitten=0.,Heat=0.;
};

struct Route : Exposure {
    int Dry=1;
    double Clock=0.,Drift=-1.,Shift=0.,Clearance=0.,Bypass=0.;
    bool Loose=false,Diverted=false,Vented=false,Finished=false;
    int Anchor=0;
    RattleCan Tin;
    Colony Rats;
    Smile Teeth;
    bool Touch(Action action) {
        switch (action) {
        case Action::Test:Drift=0.;break;
        case Action::KnockLeft:case Action::KnockRight:Rats.Echo(action==Action::KnockLeft?-1:1);break;
        case Action::Wrench:if (Loose) return false;Loose=true;break;
        case Action::Divert:
            if (!Loose || Diverted) return false;
            Diverted=true; Anchor=std::max(Anchor,2); break;
        case Action::Bypass:if (Vented || Shift<1.) return false;Vented=true;break;
        case Action::Kick:return Shift>=1. && Teeth.Mode==Glare::Gone && Tin.Start(Clock);
        case Action::Ladder:
            if (Shift<1. || Teeth.Mode!=Glare::Gone || Finished) return false;
            Finished=true;break;
        default:return false;
        }
        return true;
    }
    double FloatX() const {return Dry*562.*Ease(Drift/3.2);}
    double Water(int leg) const {
        return -6.+79.*(leg==2?1.-Shift:leg==-2?Shift:leg==Dry?0.:1.)+1.3*std::sin(Clock*2.36+leg);
    }
    int Stream(const Visit& p) const {
        if (std::abs(std::abs(p.X)-1200.)<187. && p.Y>=1000. && p.Y<=2200.)return p.X>0?1:-1;
        if (std::abs(p.Y-4000.)<187. && p.X>=200. && p.X<=1800.)return 2;
        if (std::abs(p.X+2000.)<187. && p.Y>=4200. && p.Y<=5400.)return -2;
        return 0;
    }
    double Steam(int nozzle) const {
        // A short hiss, the full jet and its falling edge all share the
        // same clock as the plume. There is time to stop between the banks.
        const double t=std::fmod(Clock+6.9-nozzle*1.18,6.9);
        return (1.-Bypass)*Ease(t/.86)*Ease((3.24-t)/.56);
    }
    void Advance(double dt,const Visit* group,int count) {
        Clock+=dt;
        if (Drift>=0.) Drift+=dt;
        if (Diverted) {
            Clearance=std::min(1.,Clearance+dt*.67);
            Shift=std::min(1.,Shift+dt*.26);
        }
        if (Vented) Bypass=std::min(1.,Bypass+dt*.76);
        Rats.Advance(dt,group,count,Clock);
        const int focus=Teeth.Target(group,count);
        Teeth.Advance(dt,focus>=0?group[focus]:Visit{},Shift>=.80);
    }
    Wave Contact(double dt,const Visit& p,Exposure& body) {
        if (std::abs(p.X)<172. && p.Y>3010. && p.Y<3900.) Anchor=std::max(Anchor,1);
        if (Shift>=1. && std::abs(p.X-2400.)<181. && p.Y>4500.) Anchor=std::max(Anchor,3);
        if (Shift>=1. && std::abs(p.X-400.)<174. && p.Y>=7100.) Anchor=4;
        const int leg=Stream(p);
        const bool swept=leg && Water(leg)>35.;
        body.Pull=std::clamp(body.Pull+dt*(swept?1.:-2.1),0.,1.);
        if (body.Pull>=.86) return Wave::Wash;
        const bool bite=Rats.Bites(p);
        body.Bitten=std::clamp(body.Bitten+dt*(bite?1.:-1.2),0.,1.);
        if (body.Bitten>=.31) return Wave::Bite;
        if (Teeth.Reaches(p)) return Wave::Gaze;
        bool inSteam=false;
        for (int i=0;i<3;++i)
            inSteam|=std::abs(p.X-400.)<182. && std::abs(p.Y-7500.-360.*i)<92. && Steam(i)>.55;
        body.Heat=std::clamp(body.Heat+dt*(inSteam?1.:-.83),0.,1.);
        return body.Heat>=.275?Wave::Scald:Wave::Still;
    }
    Wave Step(double dt,const Visit& p) {
        Advance(dt,&p,1);
        return Contact(dt,p,*this);
    }
    void Retry() {
        Pull=Heat=Bitten=0.;
        if (Anchor<3) Teeth=Smile{};
        if (!Anchor) Rats=Colony{};
    }
};
} // namespace DACulvert

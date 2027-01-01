#pragma once
#include <algorithm>
#include <cmath>

// All distances are centimetres. The carrier, brake, pressure indicator and
// counterweight share one clock, including when the player walks out of sight.
namespace DAUtility {
enum class Key { None, West, East, Brake, Send, Recall, LeftDoor, RightDoor, Phone };
enum class Result { Ignore, Wrong, Vent, Locked, Rolling, Braking, Outbound, Inbound, Door, Finish };
inline double Ease(double t) {
    t=std::clamp(t,0.,1.);
    return t*t*(3.-2.*t);
}
inline double Approach(double a,double b,double d) {return a+std::clamp(b-a,-d,d);}
inline double Height(double x) {return 240.*std::clamp((5100.-x)/2800.,0.,1.);}
inline double Portal(int i) {return i?13640.:12120.;}
inline int Sign(int i) {return i?1:-1;}

struct Body {double X,Y,Z;};
struct Route {
    static constexpr double Start=2070.,End=6860.,Home=9420.,Far=15010.;
    double Clock=0.,Rattle=0.,Bleed=0.,Cart=Start,Speed=0.,Bridge=0.,Beacon=Home,Beam=0.;
    // The spring treadle feeds the test lamp at the far end instead of
    // the carrier. A dashpot keeps the contact closed after stepping off.
    static constexpr double PlateX=9756.,PlateY=2128.,TestX=14420.,TestY=2153.,TestZ=206.,Delay=5.2;
    double ReturnAt=-1.,Pedal=0.;
    bool Weighted=false;
    double Panels[2]={},Open[2]={};
    int Live=0,Office=1,Safe=0;
    bool Vented=false,Released=false,Sent=false,Outbound=false,Connected=false,Done=false;
    bool Docked() const {return Cart>=End;}
    bool Ready() const {return Bridge>=1.;}
    bool Diverted() const {return Weighted || Clock<ReturnAt;}
    bool Gliding() const {return !Diverted() && Beam>.02;}
    Body Bait() const {
        return Diverted()?Body{TestX,TestY,TestZ}:Gliding()?Body{Beacon,2000.,240.}:Body{};
    }
    static bool OnPlate(Body feet) {
        return std::abs(feet.X-PlateX)<=55. && std::abs(feet.Y-PlateY)<=40.
               && feet.Z>=-6. && feet.Z<=10.;
    }
    double Grade() const {
        return std::atan2(Height(Cart+72)-Height(Cart-72),144.);
    }
    double Dial(int side) const {
        if (side!=Live) return -51.+std::sin(Clock*1.4);
        return -54.+(1.-Bleed)*(92.+19.*std::sin(Clock*5.8)+7.*std::sin(Clock*17.4)+21.*Rattle);
    }
    Result Use(Key k) {
        if (Done)return Result::Ignore;
        switch(k) {
        case Key::West:case Key::East:
            if (Vented)return Result::Ignore;
            if ((k==Key::East?1:0)!=Live) {Rattle=1.;return Result::Wrong;}
            Vented=true;Rattle=0.;return Result::Vent;
        case Key::Brake:
            if (!Vented)return Result::Locked;
            if (Docked())return Result::Ignore;
            Released=!Released;
            return Released?Result::Rolling:Result::Braking;
        case Key::Send:case Key::Recall:
            if (!Ready())return Result::Locked;
            Outbound=!Sent || !Outbound; Sent=true;
            return Outbound?Result::Outbound:Result::Inbound;
        case Key::LeftDoor:case Key::RightDoor: {
            const int i=k==Key::RightDoor?1:0;
            Open[i]=1.-Open[i];
            return Result::Door;
        }
        case Key::Phone:
            if (!Ready() || !Connected)return Result::Locked;
            Done=true;return Result::Finish;
        default:return Result::Ignore;
        }
    }
    void Step(double dt,double x,double y,double z,bool obstruction=false) {
        const Body Solo{x,y,z};
        Advance(dt,&Solo,1,obstruction);
    }
    void Advance(double dt,const Body* team,int count,bool obstruction=false) {
        Clock+=dt;
        Rattle=std::max(0.,Rattle-dt*.52);
        if (Vented)Bleed=std::min(1.,Bleed+dt*.95);
        if (!Docked()) {
            // Stop before the bumper reaches a body in the track. The
            // pressure plate works in both directions and restarts on clear.
            bool ahead=false;
            for(int j=0;j<count;++j) {
                const auto& p=team[j];
                if(p.X>Cart+42 && p.X<Cart+164.+Speed*dt && std::abs(p.Y-20.)<114. && p.Z<Height(Cart)+205.) {
                    ahead=true;
                    break;
                }
            }
            if (ahead || obstruction)Speed=0.;
            else {
                const double limit=std::min(262.,std::sqrt(2.*191.*(End-Cart)));
                Speed=Approach(Speed,Released?limit:0.,dt*(Released?207.:493.));
                Cart=std::min(End,Cart+dt*Speed);
                if (Docked()) {Speed=0.;Released=false;}
            }
        }
        if (Docked())Bridge=std::min(1.,Bridge+dt*.47);
        const bool wasWeighted=Weighted;
        Weighted=false;
        if(Ready())for(int j=0;j<count;++j)if(OnPlate(team[j])){Weighted=true;break;}
        if(Weighted)ReturnAt=Clock+Delay;
        else if(wasWeighted)ReturnAt=Clock-dt+Delay;
        Pedal=Approach(Pedal,Weighted?1.:0.,dt*(Weighted?8.:3.));
        // Split the one frame crossing the release, including long frames.
        const double powered=Weighted?0.:std::clamp(Clock-ReturnAt,0.,dt);
        if (Sent && powered>0.) {
            const double dest=Outbound?Far:Home;
            Beacon=Approach(Beacon,dest,powered*365.);
            // Passing the collector above the office window closes a latching
            // relay. Recalling the lamp then leaves the exchange powered.
            if (Beacon>=Portal(Office)-337.) Connected=true;
            Beam=Approach(Beam,std::abs(Beacon-dest)>.01?1.:0.,powered*1.35);
        } else Beam=Approach(Beam,0.,dt*8.);
        for(int i=0;i<2;++i) {
            for(int j=0;j<count && Panels[i]>0. && !Open[i];++j)
                if(std::abs(team[j].X-Portal(i))<137. && std::abs(team[j].Y-(2000+Sign(i)*249))<69.)
                    Open[i]=1.;
            Panels[i]=Approach(Panels[i],Open[i],dt*1.32);
        }
        for(int j=0;j<count;++j) {
            const auto& p=team[j];
            if (Vented && p.X>1590. && p.X<7050.)Safe=std::max(Safe,1);
            if (Ready() && p.X>8190. && p.Y<1390.)Safe=std::max(Safe,2);
            if (Ready() && p.X>8840. && p.Y>1550.)Safe=3;
        }
    }
    // A stopped cart can be left on the slope. The entrance pull-cord
    // lets the player release it again without returning to the rail bed.
    void Retry() {
        ReturnAt=-1.;Pedal=0.;Weighted=false;
        if (Safe<=1 && Vented && Cart>Start && !Docked()) Released=true;
        if (Safe>=2 && Sent) {Outbound=false;}
    }
};

// Smilers are attracted by an exposed lamp and by a runner. With the lamp
// off the player can face the eyes and back away without being followed.
struct Regard {
    double Backing=0.,Quiet=0.;
    bool Calm(double dt,bool seen,bool lit,double dot,double pace,double gap) {
        // Allow idle sway and sideways corrections. Walking into a stationary
        // Smiler must not pin it in place or count as an escape.
        const bool slow=seen && !lit && dot>.925 && pace<323. && gap>=-std::max(.08,28.*dt);
        if (!slow) {Backing=0.;Quiet=0.;return false;}
        Quiet+=dt;
        Backing=std::max(0.,Backing+gap);
        return true;
    }
    bool Released() const {return Quiet>1.32 && Backing>128.;}
};
}

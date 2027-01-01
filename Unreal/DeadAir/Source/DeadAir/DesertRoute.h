#pragma once
#include <cmath>
#include <algorithm>

namespace DAErg {
enum class Step { Camp, Survey, Court, Rope, Signal, Stars, Door, Pass, End };
enum class Thing { None, Bottle, Chart, Bearing, Draw, Pour, Drain, Refill, Channel, Line, Peg, Scope, Beacon, Catch, Splash, Soak };
enum class Reply { None, Hint, Kit, Compass, Measure, Balanced, Both, Short, Tide, Rig, Loose, Rising, Focus,
    Away, Wrong, Found, Open, Full, Dry, Scatter, Soaked, Saturated, Dust, Shelter, Recover, Heat, Cold, Exit };
struct Point {double X=0.,Y=0.;};
struct Use { Thing Id=Thing::None; int N=0; Point Ground{}; };
constexpr int PatchCount=3;
constexpr double WetRadius=146.;
struct Patch {Point Centre; double Until=0.;};
inline bool Within(Point p,double x,double y,double r) {return (p.X-x)*(p.X-x)+(p.Y-y)*(p.Y-y)<r*r;}
inline double Blend(double t,double lo,double hi) {
    t=std::clamp((t-lo)/(hi-lo),0.,1.);
    return t*t*(3.-2.*t);
}
struct Weather {double Sun,Moon,Storm,Wind,Temperature;};
inline Weather Sky(double time,double pushed=0.) {
    const double t=std::fmod(time,315.);
    const double day=Blend(t,42,65)*(1.-Blend(t,137,168));
    const double night=Blend(t,146,182)*(1.-Blend(t,276,315));
    const double b=std::fmod(time+37.,109.);
    const double storm=std::max(pushed,Blend(b,66,77)*(1.-Blend(b,97,109)));
    return {day,night,storm,.52+.48*std::sin(time*1.53),35.+35.*day-65.*night};
}
inline bool Refuge(Point p) {
    // The waterline and occupied shelters, not every stone in the basin.
    return Within(p,450,0,785) || Within(p,4640,-3870,938) ||
        Within(p,6600,-2600,477) || Within(p,5400,500,415) ||
        Within(p,9300,2300,550) || Within(p,11300,-400,430) ||
        Within(p,13285,-1100,471) || (p.X>15200 && std::abs(p.Y+900)<535);
}
inline bool Sees(double dot,double distance,bool clear,bool safe) {
    return clear && !safe && distance<3970. && dot>.17;
}

struct Walker {
    int Water=0;
    bool Viewing=false,Warned=false;
    double Heat=0.,Grace=0.;
};
struct Survey : Walker {
    Step At=Step::Camp;
    int Key=0,Star=0,Large=0,Small=0;
    bool Measured=false,Aligned=false,InStorm=false;
    double Time=0.,Bolt=0.,Float=0.,Flag=0.,Plume=0.,Rock=0.;
    Patch Pool[PatchCount]{};
    // Only the spirits avoid the damp ground. Test the whole segment so
    // the graph and the last movement substep agree even on a tangent.
    bool Blocked(Point a,Point b) const {
        for(const auto& patch:Pool) {
            if (patch.Until<=Time)continue;
            const auto p=patch.Centre;
            const double x=a.X-p.X,y=a.Y-p.Y,dx=b.X-a.X,dy=b.Y-a.Y;
            const double dot=x*dx+y*dy;
            if (x*x+y*y<WetRadius*WetRadius && dot>=0. && dx*dx+dy*dy>0.)continue;
            const double t=std::clamp(-dot/std::max(.00001,dx*dx+dy*dy),0.,1.);
            if(Within({a.X+t*dx,a.Y+t*dy},p.X,p.Y,WetRadius))return true;
        }
        return false;
    }
    Weather Now() const {
        return Sky(Time,Blend(Plume,0.,6.)*(1.-Blend(Plume,26.,33.)));
    }
    bool Looking(Point p) const {return Within(p,13390,-1120,310);}
    int Checkpoint() const {return At>=Step::Door?3:At>=Step::Signal?2:Measured?1:0;}
    Reply Act(Use item,Point p={}) {return Operate(item,p,*this);}
    Reply Operate(Use item,Point p,Walker& actor) {
        using D=Thing;
        using R=Reply;
        if (At==Step::End) return R::None;
        const int n=item.N;
        switch(item.Id) {
        case D::Chart:return R::Hint;
        case D::Bottle:
            if (At!=Step::Camp)return R::None;
            At=Step::Survey;actor.Water=3;return R::Kit;
        case D::Refill:
            if (At==Step::Camp)return R::Hint;
            actor.Water=3;actor.Heat=0.;return R::Full;
        case D::Bearing:
            if (At!=Step::Survey)return R::Hint;
            Aligned=true;
            if (!Measured)return R::Compass;
            At=Step::Court;return R::Both;
        case D::Draw:case D::Pour:case D::Drain: {
            if (At!=Step::Survey || Measured)return R::Hint;
            if (item.Id==D::Draw)Large=5;
            if (item.Id==D::Drain)Small=0;
            if (item.Id==D::Pour) {
                const int amount=std::min(3-Small,Large);
                Large-=amount;Small+=amount;
            }
            if (Large!=4)return R::Measure;
            Measured=true;actor.Water=3;
            if (!Aligned)return R::Balanced;
            At=Step::Court;return R::Both;
        }
        case D::Channel:
            if (At!=Step::Court)return R::Hint;
            if (n!=Key)return R::Short;
            At=Step::Rope;return R::Tide;
        case D::Line:
            if (At!=Step::Rope || Float<.82)return R::Hint;
            At=Step::Signal;return R::Rig;
        case D::Peg:
            if (At!=Step::Signal)return R::Hint;
            if (Now().Wind<.56)return R::Loose;
            At=Step::Stars;Plume=33.;return R::Rising;
        case D::Scope:
            if (At!=Step::Stars || !Looking(p))return R::Hint;
            actor.Viewing=!actor.Viewing;return actor.Viewing?R::Focus:R::Away;
        case D::Beacon:
            if (At!=Step::Stars || !actor.Viewing || !Looking(p))return R::None;
            if (Star!=n)return R::Wrong;
            actor.Viewing=false;At=Step::Door;return R::Found;
        case D::Catch:
            if (At!=Step::Door)return R::Hint;
            At=Step::Pass;return R::Open;
        case D::Soak: {
            if(!InStorm || At==Step::Camp || !Within(p,item.Ground.X,item.Ground.Y,248.))return R::None;
            if(!actor.Water)return R::Dry;
            Patch* free=nullptr;
            for(auto& patch:Pool) {
                if(patch.Until<=Time) {if(!free)free=&patch;}
                else if(Within(item.Ground,patch.Centre.X,patch.Centre.Y,93.))return R::Saturated;
            }
            if(!free)return R::Saturated;
            --actor.Water;
            const auto weather=Now();
            *free={item.Ground,Time+9.-2.*weather.Sun+3.*weather.Moon};
            return R::Soaked;
        }
        case D::Splash:
            if (!actor.Water)return R::Dry;
            --actor.Water;return R::Scatter;
        default:return R::None;
        }
    }
    Reply Advance(double dt,Point p,bool shade=false) {
        const auto weather=AdvanceSky(dt);
        const auto personal=Expose(dt,p,shade,*this);
        return personal==Reply::None?weather:personal;
    }
    Reply AdvanceSky(double dt) {
        using R=Reply;
        if (At==Step::End || dt<=0.)return R::None;
        Time+=dt;
        Plume=std::max(0.,Plume-dt);
        if (At>=Step::Rope)Float=std::min(1.,Float+dt*.84);
        if (At>=Step::Stars)Flag=std::min(1.,Flag+dt*.65);
        if (Measured)Rock=std::min(1.,Rock+dt*.64);
        if (At==Step::Pass) {
            Bolt=std::min(1.,Bolt+dt*.61);
        }
        const bool sandy=Now().Storm>.19 && At!=Step::Camp;
        const bool arriving=sandy && !InStorm;
        InStorm=sandy;
        return arriving?R::Dust:R::None;
    }
    Reply Expose(double dt,Point p,bool shade,Walker& who) {
        using R=Reply;
        if (At==Step::End || dt<=0.)return R::None;
        who.Grace=std::max(0.,who.Grace-dt);
        if (At==Step::Pass && Bolt==1. && p.X>=16600 && std::abs(p.Y+900)<210.) {At=Step::End;return R::Exit;}
        if (who.Viewing && (!Looking(p) || At!=Step::Stars)) {who.Viewing=false;return R::Away;}
        const auto air=Now();
        const bool safe=Refuge(p) || who.Grace>0. || At==Step::Camp;
        who.Heat=std::clamp(who.Heat+dt*(safe?-.29:air.Storm*.014+air.Sun*(shade?-.072:.024)
            +air.Moon*.021-(1.-air.Sun-air.Moon)*.022),0.,1.);
        if (who.Heat>=1.)return air.Moon>.48?R::Cold:R::Heat;
        if (who.Warned && who.Heat<.20) {who.Warned=false;return R::Recover;}
        if (!who.Warned && who.Heat>=.58) {who.Warned=true;return R::Shelter;}
        return R::None;
    }
    void Recover() {
        Heat=0.;Warned=false;Grace=7.;Viewing=false;Water=std::max(Water,2);
    }
};
}

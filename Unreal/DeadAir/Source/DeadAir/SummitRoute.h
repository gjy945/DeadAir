#pragma once
#include <algorithm>
#include <cmath>

// Survey coordinates in metres. +X runs uphill. Heights are feet above
// the local datum, not the position of the character's capsule centre.
namespace DASummit {
struct Point { double X=0.,Y=0.; };
constexpr Point Cache[3]={{23.,-14.},{37.,1.},{40.,-19.}};
constexpr Point Crag[2]={{91.,-15.},{94.,6.}};
constexpr Point Tent{129.,13.};
constexpr double Deck=16.2,BridgeX=65.,BridgeY=8.,Lip=7.68;
inline double Distance(Point a,Point b) {return std::hypot(a.X-b.X,a.Y-b.Y);}
inline double Ease(double t) {t=std::clamp(t,0.,1.);return t*t*(3.-2.*t);}
inline int Phase(double t) {
    return (t>=600.)+(t>=1200.)+(t>=1800.)+(t>=3600.)+(t>=7200.);
}
inline int Temperature(double t) {
    constexpr int Degrees[]={-9,-24,-35,-46,-64,-88};
    return Degrees[Phase(t)];
}
inline double Gust(double t) {return .5+.32*std::sin(.71*t)+.18*std::cos(1.39*t);}
inline double PlankHeight(double x) {
    const double u=std::min(1.,std::abs(x-BridgeX)/Lip);
    return Deck-1.04*(1.-u*u);
}
inline bool OnBridge(Point p) {return std::abs(p.X-BridgeX)<Lip && std::abs(p.Y-BridgeY)<1.03;}
inline bool Brace(Point p,bool low) {
    return low && std::abs(p.Y-BridgeY)<2.6 && std::abs(std::abs(p.X-BridgeX)-9.45)<1.54;
}
inline bool Lee(Point p) {
    for (Point rock:Crag) {
        const auto dx=rock.X-p.X;
        if (dx>1.3 && dx<8.8 && std::abs(rock.Y-p.Y)<2.46-.094*dx)return true;
    }
    return false;
}
inline double Front(double age) {return 129.-6.4*std::max(0.,age-1.25);}
inline double Gap(double t,int lane) {
    // Both lanes can be seen from the approach. Four seconds of travel
    // plus a pause for a slow walker before the next advance.
    const double u=std::fmod(t+lane*7.5,15.);
    return 3.7*Ease((u-.2)/1.55)*(1.-Ease((u-7.1)/1.7));
}
inline double LaneY(int lane) {return lane?-3.8:-12.2;}
inline bool InIce(Point p) {return p.X>=151. && p.X<=165.;}
inline bool Crushed(Point p,double time,double propWidth=0.) {
    if (!InIce(p))return false;
    const int lane=p.Y>-8.;
    return std::abs(p.Y-LaneY(lane))+.31>.5*std::max(Gap(time,lane),propWidth);
}
enum class Stage { Camp, Search, Rig, Crossing, Release, Slide, CampTwo, Glacier, Relay, Escape, End };
enum class Item { Nothing, Receiver, Drift, Anchor, Lanyard, Tag, Down, Up, Dish, Send, Spreader };
enum class Event { None, Hint, Picked, Rock, Buckle, Weak, Tied, Unclipped, Arrested, Across, Rumble,
    Buried, Clear, Bark, Frozen, Read, Squeezed, Ridge, Breath, Air, Tuning, Aim, Lost, Static, Reply, Exit, Fall, Attack, TooNarrow, Propped };
struct Use {Item Id=Item::Nothing;int N=0;};
struct Walker {
    Point Feet;
    double Height=0.;
    bool Running=false,Airborne=false,Low=false,Braced=false;
    // The lee test is confirmed against the actual uphill rock in-game.
    bool Occluded=false;
};
struct Rescue {
    Stage At=Stage::Camp;
    int Pocket=0,GoodAnchor=0,Channel=140,Dial=144,Azimuth=0;
    bool Occupied=false,Disturbed=false,Aiming=false,ShortBreath=false;
    double Time=0.,SlideAge=0.,HoundAge=0.,Arrest=0.,Hypoxia=0.,DishYaw=0.,Grace=0.;
    bool MissedCard=false,MissedCall=false;
    // A paired rescue jack has one charge. Clamp only an already open slot.
    // The last two seconds bleed down smoothly even if the weather changes.
    int ProppedLane=-1;
    double BleedAt=0.;
    double Stay(int lane)const {
        return ProppedLane==lane?2.32*Ease((BleedAt-Time)*.5):0.;
    }
    double Opening(int lane)const {return std::max(Gap(Time,lane),Stay(lane));}
    bool Pinched(Point p)const {return Crushed(p,Time,Stay(p.Y>-8.));}
    // The old alpine state uses bits 0..20. Zero remaining time still
    // identifies a spent jack for a climber joining late.
    unsigned StayBits()const {
        const unsigned ticks=unsigned(std::ceil(std::clamp(BleedAt-Time,0.,10.)*40.));
        return (unsigned(ProppedLane+1)<<21)|(ticks<<23);
    }
    void ReadStay(unsigned bits,double stamp) {
        ProppedLane=int((bits>>21)&3)-1;
        BleedAt=stamp+double(bits>>23)*.025;
    }
    bool HoundAwake() const {return Occupied && Disturbed && HoundAge<15.;}
    int Checkpoint() const {return At>=Stage::Relay?4:At>=Stage::CampTwo?3:At>=Stage::Release?2:At>=Stage::Rig?1:0;}
    double Signal(Point p) const {
        if (At!=Stage::Search)return 0.;
        const double d=Distance(p,Cache[Pocket]);
        return 1./(1.+d*d/105.);
    }
    double Reception() const {
        const double bearing=std::abs(std::remainder(DishYaw-Azimuth,360.));
        return (1.-Ease(bearing/46.))/(1.+3.*std::abs(Channel-Dial));
    }
    Event Act(Use in) {
        using I=Item;using S=Stage;using E=Event;
        if (At==S::End)return E::None;
        switch(in.Id) {
        case I::Receiver:
            if (At!=S::Camp)return E::None;
            At=S::Search;return E::Picked;
        case I::Drift:
            if (At!=S::Search)return E::Hint;
            if (in.N!=Pocket)return E::Rock;
            At=S::Rig;return E::Buckle;
        case I::Anchor:
            if (At!=S::Rig)return E::Hint;
            if (in.N!=GoodAnchor)return E::Weak;
            At=S::Crossing;return E::Tied;
        case I::Lanyard:
            if (At!=S::Release)return E::None;
            At=S::Slide;SlideAge=0.;return E::Rumble;
        case I::Tag:
            if (At<S::CampTwo)return E::Hint;
            if (At==S::CampTwo)At=S::Glacier;
            return E::Read;
        case I::Spreader:
            if(At!=S::Glacier || ProppedLane!=-1 || in.N<0 || in.N>1)return E::None;
            if(Gap(Time,in.N)<2.32)return E::TooNarrow;
            ProppedLane=in.N;BleedAt=Time+10.;
            return E::Propped;
        case I::Down:case I::Up:
            if (At!=S::Relay)return E::Hint;
            Dial=140+((Dial-140+(in.Id==I::Up?1:8))%9);return E::Tuning;
        case I::Dish:
            if (At!=S::Relay)return E::Hint;
            Aiming=!Aiming;return Aiming?E::Aim:E::Lost;
        case I::Send:
            if (At!=S::Relay)return E::Hint;
            if (Dial!=Channel || Reception()<.90)return E::Static;
            At=S::Escape;Aiming=false;return E::Reply;
        default:return E::None;
        }
    }
    // Advance one front, then test every walker against the same swept
    // interval. Finish the slide only after the last person has been tested.
    bool Weather(double dt) {
        Time+=dt;
        Grace=std::max(0.,Grace-dt);
        if(At==Stage::Slide)SlideAge+=dt;
        const bool dog=HoundAwake();
        if(dog)HoundAge=std::min(15.,HoundAge+dt);
        return dog && !HoundAwake();
    }
    bool Settle() {
        if(At!=Stage::Slide || SlideAge<11.4)return false;
        At=Stage::CampTwo;
        return true;
    }
    Event Advance(double dt,const Walker& w) {
        if(At==Stage::End || dt<=0.)return Event::None;
        const bool frozen=Weather(dt);
        const auto hit=Assess(dt,w,*this);
        if(hit!=Event::None)return hit;
        return Settle()?Event::Clear:frozen?Event::Frozen:Event::None;
    }
    Event Assess(double dt,const Walker& w,Rescue& person) {
        using S=Stage;using E=Event;
        const auto p=w.Feet;
        person.Arrest=std::max(0.,person.Arrest-dt);
        const bool on=OnBridge(p);
        // A climber can also slip below a landing or off the cloud pier.
        if ((std::abs(p.X-BridgeX)<Lip+1.6 && w.Height<Deck-5.) ||
            (p.X>221. && w.Height<44.) || w.Height<-8.)return E::Fall;
        if (on && At<S::Crossing)return E::Unclipped;
        if (on && !w.Braced && (w.Running || w.Airborne) && Gust(Time)>.43 && person.Arrest<=0.) {
            person.Arrest=1.4;return E::Arrested;
        }
        if (At==S::Crossing && p.X>BridgeX+Lip && std::abs(p.Y-BridgeY)<2.8 && !w.Airborne) {
            At=S::Release;return E::Across;
        }
        if (At==S::Slide) {
            // Sweep the whole interval. A long frame cannot skip the front.
            const double before=Front(SlideAge-dt);
            if (p.X>76. && p.X<122. && p.Y>-27. && p.Y<20. && p.X>=Front(SlideAge)
                && p.X<=before+10. && !(Lee(p) && w.Occluded))return E::Buried;
        }
        if (Pinched(p))return E::Squeezed;
        if (At==S::Glacier && p.X>165. && p.X<171. && std::abs(p.Y+8.)<7.8) {
            At=S::Relay;return E::Ridge;
        }
        if (At==S::Escape && p.X>=232. && std::abs(p.Y)<2.6) {At=S::End;return E::Exit;}
        if (At>=S::CampTwo && !Disturbed && !w.Low && Grace<=0. && Distance(p,Tent)<10.) {
            Disturbed=true;
            if (Occupied)return E::Bark;
        }
        person.Hypoxia=std::clamp(person.Hypoxia+dt*((p.X>134. && w.Running)?(.052+.003*Phase(Time)):-.114),0.,1.);
        if (person.Hypoxia>.7 && !person.ShortBreath) {person.ShortBreath=true;return E::Breath;}
        if (person.Hypoxia<.23 && person.ShortBreath) {person.ShortBreath=false;return E::Air;}
        return E::None;
    }
    void Recover() {
        if (At==Stage::Slide) {At=Stage::Release;SlideAge=0.;}
        if (HoundAwake())HoundAge=15.;
        if(At==Stage::Glacier){ProppedLane=-1;BleedAt=0.;}
        Grace=5.;Arrest=Hypoxia=0.;Aiming=ShortBreath=false;
    }
};
}

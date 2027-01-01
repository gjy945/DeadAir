#pragma once
#include <algorithm>
#include <cmath>

// Level 188. Centimetres and seconds. The photograph is evidence of the
// initial blind heights. Only an unobserved pane can change afterwards.
namespace DACourt {
enum class Event { None,Camera,Negative,Missed,Spare,Line,DeadLine,Before,Clock,WrongTime,
                   Wheel,Park,Lamps,LightLeak,Develop,Swap,WrongPane,Opened,Exit,Knock,Retreat,Grab };
enum class View { Walk,Clock,Compare };
struct Door {
    bool Open=false;
    int Direction=1;
    double Angle=0;
    void Push(bool fromLobby) {
        if(Angle<.001)Direction=fromLobby?1:-1;
        Open=!Open;
    }
    void Advance(double dt,bool blocked) {
        if(!Open && blocked && Angle>.01)Open=true;
        Angle=std::clamp(Angle+(Open?dt:-dt)*1.53,0.,1.);
    }
};
inline double Ease(double t){t=std::clamp(t,0.,1.);return t*t*(3.-2.*t);}
inline int Sector(double right,double up) {
    if(std::hypot(right,up)<25.)return -1;
    return (int(std::round(std::atan2(right,up)*6./3.141592653589793))+12)%12;
}
struct Passage {
    int Phone=0,Hour=2,Flip=0,Lights=7,SetTo=0;
    bool Camera=false,Image=false,Called=false,Timed=false,Read=false,Printed=false;
    bool Changed=false,Solved=false,Done=false,Faded=false;
    double Time=0.,Dark=0.,Away=0.,Reveal=0.,Zoom=0.;
    double Bed=0.;
    bool Rolls=false,WheelsFree=false;
    Door Doors[2];
    View Mode=View::Walk;
    bool Entry() const {return Time<155.;}
    double BedX() const {return 1123.-2250.*Bed;}
    bool Rolling() const {return WheelsFree;}
    // The imported screen is 173.57 cm across and 176.15 cm high. Its
    // cloth is narrower than the feet. Check where the line between the
    // observer and the player actually crosses it, in either travel direction.
    bool BehindScreen(double x,double y,double z,double sourceX,double sourceY) const {
        if(y<=2352. || sourceY>=2352.)return false;
        const double t=(2352.-sourceY)/(y-sourceY);
        const double across=sourceX+t*(x-sourceX);
        const double height=1117.+t*(z-1117.);
        return std::abs(across-(BedX()-2.))<94. && height>931. && height<1089.;
    }
    double Drop(int i) const {
        const double initial[3]={.76,.58,.87};
        return initial[i]-(Changed && i==Flip?.50:0.);
    }
    Event Take() {
        if(Camera)return Event::None;
        Camera=true;
        return Event::Camera;
    }
    Event Picture(bool spare) {
        if(!Camera || Image || spare==Entry())return Event::None;
        Image=true;
        return spare?Event::Spare:Event::Negative;
    }
    Event Answer(int phone) {
        if(Called)return Event::None;
        if(!Image)return Event::Before;
        if(phone!=Phone)return Event::DeadLine;
        Called=true;
        return Event::Line;
    }
    Event SetClock(int hour) {
        if(Timed || hour<0 || hour>11)return Event::None;
        if(!Called)return Event::Before;
        SetTo=hour;
        Timed=hour==Hour;
        return Timed?Event::Clock:Event::WrongTime;
    }
    Event Brake() {
        if(WheelsFree) {
            WheelsFree=false;
            return Event::Park;
        }
        if(Bed<=0.)Rolls=true;
        if(Bed>=1.)Rolls=false;
        WheelsFree=true;
        return Event::Wheel;
    }
    Event Switch(int i) {
        if(i<0 || i>=3 || Printed)return Event::None;
        constexpr int lamps[]={3,7,6};
        Lights^=lamps[i];
        return Event::Lamps;
    }
    Event Immerse() {
        if(Printed)return Event::None;
        if(!Image || !Timed)return Event::Before;
        if(Lights!=0)return Event::LightLeak;
        Printed=true;
        Away=0.;
        return Event::Develop;
    }
    Event Pick(int i) {
        if(Mode!=View::Compare)return Event::None;
        auto result=CheckPrint(i);
        if(result==Event::Opened)Mode=View::Walk;
        return result;
    }
    Event CheckPrint(int i) {
        if(!Printed || !Changed || Solved || i<0 || i>2)return Event::None;
        if(i!=Flip)return Event::WrongPane;
        Solved=true;
        return Event::Opened;
    }
    Event Leave() {
        if(!Solved || Done || Reveal<.81)return Event::None;
        Done=true;
        return Event::Exit;
    }
    Event Advance(double dt,bool looking,bool obstruct0,bool obstruct1) {
        Time+=dt;
        Doors[0].Advance(dt,obstruct0); Doors[1].Advance(dt,obstruct1);
        if(WheelsFree && dt>0.) {
            Bed=std::clamp(Bed+(Rolls?1.:-1.)*dt/15.4,0.,1.);
            if(Bed==0. || Bed==1.)WheelsFree=false;
        }
        Dark=std::clamp(Dark+(Printed?dt:-dt)/1.65,0.,1.);
        Reveal=std::clamp(Reveal+(Solved?dt:-dt)*.68,0.,1.);
        Zoom=std::clamp(Zoom+(Mode==View::Clock?dt:-dt)*3.1,0.,1.);
        if(Printed && Dark>=1 && !Changed) {
            Away=looking?0.:Away+dt;
            if(Away>.54){Changed=true;return Event::Swap;}
        }
        if(!Faded && !Entry()) {
            Faded=true;
            if(!Image)return Event::Missed;
        }
        return Event::None;
    }
};

// Behind the transfer corridor the same figure crosses three panes on
// foot. It is dangerous only through an uncovered pane with a sightline.
struct Visitor {
    double X=874.,Reach=0.,Focus=0.,Shy=0.;
    bool Alarm=false;
    bool Aperture() const {
        return std::abs(X-600.*std::round(X/600.))<101. && std::abs(X)<702.;
    }
    Event Advance(double dt,double x,bool within,bool cover,bool facing,bool visible,double cart) {
        Move(dt,x,within,cover,cart);
        const auto result=Inspect(dt,x,within,cover,facing,visible);
        if(result==Event::Retreat || result==Event::Grab)Shy=result==Event::Retreat?2.68:3.8;
        return result;
    }
    void Move(double dt,double x,bool within,bool cover,double cart) {
        Shy=std::max(0.,Shy-dt);
        const double target=cover?cart:Shy>0.?(X<0.?-922.:922.):within?std::clamp(x,-860.,860.):874.;
        const double speed=cover?337.:Shy>0.?434.:within?311.:174.;
        X+=std::clamp(target-X,-speed*dt,speed*dt);
    }
    Event Inspect(double dt,double x,bool within,bool cover,bool facing,bool visible) {
        const bool danger=within && !cover && Shy<=0. && visible && Aperture() && std::abs(X-x)<214.;
        Focus=danger && facing?Focus+dt:0.;
        Reach=std::clamp(Reach+dt*(danger?(facing?.45:1.31):-2.34),0.,1.);
        if(Focus>=.37) {
            Reach=Focus=0.;Alarm=false;
            return Event::Retreat;
        }
        if(Reach>=1.) {
            Reach=Focus=0.;Alarm=false;
            return Event::Grab;
        }
        if(!danger)Alarm=false;
        if(!Alarm && danger){Alarm=true;return Event::Knock;}
        return Event::None;
    }
};
}

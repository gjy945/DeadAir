#pragma once
#include <algorithm>
#include <cmath>

// Level 8. Metres above/below the survey datum, seconds since the first landing.
namespace DAKarst {
enum class Ride { Free, Clipping, Descent, Leaving, Lifting };
enum class Event { None, Click, Long, Tie, Short, Grip, Dry, Foot, Lip, Line, Crack, Break,
                   Sink, Loose, Draw, Lock, Overflow, Braked, Fall, Sting, Taken, Alarm, End };
enum class Moth { Rest, Drawn, Dive, Search, Return };
inline double Spine(double X) {return -5.7+1.39*std::sin((X-72.)*.285);}
inline double Ease(double Alpha) {
    Alpha=std::clamp(Alpha,0.,1.);
    return Alpha*Alpha*(3.-2.*Alpha);
}
struct Passage {
    Ride Mode=Ride::Free;
    Moth Wing=Moth::Rest;
    int Pocket=1,Pin=0;
    bool Clip=false,Coil=false,Camp=false,Across=false,Heard=false,Broken=false,Done=false;
    bool Pinned=false,High=false,Moored=false;
    double Time=0.,Echo=0.,Slide=0.,Depth=0.,Offset=0.,Wet=0.,Strain=0.,Pitch=0.;
    double Tar=0.,Beacon=0.,Panic=0.,Pursuit=0.,Search=0.,Height=0.,Pump=0.;
    // A 3.657 m extension ladder can span the lost 2.81 m bay.
    // Slide is shared. No rider pays a movement or camera lock to launch it.
    double Ladder=0.;
    bool Placed() const {return Ladder>=1.;}
    bool PushLadder() {
        if(!Broken || Ladder>0. || Done)return false;
        Ladder=1./63.;
        return true;
    }
    unsigned RungCode()const {
        return Placed()?63u:unsigned(std::clamp(int(Ladder*63.),0,62));
    }
    void ReceiveRungs(unsigned Code,double Latency) {
        if(!Code || Code>=63){Ladder=Code?1.:0.;return;}
        Ladder=std::clamp(Code/63.+Latency/1.78,1./63.,.999);
    }
    bool Busy() const {return Mode!=Ride::Free;}
    bool Hunting() const {return Wing==Moth::Dive || Wing==Moth::Search;}
    bool Band() const {return Height>=7.05 && Height<=8.12;}
    bool OnBoards(double X,double Y) const {return X>72. && X<104. && std::abs(Y-5.4)<1.38;}
    bool Wash() const {
        return (Depth>11 && Depth<25 && Offset<.63) || (Depth>37 && Depth<53 && Offset>-.63);
    }
    // Camp, Across, Pin and every part of the harness are per climber.
    // Never multiply the bridge load, hoist speed or echoes by player count.
    void ReadWorld(const Passage& World) {
        Time=World.Time;Pocket=World.Pocket;Echo=World.Echo;Heard=World.Heard;
        Clip=World.Clip;Coil=World.Coil;Wing=World.Wing;Beacon=World.Beacon;
        Ladder=World.Ladder;Broken=World.Broken;Strain=World.Strain;Pitch=World.Pitch;
        Height=World.Height;Pump=World.Pump;Moored=World.Moored;Pinned=World.Pinned;
    }
    bool OnLine()const {return Busy() && Mode!=Ride::Lifting;}
    bool RunningLift()const {return Pump!=0. || (Pinned && !Moored);}
    static bool Aboard(double X,double Y,double Z) {
        return X>=122.48 && X<=129.48 && std::abs(Y)<=2.50 && Z>=-63.6 && Z<=-62.68;
    }
    Event Strike() {
        if (Busy() || Echo>0.)return Event::None;
        Echo=1.12;return Event::Click;
    }
    Event Attach(int Side) {
        if (Busy() || Camp)return Event::None;
        if (!Clip || !Coil)return Event::Short;
        Pin=Side;Slide=Depth=Wet=0.;Offset=Side*1.72;Mode=Ride::Clipping;
        return Event::Tie;
    }
    Event Send() {
        if (!Camp || Across || Busy() || Beacon>0.)return Event::None;
        Beacon=23.;Wing=Moth::Drawn;Pursuit=Search=0.;return Event::Line;
    }
    Event OperateLift() {
        if (Moored || Pinned || Pump<0.)return Event::None;
        if (Pump>0.) {
            if (Band()) {Pump=0.;Pinned=true;return Event::Lock;}
            Pump=-1.;return Event::Overflow;
        }
        Pump=1.;return Event::Draw;
    }
    Event Wheel() {
        if (!Across || OnLine())return Event::None;
        auto E=OperateLift();
        if (E==Event::Draw)Mode=Ride::Lifting;
        return E;
    }
    Event ClockStep(double Dt) {
        if(Ladder>0.)Ladder=std::min(1.,Ladder+Dt/1.78);
        Time+=Dt;Beacon=std::max(0.,Beacon-Dt);
        if (Echo>0.) {
            const double Then=Echo;
            Echo=std::max(0.,Echo-Dt);
            if (Then>.42 && Echo<=.42) {Heard=true;return Event::Long;}
        }
        return Event::None;
    }
    Event LineStep(double Dt,double Down,double Side) {
        if (Mode==Ride::Clipping || Mode==Ride::Leaving) {
            Slide=std::clamp(Slide+Dt*(Mode==Ride::Clipping?.68:-.68),0.,1.);
            if (Slide>=1.)Mode=Ride::Descent;
            if (Slide<=0.) {Mode=Ride::Free;return Event::Lip;}
        } else if (Mode==Ride::Descent) {
            Offset=std::clamp(Offset+Side*1.84*Dt,-2.42,2.42);
            Depth=std::clamp(Depth+Down*Dt*(Down>0.?2.32:1.56),0.,64.);
            if (Depth<=0. && Down<0.) {Mode=Ride::Leaving;return Event::None;}
            if (Depth>=64.) {Camp=true;Mode=Ride::Free;Wet=0.;return Event::Foot;}
            const double Previous=Wet;
            Wet=std::clamp(Wet+(Wash()?.31:-.64)*Dt,0.,1.);
            if (Wet>=1.)return Event::Fall;
            if (Wet>=.18 && Previous<.18)return Event::Grip;
            if (Wet==0. && Previous>0.)return Event::Dry;
        }
        return Event::None;
    }
    Event LiftStep(double Dt) {
        if (!RunningLift())return Event::None;
        if (Pinned) {
            Height+=std::clamp(7.6-Height,-Dt,Dt);
            if (std::abs(Height-7.6)<.001) {
                Height=7.6;Moored=true;return Event::Braked;
            }
        } else {
            Height=std::clamp(Height+Pump*Dt*(Pump>0.?.79:1.23),0.,8.49);
            if (Height>=8.49 && Pump>0.) {Pump=-1.;return Event::Overflow;}
            if (Height<=0. && Pump<0.)Pump=0.;
        }
        return Event::None;
    }
    Event Move(double Dt,double Down,double Side) {
        const auto Sound=ClockStep(Dt);
        if (Mode!=Ride::Lifting) {
            const auto Action=LineStep(Dt,Down,Side);
            return Action==Event::None?Sound:Action;
        }
        const auto Action=LiftStep(Dt);
        if (!RunningLift())Mode=Ride::Free;
        return Action==Event::None?Sound:Action;
    }
    Event BridgeStep(double Dt,bool Tremor) {
        const double Before=Strain;
        Strain=std::clamp(Strain+Dt*(Tremor?1.34:-.72),0.,1.);
        if (!Broken && Strain>=1.) {Broken=true;Pitch=Time;return Event::Break;}
        if (!Broken && Strain>=.3 && Before<.3)return Event::Crack;
        return Event::None;
    }
    Event Footing(double Dt,double X,double Y,double Z,bool Air) {
        if (Busy() || Done)return Event::None;
        if ((!Camp && Z< -2.) || Z< -65.4)return Event::Fall;
        if (!Camp)return Event::None;
        if (!Across && X>=107.) {Across=true;High=Y>0.;}
        if (Across && Moored && X>161 && Z> -57.)return Event::End;
        const bool Bog=X>73. && X<103. && Y<0 && !Air && std::abs(Y-Spine(X))>1.72;
        const double Prev=Tar;
        Tar=std::clamp(Tar+Dt*(Bog?.43:-.97),0.,1.);
        if (Tar>=1.)return Event::Taken;
        if (Tar>=.09 && Prev<.09)return Event::Sink;
        if (Tar==0. && Prev>0.)return Event::Loose;
        return Event::None;
    }
    Event Ground(double Dt,double X,double Y,double Z,bool Fast,bool Air) {
        const auto Result=Footing(Dt,X,Y,Z,Air);
        if (Result==Event::End)Done=true;
        if (Busy() || !Camp || Result!=Event::None)return Result;
        return BridgeStep(Dt,OnBoards(X,Y) && Fast && !Air);
    }
    // First reaction can be triggered by vibration, but homing and stings
    // need an unobstructed ray. A hidden player cannot update the last sighting.
    Event Track(double Dt,bool Sees,bool Noise,bool Light,double Range,double ToTrace,double ToNest) {
        const auto Old=Wing;
        Panic=std::max(0.,Panic-Dt);
        if (Sees && ((Range<2.55 && Beacon<=0.) || Noise || Light || Hunting())) {
            Wing=Moth::Dive;Search=4.1;Pursuit=1.15;
            if (Range<1.08)return Event::Sting;
        } else if (Wing==Moth::Dive && Pursuit>0.) {
            Pursuit=std::max(0.,Pursuit-Dt);
        } else if (Beacon>0.)Wing=Moth::Drawn;
        else if (Hunting()) {
            Wing=Moth::Search;
            Search=std::max(0.,Search-Dt*(ToTrace<1.8?1.:.36));
            if (Search<=0.)Wing=Moth::Return;
        } else if (Noise && !Sees && Panic<=0.) {
            Wing=Moth::Search;Search=3.8;Panic=8.;
        } else Wing=ToNest<.48?Moth::Rest:Moth::Return;
        if (Wing==Moth::Dive && Old!=Wing)return Event::Alarm;
        return Event::None;
    }
    void Reset() {
        const auto Old=*this;
        *this=Passage{};
        Pocket=Old.Pocket;Clip=Old.Clip;Coil=Old.Coil;Heard=Old.Heard;
        Camp=Old.Camp;Across=Old.Across;High=Old.High;Time=Old.Time;
        if (Across && Old.Moored) {Moored=Pinned=true;Height=7.6;}
    }
};
}

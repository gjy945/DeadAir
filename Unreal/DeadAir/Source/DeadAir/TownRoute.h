#pragma once

#include <algorithm>
#include <cmath>

namespace DATown {
enum class Device { None, Print, Piano, Tripod, Prism, Bell, Brake, ModelLeft, ModelRight, Crown, Curtain, Hide };
enum class Event { None, Locked, Photo, OffBeat, Wound, Cropped, Taken, Misaligned, Reflected,
                   Bait, Spotted, Stop, Wrong, Matched, Invited, Rise, Finish, Dark, Dawn, Still };
struct Route {
    double Time=0,Clock=0,Gate=0,Roundabout=0,Decoy=0,Scale=1.,Opening=0;
    int Bearing=0,Target=1;
    bool Right=false,Found=false,Music=false,Exposed=false,Bridge=false,Stopped=false,
         Set=false,Invited=false,Open=false,Finished=false;
    // A film cycle advances independently of the solar clock. The pedal
    // stays down twice as long on the fourth pulse.
    double Bar() const {return std::fmod(Time,3.5);}
    bool LongNote() const {return Bar()>=2.1 && Bar()<3.3;}
    bool Night() const {return Clock>=180 && Clock<233;}
    // A single magnesium bulb per night. The plate holds the current
    // frame without moving the doll or wiping its last sighting.
    static constexpr double Exposure=4.2;
    bool Fired=false;
    double Hold=0.;
    bool Mounted() const {return Exposed && Night() && !Fired && !Finished;}
    Event Fire(bool Clear) {
        if (!Mounted() || !Clear) return Event::None;
        Fired=true;Hold=Exposure;
        return Event::Still;
    }
    unsigned Plate() const {
        return !Fired?0:Hold<=0?1:1+unsigned(std::clamp(std::ceil(Hold*14./Exposure),1.,14.));
    }
    void ReadPlate(unsigned Code) {
        Fired=Code!=0;
        Hold=Code>1?(Code-1)*Exposure/14.:0.;
    }
    double Sun() const {return std::clamp(std::max((180.-Clock)/14.,(Clock-233.)/7.),0.,1.);}
    Event Use(Device D,bool InFrame=false,bool Watched=false) {
        if (Finished) return Event::None;
        switch(D) {
        case Device::Print:
            if (Found) return Event::None;
            Found=true;return Event::Photo;
        case Device::Piano:
            if (!Found) return Event::Locked;
            if (Music) return Event::None;
            if (!LongNote()) return Event::OffBeat;
            Music=true;return Event::Wound;
        case Device::Tripod:
            if (!Music) return Event::Locked;
            if (Exposed) return Event::None;
            if (!InFrame) return Event::Cropped;
            Exposed=true;
            // The missing frames are the last hours of daylight. The
            // player can stay out after dark or continue through a house.
            if (Clock<166) Clock=166;
            return Event::Taken;
        case Device::Prism:
            if (!Exposed) return Event::Locked;
            if (Bridge) return Event::None;
            Bearing=(Bearing+1)%4;
            if (Bearing!=Target) return Event::Misaligned;
            Bridge=true;return Event::Reflected;
        case Device::Bell:
            Decoy=14;return Event::Bait;
        case Device::Brake:
            if (!Bridge || Gate<1.) return Event::Locked;
            if (Stopped) return Event::None;
            if (Watched) return Event::Spotted;
            Stopped=true;return Event::Stop;
        case Device::ModelLeft:case Device::ModelRight:
            if (!Stopped) return Event::Locked;
            if (Set) return Event::None;
            if (Watched) return Event::Spotted;
            if ((D==Device::ModelRight)!=Right) {Decoy=0;return Event::Wrong;}
            Set=true;return Event::Matched;
        case Device::Crown:
            if (!Set) return Event::Locked;
            if (Invited) return Event::None;
            Invited=true;return Event::Invited;
        case Device::Curtain:
            if (Opening<1.) return Event::Locked;
            Finished=true;return Event::Finish;
        default:return Event::None;
        }
    }
    Event Tick(double Dt,bool Close=false,bool Facing=false) {
        if (!(Dt>0) || Finished) return Event::None;
        const bool WasDark=Night();
        Time+=Dt;
        Clock=std::fmod(Clock+Dt,240.);
        if (!Night() || Dt>=240.) ReadPlate(0);
        else Hold=std::max(0.,Hold-Dt);
        Decoy=std::max(0.,Decoy-Dt);
        if (Bridge) Gate=std::min(1.,Gate+.59*Dt);
        if (!Stopped) Roundabout=std::fmod(Roundabout+Dt*21.,360.);
        if (Invited && !Open && Close) {
            Scale=std::clamp(Scale+Dt*(Facing?.38:-.235),.13,2.45);
            if (Scale<=.13) {Open=true;return Event::Rise;}
        }
        if (Open) Opening=std::min(1.,Opening+.62*Dt);
        if (WasDark!=Night()) return Night()?Event::Dark:Event::Dawn;
        return Event::None;
    }
};
}

#pragma once
#include <cmath>

namespace DAPower {
enum class Device { None, Diesel, Selector, PhaseDial, Purge, Tie, Road };
enum class Feed { Off, Bridge, Fan };
enum class Event {
    None, Cold, Started, Fan, Bridge, WrongFeed, Miss, Synced, Vent, Draining,
    Isolated, NotReady, Raised, Locked, Complete, Shock, Grounded
};

// Signals, switch contacts, and the water hazard all use this clock. Input
// samples the lamps last presented to the player, even on a slow frame.
struct Route {
    Feed Source=Feed::Off;
    bool Matched=false, Bleeding=false, Connected=false, Finished=false;
    float Phase=0, Valve=0, Lift=0, Exposure=0;
    bool Left() const {return Source==Feed::Bridge && (Matched || Phase<1.64f);}
    bool Right() const {return Source==Feed::Bridge && (Matched || (Phase>=.78f && Phase<2.42f));}
    bool Live() const {return Source!=Feed::Fan && !Matched;}
    bool Ready() const {return Matched || Valve>=1;}
    bool Open() const {return Lift>=1;}

    Event Use(Device D) {
        if (Finished || D==Device::None) return Event::None;
        if (D==Device::Road) {
            if (!Open()) return Event::Locked;
            Finished=true;
            return Event::Complete;
        }
        if (Source==Feed::Off) {
            if (D!=Device::Diesel) return Event::Cold;
            Source=Feed::Bridge;
            return Event::Started;
        }
        if (D==Device::Tie) {
            if (Connected) return Event::None;
            if (!Ready()) return Bleeding?Event::Draining:Event::NotReady;
            Connected=true;
            return Event::Raised;
        }
        if (Ready()) return Event::Isolated;
        if (Bleeding) return Event::Draining;
        switch (D) {
        case Device::Selector:
            Phase=0;
            Source=Source==Feed::Fan ? Feed::Bridge : Feed::Fan;
            return Source==Feed::Fan?Event::Fan:Event::Bridge;
        case Device::PhaseDial:
            if (Source!=Feed::Bridge) return Event::WrongFeed;
            if (!Left() || !Right()) return Event::Miss;
            Matched=true;
            return Event::Synced;
        case Device::Purge:
            if (Source!=Feed::Fan) return Event::WrongFeed;
            Bleeding=true;
            return Event::Vent;
        default: return Event::None;
        }
    }

    Event Tick(float Dt,bool InWater) {
        if (Finished || !(Dt>0)) return Event::None;
        if (Source==Feed::Bridge && !Matched) Phase=std::fmod(Phase+Dt,3.2f);
        if (Bleeding && Valve<1) {Valve+=Dt/.86f; if (Valve>1) Valve=1;}
        if (Connected && Lift<1) {Lift+=Dt/2.35f; if (Lift>1) Lift=1;}
        if (!Live() || !InWater) {Exposure=0; return Event::None;}
        const float Previous=Exposure;
        Exposure+=Dt;
        if (Exposure>=.85f) return Event::Grounded;
        return Previous==0?Event::Shock:Event::None;
    }
};
}

#pragma once
#include <algorithm>
#include <cmath>

namespace DAPower {
enum class Device { None, Diesel, Selector, PhaseDial, Purge, Tie, Road,
                    BranchOne, BranchTwo, BranchThree, CraneWest, CraneEast };
enum class Feed { Off, Bridge, Fan };
enum class Event {
    None, Cold, Started, Fan, Bridge, WrongFeed, Miss, Synced, Vent, Draining,
    Isolated, NotReady, Raised, Locked, Complete, Shock, Grounded,
    Test, FindFault, Flashover, Resetting, Unlatched, SendCrane, Moving, Parked
};

constexpr auto Branch(int Index) {return static_cast<Device>(int(Device::BranchOne)+Index);}
constexpr float RunSeconds=6.4f;
constexpr float VentSeconds=2.45f;
constexpr float LidSeconds=.55f;

// The diesel initially supplies only the trip circuit and crane. Disconnecting
// the faulty feeder energizes the bridge. The submerged fan cable has its own
// source until the fan takes the load or the phases are locked together.
struct Route {
    Feed Source=Feed::Off;
    bool Matched=false, Bleeding=false, Connected=false, Finished=false;
    bool Primed=false, Unlatched=false;
    int Fault=1,Rejected=-1,Direction=0;
    float Phase=0, Valve=0, Lift=0, Exposure=0, Reset=0, Lid=0, Crab=0;
    bool Left() const {return Source==Feed::Bridge && (Matched || Phase<1.64f);}
    bool Right() const {return Source==Feed::Bridge && (Matched || (Phase>=.78f && Phase<2.42f));}
    bool Live() const {return Source!=Feed::Fan && !Matched;}
    bool Ready() const {return Matched || Valve>=1;}
    bool Open() const {return Lift>=1;}
    bool Isolated() const {return Source!=Feed::Off;}
    bool Short(int Wire) const {return !Isolated() && Fault==Wire;}
    float CraneX() const {return 1570.f+2815.f*Crab*Crab*(3-2*Crab);}

    Event Use(Device D) {
        if (Finished || D==Device::None) return Event::None;
        if (D==Device::Road) {
            if (!Open()) return Event::Locked;
            Finished=true;
            return Event::Complete;
        }
        if (!Primed) {
            if (D!=Device::Diesel) return Event::Cold;
            Primed=true;
            return Event::Test;
        }
        if (D==Device::CraneWest || D==Device::CraneEast) {
            if (Direction) return Event::Moving;
            const bool East=D==Device::CraneWest;
            if (East?Crab>=1:Crab<=0) return Event::Parked;
            Direction=East?1:-1;
            return Event::SendCrane;
        }
        if (D>=Device::BranchOne && D<=Device::BranchThree) {
            if (Isolated()) return Event::Isolated;
            if (Reset>0) return Event::Resetting;
            if (D!=Branch(Fault)) {
                Rejected=int(D)-int(Device::BranchOne);
                Reset=1.65f;
                return Event::Flashover;
            }
            Source=Feed::Bridge;
            return Event::Started;
        }
        if (!Isolated()) return Event::FindFault;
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
            if (!Unlatched) {Unlatched=true;return Event::Unlatched;}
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
        if (Reset>0) {
            Reset=std::max(0.f,Reset-Dt);
            if (!Reset) Rejected=-1;
        }
        if (Direction) {
            Crab=std::clamp(Crab+Direction*Dt/RunSeconds,0.f,1.f);
            if (Crab==0 || Crab==1) Direction=0;
        }
        if (Unlatched) Lid=std::min(1.f,Lid+Dt/LidSeconds);
        if (Source==Feed::Bridge && !Matched) Phase=std::fmod(Phase+Dt,3.2f);
        if (Bleeding && Valve<1) Valve=std::min(1.f,Valve+Dt/VentSeconds);
        if (Connected && Lift<1) Lift=std::min(1.f,Lift+Dt/2.35f);
        if (!Live() || !InWater) {Exposure=0; return Event::None;}
        const float Previous=Exposure;
        Exposure+=Dt;
        if (Exposure>=.85f) return Event::Grounded;
        return Previous==0?Event::Shock:Event::None;
    }
};
}

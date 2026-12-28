#pragma once
#include <algorithm>
#include <cmath>

namespace DASuburb {
// The street circuit is visible from the upstairs landing. Its first
// failed lamp picks the receiver, the other house holds a clean tape.
enum class Device { None, Monitor, RadioWest, RadioEast, TapeWest, TapeEast, Bell,
                    Telephone, Fuse, Winch, Crossing };
enum class Event { None, NoPower, Sequence, Hiss, Scanning, Tuning, Received, WrongTape,
                   Recording, Disturbance, Saved, Ring, Unplug, StandBack, Quiet,
                   Alarm, DoorOpen, Locked, Done };
struct Route {
    int First=0;
    bool Monitor=false,Scanning=false,Matched=false,Recording=false,Saved=false;
    bool Bypassed=false,Released=false,Driven=false,Finished=false;
    double Time=0,Phase=0,Dial=0,Tape=0,Bell=0,Garage=0,Gate=0;
    Device Receiver() const {return First==0?Device::RadioWest:Device::RadioEast;}
    Device Recorder() const {return First==0?Device::TapeEast:Device::TapeWest;}
    double Strength() const {
        if (Matched) return 1.;
        if (!Scanning) return 0.;
        const double Delta=std::abs(Dial-(First==0?1.75:3.15));
        return std::max(0.,1.-std::min(Delta,5.-Delta)*.64);
    }
    bool Lit(int Side) const {
        if (!Monitor) return false;
        if (Released) return !Bypassed && Garage<1;
        if (Matched) return Side!=First;
        return Phase<(First==Side?1.7:4.4) || Phase>6.6;
    }
    Event Use(Device D) {
        if (Finished || D==Device::None) return Event::None;
        if (D==Device::Telephone || D==Device::Bell) {
            Bell=5.5;return Event::Ring;
        }
        if (D==Device::Monitor) {
            if (Matched) return Event::None;
            Monitor=true;Phase=0;return Event::Sequence;
        }
        if (!Monitor) return Event::NoPower;
        if (D==Device::RadioEast || D==Device::RadioWest) {
            if (D!=Receiver()) return Event::Hiss;
            if (Matched) return Event::None;
            if (!Scanning) {Scanning=true;Dial=0.;return Event::Scanning;}
            if (Strength()<.77) return Event::Tuning;
            Matched=true;Scanning=false;return Event::Received;
        }
        if (D==Device::TapeEast || D==Device::TapeWest) {
            if (!Matched) return Event::NoPower;
            if (D!=Recorder()) return Event::WrongTape;
            if (Saved || Recording) return Event::None;
            Recording=true;Tape=0;return Event::Recording;
        }
        if (D==Device::Fuse) {
            if (!Matched) return Event::NoPower;
            if (Released || Bypassed) return Event::None;
            Bypassed=true;return Event::Unplug;
        }
        if (D==Device::Winch) {
            if (!Saved) return Event::Locked;
            if (!Released) {
                Released=true;
                return Bypassed?Event::Quiet:Event::Alarm;
            }
            return Event::None;
        }
        if (D==Device::Crossing) {
            if (Gate<1.) return Event::Locked;
            Finished=true;return Event::Done;
        }
        return Event::None;
    }
    // No held input, no line-of-sight polling after the shutter is
    // released. A player can walk away while both mechanical stops move.
    Event Tick(double Dt,bool Noise,bool AtRear) {
        if (Finished || !(Dt>0)) return Event::None;
        Time+=Dt;
        Phase=std::fmod(Phase+Dt,8.);
        Bell=std::max(0.,Bell-Dt);
        if (Scanning) Dial=std::fmod(Dial+Dt,5.);
        if (Recording) {
            if (Noise) {Recording=false;Tape=0;return Event::Disturbance;}
            Tape+=Dt;
            if (Tape>=4.) {Recording=false;Saved=true;return Event::Saved;}
        }
        if (Released) {
            const double Was=Garage;
            Garage=std::min(1.,Garage+Dt*.61);
            if (Was<1 && Garage==1.) return Event::DoorOpen;
            if (Garage==1. && AtRear && !Driven) {
                Driven=true;return Event::StandBack;
            }
            if (Driven) Gate=std::min(1.,Gate+Dt*.48);
        }
        return Event::None;
    }
};
}

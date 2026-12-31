#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace DABay {
enum class Device : uint8_t { None, Starter, Diverter, Dispatch, Repair, Catcher, Brake, Exit };
enum class Result : uint8_t {
    None, NoPower, Started, Spur, Direct, Moving, Locked, TooFar, Obstruction, Repaired,
    NoFault, ReturnPower, Hooked, Docked, Behind, Ahead, NotDocked, Complete, Blackout,
    Warning, Restored, Danger, Isolated, Recall, Captured
};

struct Position { float X, Y; };
inline float DistanceSquared(Position A, Position B) {
    return (A.X-B.X)*(A.X-B.X)+(A.Y-B.Y)*(A.Y-B.Y);
}

// Distances are centimetres along the continuous overhead rail. The north
// bypass is longer but its automatic catch can be set up before dispatch.
inline Position Track(float S, bool Spur) {
    if (!Spur || S<=1100) return {850+S,2100};
    if (S<2200) return {1950,3200-S};
    if (S<3800) return {S-250,1000};
    if (S<4900) return {3550,S-2800};
    return {S-1350,2100};
}
struct State {
    bool Powered=false, Spur=false, Dispatched=false, Fault=false, Repaired=false;
    bool Hook=false, Latched=false, Docked=false, Finished=false;
    float Clock=0, TravelCm=0, Exposure=0;
    int Direction=1;
    static constexpr float Period=32, WarnAt=21, DarkAt=25;
    static constexpr float FaultAt=1780, CatchAt=3800, HalfWindow=105;
    bool Returning() const {return Spur && Hook && !Latched && Dispatched && TravelCm>CatchAt;}
    bool Aligned() const {return Dispatched && std::abs(TravelCm-Dock())<=HalfWindow;}
    float Dock() const {return Spur ? 6100.f : 3900.f;}
    bool Dark() const {return Powered && !Docked && Clock>=DarkAt;}
    bool Warning() const {return Powered && !Docked && Clock>=WarnAt && !Dark();}
    Position Load() const {return Track(TravelCm,Spur);}
    Result DockNow() {
        Docked=true;
        Exposure=0;
        return Result::Docked;
    }
    Result Use(Device D) {
        if (Finished || D==Device::None) return Result::None;
        if (D==Device::Starter) {
            if (Powered) return Result::Locked;
            Powered=true;
            return Result::Started;
        }
        if (D==Device::Exit) {
            if (!Docked) return Result::NotDocked;
            Finished=true;
            return Result::Complete;
        }
        if (Docked) return Result::Locked;
        if (D==Device::Catcher) {
            if (Hook) return Result::Locked;
            Hook=true;
            // The pawl is at the north turn. A cage past it must physically
            // travel back, even if the operator pulls the lever in a blackout.
            if(Returning()) {
                Direction=-1;
                return Result::Recall;
            }
            return Result::Hooked;
        }
        if (!Powered) return Result::NoPower;
        // With a jammed contact shoe the points cannot be moved. The same
        // cabinet can isolate the bus early for a runner or a second worker.
        if (D==Device::Diverter && Fault && !Dark()) {
            Clock=DarkAt;
            return Result::Isolated;
        }
        if (D==Device::Repair) {
            if (!Fault) return Result::NoFault;
            // The blackout disconnects the bus. A live shoe cannot be removed.
            if (!Dark()) return Result::ReturnPower;
            Fault=false;
            Repaired=true;
            Clock=std::max(Clock,Period-1.5f);
            return Result::Repaired;
        }
        if (Dark()) return Result::Blackout;
        switch (D) {
        case Device::Diverter:
            if (Dispatched) return Result::Locked;
            Spur=!Spur;
            return Spur ? Result::Spur : Result::Direct;
        case Device::Dispatch:
            if (Dispatched) return Result::Locked;
            Dispatched=true;
            return Result::Moving;
        case Device::Brake:
            if (!Dispatched || TravelCm<Dock()-420) return Result::TooFar;
            if (TravelCm<Dock()-HalfWindow) return Result::Behind;
            if (TravelCm>Dock()+HalfWindow) return Result::Ahead;
            return DockNow();
        default: return Result::None;
        }
    }

    // Split a hitch into short steps, preserving blackout boundaries and capture
    // windows. A stationary player is protected by an emergency lamp or the cage.
    Result Advance(float Dt, bool InLight) {
        if (!Powered || Docked || Finished || !(Dt>0)) return Result::None;
        Result Ticket=Result::None;
        while (Dt>0) {
            const float Step=std::min(.025f,Dt);
            Dt-=Step;
            const bool WasDark=Dark(), WasWarning=Warning();
            Clock+=Step;
            if (Clock>=Period) Clock-=Period;
            if (Dark() && !WasDark) Ticket=Result::Blackout;
            else if (WasDark && !Dark()) Ticket=Result::Restored;
            else if (Warning() && !WasWarning) Ticket=Result::Warning;
            const bool Unsafe=Dark() && !InLight;
            const float Previous=Exposure;
            Exposure=std::max(0.f,Exposure+Step*(Unsafe?1.f:-2.f));
            if (Previous<.5f && Exposure>=.5f) Ticket=Result::Danger;
            // Exposure warns the player. Only a physical strike can kill.
            if (Dark() || !Dispatched || Fault) continue;
            const float Before=TravelCm;
            const bool Recall=Returning();
            TravelCm+=Direction*Step*(Before<Dock()-450 || Recall ? 158.f : 89.f);
            if (!Spur && !Repaired && TravelCm>=FaultAt) {
                TravelCm=FaultAt;
                Fault=true;
                Ticket=Result::Obstruction;
            }
            if (Spur && Hook && !Latched && (Before-CatchAt)*(TravelCm-CatchAt)<=0) {
                // No snap or jump at the 90 degree bend. The return winch
                // reverses only at the actual location of the latch.
                TravelCm=CatchAt;
                Latched=true;
                Direction=1;
                Ticket=Result::Captured;
                continue;
            }
            if (Recall) continue;
            if (Latched && (Before-Dock())*(TravelCm-Dock())<=0) {
                TravelCm=Dock();
                return DockNow();
            }
            if (TravelCm>=Dock()+250) Direction=-1;
            if (TravelCm<=Dock()-250) Direction=1;
        }
        return Ticket;
    }
};
}

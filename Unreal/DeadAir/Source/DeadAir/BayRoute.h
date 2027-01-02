#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace DABay {
enum class Device : uint8_t { None, Starter, Diverter, Dispatch, Repair, Catcher, Brake, Exit };
enum class Result : uint8_t {
    None, NoPower, Started, Spur, Direct, Moving, Locked, TooFar, Obstruction, Repaired,
    NoFault, ReturnPower, Hooked, Docked, Behind, Ahead, NotDocked, Complete, Blackout,
    Warning, Restored, Danger, Isolated, Recall, Captured, Waiting, Knocking, Following
};

// The north feed ends at the points. Either walk in the moving pool of
// light, or aim a torch at the lamp from outside it. These are observations
// of live players, never a token owned by the last player to operate a switch.
enum class Guide : uint8_t { None, Beam, Walk, Lead };
enum class Lamp : uint8_t { Free, Calling, Under, Lit };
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
    static constexpr float Fork=1100, FaultAt=1780, CatchAt=3800, HalfWindow=105;
    static constexpr float PoolRadius=290, BeamRange=1400;
    Lamp Work=Lamp::Free;
    float Coast=0, Stopped=0, LastKnock=-1000;
    bool HeardCall=false, FoundGuide=false;
    bool NeedsGuide() const {
        return Dispatched && Spur && !Latched && Direction>0 && !Docked &&
            TravelCm>=Fork && TravelCm<CatchAt;
    }
    Guide UnderLamp(Position Here) const {
        const auto At=Load();
        if (DistanceSquared(At,Here)>PoolRadius*PoolRadius) return Guide::None;
        // Look around the elbow, so someone leading into the next aisle
        // need not double back to get the carriage moving again.
        const auto Next=Track(std::min(TravelCm+165.f,CatchAt),true);
        return DistanceSquared(Next,Here)+1100.f<DistanceSquared(At,Here) ? Guide::Lead : Guide::Walk;
    }
    static bool BeamHits(double RangeSquared,double Forward) {
        // Just outside the hot core of the actual 8.3 / 25.5 degree torch.
        return RangeSquared>0 && RangeSquared<=BeamRange*BeamRange && Forward>=.974;
    }
    float Ballast() const {
        if (Work==Lamp::Lit) return 1.55f;
        if (Work==Lamp::Under) return 1.16f;
        if (Work!=Lamp::Calling) return 1.f;
        const float Phase=std::fmod(Clock,2.f);
        auto Pulse=[Phase](float At) {
            const float X=std::max(0.f,1.f-std::abs(Phase-At)/.19f);
            return X*X*(3.f-2.f*X);
        };
        // The shelter remains visible even at the bottom of the pulse.
        return .62f+1.14f*(Pulse(.32f)+Pulse(.83f));
    }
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
    Result Advance(float Dt, bool InLight, Guide Signal=Guide::None) {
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
            if (Dark() || !Dispatched || Fault) {
                Work=Lamp::Free;
                Coast=0;
                continue;
            }
            const float Before=TravelCm;
            const bool Recall=Returning();
            float Speed=Before<Dock()-450 || Recall ? 158.f : 89.f;
            // The powered winch takes the strain at the pawl, then slows
            // on the dock approach. Manual braking keeps the larger window.
            if (Latched)
                Speed=std::min({305.f,158.f+(Before-CatchAt)*.76f,105.f+(Dock()-Before)*.56f});
            const bool Guided=NeedsGuide();
            if (Guided) {
                if (Signal!=Guide::None) {
                    if (HeardCall && !FoundGuide) Ticket=Result::Following;
                    FoundGuide=true;
                    Stopped=0;
                    Coast=.48f;
                    Work=Signal==Guide::Beam?Lamp::Lit:Lamp::Under;
                    Speed=Signal==Guide::Lead?296.f:Signal==Guide::Beam?225.f:158.f;
                } else if (Coast>0) {
                    Coast=std::max(0.f,Coast-Step);
                    Speed=158.f*Coast/.48f;
                } else {
                    Work=Lamp::Calling;
                    Stopped+=Step;
                    if (!HeardCall && Stopped>=.65f) {
                        HeardCall=true;
                        Ticket=Result::Waiting;
                    }
                    // A stalled hoist knocks once. Repeatedly stepping out of
                    // the light at the same post cannot keep the keeper there.
                    if (Stopped>=2.4f && TravelCm-LastKnock>=520.f) {
                        LastKnock=TravelCm;
                        Ticket=Result::Knocking;
                    }
                    continue;
                }
            }
            TravelCm+=Direction*Step*Speed;
            if (Spur && Before<Fork && TravelCm>=Fork) TravelCm=Fork;
            if (Guided && TravelCm>=CatchAt) {
                Work=Lamp::Free;
                Coast=Stopped=0;
            }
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

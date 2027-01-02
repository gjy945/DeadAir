#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>

// Axis positions in cm, time in seconds. No UE frame or controller state here.
namespace DAPark {
enum class Device:uint8_t { None, Donor, JumpPack, Roller, Winch, Reverser, Pay, Grid, GroundCall, RelayCall };
enum class Event:uint8_t { None, Ticket, Battery, Coast, Ignition, Pull, Rolling, Powered, NoPower,
                           SetEntry, SetExit, Mismatch, Wait, Lift, Released, Complete, CallEast, CallWest, Busy,
                           MissingTicket, NeedCar, ReadEntry, ReadExit };

// The ground aisle crosses one inset axle counter. Distances come from
// the actual wheel centres on the imported sedan, after the chassis sweep.
constexpr float StripX=1000.f;
constexpr float AisleY=706.f;

struct AxleCounter {
    int First=0;
    bool Passed=false;
    // Don't count a parked car, a single axle rolling back over the strip,
    // or a crossing on another deck. A long frame can contain both axles.
    int Sweep(float From,float To,float Low,float High) {
        if (From==To || Low>=0 || High<=0) return 0;
        const int Dir=To>From ? 1 : -1;
        if (First && Dir!=First) First=0;
        const auto Cross=[&](float Offset) {
            return (From+Offset-StripX)*Dir<0 && (To+Offset-StripX)*Dir>=0;
        };
        if (Cross(Dir>0?High:Low)) First=Dir;
        if (!First || !Cross(Dir>0?Low:High)) return 0;
        First=0;
        return Dir;
    }
};

struct Route {
    bool Ticket=false, Battery=false, Running=false, Powered=false;
    bool EntryCircuit=false, EntryTicket=false, Tripped=false, Authorized=false, Finished=false;
    float Travel=0, Speed=0, TripLeft=0, GateTime=0;
    static constexpr float Run=3020.f;
    AxleCounter Axles;
    bool NeedsCar() const {return Tripped && !Authorized;}
    bool Alarm() const {return Tripped;}
    bool Open() const {return GateTime>=2.05f;}
    bool Blackout() const {return TripLeft>0 || (Authorized && GateTime<.83f);}
    float Lift() const {
        const float X=std::clamp((GateTime-.83f)/1.22f,0.f,1.f);
        return X*X*(3.f-2.f*X);
    }
    // Wheelbase interpolation, so the nose starts down before the rear axle.
    static float Height(float X) {return 600.f+std::clamp((X+1200.f)/8.f,0.f,300.f);}
    float X() const {return 1510.f-Travel;}
    float Z() const {return (Height(X()+141)+Height(X()-141))*.5f;}
    float Roll() const {return std::atan2(Height(X()+141)-Height(X()-141),282.f)*57.29578f;}

    Event CrossStrip(float From,float To,float Y,float Z,float Low,float High,bool Stopped) {
        if (!NeedsCar() || !Powered || Finished || std::abs(Y-AisleY)>15 || std::abs(Z-5)>15)
            return Event::None;
        if (!Axles.Passed) {
            const int Dir=Axles.Sweep(From,To,Low,High);
            if (!Dir) return Event::None;
            EntryCircuit=Dir>0;
            Axles.Passed=true;
        }
        // Westbound, the car crosses the strip near the start of its run.
        // Hold the boom and the green lights until the lane has cleared.
        if (!Stopped) return Event::None;
        Axles.Passed=false;
        Authorized=true;
        TripLeft=0;
        GateTime=.83f;
        return EntryCircuit ? Event::ReadEntry : Event::ReadExit;
    }

    Event Use(Device D) {
        if (Finished || D==Device::None) return Event::None;
        switch(D) {
        case Device::Donor: Ticket=true;return Event::Ticket;
        case Device::JumpPack:
            if (Battery || Running || Powered) return Event::None;
            Battery=true;return Event::Battery;
        case Device::Roller: case Device::Winch:
            if (Powered) return Event::Powered;
            if (Running) return Event::Rolling;
            Running=true;
            if (D==Device::Winch) {Speed=285;return Event::Pull;}
            Speed=Battery ? 425.f : 140.f;
            return Battery ? Event::Ignition : Event::Coast;
        case Device::Reverser: case Device::Pay:
            if (!Powered) return Event::NoPower;
            if (NeedsCar()) return Event::NeedCar;
            if (Authorized || Blackout()) return Event::Wait;
            if (D==Device::Reverser) {
                EntryCircuit=!EntryCircuit;
                return EntryCircuit ? Event::SetEntry : Event::SetExit;
            }
            if (!Ticket || EntryCircuit!=EntryTicket) {
                TripLeft=.83f; Tripped=true;
                return Ticket ? Event::Mismatch : Event::MissingTicket;
            }
            Authorized=true;
            return Event::Lift;
        case Device::Grid:
            if (!Open()) return Event::Wait;
            Finished=true;
            return Event::Complete;
        default: return Event::None;
        }
    }
    Event Advance(float Dt) {
        if (Dt<=0 || Finished) return Event::None;
        if (Running) {
            const float Accel=Speed<425.f ? 78.f : 0.f;
            const float T=Accel>0 ? std::min(Dt,(425.f-Speed)/Accel) : 0.f;
            Travel+=Speed*T+.5f*Accel*T*T+425.f*(Dt-T);
            Speed=std::min(425.f,Speed+Accel*T);
            if (Travel>=Run) {
                Travel=Run;
                Running=false; Powered=true;
                return Event::Powered;
            }
        }
        if (TripLeft>0) TripLeft=std::max(0.f,TripLeft-Dt);
        if (Authorized && !Open()) {
            GateTime=std::min(2.05f,GateTime+Dt);
            if (Open()) return Event::Released;
        }
        return Event::None;
    }
};

enum class Phase:uint8_t { Parked, Warning, Strike, Cooling };
struct Car {
    Phase Mode=Phase::Parked;
    float X=0, Sign=1, Time=0, Speed=0;
    bool Lured=false;
    // A call can draw a parked car down its own aisle. Neither the bell
    // nor a thrown timer can turn a car once it has begun to accelerate.
    bool Answer(float SourceX,float Side,float HeightDelta) {
        const float Gap=SourceX-X;
        if(Mode!=Phase::Parked || std::abs(Side)>205.f || std::abs(HeightDelta)>85.f ||
           std::abs(Gap)<260.f || std::abs(Gap)>3500.f)return false;
        Lured=true;
        Sign=Gap>0 ? 1.f : -1.f;
        Mode=Phase::Warning;
        Time=1.32f;
        return true;
    }
    bool Active() const {return Mode==Phase::Warning || Mode==Phase::Strike;}
    // The lane is checked at both bumpers. Once the motor starts the car
    // commits to a straight line and cannot follow a sidestep.
    bool Detect(float PlayerX,float Side,float HeightDelta,bool Visible,bool Alarm) {
        if (Mode!=Phase::Parked || !Visible || std::abs(Side)>132.f ||
            HeightDelta < -30.f || HeightDelta>132.f) return false;
        const float Gap=PlayerX-X;
        if (std::abs(Gap)<215.f || std::abs(Gap)>(Alarm?3200.f:2370.f)) return false;
        Sign=Gap>0 ? 1.f : -1.f;
        Mode=Phase::Warning;
        // Crossing from behind the pillar can expose a player next to a
        // bumper. Keep the full warning at close range, even after a trip.
        Time=Alarm ? 1.16f-.42f*std::clamp((std::abs(Gap)-500.f)/650.f,0.f,1.f) : 1.16f;
        return true;
    }
    void Brake() {
        Mode=Phase::Cooling; Time=Lured?9.f:3.5f; Speed=0;
    }
    void Advance(float Dt) {
        if (Dt<=0 || Mode==Phase::Parked) return;
        if (Mode==Phase::Cooling || Mode==Phase::Warning) {
            const float Delay=std::min(Time,Dt);
            Time-=Delay; Dt-=Delay;
            if (Time>0) return;
            if (Mode==Phase::Cooling) {Mode=Phase::Parked;Lured=false;return;}
            Mode=Phase::Strike;
        }
        constexpr float Top=1510.f,Accel=1430.f;
        const float T=std::min(Dt,(Top-Speed)/Accel);
        X+=Sign*(Speed*T+.5f*Accel*T*T+Top*(Dt-T));
        Speed=std::min(Top,Speed+Accel*T);
        // At an exact warning boundary Dt can be zero. The bumper is
        // still at its departure stop, not at the opposite end.
        if (X*Sign>=1665.f) {
            X=Sign*1665.f;
            Brake();
        }
    }
};
}

#pragma once
#include "MotorRoute.h"

namespace DAMotor {
// Identical steering and brake inputs for the single-player and LAN probes.
// The real integrator still owns every impact, exit and stopping distance.
inline Event TestDriver(Drive& Car) {
    double Aim=0;
    bool Brake=false;
    if(Car.Next<Count) {
        const auto& Ob=Beats[Car.Next];
        Aim=Ob.Type==Risk::Debris?4.*Ob.Lane:Ob.Lane==0?-4.:0.;
        Brake=Ob.Type==Risk::Flood && Car.Remaining()<28 && Car.Speed>9.7;
    } else if(Gates[Car.Station].At-Car.D<120)Aim=Gates[Car.Station].Side*4.6;
    return Car.Tick(1./30.,{false,Brake,std::clamp((Aim-Car.X)*.84,-1.,1.)});
}

// Use fixed physics substeps even when a capture has fewer frames than
// simulated tenths of a second. Frame times are measured in real time.
struct RainRun {
    static constexpr int Ticks=4800;
    static constexpr double Dt=1./480.;
    static constexpr double Start=1760.;
    static void Setup(Drive& Car) {
        Car={};
        Car.Restore(1);
        Car.D=Start;
        while(Car.Next<Count && Beats[Car.Next].At<Car.D)++Car.Next;
        Car.Speed=12.3;
        Car.Use();Car.Use();
    }
    template<class Notify>
    static void Sample(Drive& Car,int Step,int Samples,Notify Cue) {
        const int First=Step*Ticks/Samples;
        const int Limit=(Step+1)*Ticks/Samples;
        for(int I=First;I<Limit && !Car.Dead;++I) {
            if(Car.Wet>.1 && Car.Sweep<=0 && Car.D>=1837.)Cue(Car.Wipe());
            if(Car.High && Car.D>=1862.)Cue(Car.Use());
            const auto Action=Car.Tick(Dt,{});
            if(Action!=Event::None)Cue(Action);
        }
    }
};
}

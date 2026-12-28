#include "../Source/DeadAir/SuburbRoute.h"
#include <cassert>
#include <cstdio>
using namespace DASuburb;
int main() {
    int Runs=0;
    for (int Hz:{5,30,60,144}) for (int First:{0,1}) for (bool Quiet:{false,true}) {
        const double Dt=1./Hz;
        Route R;R.First=First;
        const auto Wrong=First?Device::RadioWest:Device::RadioEast;
        const auto WrongTape=First?Device::TapeEast:Device::TapeWest;
        assert(R.Use(Device::Crossing)==Event::NoPower);
        assert(R.Use(R.Receiver())==Event::NoPower);
        assert(R.Use(Device::Monitor)==Event::Sequence && R.Lit(0) && R.Lit(1));
        R.Tick(2.,false,false);
        assert(!R.Lit(First) && R.Lit(1-First));
        assert(R.Use(Wrong)==Event::Hiss && !R.Scanning);
        assert(R.Use(R.Receiver())==Event::Scanning && R.Use(R.Receiver())==Event::Tuning);
        for (int I=0;I<Hz*5 && R.Strength()<.77;++I) R.Tick(Dt,false,false);
        assert(R.Use(R.Receiver())==Event::Received && R.Matched);
        assert(R.Use(WrongTape)==Event::WrongTape);
        assert(R.Use(R.Recorder())==Event::Recording);
        assert(R.Tick(3.88,false,false)==Event::None);
        assert(R.Tick(Dt,true,false)==Event::Disturbance && !R.Saved && R.Matched);
        assert(R.Use(Device::Winch)==Event::Locked);
        assert(R.Use(Device::Bell)==Event::Ring && R.Bell>0);
        if (Quiet) assert(R.Use(Device::Fuse)==Event::Unplug);
        assert(R.Use(R.Recorder())==Event::Recording);
        for(int I=0;I<5*Hz && !R.Saved;++I) R.Tick(Dt,false,false);
        assert(R.Saved && !R.Recording && R.Tape>=4.);
        assert(R.Use(Device::Winch)==(Quiet?Event::Quiet:Event::Alarm));
        assert(R.Use(Device::Winch)==Event::None);
        for (int I=0;I<2*Hz;++I) R.Tick(Dt,false,false);
        assert(R.Garage==1. && !R.Driven && R.Gate==0);
        assert(R.Use(Device::Crossing)==Event::Locked);
        assert(R.Tick(Dt,false,true)==Event::StandBack);
        for (int I=0;I<3*Hz;++I) R.Tick(Dt,false,false);
        assert(R.Gate==1 && R.Use(Device::Crossing)==Event::Done);
        assert(R.Use(Device::Crossing)==Event::None);
        ++Runs;
    }
    std::printf("Suburb: %d signal, tape, noise, bypass and garage cases passed.\n",Runs);
}

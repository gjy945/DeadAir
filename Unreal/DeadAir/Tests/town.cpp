#include "../Source/DeadAir/TownRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DATown;
    int Routes=0;
    for (int Hz:{5,30,60,144}) {
        const double Dt=1./Hz;
        for (bool Right:{false,true}) for(int Target:{1,2,3}) for(bool Late:{false,true}) {
            Route R;
            R.Right=Right;
            R.Target=Target;
            assert(R.Use(Device::Piano)==Event::Locked && R.Use(Device::Prism)==Event::Locked);
            assert(R.Use(Device::Crown)==Event::Locked && R.Use(Device::Curtain)==Event::Locked);
            assert(R.Use(Device::Print)==Event::Photo);
            assert(R.Use(Device::Piano)==Event::OffBeat && !R.Music);
            for(int I=0;I<Hz*4 && !R.LongNote();++I) R.Tick(Dt);
            assert(R.Use(Device::Piano)==Event::Wound);
            if (Late) R.Clock=184;
            assert(R.Use(Device::Tripod,false)==Event::Cropped && !R.Exposed);
            assert(R.Use(Device::Tripod,true)==Event::Taken && R.Clock==(Late?184:166));
            assert(R.Use(Device::Tripod,true)==Event::None);
            int Dusk=0,Dawn=0;
            for (int I=0;I<Hz*18;++I) Dusk+=R.Tick(Dt)==Event::Dark;
            assert(Dusk==!Late && R.Sun()==0 && R.Night());
            Route Plate=R,Guest;
            assert(!Plate.Fired && Plate.Mounted() && Plate.Plate()==0);
            assert(Plate.Fire(false)==Event::None && Plate.Mounted());
            assert(Plate.Fire(true)==Event::Still && Plate.Plate()==15);
            for(int i=0;i<Hz*5;++i) {
                Guest.ReadPlate(Plate.Plate());
                assert(Guest.Fired && (Guest.Hold>0)==(Plate.Hold>0));
                assert(std::abs(Plate.Hold-Guest.Hold)<.301);
                assert(Plate.Fire(true)==Event::None);
                Plate.Tick(Dt);
            }
            assert(Plate.Plate()==1 && !Plate.Mounted());
            Plate.Clock=232.99;Plate.Tick(.02);
            assert(!Plate.Hold && !Plate.Plate() && !Plate.Mounted() && Plate.Fire(true)==Event::None);
            Plate.Clock=201;assert(Plate.Mounted());
            Plate.Exposed=false;assert(Plate.Fire(true)==Event::None);
            for(int I=1;I<=Target;++I)
                assert(R.Use(Device::Prism)==(I==Target?Event::Reflected:Event::Misaligned));
            assert(R.Bridge && R.Use(Device::Brake)==Event::Locked);
            const double Before=R.Roundabout;
            for (int I=0;I<Hz*2;++I) R.Tick(Dt);
            assert(R.Gate==1 && R.Roundabout!=Before);
            assert(R.Use(Device::Brake,false,true)==Event::Spotted && !R.Stopped);
            assert(R.Use(Device::Bell)==Event::Bait && R.Decoy>0);
            assert(R.Use(Device::Brake)==Event::Stop);
            const double Freeze=R.Roundabout;
            assert(R.Use(Right?Device::ModelLeft:Device::ModelRight)==Event::Wrong && !R.Set && R.Decoy==0);
            assert(R.Use(Right?Device::ModelRight:Device::ModelLeft,false,true)==Event::Spotted);
            assert(R.Use(Right?Device::ModelRight:Device::ModelLeft)==Event::Matched);
            assert(R.Use(Device::Crown)==Event::Invited);
            for(int I=0;I<Hz;++I) R.Tick(Dt,true,true);
            assert(R.Scale>1.35 && !R.Open);
            const double Still=R.Scale;
            for(int I=0;I<Hz;++I) R.Tick(Dt);
            assert(R.Scale==Still);
            int Rise=0;
            for(int I=0;I<8*Hz;++I) Rise+=R.Tick(Dt,true,false)==Event::Rise;
            assert(Rise==1 && R.Open && R.Opening==1. && R.Roundabout==Freeze);
            for(int I=0;I<55*Hz;++I) Dawn+=R.Tick(Dt)==Event::Dawn;
            assert(Dawn==1 && !R.Night() && R.Sun()==1.);
            assert(R.Use(Device::Curtain)==Event::Finish && R.Use(Device::Curtain)==Event::None);
            ++Routes;
        }
    }
    std::printf("Town: %d solar, flash plate, exposure, mirror, sentry and gaze routes passed.\n",Routes);
}

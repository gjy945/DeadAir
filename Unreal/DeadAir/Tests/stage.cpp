#include "../Source/DeadAir/StageRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DAStage;
    int Count=0;
    for (int Hz:{5,30,60,144}) for (int Mark:{0,1,2}) for (int Trials:{0,1,2}) {
        const double Dt=1./Hz;
        Route R;
        R.Mark=Mark;
        assert(!R.Heard(true,true) && R.Use(Device::House)==Event::Locked);
        assert(R.Use(Device::Truck)==Event::Locked && R.Use(Device::Trap)==Event::Locked);
        assert(R.Use(Device::Landing)==Event::Locked);
        assert(R.Use(Device::Program)==Event::Read && R.Use(Device::Program)==Event::None);
        assert(R.Use(Device::House)==Event::Applause && R.Clapping());
        assert(std::abs(R.Bow(Mark)-R.Bow((Mark+1)%3))>.65);
        assert(R.Bow((Mark+1)%3)==R.Bow((Mark+2)%3));
        assert(!R.Heard(true,false) && !R.Heard(false,false,true) && R.Heard(false,true));
        for(int I=0;I<4*Hz;++I) R.Tick(Dt);
        assert(!R.Clapping() && R.Heard(true,false) && R.Heard(false,false,true) && !R.Heard(false,false));
        for (int J=0;J<Trials;++J) {
            for (int I=0;I<7*Hz && (R.Freeze>0 || R.Beam()==Mark);++I) R.Tick(Dt);
            const int Lane=R.Beam();
            const double Start=R.Show;
            assert(R.Use(Device::Light)==Event::WrongLight && R.Alert>0.);
            assert(!R.Held && R.Use(Device::Light)==Event::None);
            R.Tick(.53);
            assert(R.Beam()==Lane && std::abs(R.Show-Start-.53)<1e-6);
        }
        for(int I=0;I<9*Hz && (R.Freeze>0 || R.Beam()!=Mark);++I) R.Tick(Dt);
        assert(R.Use(Device::Light)==Event::LightHeld && R.Alert==0.);
        assert(R.Catches(Mark) && !R.Catches((Mark+1)%3));
        assert(R.Use(Device::Truck)==Event::Rolling && R.Use(Device::Truck)==Event::None);
        for(int I=0;I<2*Hz;++I) R.Tick(Dt,true);
        assert(R.Travel==0. && R.Use(Device::Trap,true)==Event::Locked);
        int Cleared=0;
        for(int I=0;I<8*Hz;++I) Cleared+=R.Tick(Dt).Stopped;
        assert(Cleared==1 && R.Travel==1.);
        assert(R.Use(Device::Trap,false)==Event::NeedsCover && !R.Open);
        assert(R.Use(Device::Trap,true)==Event::Drop && R.Open);
        assert(!R.Clapping() && !R.Heard(true,true) && R.Use(Device::Landing)==Event::Locked);
        for(int I=0;I<2*Hz;++I) R.Tick(Dt);
        assert(R.Use(Device::Landing)==Event::Finish && R.Use(Device::Landing)==Event::None);
        ++Count;
    }
    std::printf("Stage: %d applause, follow spot, blocked truck, cover and escape cases passed.\n",Count);
}

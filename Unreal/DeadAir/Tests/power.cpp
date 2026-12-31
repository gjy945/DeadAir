#include "../Source/DeadAir/PowerRoute.h"
#include <cassert>
#include <initializer_list>
#include <cstdio>
using namespace DAPower;
int main() {
    using D=Device;
    using E=Event;
    for (const float Dt:{1.f/30,1.f/60,1.f/144,.124f}) {
        for(int Hot=0;Hot<3;Hot++)for (const bool Fan:{false,true}) {
            Route R;
            R.Fault=Hot;
            assert(R.Use(D::Road)==E::Locked && R.Use(D::Selector)==E::Cold);
            assert(R.Tick(.3f,true)==E::Shock && R.Tick(.3f,false)==E::None);
            assert(R.Tick(.45f,true)==E::Shock && R.Tick(.42f,true)==E::Grounded);
            R.Tick(.1f,false);
            assert(R.Use(D::CraneWest)==E::Cold && R.Use(Branch(Hot))==E::Cold);
            assert(R.Use(D::Diesel)==E::Test && R.Primed && !R.Isolated());
            assert(R.Use(D::Selector)==E::FindFault && R.Use(D::PhaseDial)==E::FindFault);
            assert(R.Use(D::Tie)==E::FindFault && R.Use(D::Purge)==E::FindFault);
            assert(R.Short(Hot) && !R.Short((Hot+2)%3));
            assert(R.Use(Branch((Hot+1)%3))==E::Flashover && R.Rejected==(Hot+1)%3);
            assert(R.Use(Branch(Hot))==E::Resetting);
            R.Tick(1.4f,false);
            assert(R.Use(Branch(Hot))==E::Resetting && R.Live());
            R.Tick(.26f,false);
            assert(R.Rejected==-1 && R.Use(Branch(Hot))==E::Started && !R.Short(Hot));
            assert(R.Isolated() && R.Use(Branch(Hot))==E::Isolated && R.Use(D::Tie)==E::NotReady);
            assert(R.Use(D::Selector)==E::Fan && !R.Live() && R.Use(D::PhaseDial)==E::WrongFeed);
            assert(R.Tick(4,true)==E::None && R.Exposure==0);
            if (Fan) {
                assert(R.Use(D::Purge)==E::Vent && R.Use(D::Tie)==E::Draining);
                assert(R.Use(D::Selector)==E::Draining);
                for (float T=0;T<2;T+=Dt) R.Tick(Dt,true);
                assert(!R.Ready() && R.Use(D::Tie)==E::Draining);
                R.Tick(.5f,true);
            } else {
                assert(R.Use(D::Selector)==E::Bridge && R.Use(D::Purge)==E::WrongFeed);
                assert(R.Use(D::PhaseDial)==E::Unlatched && R.Lid==0);
                assert(R.Use(D::PhaseDial)==E::Miss && !R.Ready());
                int Windows=0;
                bool Prior=false;
                for (int I=0;I<9.6f/Dt;++I) {
                    R.Tick(Dt,false);
                    const bool Both=R.Left() && R.Right();
                    if(Both && !Prior) ++Windows;
                    Prior=Both;
                }
                assert(Windows==3 && R.Lid==1);
                for (int I=0;I<4/Dt && !(R.Left() && R.Right());++I) R.Tick(Dt,false);
                assert(R.Use(D::PhaseDial)==E::Synced && R.Left() && R.Right());
            }
            assert(!R.Live() && R.Ready() && R.Use(D::Selector)==E::Isolated);
            assert(R.Use(D::Tie)==E::Raised && R.Use(D::Road)==E::Locked);
            for (int I=0;I<2.5f/Dt+1;++I) R.Tick(Dt,false);
            assert(R.Open() && R.Use(D::Road)==E::Complete && R.Finished);
            assert(R.Use(D::Road)==E::None);
        }
        Route R;
        R.Use(D::Diesel);
        float At=R.CraneX();
        for(int Sign:{1,-1}) {
            const D End=Sign==1?D::CraneEast:D::CraneWest;
            assert(R.Use(End)==E::Parked);
            assert(R.Use(Sign==1?D::CraneWest:D::CraneEast)==E::SendCrane);
            for(float T=0;T<7 && R.Direction;T+=Dt) {
                assert(R.Use(End)==E::Moving);
                R.Tick(Dt,false);
                const float Step=(R.CraneX()-At)*Sign;
                assert(Step>=-.001f && Step<=660.f*Dt+.001f);
                At=R.CraneX();
            }
            assert(R.Direction==0 && R.CraneX()==(Sign==1?4385:1570));
            assert(!R.Isolated() && R.Live());
        }
    }
    std::puts("Power: 24 fault, branch, exposure, contact and gate paths plus 8 crane trips passed.");
}

#include "../Source/DeadAir/PowerRoute.h"
#include <cassert>
#include <initializer_list>
#include <cstdio>
using namespace DAPower;
int main() {
    using D=Device;
    using E=Event;
    for (const float Dt:{1.f/30,1.f/60,1.f/144,.124f}) {
        for (const bool Fan:{false,true}) {
            Route R;
            assert(R.Use(D::Road)==E::Locked && R.Use(D::Selector)==E::Cold);
            assert(R.Tick(.3f,true)==E::Shock && R.Tick(.3f,false)==E::None);
            assert(R.Tick(.45f,true)==E::Shock && R.Tick(.42f,true)==E::Grounded);
            assert(R.Use(D::Diesel)==E::Started && R.Use(D::Tie)==E::NotReady);
            assert(R.Use(D::Selector)==E::Fan && !R.Live() && R.Use(D::PhaseDial)==E::WrongFeed);
            assert(R.Tick(4,true)==E::None && R.Exposure==0);
            if (Fan) {
                assert(R.Use(D::Purge)==E::Vent && R.Use(D::Tie)==E::Draining);
                assert(R.Use(D::Selector)==E::Draining);
                for (int I=0;I<1/Dt+1;++I) R.Tick(Dt,true);
            } else {
                assert(R.Use(D::Selector)==E::Bridge && R.Use(D::Purge)==E::WrongFeed);
                assert(R.Use(D::PhaseDial)==E::Miss && !R.Ready());
                int Windows=0;
                bool Prior=false;
                for (int I=0;I<9.6f/Dt;++I) {
                    R.Tick(Dt,false);
                    const bool Both=R.Left() && R.Right();
                    if(Both && !Prior) ++Windows;
                    Prior=Both;
                }
                assert(Windows==3);
                for (int I=0;I<4/Dt && !(R.Left() && R.Right());++I) R.Tick(Dt,false);
                assert(R.Use(D::PhaseDial)==E::Synced && R.Left() && R.Right());
            }
            assert(!R.Live() && R.Ready() && R.Use(D::Selector)==E::Isolated);
            assert(R.Use(D::Tie)==E::Raised && R.Use(D::Road)==E::Locked);
            for (int I=0;I<2.5f/Dt+1;++I) R.Tick(Dt,false);
            assert(R.Open() && R.Use(D::Road)==E::Complete && R.Finished);
            assert(R.Use(D::Road)==E::None);
        }
    }
    std::puts("Power: 8 contact, alternate feed, electrical exposure and door cases passed.");
}

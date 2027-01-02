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
                for(float T=0;T<10;T+=Dt)R.Tick(Dt,false);
                assert(!R.Weighted && R.Valve==BackPressure && R.Steam<.30f);
                assert(!R.Ready() && R.Use(D::Tie)==E::Draining);
                for(float T=0;T<.55f;T+=Dt)R.Tick(Dt,false,true);
                assert(R.Weighted && R.Steam==1 && R.Valve>BackPressure && R.Valve<1);
                const float Saved=R.Valve;
                R.Tick(9.f,false);
                assert(!R.Weighted && R.Valve==Saved && R.Steam<.30f && !R.Ready());
                for(float T=0;T<1.4f;T+=Dt)R.Tick(Dt,false,true);
                assert(!R.Weighted && R.Ready() && R.Steam>.84f);
                R.Tick(CloudSeconds,false,true);
                assert(R.Steam==0 && !R.Weighted && R.Valve==1);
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
        R.Use(Branch(R.Fault));
        R.Use(D::Selector);
        R.Tick(8,false,true);
        assert(R.Weighted && !R.Bleeding && !R.Ready() && R.Valve==0 && R.Steam==0);
        R.Use(D::Purge);
        float Elapsed=0;
        while(!R.Ready() && Elapsed<3) {R.Tick(Dt,false,true);Elapsed+=Dt;}
        assert(Elapsed>=VentSeconds-.001f && Elapsed<VentSeconds+Dt+.001f);
        assert(R.Steam>.95f && !R.Weighted && R.Ready());
        R.Tick(14,false,true);
        assert(!R.Steam && R.Use(D::Tie)==E::Raised);
    }
    assert(OnTread(TreadX,TreadY,1,true,true));
    assert(OnTread(TreadX-HalfWidth,TreadY+HalfDepth,2,true,true));
    assert(!OnTread(TreadX+HalfWidth+.1,TreadY,1,true,true));
    assert(!OnTread(TreadX,TreadY-HalfDepth-.1,0,true,true));
    assert(!OnTread(TreadX,TreadY,310,true,true));
    assert(!OnTread(TreadX,TreadY,4,false,true));
    assert(!OnTread(TreadX,TreadY,0,true,false));
    assert(Screened(TreadX,JetY-675,52,TreadX,TreadY,164,1));
    assert(Screened(TreadX-300,JetY,52,TreadX+390,JetY,94,1));
    assert(!Screened(TreadX-300,JetY,52,TreadX+390,JetY,94,.24f));
    assert(!Screened(TreadX-350,JetY,52,TreadX-246,JetY,110,1));
    assert(!Screened(TreadX-50,JetY,52,TreadX+30,JetY,143,1));
    assert(!Screened(TreadX,JetY-675,452,TreadX,TreadY,382,1));
    assert(!Screened(TreadX,JetY-675,52,TreadX,JetY-220,105,1));
    assert(!Screened(TreadX,JetY+220,52,TreadX,JetY+675,105,1));
    assert(!Screened(TreadX-500,JetY+168,104,TreadX+500,JetY+168,104,1));
    std::puts("Power: 24 switch paths, 8 crane trips, weighted exhaust, hand-offs and bounded steam sightlines passed.");
}

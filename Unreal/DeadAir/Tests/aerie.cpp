#include "../Source/DeadAir/AerieRoute.h"
#include <cassert>
#include <cstdio>
#include <set>
using namespace DAAerie;

int main() {
    int count=0;
    for(int well=0;well<3;++well) {
        Journey river,watch;
        assert(!river.Stir());
        river.Across=true;
        river.Outlet=well;
        river.Time=21.;
        assert(river.Stir() && !river.Stir());
        for(int k=0;k<800;++k) {
            watch.Time=river.Time=21.+.01*k;
            const unsigned wire=river.GustSample();
            assert(wire && wire<=200);
            watch.ReceiveGust(wire,river.Time);
            assert(watch.Drifting() && std::abs(watch.GustAge()-river.GustAge())<.041);
            for(int lane=0;lane<3;++lane)for(int j=0;j<LeafCount;++j) {
                const auto d=SampleLeaf(river.GustAge(),lane,j,well);
                if(d.Radius>0.) {
                    assert(std::isfinite(d.Place.Z));
                    if(d.Place.Z<10.)assert(lane==well && d.Place.X>129. && std::abs(d.Place.Y-Jetty(well))<1.);
                    if(d.Place.X<129.)assert(d.Place.Z>10.82);
                }
            }
        }
        river.Time=29.;
        assert(!river.GustSample());
        watch.ReceiveGust(0,river.Time);
        assert(!watch.Drifting() && river.Stir() && !river.Heard && !river.Done);
    }
    std::puts("Stillness: 93600 leaf positions, 2400 network samples, one downdraft, clear and replay.");

    // All six overhead crossing patterns, including releasing a wrong line.
    for (int weave=0;weave<6;++weave)for(int hand=0;hand<3;++hand) {
        Journey rig;
        rig.Weave=weave;
        assert(rig.CatchLine(hand,{32.,0.,3.6})==Event::Grip);
        assert(rig.CatchLine((hand+1)%3,{32.,0.,3.6})==Event::Idle);
        assert(rig.Haul({31.7,0.,3.6})==Event::Idle);
        if(rig.LoadFor(hand)==1) {
            assert(rig.Haul({27.4,0.,3.6})==Event::Tied);
            assert(rig.LadderDown && rig.HeldLine<0);
        } else {
            assert(rig.Haul({28.,0.,3.6})==Event::Crate);
            assert(!rig.LadderDown && rig.LetGo()==Event::ReturnLine && !rig.Pull);
            assert(rig.CatchLine(hand,{32,0,3.6})==Event::Grip);
            assert(rig.Haul({32.,4.,3.6})==Event::ReturnLine && rig.HeldLine<0);
        }
    }
    for(int index=0;index<6;++index) {
        Journey crew;
        crew.Order=index;
        const unsigned a=1u<<crew.Mark(0),b=1u<<crew.Mark(1),c=1u<<crew.Mark(2);
        assert(crew.Footfall(a|b)==Event::Slip && !crew.Progress);
        assert(crew.Footfall(0)==Event::Idle);
        assert(crew.Footfall(a)==Event::Step && crew.Footfall(a)==Event::Idle);
        assert(crew.Footfall(a|b)==Event::Step && crew.Footfall(b)==Event::Idle);
        assert(crew.Footfall(b|c)==Event::Released && crew.Freed());
        assert(crew.Untie()==Event::Turning);
        crew.AdvanceBridge(.2);
        for(int i=0;i<4;++i)assert(crew.Landing({60,0,10},true)==Event::Idle);
        assert(crew.TurnTime==.2 && crew.Time==.2);
    }
    std::set<int> orders;
    for (int hz:{5,30,60,144})for (int side:{-1,1})for (int index=0;index<6;++index)
    for (int end=0;end<3;++end)for (bool glass:{true,false}) {
        Journey route;
        route.Calm=side;
        route.Order=index;
        route.Outlet=end;
        orders.insert(route.Mark(0)*100+route.Mark(1)*10+route.Mark(2));
        const double dt=1./hz;
        route.Time=1.25;
        Point windy{25.,-18.*side,2.5};
        assert(std::abs(route.Wind(windy,false))>6.*std::abs(route.Wind(windy,true)));
        assert(std::abs(route.Wind(windy,false))>9.*std::abs(route.Wind({25.,18.*side,2.5},false)));
        assert(!route.Wind({31,0,3.6},false));
        assert(route.Untie()==Event::Look && route.Rotation<0.);
        assert(route.Tick(dt,{129,Jetty(end),1},false)==Event::Miss && !route.Done);
        if(glass) {
            assert(route.Observe(.7,false)==Event::Idle);
            route.Time=5.65;
            assert(route.Observe(.8,true)==Event::Idle);
            for(int i=0;i<hz*10 && !route.Saw;++i) {
                route.Tick(dt,{43.,-11.,10.},true);
                route.Observe(dt,true);
            }
            assert(route.Saw);
        }
        auto pos=[&](int i){return Point{56.5,(route.Mark(i)-1)*2.58,10.1};};
        assert(route.Tick(dt,pos(2),false)==Event::Idle);
        assert(route.Tick(dt,pos(2),true)==Event::Slip);
        assert(route.Tick(dt,pos(0),true)==Event::Step);
        assert(route.Tick(dt,pos(0),true)==Event::Idle && route.Progress==1);
        assert(route.Tick(dt,pos(2),true)==Event::Slip && route.Progress==0);
        assert(route.Tick(dt,pos(0),true)==Event::Step);
        assert(route.Tick(dt,pos(1),true)==Event::Step);
        assert(route.Tick(dt,pos(2),true)==Event::Released);
        assert(route.Untie()==Event::Turning && route.Untie()==Event::Idle);
        assert(route.Brake()==Event::TooSoon);
        bool overshot=false;
        for(int i=0;i<18*hz && !route.Docked();++i) {
            route.Tick(dt,{60,0,10},true);
            if(route.Rotation>1.3)overshot=true;
            assert(!route.Docked());
            if(overshot && route.Aligned())assert(route.Brake()==Event::Latched);
        }
        assert(overshot && route.Docked() && route.Saw==glass);
        assert(route.Brake()==Event::Idle);
        assert(route.Listen(1.,false)==Event::Idle);
        assert(route.Listen(.36,true)==Event::Idle && route.Listen(.07,false)==Event::Idle);
        assert(route.Listen(.23,true)==Event::Idle && route.Listen(.31,true)==Event::Water);
        assert(route.Tick(dt,{83.,0.,10.},true)==Event::Across);
        assert(route.Tick(dt,{129.,Jetty((end+1)%3),1.},false)==Event::Miss && !route.Done);
        assert(route.Tick(dt,{126.,Jetty(end),2.},false)==Event::Miss);
        assert(route.Tick(dt,{130.,Jetty(end),6.},false)==Event::Idle);
        assert(route.Tick(dt,{130.,Jetty(end),5.},false)==Event::Exit);
        assert(route.Tick(dt,{130.,Jetty(end),-1.},false)==Event::Idle && route.Done);
        ++count;
    }
    assert(count==288 && orders.size()==6);
    std::printf("Aerie: %d routes, lee, optical aperture, sprung oak, swing, recovery and drop.\n",count);
}

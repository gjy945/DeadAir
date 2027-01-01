#include "../Source/DeadAir/UtilityRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DAUtility;
    int treadles=0;
    for(int rate:{4,15,30,60,144})for(int n:{1,2,3,4})for(int holder=0;holder<n;++holder) {
        Route r;
        Body crew[4]={};
        const double dt=1./rate;
        crew[holder]={r.PlateX,r.PlateY,0};
        r.Advance(dt,crew,n);
        assert(!r.Diverted());
        r.Cart=r.End;r.Bridge=1.;
        assert(r.Use(Key::Send)==Result::Outbound);
        crew[holder].Z=42.;
        r.Advance(.46,crew,n);
        assert(!r.Diverted() && r.Gliding());
        crew[holder].Z=3.;
        const double stop=r.Beacon;
        for(int i=0;i<rate*7;++i)r.Advance(dt,crew,n);
        assert(r.Weighted && r.Pedal==1. && r.Bait().X==Route::TestX && !r.Gliding());
        assert(!r.Connected && r.Beacon==stop);
        if(n>1){
            crew[(holder+1)%n]=crew[holder];
            crew[holder].X+=80.;
            r.Advance(.7,crew,n);
            assert(r.Weighted && r.Beacon==stop);
        }
        for(auto& foot:crew)foot.Y-=123.;
        r.Advance(4.4,crew,n);
        assert(!r.Weighted && r.Diverted() && r.Pedal==0. && r.Beacon==stop);
        r.Advance(1.,crew,n);
        assert(r.Gliding() && std::abs(r.Beacon-stop-73.)<1.e-6);
        r.Advance(12.,crew,n);
        assert(r.Connected);
        crew[holder]={r.PlateX,r.PlateY,0.};
        r.Advance(.5,crew,n);
        assert(r.Connected && r.Diverted());
        r.Retry();
        assert(!r.Diverted() && !r.Weighted && r.Connected);
        ++treadles;
    }
    std::printf("Utility: %d treadle handoffs, height, overrun and latched calls passed.\n",treadles);
    for(int n=2;n<=4;++n)for(int front=0;front<n;++front) {
        Body team[4]={};
        Route r;
        r.Vented=r.Released=true;
        team[front]={r.Start+110.,20.,240.};
        for(int j=0;j<60;++j)r.Advance(1./60.,team,n);
        assert(r.Cart==r.Start && r.Clock>.99 && r.Clock<1.01);
        team[front]={r.Start+121.,380.,240.};
        r.Advance(.2,team,n);
        assert(r.Cart>r.Start);
        for(int j=0;j<2;++j) {
            r.Panels[j]=.84;r.Open[j]=0.;
            team[front]={Portal(j),2000.+Sign(j)*249.,0.};
            r.Advance(.2,team,n);
            assert(r.Panels[j]==1. && r.Open[j]==1.);
        }
        r.Advance(.1,nullptr,0);
    }
    int trips=0;
    for (int Hz:{5,30,60,144}) for(int line:{0,1}) for (int office:{0,1}) {
        Route r;
        r.Live=line;
        r.Office=office;
        auto pass=[&](double seconds,double x=1850.,double y=-158.,double z=240.,bool blocked=false) {
            for (double t=seconds;t>1.e-7;) {
                const double frame=std::min(t,1./Hz);
                const int n=int(std::ceil(frame*60.));
                for(int i=0;i<n;++i) r.Step(frame/n,x,y,z,blocked);
                t-=frame;
            }
        };
        assert(r.Use(Key::Brake)==Result::Locked && r.Use(Key::Send)==Result::Locked);
        assert(r.Use(Key::Phone)==Result::Locked && !r.Ready());
        assert(r.Dial(line)>0 && r.Dial(!line)<0);
        assert(r.Use(line?Key::West:Key::East)==Result::Wrong && r.Rattle>0.);
        assert(r.Use(line?Key::East:Key::West)==Result::Vent);
        assert(r.Use(Key::Brake)==Result::Rolling);
        pass(3.);
        assert(r.Cart>2650 && r.Cart<2780 && r.Safe==1 && r.Dial(line)<-50.);
        assert(r.Grade()<-.08 && Height(r.Cart)<220.);
        const double at=r.Cart;
        pass(1.,at+160,16,Height(at));
        assert(r.Cart==at && r.Speed==0.);
        pass(1.,at+900.,400.,0.,true);
        assert(r.Cart==at && r.Speed==0.);
        pass(1.5);
        assert(r.Cart>at+200.);
        assert(r.Use(Key::Brake)==Result::Braking);
        pass(2.);
        assert(!r.Released && r.Speed==0. && !r.Docked());
        r.Retry();
        assert(r.Released);
        pass(14.);
        assert(!r.Ready());
        pass(7.);
        assert(r.Docked() && r.Ready() && r.Speed==0. && !r.Released && r.Grade()==0.);
        assert(r.Use(Key::Brake)==Result::Ignore);
        pass(.2,8594,-96,0);
        assert(r.Safe==2 && r.Use(Key::Phone)==Result::Locked);
        assert(r.Use(Key::Send)==Result::Outbound);
        pass(4.,9172,1984,0);
        assert(r.Safe==3 && r.Gliding() && std::abs(r.Beacon-10880.)<.01);
        assert(!r.Connected && r.Use(Key::Phone)==Result::Locked);
        assert(r.Use(Key::Recall)==Result::Inbound);
        pass(6.,8676,0,0);
        assert(r.Safe==3 && r.Beacon==Route::Home && !r.Gliding());
        assert(r.Use(Key::Send)==Result::Outbound);
        pass(18.);
        assert(r.Beacon==Route::Far && !r.Gliding() && r.Connected);
        r.Retry();
        pass(1.);
        assert(r.Beacon<Route::Far && r.Gliding());
        for (int i:{0,1}) {
            const Key key=i?Key::RightDoor:Key::LeftDoor;
            pass(.46,Portal(i),2000+Sign(i)*212.,0.);
            assert(r.Panels[i]==0. && !r.Open[i]);
            assert(r.Use(key)==Result::Door);
            pass(.25);
            assert(r.Panels[i]>.29 && r.Panels[i]<.36);
            r.Use(key);
            pass(.45);
            assert(r.Panels[i]==0);
            r.Use(key);
            pass(1.);
            assert(r.Panels[i]==1);
            r.Use(key);
            pass(1.,Portal(i),2000+249*Sign(i),0.);
            assert(r.Panels[i]==1);
        }
        assert(r.Use(Key::Phone)==Result::Finish && r.Done);
        assert(r.Use(Key::Phone)==Result::Ignore);
        Regard look;
        for (int i=0;i<2*Hz;++i) {
            assert(look.Calm(1./Hz,true,false,.97,22,(i%2?1.:-1.)*22./Hz));
            assert(!look.Released());
        }
        assert(!look.Calm(1./Hz,true,false,1.,199.,-199./Hz));
        assert(!look.Calm(.08,true,true,1.,60.,4.));
        assert(!look.Calm(.08,true,false,1.,430.,4.));
        assert(!look.Calm(.08,true,false,.73,0.,0.));
        assert(!look.Calm(.08,false,false,1.,0.,0.));
        for (int i=0;i<2*Hz;++i) look.Calm(1./Hz,true,false,.96,96.,96./Hz);
        assert(look.Released());
        ++trips;
    }
    std::printf("Utility: %d pressure, brake, obstruction, bridge, light, door and gaze runs.\n",trips);
}

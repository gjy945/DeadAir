#include "../Source/DeadAir/OfficeRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAOffice;
using S=Station;
using E=Event;
static void check(int hz,int pair,int file,int line) {
    Route r;
    r.Seed(pair,file,line);
    const double dt=1./hz;
    auto tick=[&](double seconds,Operator p={},int occupied=0) {
        bool alarm=false;
        for(int i=0;i<int(std::round(seconds*hz));++i) alarm|=r.Advance(dt,p,occupied);
        return alarm;
    };
    auto use=[&](S s,int i=0,Operator p={}) {return r.Use({s,i},p);};
    assert(use(S::Lens)==E::Locked && use(S::Gate)==E::Locked && use(S::Cord)==E::Locked);
    for (int i=0;i<4;++i) {
        assert(!r.Open[i]);
        tick(.25,{PortX(i),PortY(i)});
        assert(r.Panel[i]==0.);
        assert(use(S::Door,i)==E::Slide);
        tick(.82);
        assert(r.Panel[i]==1.);
        use(S::Door,i);tick(.4,{PortX(i),PortY(i)});
        assert(r.Open[i]);
        use(S::Door,i);tick(.4,{},1<<i);
        assert(r.Open[i]);
        use(S::Door,i);tick(.8);
        assert(r.Panel[i]==0.);
    }
    int marks=0;
    for(int i=0;i<4;++i) {
        if (r.Black(i)) {
            ++marks;
            assert(use(S::Pane,i)==(marks==1?E::Stamp:E::Both));
            assert(use(S::Pane,i)==E::None);
        } else assert(use(S::Pane,i)==E::Glare && !r.Marked(i));
    }
    assert(marks==2 && use(S::Cord)==E::Lower);
    assert(use(S::Glass)==E::Print && use(S::File,(file+1)%3)==E::Empty);
    assert(use(S::File,file)==E::Negative);
    assert(use(S::Bag,0,{0,0,165,false,true})==E::Light && !r.BagOpen);
    assert(use(S::Bag)==E::OpenBag && use(S::Slot)==E::Low);
    assert(use(S::Slot,0,{0,0,96,true})==E::Loaded);
    r.Retry();
    assert(!tick(.8,{3790,-1600,97,true}));
    assert(tick(.8,{3790,-1600,97,true,true}));
    r.Retry();
    assert(tick(.8,{3790,-1600}));
    assert(use(S::Shade)==E::Cover);
    tick(1.2);
    r.Retry();
    assert(!tick(.8,{3790,-1600}) && r.Slat==1. && r.Cover==1.);
    assert(use(S::Bath,1)==E::Image && use(S::Bath,2)==E::Spoil && !r.Wash);
    assert(use(S::Bath,1)==E::Image && use(S::Bath,0)==E::Rinse && use(S::Bath,2)==E::Fix);
    const int echo=r.Crossed();
    const int spare=3-line-echo;
    assert(echo!=line && !r.OffHook(echo));
    assert(r.LitPhone(3.4)==line && r.LitPhone(1.9)==-1 && r.LitPhone(1.6)==echo);
    assert(r.LitPhone(1.31)==-1 && r.LitPhone(1.1)==echo && r.LitPhone(.79)==-1);
    int sounds=0;
    for(double left=Route::Cycle;left>0.;left-=dt)sounds+=r.EchoBegins(left,left-dt);
    assert(sounds==1 && !r.EchoBegins(1.56,1.01));
    assert(use(S::Phone,echo)==E::Static && r.OffHook(echo) && !r.OffHook(line));
    assert(!r.EchoBegins(2.,1.4) && r.LitPhone(1.65)==-1 && r.LitPhone(1.1)==-1);
    r.Retry();
    assert(use(S::Phone,echo)==E::None && r.Alarm==0. && r.LitPhone(3.)==line);
    assert(use(S::Phone,spare)==E::Static && use(S::Phone,line)==E::Live);
    assert(r.LitPhone(3.4)==-1 && !r.EchoBegins(2.,1.5));
    assert(use(S::Spool)==E::Start);
    tick(2.);assert(use(S::Spool)==E::Miss);
    use(S::Spool);tick(6.);assert(use(S::Spool)==E::Miss);
    use(S::Spool);tick(10.);assert(r.Broken() && use(S::Spool)==E::Cut);
    assert(use(S::Lens,0,{4620,1090})==E::OffAxis && use(S::Lens,0,{4664,1200,90,true})==E::OffAxis);
    assert(use(S::Lens,0,{4664,1111,90,true})==E::Pass);
    assert(use(S::Test)==E::Divert && use(S::Test)==E::None);
    r.Retry();
    tick(1.,{8030,27});
    assert(r.Step==Stage::Boarding && use(S::Gate)==E::Unlatch);
    tick(1.,{7980,421});
    assert(r.Step==Stage::Passage && r.Gate==1.);
    tick(.5,{7980,-24});
    assert(r.Step==Stage::End && use(S::Gate)==E::None);
}
int main() {
    for(int n=2;n<=4;++n)for(int hot=0;hot<n;++hot) {
        Route r;
        r.Step=Stage::Washing;
        double leaks[4]={};
        Visitor team[4]={};
        for(int i=0;i<n;++i)team[i]={{3773.,-1410.,82.,true,i==hot},&leaks[i]};
        for(int i=0;i<4;++i)assert(r.AdvanceGroup(.1,team,n)<0);
        assert(r.AdvanceGroup(.1,team,n)==hot && r.Clock==.5);
        for(int i=0;i<n;++i)assert(leaks[i]==(i==hot?.5:0.));
        r.Shaded=true;
        r.AdvanceGroup(1.,team,n);
        assert(leaks[hot]==0.);
        for(int i=0;i<4;++i) {
            team[hot].Pose={PortX(i),PortY(i)};
            r.Panel[i]=.4;
            r.AdvanceGroup(.4,team,n);
            assert(r.Open[i] && r.Panel[i]==1.);
        }
        r.Step=Stage::Passage;
        team[hot].Pose={8000.,0.};
        r.AdvanceGroup(1.,team,n);
        assert(r.Step==Stage::End);
    }
    assert(Unwatched(-.9,true) && !Unwatched(-.9,false) && !Unwatched(.85,true));
    assert(OnWalk(6550,-40) && !OnWalk(6550,95) && !OnWalk(5300,0));
    for (int hz:{5,30,60,144}) for(int pair=0;pair<6;++pair)
        for(int file=0;file<3;++file)for(int line=0;line<3;++line)check(hz,pair,file,line);
    std::puts("Office: 216 rates, glass, drawer, crossed call and receiver combinations.");
}

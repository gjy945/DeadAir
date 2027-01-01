#include "../Source/DeadAir/DesertRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAErg;
using R=Reply;
using D=Thing;
using S=Step;
static void group(int count) {
    Survey world;
    Walker players[4]{};
    auto& last=players[count-1];
    const Point rock{3000.,-1600.},shade{13290.,-1120.};
    assert(world.Operate({D::Bottle},rock,last)==R::Kit);
    for(int i=0;i<count;++i)assert(world.Operate({D::Refill},rock,players[i])==R::Full);
    assert(world.Operate({D::Splash},rock,last)==R::Scatter);
    world.Time=89.;
    for(int tick=0;tick<10;++tick) {
        world.AdvanceSky(.1);
        for(int i=0;i<count;++i)world.Expose(.1,rock,i!=count-1,players[i]);
    }
    assert(std::abs(world.Time-90.)<1.e-7 && last.Heat>0. && last.Water==2);
    for(int i=0;i<count-1;++i)assert(players[i].Heat==0. && players[i].Water==3);
    assert(world.Operate({D::Refill},rock,last)==R::Full && last.Heat==0. && last.Water==3);
    world.At=S::Stars;
    assert(world.Operate({D::Scope},shade,last)==R::Focus && !players[0].Viewing);
    assert(world.Operate({D::Beacon},shade,players[0])==R::None);
    assert(world.Operate({D::Scope},shade,players[0])==R::Focus);
    assert(world.Operate({D::Beacon},shade,last)==R::Found && !last.Viewing);
    assert(world.Expose(.1,shade,false,players[0])==R::Away && !players[0].Viewing);
    assert(world.Operate({D::Catch},shade,players[0])==R::Open);
    world.AdvanceSky(2.);
    assert(world.Expose(.1,{16610,-900},false,last)==R::Exit);
    assert(world.Expose(.1,{16610,-900},false,players[0])==R::None);
}
static void wet(double time,double lifetime,int rate) {
    Survey w;Walker a,b;
    w.At=S::Survey;w.Time=time;a.Water=b.Water=3;
    const Point home={5300.,-460.};
    auto pour=[&](Walker& who,double x,double y) {
        return w.Operate({D::Soak,0,{home.X+x,home.Y+y}},home,who);
    };
    assert(pour(a,0.,0.)==R::None && a.Water==3);
    w.InStorm=true;
    assert(pour(a,250.,0.)==R::None && a.Water==3);
    assert(pour(a,0.,0.)==R::Soaked && a.Water==2 && b.Water==3);
    assert(std::abs(w.Pool[0].Until-time-lifetime)<.001);
    assert(pour(a,60.,-20.)==R::Saturated && a.Water==2);
    assert(w.Blocked({4800.,-460.},{5800.,-460.}));
    assert(!w.Blocked({4800.,-303.},{5800.,-303.}));
    assert(!w.Blocked(home,{5600.,-460.}) && w.Blocked({5500.,-460.},home));
    assert(pour(b,0.,179.)==R::Soaked && pour(b,-177.,0.)==R::Soaked);
    assert(pour(b,161.,0.)==R::Saturated && a.Water==2 && b.Water==1);
    b.Water=0;assert(pour(b,0.,0.)==R::Dry);
    for(int frame=0;frame<int(lifetime*rate)-1;++frame)w.AdvanceSky(1./rate);
    assert(w.Blocked({4800.,-460.},{5800.,-460.}));
    w.AdvanceSky(2./rate);
    assert(!w.Blocked({4800.,-460.},{5800.,-460.}));
}
int main() {
    for(int rate:{5,30,60,144,240}) {
        wet(16.,9.,rate);wet(94.,7.,rate);wet(202.,12.,rate);
    }
    puts("Wadi: 15 day, night, dawn, wet passage, evaporation and shared canteen checks");
    for(int n=2;n<=4;++n)group(n);
    const Point scope{13290,-1120}, edge{16610,-900}, bluff{3000,-1600};
    assert(Refuge(scope) && !Refuge(bluff) && Refuge({4680,-4100}));
    assert(!Sees(-1,20,true,false) && !Sees(.9,100,false,false));
    assert(!Sees(.98,320,true,true) && Sees(.8,3960,true,false));
    assert(Sky(0).Temperature==35 && Sky(98).Temperature==70 && Sky(215).Temperature==-30);
    for (const int hz:{5,30,60,144}) for(int key=0;key<3;key++) for(int star=0;star<3;star++) for(bool first:{false,true}) {
        Survey r;
        r.Key=key;r.Star=star;
        const double dt=1./hz;
        const auto use=[&](Thing t,int n=0){return r.Act({t,n},scope);};
        assert(r.Checkpoint()==0 && use(D::Catch)==R::Hint && use(D::Draw)==R::Hint && use(D::Splash)==R::Dry);
        assert(use(D::Bottle)==R::Kit && use(D::Bottle)==R::None);
        for(int i=0;i<3;++i)assert(use(D::Splash)==R::Scatter);
        assert(use(D::Splash)==R::Dry && use(D::Refill)==R::Full && r.Water==3);
        if (first) assert(use(D::Bearing)==R::Compass);
        assert(use(D::Pour)==R::Measure && !r.Large && !r.Small);
        for(auto t:{D::Draw,D::Pour,D::Drain,D::Pour,D::Draw}) assert(use(t)==R::Measure);
        assert(r.Small==2 && r.Large==5);
        assert(use(D::Pour)==(first?R::Both:R::Balanced));
        if (!first) assert(use(D::Bearing)==R::Both);
        assert(r.Large==4 && r.Small==3 && r.At==S::Court && r.Checkpoint()==1);
        assert(use(D::Channel,(key+1)%3)==R::Short && use(D::Channel,key)==R::Tide);
        assert(use(D::Line)==R::Hint);
        for(int i=0;i<2*hz;i++)r.Advance(dt,scope);
        assert(r.Float==1 && r.Rock==1 && use(D::Line)==R::Rig && r.Checkpoint()==2);
        r.Time=3.;
        assert(use(D::Peg)==R::Loose);
        for(int i=0;i<5*hz && r.At==S::Signal;i++){r.Advance(dt,scope);use(D::Peg);}
        assert(r.At==S::Stars);
        for(int i=0;i<9*hz;++i)r.Advance(dt,scope);
        assert(r.Flag==1 && r.InStorm && r.Heat==0);
        assert(r.Act({D::Scope},bluff)==R::Hint && use(D::Beacon,star)==R::None);
        assert(use(D::Scope)==R::Focus && r.Advance(dt,bluff)==R::Away);
        assert(use(D::Scope)==R::Focus && use(D::Beacon,(star+2)%3)==R::Wrong);
        assert(use(D::Beacon,star)==R::Found && r.Checkpoint()==3);
        r.Recover();
        assert(r.At==S::Door && r.Grace>0 && r.Key==key && r.Star==star && r.Measured);
        assert(use(D::Catch)==R::Open && r.Advance(dt,edge)!=R::Exit);
        for(int i=0;i<2*hz;i++)r.Advance(dt,{16610,-650});
        assert(r.Bolt==1 && r.At==S::Pass && r.Advance(dt,edge)==R::Exit);
        assert(use(D::Catch)==R::None);
        for(double start:{67.,186.}) {
            Survey exposed,shade;
            exposed.At=shade.At=S::Survey;
            exposed.Time=shade.Time=start;
            bool warned=false,hit=false;
            for(int i=0;i<56*hz;i++) {
                auto event=exposed.Advance(dt,bluff);
                shade.Advance(dt,bluff,true);
                if(event==R::Shelter)warned=true;
                if(event==(start==67.?R::Heat:R::Cold)){hit=true;break;}
            }
            assert(warned && hit && (start!=67. || shade.Heat<.01));
            exposed.Recover();
            for(int i=0;i<7*hz;i++) exposed.Advance(dt,bluff);
            assert(exposed.Heat<.02 && !exposed.Warned);
        }
    }
    std::puts("Desert: 72 combinations, either landmark first, thermal shelter, storm and capstan.");
}

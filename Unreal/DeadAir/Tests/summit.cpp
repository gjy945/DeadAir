#include "../Source/DeadAir/SummitRoute.h"
#include <cassert>
#include <cstdio>
using namespace DASummit;
using E=Event;
using S=Stage;
using I=Item;
int main() {
    int samples=0;
    for(int lane:{0,1})for(int rate:{15,24,30,60,144})for(double phase:{1.2,3.,6.9,7.7}) {
        Rescue load,late;
        load.At=S::Glacier;
        load.Time=30.+7.5*lane;
        assert(load.Act({I::Spreader,lane})==E::TooNarrow && load.ProppedLane==-1);
        assert(load.Act({I::Spreader,2})==E::None);
        load.Time+=phase;
        const double initial=load.Opening(lane);
        assert(initial>=2.32 && load.Act({I::Spreader,lane})==E::Propped);
        assert(load.Opening(lane)==initial && load.Act({I::Spreader,1-lane})==E::None);
        for(int step=0;step<=11*rate;++step) {
            const double before=load.Opening(lane);
            load.Weather(1./rate);
            assert(std::abs(load.Opening(lane)-before)<3.7/rate);
            const unsigned bits=load.StayBits();
            assert(!(bits&0x1fffff));
            late.Time=load.Time;late.ReadStay(bits|0x1fffff,load.Time);
            assert(late.ProppedLane==lane && std::abs(late.Opening(lane)-load.Opening(lane))<.045);
            assert(load.Opening(1-lane)==Gap(load.Time,1-lane));
            if(step<rate*8)assert(!load.Pinched({158.,LaneY(lane)+.72}));
            ++samples;
        }
        assert(load.Stay(lane)==0. && late.Stay(lane)==0. && late.ProppedLane==lane);
        load.Recover();assert(load.ProppedLane==-1);
    }
    std::printf("Spreader: %d stepped openings, both lanes, one charge, late join, bleed and retry.\n",samples);
    assert(Temperature(599.999)==-9 && Temperature(600.)==-24 && Temperature(1200.)==-35);
    assert(Temperature(1800.)==-46 && Temperature(3600.)==-64 && Temperature(7200.)==-88);
    assert(PlankHeight(65.)==Deck-1.04 && std::abs(PlankHeight(72.68)-Deck)<.001);
    assert(!Brace({65,8},true) && !Brace({55.5,8},false) && Brace({74.45,8},true));
    assert(Lee({87,-15}) && Lee({90,6}) && !Lee({95,6}) && !Lee({87,-9}));
    // A single gust and one avalanche front are sampled by four climbers.
    for(int count:{2,3,4}) {
        Rescue peak,member[4];
        peak.At=S::Crossing;
        peak.Weather(.12);
        for(int i=0;i<count;++i) {
            Walker w{{65,8},15.2,true,false,false,i>0};
            assert(peak.Assess(.12,w,member[i])==(i==0?E::Arrested:E::None));
            assert((member[i].Arrest>0.)==(i==0));
        }
        assert(peak.Time==.12);
        peak.At=S::Slide;
        peak.Weather(12.);
        for(int i=0;i<count;++i) {
            Walker w{{87,-15},21.};
            w.Occluded=i%2;
            assert(peak.Assess(12.,w,member[i])==(i%2?E::None:E::Buried));
        }
        assert(peak.Settle() && !peak.Settle() && peak.SlideAge==12.);
        peak.At=S::Glacier;
        peak.Weather(17.);
        for(int i=0;i<count;++i) {
            Walker w{{147,-9},34.,i==0};
            assert(peak.Assess(17.,w,member[i])==(i==0?E::Breath:E::None));
            assert(member[i].ShortBreath==(i==0));
        }
    }
    int routes=0;
    for(int hz:{5,30,60,144})for(int drift=0;drift<3;++drift)for(int anchor=0;anchor<2;++anchor)
    for(int channel=140;channel<=148;++channel)for(int lane:{0,1})for(bool dog:{true,false}) {
        const double dt=1./hz;
        Rescue q;
        q.Channel=channel;q.Pocket=drift;q.GoodAnchor=anchor;q.Occupied=dog;
        q.Azimuth=lane?34:-31;
        auto use=[&](I id,int n=0){return q.Act({id,n});};
        Walker w{{4,0},Deck};
        assert(q.Checkpoint()==0 && use(I::Send)==E::Hint && use(I::Drift)==E::Hint);
        assert(use(I::Receiver)==E::Picked && use(I::Receiver)==E::None);
        assert(q.Signal(Cache[drift])==1. && q.Signal(Cache[(drift+1)%3])<.5);
        assert(use(I::Drift,(drift+1)%3)==E::Rock && use(I::Drift,drift)==E::Buckle && q.Checkpoint()==1);
        w.Feet={65,8};
        assert(use(I::Anchor,1-anchor)==E::Weak && q.Advance(dt,w)==E::Unclipped);
        assert(use(I::Anchor,anchor)==E::Tied && q.Signal(Cache[drift])==0.);
        w.Height=Deck-8.;assert(q.Advance(dt,w)==E::Fall);q.Recover();
        assert(q.At==S::Crossing && q.Checkpoint()==1 && use(I::Lanyard)==E::None);
        w.Height=Deck;w.Running=true;w.Braced=true;q.Time=0.;
        assert(q.Advance(dt,w)==E::None && q.Arrest==0.);
        w.Braced=false;assert(q.Advance(dt,w)==E::Arrested && q.Arrest>1.);
        w.Running=false;
        for(double x=57.;x<73.6;x+=dt*2.8) {
            w.Feet={x,8};w.Height=PlankHeight(x);
            const auto e=q.Advance(dt,w);assert(e==E::None || e==E::Across);
        }
        assert(q.At==S::Release && q.Checkpoint()==2);
        assert(use(I::Lanyard)==E::Rumble && use(I::Lanyard)==E::None);
        w.Feet={90,-6};
        assert(q.Advance(10.,w)==E::Buried);q.Recover();
        assert(q.At==S::Release && q.SlideAge==0. && use(I::Lanyard)==E::Rumble);
        w.Feet=lane?Point{87,-15}:Point{90,6};
        assert(q.Advance(10.,w)==E::Buried);q.Recover();
        assert(use(I::Lanyard)==E::Rumble);w.Occluded=true;
        int clear=0;
        for(int i=0;i<12*hz;++i) {
            const auto e=q.Advance(dt,w);assert(e==E::None || e==E::Clear);clear+=e==E::Clear;
        }
        assert(clear==1 && q.Checkpoint()==3);
        w.Feet=Tent;w.Occluded=false;w.Low=true;
        assert(q.Advance(dt,w)==E::None && !q.Disturbed && !q.HoundAwake());
        assert(use(I::Tag)==E::Read && q.At==S::Glacier && q.Channel==channel);
        w.Low=false;
        assert(q.Advance(dt,w)==(dog?E::Bark:E::None) && q.HoundAwake()==dog);
        Rescue saved=q;saved.Recover();
        assert(!saved.HoundAwake() && saved.At==S::Glacier && saved.Disturbed);
        int frozen=0;
        for(int i=0;i<16*hz;++i)frozen+=q.Advance(dt,w)==E::Frozen;
        assert(frozen==int(dog) && !q.HoundAwake());
        w.Feet={156.,LaneY(lane)};q.Time=lane?7.5:0.;
        assert(q.Advance(dt,w)==E::Squeezed);
        q.Recover();q.Time=lane?9.25:1.75;
        for(double x=150.85;x<166.;x+=3.*dt) {
            w.Feet.X=x;const auto e=q.Advance(dt,w);
            assert(e==E::None || e==E::Ridge);
        }
        assert(q.At==S::Relay && q.Checkpoint()==4 && use(I::Tag)==E::Read && q.At==S::Relay);
        w.Feet={179.,5.};w.Running=true;
        int warn=0,recover=0;
        for(int i=0;i<hz*22;++i)warn+=q.Advance(dt,w)==E::Breath;
        assert(warn==1 && q.Hypoxia==1.);
        w.Running=false;
        for(int i=0;i<hz*11;++i)recover+=q.Advance(dt,w)==E::Air;
        assert(recover==1 && q.Hypoxia==0.);
        assert(use(I::Send)==E::Static && use(I::Dish)==E::Aim);
        q.DishYaw=q.Azimuth+360.;assert(use(I::Dish)==E::Lost);
        if(q.Dial==channel)assert(use(I::Down)==E::Tuning);
        assert(use(I::Send)==E::Static && q.Reception()<.5);
        for(int i=0;i<9 && q.Dial!=channel;i++)assert(use(I::Up)==E::Tuning);
        assert(q.Reception()>.99 && use(I::Send)==E::Reply && q.At==S::Escape);
        w.Feet={232.3,6.};w.Height=39.;assert(q.Advance(dt,w)==E::Fall);
        q.Recover();assert(q.At==S::Escape && q.Checkpoint()==4);
        w.Height=49.1;assert(q.Advance(dt,w)==E::None);
        w.Feet.Y=0.;assert(q.Advance(dt,w)==E::Exit && q.Advance(dt,w)==E::None);
        assert(use(I::Tag)==E::None && q.At==S::End);
        ++routes;
    }
    std::printf("Summit: %d routes, both anchors, belay, avalanche sweep, tent, ice, air and radio.\n",routes);
}

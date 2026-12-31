#include "../Source/DeadAir/TideRoute.h"
#include <cassert>
#include <cstdio>
int main() {
    using namespace DATide;
    using D=Device;using R=Result;
    int Count=0;
    for(int Hz:{5,30,60,144}) for(int Sea:{0,1}) for(double Mark:{.26,.425,.59})
    for(bool Bypass:{false,true}) for(bool Overshoot:{false,true}) {
        State S;
        S.Sea=Sea;S.Mark=Mark;
        const double Dt=1./Hz;
        auto Wait=[&](double Sec){for(int I=0;I<Sec*Hz;++I) S.Tick(Dt);};
        assert(S.Use(D::Phone)==R::Flooded && S.Use(D::Brake)==R::Airlock);
        assert(S.Use(Sea?D::West:D::East)==R::Rattle && !S.Vented);
        assert(S.Use(Sea?D::East:D::West)==R::Vent);
        Wait(.7);
        assert(S.Use(D::Brake)==R::Slip && !S.Latched);
        for(int I=0;I<Hz*3 && !S.Aligned();++I) S.Tick(Dt);
        assert(S.Use(D::Brake)==R::Lower && S.Use(D::Brake)==R::Quiet);
        Wait(2.);
        assert(S.Sash==1. && !S.Docked() && S.Use(D::Anchor)==R::Quiet);
        Wait(2.);
        assert(S.Docked() && S.Use(D::Anchor)==R::Drop && S.Use(D::Anchor)==R::Quiet);
        if (Bypass) assert(S.Use(D::Bypass)==R::Slow);
        assert(S.Use(D::Waste)==R::Empty);
        for (int I=0;I<Hz*18 && !S.Between();++I) S.Tick(Dt);
        assert(S.Between() && S.Use(D::Feed)==R::Fighting);
        Wait(3.);
        assert(!S.Drained && S.Chain==1.);
        if (Overshoot) {
            assert(S.Use(D::Feed)==R::Empty);
            Wait(15.);
            assert(!S.Drained && S.Water==.02 && S.Use(D::Waste)==R::Shut);
            assert(S.Use(D::Feed)==R::Fill);
            for(int I=0;I<Hz*18 && !S.Between();++I) S.Tick(Dt);
            assert(S.Between() && S.Use(D::Feed)==R::Shut);
        } else {
            assert(S.Use(D::Waste)==R::Fill && S.Use(D::Feed)==R::Shut);
        }
        Wait(1.);
        assert(!S.Drained && S.Use(D::Phone)==R::Flooded);
        int Open=0;
        for(int I=0;I<Hz*5;++I) if (S.Tick(Dt)==R::Open) ++Open;
        assert(Open==1 && S.Drained && S.Door==1.);
        assert(S.Use(D::Feed)==R::Quiet && S.Use(D::Phone)==R::End && S.Finished);
        assert(S.Use(D::Phone)==R::Quiet);
        ++Count;
    }
    for(int Hz:{5,30,60,144})for(double Mark:{.26,.425,.59})for(int Move:{0,1,2,3,4}) {
        const double Dt=1./Hz;
        State S;
        S.Vented=S.Latched=true;S.Mark=Mark;S.Bridge=1.;
        if(Move==0)S.Time=1.94;
        assert(S.Taut()==(Move!=0));
        assert(S.Use(D::Anchor)==R::Drop && S.Siphon==(Move!=0));
        assert(!S.Taut() && S.Use(D::Anchor)==R::Quiet);
        for(int i=0;i<Hz*.63;++i)S.Tick(Dt);
        assert(S.Water==.86);
        if(Move==2)assert(S.Use(D::Bypass)==R::Slow);
        if(Move==3)assert(S.Use(D::Feed)==R::Fill);
        if(Move==4)assert(S.Use(D::Waste)==R::Empty);
        assert(S.Siphon==(Move==1));
        int Open=0;
        for(int i=0;i<Hz*12;++i)if(S.Tick(Dt)==R::Open)++Open;
        assert(S.Drained==(Move==1) && Open==int(Move==1));
        if(Move==1)assert(S.Door==1. && S.Water==Mark && S.Use(D::Phone)==R::End);
        if(Move==0 || Move==2)assert(S.Water==.86);
    }
    std::puts("Tide: 60 crest, slack, manual override and drain sequences passed");
    std::printf("Tide: %d tide, brake, flow, overshoot and bypass cases passed\n",Count);
}

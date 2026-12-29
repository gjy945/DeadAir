#include "../Source/DeadAir/DiveRoute.h"
#include <cassert>
#include <iostream>

using namespace DADive;
int main() {
    using R=Result;
    int paths=0;
    for(int Hz:{24,30,50,60,120,144})for(int Harpoon:{0,1}) {
        const double Dt=1./Hz;
        Descent D;
        assert(D.Door()==R::Slip && D.Rope()==R::None);
        assert(D.Tie()==R::Rig && D.Door()==R::Unlatch);
        assert(D.Tie()==R::None && D.Rope()==R::None);
        for(int i=0;i<2*Hz;++i)D.Step(Dt,5.,false);
        assert(D.Ready() && D.Rope()==R::Down);
        for (int N=0;N<3;++N) {
            const int Sign=N==1?1:-1;
            if(N)assert(D.Rope()==(N==1?R::Up:R::Down));
            const double Before=D.Time;
            double Prev=D.Tilt();
            while (D.Moving()) {
                assert(D.Rope()==R::None);
                D.Step(Dt,1.,false);
                assert((D.Tilt()-Prev)*Sign>=0.);
                Prev=D.Tilt();
                assert(D.Time-Before<2.41);
            }
            assert(D.Time-Before>=2.36-1.e-6 && D.Swimming()==(N!=1));
        }
        assert(!D.Hears(6.,false,false,0.) && D.Hears(6.,false,true,-5.));
        assert(!D.Hears(24.,false,true,-12.) && D.Hears(24.,true,true,-12.));
        assert(!D.Hears(3.,true,true,1.3) && !D.Hears(1.,true,true,-42.));
        assert(D.Winch()==R::Snag && D.Project()==R::Empty && D.Leave()==R::None);
        Descent Clash=D;
        assert(Clash.Salvage()==R::Barbed && Clash.Strike(3.,1.)==R::None);
        Clash.Track=4.;
        assert(Clash.Strike(10.,1.)==R::None && Clash.Strike(3.,-.5)==R::None);
        assert(Clash.Strike(3.,1.)==R::Repel && !Clash.Loose && Clash.Echo>0. && Clash.Tar>0.);
        assert(Clash.Breath==88. && !Clash.Hears(1.,true,true,0.) && Clash.Strike(1.,1.)==R::None);
        if (Harpoon) {
            assert(D.Salvage()==R::Barbed && D.Winch()==R::Quiet);
        } else {
            D.Track=4.;
            assert(D.Sound()==R::Ring && D.Track==0. && !D.Hears(1.,true,true,-3.));
            assert(D.Sound()==R::None && D.Winch()==R::Freed);
        }
        for(int i=0;i<19*Hz;++i)D.Step(Dt,-9.,true);
        assert(std::abs(D.Breath-(96.-19.*1.68))<1.e-7);
        assert(D.Bottle()==R::Refill && D.Bottle()==R::None && D.Breath==96.);
        assert(D.Sees(21.,true,-48.) && !D.Sees(21.,false,-48.));
        assert(D.Project()==R::Hook && D.Throw(false)==R::LineShort && D.Break()==R::None);
        assert(D.Project()==R::Hook && D.Throw(true)==R::Cast && !D.Sees(2.,true,-52.));
        int Misses=0;
        for (int i=0;i<20*Hz;++i)Misses+=D.Step(Dt,-52.,false)==R::Miss;
        assert(Misses==1 && D.Leave()==R::None);
        assert(D.Project()==R::Hook && D.Throw(true)==R::Cast && D.Break()==R::Strike);
        assert(D.Break()==R::None && D.Project()==R::None);
        D.Restart();
        assert(D.Clear && D.Charged && D.Torn && D.Breath==96. && !D.Set && D.Spear==bool(Harpoon));
        assert(D.Leave()==R::Escape && D.Leave()==R::None);
        Descent Lost; Lost.Restart();
        int Low=0,Time=0;
        for(;Time<100*Hz;++Time) {
            auto E=Lost.Step(Dt,-50.,false);
            Low+=E==R::Low;
            if(E==R::Drown)break;
        }
        assert(Low==1 && std::abs((Time+1)*Dt-96./1.21)<=Dt+.0001);
        for(int i=0;i<Hz;++i)assert(Lost.Contact(Dt,.3,false,Harpoon)==R::None);
        int Frames=0;
        while (Lost.Contact(Dt,.4,true,Harpoon)!=R::Taken)assert(++Frames<Hz);
        assert(std::abs((Frames+1)*Dt-(Harpoon?.49:.64))<=Dt+.0001);
        ++paths;
    }
    std::cout<<"Dive: "<<paths<<" air, return line, lead release, predator and lamp paths passed.\n";
}

#include "../Source/DeadAir/BeaconRoute.h"
#include <cassert>
#include <iostream>

using namespace DABeacon;
int main() {
    using E=Event;
    for(int ms=0;ms<=16486;++ms) {
        Night a,b;
        a.Bell=ms*.001;b.ReadBell(a.BellFrame(),.11);
        assert(a.BellFrame()<512 && std::abs(b.Bell-std::max(0.,a.Bell-.11))<=.020001);
    }
    for(int hz:{12,25,30,60,90,144,240}) {
        Night n;
        assert(n.Wind()==E::Wound && !n.Ringing() && n.Wind()==E::None);
        for(int i=0;i<17*hz;++i) {
            n.Turn(1./hz,0.,0.);
            bool hot=n.TakeAt()>=3.34 && n.TakeAt()<12.53;
            assert(n.Ringing()==hot && n.HearsBell(31.99)==hot && !n.HearsBell(32.01));
            if(n.Ringing())assert(n.Wind()==E::None);
        }
        assert(n.CanWind() && n.Wind()==E::Wound);
        n.Restart();
        assert(!n.Ringing() && n.CanWind());
        n.Off=true;assert(n.Wind()==E::None);
    }
    std::cout<<"Keeper: 16487 wire times and seven ringing rates, delay, cutoff, cooldown and reset.\n";
    for(int Offset=0;Offset<3;++Offset)for(int Pattern=0;Pattern<3;++Pattern)
    for(int Route=0;Route<2;++Route)for(int Leak=0;Leak<2;++Leak) {
        Night N;
        N.Order=Offset;N.LongBeat=Pattern;N.Leak=Leak;
        const int Target=(Pattern+3-Offset)%3;
        assert(N.Answer(Target)==E::None && N.Record()==E::None && N.LeaveTape(Route)==E::None);
        assert(N.Board()==E::None && N.Breaker()==E::None);
        N.Radio();
        for(int I=0;I<3;++I) {
            assert(Signal(I,I*1.24+.6));
            assert(!Signal((I+1)%3,I*1.24+.6));
            assert(!Signal(I,4.3));
            if(I!=Target)assert(N.Answer(I)==E::Miss);
        }
        assert(N.Answer(Target)==E::Found && N.Record()==E::Silence);
        assert(N.Equipment(3.,true)==E::None && N.Equipment(.05,false)==E::Interrupted && !N.Copied);
        assert(N.Record()==E::Silence && N.Equipment(3.9,true)==E::Copied);
        assert(N.LeaveTape(Route)==E::Set && N.LeaveTape(1-Route)==E::None);
        assert(N.Retrieve(1-Route)==E::None && N.Retrieve(Route)==E::Recovered && N.Copied);
        assert(N.TakeBait(Route)==E::None && N.Retrieve(-1)==E::None);
        assert(N.LeaveTape(1-Route)==E::Set && N.Retrieve(1-Route)==E::Recovered);
        assert(N.LeaveTape(Route)==E::Set && N.TakeBait(1-Route)==E::None);
        assert(N.TakeBait(Route)==E::Pin && !N.Grab(2) && N.Retrieve(Route)==E::None);
        N.Yaw=-179.;
        N.Turn(.1,179.,-38.);
        assert(std::abs(Wrap(N.Yaw-179.))<.001 && !N.Trip);
        assert(N.Turn(2.7,179.,-38.)==E::Tripped && !N.Sweeping() && N.Decoy==-1);
        assert(N.Turn(ShuntWindow+.01,0.,0.)==E::Reset && N.Sweeping() && N.Breaker()==E::None);
        assert(N.LeaveTape(1-Route)==E::Set && N.TakeBait(1-Route)==E::Pin);
        for(int I=0;I<300 && N.Sweeping();++I)N.Turn(.02,5.,-36.);
        assert(N.Breaker()==E::Open && N.Off && N.Board()==E::None);
        assert(N.Pump()==E::Pump && N.Equipment(10.,true)==E::None && !N.Full);
        assert(N.Valve(1-Leak)==E::Closed && N.Valve(Leak)==E::Closed);
        assert(N.Equipment(.04,true)==E::Vent && !N.Running && !N.Full);
        assert(N.Valve(1-Leak)==E::Turned && N.Pump()==E::Pump);
        assert(N.Equipment(3.9,true)==E::None && !N.Full && N.Equipment(.11,true)==E::Air);
        N.Restart();
        assert(N.Full && N.Off && !N.Grab(2) && N.Board()==E::Depart && N.Board()==E::None);
    }
    // The air branch is independent. A repair can precede a visit to the
    // cemetery and must survive a failed recording or a missed trip.
    Night Apart;
    Apart.Radio();Apart.Answer(0);
    assert(Apart.Record()==E::Silence && Apart.Equipment(1.,true)==E::None);
    assert(Apart.Grab(1,false) && Apart.Recording && Apart.Copy==1.);
    assert(Apart.Equipment(2.85,true)==E::Copied);
    assert(ReplayWindow-3.8>=2.5);
    Night Operator,Partner;
    Operator.RepelAtWell(26.68);
    assert(!Operator.CanHold(29.74,true) && !Operator.CanHold(32.8,true));
    assert(Partner.CanHold(29.74,true) && Operator.CanHold(29.74,false));
    assert(Operator.CanHold(33.19,true) && Operator.Expose(.43,true)==E::Burn);
    Operator.Restart();
    assert(Operator.CanHold(29.74,true));
    Night PumpFirst;
    assert(PumpFirst.Valve(0)==E::Closed && PumpFirst.Pump()==E::Pump);
    assert(PumpFirst.Equipment(4.,true)==E::Air && PumpFirst.Board()==E::None);
    PumpFirst.Radio();PumpFirst.Answer(0);PumpFirst.Record();
    assert(PumpFirst.Grab(1) && !PumpFirst.Recording && PumpFirst.Equipment(4.,true)==E::None);
    PumpFirst.Restart();
    assert(PumpFirst.Full && PumpFirst.Found && !PumpFirst.Copied && PumpFirst.Record()==E::Silence);
    assert(SafeDeck(-79.,-.54) && SafeDeck(-68.,.18) && !SafeDeck(-68.,-9.) && !SafeDeck(-62.,0.));
    assert(Visible(.99,11.,true,false) && !Visible(-.9,1.,true,false) && !Visible(.8,1.,false,false));
    assert(!Visible(.7,1.,true,true));
    for (int Hz:{24,30,60,120}) {
        Night N;
        const double Dt=1./Hz;
        // All four clients see one beam. A person behind the stone or in
        // post-release grace must not accumulate someone else's exposure.
        double Dose[4]={};
        int Hits=0;
        for(int Tick=0;Tick<Hz/2;++Tick) {
            N.Turn(Dt,-20.,-16.);
            for(int P=0;P<4;++P) {
                const bool Lit=P==0 || P==2 || (P==3 && Tick%3!=0);
                const auto Result=N.Expose(Dt,Lit,Dose[P],P==2?1.:0.);
                if(Result==E::Burn){assert(P==0);++Hits;}
            }
        }
        assert(Hits>0 && !Dose[1] && !Dose[2] && Dose[3]<.1);
        assert(!N.Exposure && N.Time<.501);
        assert(N.Grab(4) && !N.Grab(3));
        for (int I=0;I<Hz*2;++I) {
            assert(N.Turn(Dt,-20.,-16.)==E::None && N.Expose(Dt,true)==E::None);
        }
        assert(N.Release()==E::Free && N.Expose(.7,true)==E::None && !N.Grab(4));
        N.Turn(3.,0.,0.);
        assert(N.Grab(0));
        for (int I=0;I<Hz*4;++I) {
            N.Turn(Dt,73.,-39.);
            assert(N.Expose(Dt,false)==E::None);
        }
        assert(N.Expose(.32,true)==E::None && N.Expose(.01,false)==E::None);
        assert(N.Expose(.24,true)==E::None && N.Expose(.2,true)==E::Burn);
        N.Restart();
        assert(!N.Held() && !N.Exposure && !N.Grounded && N.Decoy==-1 && N.Grace>0.);
    }
    std::cout<<"Beacon PASS: 36 signal/anchor/leak combinations, missed trip, grip, four independent exposures, occlusion and restart at 4 tick rates.\n";
}

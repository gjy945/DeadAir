#include "../Source/DeadAir/CityRoute.h"
#include <cassert>
#include <cstdio>
int main() {
    using namespace DACity;
    using A=Action;
    using E=Result;
    int Checks=0;
    for (double Dt:{1./20.,1./60.,1./144.}) for (int K=0;K<126;++K) {
        Route R;
        R.Clock=K*.1+.0017;
        assert(R.Touch({A::Crossing})==E::None);
        R.Ticket=R.Stamped=true;
        assert(R.Touch({A::Crossing})==E::Waiting);
        assert(R.Touch({A::Crossing})==E::None);
        double Open=0.;
        for(int F=0; F*Dt<41.; ++F) {
            const double Old=R.Clock,X=R.GuideX;
            R.Step(Dt);
            Route Copy;
            Copy.Clock=R.Clock;
            const float Time=float(R.Clock);
            const int Code=R.RequestCode(Time);assert(Code>=0 && Code<=4095);
            Copy.DecodeRequest(Code,Time);
            assert(Copy.Safe()==R.Safe());
            if(R.Safe())Open+=Dt;
            for(int I=0;I<4;++I) {
                const double T=R.TrafficTime(I,R.Clock),Last=R.TrafficTime(I,Old);
                const double Y=Car::Y(I,T),Previous=Car::Y(I,Last);
                assert(T>=Last-1.e-8 && T<=Last+Dt+1.e-8);
                assert(std::abs(Y-Car::Y(I,Copy.TrafficTime(I,Copy.Clock)))<.01);
                if(std::abs(Previous)<6800.)assert(std::abs(Y-Previous)<Dt*1830.);
                if(R.Safe()){
                    assert(R.WalkSign() && std::abs(Y-R.StopY(I))<1.e-6);
                    assert(!Car::Hit(I,Last,T,Car::Lanes[I],R.Zebra,Car::Lanes[I],R.Zebra));
                }
                if(R.Leg!=5)assert(!Car::Hit(I,Last,T,X,R.Cross,R.GuideX,R.Cross));
                if(Code==0)assert(std::abs(Car::Y(I,R.Clock)-Y)<.01);
            }
        }
        assert(R.Leg==5 && Open>9.3 && !R.Pending());
        ++Checks;
    }
    std::printf("City: %d four-lane stops, guide paths, clock round trips and releases passed\n",Checks);
    int Trips=0,Walks=0;
    for(int Hz:{5,30,60,144}) {
        const double Dt=1./Hz;
        for(int N=0;N<3;++N) for(int Layout=0;Layout<3;++Layout) for(int Miss:{0,1}) {
            Route R;
            R.Notches=N;R.Change=Layout;
            assert(R.Touch({A::Ladder})==E::None && R.Touch({A::Reader})==E::Bare);
            assert(R.Touch({A::Arrival})==E::Slip);
            assert(R.Touch({A::Punch,R.Stop()})==E::Bare);
            R.Step(.75);
            assert(R.FirstDoor==1. && R.Touch({A::Notice})==E::Study);
            assert(R.Touch({A::Punch,(R.Stop()+1)%3})==E::Wrong && !R.Stamped);
            assert(R.Touch({A::Punch,(N+Layout)%3})==E::Stamped && R.Stamped);
            assert(R.Touch({A::Reader})==E::Admit && !R.Inside());
            R.Step(.75);
            assert(R.Touch({A::Cord})==E::Inside && R.Touch({A::Cord},true)==E::Depart);
            assert(R.Inside() && R.Touch({A::Cover})==E::None);
            double Last=R.Position();
            int Arrival=0;
            for(int I=0;I<Hz*19;I++) {
                auto Result=R.Step(Dt);
                assert(R.Position()>=Last && R.Position()-Last<810*Dt);
                Last=R.Position();
                if (R.Phase==Journey::Riding) {
                    assert(R.Door==0.);
                    if (!R.Requested && I%Hz==0 && !Miss) {
                        bool In=R.BesideLight();
                        assert(R.Touch({A::Cord},true)==(In?E::Requested:E::Early));
                    }
                }
                if (Result==E::Arrived || Result==E::Missed) {
                    assert(R.Late()==bool(Miss));++Arrival;
                }
            }
            assert(Arrival==1 && R.Position()==Route::Destination);
            if (Miss) {
                assert(R.Door==0. && R.Touch({A::Bleed})==E::None);
                assert(R.Touch({A::Cord},true)==E::Recover); R.Step(.9);
            }
            assert(!R.Inside() && R.Door==1. && R.Touch({A::Cover})==E::Full);
            assert(R.Touch({A::Pump})==E::Hold && R.Touch({A::Pump})==E::Full);
            assert(R.Touch({A::Bleed})==E::Flush && R.Touch({A::Pump})==E::Hold);
            for(int I=0;I<Hz*9 && !R.OnMark();++I) R.Step(Dt);
            assert(R.Touch({A::Pump})==E::Equal);
            assert(R.Touch({A::Cover})==E::Lift && R.Touch({A::Ladder})==E::None);
            R.Step(1.25);assert(R.Touch({A::Ladder})==E::Climb && R.Finished);
            ++Trips;
        }
        for (int Begin=0;Begin<126;++Begin) {
            Route R; R.Stamped=true; R.Clock=Begin*.1;
            for(int I=0;I<Hz*48 && R.Leg!=5;++I) {
                const double Old=R.GuideX,T=R.Clock;
                R.Step(Dt);
                for(int J=0;J<4;++J)
                    assert(!Car::Hit(J,T,R.Clock,Old,R.Cross,R.GuideX,R.Cross));
            }
            assert(R.Leg==5);++Walks;
        }
        for(int I=0;I<4;++I) {
            int Hit=0;const double X=Car::Lanes[I];
            for(int S=0;S<Hz*25;++S) {
                const double T=S*Dt;
                Hit+=Car::Hit(I,T,T+Dt,X,0,X,0);
                assert(!Car::Hit(I,T,T+Dt,0,0,0,0));
                if (Car::Phase(I,T+Dt)<Car::Phase(I,T))
                    assert(!Car::Hit(I,T,T+Dt,X,0,X,0));
            }
            assert(Hit>0);
        }
    }
    assert(Car::Sweep(-141,-500,141,500) && !Car::Sweep(-131,0,-151,0));
    printf("City: %d transfers and pressure releases, %d safe guide crossings, four traffic lanes passed.\n",Trips,Walks);
}

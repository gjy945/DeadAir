#include "../Source/DeadAir/MotorCheck.h"
#include <cassert>
#include <cstdio>
using namespace DAMotor;
int main() {
    for (int I=1;I<Count;++I) assert(Beats[I].At>Beats[I-1].At+90);
    double Fast=10000,Slow=0;
    for (int Hz:{5,30,60,144}) for(int Exit:{0,1,2}) {
        Drive R; R.Station=Exit;
        assert(R.Use()==Event::Ignition);
        double Time=0;
        Frame Last=R.Place();
        const double Dt=1./Hz;
        while(!R.Stopped && !R.Dead && Time<1000) {
            double Want=0;
            bool Brake=false;
            if (R.Next<Count) {
                const Encounter Ob=Beats[R.Next];
                Want=Ob.Type==Risk::Debris?4*Ob.Lane:Ob.Lane==0?-4:0;
                if (Ob.Type==Risk::Flood && R.Remaining()<28) Brake=R.Speed>9.7;
            } else if (Gates[R.Station].At-R.D<120) Want=Gates[R.Station].Side*4.6;
            R.Tick(Dt,{false,Brake,std::clamp((Want-R.X)*.84,-1.,1.)});
            Frame Now=R.Place();
            assert(std::hypot(Now.X-Last.X,Now.Y-Last.Y)<21*Dt+.1);
            Last=Now;Time+=Dt;
        }
        assert(!R.Dead && R.Inside() && R.Stopped && R.Speed==0 && R.Hour()==17);
        assert(R.Finish(Exit)==Event::None && R.Use()==Event::Walk);
        assert(R.Finish((Exit+1)%3)==Event::None && R.Finish(Exit)==Event::Done);
        assert(R.Finish(Exit)==Event::None);
        Fast=std::min(Fast,Time);Slow=std::max(Slow,Time);
    }
    for(int Hz:{5,30,60,144})for(int Exit:{0,1,2})for(double Side:{-1.,1.}) {
        Drive P;P.Station=Exit;P.Restore(4);
        P.X=Gates[Exit].Side*4.6;P.D=Gates[Exit].At-9.;P.Speed=18;P.Use();
        bool Held=false,Returned=false;
        for(int J=0;J<Hz*70 && !P.Stopped;++J) {
            const double Previous=P.X;
            const bool Turning=P.Bore<13.;
            P.Tick(1./Hz,{true,false,P.Bore<310.?Side:-Side});
            if(Turning)continue;
            assert(std::abs(P.X-Previous)<=4.71/Hz && std::abs(P.X)<=2.47);
            Held|=P.X*Side>2.42 && P.Bore<310.;
            Returned|=P.X*Side<-2.42 && P.Bore>310.;
        }
        assert(Held && Returned && P.Stopped && !P.Dead && std::abs(P.X)<.02 && P.Hour()==17);
    }
    std::puts("Tunnel: 24 full-speed handovers, both curbs, centre return and safe lay-by.");
    Drive S;
    S.Use();
    S.Tick(20,{});
    assert(S.Dead && S.D<Beats[0].At);
    S.Restore(1);S.Use();S.Tick(10,{true, false,0});
    assert(S.Wet>.7 && S.Wipe()==Event::Wipe && S.Wipe()==Event::None);
    S.Tick(.5,{});assert(S.Wet==0);
    S.Restore(2);S.Use();S.Tick(5,{false,true,0});assert(S.Dead);
    S.Restore(4); S.Use();S.Tick(60,{});assert(S.Dead && S.Check==4);
    S.Restore(2);S.Next=15;S.D=Beats[S.Next].At-74;S.Use();S.Use();
    S.Tick(2.3,{true});assert(!S.Dead && S.Charging && S.EnemyD>S.D+2.73);
    S.Tick(2.,{true});assert(S.Dead && std::abs(S.EnemyD-S.D)<2.73 && std::abs(S.EnemyX-S.X)<2.18);
    S.Restore(2);S.Next=15;S.D=Beats[S.Next].At-74;S.Use();S.Use();
    S.Tick(.68,{true});S.Use();S.Tick(2.1,{true});assert(!S.Dead && !S.High);
    // Switching lamps, passing the original encounter and changing lanes
    // cannot move the actor further than its own physical speed budget.
    for (int Hz:{5,30,60,144}) {
        Drive P;P.Next=10;P.D=Beats[P.Next].At-85;P.Speed=12.3;P.Use();P.Use();
        P.Spot();
        const double Dt=1./Hz;
        for (int J=0;J<Hz*10 && P.Visible;++J) {
            const double At=P.EnemyD,X=P.EnemyX;
            if (J==Hz) P.Use();
            P.Tick(Dt,{false,false,J<Hz?1.:0.});
            assert(std::hypot(P.EnemyD-At,P.EnemyX-X)<14.5*Dt);
            assert(!P.Dead);
        }
        assert(!P.Visible && P.Next==11);
        P.Restore(2);P.Use();P.Tick(1.6,{false,true});
        assert(P.Visible && P.FromRear && P.EnemyD<P.D-9);
        P.Tick(5,{true});assert(!P.Visible && !P.Dead);
    }
    // Check the same physical car and its pair of lamps throughout each
    // approach. Toggling light must never move the car or change the clock.
    for(int Hz:{5,30,60,144}) {
        const double Dt=1./Hz;
        for(int Id:{0,1,2})for(int Mode=0;Mode<(Id==1?5:2);++Mode) {
            Drive P;
            P.D=Traffic[Id].Start-123.;P.Speed=12.3;
            P.X=Mode==1?Traffic[Id].Lane:0.;
            while(P.Next<Count && Beats[P.Next].At<P.D)++P.Next;
            const int First=P.Next;
            P.Use();
            if(Mode>=2)P.Use();
            int Warning=0;
            bool MovingSeen=false,Passed=false,Dipped=false;
            Event LastEvent=Event::None;
            for(int J=0;J<Hz*14 && !P.Dead;++J) {
                auto Old=P.Other;
                if(Mode==3 && Old.Live() && Old.D()-P.D<78. && P.High) {
                    P.Use();Dipped=true;
                    assert(P.Other.X==Old.X && P.Other.D()==Old.D());
                }
                // Once committed, the other driver cannot turn sharply
                // enough to follow a late evasive change of lane.
                const bool Turn=Mode==4 && Old.Live() && Old.D()-P.D<29. && P.X<3.1;
                LastEvent=P.Tick(Dt,{false,false,Turn?1.:0.});
                Warning+=LastEvent==Event::Mirror;
                if(P.Other.Live()) {
                    assert(P.Other.Id==Id && P.Other.Speed()<=Traffic[Id].Cruise);
                    if(Old.Live()) {
                        assert(P.Other.D()<Old.D());
                        assert(std::abs(P.Other.X-Old.X)<=3.301*Dt);
                        const auto A=Old.Place(),B=P.Other.Place();
                        assert(std::hypot(B.X-A.X,B.Y-A.Y)<15.5*Dt+.01);
                    }
                    MovingSeen|=P.Other.Speed()>6;
                    Passed|=P.Other.D()<P.D-5;
                } else if(MovingSeen)break;
            }
            assert(MovingSeen && (Mode<2 || Warning==1) && (Mode!=3 || Dipped));
            if(Mode==1 || Mode==2) {
                assert(P.Dead && LastEvent==Event::HeadOn && P.Next==First);
                assert(P.Other.Live() && std::abs(P.Other.D()-P.D)<4.89 && std::abs(P.Other.X-P.X)<2.12);
                P.Restore(P.Check);
                assert(!P.Dead && !P.Other.Live() && !P.EchoSeen && !P.Started);
            } else assert(Passed && !P.Dead && P.Next==First+1 && !P.Other.Live());
        }
    }
    for(int Hz:{5,30,60,144})for(int Id:{3,17}) {
        Drive P;P.Next=Id;P.D=Beats[Id].At-71.;P.X=Beats[Id].Lane*4.;
        P.Use();
        Event Hit=Event::None;
        for(int I=0;I<Hz*10 && !P.Dead;++I) {
            Hit=P.Tick(1./Hz,{});
            assert(!P.Other.Live());
        }
        assert(P.Dead && Hit==Event::Broken);
    }
    std::puts("Counterflow: 36 moving cases and 8 stationary impacts, dipped lights, late dodge and restart.");
    for(int Frames:{32,45,64,143,300,3600}) {
        Drive Rain;
        RainRun::Setup(Rain);
        bool Wet=false,Overlap=false,Slipped=false;
        for(int I=0;I<Frames;++I) {
            RainRun::Sample(Rain,I,Frames,[](Event){});
            Wet|=Rain.Wet>.5 && !Rain.Charging && Rain.Sweep==0;
            Overlap|=Rain.Wet>0 && Rain.Sweep>0 && Rain.Charging && Rain.Visible;
            Slipped|=Rain.Visible && !Rain.High && !Rain.Charging && Rain.Wet==0 && Rain.Sweep==0;
        }
        assert(Wet && Overlap && Slipped && !Rain.Dead && Rain.Next==10);
        assert(std::abs((Rain.D-RainRun::Start)*100.-12121.34)<.05);
    }
    std::printf("Motor: 12 drives at 5/30/60/144 Hz, %.1f to %.1f s, impact, water, beam, carrier and restart passed.\n",Fast,Slow);
}

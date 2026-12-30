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

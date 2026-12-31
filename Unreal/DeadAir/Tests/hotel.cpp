#include "../Source/DeadAir/HotelRoute.h"
#include <cassert>
#include <cstdio>
int main() {
    using namespace DAHotel;
    using D=Device;using R=Result;
    int Count=0;
    for (int Rate:{5,30,60,144}) for (bool Left:{false,true}) {
        State Pipe;
        assert(Pipe.Use(D::Rinse)==R::None && !Pipe.Drained && Pipe.Tank()==0);
        Pipe.Phase=Lift::Docked;
        Pipe.Diverted=!Left;
        const double Y=Left?-820.:820.;
        auto Sight=[&](bool Lamp=false,bool Fast=false,bool Alarm=false) {
            return Pipe.Obscured(8390,721,-469,7970,721,-457,Lamp,Fast,Alarm);
        };
        assert(!Sight() && Pipe.Hot(Y));
        assert(Pipe.Obscured(7710,Y,-469,7250,Y,-463,false,false,false));
        assert(!Pipe.Obscured(7710,-Y,-469,7250,-Y,-463,false,false,false));
        assert(Pipe.Use(D::Rinse)==R::Flush && !Pipe.Spray());
        Pipe.Tick(.55);
        assert(Pipe.Spray() && Sight() && Pipe.Hot(Y));
        assert(!Sight(true) && !Sight(false,true) && !Sight(false,false,true));
        assert(!Pipe.Obscured(8390,945,-469,7970,950,-457,false,false,false));
        assert(!Pipe.Obscured(8480,748,-469,8780,748,-457,false,false,false));
        assert(!Pipe.Obscured(8220,748,-469,8030,748,-457,false,false,false));
        const auto Start=Pipe.Rinse;
        assert(Pipe.Use(D::Rinse)==R::Empty && Pipe.Rinse==Start);
        for (int Frame=0;Frame<21*Rate;++Frame) {
            State Remote;
            Remote.ReadTank(Pipe.Tank());
            assert(Remote.Drained && std::abs(Remote.Rinse-Pipe.Rinse)<.101);
            Pipe.Tick(1./Rate);
        }
        assert(!Pipe.Spray() && !Sight() && Pipe.Tank()==1 && Pipe.Use(D::Rinse)==R::Empty);
        Pipe.Rinse=14.;Pipe.Fan=true;assert(!Pipe.Spray() && !Sight());
    }
    for(int Hz:{5,30,60,144})for(int Fast:{0,1})for(int Starter:{0,1}) {
        State Ride;
        const double Dt=1./Hz;
        Ride.Express=Fast;Ride.Key=true;Ride.Signal=1.;
        const D Button=Starter?D::PanelR:D::PanelL;
        assert(Ride.Use(Button,true,3)==R::StandClear);
        Ride.Signal=3.;
        assert(Ride.Use(Button,true,1<<(1-Starter))==R::StandClear);
        assert(Ride.Use(Button,true,3)==(Starter==Fast?R::Ride:R::FalseStop));
        Ride.Tick(.26,true);
        assert(Ride.Door(0)==Ride.Door(1) && Ride.Door(0)<1.);
        Ride.Tick(Dt,false);
        assert(Ride.Phase==Lift::Waiting && !Ride.Cabins && Ride.Door(0)==1. && Ride.Door(1)==1.);
        Ride.Use(Button,true,3);
        for(int I=0;I<7*Hz;++I) {
            const double A=Ride.Z(Fast),B=Ride.Z(1-Fast);
            Ride.Tick(Dt);
            assert(Ride.Z(Fast)<=A && Ride.Z(1-Fast)<=B && A-Ride.Z(Fast)<147.*Dt);
            if(Ride.Depth>0)assert(Ride.Door(0)==0 && Ride.Door(1)==0);
            if(Ride.Back>0)assert(Ride.Down() && Ride.Depth==1);
        }
        assert(Ride.Z(Fast)==-620. && Ride.Z(1-Fast)==-300. && Ride.Back==1.);
    }
    std::puts("Hotel: 16 paired lift runs including threshold reversals passed.");
    for(int Hz:{5,30,60,144}) for(int Guest:{0,1,2}) for(int Express:{0,1})
    for(int Car:{0,1}) for(bool Beam:{false,true}) {
        State S;
        S.Guest=Guest;S.Express=Express;
        const double Dt=1./Hz;
        auto Run=[&](int Seconds,bool Target=false) {
            for(int I=0;I<Seconds*Hz;++I)S.Tick(Dt,true,Target);
        };
        assert(S.Use(D::Receiver)==R::None && S.Use(D::CaseA)==R::NeedSlip);
        assert(S.Use(D::Table)==R::NeedCase && S.Use(D::PanelR,true)==R::UseKey);
        assert(S.Use(D::Ledger)==R::Slip && S.Use(D::Service)==R::Lie && S.Called);
        assert(S.Use(D(int(D::CaseA)+(Guest+1)%3))==R::WrongRoom && !S.Delivered);
        assert(S.Use(D(int(D::CaseA)+Guest))==R::Delivered);
        assert(S.Checked==Guest && S.Latch>0.);
        if (!Beam) assert(S.Use(D::SideLamp)==R::Light);
        Run(6,Beam);
        assert(S.Latch==0. && S.Use(D::Table)==R::Moth);
        assert(S.Use(D::Piano)==R::Blackout);
        Run(4,Beam);
        assert(S.WingAway() && S.Use(D::Table)==R::Key);
        const D Panel=Car?D::PanelR:D::PanelL;
        Run(1);
        assert(S.Door(1-Express)==1. && S.Door(Express)==0.);
        Run(2);
        assert(S.Use(Panel)==R::StandClear);
        assert(S.Use(Panel,true)==(Car==Express?R::Ride:R::FalseStop));
        S.Tick(.18);
        assert(S.Door(Car)>0. && S.Door(Car)<1. && S.Door(1-Car)==1.);
        S.Tick(.18,false);
        assert(S.Phase==Lift::Waiting && S.Door(Car)==1. && S.Z()==0.);
        S.Use(Panel,true);
        assert(S.Use(Panel,true)==R::None && S.Use(Car?D::PanelL:D::PanelR,true)==R::None);
        assert(S.Car==Car && S.Phase==Lift::Closing);
        for(int I=0;I<7*Hz;++I) {
            const double Last=S.Z();
            S.Tick(Dt);
            assert(S.Z()<=Last && Last-S.Z()<147.*Dt);
            if(S.Z()<0)assert(S.Door(Car)==0);
            if(S.Back>0)assert(S.Down() && S.Door(Car)==0.);
            assert(S.Use(Panel,true)==R::None);
        }
        assert(S.Back==1. && S.Z()==(Car==Express?-620.:-300.));
        assert(S.Use(D::Fan)==R::Steam && S.Alarm>0 && !S.Fan);
        assert(S.Use(D::Bait)==R::Lure && S.Lure>0.);
        State Trouble=S;
        Trouble.Tick(15.);
        assert(Trouble.Lure==0. && Trouble.Alarm==0. && Trouble.PipeOn());
        assert(Trouble.Hot(-333.) && !Trouble.Hot(333.));
        assert(S.Use(D::Bypass)==R::Divert && S.Hot(333.) && !S.Hot(-333.));
        Run(7);
        assert(S.CanSpin() && S.Use(D::Fan)==R::Draught && !S.PipeOn());
        assert(S.Use(D::Receiver)==R::None);
        Run(2);
        assert(S.Use(D::Receiver)==R::End && S.Finished && S.Use(D::Receiver)==R::None);
        Nest M;
        assert(!M.Notice(false,true,true,true,false,true,1.));
        assert(!M.Notice(true,false,true,true,false,false,4.));
        assert(!M.Notice(true,true,false,false,true,false,3.));
        assert(M.Notice(true,true,false,true,true,false,11.));
        M.Tick(Dt,true,false,false,false,false);
        for(int I=0;I<2*Hz;++I) M.Tick(Dt,false,false,false,false,false);
        assert(M.Mode==Flight::Hunt);
        assert(!M.Notice(true,false,true,true,false,true,5.));
        M.Tick(Dt,false,false,false,true,false);
        for(int I=0;I<4*Hz;++I) M.Tick(Dt,false,false,false,true,false);
        assert(M.Mode==Flight::Search);
        for(int I=0;I<Hz;++I) M.Tick(Dt,false,false,false,true,false);
        assert(M.Mode==Flight::Return);
        M.Tick(Dt,false,false,false,false,true);
        assert(M.Mode==Flight::Watch);
        M.Tick(Dt,true,true,false,false,false);
        assert(M.Mode==Flight::Feeding);
        M.Tick(Dt,true,true,true,false,false);
        assert(M.Hunting());
        ++Count;
    }
    std::printf("Hotel: %d luggage, cold spray, moth, lift interlock, chute, pressure and escape sequences passed.\n",Count);
}

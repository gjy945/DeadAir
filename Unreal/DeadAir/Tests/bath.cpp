#include "../Source/DeadAir/BathRoute.h"
#include <cassert>
#include <cstdio>
using namespace DABath;
int main() {
    // The landing is 2.70 m above the origin. The crew capsule has 90 cm
    // half-height. In a recorded crossing its centre fell to 358.906 cm
    // while the passenger was still on dry land, blocking their next step.
    int Departures=0,UnsafeBefore=0;
    for(int Hz:{20,30,60,90,144})for(int Slot=0;Slot<=4;++Slot)for(int Tide=0;Tide<64;++Tide) {
        Basin Water;
        Water.Offset=Water.Throw=2.05;
        Water.Time=Tide*.47;
        const Point Seat=Slot?SharedPool::Seat(Slot):Point{};
        const double Landing=Slot?1.64:1.54;
        const auto First=Slot?Water.Rider({},Seat,Landing):Water.Pontoon();
        const Point Offset{24.-First.X,-4.52-First.Y,2.71946-First.Z};
        const double Dt=1./Hz;
        Point Prev=Water.Rider(Offset,Seat,Landing);
        for(int Frame=0;Frame<=Hz*12;++Frame) {
            Water.Time+=Dt;
            Water.Ride=std::min(1.,Frame*Dt/11.8);
            const auto Feet=Water.Rider(Offset,Seat,Landing);
            const auto Deck=Water.Pontoon();
            if(Slot && Feet.X<25.5 && std::max(Deck.Z,2.73)+Offset.Z*(1.-Ease(Water.Ride/.215))<2.70)
                ++UnsafeBefore;
            assert(Feet.Z>=2.73 && Length(Feet,Prev)<3.3*Dt);
            if(Water.Ride>=.215 && Water.Ride<=.81) {
                assert(std::abs(Feet.X-Deck.X-Seat.X)<1.e-8);
                assert(std::abs(Feet.Y-Deck.Y-Seat.Y)<1.e-8);
            }
            Prev=Feet;
        }
        assert(Prev.X>40.06 && Water.Ride==1.);
        ++Departures;
    }
    assert(UnsafeBefore>0);
    printf("Boarding: %d trips across five frame rates and 64 wave phases, %d old sill violations reproduced.\n",
           Departures,UnsafeBefore);
    int Trials=0;
    for(int Hz:{20,24,30,45,50,60,90,120,144})for(int Sign:{-1,1})for(int Step=0;Step<7;++Step) {
        SharedPool Team;
        auto& W=Team.Water;W.Clear=Sign;
        const double Dt=1./Hz;
        assert(W.Launch()==Cue::Toss);
        while(W.Ball<.26+.36*Step)Team.Sluice(Dt,false,0);
        Point Previous=W.Buoy();
        assert(W.CanTip() && W.Launch()==Cue::Toss && !W.CanTip());
        assert(Length(W.Buoy(),Previous)<1e-6 && W.Bend==unsigned(Step+1));
        Basin Guest;
        int Caught=0,Freed=0,Stopped=0;
        while(W.Ball<24.) {
            auto Ev=Team.Sluice(Dt,false,0);
            Caught+=Ev==Cue::Caught;Freed+=Ev==Cue::Freed;
            Team.Read(Guest);
            const Point Ball=W.Buoy();
            assert(Guest.Bend==W.Bend && Length(Ball,Guest.Buoy())<1e-7);
            assert(Length(Ball,Previous)<Dt*6.);
            if(Ball.X>9.7 && Ball.X<11.)assert(Ball.Y*Sign< -5.65);
            if(W.Plugged()) {
                assert(Length(Ball,{13.67,-6.*Sign,.286})<.001);
                assert(!Guest.Draw(13.67,-6.*Sign) && !Guest.Draw(13.67,6.*Sign));
                assert(Guest.Exposure(Dt,{13.,-6.*Sign,.04},false)==Cue::None);
                assert(Guest.Risk==0.);
                ++Stopped;
            }
            Previous=Ball;
        }
        assert(Caught==1 && Freed==1 && std::abs(Stopped-13*Hz)<=1);
        assert(Guest.Draw(13.67,-6.*Sign) && !Guest.Draw(13.67,6.*Sign));
        assert(!Guest.CanTip() && Guest.Launch()==Cue::None);
        assert(Guest.Exposure(.6,{13.,-6.*Sign,.04},false)==Cue::Warning);
        Guest.Ball=12.;Guest.Risk=0.;Guest.Warned=false;
        assert(Guest.Exposure(.7,{13.,-6.*Sign,.04},true)==Cue::Warning);
        Guest.Risk=0.;Guest.Warned=false;
        assert(Guest.Exposure(.7,{30.,5.,.04},false)==Cue::Submerged);
        ++Trials;
    }
    printf("Pool deflection: %d starts, continuous flight, grate hold, release and submersion passed.\n",Trials);
    assert(Hush(9.,-5.)==1. && Hush(13.,5.)<.07 && Hush(16.,5.)==1.);
    assert(Hush(33.,5.22)<.07 && Hush(33.,-4.23)==1. && Hush(37.,5.22)==1.);
    for(int I=0;I<4200;++I) {
        const double X=I*.01;
        assert(std::abs(Hush(X,5.22)-Hush(X+.01,5.22))<.013);
    }
    int Count=0;
    double Roll=0.,Drop=0.;
    for(int Hz:{20,24,30,45,50,60,90,120,144})
    for(int Fork:{-1,1})for(int Side:{-1,1})for(int Way:{-1,1})
    for(bool Wrong:{false,true})for(bool Bail:{false,true}) {
        const double Dt=1./Hz;
        Basin B;B.Clear=Fork;B.Mirror=Side;
        auto Tick=[&](double Along=0.,double Across=0.) {
            const auto Prev=B.Pontoon(),Ball=B.Buoy();const auto Last=B.Mode;
            const double Level=B.Level();
            const auto Cue=B.Tick(Dt,Along,Across);
            assert(std::abs(B.Level()-Level)<=.391*Dt);
            if(Last==Task::Raft)Roll=std::max(Roll,Length(Prev,B.Pontoon())/Dt);
            if(B.Ball>=0.)Drop=std::max(Drop,Length(Ball,B.Buoy())/Dt);
            return Cue;
        };
        assert(B.End()==Cue::None && B.Take()==Cue::None && B.Stamp()==Cue::None);
        if(!Bail) {
            assert(B.Launch()==Cue::Toss && B.Launch()==Cue::None);
            int Arrival=0;
            for(int I=0;I<11*Hz;++I)Arrival+=Tick()==Cue::Drift;
            assert(Arrival==1 && Fork*B.Buoy().Y>5.3);
        }
        if(Wrong) {
            int Warnings=0,Recovery=0;
            for(int I=0;I<2*Hz;++I)
                Warnings+=B.Exposure(Dt,{14.,-6.*Fork,.03},false)==Cue::Warning;
            assert(Warnings==1 && B.Risk>.36 && B.Risk<.6);
            for(int I=0;I<3*Hz;++I)
                Recovery+=B.Exposure(Dt,{10.,-6.*Fork,.03},false)==Cue::Back;
            assert(Recovery==1 && B.Risk==0.);
            for(int I=0;I<6*Hz;++I)B.Exposure(Dt,{14.,-6.*Fork,.03},false);
            assert(B.Risk==1.);
            B.Rescue();
            assert(!B.Busy() && !B.Warned && !B.Arrived);
        }
        for(int I=0;I<12*Hz;++I)
            assert(B.Exposure(Dt,{14.,6.*Fork,.03},false)==Cue::None);
        assert(B.Turn()==Cue::Crank);
        for(int I=0;I<Hz/2;++I)Tick(0.,-Way);
        assert(B.Turn()==Cue::Shut && B.Offset==0.);
        assert(B.Turn()==Cue::Crank);
        int Final=0,Reached=0;
        for(int I=0;I<12*Hz;++I) {
            const auto E=Tick(0.,Way);
            Final+=E==(Way>0?Cue::Fill:Cue::Drain);
            Reached+=E==(Way>0?Cue::High:Cue::Low);
        }
        assert(Final==1 && Reached==1);
        assert((B.High() && Way>0) || (B.Low() && Way<0));
        if(Way<0) {
            assert(B.Climb()==Cue::Rungs && B.Take()==Cue::None && B.Turn()==Cue::None);
            for(int I=0;I<5*Hz && B.Busy();++I) {
                const auto Here=B.Rung();
                Tick();
                assert(Length(Here,B.Rung())<2.31*Dt);
            }
            assert(!B.Busy() && !B.Arrived && B.Rung().X<25. && B.Rung().Z>2.7);
        }
        if(Way>0) {
            assert(B.Take()==Cue::Clutch && B.Mode==Task::Raft);
            if(Bail) {
                for(int I=0;I<Hz*3;++I)Tick(1.);
                for(int I=0;I<Hz*4 && B.Busy();++I)Tick(-1.);
                assert(B.Ride==0. && !B.Busy() && B.Take()==Cue::Clutch);
            }
            for(int I=0;I<13*Hz && B.Busy();++I)Tick(1.);
            assert(B.Over && B.Ride==1. && B.Shore({40.6,-4.5,2.73})==Cue::Step);
        } else {
            assert(B.Take()==Cue::None && B.Shore({39.9,5.,2.9})==Cue::None);
            for(int I=0;I<9*Hz;++I)assert(B.Exposure(Dt,{28.,6.,-.56},false)==Cue::None);
            assert(B.Shore({40.7,5.,2.88})==Cue::Step);
        }
        assert(B.ThroughDrain==(Way<0) && !B.Busy() && B.End()==Cue::None);
        assert(B.Stamp()==Cue::Paper && B.Stamp()==Cue::Released);
        if(Wrong) {
            assert(B.Stamp()==Cue::Paper);
            for(int I=0;I<17*Hz && B.Busy();++I)Tick(0.,B.Outlet()<0.?1.:-1.);
            assert(!B.Ledger && B.Arrived && B.PaperTime<0.);
        }
        assert(B.Stamp()==Cue::Paper && B.End()==Cue::None);
        for(int I=0;I<17*Hz && B.Busy();++I) {
            const double Error=B.Outlet()-B.Lateral-.31*B.Speed;
            Tick(0.,Error>.096?1.:Error<-.096?-1.:0.);
        }
        assert(B.Ledger && B.End()==Cue::Archive && B.End()==Cue::None && B.Complete);
        ++Count;
    }
    assert(Roll<2.28 && Drop<3.51);
    printf("Basin: %d fork, backwash, water height, raft and paper routes passed. Peak raft %.3f, buoy %.3f m/s.\n",Count,Roll,Drop);
    // Move the valve twice without resetting the map. The first crossing
    // fixes the light, even when the partner arrives on the opposite route.
    int Shared=0;
    for(int Hz:{24,30,60,90,120,240})for(int Direction:{-1,1})for(int Light:{-1,1})
    for(int Seats=1;Seats<=4;++Seats) {
        const double Dt=1./Hz;
        Basin Solo;SharedPool Team;
        Team.Water.Mirror=Light;
        Basin Reader;
        assert(Solo.Turn()==Cue::Crank);
        for(int Step:{Direction,-Direction}) {
            if(Step!=Direction)assert(Solo.Turn()==Cue::Crank);
            for(int I=0;I<Hz/2;++I) {
                Solo.Tick(Dt,0.,0.);
                Team.Sluice(Dt,true,0);
                assert(Solo.Mode==Task::Dial);
            }
            for(int I=0;I<12*Hz;++I) {
                Team.Sluice(Dt,Solo.Busy(),Step);Solo.Tick(Dt,0.,Step);
                assert(std::abs(Team.Water.Offset-Solo.Offset)<1e-5);
            }
            assert(!Solo.Busy() && Team.Water.Low()==(Step<0) && Team.Water.High()==(Step>0));
            assert(Team.Interlock(true,false) && Team.Interlock(false,true)==(Step<0));
            Team.FirstLanding(Step<0);
            Reader.Arrived=true;Reader.Mode=Task::Stream;Reader.Risk=.39;
            Team.Read(Reader);
            assert(Reader.ThroughDrain==(Direction<0) && Reader.Outlet()==Light*Direction*.91);
            assert(Reader.Arrived && Reader.Mode==Task::Stream && Reader.Risk==.39);
        }
        for(int A=1;A<=Seats;++A)for(int B=1;B<A;++B)assert(Length(Team.Seat(A),Team.Seat(B))>.72);
        for(int I=0;I<Hz*4;++I)Team.Boat(Dt,true,Seats);
        const double Held=Team.Water.Ride;
        for(int I=0;I<Hz*2;++I)Team.Boat(Dt,true,0);
        assert(Held>.3 && Team.Water.Ride==Held);
        for(int I=0;I<Hz*6;++I) {
            const auto Old=Team.Water.Pontoon();
            Team.Boat(Dt,false,0);
            assert(Length(Old,Team.Water.Pontoon())<3.5*Dt);
        }
        assert(Team.Water.Ride==0.);
        for(int I=0;I<13*Hz && Team.Water.Ride<1.;++I)Team.Boat(Dt,true,Seats);
        assert(Team.Water.Ride==1.);
        Team.Water.PaperTime=0.;
        Team.Paper(Dt,false,0);
        assert(!Team.Water.Ledger && Team.Water.PaperTime<0.);
        Team.Water.PaperTime=0.;
        for(int I=0;I<17*Hz && !Team.Water.Ledger;++I) {
            const auto& W=Team.Water;
            const double Error=W.Outlet()-W.Lateral-.43*W.Speed;
            Team.Paper(Dt,true,Error>.067?1:Error<-.067?-1:0);
            Team.Sluice(Dt,false,0);
        }
        assert(Team.Water.Ledger);
        ++Shared;
    }
    printf("Pool crew: %d reversals, seat, release, return and outlet cases passed.\n",Shared);
}

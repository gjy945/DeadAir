#include "../Source/DeadAir/ArchiveRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAArchive;
int main() {
    int Assists=0;
    for(int Hz:{20,24,30,45,50,60,90,120,144})for(bool Isolated:{false,true})for(int Side:{-1,1}) {
        SharedStore Crew;
        auto& A=Crew.Master;
        A.Original=Side;A.Carriage=.88*Side;
        assert(!A.Feather() && Crew.Take(-Side)==Cue::Copy && Crew.Take(-Side)==Cue::None);
        A.Carriage*=-1.;
        assert(Crew.Take(Side)==Cue::Master && A.Leader);
        if(Isolated)assert(Crew.Breaker()==Cue::Isolate);
        assert(Crew.Grip(Control::Reels)==Cue::Repair);
        while(!A.Runaway() && A.Time<13.)Crew.Step(1./Hz,1,false,true);
        const double Saved=A.Tape;
        assert(A.Feather() && A.Braked && !A.Feather() && A.Tape==Saved && A.Hands());
        assert(A.Speed<A.Target() && A.Fault==0. && !A.Joined);
        for(int Try=0;Try<2;++Try) {
            Cue Last=Cue::None;
            double At=0.;
            for(int i=0;i<14*Hz && A.Hands();++i) {
                At=A.Tape;Last=Crew.Step(1./Hz,1,false,true);
            }
            assert(A.Joined && !A.Hands() && A.Spool && !A.Copied);
            if(Try==0)assert(Last==Cue::Splice && A.Tape==At);
            else assert(Last==Cue::Slip && std::abs(A.Tape-std::max(0.,At-1.3))<.001);
            Store Guest;Crew.Read(Guest);
            assert(Guest.Joined && Guest.Leader && Guest.Braked && Guest.Tape==A.Tape);
            assert(Crew.Grip(Control::Reels)==Cue::Repair);
        }
        ++Assists;
    }
    printf("Reel brake: %d speeds, clutch, single splice and second slip passed.\n",Assists);
    int Count=0;
    double Worst=0.;
    for(int Rate:{20,24,30,45,50,60,90,120,144})
    for(int Side:{1,-1})for(bool Disconnect:{false,true})
    for(bool Mistake:{false,true})for(bool Pause:{false,true}) {
        Store A;A.Original=Side;
        const double Dt=1./Rate;
        auto Tick=[&](double W=0.,double D=0.,bool Block=false) {
            const auto Before=A.Carriage;
            const auto Q=A.Tick(Dt,W,D,Block);
            assert(std::abs(A.Carriage-Before)<=.641*Dt);
            return Q;
        };
        assert(A.Thread()==Cue::None && A.Leave()==Cue::None);
        assert(A.Eject(Side)==Cue::Latched && !A.Spool);
        assert(A.Obstructed(10.2,Side*1.04,Dt,Side,.34));
        assert(!A.Obstructed(10.2,Side*1.04,Dt,-Side,.34));
        assert(!A.Obstructed(6.14,Side*.54,Dt,Side,.34));
        assert(A.Listen()==Cue::Listen && A.Crank()==Cue::Grip);
        assert(A.Sample(Side,0)!=A.Sample(Side,3) && A.Sample(-Side,0)==A.Sample(-Side,3));
        assert(Tick(0.,1.,true)==Cue::Blocked && A.Carriage==0.);
        assert(A.Crank()==Cue::Grip);
        for(int I=0;I<2*Rate;++I)Tick(0.,Side);
        assert(A.ClearSide()==-Side && A.Gain(-Side)>A.Gain(Side)*9.);
        assert(A.Crank()==Cue::Release && A.Eject(-Side)==Cue::Copy && !A.Spool);
        assert(A.Crank()==Cue::Grip);
        for(int I=0;I<3*Rate;++I)Tick(0.,-Side);
        assert(A.ClearSide()==Side && A.Crank()==Cue::Release);
        assert(A.Eject(Side)==Cue::Master && A.Eject(Side)==Cue::None);
        for(int I=0;I<Rate*6 && !A.Amber();++I)Tick();
        assert(A.Amber() && !A.Arc());
        if(Disconnect) {
            assert(A.Disconnect()==Cue::Isolate);
            for(int I=0;I<Rate*6;++I) {Tick();assert(!A.Arc() && A.Exposure(Dt,23.,0.,0.)==Cue::None);}
        } else {
            bool Alert=false,Hit=false;
            for(int I=0;I<Rate*6;++I) {
                Tick();
                assert(A.Exposure(Dt,24.,0.,1.)==Cue::None);
                if(A.Arc()) {
                    auto P=A.Exposure(Dt,24.,0.,0.);
                    Alert|=P==Cue::Warn;Hit|=P==Cue::Failure;
                    if(Hit)break;
                }
            }
            assert(Alert && Hit);A.Back();assert(!A.Alarm && A.Heat==0. && A.Spool);
        }
        if(Mistake) {
            assert(A.Thread()==Cue::Repair);
            Cue Q=Cue::None;
            for(int I=0;I<Rate*15 && Q!=Cue::Splice;++I)Q=Tick(1.);
            assert(Q==Cue::Splice && A.Joined && !A.Hands() && A.Spool && !A.Copied);
        }
        assert(A.Thread()==Cue::Repair);
        bool Released=false;
        const auto Start=A.Time;
        for(int I=0;I<Rate*30 && !A.Copied;++I) {
            const auto Q=Tick(A.Speed<A.Target()?1.:0.);
            assert(Q!=Cue::Slip);
            if(A.Tape>6. && Pause && !Released) {
                assert(A.Thread()==Cue::Release);
                const auto Pos=A.Tape;
                for(int J=0;J<Rate*3;++J)Tick();
                assert(A.Tape==Pos && A.Thread()==Cue::Repair);Released=true;
            }
        }
        Worst=std::max(Worst,A.Time-Start);
        assert(A.Copied && !A.Hands() && A.Leave()==Cue::None && A.Latch()==Cue::Door);
        for(int I=0;I<Rate;++I)Tick();
        assert(A.Leave()==Cue::Exit && A.Leave()==Cue::None);
        ++Count;
    }
    for(int Turn=0;Turn<=12;++Turn) {
        Store Reels;Reels.Tape=Turn;Reels.Speed=1.2;Reels.Wind(1./60.);
        const double Feed=Reels.Diameter(true),Take=Reels.Diameter(false);
        assert(std::abs(Feed*Feed+Take*Take-.318*.318-.444*.444)<1.e-9);
        assert(std::abs(Feed*Reels.FeedAngle-Take*Reels.TakeAngle)<1.e-9);
    }
    int Pairs=0;
    for(int Rate:{20,24,30,45,50,60,90,120,144,240})
    for(int Side:{1,-1})for(bool Cold:{false,true})for(bool Drop:{false,true}) {
        const double Dt=1./Rate;
        SharedStore Team;auto& A=Team.Master;A.Original=Side;
        Store Crane,Listener;Crane.Mode=Control::Shelves;
        assert(Team.Grip(Control::Shelves)==Cue::Grip);
        assert(Team.Grip(Control::Shelves)==Cue::None && Team.Grip(Control::Reels)==Cue::None);
        assert(Team.Take(-Side)==Cue::Latched && A.Hands());
        for(int I=0;I<Rate;++I) {
            const bool Pinch=A.Obstructed(11.9,-Side*1.12,Dt,-Side,.32);
            if(Team.Step(Dt,-Side,Pinch,true)==Cue::Blocked)break;
        }
        assert(!A.Hands() && std::abs(A.Carriage)<.1);
        assert(Team.Grip(Control::Shelves)==Cue::Grip);
        for(int I=0;I<Rate*3;++I)Team.Step(Dt,Side,false,true);
        assert(Team.Take(-Side)==Cue::Copy && A.Hands());
        for(int I=0;I<Rate*3;++I)Team.Step(Dt,-Side,false,true);
        Team.Read(Crane);Team.Read(Listener);
        assert(Crane.Hands() && !Listener.Hands() && Listener.ClearSide()==Side);
        assert(Team.Take(Side)==Cue::Master && !A.Hands());
        assert(Team.Take(Side)==Cue::None && Team.Grip(Control::Shelves)==Cue::None);
        A.Time=4.04;
        for(int I=0;I<Rate;++I) {
            Team.Step(Dt,0,false,false);Team.Read(Crane);Team.Read(Listener);
            Crane.Exposure(Dt,19.,0.,0.);Listener.Exposure(Dt,23.,0.,0.);
        }
        assert(Crane.Heat==0. && !Crane.Alarm && Listener.Heat==1. && Listener.Alarm && A.Heat==0.);
        assert(Team.Grip(Control::Reels)==Cue::Repair);
        assert(Team.Breaker()==Cue::Isolate && A.Hands());
        if(!Cold)assert(Team.Breaker()==Cue::Online && A.Hands());
        for(int I=0;I<Rate*10 && A.Tape<4.5;++I)Team.Step(Dt,A.Speed<A.Target(),false,true);
        const double Saved=A.Tape;
        assert(Saved>=4.5);
        if(!Drop)assert(A.Thread()==Cue::Release);
        for(int I=0;I<Rate*2;++I)Team.Step(Dt,1,false,false);
        assert(A.Speed==0. && !A.Hands() && A.Tape==Saved);
        assert(Team.Grip(Control::Reels)==Cue::Repair);
        for(int I=0;I<Rate*15 && !A.Copied;++I)Team.Step(Dt,A.Speed<A.Target(),false,true);
        assert(A.Copied && !A.Hands() && A.Latch()==Cue::Door && A.FeedAngle>=0. && A.FeedAngle<360. && A.TakeAngle>=0. && A.TakeAngle<360.);
        for(int I=0;I<Rate;++I)Team.Step(Dt,0,false,false);
        assert(A.Leave()==Cue::Exit);++Pairs;
    }
    std::printf("Archive crew: %d obstruction, master, exposure, deck handoff and disconnect cases passed.\n",Pairs);
    std::printf("Archive: %d genuine/cut, shelf, mains, arc, splice and door cases passed. Longest transfer %.2f s.\n",Count,Worst);
}

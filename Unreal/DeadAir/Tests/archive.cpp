#include "../Source/DeadAir/ArchiveRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAArchive;
int main() {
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
            for(int I=0;I<Rate*15 && Q!=Cue::Slip;++I)Q=Tick(1.);
            assert(Q==Cue::Slip && !A.Hands() && A.Spool && !A.Copied);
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
    std::printf("Archive: %d genuine/cut, shelf, mains, arc, splice and door cases passed. Longest transfer %.2f s.\n",Count,Worst);
}

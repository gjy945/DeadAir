#include "../Source/DeadAir/ThermalRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAThermal;
int main() {
    int Checks=0;
    for(int Rate:{20,24,30,45,60,72,90,120,144})
    for(bool Throttle:{false,true})for(bool Film:{false,true})
    for(bool Reverse:{false,true})for(bool Listen:{false,true}) {
        Spring S;
        const double Dt=1./Rate;
        S.SetPoint=Film?.615:.38;
        assert(S.Cross()==Cue::None && S.Rescue()==Cue::None && S.Plate()==Cue::None);
        assert(S.Fall()==Cue::Surge);
        if(Listen)assert(S.Read()==Cue::Play && S.Read()==Cue::None);
        if(Throttle) {
            assert(S.Handle()==Cue::Dial && S.Busy());
            assert(S.Handle()==Cue::Released && !S.Busy());
            assert(S.Handle()==Cue::Dial && S.Fall()==Cue::None);
            int Hits=0;
            for(int I=0;I<Rate*6;++I)Hits+=S.Tick(Dt,0.,S.Temperature()>32.35?1.:0.)==Cue::Hush;
            assert(Hits==1 && S.Diverted && S.Slack());
        } else {
            for(int I=0;I<6*Rate && !S.Slack();++I)S.Tick(Dt,0.,0.);
            assert(!S.Diverted && S.Slack());
        }
        assert(S.Fall()==Cue::Grip && S.Handle()==Cue::None);
        auto Move=[&](int Seconds,double Axis) {
            Cue Last=Cue::None;
            int Hits=0;
            for(int I=0;I<Rate*Seconds;++I) {
                const bool Held=S.Busy();
                const auto Before=S.Hands();
                const auto Event=S.Tick(Dt,Axis,0.);
                if(Event!=Cue::None) {Last=Event;++Hits;}
                if(Held && S.Busy())assert(Span(Before,S.Hands())<4.4*Dt);
            }
            assert(Hits<=1);
            return Last;
        };
        if(Reverse) {
            assert(Move(1,1.)==Cue::None && Move(2,-1.)==Cue::Dip);
            for(int I=0;I<Rate*10 && !S.Slack();++I)S.Tick(Dt,0.,0.);
            assert(S.Fall()==Cue::Grip);
        }
        assert(Move(6,1.)==Cue::Upstream && !S.Busy());
        assert(S.Fall()==Cue::None && S.Cup()==Cue::None);
        if(Film)assert(S.Plate()==Cue::Exposed && S.Plate()==Cue::ReadBack);
        int Warnings=0,Harm=0;
        for(int I=0;I<6*Rate && !Harm;++I) {
            S.Tick(Dt,0.,0.);
            const auto E=S.Exposure(Dt,{35.,Shoal(35.)+.42,Ridge(35.)});
            Warnings+=E==Cue::Shade;Harm+=E==Cue::Hot;
        }
        assert(Harm && Warnings);
        S.Restore();
        assert(S.Upstream && !S.Steam && S.Film==Film);
        for(int I=0;I<6*Rate;++I) {
            S.Tick(Dt,0.,0.);
            const double Side=S.Plume(1)>.5?-1.:1.;
            assert(S.Exposure(Dt,{35.,Shoal(35.)+.49*Side,Ridge(35.)})==Cue::None);
        }
        assert(S.Rescue()==Cue::Lift && S.Cross()==Cue::None);
        if(Reverse) {
            assert(Move(6,1.)==Cue::None && Move(8,-1.)==Cue::Rim);
            assert(S.Rescue()==Cue::Lift);
        }
        assert(Move(14,1.)==Cue::Sky && S.Outside && !S.Sealed);
        assert(S.Turn(16.,true)==Cue::None && S.Turn(.42,false)==Cue::None);
        assert(S.Turn(6.,false)==Cue::Closed && S.Turn(15.,false)==Cue::None);
        assert(S.Develop(false,14.)==Cue::None && S.Cross()==Cue::None);
        assert(S.Cup()==Cue::Coffee && S.Cup()==Cue::None);
        assert(S.Develop(true,12.)==Cue::None && S.Develop(false,2.)==Cue::None);
        assert(!S.Arch && S.Cross()==Cue::None && S.Develop(false,11.)==Cue::Developed);
        assert(S.Arch && S.Develop(false,11.)==Cue::None);
        assert(S.Cross()==Cue::Through && S.Cross()==Cue::None && S.Complete);
        ++Checks;
    }
    printf("Thermal: %d valve, slack, return, steam, rim and lost skylight routes passed.\n",Checks);
}

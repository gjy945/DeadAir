#include "../Source/DeadAir/EchoRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAEcho;
int main() {
    unsigned Total=0;
    for(double Hz:{20.,24.,30.,50.,60.,90.,120.,144.})for(int Source:{-1,1})
    for(bool Detour:{false,true})for(bool Trip:{false,true})
    for(End Outcome:{End::Air,End::Wipe}) {
        Booth S;
        S.Source=Source;
        const double Dt=1./Hz;
        assert(S.Toggle()==Cue::None && S.Handle()==Cue::None && S.Bypass()==Cue::None);
        assert(S.Print(Outcome)==Cue::None && S.Phones()==Cue::Connected);
        assert(S.Phones()==Cue::None && S.Audible() && S.Pings==1);
        assert(S.Handle()==Cue::Rattle && S.Print(Outcome)==Cue::None);
        S.Foot(.48);S.Foot(.37);
        assert(S.Tick(Dt,true,true)==Cue::Mimic && S.Follow);
        bool Heard=false;
        for(int I=0;I<Hz*3.;++I)Heard|=S.Tick(Dt,true,true)==Cue::Close;
        assert(Heard && S.Pings==2);
        if(Trip) {
            assert(S.Switch()==Cue::Lost && S.Switch()==Cue::None && S.Toggle()==Cue::None);
            const auto At=S.Pings;
            for(int I=0;I<Hz*3;++I) {S.Tick(Dt,true,true);assert(!S.Audible() && S.Pings==At);}
            for(int I=0;I<Hz*.5;++I)S.Tick(Dt,true,true);
            assert(S.Audible() && S.Pings==At+1);
        }
        if(Detour) {
            assert(S.Bypass()==Cue::Free && !S.Follow && S.Bypass()==Cue::None);
            S.Foot(1.);
            assert(S.Noise==0. && S.Audible());
        } else {
            assert(S.Toggle()==Cue::Silent && S.Handle()==Cue::Rattle);
            for(int I=0;I<Hz*2.;++I)S.Tick(Dt,true,false);
            assert(!S.Follow && S.Noise==0.);
            S.Foot(.1);assert(S.Handle()==Cue::Rattle);
            for(int I=0;I<Hz;++I)S.Tick(Dt,true,false);
        }
        assert(S.Handle()==Cue::Set && S.Handle()==Cue::None && S.Print(Outcome)==Cue::None);
        for(int I=0;I<Hz*2.;++I)S.Tick(Dt,true,false);
        assert(S.Open==1.);
        S.Open=0.;
        for(int I=0;I<Hz*2.;++I) {
            const auto Was=S.Open;
            S.Tick(Dt,true,false);S.Resist(25.68,0.,.33,Was);
            assert(S.Clearance(25.68,0.,S.Open)>.35);
        }
        assert(S.Open>.15 && S.Open<.98);
        for(int I=0;I<Hz*2.;++I) {
            const auto Was=S.Open;
            S.Tick(Dt,true,false);assert(!S.Resist(24.45,0.,.33,Was));
        }
        assert(S.Open==1. && S.Print(Outcome)==(Outcome==End::Air?Cue::Broadcast:Cue::Erased));
        assert(S.Print(End::Wipe)==Cue::None && S.Print(End::Air)==Cue::None && S.Switch()==Cue::None);
        for(int I=0;I<Hz*5.;++I)S.Tick(Dt,true,true);
        assert(S.Done() && S.Tail==4. && S.Choice==Outcome && !S.Audible());
        ++Total;
    }
    std::printf("Echo: %u voice, blackout, quiet, bypass and ending cases passed.\n",Total);
}

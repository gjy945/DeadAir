#include "../Source/DeadAir/EchoRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAEcho;
int main() {
    unsigned Steps=0;
    for(int Hz:{20,24,30,45,50,60,90,120,144})for(int Gap=0;Gap<=50;++Gap) {
        Booth B;
        assert(!B.Impact(0.) && B.Phones()==Cue::Connected && !B.Impact(0.));
        assert(B.Toggle()==Cue::Silent);
        const unsigned Pings=B.Pings;
        const double D=Gap*.1;
        const bool Heard=B.Impact(D);
        assert(Heard==(D<4.65) && B.Ringing()==Heard);
        if(Heard) {
            assert(B.Contact<=1. && B.Contact>.22 && !B.Audible());
            if(Gap<46)assert(!B.Impact(4.6));
            Booth Late;Late.Join(B);assert(!Late.Ringing());
            for(int I=0;I<Hz;++I)B.Tick(1./Hz,true,false);
            assert(B.Ringing() && B.Pings==Pings);
            for(int I=0;I<Hz/2;++I)B.Tick(1./Hz,true,false);
            assert(!B.Ringing() && !B.Noisy() && B.Pings==Pings);
            assert(B.Impact(0.) && B.Switch()==Cue::Lost && !B.Ringing() && !B.Impact(0.));
        }
        ++Steps;
    }
    printf("Heel pickup: %u ranges, rates, fade, power, priority and late receivers passed.\n",Steps);
    unsigned Votes=0;
    for(int People=1;People<=4;++People) {
        int Limit=1;
        for(int I=0;I<People;++I)Limit*=3;
        for(int Marks=0;Marks<Limit;++Marks) {
            Ballot Count;
            unsigned A=0,W=0;
            for(int I=0,Code=Marks;I<People;++I,Code/=3) {
                Count.Add(End(Code%3));A+=Code%3==1;W+=Code%3==2;
            }
            assert(Count.Present==unsigned(People) && Count.Split()==bool(A && W));
            assert(unsigned(Count.Lamps()&7)==A && unsigned(Count.Lamps()>>3)==W);
            assert(Count.Decision()==(A==Count.Present?End::Air:W==Count.Present?End::Wipe:End::Undecided));++Votes;
        }
    }
    assert(Ballot{}.Decision()==End::Undecided);
    for(int Side:{-1,1})for(bool Detour:{true,false}) {
        Booth A,B;A.Source=Side;A.Phones();B.Join(A);
        assert(B.Source==Side && !B.Wearing && A.Audible() && !B.Audible());
        B.Phones();A.Toggle();
        for(int I=0;I<140;++I){A.Tick(1./80.,true,false);B.Tick(1./80.,true,false);}
        assert(!A.Noisy() && B.Noisy() && B.CanHearDoor(23.,0.) && !B.CanHearDoor(8.,-11.));
        if(Detour)assert(B.Bypass()==Cue::Free && !B.CanHearDoor(23.,0.));
        else {B.Toggle();for(int I=0;I<100;++I)B.Tick(.02,true,false);assert(!B.Noisy());}
        assert(B.Handle()==Cue::Set);
        for(int I=0;I<100;++I)B.Tick(.02,true,false);
        Booth C;C.Join(B);
        assert(C.Open==1. && C.CatchSet==Detour && C.Source==Side && !C.Wearing && C.Noise==0.);
    }
    std::printf("Echo crew: %u decisions plus independent receivers, channel continuity and late joins passed.\n",Votes);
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

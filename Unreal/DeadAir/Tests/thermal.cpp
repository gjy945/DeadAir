#include "../Source/DeadAir/ThermalRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAThermal;
namespace {
int PartyCases() {
    int Count=0;
    for(const int N:{2,3,4})for(const int Rate:{24,60,144})for(const int Operator:{0,1}) {
        const double Dt=1./Rate;
        Spring Basin,Player[4];
        Basin.Flow=2.9;Basin.SetPoint=.55;
        auto& Dial=Player[Operator];
        auto& Lead=Player[1-Operator];
        assert(Dial.Handle()==Cue::Dial);
        for(int I=0;I<Rate*4 && !Basin.Diverted;++I) {
            Basin.Time+=Dt;
            for(int J=0;J<N;++J) {
                auto& P=Player[J];
                P.CopyBasin(Basin);
                const auto Step=P.Operate(Dt,0.,P.Temperature()>32.46?1.:0.);
                if(J==Operator)Basin.CopyBasin(P);
                else assert(!P.Busy() && Step==Cue::None);
            }
        }
        assert(Basin.Diverted && Basin.Time<2.5 && Basin.Time>1.5);
        Lead.CopyBasin(Basin);
        assert(Lead.Fall()==Cue::Grip);
        for(int I=0;I<5*Rate;++I) {
            Basin.Time+=Dt;Lead.CopyBasin(Basin);Lead.Operate(Dt,1.,0.);
            Basin.CopyBasin(Lead);
        }
        assert(Lead.Upstream && !Basin.Upstream && !Dial.Upstream);
        assert(Lead.Plate()==Cue::Exposed);Basin.CopyBasin(Lead);Dial.CopyBasin(Basin);
        assert(Dial.Film && Dial.Rescue()==Cue::None && Lead.Rescue()==Cue::Lift);
        for(int I=0;I<Rate*2;++I)Lead.Operate(Dt,1.,0.);
        for(int I=0;I<Rate*3;++I)Lead.Operate(Dt,-1.,0.);
        assert(!Lead.Busy() && Lead.Upstream && !Lead.Outside);
        Lead.Time=1.22;
        for(int I=0;I<Rate;++I)Lead.Exposure(Dt,{36.,Shoal(36.)+.63,6.});
        Dial.CopyBasin(Lead);
        assert(Lead.Steam==1. && Dial.Steam==0.);
        for(int Hidden=0;Hidden<N;++Hidden) {
            Spring::Witnesses Climbing,Looking,Watching,Missing,Ready;
            for(int J=0;J<N;++J) {
                Climbing.Include(J!=Hidden,false,false,true);
                Looking.Include(true,J==Hidden,false,true);
                Watching.Include(true,false,J==Hidden,true);
                Missing.Include(true,false,false,J!=Hidden);
                Ready.Include(true,false,false,true);
            }
            assert(!Climbing.Cover() && !Climbing.Develop() && !Climbing.Cross());
            assert(!Looking.Cover() && !Watching.Develop() && !Missing.Cross());
            assert(Ready.Cover() && Ready.Develop() && Ready.Cross());
            ++Count;
        }
    }
    Spring::Witnesses Empty;
    assert(!Empty.Cover() && !Empty.Develop() && !Empty.Cross());
    return Count;
}
}

int main() {
    int Actions=0;
    for(int Hz:{15,20,24,30,45,60,72,90,120,144}) {
        Spring Site,Observer;
        Site.Outside=Site.Sealed=true;
        assert(!Site.Stamp(Spring::Stone,3.,true) && !Site.Stamp(Spring::Stone,4.8,false));
        assert(!Site.Stamp({62.45,3.01,19.06},4.8,true));
        assert(Site.Stamp(Spring::Stone,4.8,true));
        int Blasts=0;
        for(int Tick=0;Tick<Hz*4;++Tick) {
            const bool Fired=Site.Discharge(1./Hz);
            assert(!Site.Stamp(Spring::Stone,4.8,true));
            Observer.FromStrike(Site.StrikeBits(),.15);
            assert(Site.ExposedGate()==Observer.ExposedGate());
            assert(Site.Charged()==Observer.Charged());
            if(Fired) {
                ++Blasts;
                assert(std::abs((Tick+1.)/Hz-2.2)<1.001/Hz);
                assert(Spring::WithinBlast({62.8,.2,19.02}) && !Spring::WithinBlast({64.12,2.85,19.03}));
            }
            ++Actions;
        }
        assert(Blasts==1 && !Site.Coffee && Site.StrikeBits()==15);
        assert(Site.Develop(true,12.)==Cue::None && Site.Develop(false,12.)==Cue::Developed);
    }
    printf("Stormstone: %d wire samples, one discharge, slow and airborne steps, sheltered table and gaze passed.\n",Actions);
    printf("Spring crew: %d valve, climb, heat, gaze and muster cases passed.\n",PartyCases());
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

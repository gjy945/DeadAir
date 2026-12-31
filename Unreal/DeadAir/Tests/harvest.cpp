#include "../Source/DeadAir/HarvestRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DAHarvest;
    int Runs=0;
    for (int Hz:{5,30,60,144}) {
        const double Dt=1./Hz;
        for(int Wind:{1,3}) for(int Low:{0,1}) for(bool Wrong:{false,true}) for(int Track:{0,1,2}) {
            Route F;
            F.Wind=Wind; F.Low=Low; F.Track=Track;
            assert(F.Use(Device::Screen)==Event::Locked);
            assert(F.Use(Device::Brake)==Event::NeedBelt);
            assert(F.Use(Device::Belt)==Event::Locked);
            assert(F.Use(Device::Store)==Event::Open);
            for(int I=0;I<Hz;++I) F.Tick(Dt);
            assert(F.Use(Device::Belt)==Event::Belt);
            assert(F.Use(Device::Store)==Event::Close);
            F.Tick(1,true);
            assert(F.Store==1.);
            F.Tick(1);
            assert(F.Store==0.);
            assert(F.Use(Device::Brake)==Event::Crosswind);
            for(int I=0;I<Wind;++I)
                assert(F.Use(Device::Vane)==(I+1==Wind?Event::Aligned:Event::Crosswind));
            assert(F.Use(Device::Brake)==Event::Start);
            assert(F.Use(Device::Vane)==Event::None && F.Aligned());
            assert(F.Use(Device::Film)==Event::Locked);
            if (Wrong) {
                assert(F.Use(Low?Device::West:Device::East)==Event::Backflow);
                assert(F.Pressure>0. && !F.Draining);
            }
            assert(F.Use(Low?Device::East:Device::West)==Event::Draining);
            if (Wrong) {
                const auto Other=Low?Device::West:Device::East;
                assert(!F.Released && F.Relief()==0 && F.Use(Other)==Event::Spill);
                assert(!F.Rushing() && F.Relief()==31 && F.Pressure==0);
                assert(F.Use(Other)==Event::Spent && F.Flush==Route::Charge);
                assert(F.Use(Low?Device::East:Device::West)==Event::None);
                Furrow W;W.At={45,4};
                Position Foot{52,-9};
                F.Listen(W,&Foot);
                assert(W.Last.Distance(Foot)==0);
                F.Tick(.8);
                F.Listen(W,&Foot);
                assert(F.Rushing() && W.Last.Distance(Route::Pond)==0);
                Route Replica; Replica.ReadRelief(F.Relief());
                assert(Replica.Rushing() && std::abs(Replica.Flush-F.Flush)<.161);
                Furrow Outside; Outside.At={1,8};
                Position Close{1,2}; F.Listen(Outside,&Close);
                assert(Outside.Last.Distance(Close)==0);
                W.Mode=Threat::Strike; W.Last=Foot;
                F.Listen(W,nullptr);assert(W.Mode==Threat::Strike && W.Last.Distance(Foot)==0);
            }
            int Opened=0;
            for (int I=0;I<14*Hz;++I) Opened+=F.Tick(Dt)==Event::Empty;
            assert(!F.Rushing() && F.Relief()==unsigned(Wrong));
            if (Wrong)assert(F.Use(Low?Device::West:Device::East)==Event::Spent);
            assert(Opened==1 && F.Drain==1. && F.Doors==1. && F.Spin>0. && F.Pressure==0.);
            assert(F.Use(Device::Film)==Event::Carry && F.Use(Device::Projector)==Event::Locked);
            for (int I=0;I<30*Hz && F.Gust()<=.68;++I) F.Tick(Dt);
            assert(F.Use(Device::Dry)==Event::Gust);
            for(int I=0;I<15*Hz && F.Gust()>.68;++I) F.Tick(Dt);
            const auto Tape=[&](int N){return static_cast<Device>(static_cast<int>(Device::TapeA)+N);};
            assert(F.Use(Tape(Track))==Event::Locked);
            assert(F.Use(Device::Dry)==Event::Hang && !F.Dry);
            assert(F.Use(Device::Dry)==Event::None);
            assert(F.Use(Tape((Track+1)%3))==Event::WrongTrack);
            assert(F.Use(Tape((Track+2)%3))==Event::WrongTrack);
            assert(!F.Sync && F.Use(Device::Projector)==Event::Locked);
            if (!Wrong) assert(F.Use(Tape(Track))==Event::Synced && F.Use(Device::Projector)==Event::Locked);
            int Ready=0;
            for(int I=0;I<7*Hz;++I) Ready+=F.Tick(Dt)==Event::Dry;
            assert(F.Dry && Ready==1);
            if (Wrong) assert(F.Use(Device::Projector)==Event::Locked && F.Use(Tape(Track))==Event::Synced);
            assert(F.Use(Device::Projector)==Event::Playing);
            assert(F.Use(Device::Screen)==Event::Locked);
            for(int I=0;I<2*Hz;++I) F.Tick(Dt);
            assert(F.Use(Device::Screen)==Event::Done && F.Use(Device::Screen)==Event::None);
            ++Runs;
        }
        for (int Escape:{0,1,2}) {
            Furrow Worm;
            for (int I=0;I<2*Hz;++I) {
                assert(!Worm.Tick(Dt,{9,0},true,false));
                assert(!Worm.Tick(Dt,{9,0},false,true));
                assert(Worm.Mode==Threat::Buried);
            }
            bool Killed=false;
            for(int I=0;I<5*Hz && Worm.Mode!=Threat::Sinking;++I) {
                const auto Old=Worm.At;
                const bool After=Worm.Mode==Threat::Strike;
                const Position Player{9.,After && Escape==1 ? 3. : 0.};
                Killed|=Worm.Tick(Dt,Player,!After || Escape!=2,!After);
                assert(Old.Distance(Worm.At)<=6.4*Dt+.00001);
            }
            assert(Worm.Mode==Threat::Sinking && Killed==(Escape==0));
            assert(Worm.At.Distance({9,0})<.55);
            for(int I=0;I<3*Hz;++I) Worm.Tick(Dt,{9,3},true,false);
            assert(Worm.Mode==Threat::Buried);
        }
        // A wave advances once regardless of crew size. Check that the
        // first victim does not consume the hit for a second nearby player.
        Furrow Shared;
        Shared.Listen({6,0});
        int Impacts=0;
        for(int I=0;I<6*Hz;++I) {
            if(!Shared.Advance(Dt)) continue;
            ++Impacts;
            assert(Shared.Reaches({6,0},true));
            assert(Shared.Reaches({6,1.4},true));
            assert(!Shared.Reaches({6,.1},false));
            assert(!Shared.Reaches({6,2.},true));
        }
        assert(Impacts==1 && Shared.Mode==Threat::Buried);
        Furrow Lost;
        Lost.Listen({72,0});
        assert(Lost.Mode==Threat::Buried);
        Lost.Listen({45,0});
        for(int I=0;I<7*Hz;++I) Lost.Tick(Dt,{0,6},true,false);
        assert(Lost.Mode==Threat::Buried && Lost.At.X<34 && Lost.At.Y==0);
    }
    std::printf("Harvest: %d wind, water and projection paths, 48 optional sluice diversions, 12 soil encounters, 4 shared strikes and 4 lost trails passed.\n",Runs);
}

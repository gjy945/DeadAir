#include "../Source/DeadAir/CulvertRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DACulvert;
    int branches=0,steamPaths=0,crews=0;
    for (int hz:{5,30,60,144}) {
        const double frame=1./hz;
        // Advance the world once for the whole group. Separate danger
        // meters must never charge a teammate in the other tunnel.
        for(int size:{2,3,4}) for(int order:{1,-1}) {
            const int a=order>0?0:size-1, b=size-1-a;
            const double dt=1./std::max(hz,60);
            Route r;
            std::array<Visit,4> players{};
            std::array<Exposure,4> meters{};
            players[a]={-1200.,1580.};
            players[b]={1200.,1580.};
            auto step=[&](double duration,Wave expected) {
                const double initial=r.Clock;
                Wave last=Wave::Still;
                for(double t=0;t<duration-1.e-7;t+=dt) {
                    r.Advance(dt,players.data(),size);
                    for(int i=0;i<size;++i) {
                        const auto hit=r.Contact(dt,players[i],meters[i]);
                        if (i==a) last=hit;
                        else assert(hit==Wave::Still);
                    }
                }
                assert(std::abs(r.Clock-initial-duration)<dt+1.e-7 && last==expected);
            };
            step(.92,Wave::Wash);
            assert(meters[a].Pull>.90 && !meters[b].Pull);
            players[a]={380.,2400.,0.,0.,false,false,true};
            players[b]={-234.,2400.};
            step(.15,Wave::Still);
            assert(r.Rats.LastNoise==380.);
            players[a]={}; players[b]={};
            step(.48,Wave::Still);
            assert(r.Rats.Alarm>0. && r.Rats.LastNoise==380.);
            assert(r.Touch(Action::KnockLeft));
            players[b]={510.,2400.,0.,0.,false,false,true};
            step(4.5,Wave::Still);
            assert(r.Rats.Centre==-961.);
            r.Shift=1.;
            players[a]={719.,4000.,0.,0.,false,true};
            players[b]={1010.,4000.,0.,-43.,false,true};
            step(3.65,Wave::Still);
            assert(r.Teeth.Mode==Glare::Closing && r.Teeth.LastSeen==719. && !r.Teeth.Cover);
            players[a].Visible=false;
            step(.4,Wave::Still);
            assert(r.Teeth.Mode==Glare::Listening && r.Teeth.LastSeen==719.);
            players[b].Light=true;
            step(.12,Wave::Still);
            assert(r.Teeth.Mode==Glare::Closing && r.Teeth.LastSeen==1010.);
            players[a].Pitch=-45.;players[b].Light=false;
            step(5.,Wave::Still);
            assert(r.Teeth.Mode==Glare::Gone);
            players[a]={400.,7500.};players[b]={400.,7320.};
            r.Clock=.81;
            step(.34,Wave::Scald);
            assert(meters[a].Heat>.3 && !meters[b].Heat);
            ++crews;
        }
        for (int side:{1,-1}) for (int knock:{1,-1}) for (int lamp:{0,1}) {
            Route r;
            r.Dry=side;
            auto run=[&](Visit at,double time) {
                while (time>1.e-7) {
                    const double d=std::min(frame,time);
                    const int n=std::max(1,int(std::ceil(d*60.)));
                    for(int i=0;i<n;++i) {
                        Wave result=r.Step(d/n,at);
                        if(result!=Wave::Still)return result;
                    }
                    time-=d;
                }
                return Wave::Still;
            };
            assert(!r.Touch(Action::Ladder) && !r.Touch(Action::Divert));
            assert(r.Touch(Action::Test) && r.FloatX()==0.);
            assert(run({0.,610.},3.4)==Wave::Still && r.FloatX()*side>561.);
            assert(run({-1200.*side,1680.},1.1)==Wave::Wash);
            r.Retry();
            assert(run({1200.*side,1680.},1.2)==Wave::Still);
            assert(run({0.,2400.},2.)==Wave::Bite);
            r.Retry();
            assert(r.Touch(knock<0?Action::KnockLeft:Action::KnockRight));
            assert(run({670.*knock,2480.},1.4)==Wave::Still);
            assert(run({0.,2400.},4.)==Wave::Still && r.Rats.Centre*knock>950.);
            assert(run({20.,3460.},1.)==Wave::Still && r.Anchor==1);
            assert(run({984.,4000.},2.)==Wave::Wash);
            r.Retry();
            assert(r.Touch(Action::Wrench) && !r.Touch(Action::Wrench) && !r.Touch(Action::Bypass));
            assert(r.Touch(Action::Divert) && !r.Touch(Action::Divert) && r.Anchor==2);
            assert(run({-1447.,5500.},4.3)==Wave::Still && r.Clearance==1. && r.Shift==1.);
            assert(run({-2000.,4956.},1.)==Wave::Wash);
            r.Retry();
            assert(run({500.,4000.,0.,0.,true,true},8.1)==Wave::Gaze);
            r.Retry();
            assert(run({500.,4000.,0.,0.,bool(lamp),true},4.)==Wave::Still && r.Teeth.Mode==Glare::Closing);
            const double recorded=r.Teeth.LastSeen;
            assert(run({-192.,4000.,0.,0.,true,false},.6)==Wave::Still && r.Teeth.LastSeen==recorded);
            assert(run({-196.,4000.,0.,0.,true,false},4.)==Wave::Still && r.Teeth.Mode==Glare::Leaving);
            r.Retry();
            assert(run({490.,4000.,0.,-46.,true,true},3.0)==Wave::Still && r.Teeth.Mode==Glare::Peering);
            assert(run({490.,4000.,0.,-46.,false,true},.67)==Wave::Still && r.Teeth.Cover>.65);
            assert(run({490.,4000.,0.,-5.,false,true},.1)==Wave::Still && r.Teeth.Cover==0.);
            assert(run({490.,4000.,0.,-41.,false,true},4.8)==Wave::Still && r.Teeth.Mode==Glare::Gone);
            assert(run({2340.,4700.},.3)==Wave::Still && r.Anchor==3);
            assert(run({390.,7200.},.3)==Wave::Still && r.Anchor==4);
            assert(run({435.,7500.},8.)==Wave::Scald);
            r.Retry();
            assert(r.Teeth.Mode==Glare::Gone && r.Touch(Action::Bypass));
            assert(run({1400.,7250.},1.6)==Wave::Still && r.Bypass==1.);
            for (int i=0;i<3;++i)assert(run({455.,7500.+360.*i},9.)==Wave::Still);
            assert(r.Touch(Action::Ladder) && r.Finished && !r.Touch(Action::Ladder));
            ++branches;
        }
        // Cross without operating the maintenance return. Move one bank at
        // a time from different phases and use only the visible falling edge.
        for(int phase=0;phase<69;++phase) {
            Route r;
            r.Clock=phase*.1;
            for (int nozzle=0;nozzle<3;++nozzle) {
                double y=7320.+360*nozzle;
                for(int stage=0;stage<2;++stage) {
                    int left=8*hz;
                    while (stage?r.Steam(nozzle)>.06:r.Steam(nozzle)<.7) {
                        assert(--left>0);
                        assert(r.Step(frame,{420.,y})==Wave::Still);
                    }
                }
                for(double advance=0.;advance<360.;advance+=frame*285.)
                    assert(r.Step(frame,{420.,y+advance})==Wave::Still);
            }
            ++steamPaths;
        }
    }
    std::printf("Culvert: %d shared clocks and independent exposure checks.\n",crews);
    std::printf("Culvert: %d branch/encounter runs, %d manual steam crossings at four frame rates.\n",branches,steamPaths);
}

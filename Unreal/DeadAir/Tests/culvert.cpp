#include "../Source/DeadAir/CulvertRoute.h"
#include <cassert>
#include <cstdio>

int main() {
    using namespace DACulvert;
    int branches=0,steamPaths=0;
    for (int hz:{5,30,60,144}) {
        const double frame=1./hz;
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
    std::printf("Culvert: %d branch/encounter runs, %d manual steam crossings at four frame rates.\n",branches,steamPaths);
}

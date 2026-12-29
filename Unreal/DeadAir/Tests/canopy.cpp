#include "../Source/DeadAir/CanopyRoute.h"
#include <cassert>
#include <cstdio>
using namespace DACanopy;
int main() {
    int Paths=0;double MaxSpeed=0.;
    for (int Rate:{20,24,30,45,60,90,120,144})for (int Wet:{-1,1})
    for (bool Missed:{false,true})for(bool Old:{false,true})for(bool Fell:{false,true}) {
        double Dt=1./Rate;
        Water S;S.Wet=Wet;
        auto Go=[&](int Frames) {
            int Stops=0;
            for(int I=0;I<Frames;++I) {
                auto Was=S.Basket();
                auto Event=S.Step(Dt);
                Stops+=Event==Call::Disembark;
                MaxSpeed=std::max(MaxSpeed,Span(Was,S.Basket())/Dt);
                assert(MaxSpeed<6.);
                assert(S.Arm==Wet || S.Arm==-Wet);
                if (S.Aboard)assert(S.Direction);
            }
            return Stops;
        };
        assert(S.Dive()==Call::None && S.Share()==Call::None && S.CatchRain()==Call::None);
        assert(S.ClearBough(Landing::Archive)==Call::None);
        assert(S.SetSluice(Old?-Wet:Wet)==Call::Route);
        assert(S.Ride(Landing::Basin)==Call::Board);
        assert(S.Ride(Landing::Basin)==Call::None && S.SetSluice(-Wet)==Call::None);
        if(Fell) {
            Go(9*Rate);
            auto Before=S.Basket();S.PlayerLost();
            assert(S.SetSluice(Wet)==Call::Recall);
            assert(Span(Before,S.Basket())<1.e-10);
            assert(Go(11*Rate)==0 && S.AtBasin());
            assert(S.SetSluice(Old?-Wet:Wet)==Call::Route && S.Ride(Landing::Basin)==Call::Board);
        }
        assert(Go(Rate*16)==1 && S.AtTop());
        if(Old) {
            assert(S.Bank(S.Arm)==Landing::Archive);
            assert(S.Spool()==Call::Cry && S.Spool()==Call::None);
            Go(Rate*4);
            assert(S.Chorus==0. && S.Lure>0.);
            assert(S.Ride(Landing::SplitPipe)==Call::None);
            if (!Missed) {
                assert(S.Ride(Landing::Archive)==Call::Return && Go(Rate*16)==1);
                assert(S.SetSluice(Wet)==Call::Route);
                assert(S.Ride(Landing::Basin)==Call::Board && Go(Rate*16)==1);
            }
        }
        if(Missed) {
            auto Before=S.Basket();
            assert(S.SetSluice(-S.Arm)==Call::Recall);
            assert(Span(Before,S.Basket())<1.e-10);
            assert(Go(Rate*16)==0 && S.AtBasin());
        } else assert(S.Bank(S.Arm)==Landing::SplitPipe);
        assert(S.ClearBough(Landing::SplitPipe)==Call::None);
        assert(S.Focus(-Wet)==Call::WrongLeaf && !S.Lens);
        S.SpotY=Wet*-1.62;S.SpotZ=1.29;
        assert(S.Focus(Wet)==Call::Sight);
        for(int I=0;I<Rate;++I)S.Aim(Dt,0.,0.);
        assert(!S.Pipe && S.Heat==0.);
        assert(S.Focus(0)==Call::LetGo && S.Focus(Wet)==Call::Sight);
        int Releases=0;
        for(int I=0;I<4*Rate;++I) {
            Releases+=S.Aim(Dt,S.SpotZ>.07?-1.:0.,std::abs(S.SpotY)>.07?Wet:0.)==Call::Drain;
        }
        assert(Releases==1 && !S.Lens && S.Pipe);
        assert(S.ClearBough(Landing::SplitPipe)==Call::None);
        assert(S.CatchRain()==Call::None && S.Mount()==Call::None);
        Go(5*Rate);
        assert(S.Mount()==Call::None);
        assert(S.CatchRain()==Call::Sip && S.CatchRain()==Call::None);
        assert(S.Mount()==Call::Slide);
        assert(S.Mount()==Call::None);
        for(int I=0;I<Rate*7 && S.Stream>=0.;++I) {
            auto P=S.Chute();Go(1);
            if (S.Stream>=0.)assert(Span(P,S.Chute())<10.5*Dt);
        }
        assert(S.Stream<0.);
        S.PlayerLost();
        assert(S.Ladle && S.Pipe && !S.Chorus && !S.Lure);
        assert(S.Share()==Call::Pour && S.Dive()==Call::None);
        Go(3*Rate);
        assert(S.Dive()==Call::Spring && S.Dive()==Call::None);
        ++Paths;
    }
    std::printf("Canopy: %d cable, mirror, recall, loss and sluice paths passed, peak %.3f m/s\n",Paths,MaxSpeed);
}

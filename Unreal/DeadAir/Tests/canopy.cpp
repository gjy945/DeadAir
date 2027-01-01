#include "../Source/DeadAir/CanopyRoute.h"
#include <cassert>
#include <cstdio>
using namespace DACanopy;
static int Parties() {
    int Runs=0;
    for(int Rate:{20,24,30,60,90,144})for(int Side:{-1,1})for(int Count:{2,3,4}) {
        Water River,Players[4];
        River.Wet=Side;
        River.SpotY=-1.62*Side;River.SpotZ=1.29;
        const double Dt=1./Rate;
        auto& Passenger=Players[Count-1];
        Passenger.ReadRiver(River);
        assert(Passenger.SetSluice(Side)==Call::Route);
        assert(Passenger.Ride(Landing::Basin)==Call::Board);
        River.ReadRiver(Passenger);
        assert(!River.Heavy());
        int Stops=0;
        auto Tick=[&]() {
            const auto Change=River.FlowStep(Dt);
            for(int I=0;I<Count;++I) {
                auto& P=Players[I];
                P.ReadRiver(River);
                assert(P.T==River.T && P.Time==River.Time);
                if(P.Aboard && Change==Call::Dock) {++Stops;P.Aboard=false;}
                P.SlideStep(Dt);
            }
        };
        for(int I=0;I<16*Rate;++I) {
            Tick();
            assert(!Players[0].Aboard);
            if(I==5*Rate)assert(River.T>.28 && River.T<.35 && Passenger.Aboard);
        }
        assert(Stops==1 && Passenger.AtTop());
        assert(River.Spool()==Call::Cry);
        auto& Glass=Players[0];
        Glass.ReadRiver(River);
        assert(Glass.Focus(-Side)==Call::WrongLeaf && Glass.Focus(Side)==Call::Sight);
        for(int I=0;I<3*Rate && !River.Pipe;++I) {
            Tick();
            Glass.Aim(Dt,Glass.SpotZ>.08?-1.:0.,Glass.SpotY*Side<-.09?Side:0.);
            River.ReadRiver(Glass);
            assert(!Passenger.Lens && !River.Lens);
        }
        assert(River.Pipe && River.Heat==1. && !Glass.Lens && River.Chorus>0.);
        assert(Passenger.CatchRain()==Call::None);
        for(int I=0;I<4*Rate;++I)Tick();
        assert(Passenger.CatchRain()==Call::Sip && Passenger.Mount()==Call::Slide);
        for(int I=0;I<2*Rate;++I)Tick();
        assert(!Glass.Ladle && Glass.Stream<0. && Passenger.Stream>.3);
        assert(Glass.Share()==Call::None && Glass.Dive()==Call::None);
        Glass.Stream=0.;
        for(int I=0;I<5*Rate;++I)Tick();
        assert(Glass.Stream>.7 && Passenger.Stream<0.);
        assert(Passenger.Share()==Call::Pour);
        River.ReadRiver(Passenger);
        for(int I=0;I<3*Rate;++I)Tick();
        assert(Glass.Stream<0. && Glass.Dive()==Call::Spring);
        River.ReadRiver(Glass);
        assert(River.Complete && !River.Ladle && River.Dive()==Call::None);
        ++Runs;
    }
    return Runs;
}
int main() {
    int Screens=0;
    for(int Rate:{20,24,30,45,60,90,120,144})for(int Side:{-1,1}) {
        Water River;
        River.Wet=Side;
        const double Y=15.5*Side;
        const Point Dog{62.,Y,19.61},Runner{57.,Y,20.71};
        assert(!River.CrossesWater(Dog,Runner));
        River.Heat=1.;
        assert(River.ClearBough(Landing::SplitPipe)==Call::Drain);
        bool Cut=false;
        for(int I=0;I<Rate*5;++I) {
            River.FlowStep(1./Rate);
            Water Remote;Remote.ReadRiver(River);
            const bool Veiled=River.CrossesWater(Dog,Runner);
            assert(Veiled==Remote.CrossesWater(Runner,Dog));
            assert(!Cut || Veiled);
            Cut=Veiled;
            assert(!River.CrossesWater({62.,-Y,19.61},{57.,-Y,20.71}));
            assert(!River.CrossesWater({62.,Y,19.61},{60.,Y,20.71}));
            assert(!River.CrossesWater({62.,Y+2.,20.2},{57.,Y+2.,20.7}));
            assert(!River.CrossesWater({59.53,Y,19.61},{58.97,Y,20.71}));
            assert(!River.CrossesWater({59.18,Y,19.61},{59.18,Y,20.71}));
            assert(!River.CrossesWater({61.,Y,22.42},{57.,Y,23.}));
            ++Screens;
        }
        assert(Cut && River.Hearing({59.,Y,20.},true)<2.35);
        assert(River.Hearing({59.,-Y,20.},true)==12.5 && River.Hearing({64.,Y,20.},false)==6.8);
    }
    std::printf("Rain veil: %d frames, near contact, dry arch and height limits passed.\n",Screens);
    std::printf("Canopy crew: %d party routes, shared clock, mirror and private slides passed.\n",Parties());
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

#include "../Source/DeadAir/WardRoute.h"
#include <cassert>
#include <cstdio>
int main() {
    using namespace DAWard;
    using E=Event;
    int Trips=0;
    for (int Hz:{5,30,60,144,240}) for(int Source:{0,1}) for(int Mask=0;Mask<4;++Mask) {
        const int Other=1-Source;
        const Device Dial{Use::Call,Source},Answer{Use::Call,Other};
        Route R;
        assert(R.Touch(Dial)==E::TwoShut && !R.Page);
        R.Door[4+Other].Open=Mask&1;R.Door[8+Other].Open=Mask&2;
        R.Door[4+Source].Open=R.Door[8+Source].Open=true;
        ++Trips;
        if (!Mask) continue;
        assert(R.Touch(Dial)==E::Ring && R.Receiving()==Other);
        assert(R.Touch(Answer)==E::PickedUp && !R.Page);
        assert(R.Touch(Dial)==E::Ring && R.Touch(Dial,true)==E::Blocked && R.Page);
        int Extra=0,Off=0;
        for(int I=0;I<16*Hz;++I) {
            double Now=R.Time;R.Advance(1./Hz);
            const auto Bell=R.CheckBell(Now);
            Extra+=Bell==E::Echo;Off+=Bell==E::PickedUp;
        }
        assert(Extra==2 && Off==1 && !R.Page);
        assert(R.Door[4+Other].Open==bool(Mask&1) && R.Door[8+Other].Open==bool(Mask&2));
        assert(R.Touch(Dial)==E::Ring && R.Touch(Dial)==E::Seal && !R.Page);
        assert(!R.Door[4+Other].Open && !R.Door[8+Other].Open);
        assert(R.Door[4+Source].Open && R.Door[8+Source].Open);
        assert(R.Touch({Use::Door,4+Other})==E::Opening);
    }
    std::printf("Ward: %d operator calls, receiver pickup, interlock and timeout cases passed\n",Trips);
    int Count=0;
    for (int Rate:{5,30,60,144}) {
        const double Dt=1./Rate;
        for (int Bed=0;Bed<4;++Bed) for(int Room:{0,1})
        for (int Angle=0;Angle<4;++Angle) for(int Shift:{-1,0,1}) {
            Route R;
            R.Set(Bed,Room,Angle,Shift);
            assert(R.Touch({Use::Rescue})==E::Quiet && R.Touch({Use::Bus})==E::Quiet);
            assert(R.Touch({Use::Viewer})==E::NoFilm);
            assert(R.Touch({Use::Phone,Room})==E::NoLine);
            bool Saw[4]={};
            for(int I=0;I<Rate*5;++I) {
                for(int B=0;B<4;++B) {
                    Saw[B]|=R.Lamp(B);
                    if(R.Drip(B)<.18) assert(R.Lamp(B)==(B!=Bed));
                }
                R.Advance(Dt);
            }
            for (bool On:Saw) assert(On);
            assert(R.Touch({Use::Bed,(Bed+1)%4})==E::FalseCall && !R.Film);
            assert(R.Touch({Use::Bed,Bed})==E::Film);
            R.Touch({Use::Viewer});
            for(int I=0;I<3 && R.Offset;I++) R.Touch({Use::Slide});
            for(int I=0;I<4 && R.Angle;I++) R.Touch({Use::Turn});
            assert(R.Read && R.Register() && R.Touch({Use::Turn})==E::Quiet);
            assert(R.Touch({Use::Phone,1-Room})==E::WrongLine && !R.Called);
            assert(R.Touch({Use::Phone,Room})==E::Dispatch && R.Gate==0);
            int Open=0,City=0;
            for(int I=0;I<Rate*4;++I) Open+=R.Advance(Dt)==E::Out;
            assert(Open==1 && R.Touch({Use::Rescue})==E::Beacon);
            assert(R.Touch({Use::Bus})==E::Quiet);
            for(int I=0;I<Rate*5;++I) City+=R.Advance(Dt)==E::City;
            assert(City==1 && R.Touch({Use::Bus})==E::End && R.Finished);
            ++Count;
        }
        Route R;
        for(int I=0;I<Route::Doors;++I) {
            auto& D=R.Door[I];
            assert(R.Touch({Use::Door,I})==E::Opening);
            for(int J=0;J<Rate;++J) D.Advance(Dt,false);
            assert(D.Gap()==1 && R.Touch({Use::Door,I},true)==E::Blocked);
            assert(R.Touch({Use::Door,I})==E::Closing);
            D.Advance(Dt,false);
            assert(D.Advance(Dt,true) && D.Open);
        }
        assert(R.Touch({Use::Cart})==E::Rolling);
        R.Advance(1.,true);assert(R.Cart==0);
        R.Advance(1.3);assert(R.Cart==1);
        for(int Mode=0;Mode<5;Mode++) {
            Snatch S;
            assert(!S.Commit(244,0) && S.Commit(200.,0.));
            int Hits=0;
            for(int J=0;J<Rate*2;++J) {
                const double X=Mode==3?253.:Mode==4?-50.:190.;
                if(S.Tick(Dt,X,Mode==1?60.:4.,Mode!=2)) {
                    assert((J+1)*Dt>=.6);
                    ++Hits;
                }
            }
            assert(Hits==(Mode==0) && !S.Active && S.Commit(100,100));
        }
    }
    std::printf("Ward: %d bedside, registration and dispatch paths, 40 door reversals, cart and 20 strike cases passed.\n",Count);
}

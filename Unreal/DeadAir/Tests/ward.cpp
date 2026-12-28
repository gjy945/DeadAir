#include "../Source/DeadAir/WardRoute.h"
#include <cassert>
#include <cstdio>
int main() {
    using namespace DAWard;
    using E=Event;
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

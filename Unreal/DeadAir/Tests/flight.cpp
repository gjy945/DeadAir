#include "../Source/DeadAir/StreetFlight.h"
#include <cassert>
#include <cstdio>
using namespace DASuburb;
int main(){
    int Cases=0;
    for(int Hz:{5,30,60,144})for(int Side:{0,1})for(int Option=0;Option<=9;++Option) {
        const double Dt=1./Hz;
        Flock Group;
        Light People[]={{23.1,-.04,1.53,true,false},{17.9,2.4,1.55,false,false}};
        if(Option==3)People[0].Low=true;
        if(Option==4)People[0].Y=-6.1;
        if(Option==7)People[0].X=44.7;
        if(Option==8)People[0].Y=3.5;
        bool Dived=false,Followed=false,Looked=false,Lost=false,Turned=false;
        int Contact=-1;
        for(int J=0;J<Hz*12 && Contact<0;++J) {
            if(Option==1 && J==Hz)People[0].Held=false;
            if(Option==2 && Dived)People[0].Low=true;
            if(Option==8 && Dived)People[0].Y=3.67; // one step onto the curb
            if(Option==9 && Dived)People[0].Held=false; // too late to just turn off
            if(Option==5 && J==Hz){People[0].Held=false;People[1].Held=true;}
            const auto Prior=Group;
            Contact=Group.Tick(Dt,People,2,Option==6?20.8:0.,true,Side);
            assert(std::hypot(Group.X-Prior.X,Group.Y-Prior.Y,Group.Z-Prior.Z)<=8.5*Dt+.0001);
            assert(Group.X>=8.5 && Group.X<40. && std::abs(Group.Y)<4.16 && Group.Z>1.3);
            Dived|=Group.Mode==Flight::Dive;
            Followed|=Group.Mode==Flight::Focus;
            Looked|=Group.Mode==Flight::Search;
            Lost|=Group.Mode==Flight::Climb;
            Turned|=Group.Mode==Flight::Drawn;
        }
        if(Option==0 || Option==5 || Option==9)assert(Followed && Dived && Contact==(Option==5?1:0));
        else assert(Contact<0);
        if(Option==1 || Option==2)assert(Followed && Looked && Lost && Dived==(Option==2));
        if(Option==8)assert(Dived && Lost && Looked);
        if(Option==6)assert(Turned && !Dived);
        if(Option==3 || Option==4 || Option==7)assert(!Followed && !Dived);
        ++Cases;
    }
    std::printf("Street flight: %d runs testing light handoff, hiding, dip, porch lure, van, road boundary and contact.\n",Cases);
}

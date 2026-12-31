#pragma once
#include <algorithm>
#include <cmath>

namespace DASuburb {
// Metres in the unobstructed stretch between the dead end and the
// parked van. The houses, porches and both sidewalks are outside it.
enum class Flight { Roost, Focus, Dive, Search, Climb, Drawn };
struct Light {
    double X=0,Y=0,Height=0;
    bool Held=false,Low=false;
    bool InLane() const {
        return !Low && X>9.3 && X<39.1 && std::abs(Y)<3.54 && Height<2.25;
    }
    bool Exposed() const {return Held && InLane();}
};
struct Flock {
    Flight Mode=Flight::Roost;
    double X=23.1,Y=-2.1,Z=5.65;
    double AimX=X,AimY=Y,Turn=0,Clock=0,Age=0;
    void Set(Flight Next) {Mode=Next;Age=0;}
    void Fly(double Dt,double ToX,double ToY,double ToZ,double Speed) {
        const double Dx=ToX-X,Dy=ToY-Y,Dz=ToZ-Z;
        const double Step=std::min(1.,Dt*Speed/std::max(.001,std::hypot(Dx,Dy,Dz)));
        if(std::hypot(Dx,Dy)>.12)
            Turn+=std::clamp(std::remainder(std::atan2(Dy,Dx)-Turn,6.283185307),-Dt*4.3,Dt*4.3);
        X+=Step*Dx; Y+=Step*Dy; Z+=Step*Dz;
    }
    // A lit hand can hand the insects off to a different player. As
    // soon as the dive begins, commit to the last bright spot instead.
    int Tick(double Dt,const Light* People,int Count,double BellX,bool Power,int Dark) {
        if(!(Dt>0))return -1;
        while(Dt>1.e-8) {
            const double Step=std::min(Dt,1./90.);
            Clock+=Step;Age+=Step;Dt-=Step;
            int Pick=-1;
            double Near=15.2;
            for(int I=0;I<Count;++I) {
                const auto& P=People[I];
                const auto D=std::hypot(P.X-X,P.Y-Y);
                if(P.Exposed() && D<Near){Pick=I;Near=D;}
            }
            if(Mode==Flight::Dive) {
                Fly(Step,AimX,AimY,1.37,8.5);
                if(Z<1.97)for(int I=0;I<Count;++I) {
                    const auto& P=People[I];
                    if(P.InLane() && std::hypot(P.X-X,P.Y-Y,P.Height-Z)<.83) {
                        Set(Flight::Climb);
                        return I;
                    }
                }
                if(Age>2.3 || Z<=1.39)Set(Flight::Search);
                continue;
            }
            if(Mode==Flight::Climb) {
                Fly(Step,X,Y,5.73,4.3);
                if(Age>2.2)Set(Flight::Roost);
                continue;
            }
            if(BellX>0) {
                if(Mode!=Flight::Drawn)Set(Flight::Drawn);
                // The porch lamp flares with the bell. From the street
                // the nearer edge of either lit porch remains visible.
                Fly(Step,std::clamp(BellX,11.,38.25)+.54*std::sin(Clock*2.6),
                    -3.18+.38*std::cos(Clock*2.),3.55+.22*std::sin(Clock*4.9),6.4);
                continue;
            }
            if(Mode==Flight::Drawn)Set(Flight::Climb);
            if(Mode==Flight::Search) {
                Fly(Step,AimX+.64*std::sin(Age*3.3),AimY+.52*std::cos(Age*3.3),2.23+.3*std::cos(Age*4.),3.45);
                if(Age>=3.7)Set(Flight::Climb);
                continue;
            }
            if(Pick>=0 && Power) {
                const auto& P=People[Pick];
                if(Mode!=Flight::Focus)Set(Flight::Focus);
                AimX=P.X;AimY=P.Y;
                Fly(Step,AimX,AimY,3.61,6.7);
                if(Age>=1.52 && Near<6.1)Set(Flight::Dive);
            } else if(Mode==Flight::Focus)Set(Flight::Search);
            else {
                const double Pole=!Power?23.1:Dark==0?34.6:23.1;
                const double Side=!Power?-2.23:Dark==0?2.28:-2.36;
                Fly(Step,Pole+1.5*std::sin(1.05*Clock),Side+.8*std::cos(1.05*Clock),
                    5.35+.63*std::cos(Clock*1.9),3.54);
            }
        }
        return -1;
    }
};
}

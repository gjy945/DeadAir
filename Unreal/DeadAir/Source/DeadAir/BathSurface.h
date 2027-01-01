#pragma once
#include "BathRoute.h"
#include <cstdint>
#include <vector>

// A local, cosmetic shallow-water field. World units are metres, independent
// of camera direction. Dry tiles separate the intake, siphon and paper lane.
// Gameplay uses Basin::Depth; a wake never lifts a character or a pickup.
namespace DABath {
class Surface {
public:
    static constexpr int Density=12, Width=70*Density, Height=22*Density;
    static constexpr int Pixels=Width*Height;
    static constexpr double Step=1./48.;
    static constexpr float MaxHeight=.085f;
    static int Pixel(double X,double Y) {
        if(!(X>=-8. && X<62. && Y>=-11. && Y<11.))return -1;
        return int((X+8.)*Density)+Width*int((Y+11.)*Density);
    }
    Surface():Now(Pixels),Past(Pixels),Edges(Pixels),Domain(Pixels) {
        // Cut the walls once. Each row consists of contiguous wet runs,
        // so the inner loop has no collision queries or per-neighbour tests.
        for(int I=0;I<Pixels;++I)
            Domain[I]=Region((I%Width+.5)/Density-8.,(I/Width+.5)/Density-11.);
        for(int I=Width;I<Pixels-Width;++I) {
            const int Zone=Domain[I];
            if(!Zone)continue;
            Edges[I]=float((Domain[I-1]!=0)+(Domain[I+1]!=0)+(Domain[I-Width]!=0)+(Domain[I+Width]!=0));
            auto& Runs=Areas[Zone-1].Runs;
            if(!Runs.empty() && Runs.back().End==I)++Runs.back().End;
            else Runs.push_back({I,I+1});
        }
    }
    bool Wet(double X,double Y)const {
        const int I=Pixel(X,Y);
        return I>=0 && Domain[I]!=0;
    }
    float HeightAt(double X,double Y)const {
        const int I=Pixel(X,Y);
        return I<0?0.f:Now[I];
    }
    // A compact depression ejects a compensating rim. Normalise near banks
    // so a cut-off kick cannot push a net volume through the wall.
    bool Strike(double X,double Y,float Radius,float Velocity) {
        const int At=Pixel(X,Y);
        if(At<0 || !Domain[At] || !(Radius>=.17f && Radius<=.85f) || !std::isfinite(Velocity))return false;
        const auto Zone=Domain[At];
        const float CX=float((X+8.)*Density-.5),CY=float((Y+11.)*Density-.5);
        const float Scale=Radius*Density,Inv=1.f/(Scale*Scale);
        const int X0=std::max(1,int(CX-Scale)),X1=std::min(Width-2,int(CX+Scale));
        const int Y0=std::max(1,int(CY-Scale)),Y1=std::min(Height-2,int(CY+Scale));
        float Volume=0.f,Weight=0.f;
        for(int Pass=0;Pass<2;++Pass) {
            const float Bias=Volume/std::max(Weight,.001f);
            for(int Row=Y0;Row<=Y1;++Row)for(int Col=X0;Col<=X1;++Col) {
                const int I=Row*Width+Col;
                if(Domain[I]!=Zone)continue;
                const float U=Col-CX,V=Row-CY,Q=(U*U+V*V)*Inv;
                if(Q>=1.f)continue;
                const float W=(1.f-Q)*(1.f-Q);
                if(!Pass) {Volume+=W*(1.f-4.f*Q);Weight+=W;}
                else Past[I]+=Velocity*W*(1.f-4.f*Q-Bias);
            }
        }
        Areas[Zone-1].Remaining=168;
        return true;
    }
    void Foot(const Basin& Pool,Point Feet,bool Running,bool Landing,bool Duck) {
        if(Pool.Depth(Feet.X,Feet.Z)<=.018)return;
        Strike(Feet.X,Feet.Y,Landing?.64f:Running?.49f:.41f,
               Landing?.068f:Duck?.017f:Running?.049f:.034f);
    }
    // Fast clients can submit several poses per fixed step. Long stalls
    // discard old history rather than drawing a trail across a respawn.
    bool Advance(const Basin& Pool) {
        if(!Started || Pool.Time<Last.Time-.01 || Pool.Time-Last.Time>.4) {
            const bool Changed=Started && ClearHistory();
            Started=true;Last=Pool;Remainder=0.;Released=false;
            return Changed;
        }
        const double Elapsed=Pool.Time-Last.Time;
        if(Elapsed<0.)return false;
        Remainder+=Elapsed;
        if(Last.Plugged() && Pool.Bend && Pool.Ball>=Basin::PopAt)Released=true;
        bool Changed=false;
        while(Remainder+1e-8>=Step) {
            Remainder-=Step;
            // A frame can be shorter than a simulation tick. Interpolate
            // within the two poses that straddle this particular tick.
            const double Mix=std::clamp(1.-Remainder/std::max(1.e-8,Elapsed),0.,1.);
            if(Released && Remainder<Step) {
                Strike(13.67,-6.*Pool.Clear,.72f,.055f);
                Released=false;
            }
            Sources(Pool,Mix);
            Changed|=Integrate();
        }
        Last=Pool;
        return Changed;
    }
    // BGRA8, linear filtering. Red/green carry the negative surface
    // derivatives, blue the displacement. 128 is exactly neutral.
    void Pack(uint8_t* Data)const {
        for(const auto& Area:Areas)for(const auto& Run:Area.Runs) {
            if(!Area.Remaining)continue;
            for(int I=Run.First;I<Run.End;++I) {
                const float Dx=Now[I-1]-Now[I+1],Dy=Now[I-Width]-Now[I+Width];
                constexpr float Slope=.5f*Density/.0045f;
                Data[4*I+2]=Encode(Dx*Slope);
                Data[4*I+1]=Encode(Dy*Slope);
                Data[4*I]=Encode(Now[I]/.0007f);
            }
        }
    }
private:
    struct Run {int First,End;};
    struct Patch {std::vector<Run> Runs;int Remaining=0;};
    std::array<Patch,3> Areas;
    std::vector<float> Now,Past,Edges;
    std::vector<uint8_t> Domain;
    Basin Last;
    bool Started=false,Released=false;
    double Remainder=0.;
    static uint8_t Encode(float Value) {
        return uint8_t(std::clamp(128.5f+Value,0.f,255.f));
    }
    static uint8_t Region(double X,double Y) {
        const double A=std::abs(Y);
        if(X<19.5 && X> -7.5) {
            if((X< -1.38 || X>16.38) && A>1.38)return 0;
            if(A>=10.4 || (std::abs(X-10.5)<.15 && std::abs(A-6.)>1.03))return 0;
            if((std::abs(X-1.5)<.31 && std::abs(A-4.5)<.31) ||
               (std::abs(X-7.5)<.31 && (std::abs(A-1.5)<.31 || std::abs(A-7.5)<.31)) ||
               (std::abs(X-13.5)<.31 && std::abs(A-1.5)<.31))return 0;
            return 1;
        }
        if(X>25.6 && X<40.4 && ((Y> -7.4 && Y<1.39) || (Y>3.12 && Y<5.88)))return 2;
        if(X>40.6 && X<61.4 && A<7.4) {
            if(X>46.05 && X<58.05 && std::abs(A-2.54)<.13)return 0;
            if(std::abs(A-3.)<.31 && (std::abs(X-46.5)<.31 ||
               std::abs(X-52.5)<.31 || std::abs(X-58.5)<.31))return 0;
            return 3;
        }
        return 0;
    }
    void Clear(Patch& Area) {
        for(const auto& R:Area.Runs) {
            std::fill(Now.begin()+R.First,Now.begin()+R.End,0.f);
            std::fill(Past.begin()+R.First,Past.begin()+R.End,0.f);
        }
        Area.Remaining=0;
    }
    bool ClearHistory() {
        bool Changed=false;
        for(auto& Area:Areas)if(Area.Remaining) {Clear(Area);Changed=true;}
        return Changed;
    }
    bool Integrate() {
        bool Changed=false;
        for(auto& Area:Areas) {
            if(!Area.Remaining)continue;
            Changed=true;
            if(!--Area.Remaining) {Clear(Area);continue;}
            // Discrete wave equation at 2 m/s. Closed boundaries have
            // zero flux. Courant number is 0.5, below 1/sqrt(2).
            for(const auto& R:Area.Runs)for(int I=R.First;I<R.End;++I) {
                const float Lap=Now[I-1]+Now[I+1]+Now[I-Width]+Now[I+Width]-Edges[I]*Now[I];
                Past[I]=std::clamp(1.955f*Now[I]-.956f*Past[I]+.25f*Lap,-MaxHeight,MaxHeight);
            }
        }
        if(Changed)Now.swap(Past);
        return Changed;
    }
    void Sources(const Basin& Pool,double Mix) {
        const double Dt=Pool.Time-Last.Time;
        if(Dt<=0.)return;
        auto Trail=[&](Point A,Point B,float Radius,float Force,double Offset) {
            const double X=B.X-A.X,Y=B.Y-A.Y,D=std::hypot(X,Y);
            if(D<.00001 || D>Dt*6.)return;
            const float Push=Force*float(std::min(D/Dt,3.));
            const double Px=A.X+Mix*X,Py=A.Y+Mix*Y;
            Strike(Px+Offset*X/D,Py+Offset*Y/D,Radius,Push);
        };
        if(Pool.Ball>=0. && Last.Ball>=0. && !Pool.Plugged())
            Trail(Last.Buoy(),Pool.Buoy(),.35f,.006f,.09);
        if(Pool.Ride!=Last.Ride) {
            const Point From=Last.Pontoon(),ToDeck=Pool.Pontoon();
            for(double Side:{-.53,0.,.53}) {
                auto A=From,B=ToDeck;
                A.Y+=Side;B.Y+=Side;
                Trail(A,B,.49f,-.0075f,.78);
                Trail(A,B,.42f,.004f,-.73);
            }
        }
        if(Pool.PaperTime>=0. && Last.PaperTime>=0. && !Pool.Ledger)
            Trail(Last.Leaf(),Pool.Leaf(),.27f,.0043f,.055);
    }
};
}

#include "../Source/DeadAir/BathSurface.h"
#include <cassert>
#include <cstdio>
#include <limits>
using namespace DABath;

static double waveAt(const Surface& S,double X,double Y,double Radius) {
    double Peak=0.;
    for(double A=X-Radius;A<X+Radius;A+=1./Surface::Density)
        for(double B=Y-Radius;B<Y+Radius;B+=1./Surface::Density) {
            const double H=std::abs(S.HeightAt(A,B));
            assert(std::isfinite(H) && H<=Surface::MaxHeight);
            Peak=std::max(Peak,H);
        }
    return Peak;
}

static std::vector<uint8_t> pixels(const Surface& S) {
    std::vector<uint8_t> Bytes(4*Surface::Pixels,128);
    S.Pack(Bytes.data());
    return Bytes;
}

static double kick(bool Run,bool Jump,bool Crouch,int Rate) {
    Surface S;
    Basin P;
    assert(!S.Advance(P));
    S.Foot(P,{4.2,-2.4,.01},Run,Jump,Crouch);
    for(int I=1;I<=Rate/2;++I) {
        P.Time=double(I)/Rate;
        S.Advance(P);
    }
    return waveAt(S,4.2,-2.4,1.45);
}

int main() {
    Basin P;
    Surface S;
    assert(!S.Advance(P));
    assert(!S.Strike(1.e9,0.,.5f,.04f));
    assert(!S.Strike(2.,3.,.5f,std::numeric_limits<float>::quiet_NaN()));
    assert(!S.Wet(10.5,1.) && S.Wet(10.5,-6.) && !S.Wet(7.5,1.5));
    assert(!S.Wet(33.,2.37) && S.Wet(33.,4.5) && S.Wet(33.,0.));
    assert(!S.Wet(40.5,.3) && !S.Wet(52.5,-3.));
    const auto Dry=pixels(S);
    for(const Point Boot: {Point{24.,1.,2.7},Point{4.,1.,.45},Point{32.,-4.,.76},Point{64.,0.,2.7}})
        S.Foot(P,Boot,true,true,false);
    P.Time+=.2;
    assert(!S.Advance(P) && Dry==pixels(S));
    const auto Walk=kick(false,false,false,60);
    assert(Walk>.0003 && Walk>kick(false,false,true,60));
    assert(kick(false,true,false,60)>kick(true,false,false,60) && kick(true,false,false,60)>Walk);
    for(int Hz:{4,20,30,48,90,144,240})assert(std::abs(Walk-kick(false,false,false,Hz))<1.e-7);

    // At the blocked part of the arch water propagates back to the player,
    // not into the next room. In the open arch a pulse crosses the same plane.
    for(double Y:{.1,6.})S.Foot(P,{9.86,Y,0.},true,false,false);
    for(int K=0;K<30;++K) {P.Time+=Surface::Step;assert(S.Advance(P));}
    assert(waveAt(S,11.03,.1,.27)==0. && waveAt(S,11.03,6.,.27)>.0001);
    assert(waveAt(S,9.87,.1,.43)>.0001 && Dry!=pixels(S));
    // The siphon and the top pool are close together but cannot exchange waves.
    S.Foot(P,{39.99,0.,-.675},true,true,false);
    for(int K=0;K<48;++K) {P.Time+=Surface::Step;S.Advance(P);}
    assert(waveAt(S,40.92,0.,.4)==0. && waveAt(S,39.86,0.,.4)>0.);
    for(int K=0;K<160;++K) {P.Time+=Surface::Step;S.Advance(P);}
    assert(Dry==pixels(S));
    P.Time+=.03;assert(!S.Advance(P));

    P.Ride=.3;P.Ball=5.4;P.PaperTime=3.6;P.Offset=2.05;
    for(int K=0;K<45;++K) {
        P.Time+=Surface::Step;P.Ride+=Surface::Step/11.8;
        P.Ball+=Surface::Step;P.PaperTime+=Surface::Step;
        S.Advance(P);
    }
    for(const auto Where:{P.Buoy(),P.Pontoon(),P.Leaf()})assert(waveAt(S,Where.X,Where.Y,1.4)>.0003);
    P.Time+=4.;assert(S.Advance(P) && Dry==pixels(S));
    P.Ride=0.;P.PaperTime=-1.;P.Bend=3;P.Ball=20.6;
    P.Time+=.05;S.Advance(P);
    assert(pixels(S)==Dry);
    P.Ball=21.02;P.Time+=.06;
    assert(S.Advance(P) && waveAt(S,13.67,-6.,.78)>.005);
    P.Time=0.;assert(S.Advance(P) && pixels(S)==Dry);

    for(int K=0;K<60;++K) {
        for(int I=0;I<4;++I)S.Foot(P,{2.+I*.2,1.,.02},true,true,false);
        P.Time+=Surface::Step;S.Advance(P);
    }
    assert(waveAt(S,2.,1.,2.)>0.);
    puts("Bath surface: 4-240 Hz, dry land, four impacts, walls, aperture, raft, paper, grate, fade and seek passed.");
}

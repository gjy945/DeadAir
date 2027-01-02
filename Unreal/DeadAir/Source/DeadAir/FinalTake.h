#pragma once
#include <algorithm>
#include <cmath>

// One clock for the victim camera, pursuer, wardrobe pieces, loot and spectators.
namespace DAFinal {
constexpr float Tear=1.12f, Release=1.43f, Cut=2.48f, Retry=2.87f;
enum Form { None, Hands, Jaws, Sweep, Wing, Drag };
inline float Ease(float Age,float Begin,float End) {
    const float T=std::clamp((Age-Begin)/(End-Begin),0.f,1.f);
    return T*T*(3.f-2.f*T);
}
inline float Grip(float A) {return Ease(A,.03f,.34f)*(1.f-Ease(A,Tear,Release));}
inline float Lift(float A) {return Ease(A,.28f,.8f)*(1.f-Ease(A,.93f,Tear));}
inline float Pull(float A) {return Ease(A,.77f,Tear);}
inline float Shudder(float A) {return std::sin(A*28.f)*Grip(A)*Ease(A,.17f,.5f);}
inline float Rise(float A,int Mode) {return Mode==Jaws?-36.f*Grip(A):Mode==Drag?-27.f*Pull(A):Mode==Wing?44.f*Lift(A):29.f*Lift(A);}
// Licensed OZK wardrobe, relative indices from the same 90-bone layout as FDASuit.
inline int Part(int Bone) {
    if(Bone==40 || Bone==41)return 1;
    if((Bone>=42 && Bone<46) || (Bone>=3 && Bone<=30))return 2;
    if((Bone>=46 && Bone<50) || (Bone>=58 && Bone<=85))return 3;
    if((Bone>=50 && Bone<53) || (Bone>=31 && Bone<=34) || Bone==1 || Bone==2)return 4;
    if((Bone>=53 && Bone<56) || (Bone>=86 && Bone<=89) || Bone==56 || Bone==57)return 5;
    return 0;
}
inline constexpr int Joint[]={36,39,43,47,50,53};
inline constexpr int End[]={39,41,45,49,52,55};
}

#pragma once
#include "PackRoute.h"
#include <algorithm>

// The inventory is a strip of three quick pockets plus a 3 x 3 compartment.
// Keep the hit areas in the same physical pixels as the HUD on ultrawide displays.
struct FPackLayout {
    static constexpr float Cell=138,Pitch=149,Top=260;
    float Scale,Left,Origin;
    FPackLayout(float W,float H):Scale(std::max(.001f,std::min(W/1600,H/900))),
        Left((W-1600*Scale)*.5f),Origin((H-900*Scale)*.5f) {}
    static int Col(int I) {return I<3?0:1+(I-3)%3;}
    static int Row(int I) {return I<3?I:(I-3)/3;}
    static int Index(int C,int R) {return C==0?R:3+3*R+C-1;}
    static float X(int I) {return Col(I)==0?236:492+(Col(I)-1)*Pitch;}
    static float Y(int I) {return Top+Pitch*Row(I);}
    int Hit(float MX,float MY) const {
        const float U=(MX-Left)/Scale,V=(MY-Origin)/Scale;
        for(int I=0;I<DABag::Slots;++I)
            if(U>=X(I) && U<X(I)+Cell && V>=Y(I) && V<Y(I)+Cell)return I;
        return -1;
    }
};

#include "../Source/DeadAir/Picture.h"
#include <cassert>
#include <cmath>
#include <iostream>

int main() {
    using namespace DAPicture;
    Settings Film;
    Film.Cap=144;
    Film.Sync=true;
    Settings Edit=Film;
    auto Turn=[&](int Row,int By) {Edit.Adjust(Row,By,25,100);};
    Turn(Preset,-1);
    assert(Edit.Profile()==Balanced && Edit.Image.Scale==100);
    for(int I=Indirect;I<=VSync;++I)
        assert(Edit.SameRow(Film,I)==(I!=Indirect && I!=Shadow));
    Turn(Preset,-1);
    assert(Edit.Profile()==Smooth && Edit.Image.Scale==75);
    assert(Edit.SameRow(Film,Texture) && Edit.SameRow(Film,Distance));
    for(int Row:{Shadow,Indirect,Reflection})assert(Edit.Image.Tiers[Row-Indirect]>=2);
    Turn(Preset,-1);
    assert(Edit==Film);
    Turn(Preset,1);
    assert(Edit.Profile()==Smooth && Edit.Cap==144 && Edit.Sync);
    Turn(Resolution,1);
    assert(Edit.Profile()==Custom && Edit.Image.Scale==80);
    Turn(Preset,1);
    assert(Edit==Film);
    for(int I=Indirect;I<=Post;++I) {
        for(int J=0;J<7;++J)Turn(I,-1);
        assert(Edit.Profile()==Custom && Edit.Image.Tiers[I-Indirect]==0 && !Edit.SameRow(Film,I));
        for(int J=0;J<7;++J)Turn(I,1);
        assert(Edit==Film);
    }
    for(int J=0;J<24;++J)Turn(Resolution,-1);
    assert(Edit.Image.Scale==25);
    Turn(Preset,-1);
    assert(Edit.Profile()==Balanced);
    Turn(Preset,1);
    Turn(Return,1);
    assert(Edit==Film);
    Edit.Cap=117;Turn(Limit,1);assert(Edit.Cap==120);
    Edit.Cap=117;Turn(Limit,-1);assert(Edit.Cap==90);
    Edit.Cap=0;Turn(Limit,-1);assert(Edit.Cap==240);
    Turn(Limit,1);Turn(VSync,1);
    assert(!Edit.Sync && Edit.Cap==0 && Edit.Profile()==Cinema);
    Edit.Adjust(Preset,1,85,100);
    assert(Edit.Image.Scale==85 && Edit.Profile()==Custom);
    Meter Sample;
    for(int I=0;I<85;++I)Sample.Push(I/60.);
    assert(std::abs(Sample.Fps-60.)<1.e-6 && !Sample.Previous);
    Sample.Changed();
    Sample.Push(2.);
    Sample.Changed();
    assert(!Sample.Fps && std::abs(Sample.Previous-60.)<1.e-6);
    for(int I=0;I<10;++I)Sample.Push(3.+I*.25);
    assert(std::abs(Sample.Fps-4.)<1.e-6 && std::abs(Sample.Previous-60.)<1.e-6);
    assert(!Sample.Push(12.) && !Sample.Fps && !Sample.Previous);
    std::cout<<"Picture: presets, independent pacing, custom limits and preview gaps passed.\n";
}

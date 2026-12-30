#include "../Source/DeadAir/PackLayout.h"
#include "../Source/DeadAir/TapeIndex.h"
#include <cassert>
#include <cstdio>
using namespace DABag;
int main() {
    State Bag;
    assert(Bag.Valid() && Bag.Held()==Empty && !Bag.Spend());
    assert(!Bag.Equip(-1) && !Bag.Select(Quick) && !Bag.Move(0,1) && Bag.Put(Empty)<0);
    assert(Bag.Put(Water)==0 && Bag.Put(Apple)==1 && Bag.Put(Clock)==2 && Bag.Put(Lamp)==3);
    assert(Bag.Put(Lamp)<0 && Bag.Select(1) && Bag.Held()==Apple);
    assert(Bag.Move(1,2) && Bag.Hand==2 && Bag.Move(2,11) && Bag.Held()==Empty);
    assert(Bag.Equip(3) && Bag.Hand==2 && Bag.Held()==Lamp && !Bag.Spend());
    assert(Bag.Equip(11) && Bag.Hand==2 && Bag.Item[11]==Lamp && Bag.Spend());
    assert(Bag.Hand==Quick && Bag.Put(Signal)==2 && Bag.Equip(11) && Bag.Item[0]==Lamp);
    for(int I=3;I<11;++I)assert(Bag.Put(Water)==I);
    const auto Copy=Bag;
    assert(Bag.Put(Apple)<0 && Bag==Copy);
    for(int I=0;I<Slots;++I)for(int J=0;J<Slots;++J) {
        auto Trial=Bag;
        assert(Trial.Move(I,J)==(I!=J) && Trial.Valid());
        if(I!=J)assert(Trial.Item[I]==Bag.Item[J] && Trial.Item[J]==Bag.Item[I]);
        assert(Trial.Equip(J) && Trial.Held()==Bag.Item[I] && Trial.Valid());
    }
    DATape::Index Reel;
    assert(Reel.Reach(0,0) && !Reel.Reach(1,DATape::Stowed|DATape::Torch,Bag));
    assert(Reel.Reach(1,DATape::Torch,Bag) && Reel.Valid() && Reel.Loadouts[1]==Bag);
    auto RoundTrip=State{};
    for(int I=0;I<PackedSize;++I)RoundTrip.SetByte(I,Bag.Byte(I));
    assert(RoundTrip==Bag);
    for(int I=0;I<PackedSize;++I) {
        auto Corrupt=Bag;
        Corrupt.SetByte(I,255);
        assert(!Corrupt.Valid());
    }
    RoundTrip.Item[11]=Lamp;
    assert(!RoundTrip.Valid());
    State Bad;
    Bad.Hand=1;
    assert(!Bad.Valid());
    for(auto Layout:{FPackLayout(800,600),FPackLayout(1920,1080),FPackLayout(3440,1440),FPackLayout(3840,2160)}) {
        for(int I=0;I<Slots;++I) {
            assert(Layout.Index(Layout.Col(I),Layout.Row(I))==I);
            float X=Layout.Left+Layout.X(I)*Layout.Scale,Y=Layout.Origin+Layout.Y(I)*Layout.Scale;
            assert(Layout.Hit(X+Layout.Scale*69,Y+Layout.Scale*69)==I);
            assert(Layout.Hit(X+Layout.Scale*140,Y+Layout.Scale*69)<0);
            assert(Layout.Hit(X+Layout.Scale*69,Y+Layout.Scale*140)<0);
        }
    }
    std::puts("Pockets: 144 swaps, overflow, holding, consumption, tape validation and 48 viewport hit areas passed.");
}

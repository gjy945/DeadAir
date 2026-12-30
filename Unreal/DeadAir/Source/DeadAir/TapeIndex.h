#pragma once
#include <array>
#include <cstdint>
#include "PackRoute.h"

// One arrival per chapter. The order and titles are checked against Route.md
// and the cooked maps. Only the bits below can re-enter a travel URL.
namespace DATape {
struct Chapter { int Number; const char* Name; };
inline constexpr Chapter Order[]={
    {0,"黄厅"},{1,"宜居区"},{35,"停车楼"},{3,"发电站"},{69,"苦难之路"},
    {9,"郊区"},{10,"麦田"},{94,"动画镇"},{74,"舞台惊魂"},{5,"恐怖旅馆"},
    {54,"螺旋楼梯间"},{109,"霓虹医院"},{11,"无垠城市"},{34,"下水道"},{2,"废弃公共带"},
    {4,"废弃办公室"},{36,"永恒机场"},{46,"阿拉伯沙漠"},{93,"顶峰"},{63,"宁静"},
    {188,"百窗庭"},{48,"日落海岸"},{97,"灯塔"},{7,"沉没"},{8,"岩洞"},
    {23,"石化花园"},{27,"岩体泉"},{37,"崇高"},{115,"衰败档案库"},{6,"熄灯之时"}
};
inline constexpr int Count=sizeof(Order)/sizeof(Chapter);
enum Gear : uint8_t { Torch=1, Lit=2, Stowed=4, Left=8, Right=16 };
struct Index {
    std::array<uint8_t,Count> Entry{};
    std::array<DABag::State,Count> Loadouts{};
    int Reached=0;
    bool Known(int I) const { return I>=0 && I<Reached; }
    static bool Legal(int I,uint8_t Bits) {
        if(I<0 || I>=Count || (I==0 && Bits!=0) || Bits>31)return false;
        if((Bits&(Lit|Stowed)) && !(Bits&Torch))return false;
        const int Track=Bits&(Left|Right);
        return I==Count-1 ? Track==Left || Track==Right : Track==0;
    }
    static bool Fits(int I,uint8_t Bits,const DABag::State& Bag) {
        return Legal(I,Bits) && Bag.Valid() && (I!=0 || Bag==DABag::State{}) &&
            (Bag.Find(DABag::Lamp)>=0)==bool(Bits&Torch) &&
            (Bag.Held()==DABag::Lamp)==bool((Bits&Torch) && !(Bits&Stowed));
    }
    // Revisiting a recording does not replace the furthest arrival, or
    // overwrite the gear with which the player originally got there.
    bool Reach(int I,uint8_t Bits) {
        return Reach(I,Bits,DABag::State::Legacy(Bits&Torch,Bits&Stowed));
    }
    bool Reach(int I,uint8_t Bits,const DABag::State& Bag) {
        if(I!=Reached || !Fits(I,Bits,Bag))return false;
        Loadouts[I]=Bag;
        Entry[I]=Bits;
        ++Reached;
        return true;
    }
    bool Valid()const {
        if(Reached<=0 || Reached>Count)return false;
        for(int I=0;I<Count;++I)
            if(I<Reached ? !Fits(I,Entry[I],Loadouts[I]) : (Entry[I]!=0 || Loadouts[I]!=DABag::State{}))return false;
        return true;
    }
};
}

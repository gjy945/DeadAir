#pragma once
#include <array>
#include <cstdint>
#include <utility>

namespace DABag {
enum Kind : uint8_t { Empty, Lamp, Water, Apple, Clock, Signal };
inline constexpr int Quick=3, Slots=12, PackedSize=Slots+1;
struct State {
    std::array<Kind,Slots> Item{};
    uint8_t Hand=Quick; // No quick slot is drawn.
    bool operator==(const State&) const = default;
    Kind Held() const { return Hand<Quick?Item[Hand]:Empty; }
    int Find(Kind What) const {
        for (int I=0;I<Slots;++I) if(Item[I]==What)return I;
        return -1;
    }
    bool Valid() const {
        if (Hand>Quick || (Hand<Quick && Held()==Empty))return false;
        int Lamps=0;
        for(Kind K:Item) {
            if (K>Signal)return false;
            if (K==Lamp && ++Lamps>1)return false;
        }
        return true;
    }
    int Put(Kind What) {
        int Free=Find(Empty);
        if (Free<0 || What==Empty || What>Signal || (What==Lamp && Find(Lamp)>=0))return -1;
        Item[Free]=What;
        return Free;
    }
    bool Select(int I) {
        if (I<0 || I>=Quick || Item[I]==Empty)return false;
        Hand=Hand==I?Quick:I;
        return true;
    }
    bool Move(int From,int To) {
        if (From<0 || From>=Slots || To<0 || To>=Slots || From==To || Item[From]==Empty)return false;
        std::swap(Item[From],Item[To]);
        if (Hand<Quick) {
            if (Hand==From)Hand=To<Quick?To:Quick;
            else if (Hand==To)Hand=From<Quick?From:Quick;
        }
        return true;
    }
    bool Equip(int I) {
        if (I<0 || I>=Slots || Item[I]==Empty)return false;
        if (I>=Quick) {
            int Free=Find(Empty);
            int To=Free>=0 && Free<Quick ? Free : Hand<Quick ? Hand : 0;
            Move(I,To);
            I=To;
        }
        Hand=I;
        return true;
    }
    bool Spend() {
        if (Held()<=Lamp)return false;
        Item[Hand]=Empty;
        Hand=Quick;
        return true;
    }
    static State Legacy(bool Owned,bool Stowed) {
        State Old;
        if(Owned) { Old.Item[0]=Lamp; if(!Stowed)Old.Hand=0; }
        return Old;
    }
    // Values never come from an asset path or a class name.
    uint8_t Byte(int I)const {return I==Slots?Hand:static_cast<uint8_t>(Item[I]);}
    void SetByte(int I,uint8_t Value) {
        if (I==Slots)Hand=Value;
        else Item[I]=static_cast<Kind>(Value);
    }
};
}

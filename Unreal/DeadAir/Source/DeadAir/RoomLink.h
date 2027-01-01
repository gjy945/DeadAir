#pragma once

// The supplied WireGuard profiles use matching adapter names and IPv4
// addresses. A coincidentally numbered LAN must never change the join target.
namespace DARoomLink {
constexpr int None=0, Conflict=-1, Host=2;
constexpr bool Guest(int Slot) {return Slot>=3 && Slot<=5;}

template<typename Char>
constexpr int Match(const Char* Name,const unsigned char* Ip) {
    if(!Name || !Ip || Ip[0]!=10 || Ip[1]!=79 || Ip[2]!=0)return None;
    const int Slot=Ip[3];
    if(Slot!=Host && !Guest(Slot))return None;
    const char* Expected=Slot==Host?"DA-Host":Slot==3?"DA-2":Slot==4?"DA-3":"DA-4";
    while(*Expected)if(*Name++!=*Expected++)return None;
    return *Name?None:Slot;
}
constexpr int Combine(int Current,int Next) {
    if(Next==None || Next==Current)return Current;
    return Current==None?Next:Conflict;
}
int Active();
}

#include "../Source/DeadAir/RoomLink.h"
#include <cassert>

int main() {
    using namespace DARoomLink;
    unsigned char Ip[]={10,79,0,2};
    assert(Match("DA-Host",Ip)==Host && Match(L"DA-Host",Ip)==Host);
    assert(Match("Ethernet",Ip)==None);
    assert(Match("DA-Host-old",Ip)==None);
    assert(Match("DA-",Ip)==None);
    assert(Match("DA-2",Ip)==None);
    const char* Profiles[]={"DA-2","DA-3","DA-4"};
    for(int Seat=3;Seat<=5;++Seat) {
        Ip[3]=Seat;
        assert(Guest(Match(Profiles[Seat-3],Ip)));
        assert(Match(Profiles[Seat-3],Ip)==Seat);
        assert(Match(L"DA-Host",Ip)==None);
        assert(Match("WireGuard",Ip)==None);
        assert(Combine(None,Seat)==Seat && Combine(Seat,Seat)==Seat && Combine(Seat,None)==Seat);
        assert(Combine(Host,Seat)==Conflict && Combine(Conflict,Seat)==Conflict);
    }
    assert(Match(L"DA-4",Ip)==5);
    Ip[1]=78;
    assert(Match("DA-4",Ip)==None);
    assert(!Guest(None) && !Guest(Conflict) && !Guest(Host) && !Guest(6));
}

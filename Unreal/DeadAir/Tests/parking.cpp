#include "../Source/DeadAir/ParkRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAPark;

static void route(float dt, int how, bool entry, bool wrong) {
    Route r;
    r.EntryTicket=entry;
    assert(r.Use(Device::Grid)==Event::Wait);
    assert(r.Use(Device::Pay)==Event::NoPower);
    assert(r.Use(Device::Reverser)==Event::NoPower);
    if (how!=2) assert(r.Use(Device::Donor)==Event::Ticket);
    if (how==1) assert(r.Use(Device::JumpPack)==Event::Battery);
    assert(r.Use(how==2 ? Device::Winch : Device::Roller)==
           (how==2 ? Event::Pull : how==1 ? Event::Ignition : Event::Coast));
    assert(r.Use(Device::Roller)==Event::Rolling);
    assert(r.Use(Device::Winch)==Event::Rolling);
    float elapsed=0;
    while (elapsed<14 && !r.Powered) {
        const float x=r.X(),z=r.Z();
        const Event e=r.Advance(dt);
        assert(r.X()<=x && x-r.X()<=dt*425+.001f && r.Z()<=z);
        assert(r.Roll()>=0 && r.Roll()<7.14f);
        assert(e==(r.Powered?Event::Powered:Event::None));
        elapsed+=dt;
    }
    assert(r.Powered && !r.Running && r.X()==-1510 && r.Z()==600);
    if (entry!=wrong) assert(r.Use(Device::Reverser)==Event::SetEntry);
    if (wrong) {
        assert(r.Use(Device::Pay)==Event::Mismatch);
        assert(r.Blackout() && r.Tripped);
        assert(r.Use(Device::Pay)==Event::Wait);
        assert(r.Use(Device::Reverser)==Event::Wait);
        for(int i=0; i*dt<2 && r.Blackout(); ++i) r.Advance(dt);
        assert(!r.Blackout() && r.EntryCircuit==entry);
    }
    assert(r.Use(Device::Pay)==Event::Lift && r.Blackout());
    assert(r.Alarm()==(wrong || how==2));
    assert(r.Use(Device::Grid)==Event::Wait);
    assert(r.Use(Device::Reverser)==Event::Wait);
    float lift=0;
    for(int i=0; i*dt<3 && !r.Open(); ++i) {
        r.Advance(dt);
        assert(r.Lift()>=lift && r.Lift()<=1);
        lift=r.Lift();
    }
    assert(r.Open() && lift>.9999f && !r.Blackout());
    assert(r.Use(Device::Grid)==Event::Complete && r.Finished);
    assert(r.Use(Device::Grid)==Event::None);
}

static void traffic(float dt, int sign) {
    Car c;
    c.X=-1490*sign;
    assert(!c.Detect(0,0,0,false,false));
    assert(!c.Detect(0,0,300,true,false));
    assert(!c.Detect(0,0,-300,true,false));
    assert(!c.Detect(0,160,0,true,false));
    assert(c.Detect(0,0,0,true,false) && c.Sign==sign);
    float elapsed=0;
    while (elapsed<8 && c.Active()) {
        const float old=c.X;
        c.Advance(dt);
        elapsed+=dt;
        assert(std::abs(c.X-old)<=1510.f*dt+.002f);
        assert((c.X-old)*sign>=0);
        if (elapsed<1.15f) assert(old==c.X);
        assert(!c.Detect(-990*sign,0,0,true,true));
    }
    assert(c.X==sign*1665 && c.Mode==Phase::Cooling);
    c.Advance(3.51f);
    assert(c.Detect(-990*sign,0,0,true,true));
    assert(c.Sign==-sign && c.Time<.8f);
}

static void bell(float dt,int sign) {
    Car c;
    c.X=-1480*sign;
    const float target=1670*sign;
    assert(!c.Answer(target,206,0) && !c.Answer(target,0,-300));
    assert(!c.Answer(target,0,300) && !c.Answer(c.X+60,0,1));
    assert(c.Answer(target,10,4) && c.Active() && c.Lured);
    float t=0;
    while(c.Active() && t<6){
        assert(!c.Answer(-target,0,0) && !c.Detect(-target,0,0,true,true));
        c.Advance(dt);
        t+=dt;
        if(t<1.32f)assert(c.X==-1480*sign);
    }
    assert(c.Mode==Phase::Cooling && c.X==1665*sign && c.Lured);
    c.Advance(8.99f);
    assert(!c.Answer(-target,0,0) && !c.Detect(0,0,0,true,true));
    c.Advance(.02f);
    assert(!c.Lured && c.Detect(0,0,0,true,false));
    assert(!c.Answer(-target,0,0) && !c.Lured);
}

int main() {
    for (float dt:{1.f/30,1.f/60,1.f/144,.31f}) {
        for (int how:{0,1,2}) for(bool entry:{false,true}) for(bool wrong:{false,true})
            route(dt,how,entry,wrong);
        for(int sign:{-1,1}) {traffic(dt,sign); bell(dt,sign);}
    }
    puts("Parking: 48 loop, power and gate paths plus 8 vehicle and 8 emergency bell cases passed.");
}

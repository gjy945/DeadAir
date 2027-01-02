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
    if (wrong || !r.Ticket) {
        assert(r.Use(Device::Pay)==(r.Ticket?Event::Mismatch:Event::MissingTicket));
        assert(r.Blackout() && r.NeedsCar());
        assert(r.Use(Device::Pay)==Event::NeedCar);
        assert(r.Use(Device::Reverser)==Event::NeedCar);
        r.Advance(60);
        assert(!r.Blackout() && r.NeedsCar() && !r.Authorized && !r.Open());
        assert(r.Use(Device::Grid)==Event::Wait && r.Use(Device::Pay)==Event::NeedCar);
        // A real charge in either direction. Skip both axles on one
        // frame at 310 ms and verify that the event is still issued once.
        Car c;
        int count=0;
        c.X=entry?-1480:1665;
        assert(c.Answer(entry?1665:-1665,0,0));
        while(c.Active()) {
            const float x=c.X;
            c.Advance(dt);
            auto event=r.CrossStrip(x,c.X,AisleY,5,-144,139,!c.Active());
            if(c.Active())assert(!r.Authorized && r.Lift()==0);
            if(event!=Event::None) {
                assert(event==(entry?Event::ReadEntry:Event::ReadExit));
                ++count;
            }
        }
        assert(count==1 && r.EntryCircuit==entry && r.Authorized && !r.NeedsCar());
        assert(r.CrossStrip(1600,-1550,AisleY,5,-144,139,true)==Event::None);
    } else assert(r.Use(Device::Pay)==Event::Lift && r.Blackout());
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

static void axle() {
    Route r;
    r.Powered=true;
    auto pass=[&](float from,float to,float y=AisleY,float z=5.f) {
        return r.CrossStrip(from,to,y,z,-142,138,false);
    };
    assert(pass(0,1665)==Event::None && !r.Authorized);
    assert(r.Use(Device::Pay)==Event::MissingTicket);
    assert(pass(0,1665,700,600)==Event::None && pass(0,1665,-730)==Event::None);
    assert(pass(900,1600)==Event::None); // Only trailing wheels after arming
    assert(pass(1500,1142)==Event::None && r.Axles.First==-1);
    assert(pass(1142,1142)==Event::None && r.Axles.First==-1);
    assert(pass(1142,1500)==Event::None && r.Axles.First==0); // backed off
    assert(pass(1500,1000)==Event::None && r.Axles.First==-1);
    assert(pass(1000,863)==Event::None && !r.Authorized);
    assert(pass(863,862)==Event::None && r.Axles.Passed && !r.Authorized);
    assert(r.CrossStrip(862,0,700,600,-142,138,true)==Event::None && !r.Authorized);
    assert(pass(862,700)==Event::None && r.Axles.First==0);
    assert(r.CrossStrip(700,-1665,AisleY,5,-142,138,true)==Event::ReadExit && r.Authorized && !r.Blackout());
}

static void turnaround(int sign) {
    Car c;
    c.X=1665*sign;
    assert(c.Detect(c.X-300*sign,0,0,true,true));
    assert(c.Time==1.16f);
    c.Advance(c.Time);
    assert(c.Mode==Phase::Strike && c.X==1665*sign && c.Speed==0);
    c.Advance(.01f);
    assert(c.X*sign>1664 && c.X*sign<1665);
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
    axle();
    for(int sign:{-1,1})turnaround(sign);
    for (float dt:{1.f/12,1.f/30,1.f/60,1.f/144,.31f}) {
        for (int how:{0,1,2}) for(bool entry:{false,true}) for(bool wrong:{false,true})
            route(dt,how,entry,wrong);
        for(int sign:{-1,1}) {traffic(dt,sign); bell(dt,sign);}
    }
    puts("Parking: 60 power and gate paths, 20 charge/call cases, axle rollback and exact turnaround passed.");
}

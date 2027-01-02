#include "../Source/DeadAir/BayRoute.h"
#include <cassert>
#include <cstdio>
using namespace DABay;
static void drive(bool bypass, bool hook, float dt) {
    State b;
    assert(b.Use(Device::Dispatch)==Result::NoPower);
    assert(b.Use(Device::Exit)==Result::NotDocked);
    if (hook) assert(b.Use(Device::Catcher)==Result::Hooked);
    assert(b.Use(Device::Starter)==Result::Started);
    if (bypass) assert(b.Use(Device::Diverter)==Result::Spur);
    assert(b.Use(Device::Dispatch)==Result::Moving);
    assert(b.Use(Device::Dispatch)==Result::Locked);
    assert(b.Use(Device::Diverter)==Result::Locked);
    assert(b.Use(Device::Brake)==Result::TooFar);
    bool sawFault=false, sawDark=false;
    for(int i=0;i*dt<150 && !b.Docked;i++) {
        const Position before=b.Load();
        b.Advance(dt,true,Guide::Walk);
        assert(DistanceSquared(before,b.Load())<=std::pow((b.Latched?305.f:158.f)*dt+.08f,2));
        if (b.Fault) {
            sawFault=true;
            if (!b.Dark()) assert(b.Use(Device::Repair)==Result::ReturnPower);
            else assert(b.Use(Device::Repair)==Result::Repaired);
        }
        if (b.Dark()) {
            sawDark=true;
            assert(b.Use(Device::Dispatch)==Result::Blackout);
        }
        if (!(bypass&&hook) && !b.Dark() && std::abs(b.TravelCm-b.Dock())<60)
            assert(b.Use(Device::Brake)==Result::Docked);
    }
    assert(sawDark && sawFault!=bypass && b.Docked);
    assert(b.Use(Device::Exit)==Result::Complete);
    assert(b.Use(Device::Exit)==Result::None);
}
static void isolate(float dt) {
    State b;
    b.Use(Device::Starter);
    b.Use(Device::Dispatch);
    while(!b.Fault && b.Clock<20)b.Advance(dt,false);
    assert(b.Fault && !b.Dark() && b.TravelCm==State::FaultAt);
    assert(b.Use(Device::Repair)==Result::ReturnPower);
    assert(b.Use(Device::Diverter)==Result::Isolated);
    assert(b.Dark() && !b.Spur && b.Use(Device::Diverter)==Result::Blackout);
    b.Advance(4.5f,true);
    assert(b.Fault && b.TravelCm==State::FaultAt && b.Use(Device::Repair)==Result::Repaired);
    b.Advance(1.8f,true);
    assert(!b.Dark() && b.TravelCm>State::FaultAt && !b.Fault && b.Repaired);
    for(int i=0;i*dt<40 && !b.Aligned();i++)b.Advance(dt,false);
    assert(b.Aligned() && b.Use(Device::Brake)==Result::Docked);
}
static void recall(float dt,bool dark) {
    State late;
    late.Use(Device::Starter);
    late.Use(Device::Diverter);
    late.Use(Device::Dispatch);
    for (int i=0;i*dt<90;i++) late.Advance(dt,true,Guide::Walk);
    assert(!late.Docked && !late.Latched && late.TravelCm>State::CatchAt);
    if(dark)late.Clock=State::DarkAt+1.f;
    const float start=late.TravelCm;
    assert(late.Use(Device::Catcher)==Result::Recall);
    assert(late.Returning() && late.Direction==-1 && start==late.TravelCm);
    if(dark) {
        late.Advance(3,true);
        assert(late.TravelCm==start && !late.Latched);
    }
    int captures=0;
    for(int i=0;i*dt<64 && !late.Docked;i++) {
        const auto before=late.Load();
        const auto distance=late.TravelCm;
        const bool latched=late.Latched;
        late.Advance(dt,true);
        assert(DistanceSquared(before,late.Load())<=std::pow((late.Latched?305.f:158.f)*dt+.08f,2));
        if(!late.Latched)assert(distance>=late.TravelCm && late.TravelCm>=State::CatchAt);
        if(late.Latched && !latched) {
            assert(std::abs(late.TravelCm-State::CatchAt)<=305.f*dt+.01f);
            assert(late.Direction==1 && !late.Returning());
            ++captures;
        }
    }
    assert(captures==1 && late.Latched && late.Docked && late.Aligned());
}
static State north() {
    State b;
    assert(b.Use(Device::Starter)==Result::Started);
    assert(b.Use(Device::Catcher)==Result::Hooked);
    assert(b.Use(Device::Diverter)==Result::Spur);
    assert(b.Use(Device::Dispatch)==Result::Moving);
    return b;
}
static void guide(float dt) {
    State b=north();
    int knocks=0,hints=0;
    for (int i=0;i*dt<120;i++) {
        const auto e=b.Advance(dt,false);
        knocks+=e==Result::Knocking;
        hints+=e==Result::Waiting;
        assert(b.Ballast()>=.61f && b.Ballast()<1.77f);
    }
    assert(knocks==1 && hints==1 && b.TravelCm==State::Fork && b.NeedsGuide());
    assert(b.Use(Device::Exit)==Result::NotDocked);
    b.Clock=0;
    assert(b.UnderLamp({1950,1920})==Guide::Lead);
    assert(b.UnderLamp({1950,2100})==Guide::Walk);
    assert(b.UnderLamp({1950,2391})==Guide::None);
    assert(b.Advance(dt,true,Guide::Lead)==Result::Following);
    assert(b.Work==Lamp::Under && b.TravelCm>State::Fork);
    // A brief look away coasts. Abandoning the load stops it. The moving
    // lamp cannot be replaced by simply standing under a static shelter.
    b.Advance(.22f,true);
    const float sliding=b.TravelCm;
    b.Advance(.4f,true);
    assert(b.TravelCm>sliding && b.Work==Lamp::Calling);
    const float stopped=b.TravelCm;
    assert(b.Advance(3,true)==Result::None && b.TravelCm==stopped);
    for (int i=0;i*dt<5;i++) {
        assert(b.Advance(dt,false,Guide::Beam)!=Result::Knocking);
        assert(b.Work==Lamp::Lit && b.Ballast()>1.4f);
    }
    assert(b.TravelCm>2200 && b.Load().Y==1000);
    for (int i=0;i*dt<4;i++)knocks+=b.Advance(dt,false)==Result::Knocking;
    assert(knocks==2 && b.Work==Lamp::Calling);
    b.Clock=State::DarkAt;
    const float stranded=b.TravelCm;
    b.Advance(5,true,Guide::Beam);
    assert(b.TravelCm==stranded && b.Work==Lamp::Free);
    bool captured=false;
    for (int i=0;i*dt<60 && !b.Docked;i++) {
        const float old=b.TravelCm;
        captured|=b.Advance(dt,true,b.NeedsGuide()?Guide::Lead:Guide::None)==Result::Captured;
        assert(b.TravelCm>=old && b.TravelCm-old<=(b.Latched?305.f:296.f)*dt+.1f);
    }
    assert(captured && b.Latched && b.Docked && b.Work==Lamp::Free);
    assert(b.Use(Device::Exit)==Result::Complete);
}
static void winch(float dt) {
    State b=north();
    b.TravelCm=State::CatchAt-1.f;
    float time=0.f;
    while(!b.Docked && time<12.f) {
        float from=b.TravelCm;
        b.Advance(dt,true,Guide::Walk);
        assert(b.Latched && b.TravelCm>=from && b.TravelCm<=from+305.f*dt+.05f);
        if (from>=b.Dock()-140.f) assert(b.TravelCm<=from+184.f*dt+.05f);
        time+=dt;
    }
    assert(b.Docked && b.TravelCm==b.Dock() && time>7.5f && time<9.5f);
}
int main() {
    for (float dt:{1.f/144,1.f/60,1.f/20,.31f})
        for (bool bypass:{false,true}) for (bool hook:{false,true}) drive(bypass,hook,dt);
    State b;
    b.Use(Device::Starter);
    b.Advance(25.2f,false);
    assert(b.Dark());
    b.Advance(3,false);
    assert(b.Exposure>3);
    State shelter=b;
    shelter.Advance(3,true);
    assert(shelter.Exposure==0);
    assert(b.Advance(2,false)==Result::None);
    assert(b.Use(Device::Catcher)==Result::Hooked);
    for (float dt:{1.f/144,1.f/60,1.f/20,.31f}) {
        isolate(dt);
        recall(dt,false);
        recall(dt,true);
    }
    for(float hz:{4.f,12.f,20.f,30.f,60.f,90.f,120.f,144.f}) {guide(1.f/hz);winch(1.f/hz);}
    assert(State::BeamHits(1400.*1400.,.99) && !State::BeamHits(1401.*1401.,1.));
    assert(!State::BeamHits(300.*300.,.97) && !State::BeamHits(0,1.));
    puts("Gantry: idle stop, walking, coast, beam, handoff, blackout, knock spacing and docking at 8 rates passed.");
    State limit;
    limit.Powered=limit.Dispatched=limit.Repaired=true;
    for(float side:{-1.f,1.f}) {
        State outside=limit;
        outside.TravelCm=outside.Dock()+side*(State::HalfWindow+.5f);
        assert(!outside.Aligned() && outside.Use(Device::Brake)==(side<0?Result::Behind:Result::Ahead));
        outside.TravelCm=outside.Dock()+side*State::HalfWindow;
        assert(outside.Aligned() && outside.Use(Device::Brake)==Result::Docked);
    }
    puts("Bay: 16 routes, 4 manual isolation runs, 8 physical recalls, brake limits and shelter passed.");
}

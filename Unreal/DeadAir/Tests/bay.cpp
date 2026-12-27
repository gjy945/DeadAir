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
        b.Advance(dt,true);
        assert(DistanceSquared(before,b.Load())<=std::pow(158.f*dt+.08f,2));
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
    State late;
    late.Use(Device::Starter);
    late.Use(Device::Diverter);
    late.Use(Device::Dispatch);
    for (int i=0;i<900;i++) late.Advance(.1f,true);
    assert(!late.Docked);
    late.Use(Device::Catcher);
    for (int i=0;i<200;i++) late.Advance(.1f,true);
    assert(late.Docked);
    puts("Bay: 16 route/cadence cases, late catch, dark exposure and shelter passed.");
}

#include <initializer_list>
#include "../Source/DeadAir/Exchange.h"
#include <cassert>
#include <cstdio>
using namespace DAPatch;
int main() {
    for(bool east: {false,true}) {
        State s;
        s.East=east;
        assert(s.Use(Device::Gate)==Event::None);
        assert(s.Use(Device::Recorder)==Event::OpenLine);
        assert(s.Use(Device::Call)==Event::PickUp);
        assert(s.Use(Device::Call)==Event::Busy);
        assert(s.Use(Device::Recorder)==Event::MotorMasked);
        assert(s.Use(Device::Breaker)==Event::MainsOff);
        assert(s.Use(Device::Recorder)==Event::PlayBack);
        assert(s.Use(Device::East)==Event::OpenLine);
        assert(s.Use(Device::Breaker)==Event::MainsOn);
        assert(s.Use(east?Device::West:Device::East)==Event::WrongNumber);
        assert(!s.Patched);
        assert(s.Use(Device::Seam)==Event::OpenLine);
        assert(s.Use(east?Device::East:Device::West)==Event::Connected);
        assert(s.Use(Device::Seam)==Event::Reveal);
        assert(s.Use(Device::Gate)==Event::Complete);
        assert(s.Use(Device::Gate)==Event::None);
    }
    puts("Both exchange routes and invalid transitions passed.");
}

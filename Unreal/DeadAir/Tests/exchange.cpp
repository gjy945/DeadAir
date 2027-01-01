#include <initializer_list>
#include "../Source/DeadAir/Exchange.h"
#include <cassert>
#include <cstdio>
#include <cmath>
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
        const auto cue=s.Use(Device::Recorder);
        assert(cue==Event::PlayBack);
        assert(s.Sound(cue)==(east?RingCode::Pair:RingCode::Single));
        assert(!s.CanCallBack());
        assert(s.Use(Device::East)==Event::OpenLine);
        assert(s.Use(Device::Breaker)==Event::MainsOn);
        assert(s.CanCallBack());
        auto detour=s;
        const auto lure=detour.Use(Device::Recorder);
        assert(lure==Event::CallBack && detour.Sound(lure)==RingCode::ReturnCall);
        assert(detour.CalledBack && !detour.CanCallBack() && !detour.Patched);
        assert(detour.Use(Device::Recorder)==Event::Spent);
        assert(detour.Use(Device::Breaker)==Event::MainsOff);
        assert(detour.Use(Device::Recorder)==Event::PlayBack);
        assert(detour.Use(Device::Breaker)==Event::MainsOn);
        assert(!detour.CanCallBack() && detour.East==east);
        assert(detour.Use(east?Device::East:Device::West)==Event::Connected);
        assert(detour.Use(Device::Seam)==Event::Reveal && detour.Use(Device::Gate)==Event::Complete);
        assert(s.Use(east?Device::West:Device::East)==Event::WrongNumber);
        assert(!s.Patched);
        assert(s.Use(Device::Seam)==Event::OpenLine);
        assert(s.Use(east?Device::East:Device::West)==Event::Connected);
        assert(!s.CanCallBack() && s.Use(Device::Recorder)==Event::Busy);
        assert(s.Use(Device::Seam)==Event::Reveal);
        assert(s.Use(Device::Gate)==Event::Complete);
        assert(s.Use(Device::Gate)==Event::None);
    }
    for(int rate:{4,24,30,60,90,165})for(auto code:{RingCode::Single,RingCode::Pair,RingCode::ReturnCall}) {
        Cadence train;
        assert(!train.Start(RingCode::Silent,0.) && !train.Glow(0.));
        assert(train.Start(code,0.) && !train.Start(code,.1));
        assert(train.Count==1 && train.Glow(0.)==1.);
        const unsigned expected=code==RingCode::Single?1:code==RingCode::Pair?2:3;
        unsigned count=1;
        double last=0;
        for(int f=1;f<=rate*6;++f) {
            const double now=double(f)/rate;
            if(train.Advance(now)) {
                assert(now-last>=Cadence::Gap && train.Glow(now)==1.);
                last=now;
                ++count;
            }
            assert(train.Glow(now)>=0. && train.Glow(now)<=1.);
        }
        assert(count==expected && train.Count==expected && !train.Glow(6.));
        assert(train.Start(code,7.));
    }
    Cadence delayed;
    assert(delayed.Start(RingCode::ReturnCall,0.) && delayed.Advance(5.));
    assert(!delayed.Advance(5.) && delayed.Count==2 && delayed.Advance(6.1));
    delayed={};
    assert(!delayed.Advance(10.) && !delayed.Glow(10.));
    puts("Exchange: both routes, optional return call, no replay exploit and single/double/triple rings passed.");
}

#include "../Source/DeadAir/VideoBudget.h"
#include "../Source/DeadAir/PlayInterval.h"
#include <cassert>
#include <limits>
#include <cstdio>
int main() {
    DAMemory::FWindow window;
    window.Record(1500,0);
    assert(!window.Reads);
    window.Record(3500,3700);
    window.Record(2600,3000);
    assert(window.Reads==2 && window.Peak==3500 && window.MinimumBudget==3000);
    assert(window.LeastFree==200 && window.Over==0);
    window.Record(2900,2900);
    assert(window.LeastFree==0 && window.Over==0);
    window.Record(3050,2900);
    window.Record(3100,3000);
    window.Record(1200,3600);
    assert(window.LeastFree==-150 && window.Over==2 && window.Reads==6);
    DAPlayback::Clock watch;
    assert(watch.Advance(12.)==0.);
    assert(watch.Advance(12.125)==125.);
    watch.Break();
    assert(watch.Advance(400.)==0.); // the intervening menu is not a hitch
    DAPlayback::Times t;
    t.Add(-1.);t.Add(0.);t.Add(std::numeric_limits<double>::infinity());
    assert(t.Samples.empty() && !t.Fps() && !t.LowOne() && !t.Rank(95));
    t.Add(150.);
    for(int i=0;i<98;++i)t.Add(10.);
    t.Add(50.);
    t.Finish();
    assert(t.Samples.size()==100 && t.Rank(95)==10. && t.Rank(99)==50. && t.Rank(100)==150.);
    assert(t.Long50==1 && t.Long100==1 && t.LowOne()==1000./150.);
    assert(t.Fps()==100000./1180.);
    t.Add(100.);
    t.Finish();
    assert(t.LowOne()==2000./250. && t.Long50==2 && t.Long100==1);
    assert(t.Rank(99)==100.);
    DAPlayback::Visit visit;
    assert(!visit.Frames && !visit.Fps());
    visit.Add(t);
    DAPlayback::Times steady;
    for(int i=0;i<10;++i)steady.Add(20.);
    visit.Add(steady);
    assert(visit.Milliseconds==1480. && visit.Frames==111 && visit.Long100==1);
    assert(visit.Fps()==75.);
    visit={};
    visit.Add(steady);
    assert(visit.Milliseconds==200. && visit.Fps()==50. && !visit.Long100);
    std::puts("Playtest: budget headroom, menu gaps, tail latency, slow frames and unavailable samples passed.");
}

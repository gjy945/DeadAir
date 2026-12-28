#include "../Source/DeadAir/VideoBudget.h"
#include <cassert>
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
}

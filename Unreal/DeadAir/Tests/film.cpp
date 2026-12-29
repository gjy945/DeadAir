#include "../Source/DeadAir/FilmLook.h"
#include <algorithm>
#include <cassert>
#include <cstdio>
int main() {
    using namespace DAFilm;
    for (const Look& p:Profiles) {
        assert(p.Contrast>=1.08f && p.Contrast<=1.18f && p.Saturation>=.78f && p.Saturation<=.90f);
        assert(p.Environment>0.f && p.Grain>=.08f && p.Grain<=.16f);
        assert(p.Fringe>=.15f && p.Fringe<=.35f && p.Density>0 && p.StartCm<p.ReachCm);
    }
    assert(Get(Slot::Hall).Bounce>=.65f && Get(Slot::Hall).Bounce<=.7f);
    assert(Get(Slot::Works).Bounce>=.45f && Get(Slot::Works).Bounce<=.55f);
    assert(Get(Slot::Cave).Bounce<.25f && Get(Slot::Night).Density>Get(Slot::Bath).Density);
    assert(Get(Slot::Day).Ev>3.f && Get(Slot::Day).Density<Get(Slot::Night).Density);
    assert(Get(Slot::Grove).Density<Get(Slot::Cave).Density && Get(Slot::Grove).ReachCm>=7000.f);
    puts("Film: all seven optics, bounce and fog profiles passed.");
}

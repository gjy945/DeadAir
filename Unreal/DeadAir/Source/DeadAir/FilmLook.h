#pragma once
#include <cstdint>

// Values are expressed in EV100, centimetres, Kelvin and linear colour.
// The slot is the only grade selection a level author makes.
namespace DAFilm {
enum class Slot:uint8_t { Hall, Bath, Works, Cave, Night, Day, Grove };
struct Look {
    float Bounce,Ev,Contrast,Saturation,Environment,Grain,Fringe,Bloom,White;
    float Density,StartCm,Height,Extinction,ReachCm,Anisotropy;
    float Red,Green,Blue;
};
constexpr Look Profiles[]={
    { .68f, 3.26f,1.09f,.84f,.72f,.105f,.19f,.18f,6380, .014f,450,.28f,.87f,4800,.18f, .53f,.46f,.32f },
    { .58f, 2.72f,1.14f,.83f,.52f,.10f, .20f,.21f,6170, .023f,310,.20f,1.2f,6400,.48f, .33f,.46f,.50f },
    { .50f,  .47f,1.11f,.80f,.42f,.125f,.23f,.25f,6100, .037f,180,.31f,1.4f,5700,.40f, .29f,.35f,.41f },
    { .19f,  .35f,1.16f,.79f,1.46f,.145f,.25f,.18f,5900, .046f,130,.24f,1.8f,7000,.43f, .11f,.21f,.32f },
    { .48f,  .80f,1.12f,.82f,.56f,.13f, .25f,.31f,5840, .078f,220,.36f,1.6f,12800,.63f,.23f,.32f,.44f },
    { .73f, 3.33f,1.11f,.83f,.48f,.092f,.16f,.19f,6030, .019f,550,.17f,1.04f,15500,.46f,.51f,.59f,.68f },
    { .19f,  .35f,1.16f,.79f,1.46f,.145f,.25f,.18f,5900, .028f,130,.24f,1.8f,7000,.43f, .027f,.054f,.049f },
};
constexpr const Look& Get(Slot Type) {return Profiles[static_cast<int>(Type)];}
}

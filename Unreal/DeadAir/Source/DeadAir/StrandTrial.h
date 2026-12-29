#pragma once
#include "StrandRoute.h"

// Editor and tests only. The boat always has to pass the reefs under its own
// controls. No camera spline, teleporting to waypoints or prerecorded poses.
namespace DAStrandTrial {
constexpr double Route[][2]={{79,17},{72,52},{68,70},{95,94},{96,132},{94,151},
                             {125,176},{134,216},{126,235},{132,258},{148,281},{148,286}};
constexpr int Legs=sizeof(Route)/sizeof(Route[0]);
constexpr double Step=.02,Start=69.50;
constexpr int Ticks=4008;
constexpr double TravelCm=31552.8;
inline bool Drive(const DAStrand::Passage& S,int& Leg,double& Power,double& Helm) {
    while(Leg<Legs && std::hypot(Route[Leg][0]-S.X,Route[Leg][1]-S.Y)<=2.1)++Leg;
    if(Leg==Legs || S.Strikes)return false;
    const double Bearing=std::atan2(Route[Leg][1]-S.Y,Route[Leg][0]-S.X)/DAStrand::Rad;
    const double Error=DAStrand::Wrap(Bearing-S.Heading);
    Power=std::abs(Error)<30.?1.:0.;
    Helm=std::clamp(Error/15.-S.Rudder*.31,-1.,1.);
    return true;
}
}

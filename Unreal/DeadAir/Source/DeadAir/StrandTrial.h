#pragma once
#include "StrandRoute.h"

// Editor and tests only. The boat always has to pass the reefs under its own
// controls. No camera spline, teleporting to waypoints or prerecorded poses.
namespace DAStrandTrial {
constexpr double Route[][2]={{79,17},{72,52},{68,70},{95,94},{96,132},{94,151},
                             {125,176},{134,216},{126,235},{132,258},{148,281},{148,286}};
// Extra pair route. Reach the bank by steering, then swing back into the
// original channel. The normal fixed-time run keeps its historic waypoints.
constexpr double Shallows[][2]={{79,17},{72,52},{68,70},{99,90},{111.5,108},{96,126},{94,151},
                               {125,176},{134,216},{126,235},{132,258},{148,281},{148,286}};
constexpr int Legs=sizeof(Route)/sizeof(Route[0]);
constexpr double Step=.02,Start=69.50;
constexpr int Ticks=4008;
constexpr double TravelCm=31552.8;
inline bool Drive(const DAStrand::Passage& S,int& Leg,double& Power,double& Helm,bool Bank=false) {
    const auto* Course=Bank?Shallows:Route;
    const int Count=Bank?int(sizeof(Shallows)/sizeof(Shallows[0])):Legs;
    while(Leg<Count && std::hypot(Course[Leg][0]-S.X,Course[Leg][1]-S.Y)<=2.1)++Leg;
    if(Leg==Count || S.Strikes)return false;
    const double Bearing=std::atan2(Course[Leg][1]-S.Y,Course[Leg][0]-S.X)/DAStrand::Rad;
    const double Error=DAStrand::Wrap(Bearing-S.Heading);
    Power=std::abs(Error)<30.?1.:0.;
    Helm=std::clamp(Error/15.-S.Rudder*.31,-1.,1.);
    return true;
}
}

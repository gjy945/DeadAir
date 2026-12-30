#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerState.h"

namespace DACrewClock {
template<class T> T EncodeTravel(double Value) {
    constexpr int Max=TNumericLimits<T>::Max();
    return Value>=1.?Max:T(FMath::Clamp(FMath::RoundToInt(Value*Max),0,Max-1));
}

// Predict a small amount of continuous motion between packets. A missing
// sample must not rewind machinery or make traffic loop across an intersection.
// Door locks, terminal stops and damage always come from the listen server.
inline double LocalClock(double Previous,double Sample,double Dt,bool Initial,APlayerState* Player) {
    const double Transit=Player?FMath::Clamp(Player->GetPingInMilliseconds()*.0005,0.,.15):0.;
    const double Target=Sample+Transit;
    if(Initial || Target>Previous+.4)return Target;
    const double Correct=FMath::Clamp((Target-Previous-Dt)*.12,-Dt*.14,Dt*.14);
    return FMath::Max(Previous,FMath::Min(Target+.095,Previous+Dt+Correct));
}
}

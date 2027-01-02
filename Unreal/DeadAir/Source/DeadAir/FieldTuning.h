#pragma once

#include <algorithm>
#include <cmath>

namespace DAField {
constexpr float Gravity=2.75f,Launch=686.f; // 87.31 cm, 0.509 s at 980 cm/s².
constexpr float DefaultFov=83.f;
enum Dial { Mouse, Horizontal, Vertical, Glass, Wheel, Angle, Invert, LeanAngle, Sight, Steps, Reset, Back };
struct Settings {
    float Gain=1, X=1, Y=1, Zoom=1, Car=1, Fov=DefaultFov, Reticle=1, FootVolume=1;
    bool Reverse=false;
    int Roll=13;
    static float Safe(float Value,float Min,float Max,float Initial=1.f) {
        return std::isfinite(Value)?std::clamp(Value,Min,Max):Initial;
    }
    void Validate() {
        Gain=Safe(Gain,.2f,3.f);
        X=Safe(X,.2f,2.f);
        Y=Safe(Y,.2f,2.f);
        Zoom=Safe(Zoom,.2f,2.f);
        Car=Safe(Car,.2f,2.f);
        Fov=Safe(Fov,70,105,DefaultFov);
        Roll=std::clamp(Roll,0,20);
        Reticle=Safe(Reticle,0,2);
        FootVolume=Safe(FootVolume,0,2);
    }
    void Change(int Row,int Sign) {
        auto Next=[Sign](float Value){return (std::round(Value*20.f)+Sign)*.05f;};
        switch(Row) {
            case Mouse: Gain=Next(Gain);break;
            case Horizontal: X=Next(X);break;
            case Vertical: Y=Next(Y);break;
            case Glass: Zoom=Next(Zoom);break;
            case Wheel: Car=Next(Car);break;
            case Angle: Fov+=Sign;break;
            case Invert: Reverse=!Reverse;break;
            case LeanAngle: Roll+=Sign;break;
            case Sight: Reticle=std::round((Reticle+.1f*Sign)*10)/10;break;
            case Steps: FootVolume=std::round((FootVolume+.1f*Sign)*10)/10;break;
            case Reset: *this=Settings{};break;
            default: return;
        }
        Validate();
    }
    float Rate(bool Pitch,bool Driving,bool Scoped) const {
        return Gain*(Pitch?(Reverse?-Y:Y):X)*(Driving?.24f*Car:Scoped?.047f*Zoom:.16f);
    }
    // Map only the normal lens and its transition. Keep authored optical zoom and evidence close-ups.
    float Lens(float Authored) const {
        if(Authored>DefaultFov)return Authored;
        return Authored+(Fov-DefaultFov)*std::clamp((Authored-48.f)/(DefaultFov-48.f),0.f,1.f);
    }
};

inline float LeanToward(float Start,float Target,float Dt) {
    const float Offset=Target-Start;
    if(std::abs(Offset)<.002f)return Target;
    return Target-Offset*std::exp(-16.f*Dt);
}
inline bool CrossedStep(float Previous,float Unwrapped) {
    return Unwrapped>=1.f || (Previous<.5f && Unwrapped>=.5f);
}
inline bool ValidTravel(float Travel,float Seconds,float Limit) {
    return Travel>.02f && Travel<=std::max(100.f,Seconds*Limit+15.f);
}
}

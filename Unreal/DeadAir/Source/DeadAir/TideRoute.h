#pragma once
#include <algorithm>
#include <cmath>

// Two breaths per swell. The latch, the moving cargo and the water gauge
// all use simulation time. No interaction samples the crosshair twice.
namespace DATide {
enum class Device { None, West, East, Brake, Anchor, Bypass, Feed, Waste, Phone };
enum class Result { Quiet, Rattle, Vent, Airlock, Slip, Lower, Drop, Slow, Fill, Empty,
                    Shut, Fighting, Flooded, Open, End, Splash };
struct State {
    int Sea=0;
    bool Vented=false,Latched=false,Released=false,Bypassed=false;
    bool Fill=false,Dump=false,Drained=false,Finished=false;
    double Time=0,Sash=0,Bridge=0,Chain=0,Water=.86,Mark=.42,Still=0,Door=0;
    // Only one drop. At high water the chain can pull the drain plug.
    // Missing the crest still produces the normal decoy. Opening either
    // manual valve vents the siphon immediately and restores manual control.
    bool Siphon=false;
    static double Wave(double At) {return .5+.5*std::cos(At*1.61);}
    double Swell() const {return Wave(Time);}
    bool Taut() const {
        return Docked() && !Released && !Bypassed && !Fill && !Dump &&
            !Drained && Water>Mark+.071 && Swell()>=.78;
    }
    double Weight() const {return Latched?0.:std::sin((Time-CatchStart)*1.91);}
    bool Docked() const {return Bridge>=1;}
    bool Between() const {return std::abs(Water-Mark)<=.071;}
    bool Aligned() const {return std::abs(Weight())<=.39;}
    double CatchStart=0;
    Result Use(Device D) {
        using R=Result;
        if (Finished) return R::Quiet;
        switch(D) {
        case Device::West:case Device::East:
            if (Vented) return R::Quiet;
            if ((D==Device::West?0:1)!=Sea) return R::Rattle;
            Vented=true;CatchStart=Time;
            return R::Vent;
        case Device::Brake:
            if (!Vented) return R::Airlock;
            if (Latched) return R::Quiet;
            if (!Aligned()) return R::Slip;
            Latched=true;
            return R::Lower;
        case Device::Anchor:
            if (!Docked() || Released) return R::Quiet;
            Siphon=Taut();Released=true;
            return R::Drop;
        case Device::Bypass:
            if (!Docked() || Bypassed || Drained) return R::Quiet;
            Siphon=false;Bypassed=true;
            return R::Slow;
        case Device::Feed:case Device::Waste:
            if (!Docked() || Drained) return R::Quiet;
            Siphon=false;
            if (D==Device::Feed) Fill=!Fill;
            else Dump=!Dump;
            Still=0;
            return Fill && Dump?R::Fighting:Fill?R::Fill:Dump?R::Empty:R::Shut;
        case Device::Phone:
            if (Door<1) return R::Flooded;
            Finished=true;
            return R::End;
        default:return R::Quiet;
        }
    }
    Result Tick(double Dt) {
        Time+=Dt;
        if (Vented) Sash=std::min(1.,Sash+Dt*1.28);
        if (Latched) Bridge=std::min(1.,Bridge+Dt/3.6);
        if (Released) Chain=std::min(1.,Chain+Dt/.93);
        if (Drained) Door=std::min(1.,Door+Dt/2.4);
        else if (Docked()) {
            if(Siphon && Chain>=1.)Water=std::max(Mark,Water-.123*Dt);
            const int Flow=int(Fill)-int(Dump);
            Water=std::clamp(Water+Flow*(Bypassed?.058:.173)*Dt,.02,.98);
            // Both open looks stable but vents the pressure through the return.
            Still=!Fill && !Dump && Between()?Still+Dt:0.;
            if (Still>=1.4) {Siphon=false;Drained=true;return Result::Open;}
        }
        return Result::Quiet;
    }
};
}

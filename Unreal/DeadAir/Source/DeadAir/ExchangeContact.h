#pragma once
#include <algorithm>

namespace DAExchange {
// A first sighting starts the chase immediately. A grab has a separate
// anticipation beat. Brief interruptions do not continually stun a pursuer.
struct Warning {
    static constexpr float ReachTime=.90f;
    static constexpr float BlindTime=.45f;
    float SeenFor=0,LostFor=BlindTime;
    bool Close=false;
    bool Observe(bool Visible,double Range,float Delta) {
        const float Step=std::clamp(Delta,0.f,.10f);
        if(!Visible) {
            LostFor+=Step;
            return false;
        }
        const bool First=LostFor>=BlindTime;
        if(First) {SeenFor=0;Close=Range<560.;}
        else SeenFor+=Step;
        LostFor=0;
        return First && Close;
    }
    bool CanCatch()const {return LostFor==0 && SeenFor>=ReachTime;}
    float Lead()const {return Close && LostFor==0 && SeenFor<ReachTime?SeenFor/ReachTime:0.f;}
    bool Bracing()const {return Close && LostFor==0 && SeenFor<.52f;}
};
}

#include "../Source/DeadAir/FieldTuning.h"
#include "../Source/DeadAir/FinalTake.h"
#include "../Source/DeadAir/ExchangeContact.h"
#include <cassert>
#include <limits>
#include <cstdio>
int main() {
    auto near=[](float a,float b){return std::abs(a-b)<.0001f;};
    using namespace DAField;
    Settings s;
    assert(near(s.Rate(false,false,false),.16f) && near(s.Rate(true,false,false),.16f));
    s.Gain=2;s.X=.5f;s.Y=1.5f;s.Car=.8f;s.Zoom=2;s.Change(Invert,1);
    assert(near(s.Rate(true,false,false),-.48f));
    assert(near(s.Rate(false,false,true),.094f) && near(s.Rate(false,true,false),.192f));
    for(int i=0;i<200;++i){s.Change(Angle,1);s.Change(LeanAngle,-1);s.Change(Sight,-1);s.Change(Steps,1);}
    assert(s.Fov==105 && s.Roll==0 && s.Reticle==0 && s.FootVolume==2);
    assert(s.Lens(DefaultFov)==105 && s.Lens(33)==33 && s.Lens(48)==48);
    s.Gain=std::numeric_limits<float>::quiet_NaN();
    s.Fov=30;s.X=9;s.Y=-9;s.Validate();
    assert(s.Gain==1 && s.Lens(DefaultFov)==70 && s.X==2 && s.Y==.2f);
    s.Change(Reset,1);
    assert(s.Fov==DefaultFov && !s.Reverse && s.Roll==13 && s.Reticle==1 && s.FootVolume==1);
    assert(!CrossedStep(.09f,.49f) && CrossedStep(.49f,.5f) && !CrossedStep(.5f,.7f));
    assert(CrossedStep(.81f,1.18f) && CrossedStep(.20f,1.3f));
    assert(ValidTravel(9,.018f,650) && !ValidTravel(0,.018f,650) && !ValidTravel(220,.018f,650));
    const float flight=2*Launch/(980*Gravity),peak=Launch*flight/4;
    assert(flight>.5f && flight<.52f && peak>87 && peak<88);
    for(int hz:{30,60,144}) {
        float roll=0,dt=1.f/hz;
        for(int i=0;i<hz/2;++i)roll=LeanToward(roll,-13,dt);
        assert(roll<-12.9f && roll>=-13);
        for(int i=0;i<hz/2;++i)roll=LeanToward(roll,0,dt);
        assert(std::abs(roll)<.01f);
        DAExchange::Warning w;
        assert(w.Observe(true,86,.89f) && w.Bracing() && !w.CanCatch());
        for(int i=0;i<hz;++i) {
            assert(!w.Observe(true,86,dt));
            if(i+1<hz*.89f)assert(!w.CanCatch());
        }
        assert(w.CanCatch() && !w.Bracing());
        w.Observe(false,86,dt);
        assert(!w.CanCatch());
        assert(!w.Observe(true,86,dt) && w.CanCatch());
        for(int i=0;i<hz/2;++i)w.Observe(false,86,dt);
        assert(w.Observe(true,86,dt) && !w.CanCatch());
        DAExchange::Warning far;
        assert(!far.Observe(true,900,dt) && !far.Bracing());
    }
    using namespace DAFinal;
    static_assert(Tear<Release && Release<Cut && Cut<Retry);
    assert(Grip(0)==0 && Grip(.5f)==1 && Grip(Release)==0 && Rise(.82f,Hands)>20 && Rise(.82f,Jaws)<0);
    int parts[6]={};
    for(int i=0;i<90;++i) {const int k=Part(i);assert(k>=0 && k<6);++parts[k];}
    for(int k=0;k<6;++k)assert(parts[k]>0 && Part(End[k])==k);
    puts("PASS camera, jump, footfall, warning and capture timing");
}

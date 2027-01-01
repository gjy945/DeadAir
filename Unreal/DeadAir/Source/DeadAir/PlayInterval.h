#pragma once
#include <algorithm>
#include <cmath>
#include <vector>

namespace DAPlayback {
struct Times {
    std::vector<double> Samples;
    double TotalMs=0.;
    unsigned Long50=0,Long100=0;
    void Add(double Milliseconds) {
        if(!(Milliseconds>0.) || !std::isfinite(Milliseconds))return;
        Samples.push_back(Milliseconds);
        TotalMs+=Milliseconds;
        Long50+=Milliseconds>50.;
        Long100+=Milliseconds>100.;
    }
    // Sort once per completed interval, never during individual frames.
    void Finish() { std::sort(Samples.begin(),Samples.end()); }
    double Rank(unsigned Percent)const {
        if(Samples.empty() || !Percent || Percent>100)return 0.;
        return Samples[(Samples.size()*Percent-1)/100];
    }
    double Fps()const {return TotalMs>0.?1000.*Samples.size()/TotalMs:0.;}
    double LowOne()const {
        if(Samples.empty())return 0.;
        const auto Slow=(Samples.size()+99)/100;
        double Sum=0.;
        for(auto I=Samples.size()-Slow;I<Samples.size();++I)Sum+=Samples[I];
        return Slow*1000./Sum;
    }
};
// One visit per local controller. Only completed gameplay intervals
// contribute, so a menu, a lost focus or a death never adds idle seconds.
struct Visit {
    double Milliseconds=0.;
    unsigned long long Frames=0;
    unsigned Long100=0;
    void Add(const Times& Window) {
        Milliseconds+=Window.TotalMs;
        Frames+=Window.Samples.size();
        Long100+=Window.Long100;
    }
    double Fps() const {return Milliseconds>0.?1000.*Frames/Milliseconds:0.;}
};
struct Clock {
    double Previous=-1.;
    void Break() {Previous=-1.;}
    double Advance(double Now) {
        const double Delta=Previous>=0.?Now-Previous:0.;
        Previous=Now;
        return Delta>0.?Delta*1000.:0.;
    }
};
}

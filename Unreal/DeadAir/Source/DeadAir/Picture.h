#pragma once
#include <algorithm>
#include <array>

// Only the controls on the picture page participate in a preset. Frame pacing
// belongs to the display, so switching presets must leave it alone.
namespace DAPicture {
enum Field { Preset, Indirect, Shadow, Reflection, Texture, Distance, AntiAlias, Effects, Post,
             Resolution, Limit, VSync, Return };
enum Mode { Smooth, Balanced, Cinema, Custom };
struct Look {
    std::array<int,Post-Indirect+1> Tiers;
    float Scale;
    bool operator==(const Look&) const = default;
};
constexpr Look Looks[]={
    // GI, shadows, reflections, textures, distance, AA, effects, post
    {{2,2,3,4,4,3,3,3},75.f},
    {{3,3,4,4,4,4,4,4},100.f},
    {{4,4,4,4,4,4,4,4},100.f}
};
struct Settings {
    Look Image=Looks[Cinema];
    float Cap=0;
    bool Sync=false;
    bool operator==(const Settings&) const = default;
    Mode Profile()const {
        for(int I=0;I<Custom;++I)if(Image==Looks[I])return Mode(I);
        return Custom;
    }
    bool SameRow(const Settings& Other,int Row)const {
        if(Row==Preset)return Profile()==Other.Profile();
        if(Row>=Indirect && Row<=Post)return Image.Tiers[Row-Indirect]==Other.Image.Tiers[Row-Indirect];
        if(Row==Resolution)return Image.Scale==Other.Image.Scale;
        if(Row==Limit)return Cap==Other.Cap;
        return Row!=VSync || Sync==Other.Sync;
    }
    void Adjust(int Row,int Direction,float Minimum,float Maximum) {
        if(Direction!=1 && Direction!=-1)return;
        if(Row==Preset) {
            const int I=Profile();
            const int Next=I==Custom?(Direction>0?Cinema:Balanced):(I+Direction+Custom)%Custom;
            Image=Looks[Next];
            Image.Scale=std::clamp(Image.Scale,Minimum,Maximum);
        } else if(Row>=Indirect && Row<=Post) {
            int& Tier=Image.Tiers[Row-Indirect];
            Tier=std::clamp(Tier+Direction,0,4);
        } else if(Row==Resolution) {
            Image.Scale=std::clamp(Image.Scale+Direction*5.f,Minimum,Maximum);
        } else if(Row==Limit) {
            constexpr std::array<int,11> Caps={0,30,45,60,75,90,120,144,165,180,240};
            if(Direction>0) {
                const auto It=std::upper_bound(Caps.begin(),Caps.end(),Cap);
                Cap=It==Caps.end()?Caps.front():*It;
            } else {
                const auto It=std::lower_bound(Caps.begin(),Caps.end(),Cap);
                Cap=It==Caps.begin()?Caps.back():*(It-1);
            }
        } else if(Row==VSync)Sync=!Sync;
    }
};

// Menu time can be paused or dilated. Measure HUD frame intervals using a
// monotonic clock. Don't include a scalability change, a focus gap or a resize.
struct Meter {
    double Start=-1,Last=-1,Fps=0,Previous=0;
    int Frames=0,Warmup=3;
    void Changed() {
        const double Old=Fps>0?Fps:Previous;
        *this=Meter{};
        Previous=Old;
    }
    bool Push(double Now) {
        if(Last>=0 && (Now<=Last || Now-Last>2.))*this=Meter{};
        Last=Now;
        if(Warmup>0) {--Warmup;return false;}
        if(Start<0) {Start=Now;return false;}
        ++Frames;
        if(Now-Start<.85 || Frames<4)return false;
        Fps=Frames/(Now-Start);
        Start=Now;
        Frames=0;
        return true;
    }
};
}

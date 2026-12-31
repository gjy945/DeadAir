#pragma once

#include <algorithm>
#include <cmath>

// The audience covers footsteps, a follow spot catches the one performer
// out of time, and the scenery truck casts a moving shadow across the stage.
namespace DAStage {
enum class Device { None, Program, House, Light, Truck, Trap, Landing };
enum class Event { None, Locked, Read, Applause, WrongLight, LightHeld, Rolling,
                   Cleared, NeedsCover, Drop, Silence, Finish };
struct Update { Event Sound=Event::None; bool Stopped=false; };
struct Route {
    int Mark=0;
    double Time=0.,Show=0.,LightTime=0.,Freeze=0.,Travel=0.,Hatch=0.,Alert=0.;
    bool Read=false,Playing=false,Held=false,Released=false,Open=false,Finished=false;
    double Beat() const {return std::fmod(Show+1e-8,12.);}
    int Beam() const {return Held?Mark:static_cast<int>(std::fmod(LightTime,6.)/2.);}
    bool Clapping() const {return Playing && !Open && Beat()>=8.;}
    double Bow(int Lane) const {
        return Playing && !Open ? std::fmod(Show+(Lane==Mark ? 2.1 : 0.),3.) : 0.;
    }
    bool Catches(int Lane) const {return Playing && (Held || Freeze>0.) && Lane==Beam();}
    bool Heard(bool Sprint,bool Lamps,bool Landing=false) const {
        return Playing && !Open && (Lamps || ((Sprint || Landing) && !Clapping()));
    }
    Event Use(Device D,bool Shadow=false) {
        if (Finished) return Event::None;
        switch(D) {
        case Device::Program:
            if (Read) return Event::None;
            Read=true;return Event::Read;
        case Device::House:
            if (!Read) return Event::Locked;
            if (Playing) return Event::None;
            Playing=true;Show=8.;LightTime=2.;return Event::Applause;
        case Device::Light:
            if (!Playing) return Event::Locked;
            if (Held || Freeze>0.) return Event::None;
            Freeze=.86;
            if (Beam()!=Mark) {Alert=6.;return Event::WrongLight;}
            Held=true;Alert=0.;return Event::LightHeld;
        case Device::Truck:
            if (!Held) return Event::Locked;
            if (Released) return Event::None;
            Released=true;return Event::Rolling;
        case Device::Trap:
            if (!Released || Travel<.25) return Event::Locked;
            if (Open) return Event::None;
            if (!Shadow) {Alert=6.;return Event::NeedsCover;}
            Alert=0.;Open=true;return Event::Drop;
        case Device::Landing:
            if (Hatch<1.) return Event::Locked;
            Finished=true;return Event::Finish;
        default:return Event::None;
        }
    }
    Update Tick(double Dt,bool Blocked=false) {
        if (!(Dt>0.) || Finished) return {};
        const bool Was=Clapping();
        Time+=Dt;
        if (!Playing) return {};
        Alert=std::max(0.,Alert-Dt);
        Show+=Dt;
        LightTime+=std::max(0.,Dt-Freeze);
        Freeze=std::max(0.,Freeze-Dt);
        if (Open) Hatch=std::min(1.,Hatch+Dt*.85);
        const bool Process=Released && !Blocked && Travel<1.;
        if (Process) {
            Travel=std::min(1.,Travel+Dt*.139);
        }
        const Event Sound=Was==Clapping()?Event::None:Clapping()?Event::Applause:Event::Silence;
        return {Sound,Process && Travel>=1.};
    }
};

// The two unoccupied aisle places borrow the same twelve-second clock as
// the applause. Players may join late but must leave on the next downbeat.
struct Audience {
    static constexpr double LampX=1168.,LampY=1008.,SeatY=889.;
    double Still=0.,Until=0.;
    bool Joined=false,Spent=false,Hinted=false;
    static bool Beside(double X,double Y,double Z) {
        return std::abs(X-LampX)<=88. && std::abs(std::abs(Y)-SeatY)<=79. && Z>=-8. && Z<=125.;
    }
    void Tick(const Route& R,double Dt,bool BesideSeat,bool Crouched,bool Grounded,
              double Speed,double LookX,bool Lit) {
        if (!R.Playing || R.Open || !BesideSeat || !Crouched || !Grounded || Speed>5. || LookX<.64 || Lit) {
            Still=Until=0.;Joined=Spent=false;
            return;
        }
        if (Joined && R.Show>=Until) {Joined=false;Spent=true;}
        if (Joined || Spent) return;
        if (!R.Clapping()) {Still=0.;return;}
        Still+=Dt;
        if (Still>=.27) {
            Joined=true;
            Until=R.Show-R.Beat()+20.;
        }
    }
};
}

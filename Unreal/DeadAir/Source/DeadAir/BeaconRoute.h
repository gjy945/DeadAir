#pragma once
#include <algorithm>
#include <cmath>

// Level 97. No engine objects here: a signal or a capture has the same
// duration independent of the renderer and the number of input events.
namespace DABeacon {
constexpr double Sweep=360./49.;
constexpr double ShuntWindow=17.;
constexpr double ReplayWindow=6.5;
constexpr double NormalStun=4.2;
constexpr double LensZ=32.4;
// One continuous mechanical recording. No loop or synthetic pulse.
// Keep the release tail even after listeners stop receiving new bearings.
constexpr double TakeLength=16.486;
constexpr double StrikeAt=3.34,DecayAt=12.53;
constexpr double BellReach=32.;
inline double Wrap(double Angle) {return std::remainder(Angle,360.);}
inline bool SafeDeck(double X,double Y) {
    return (X< -63.5 && X> -75. && std::abs(Y-.14)<1.35) ||
           (X<= -73.7 && X>= -85.4 && std::abs(Y)<17.);
}
inline bool Visible(double Dot,double Metres,bool Clear,bool Sheltered) {
    return Clear && !Sheltered && Metres<17.5 && Dot>.17;
}
inline bool Signal(int LongBeat,double Time) {
    const double T=std::fmod(Time,5.4);
    const int Beat=int(T/1.24);
    return Beat<3 && T-Beat*1.24<(Beat==LongBeat?.92:.26);
}
enum class Event { None, Call, Miss, Found, Silence, Copied, Interrupted, Set, Recovered, Pin, Free, Burn, Tripped,
                   Reset, Open, Pump, Vent, Empty, Air, Closed, Turned, Depart, Wound };
struct Night {
    int LongBeat=0,Order=0,Leak=0,Hand=-1,Decoy=-1;
    double Time=0.,Yaw=165.,Aim=-36.,Elapsed=0.,Exposure=0.,Grace=0.,Trip=0.,Copy=0.,Tank=0.;
    // Personal time in server clock units. Another castaway may be in
    // reach before the first one has recovered from being kicked off.
    double WellRecovery=0.;
    bool CanHold(double Now,bool NearWell)const {return !NearWell || Now>=WellRecovery;}
    void RepelAtWell(double Now){WellRecovery=Now+ReplayWindow;}
    bool Heard=false,Found=false,Copied=false,Recording=false,Grounded=false,Off=false;
    bool Running=false,Shut[2]={false,false},Full=false,Done=false;
    double Bell=0.;
    bool CanWind()const {return !Off && !Done && Bell<=0.;}
    Event Wind() {
        if(!CanWind())return Event::None;
        Bell=TakeLength;return Event::Wound;
    }
    double TakeAt()const{return TakeLength-Bell;}
    bool Ringing()const{return !Off && !Done && TakeAt()>=StrikeAt && TakeAt()<DecayAt;}
    bool HearsBell(double Range)const{return Ringing() && Range<BellReach;}
    unsigned BellFrame()const{return unsigned(std::lround(Bell*25.));}
    void ReadBell(unsigned Frame,double Age){Bell=std::clamp(Frame*.04-Age,0.,TakeLength);}
    int Pattern(int Grave) const {return (Order+Grave)%3;}
    bool Held() const {return Hand>=0;}
    bool Diverted() const {return Held() || Grounded;}
    bool Sweeping() const {return !Off && Trip<=0.;}
    bool Grab(int Index,bool AtMicrophone=true) {
        if (!Sweeping() || Grace>0. || Diverted())return false;
        Hand=Index;Elapsed=Exposure=0.;
        if(AtMicrophone){Recording=false;Copy=0.;}
        return true;
    }
    Event Release() {
        if (!Held())return Event::None;
        Hand=-1;Grace=2.3;Elapsed=Exposure=0.;
        return Event::Free;
    }
    Event Radio() {Heard=true;return Event::Call;}
    Event Answer(int Grave) {
        if (!Heard || Found || Grave<0 || Grave>2)return Event::None;
        if (Pattern(Grave)!=LongBeat)return Event::Miss;
        Found=true;return Event::Found;
    }
    Event Record() {
        if (!Found || Copied || Recording)return Event::None;
        Recording=true;Copy=0.;return Event::Silence;
    }
    Event LeaveTape(int Id) {
        if (!Copied || Id<0 || Id>1 || !Sweeping() || Diverted() || Decoy>=0)return Event::None;
        Decoy=Id;return Event::Set;
    }
    Event Retrieve(int Id) {
        if (Id<0 || Decoy!=Id || Diverted() || !Sweeping())return Event::None;
        Decoy=-1;return Event::Recovered;
    }
    Event TakeBait(int Id) {
        if (Decoy<0 || Id!=Decoy || Diverted() || !Sweeping())return Event::None;
        Grounded=true;Elapsed=0.;return Event::Pin;
    }
    Event Breaker() {
        if (Trip<=0. || Off)return Event::None;
        Off=true;Trip=0.;
        return Event::Open;
    }
    Event Valve(int Id) {
        if (Id<0 || Id>1 || Full)return Event::None;
        Shut[Id]=!Shut[Id];
        return Shut[Id]?Event::Closed:Event::Turned;
    }
    Event Pump() {
        if (Full)return Event::None;
        Running=!Running;
        return Running?Event::Pump:Event::Empty;
    }
    Event Board() {
        if (!Full || !Off || Done)return Event::None;
        Done=true;return Event::Depart;
    }
    void Restart() {
        // Keep the recovered tape, completed repairs and torch. Never strand
        // a replacement player in a death loop under the same incoming ray.
        Hand=Decoy=-1;Grounded=Recording=false;Bell=0.;
        Trip=Copy=Elapsed=Exposure=WellRecovery=0.;Grace=4.;
    }
    Event Equipment(double Dt,bool Quiet) {
        if (Recording) {
            if (!Quiet) {Copy=0.;Recording=false;return Event::Interrupted;}
            Copy+=Dt;
            if (Copy>=3.8) {Copied=true;Recording=false;return Event::Copied;}
        }
        if (Running) {
            if (Shut[Leak] && !Shut[1-Leak]) {
                Tank=std::min(1.,Tank+Dt/4.);
                if (Tank>=1.) {Full=true;Running=false;return Event::Air;}
            } else if (Shut[1-Leak] && Shut[Leak]) {
                Running=false;Tank=0.;return Event::Vent;
            } else Tank=std::max(0.,Tank-Dt*.35);
        }
        return Event::None;
    }
    // First advance the actual optical axis. Unreal tests the visible cones
    // against the same stonework that receives the shadows before Expose().
    Event Turn(double Dt,double Bearing,double Pitch) {
        Time+=Dt;Bell=std::max(0.,Bell-Dt);
        Grace=std::max(0.,Grace-Dt);
        if (Off)return Event::None;
        if (Trip>0.) {
            Trip=std::max(0.,Trip-Dt);
            if (Trip==0.)return Event::Reset;
        } else if (Diverted()) {
            Elapsed+=Dt;
            const double Delta=Wrap(Bearing-Yaw);
            Yaw=Wrap(Yaw+std::clamp(Delta,-Dt*76.,Dt*76.));
            Aim+=std::clamp(Pitch-Aim,-Dt*43.,Dt*43.);
            if (Grounded && Elapsed>=2.7 && std::abs(Delta)<.75 && std::abs(Aim-Pitch)<.75) {
                Grounded=false;Decoy=-1;Trip=ShuntWindow;Exposure=0.;
                return Event::Tripped;
            }
        } else {
            Yaw=Wrap(Yaw+Dt*Sweep);
            Aim=-36.;
        }
        return Event::None;
    }
    Event Expose(double Dt,bool Lit,double& Dose,double Shield) const {
        if (!Lit || !Sweeping() || Shield>0. || (Diverted() && Elapsed<2.7)) Dose=0.;
        else Dose+=Dt;
        return Dose>=.42?Event::Burn:Event::None;
    }
    Event Expose(double Dt,bool Lit) {return Expose(Dt,Lit,Exposure,Grace);}
};
}

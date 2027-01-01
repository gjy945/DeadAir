#pragma once
#include <algorithm>
#include <cmath>

// Level 6. A second return imitates sound but never sees or touches the player.
// Keep the room's response independent of frame rate, including while looking away.
namespace DAEcho {
enum class End { Undecided, Air, Wipe };
enum class Cue { None, Connected, Pulse, Silent, Lost, Restored, Mimic, Close, Calm, Free,
                 Rattle, Set, Broadcast, Erased };
// A listener changing sides replaces their old choice. Recount from the
// connected controllers so a dropped link cannot leave a phantom vote.
struct Ballot {
    unsigned Present=0,Air=0,Wipe=0;
    void Add(End Pick) {
        ++Present;Air+=Pick==End::Air;Wipe+=Pick==End::Wipe;
    }
    bool Split()const{return Air!=0 && Wipe!=0;}
    End Decision()const {
        if(!Present)return End::Undecided;
        if(Present==Air)return End::Air;
        if(Present==Wipe)return End::Wipe;
        return End::Undecided;
    }
    int Lamps()const{return int(Air|(Wipe<<3));}
};
struct Booth {
    bool Wearing=false,Scanning=false,Follow=false;
    bool CatchSet=false,Unlocked=false;
    double Time=0.,Phase=0.,Outage=0.,Noise=0.,Open=0.,Quiet=0.,Answer=0.,Tail=0.;
    // The passive pickup listens to one physical impact. A distant
    // listener only catches a fraction of the return. No radar ping.
    static constexpr double Decay=1.18;
    double Heel=0.,Contact=0.;
    bool Ringing()const{return Heel>0. && Wearing && !Scanning && Outage<=0. && !Done();}
    bool Impact(double Meters) {
        if(!Wearing || Scanning || Outage>0. || Done() || Meters<0. || Meters>=4.65)return false;
        const double Strength=1.-Meters*.167;
        if(Heel*Contact>Decay*Strength)return false;
        Heel=Decay;Contact=Strength;return true;
    }
    unsigned Pings=0;
    End Choice=End::Undecided;
    int Source=1;
    static constexpr double Sweep=1.64;
    // A late listener inherits the building and the recorded channel.
    // Headphones, noise and the decision at the desk are personal.
    void Join(const Booth& Room) {
        Source=Room.Source;Time=Room.Time;Open=Room.Open;Unlocked=Room.Unlocked;
        CatchSet=Room.CatchSet;Outage=Room.Outage;Choice=Room.Choice;Tail=Room.Tail;
    }
    bool CanHearDoor(double X,double Y)const {
        return X>15.35 && std::abs(Y)<5.2 && !CatchSet && !Unlocked;
    }
    bool Noisy()const {return Audible() || Quiet<.74 || Noise>.23;}
    bool Done()const{return Choice!=End::Undecided;}
    bool Audible()const{return Wearing && Scanning && Outage<=0. && !Done();}
    Cue Phones() {
        if(Wearing || Done())return Cue::None;
        Wearing=Scanning=true;Phase=0.;++Pings;
        return Cue::Connected;
    }
    Cue Toggle() {
        if(!Wearing || Done() || Outage>0.)return Cue::None;
        Heel=Contact=0.;Scanning=!Scanning;
        if(!Scanning)return Cue::Silent;
        Phase=0.;++Pings;return Cue::Pulse;
    }
    Cue Switch() {
        if(Outage>0. || Done())return Cue::None;
        Heel=Contact=0.;Outage=3.25;Noise=1.;Follow=true;Quiet=0.;
        return Cue::Lost;
    }
    // Lure the borrowed voice into the unused speaking tube or go quietly.
    Cue Bypass() {
        if(!Wearing || Done() || CatchSet || Unlocked)return Cue::None;
        CatchSet=true;Noise=0.;Follow=false;Answer=0.;
        return Cue::Free;
    }
    Cue Handle() {
        if(!Wearing || Unlocked || Done())return Cue::None;
        if(!CatchSet && Noisy()) {
            return Cue::Rattle;
        }
        Unlocked=true;return Cue::Set;
    }
    void Foot(double Strength) {
        if(CatchSet || Unlocked || Done())return;
        Noise=std::clamp(Noise+Strength,0.,1.);
        if(Strength>.046)Quiet=0.;
    }
    Cue Tick(double Dt,bool Far,bool Moving) {
        Time+=Dt;Heel=std::max(0.,Heel-Dt);
        if(Done()) {
            Tail=std::min(4.,Tail+Dt);return Cue::None;
        }
        if(Unlocked)Open=std::min(1.,Open+Dt*.91);
        if(Outage>0.) {
            Outage=std::max(0.,Outage-Dt);
            if(Outage==0.) {
                Phase=0.;
                if(Audible())++Pings;
                return Cue::Restored;
            }
        }
        bool Beat=false;
        if(Audible()) {
            Phase+=Dt;
            if(Phase>=Sweep) {
                Phase=std::fmod(Phase,Sweep);Beat=true;++Pings;
                if(Far && !Unlocked && !CatchSet)Noise=std::min(1.,Noise+.23);
            }
        }
        Quiet=(Audible() || Moving)?0.:std::min(6.,Quiet+Dt);
        Noise=std::clamp(Noise-Dt*((Moving || Audible())?.094:.59),0.,1.);
        if(!CatchSet && Far && !Unlocked) {
            if(!Follow && Noise>.59) {Follow=true;Answer=1.51;return Cue::Mimic;}
            if(Follow && Noise<.17) {Follow=false;Answer=0.;return Cue::Calm;}
            if(Follow) {
                Answer-=Dt;
                if(Answer<=0.) {Answer=2.7-1.57*Noise;return Cue::Close;}
            }
        }
        return Beat?Cue::Pulse:Cue::None;
    }
    // Capsule-to-leaf clearance in the floor plane. The iron wheel projects
    // another 28 cm in front. A player can always step back out of the sweep.
    static double Swing(double Progress) {
        const double A=std::clamp((Progress-.15)/.85,0.,1.);
        return A*A*(3.-2.*A)*1.48352986419518; // 85 degrees
    }
    static double Clearance(double X,double Y,double Progress) {
        const double A=Swing(Progress);
        const double U=(X-27.335)*std::cos(A)+(Y+1.155)*std::sin(A);
        const double V=(Y+1.155)*std::cos(A)-(X-27.335)*std::sin(A);
        auto Rect=[&](double CX,double CY,double W,double H) {
            return std::hypot(std::max(0.,std::abs(U-CX)-W),std::max(0.,std::abs(V-CY)-H));
        };
        return std::min(Rect(0.,1.0725,.205,1.0725),Rect(-.279,1.155,.074,.448));
    }
    bool Resist(double X,double Y,double Radius,double Previous) {
        if(!Unlocked || Open==Previous)return false;
        const double Next=Clearance(X,Y,Open);
        if(Next>=Radius+.024 || Next>=Clearance(X,Y,Previous))return false;
        Open=Previous;
        return true;
    }
    Cue Print(End Decision) {
        if(Done() || Open<.96 || Decision==End::Undecided)return Cue::None;
        Choice=Decision;Scanning=false;Tail=0.;
        return Decision==End::Air?Cue::Broadcast:Cue::Erased;
    }
};
}

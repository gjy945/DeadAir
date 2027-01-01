#pragma once
#include <algorithm>
#include <array>
#include <cmath>

// Distances in metres. The playback clock belongs to the tape, not to either
// speaker. Shifting the storage bay changes the mix without restarting it.
namespace DAArchive {
enum class Cue { None, Listen, Grip, Release, Blocked, Latched, Copy, Master, Isolate, Online,
                 Repair, Splice, Slip, Recorded, Warn, Clear, Failure, Door, Exit };
enum class Control { Free, Shelves, Reels };
enum class Sound { Bolt, Paper, Heel, Latch };
inline double Move(double A,double B,double Limit) {return A+std::clamp(B-A,-Limit,Limit);}
struct Store {
    Control Mode=Control::Free;
    int Original=1;
    double Time=0.,Carriage=0.,Heat=0.,Speed=0.,Tape=0.,Fault=0.,Opening=0.;
    // One clean length of leader can be taken from the edited copy.
    bool Leader=false,Joined=false,Braked=false;
    bool Listening=false,Spool=false,Dead=false,Copied=false,Open=false,Done=false,Alarm=false;
    // Tape area is conserved between the two hubs. Equal tape speed means
    // that the smaller reel must rotate faster, including during coast-down.
    double FeedAngle=0.,TakeAngle=0.;
    double Diameter(bool Feed)const {
        const double Part=std::clamp(Tape/12.,0.,1.);
        return std::sqrt(.318*.318+(.444*.444-.318*.318)*(Feed?1.-Part:Part));
    }
    void Wind(double Dt) {
        const double Travel=Dt*Speed*244.*.382;
        FeedAngle=std::fmod(FeedAngle+Travel/Diameter(true),360.);
        TakeAngle=std::fmod(TakeAngle+Travel/Diameter(false),360.);
    }
    bool Hands()const{return Mode!=Control::Free;}
    int Pulse()const{return int(std::floor(Time/.92))%6;}
    Sound Sample(int Side,int I)const {
        // A spliced field recording has the same latch at both ends.
        constexpr std::array<Sound,4> Sequence{{Sound::Bolt,Sound::Paper,Sound::Heel,Sound::Latch}};
        if(Side!=Original && I==0)return Sound::Latch;
        return Sequence[std::clamp(I,0,3)];
    }
    double Gain(int Side)const{return .07+.93*std::clamp(.5-Side*Carriage*.56,0.,1.);}
    int ClearSide()const{return std::abs(Carriage)>.66?(Carriage<0.?1:-1):0;}
    Cue Listen() {
        if(Spool || Hands() || Done)return Cue::None;
        Listening=true;return Cue::Listen;
    }
    Cue Crank() {
        if(Mode==Control::Shelves) {Mode=Control::Free;return Cue::Release;}
        if(Hands() || Done)return Cue::None;
        Listening=true;Mode=Control::Shelves;return Cue::Grip;
    }
    Cue Eject(int Side) {
        if(Hands() || Spool || Done || (Side!=1 && Side!=-1))return Cue::None;
        if(Side!=ClearSide())return Cue::Latched;
        if(Side!=Original && !Leader) {Listening=Leader=true;return Cue::Copy;}
        if(Side!=Original)return Cue::None;
        Listening=false;Spool=true;return Cue::Master;
    }
    Cue Disconnect() {
        if(Hands() || Copied || Done)return Cue::None;
        Dead=!Dead;return Dead?Cue::Isolate:Cue::Online;
    }
    // The red contactor comes on a full second before the damaged cable
    // flashes. Cutting the feeder takes out the work lights and the motor too.
    double Phase()const{return std::fmod(Time,5.8);}
    bool Amber()const{return !Dead && Phase()>2.8 && Phase()<=4.;}
    bool Arc()const{return !Dead && Phase()>4.;}
    Cue Exposure(double Dt,double X,double Y,double FeetZ) {
        if(Done)return Cue::None;
        const bool Wire=X>21.75 && X<26.05 && std::abs(Y)<4.5 && FeetZ<.46;
        const bool Smoke=X>26.05 && X<29.7 && Y< -1.3 && FeetZ<.72;
        const double Rate=Wire && Arc()?1.26:Smoke && !Dead?.48:-.62;
        Heat=std::clamp(Heat+Rate*Dt,0.,1.);
        if(Heat>=1.)return Cue::Failure;
        if(!Alarm && Heat>.081) {Alarm=true;return Cue::Warn;}
        if(Alarm && Heat==0.) {Alarm=false;return Cue::Clear;}
        return Cue::None;
    }
    Cue Thread() {
        if(Mode==Control::Reels) {Mode=Control::Free;return Cue::Release;}
        if(!Spool || Copied || Hands() || Done)return Cue::None;
        Mode=Control::Reels;return Cue::Repair;
    }
    // A capstan turns at a constant linear speed, but the take-up drum
    // must slow down as it fills. The reaction arm is the player's gauge.
    double Target()const{return 1.42/std::sqrt(1.+.24*Tape);}
    double Arm()const{return std::clamp((Speed-Target())/.60,-1.,1.);}
    bool Runaway()const{return Spool && !Copied && !Done && Arm()>.60 && Fault>.14;}
    // A second set of hands takes the weight off the feed hub. It cannot
    // wind the tape, clean up an idle deck or seize the operator's controls.
    bool Feather() {
        if(Mode!=Control::Reels || !Runaway())return false;
        Braked=true;Fault=0.;Speed=Target()*.94;return true;
    }
    bool Obstructed(double X,double Y,double Dt,double Across,double Radius)const {
        if(std::abs(X-11.9)>3.99+Radius)return false;
        const double Next=std::clamp(Carriage+Across*.64*Dt,-.9,.9);
        return std::abs(Y-Next)<.709+Radius && std::abs(Y-Next)<std::abs(Y-Carriage);
    }
    Cue Tick(double Dt,double Along,double Across,bool Blocked=false) {
        Wind(Dt);Time+=Dt;
        if(Open)Opening=std::min(1.,Opening+Dt*1.4);
        if(Mode==Control::Shelves) {
            if(Blocked && std::abs(Across)>.01) {Mode=Control::Free;return Cue::Blocked;}
            Carriage=std::clamp(Carriage+Across*.64*Dt,-.9,.9);
        }
        if(Mode!=Control::Reels) {Speed=Move(Speed,0.,Dt*1.55);Fault=Move(Fault,0.,Dt*1.17);return Cue::None;}
        // The mains-driven leader runs out at the burnt splice. Wind by hand
        // from there. An isolated feeder requires hand winding from the start.
        if(!Dead && Tape<2.8)Speed=Move(Speed,Target(),Dt*1.74);
        else Speed=std::clamp(Speed+Dt*(1.06*Along-.28-.17*Speed),0.,1.95);
        Fault=std::clamp(Fault+Dt*(std::abs(Arm())>.60 && Speed>.15?.73:-1.17),0.,1.);
        if(Fault>=1.) {
            Fault=0.;Speed=0.;
            if(Leader && !Joined) {
                Joined=true;Mode=Control::Free;return Cue::Splice;
            }
            Tape=std::max(0.,Tape-1.3);
            Mode=Control::Free;return Cue::Slip;
        }
        if(std::abs(Arm())<.48)Tape=std::min(12.,Tape+Dt*Speed/Target());
        if(Tape<12.)return Cue::None;
        Copied=true;Mode=Control::Free;return Cue::Recorded;
    }
    Cue Latch() {
        if(!Copied || Hands() || Done || Open)return Cue::None;
        Open=true;return Cue::Door;
    }
    Cue Leave() {
        if(!Open || Opening<.98 || Done)return Cue::None;
        Done=true;return Cue::Exit;
    }
    void Back() {Heat=0.;Alarm=false;Speed=Fault=0.;Mode=Control::Free;}
};

// One physical drive, two controls. Only the operator is immobilised. A second
// person can remove the exposed master or isolate power while the motor runs.
struct SharedStore {
    Store Master;
    void Read(Store& Local)const {
        const auto Mode=Local.Mode;
        const double Heat=Local.Heat;
        const bool Alarm=Local.Alarm;
        Local=Master;
        Local.Mode=Mode;Local.Heat=Heat;Local.Alarm=Alarm;
    }
    Cue Grip(Control Which) {
        if(Master.Hands() || Master.Done)return Cue::None;
        if(Which==Control::Shelves && !Master.Spool)return Master.Crank();
        if(Which==Control::Reels)return Master.Thread();
        return Cue::None;
    }
    Cue Take(int Side) {
        const auto Prior=Master.Mode;
        Master.Mode=Control::Free;
        const auto Result=Master.Eject(Side);
        if(Result!=Cue::Master)Master.Mode=Prior;
        return Result;
    }
    Cue Breaker() {
        const auto Prior=Master.Mode;
        Master.Mode=Control::Free;
        const auto Result=Master.Disconnect();
        Master.Mode=Prior;
        return Result;
    }
    Cue Step(double Dt,int Direction,bool Blocked,bool Staffed) {
        if(!Staffed)Master.Mode=Control::Free;
        return Master.Tick(Dt,Direction,Direction,Blocked);
    }
};
}

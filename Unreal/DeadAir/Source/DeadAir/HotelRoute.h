#pragma once
#include <algorithm>
#include <cmath>

// Time is simulation time. Switches are edge-triggered. The two doors of
// a car never open together and the car cannot descend across a threshold.
namespace DAHotel {
enum class Device { None,Ledger,CaseA,CaseB,CaseC,Service,Table,Piano,SideLamp,
                    PanelL,PanelR,Bypass,Bait,Fan,Receiver };
enum class Result { None,Slip,WrongRoom,Delivered,Lie,NeedSlip,NeedCase,Moth,Blackout,Light,
                    Key,UseKey,StandClear,Ride,FalseStop,Divert,Lure,Steam,Draught,End };
enum class Lift { Waiting, Closing, Moving, Docked };
struct State {
    int Guest=0,Express=0,Car=-1;
    // The two cars share a dispatch circuit. Occupied cars can travel
    // together, but their rear gates always open on different floors.
    int Cabins=0;
    bool Signed=false,Delivered=false,Called=false,Overhead=true,Side=false,Key=false;
    bool Diverted=false,Fan=false,Finished=false;
    Lift Phase=Lift::Waiting;
    double Clock=0.,Signal=0.,Slide=0.,Sealed=0.,Depth=0.,Back=0.,Drive=0.;
    double Lure=0.,Pressure=1.,Shutter=0.,Alarm=0.,Scare=0.,Latch=0.;
    int Checked=-1;
    bool Wrong() const {return Car>=0 && Car!=Express;}
    bool Down() const {return Phase==Lift::Docked;}
    bool Carries(int Index) const {return Index>=0 && Index<2 && (Index==Car || (Cabins&(1<<Index)));}
    double Z(int Index) const {return Carries(Index)?-(Index==Express?620.:300.)*Depth:0.;}
    double Z() const {return Z(Car);}
    double Door(int Index) const {
        if (!Key) return 0.;
        const double At=Index==Express?1.6:0.;
        const double Open=std::clamp((Signal-At)*1.3,0.,1.);
        return Carries(Index) ? std::max(0.,Open-Sealed):Open;
    }
    bool PipeOn() const {return !Fan && std::fmod(Drive,7.5)<4.2;}
    bool Hot(double Y) const {return PipeOn() && (Diverted ? Y>0 : Y<0);}
    bool CanSpin() const {return Diverted && Pressure<.24;}
    bool WingAway() const {return Slide>.50;}
    Result Use(Device D,bool Inside=false,int Boarded=0) {
        if (Finished) return Result::None;
        switch (D) {
        case Device::Ledger:Signed=true;return Result::Slip;
        case Device::Service:Called=true;Scare=4.;return Result::Lie;
        case Device::CaseA: case Device::CaseB: case Device::CaseC:
            if (!Signed) return Result::NeedSlip;
            Checked=int(D)-int(Device::CaseA);
            Latch=.46;
            if (Checked!=Guest) {Scare=4.;return Result::WrongRoom;}
            Delivered=true;return Result::Delivered;
        case Device::Piano:Overhead=!Overhead;return Overhead?Result::Light:Result::Blackout;
        case Device::SideLamp:Side=!Side;return Side?Result::Light:Result::Blackout;
        case Device::Table:
            if (Key) return Result::None;
            if (!Delivered) return Result::NeedCase;
            if (!WingAway()) return Result::Moth;
            Key=true;return Result::Key;
        case Device::PanelL: case Device::PanelR: {
            const int Index=int(D)-int(Device::PanelL);
            if (!Key) return Result::UseKey;
            if (Phase!=Lift::Waiting) return Result::None;
            if (!Inside || Door(Index)<1.) return Result::StandClear;
            if(Boarded && (!(Boarded&(1<<Index)) || (Door(1-Index)<1. && (Boarded&(1<<(1-Index))))))
                return Result::StandClear;
            Car=Index;Cabins=Boarded|(1<<Index);Phase=Lift::Closing;
            return Wrong()?Result::FalseStop:Result::Ride;
        }
        case Device::Bypass:
            if (!Down() || Fan) return Result::None;
            Diverted=!Diverted;return Result::Divert;
        case Device::Bait:
            if (!Down()) return Result::None;
            Lure=14.;return Result::Lure;
        case Device::Fan:
            if (!Down() || Fan) return Result::None;
            if (!CanSpin()) {Alarm=5.;return Result::Steam;}
            Fan=true;Alarm=0.;return Result::Draught;
        case Device::Receiver:
            if (!Fan || Shutter<1.)return Result::None;
            Finished=true;return Result::End;
        default:return Result::None;
        }
    }
    // A caller who changes their mind can still step back out while the
    // doors are closing. On the way down the shaft is closed at both ends.
    void Tick(double Dt,bool Inside=true,bool BeamOnShade=false) {
        if (Finished || !(Dt>0.))return;
        Clock+=Dt;
        Latch=std::max(0.,Latch-Dt);
        Scare=std::max(0.,Scare-Dt);
        const bool Beacon=Side || BeamOnShade;
        if (!Overhead && Beacon && Scare<=0.) Slide=std::min(1.,Slide+Dt*.30);
        else Slide=std::max(0.,Slide-Dt*.42);
        if (Key) Signal+=Dt;
        if (Phase==Lift::Closing && !Inside) {
            Phase=Lift::Waiting;Car=-1;Cabins=0;Sealed=0.;
        }
        if (Phase==Lift::Closing) {
            Sealed=std::min(1.,Sealed+Dt*1.5);
            if (Sealed>=1.)Phase=Lift::Moving;
        } else if (Phase==Lift::Moving) {
            Depth=std::min(1.,Depth+Dt*(Carries(Express)?.235:.385));
            if (Depth>=1.)Phase=Lift::Docked;
        } else if (Down()) {
            Back=std::min(1.,Back+Dt*.97);
            Drive+=Dt;
            Lure=std::max(0.,Lure-Dt);
            Alarm=std::max(0.,Alarm-Dt);
            Pressure=std::clamp(Pressure+(Diverted?-Dt*.118:Dt*.16),0.,1.);
            if (Fan)Shutter=std::min(1.,Shutter+Dt*.62);
        }
    }
};

// Contact with the nest, bright light, sprinting and the pressure whistle
// can start a pursuit. The lure cannot erase a close, visible target.
enum class Flight { Watch, Hunt, Search, Feeding, Return };
struct Nest {
    Flight Mode=Flight::Watch;
    double Search=0.;
    bool Hunting() const {return Mode==Flight::Hunt || Mode==Flight::Search;}
    bool Notice(bool Line,bool Front,bool Fast,bool Lamp,bool Low,bool Alarm,double Metres) const {
        if (!Line) return false;
        if (Metres<1.65) return true;
        if (!Front) return false;
        return Metres<(Alarm?15.:Lamp?13.5:Fast?10.8:Hunting()?8.4:Low?2.2:5.4);
    }
    void Tick(double Dt,bool Seen,bool Lure,bool Close,bool AtLast,bool AtHome) {
        if (Seen && (Close || !Lure)) {Mode=Flight::Hunt;Search=0.;}
        else if (Lure) {Mode=Flight::Feeding;Search=0.;}
        else if (Mode==Flight::Hunt && AtLast) {Mode=Flight::Search;Search=4.2;}
        else if (Mode==Flight::Search) {
            Search=std::max(0.,Search-Dt);
            if (Search<=0.) Mode=Flight::Return;
        } else if (Mode==Flight::Feeding) Mode=Flight::Return;
        else if (Mode==Flight::Return && AtHome) Mode=Flight::Watch;
    }
};
}

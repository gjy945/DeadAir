#pragma once

#include <algorithm>
#include <cmath>

namespace DAHarvest {
// Distances in metres. In a furrow the trail has the last vibration to
// follow, never a reference to the player's current position.
struct Position {
    double X=0,Y=0;
    double Distance(Position P) const {return std::hypot(P.X-X,P.Y-Y);}
};
enum class Threat { Buried, Following, Strike, Sinking };
struct Furrow {
    static constexpr double Hearing=52.;
    Position At,Last;
    Threat Mode=Threat::Buried;
    double Memory=0,Warning=0,Cooldown=0;
    void Listen(Position Source) {
        if (Mode==Threat::Strike || Mode==Threat::Sinking || Source.Distance(At)>Hearing) return;
        Memory=5.;
        Last=Source;
        Mode=Threat::Following;
    }
    // Resolve one wave per simulation step. A strike can catch multiple
    // people but never someone standing on the firm wheel tracks.
    bool Reaches(Position Player,bool OnSoil)const { return OnSoil && At.Distance(Player)<1.85; }
    bool Tick(double Dt,Position Player,bool OnSoil,bool Running) {
        if(Dt>0 && Running && OnSoil)Listen(Player);
        return Advance(Dt) && Reaches(Player,OnSoil);
    }
    bool Advance(double Dt) {
        if (!(Dt>0)) return false;
        if (Mode==Threat::Sinking) {
            Cooldown-=Dt;
            if (Cooldown<=0) Mode=Threat::Buried;
            return false;
        }
        if (Mode==Threat::Following) {
            const double Range=At.Distance(Last);
            if (Range>0) {
                const double Step=std::min(1.,6.4*Dt/Range);
                At.X+=Step*(Last.X-At.X);
                At.Y+=Step*(Last.Y-At.Y);
            }
            Memory-=Dt;
            if (At.Distance(Last)<.55) {
                Mode=Threat::Strike;
                Warning=1.12;
            } else if (Memory<=0) Mode=Threat::Buried;
        } else if (Mode==Threat::Strike) {
            Warning-=Dt;
            if (Warning<=0) {
                Mode=Threat::Sinking;
                Cooldown=2.8;
                return true;
            }
        }
        return false;
    }
};

enum class Device { None, Store, Belt, Vane, Brake, West, East, Film, Dry, Projector, Screen, TapeA, TapeB, TapeC };
enum class Event { None, Locked, Open, Close, Belt, NeedBelt, Aligned, Crosswind, Start, Backflow,
                   Draining, Empty, Carry, Gust, Hang, Dry, WrongTrack, Synced, Playing, Done, Spill, Spent };
struct Route {
    int Wind=1,Head=0,Low=0,Track=0;
    bool Sync=false;
    double Drying=0;
    bool Door=false,HasBelt=false,Pumping=false,Draining=false,Carry=false,Dry=false,Playing=false,Finished=false;
    double Time=0,Store=0,Drain=0,Doors=0,Pressure=0,Spin=0,Screen=0;
    // The spare channel only carries one head of water. A pressure
    // pulse reaches the pond after the player has left the release.
    static constexpr double Charge=4.8,Delay=.72;
    static constexpr Position Pond{56.7,20.68};
    bool Released=false;
    double Flush=0;
    bool Rushing() const {return Released && Flush>0 && Flush<=Charge-Delay;}
    // Five high bits of the existing field word. Code zero is unused,
    // one is exhausted. Never round a live pulse to either of those.
    unsigned Relief() const {
        return !Released?0:Flush<=0?1:1+unsigned(std::clamp(std::ceil(Flush*30./Charge),1.,30.));
    }
    void ReadRelief(unsigned Code) {
        Released=Code!=0;
        Flush=Code>1?(Code-1)*Charge/30.:0.;
    }
    void Listen(Furrow& Wave,const Position* Foot) const {
        // The water is louder than a runner, but cannot cancel a strike
        // once the grass has parted. Out-of-range sound does not mask footsteps.
        if(Rushing() && Pond.Distance(Wave.At)<=Furrow::Hearing)Wave.Listen(Pond);
        else if(Foot)Wave.Listen(*Foot);
    }
    double Gust() const {return .54+.31*std::sin(.42*Time)+.15*std::sin(.76*Time+1.);}
    bool Aligned() const {return Head==Wind;}
    Event Use(Device D) {
        if (Finished || D==Device::None) return Event::None;
        switch (D) {
        case Device::Store:
            Door=!Door; return Door?Event::Open:Event::Close;
        case Device::Belt:
            if (Store<.93) return Event::Locked;
            if (HasBelt) return Event::None;
            HasBelt=true;return Event::Belt;
        case Device::Vane:
            if (Pumping) return Event::None;
            Head=(Head+1)%4;
            return Aligned()?Event::Aligned:Event::Crosswind;
        case Device::Brake:
            if (!HasBelt) return Event::NeedBelt;
            if (!Aligned()) return Event::Crosswind;
            if (Pumping) return Event::None;
            Pumping=true;return Event::Start;
        case Device::West: case Device::East:
            if (!Pumping) return Event::Locked;
            if (Draining) {
                if ((D==Device::East)==bool(Low)) return Event::None;
                if (Released) return Event::Spent;
                Released=true;
                Flush=Charge;
                Pressure=0;
                return Event::Spill;
            }
            if ((D==Device::East)!=bool(Low)) {Pressure=4.;return Event::Backflow;}
            Draining=true;return Event::Draining;
        case Device::Film:
            if (Doors<1) return Event::Locked;
            if (Carry) return Event::None;
            Carry=true;return Event::Carry;
        case Device::Dry:
            if (!Carry) return Event::Locked;
            if (Dry || Drying>0) return Event::None;
            if (Gust()>.68) return Event::Gust;
            Drying=5.5;return Event::Hang;
        case Device::TapeA: case Device::TapeB: case Device::TapeC:
            if (!Dry && Drying<=0) return Event::Locked;
            if (Sync) return Event::None;
            if (static_cast<int>(D)-static_cast<int>(Device::TapeA)!=Track) return Event::WrongTrack;
            Sync=true;return Event::Synced;
        case Device::Projector:
            if (!Dry || !Sync) return Event::Locked;
            if (Playing) return Event::None;
            Playing=true;return Event::Playing;
        case Device::Screen:
            if (Screen<1.) return Event::Locked;
            Finished=true;return Event::Done;
        default: return Event::None;
        }
    }
    Event Tick(double Dt,bool Obstructed=false) {
        if (!(Dt>0) || Finished) return Event::None;
        Time+=Dt;
        if (!Obstructed) Store=Door?std::min(1.,Store+Dt*1.75):std::max(0.,Store-Dt*1.75);
        Pressure=std::max(0.,Pressure-Dt);
        Flush=std::max(0.,Flush-Dt);
        if (Pumping) Spin=std::fmod(Spin+Dt*(36+174*Gust()),360.);
        if (Drying>0) {
            Drying=std::max(0.,Drying-Dt);
            if (Drying==0) {Dry=true;return Event::Dry;}
        }
        if (Playing) Screen=std::min(1.,Screen+Dt*.67);
        if (Draining) {
            Drain=std::min(1.,Drain+Dt*(.09+.11*Gust()));
            if (Drain>=.74 && Doors<1.) {
                Doors=std::min(1.,Doors+Dt*.56);
                if (Doors>=1.) return Event::Empty;
            }
        }
        return Event::None;
    }
};
}

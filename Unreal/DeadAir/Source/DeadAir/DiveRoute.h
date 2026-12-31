#pragma once
#include <algorithm>
#include <cmath>

// Level 7. Metres and seconds, independent of frame rate and renderer.
namespace DADive {
enum class Stage { Flat, Descending, Ocean, Ascending };
enum class Result { None, Rig, Unlatch, Slip, Down, Up, Water, Inside, Barbed, Ring, Repel, Quiet, Snag,
                    Freed, Refill, Empty, Hook, LineShort, Cast, Strike, Miss, Low, Drown, Taken, Escape };
struct Descent {
    Stage Where=Stage::Flat;
    bool Tied=false,Open=false,Spear=false,Loose=false,Clear=false,Charged=false;
    bool Aiming=false,Set=false,Torn=false,Done=false,Warn=false;
    double Time=0.,Fall=0.,Slide=0.,Breath=96.,Echo=0.,Tar=0.,Grace=0.,Lure=0.,Winded=0.;
    double Track=0.,Gleam=0.,Bite=0.,Cold=0.;
    bool Moving() const {return Where==Stage::Descending || Where==Stage::Ascending;}
    bool Swimming() const {return Where==Stage::Ocean;}
    bool Ready() const {return Open && Fall>=1.65;}
    double Tilt() const {
        if (!Moving())return Where==Stage::Flat?1.:0.;
        const double T=Slide*Slide*(3.-2.*Slide);
        return Where==Stage::Ascending?T:1.-T;
    }
    Result Tie() {
        if (Where!=Stage::Flat || Tied)return Result::None;
        Tied=true;return Result::Rig;
    }
    Result Door() {
        if (Where!=Stage::Flat || Open)return Result::None;
        if (!Tied)return Result::Slip;
        Open=true;return Result::Unlatch;
    }
    Result Rope() {
        if (!Ready() || Moving())return Result::None;
        Slide=0.;
        Where=Swimming()?Stage::Ascending:Stage::Descending;
        return Where==Stage::Ascending?Result::Up:Result::Down;
    }
    Result Salvage() {
        if (!Swimming() || Spear || Clear)return Result::None;
        Spear=true;return Result::Barbed;
    }
    Result Sound() {
        if (!Swimming() || Echo>0.)return Result::None;
        Loose=true;Track=0.;Echo=16.;return Result::Ring;
    }
    bool CanStrike(double Range,double Dot) const {
        return Swimming() && Spear && Track>0. && Echo<=0. && Breath>12. && Range<8.5 && Dot>.54;
    }
    Result Strike(double Range,double Dot) {
        if (!CanStrike(Range,Dot))return Result::None;
        // Vent once against the spear. This travels through water but
        // cannot shake the mooring loose like a blow on the buoy itself.
        Breath-=8.;Echo=6.3;Bite=Track=0.;Tar=Range<4.?2.6:0.;
        return Result::Repel;
    }
    Result Winch() {
        if (!Swimming() || Clear)return Result::None;
        if (!Loose && !Spear)return Result::Snag;
        Clear=true;return Loose?Result::Freed:Result::Quiet;
    }
    Result Bottle() {
        if (!Swimming() || Winded>0.)return Result::None;
        Charged=true;Breath=96.;Winded=12.;Warn=false;return Result::Refill;
    }
    Result Project() {
        if (!Swimming() || Set || Aiming || Torn)return Result::None;
        if (!Clear)return Result::Empty;
        Aiming=true;return Result::Hook;
    }
    Result Throw(bool Away) {
        if (!Aiming)return Result::None;
        Aiming=false;
        if (!Away)return Result::LineShort;
        Set=true;Lure=19.;return Result::Cast;
    }
    Result Break() {
        if (!Set)return Result::None;
        Set=false;Torn=true;Gleam=0.;Cold=14.;return Result::Strike;
    }
    Result Leave() {
        if (!Swimming() || !Torn || Done)return Result::None;
        Done=true;return Result::Escape;
    }
    void Restart() {
        // The chamber can refill again. Never rewind the severed net, drop
        // the spear, or respawn a player in the flare they just fired.
        Where=Stage::Ocean;Breath=96.;Grace=7.;Track=Gleam=Bite=Tar=Winded=Lure=0.;
        Warn=Aiming=Set=false;Cold=Torn?12.:0.;
    }
    // The lead controller owns the water and both hunters, even if its
    // own diver has died. Do not advance these timers once per team member.
    void ReadSea(const Descent& Sea) {
        Tied=Sea.Tied;Open=Sea.Open;Clear=Sea.Clear;Loose=Sea.Loose;
        Torn=Sea.Torn;Set=Sea.Set;Done=Sea.Done;Fall=Sea.Fall;Time=Sea.Time;
        Lure=Sea.Lure;Echo=Sea.Echo;Cold=Sea.Cold;Track=Sea.Track;Gleam=Sea.Gleam;
    }
    bool CanGive()const {return Swimming() && !Aiming && !Done && Breath>=51.;}
    bool NeedsAir()const {return Swimming() && !Done && Breath>0. && Breath<=23.;}
    bool Equalize(Descent& Friend) {
        if(!CanGive() || !Friend.NeedsAir())return false;
        const double Amount=(Breath-Friend.Breath)*.5;
        Breath-=Amount;Friend.Breath+=Amount;
        Friend.Warn=false;
        return true;
    }
    Result SeaStep(double Dt) {
        Time+=Dt;
        for(double* Timer:{&Echo,&Track,&Gleam,&Cold})*Timer=std::max(0.,*Timer-Dt);
        if(Open)Fall+=Dt;
        if(Set && (Lure-=Dt)<=0.) {Set=false;return Result::Miss;}
        return Result::None;
    }
    Result DiverStep(double Dt,double Z,bool Boost) {
        for(double* Timer:{&Tar,&Grace,&Winded})*Timer=std::max(0.,*Timer-Dt);
        if (Moving()) {
            Slide=std::min(1.,Slide+Dt/2.36);
            if (Slide>=1.) {
                Where=Where==Stage::Ascending?Stage::Flat:Stage::Ocean;
                return Swimming()?Result::Water:Result::Inside;
            }
        }
        if (!Swimming() || Done)return Result::None;
        if (Z>=-.18) {
            Breath=std::min(96.,Breath+Dt*12.);
            Warn=Breath<23.;
        } else {
            Breath=std::max(0.,Breath-Dt*(Boost?1.68:1.)*(Z< -42.?1.21:1.));
            if (Breath<=0.)return Result::Drown;
            if (Breath<=23. && !Warn){Warn=true;return Result::Low;}
        }
        return Result::None;
    }
    Result Step(double Dt,double Z,bool Boost) {
        const Result Shared=SeaStep(Dt);
        const Result Body=DiverStep(Dt,Z,Boost);
        return Body==Result::None?Shared:Body;
    }
    bool Hears(double Range,bool Sprint,bool MovingInWater,double Z) const {
        return Swimming() && !Grace && !Echo && Z<.85 && Z> -32. &&
               Range<(Sprint?33.:MovingInWater?10.:2.3);
    }
    bool Sees(double Range,bool On,double Z) const {
        return Swimming() && !Grace && !Cold && !Set && Z< -36. && On && Range<39.;
    }
    Result Contact(double Dt,double Distance,bool Closing,bool Deep) {
        if (!Swimming() || Grace || !Closing || (Deep?(Cold>0. || Set):(Echo>0.))) {
            Bite=0.;return Result::None;
        }
        if (Distance<(Deep?2.3:1.44))Bite+=Dt;
        else Bite=std::max(0.,Bite-2.*Dt);
        if (Bite>(Deep?.49:.64))return Result::Taken;
        return Result::None;
    }
};
}

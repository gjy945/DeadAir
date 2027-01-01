#pragma once
#include <algorithm>
#include <cmath>

// Soundings, distances and launch controls use metres. Only the actor boundary uses cm.
namespace DAStrand {
constexpr double Pi=3.141592653589793, Rad=Pi/180.;
inline double Wrap(double A) {return std::remainder(A,360.);}
inline double Clamp(double A) {return std::clamp(A,0.,1.);}
inline double Ease(double A) {A=Clamp(A);return A*A*(3.-2.*A);}
struct Reef {double X,Y,Radius,Height;};
constexpr Reef Rocks[]={
#define SHOAL(X,Y,R,H) {X,Y,R,H},
#include "Soundings.inl"
#undef SHOAL
};
// The two yellow drums mark the edges of one shoal, not the fairway.
// The old deep channel, on the shore side of the port drum, is still open.
constexpr double BankX=111.5,BankY=108.,BankTop=-.36;
constexpr double SweepSeconds=4.5;
enum class Action {Mirror,Stand,Shutter,LeftLine,RightLine,Brake,Radio,Clutch,Boat,Call};
enum class Result {None,Kit,NoKit,Sighting,Miss,Answered,Already,Slack,Free,Hauling,Spanned,SignalFirst,
    RadioContact,SetBrake,RunDrum,BrakeSlip,Launch,Fast,Board,Rock,Fix,Beacon,Moored,Grounded,Push};
enum class Mode {Walk,Scope,Pilot};
struct Passage {
    Mode Current=Mode::Walk;
    double Time=0.,Offset=0.,ContactTime=-100.,FreedAt=-100.,Raise=0.;
    double Needle=-99.,Mark=34.,Tension=0.,Slip=0.,LastCall=-9.;
    double X=79.,Y=3.82,Heading=90.,Speed=0.,Rudder=0.,Distance=0.,Flash=0.,Knock=0.;
    int Loaded=0,Strikes=0;
    bool Lens=false,Contact=false,Rescue=false,Hoist=false,Spinning=false,Cast=false,Done=false;
    double Scull=0.;
    bool Dragging=false;
    bool Pilot()const{return Current==Mode::Pilot;}
    bool Aiming()const{return Current==Mode::Scope;}
    double Level()const {return .115+.676*std::sin((Time+Offset)*2.*Pi/56.);}
    double Surface(double A,double B)const {
        const double T=Time;
        return Level()+.18*std::sin(.116*A+.57*B+1.071*T)+.11*std::sin(-.392*A+.257*B+.92*T)
              +.054*std::sin(.33*A+1.376*B+1.602*T);
    }
    double Shelf()const {
        if(!Pilot() || std::abs(X-BankX)>=9. || std::abs(Y-BankY)>=6.)return 0.;
        return 1.-Ease((std::hypot((X-BankX)/9.,(Y-BankY)/6.)-.47)/.53);
    }
    double Drag()const {
        return Shelf()*(1.-Ease((Level()+.26)/.38));
    }
    double Waterline(double Water)const {
        return std::max(Water,BankTop+.39-1.33*(1.-Shelf()));
    }
    bool CanPush()const{return !Done && Scull<=0. && Drag()>.18;}
    unsigned StrokeFrame()const{return unsigned(std::clamp(std::lround(Scull/.15),0L,30L));}
    void ReadStroke(unsigned Sample,double Age) {
        Scull=std::clamp(.15*Sample-Age,0.,SweepSeconds);
    }
    bool Rising()const {return std::cos((Time+Offset)*2.*Pi/56.)>0.;}
    double Haze()const {return Pilot()?Ease((Y-136.)/133.):0.;}
    bool AtPier()const {return Pilot() && std::hypot(X-148.,Y-305.)<22.;}
    double Range()const {return std::hypot(X-148.,Y-305.);}
    // A radio bearing is relative to the bow, independent of free look.
    // It never steers for the player or suggests sailing through a rock.
    double TowerBearing()const{return Wrap(std::atan2(305.-Y,148.-X)/Rad-Heading);}
    bool ReefAhead()const {
        const double U=std::cos(Heading*Rad),V=std::sin(Heading*Rad);
        for(auto Stone:Rocks) {
            const double Dx=Stone.X-X,Dy=Stone.Y-Y;
            const double Ahead=Dx*U+Dy*V;
            if(Ahead<=0. || Ahead>Stone.Radius+19.)continue;
            if(std::abs(Dx*V-Dy*U)<Stone.Radius+1.65)return true;
        }
        return false;
    }
    double AimError(double Bearing,double Elevation)const {
        return std::hypot(Wrap(Bearing-68.),Wrap(Elevation-6.15));
    }
    static double DialAt(double Phase){return -102.*std::cos(Phase*2.*Pi/7.2);}
    bool Matched()const{return std::abs(Needle-Mark)<15.;}
    // One wire step can put a just-braked needle on the wrong side of a notch.
    // Preserve the host's lock without widening the actual input window.
    unsigned WireSample(unsigned Sample)const {
        const double Phase=7.2*Sample/65535.;
        if(!Cast || std::abs(DialAt(Phase)-Mark)<15.)return Sample;
        const int Adjacent=int(Sample)+(Tension<Phase?-1:1);
        if(Adjacent<0 || Adjacent>65535)return Sample;
        return std::abs(DialAt(7.2*Adjacent/65535.)-Mark)<15.?unsigned(Adjacent):Sample;
    }
    Result Interact(Action A,double Bearing=0.,double Elevation=0.) {
        return Operate(A,Current,Bearing,Elevation);
    }
    Result Operate(Action A,Mode& View,double Bearing=0.,double Elevation=0.) {
        using R=Result;
        if(Done)return R::None;
        if(Pilot()) {
            if(A!=Action::Call)return R::None;
            if(AtPier()){Done=true;return R::Moored;}
            if(CanPush()) {
                Scull=SweepSeconds;
                LastCall=Time;
                return R::Push;
            }
            if(Time-LastCall<2.)return R::None;
            LastCall=Time;
            return R::Fix;
        }
        if(View==Mode::Scope) {
            if(A!=Action::Shutter)return R::None;
            Flash=.21;
            if(AimError(Bearing,Elevation)>2.75)return R::Miss;
            View=Mode::Walk;
            Contact=true;ContactTime=Time;
            return R::Answered;
        }
        switch(A) {
        case Action::Mirror:
            if(Lens)return R::None;
            Lens=true;return R::Kit;
        case Action::Stand:
            if(Contact)return R::Already;
            if(!Lens)return R::NoKit;
            View=Mode::Scope;return R::Sighting;
        case Action::LeftLine:case Action::RightLine:
            if(Rescue)return R::None;
            if((A==Action::RightLine?1:0)!=Loaded)return R::Slack;
            Rescue=true;FreedAt=Time;return R::Free;
        case Action::Brake:
            if(Hoist)return R::None;
            Hoist=true;return R::Hauling;
        case Action::Radio:
            if(!Contact) {
                // A second route for someone who missed the mirror. The rescued
                // turtle leads the crew to a surface marker beside the net.
                if(!Rescue)return R::SignalFirst;
                Contact=true;ContactTime=Time;
            }
            return R::RadioContact;
        case Action::Clutch:
            if(!Contact)return R::SignalFirst;
            if(Cast)return R::Fast;
            if(!Spinning){Spinning=true;return R::RunDrum;}
            if(!Matched())return R::BrakeSlip;
            Spinning=false;Cast=true;return R::Launch;
        case Action::Boat:
            if(!Cast || Slip<1.)return R::SetBrake;
            Current=Mode::Pilot;return R::Board;
        default:return R::None;
        }
    }
    void LeaveScope(){if(Aiming())Current=Mode::Walk;}
    // Sea and shoal overlap tests are substepped. A glancing hit sheds
    // normal velocity without pulling anyone back to a stored checkpoint.
    bool OnWater(double Dt,double Power,double Helm) {
        const auto Before=std::hypot(X-148.,Y-305.);
        const auto Limit=Before<38.?2.16:4.28;
        double Drive=Power>0.?Limit*Power:1.79*Power;
        // On soft gravel the keel scrapes without a rigid collision. A pole
        // stroke gives way to the helmsman, including a deliberate reverse.
        if(Scull>0.) {
            if(Power==0.)Drive=2.52*Ease(Scull/.61);
        } else if(Power>0.)Drive*=1.-.89*Drag();
        Speed+=(Drive-Speed)*(1.-std::exp(-Dt*(Power==0.?1.18:1.8)));
        Rudder+=(Helm-Rudder)*(1.-std::exp(-Dt*6.9));
        // The stern must clear the two piers before the rudder can swing it.
        const double Clearance=Ease((Y-6.7)/1.9);
        Heading=Wrap(Heading+Clearance*Rudder*Dt*(32.+std::min(19.,std::abs(Speed)*5.)));
        const double Flow=std::sin(.057*Y+.18*Time)*.395*Clamp(std::abs(Speed));
        double A=X+(std::cos(Heading*Rad)*Speed+Flow)*Dt;
        double B=Y+std::sin(Heading*Rad)*Speed*Dt;
        bool Hit=false;
        auto Deflect=[&](double U,double V,double R){
            const double L=std::hypot(A-U,B-V);
            if(L>=R || L<1.e-8)return;
            A=U+(A-U)*R/L;B=V+(B-V)*R/L;Hit=true;
        };
        for(const auto& Rock:Rocks)Deflect(Rock.X,Rock.Y,Rock.Radius+1.58);
        Deflect(195.,259.,20.);
        Deflect(148.,305.,17.25);
        Deflect(36.,101.,16.);
        // Return current outside the navigable inlet. No teleport or yaw correction.
        A=std::clamp(A,26.,212.);
        B=std::clamp(B,3.82,335.);
        // Project onto the closest side of the inlet. Coming back toward
        // shore beside the pier must never shift the boat across the bay.
        if(B<8. && Y>=8. && std::abs(Wrap(Heading-90.))>5.)B=8.;
        if(B<12.) {
            const double Neck=std::max(0.,std::abs(A-79.)-.37);
            const double Edge=8.+Neck*.25;
            if(Neck>0. && B<Edge) {
                if(Y>=12. || Neck>16.)B=12.;
                else if(Y<8.)A=std::clamp(A,78.63,79.37);
                else {
                    const double Push=(Edge-B)/1.0625;
                    A-=std::copysign(std::min(Neck,Push*.25),A-79.);
                    B=std::min(12.,B+Push);
                }
            }
        }
        Distance+=std::hypot(A-X,B-Y);
        X=A;Y=B;
        if(Hit)Speed*=.63;
        if(Hit && Knock<=0.){Knock=2.3;++Strikes;return true;}
        return false;
    }
    Result Tick(double Dt,double Power=0.,double Helm=0.) {
        Result Out=Result::None;
        if(Done || Dt<=0.)return Out;
        while(Dt>1.e-8) {
            const double Step=std::min(Dt,1./90.);
            Dt-=Step;
            Time+=Step;
            Knock=std::max(0.,Knock-Step);Flash=std::max(0.,Flash-Step);
            if(Hoist && Raise<1.) {
                Raise=Clamp(Raise+Step*.184);
                if(Raise>=1.)Out=Result::Spanned;
            }
            if(Spinning) {
                Tension=std::fmod(Tension+Step,7.2);
                Needle=DialAt(Tension);
            }
            if(Cast && Slip<1.)Slip=Clamp(Slip+Step*.314);
            if(Pilot()) {
                Scull=std::max(0.,Scull-Step);
                if(OnWater(Step,Power,Helm))Out=Result::Rock;
                if(Dragging && (Scull>0. || Drag()<.10))Dragging=false;
                if(!Dragging && CanPush()) {
                    Dragging=true;
                    if(Out==Result::None)Out=Result::Grounded;
                }
            }
        }
        if(Pilot() && AtPier() && Out==Result::None)Out=Result::Beacon;
        return Out;
    }
};
}

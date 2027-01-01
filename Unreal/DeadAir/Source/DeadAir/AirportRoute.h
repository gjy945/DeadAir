#pragma once
#include <algorithm>
#include <cmath>

namespace DAAir {
enum class Phase { Claim, Directory, CheckIn, Ascent, Meeting, Survey, Cross, Endorse, Depart, Tunnel, End };
enum class Device { None, Stub, Case, Lost, Desk, CheckIn, Directory, Brake, Scope, Photo, Press, Reader, Reverse };
struct Action { Device Key=Device::None; int Index=0; };
enum class Result { None, Need, Stub, OtherBag, Empty, Luggage, Manifest, WrongFlight, Pass, Directions,
    WrongWing, Clock, Hold, Observe, Cancel, WrongTail, Rebook, WrongStamp, Stamped, Boarding, Admit,
    Reverse, Dropped, Lost, Call, Missed, Message, Arrived, Dispatch, Screened };
struct Place { double X=0.,Y=0.,Z=0.; };
struct Traveller {Place Feet;bool Low=false;};
struct Load { double X,Y,Yaw; };
constexpr double Cycle=26., Collect=Cycle*10., HalfTrack=600., Bend=120., Rise=500., Run=866.0254;
constexpr double CentreX=670., CentreY=-230., Foot=3000., Top=Foot+Run;
constexpr double Rail=138., XWalk=7270., Speed=121., CrossSpeed=328.;
constexpr double CargoDock=2320., EyeLine=1120., CoverSeconds=4.5;
// The sensor spans 94 cm either side of the beam. The physical case is
// 99.7 cm long. Read its leading edge, not the pivot left behind the handle.
constexpr double SensorHalf=94., CaseHalf=49.85, ReadAt=CargoDock-EyeLine-SensorHalf-CaseHalf;
inline int Number(int i) {return i<3?27:72;}
inline int Sector(int i) {return i?1:-1;}
inline double Deck(double x) {return std::clamp((x-Foot)/Run,0.,1.)*Rise;}
// Constant arc length gives continuous speed and tangent at all four seams.
inline Load Suitcase(int i,double time) {
    constexpr double pi=3.141592653589793, arc=pi*Bend;
    double d=std::fmod(time/Cycle+i/6.,1.)*(4.*HalfTrack+2.*arc);
    if (d<2.*HalfTrack)return {CentreX-Bend,CentreY-HalfTrack+d,90.};
    d-=2.*HalfTrack;
    if (d<arc) {
        const double t=d/Bend;
        return {CentreX-Bend*std::cos(t),CentreY+HalfTrack+Bend*std::sin(t),90.-t*180./pi};
    }
    d-=arc;
    if (d<2.*HalfTrack)return {CentreX+Bend,CentreY+HalfTrack-d,-90.};
    const double t=(d-2.*HalfTrack)/Bend;
    return {CentreX+Bend*std::cos(t),CentreY-HalfTrack-Bend*std::sin(t),-90.-t*180./pi};
}
inline int Escalator(Place p) {
    if (p.X<2780. || p.X>4060. || std::abs(p.Z-Deck(p.X))>31.)return 0;
    return std::abs(p.Y+Rail)<75.?1:std::abs(p.Y-Rail)<75.?-1:0;
}
inline bool OnWalk(Place p) {
    return std::abs(p.X-XWalk)<136. && std::abs(p.Y)<2220. && std::abs(p.Z-Rise)<27.;
}
inline double Pan(int lane,int i,double time) {
    double a=std::fmod(40.*i+Speed*time*lane,1280.);
    return 2760.+(a<0.?a+1280.:a);
}
struct Route {
    Phase Step=Phase::Claim;
    int Bag=0,Row=0,Wing=0,Tail=0,Minute=0,Flights=0,Direction=1;
    bool InLost=false,Viewing=false,Revealed=false;
    double Time=0.,Arm=0.,Countdown=0.,Open=0.,Walk=0.,Seal=0.,Camera=0.;
    double Travel=0.,Cover=0.;
    bool Dispatched=false,Scanned=false;
    void Seed(int bag,int row,int wing,int tail,int minute) {
        Bag=bag%6;Row=row%3;Wing=wing%2;Tail=tail%3;Minute=minute%6;
        Direction=-Sector(Wing);
    }
    int Flight(int i) const {return 300+100*i+(i==Row?Number(Bag):((i+3-Row)%3==1?42:99-Number(Bag)));}
    int Code() const {return (Tail+Row+1)%3;}
    int Dial() const {return int(Arm)%6;}
    bool Lost(int i) const {return i==Bag && InLost;}
    bool Gone(int i) const {return i==Bag && Step>Phase::Claim;}
    bool Slow(Place p) const {return std::abs(p.Y-Sector(Wing)*2130)<114 && std::abs(p.X-4900)<173 && p.Z>465;}
    bool AtScope(Place p) const {return p.Z>465 && std::abs(p.Y-Sector(Wing)*2500)<297 && std::abs(p.X-7914)<291;}
    // The reclaimed case arrives at the head of the correct walkway. Its band
    // and label stay attached, including if it was recovered from lost property.
    bool OnPier(int i) const {return i==Bag && Step>=Phase::Meeting;}
    bool CanDispatch(int i) const {
        return (Step==Phase::Cross || Step==Phase::Endorse) && i==Bag && !Dispatched;
    }
    Load Cargo() const {return {XWalk+99.,Sector(Wing)*(CargoDock-Travel),-90.*Sector(Wing)};}
    bool Sweeping() const {return Cover<=0. && std::fmod(Time,7.)<3.85;}
    bool AdvanceCargo(double dt) {
        Cover=std::max(0.,Cover-dt);
        if (!Dispatched || Travel>=2.*CargoDock)return false;
        const double next=Travel-CrossSpeed*dt*Direction*Sector(Wing);
        Travel=std::clamp(next,0.,2.*CargoDock);
        if (Travel==0. && !Scanned)Dispatched=false;
        // A reversal can recall an unscreened case. Once its label has been
        // read, repeated passes never extend the blue phase.
        if (!Scanned && Travel>=ReadAt) {
            Scanned=true;
            Cover=std::max(0.,CoverSeconds-(next-ReadAt)/CrossSpeed);
            return Cover>0.;
        }
        return false;
    }
    Result Use(Action a,Place p={}) {return Operate(a,p,Viewing);}
    // Lenses belong to individual observers, the timetable is shared.
    Result Operate(Action a,Place p,bool& lens) {
        const int i=a.Index;
        using D=Device;
        using R=Result;
        if (Step==Phase::End)return R::None;
        switch(a.Key) {
        case D::Stub:return R::Stub;
        case D::Case:case D::Lost:
            if (a.Key==D::Case && CanDispatch(i)) {
                Direction=-Sector(Wing);Dispatched=true;
                return R::Dispatch;
            }
            if (Step!=Phase::Claim)return R::None;
            if (a.Key==D::Lost && !InLost)return R::Empty;
            if (a.Key==D::Case && (i!=Bag || InLost))return R::OtherBag;
            Step=Phase::Directory;return R::Luggage;
        case D::Desk:
            if (Step==Phase::Directory)Step=Phase::CheckIn;
            return Step>=Phase::CheckIn?R::Manifest:R::Need;
        case D::CheckIn:
            if (Step!=Phase::CheckIn)return R::Need;
            if (i!=Row)return R::WrongFlight;
            Step=Phase::Ascent;return R::Pass;
        case D::Directory:
            if (Step<Phase::Ascent)return R::Need;
            if (Step==Phase::Ascent && p.Z>465)Step=Phase::Meeting;
            return R::Directions;
        case D::Brake:
            if (Step!=Phase::Meeting)return R::Need;
            if (i!=Wing)return R::WrongWing;
            if (Dial()!=Minute)return R::Clock;
            Step=Phase::Survey;Arm=Minute+.5;return R::Hold;
        case D::Scope:
            if (Step!=Phase::Survey)return R::Need;
            if (i!=Wing)return R::WrongWing;
            if (!AtScope(p))return R::Need;
            lens=!lens;return lens?R::Observe:R::Cancel;
        case D::Photo:
            if (!lens || Step!=Phase::Survey || !AtScope(p))return R::None;
            if (i!=Tail)return R::WrongTail;
            lens=false;Step=Phase::Cross;Direction=-Sector(Wing);return R::Rebook;
        case D::Reverse:
            Direction=-Direction;return R::Reverse;
        case D::Press:
            if (Step!=Phase::Endorse || i<0 || i>=6)return R::Need;
            if (i/3==Wing)return R::WrongWing;
            if (i%3!=Code())return R::WrongStamp;
            Seal=1.;Countdown=1640.;Step=Phase::Depart;return R::Stamped;
        case D::Reader:
            if (Step!=Phase::Depart)return R::Need;
            if (Countdown>1000.) {Countdown=1000.;return R::Boarding;}
            Step=Phase::Tunnel;return R::Admit;
        default:return R::None;
        }
    }
    Result Advance(double dt,Place p,bool low=false) {
        const Traveller solo{p,low};
        const auto result=AdvanceParty(dt,&solo,1);
        if (Viewing && !AtScope(p)) {Viewing=false;return Result::Cancel;}
        return result;
    }
    Result AdvanceParty(double dt,const Traveller* party,int count) {
        using R=Result;
        if (!(dt>0.) || Step==Phase::End)return R::None;
        auto any=[&](auto predicate) {
            for(int i=0;i<count;++i)if(predicate(party[i].Feet,party[i].Low))return true;
            return false;
        };
        Time+=dt;
        Seal=std::max(0.,Seal-dt*1.8);
        Walk=std::fmod(Walk+CrossSpeed*dt*Direction+4440.,4440.);
        Camera=std::max(0.,Camera-dt);
        const bool scanned=AdvanceCargo(dt);
        if (Step==Phase::Claim && !InLost && Time>=Collect) {InLost=true;return R::Lost;}
        if (Step==Phase::Ascent && any([](Place p,bool){return p.Z>470 && p.X>4060.;})) {Step=Phase::Meeting;return R::Directions;}
        if (Step==Phase::Meeting) {
            const bool slow=any([&](Place p,bool){return Slow(p);});
            Arm=std::fmod(Arm+dt*(slow?.38:.87),6.);
        }
        if (Step==Phase::Cross || Step==Phase::Endorse) {
            if (Sweeping() && Camera<=0. && Direction==-Sector(Wing) &&
                any([&](Place p,bool low){return OnWalk(p) && !low && std::abs(p.Y-Sector(Wing)*EyeLine)<SensorHalf;})) {
                Direction=Sector(Wing); Camera=2.4; return R::Dropped;
            }
            if (Step==Phase::Cross && any([](Place p,bool){
                return p.X>6730. && p.X<8240. && p.Z>470. && std::abs(p.Y)<516.;
            })) {
                Step=Phase::Endorse;Revealed=true;return R::Message;
            }
            if (scanned)return R::Screened;
        }
        if (Step==Phase::Depart) {
            const double was=Countdown;
            Countdown-=dt*26.;
            if (Countdown<=0.) {++Flights;Countdown=1180.;return R::Missed;}
            if (was>1000. && Countdown<=1000.)return R::Call;
        }
        if (Step==Phase::Tunnel) {
            Open=std::min(1.,Open+dt*1.38);
            if (Open==1. && any([](Place p,bool){return p.X>10510 && std::abs(p.Y)<207. && p.Z>460 && p.Z<660;})) {
                Step=Phase::End;return R::Arrived;
            }
        }
        return R::None;
    }
};
}

#pragma once
#include <algorithm>
#include <cmath>

// The yellow lines lead north (+Y). Distances in centimetres, time in seconds.
namespace DACity {
enum class Action { None, Arrival, Notice, Punch, Reader, Cord, Bleed, Pump, Cover, Ladder, Crossing };
struct Device { Action Kind=Action::None; int Index=0; };
enum class Result { None, Slip, Study, Bare, Wrong, Stamped, Admit, Inside, Depart, Early, Requested,
    Recover, Flush, Close, Hold, Equal, Full, Lift, Climb, Arrived, Missed, Impact, Waiting, Released };
enum class Journey { Boarding, Closing, Riding, Halted, Docked };

struct Car {
    static constexpr double Cycle=12.6;
    static constexpr double Lanes[4]={-556.,-222.,222.,556.};
    static constexpr double Delay[4]={0.,2.85,6.6,8.75};
    static int Direction(int Lane) {return Lane<2?-1:1;}
    static double Phase(int Lane,double Time) {
        return std::fmod(Time+Delay[Lane],Cycle);
    }
    static double At(int Lane,double T) {
        // The car coasts to a halt beyond the covered portion of the road.
        const double F=std::min(1.,T/10.);
        return Direction(Lane)*(-6900.+13800.*F*(1.32-.32*F));
    }
    static double Y(int Lane,double Time) {return At(Lane,Phase(Lane,Time));}
    // Test the moving player's capsule against the swept footprint, not just
    // the end of a frame. Never join a parked car to its next distant entry.
    static bool Hit(int Lane,double Start,double End,double X0,double Y0,double X1,double Y1) {
        const double P=Phase(Lane,Start),Q=Phase(Lane,End);
        if (Q<P) {
            const double Fraction=(Cycle-P)/(End-Start);
            const double X=X0+(X1-X0)*Fraction,Ypos=Y0+(Y1-Y0)*Fraction;
            return Sweep(X0-Lanes[Lane],Y0-At(Lane,P),X-Lanes[Lane],Ypos-At(Lane,Cycle)) ||
                   Sweep(X-Lanes[Lane],Ypos-At(Lane,0),X1-Lanes[Lane],Y1-At(Lane,Q));
        }
        return Sweep(X0-Lanes[Lane],Y0-At(Lane,P),X1-Lanes[Lane],Y1-At(Lane,Q));
    }
    static bool Sweep(double X0,double Y0,double X1,double Y1) {
        double In=0.,Out=1.;
        auto Slab=[&](double A,double B,double Radius) {
            if (std::abs(B-A)<.00001) return std::abs(A)<=Radius;
            double U=(-Radius-A)/(B-A),V=(Radius-A)/(B-A);
            if (U>V) std::swap(U,V);
            In=std::max(In,U);Out=std::min(Out,V);return In<=Out;
        };
        return Slab(X0,X1,130.) && Slab(Y0,Y1,271.);
    }
};

struct Route {
    static constexpr double Origin=-390.,Destination=8680.,RideSeconds=17.;
    static constexpr double Cross=-820.;
    int Notches=0,Change=0;
    bool Ticket=false,Studied=false,Stamped=false,Board=false,Requested=false;
    bool Running=false,Outlet=false,Equalized=false,Opened=false,Finished=false;
    double Clock=0.,FirstDoor=0.,Door=0.,Ride=0.,Level=.87,Cover=0.;
    double GuideX=-1740.;
    int Leg=0;
    Journey Phase=Journey::Boarding;
    int Terminal(int Row) const {return (Row+Change)%3;}
    int Stop() const {return Terminal(Notches);}
    // The second zebra has a demand button. Brake at each driver's next
    // approach, without rewinding a car already over the stop line.
    static constexpr double Zebra=1450.,Brake=1.2,Rest=2.*Car::Cycle,Period=40.;
    double RequestAt=-100.;
    bool Pending() const {return RequestAt>=0. && Clock-RequestAt<Period;}
    int RequestCode(float Sample) const {
        if (!Pending()) return 0;
        return 1+int(std::round(double(Sample)*100.)-std::round(RequestAt*100.));
    }
    void DecodeRequest(int Code,float Sample) {
        RequestAt=Code?(std::round(double(Sample)*100.)+1.-Code)/100.:-100.;
    }
    static double StopY(int Lane) {return Zebra-Car::Direction(Lane)*647.;}
    double BrakeStart(int Lane) const {
        // Invert Car::At. Constant deceleration consumes half a brake
        // interval of travel. Hold for whole laps to rejoin the old clock.
        const double D=(Car::Direction(Lane)*StopY(Lane)+6900.)/13800.;
        const double StopTime=20.*D/(1.32+std::sqrt(1.7424-1.28*D));
        double Wait=StopTime-Brake*.5-Car::Phase(Lane,RequestAt);
        if(Wait<0.)Wait+=Car::Cycle;
        return RequestAt+Wait;
    }
    double TrafficTime(int Lane,double Now) const {
        if(RequestAt<0. || Now<RequestAt)return Now;
        const double Start=BrakeStart(Lane),Dt=Now-Start;
        if (Dt<=0.) return Now;
        if (Dt<Brake) return Now-.5*Dt*Dt/Brake;
        if (Dt<Rest) return Start+.5*Brake;
        if (Dt<Rest+Brake) return Start+.5*Brake+.5*(Dt-Rest)*(Dt-Rest)/Brake;
        return Now-Rest;
    }
    bool Stopped(double Margin=0.) const {
        if(!Pending())return false;
        for(int I=0;I<4;++I) {
            const double Dt=Clock-BrakeStart(I);
            if(Dt<Brake || Dt>=Rest-Margin)return false;
        }
        return true;
    }
    bool Safe() const {return Stopped(2.);}
    bool WalkSign() const {return Pending()?Safe():std::fmod(Clock,10.4)<4.25;}
    bool Late() const {return Phase==Journey::Halted;}
    bool Inside() const {return Phase==Journey::Closing || Phase==Journey::Riding || Late();}
    double Position() const {
        const double U=Ride/RideSeconds;
        return Origin+(Destination-Origin)*U*U*(3.-2.*U);
    }
    // Each real tank has its own lamp. Only the lit one requests the drain
    // stop. A missed call leaves the passenger beside the emergency release.
    int Tank() const {return (Notches+2*Change)%3;}
    static double TowerY(int I) {return 2050.+2190.*I;}
    bool BesideLight() const {return std::abs(Position()-TowerY(Tank()))<989.;}
    double Band() const {return .26+.095*Stop();}
    bool OnMark() const {return std::abs(Level-Band())<=.063;}
    Result Touch(Device D,bool OnBus=false) {
        if (Finished) return Result::None;
        switch(D.Kind) {
        case Action::Crossing:
            if (!Ticket || Pending() || Phase!=Journey::Boarding)return Result::None;
            RequestAt=std::floor(Clock*100.)/100.;
            return Result::Waiting;
        case Action::Arrival:
            Ticket=true;return Result::Slip;
        case Action::Notice:
            if (!Ticket) return Result::Bare;
            Studied=true;return Result::Study;
        case Action::Punch:
            if (!Studied) return Result::Bare;
            if (Stamped) return Result::None;
            if (D.Index!=Stop()) return Result::Wrong;
            Stamped=true;return Result::Stamped;
        case Action::Reader:
            if (!Stamped) return Result::Bare;
            if (Board) return Result::None;
            Board=true;return Result::Admit;
        case Action::Cord:
            if (!Board || !OnBus) return Result::Inside;
            if (Phase==Journey::Boarding && Door>=1.) {
                Phase=Journey::Closing;return Result::Depart;
            }
            if (Phase==Journey::Riding && !Requested) {
                if (!BesideLight()) return Result::Early;
                Requested=true;return Result::Requested;
            }
            if (Late()) {
                Phase=Journey::Docked;return Result::Recover;
            }
            break;
        case Action::Bleed:
            if (Phase!=Journey::Docked || Equalized) break;
            Outlet=!Outlet;
            return Outlet?Result::Flush:Result::Close;
        case Action::Pump:
            if (Phase!=Journey::Docked || Equalized) break;
            if (!Running) {Running=true;return Result::Hold;}
            Running=false;
            if (!OnMark()) return Result::Full;
            Equalized=true;return Result::Equal;
        case Action::Cover:
            if (Phase!=Journey::Docked || Opened) break;
            if (!Equalized) return Result::Full;
            Opened=true;return Result::Lift;
        case Action::Ladder:
            if (Cover>=1.) {Finished=true;return Result::Climb;}
            break;
        default:break;
        }
        return Result::None;
    }
    // Look at approaching traffic in both lanes of this carriageway.
    // The island is a separate stopping place, independent of the walk light.
    bool Gap(int StartLane) const {
        for(int Lane=StartLane;Lane<StartLane+2;++Lane) {
            const double Along=(Car::Lanes[Lane]-(StartLane?0.:-1010.))/255.;
            for(double T=std::max(0.,Along-.95);T<Along+1.04;T+=.075)
                if (std::abs(Car::Y(Lane,TrafficTime(Lane,Clock+T))-Cross)<390.) return false;
        }
        return true;
    }
    void Guide(double Dt) {
        if (!Stamped || Leg==5) return;
        if (Leg==1 || Leg==3) {
            if (!Gap(Leg==1?0:2)) return;
            ++Leg;
        }
        const double Goal=Leg==0?-1010.:Leg==2?0.:1280.;
        GuideX=std::min(Goal,GuideX+Dt*(Leg==0?151.:255.));
        if (GuideX==Goal) ++Leg;
    }
    Result Step(double Dt) {
        Clock+=Dt;
        Guide(Dt);
        if (Ticket) FirstDoor=std::min(1.,FirstDoor+Dt/.69);
        if (Running) Level=std::clamp(Level+Dt*(Outlet?-.103:.137),.015,1.);
        if (Opened) Cover=std::min(1.,Cover+Dt/1.22);
        if (Phase==Journey::Closing) {
            const double Left=Dt-Door*.69;
            Door=std::max(0.,Door-Dt/.69);
            if (Left<0.) return Result::None;
            Phase=Journey::Riding;
            Dt=Left;
        }
        if (Phase==Journey::Riding) {
            Ride=std::min(RideSeconds,Ride+Dt);
            if (Ride>=RideSeconds) {
                Phase=Requested?Journey::Docked:Journey::Halted;
                return Requested?Result::Arrived:Result::Missed;
            }
        } else if (Board && (Phase==Journey::Boarding || Phase==Journey::Docked))
            Door=std::min(1.,Door+Dt/.69);
        return Result::None;
    }
};
}

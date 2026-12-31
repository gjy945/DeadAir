#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>

// Distances are metres. Authoring, steering, light placement and impacts use
// one alignment. A character only returns to normal walking in the safe bore.
namespace DAMotor {
constexpr double Pi=3.141592653589793;
constexpr double Last=6552, StopAt=858, PhoneAt=895;
struct Branch { double At; int Side,Station; };
inline constexpr Branch Gates[]={{5892,-1,819},{6168,1,864},{6444,-1,927}};
enum class Risk { Debris, Flood, Wreck, Stalker, Glare };
struct Encounter { double At; Risk Type; int Lane; };
inline constexpr Encounter Beats[]={
    {154,Risk::Debris,-1},{378,Risk::Wreck,0},{512,Risk::Debris,1},
    {748,Risk::Glare,-1},{928,Risk::Wreck,1},{1106,Risk::Flood,0},
    {1234,Risk::Wreck,-1},{1455,Risk::Flood,1},{1558,Risk::Debris,-1},
    {1796,Risk::Flood,0},{1920,Risk::Stalker,1},{2150,Risk::Glare,1},
    {2292,Risk::Flood,-1},{2530,Risk::Debris,0},{2642,Risk::Wreck,0},
    {2762,Risk::Stalker,-1},{2950,Risk::Wreck,1},{3164,Risk::Glare,1},
    {3302,Risk::Debris,1},{3505,Risk::Stalker,0},{3612,Risk::Flood,1},
    {3782,Risk::Wreck,-1},{3930,Risk::Glare,-1},{4070,Risk::Stalker,-1},
    {4305,Risk::Debris,0},{4496,Risk::Wreck,1},{4630,Risk::Flood,0},
    {4773,Risk::Stalker,1},{4900,Risk::Debris,-1},{5060,Risk::Glare,1},
    {5184,Risk::Wreck,0},{5376,Risk::Flood,1},{5512,Risk::Stalker,0},
    {5644,Risk::Debris,1}
};
constexpr int Count=int(sizeof(Beats)/sizeof(Beats[0]));
inline double Saturate(double X){return std::clamp(X,0.,1.);}
inline double Bend(double X) {
    const double Fade=Saturate((5772-X)/530);
    return Fade*Fade*(3-2*Fade)*(21*std::sin(X/145)+5.7*std::sin(X/61));
}
inline double Slope(double X) {return (Bend(X+.1)-Bend(X-.1))*5;}
inline double Bank(double D) {
    const double Low=Saturate((D-940)/214)*Saturate((2430-D)/315);
    const double High=Saturate((D-3310)/204)*Saturate((5450-D)/183);
    return std::max(Low,High)*(.68+.32*std::pow(std::sin(D/112),2.));
}
inline int Gap(double At,int Side) {
    for (int I=0;I<3;++I) if (Side==Gates[I].Side && std::abs(At-Gates[I].At)<15.) return I;
    return -1;
}
struct Frame {double X,Y,Yaw;};
inline Frame Road(double X,double Lateral=0) {
    const double A=std::atan(Slope(X));
    return {X-Lateral*std::sin(A),Bend(X)+Lateral*std::cos(A),A};
}
inline Frame Tunnel(int Exit,double Metres,double Lane=0) {
    const auto& G=Gates[Exit];
    return {G.At-G.Side*Lane,G.Side*Metres,G.Side*Pi*.5};
}
// Three of the five pairs of headlights belong to moving cars. They start
// at the parked meshes, accelerate according to their own clock, and keep
// moving even if the driver brakes. The other two cars remain broken down.
struct Crossing { double Start,Lane,Cruise; };
inline constexpr Crossing Traffic[]={{2150,4,8.2},{3930,-4,10.8},{5060,4,14.2}};
inline int Moving(double At) {
    for(int I=0;I<3;++I)if(At==Traffic[I].Start)return I;
    return -1;
}
struct Oncoming {
    int Id=-1;
    double Time=0,X=0,Slide=0;
    bool Live() const {return Id>=0;}
    double Travel() const {
        return Traffic[Id].Cruise*(Time<2.?Time*Time*.25:Time-1.);
    }
    double D() const {return Traffic[Id].Start-Travel();}
    double Speed() const {return Traffic[Id].Cruise*Saturate(Time*.5);}
    Frame Place() const {
        auto P=Road(D(),X);
        P.Yaw-=std::atan2(Slide,std::max(3.,Speed()));
        return P;
    }
    void Advance(double Dt,double Driver,double Side,bool High) {
        Time+=Dt;
        if(Id!=1)return;
        // The second driver echoes our beam, then steers into it. Dipping
        // early frees the road. At close range the wheels straighten, so
        // a last-second swerve is also viable without toggling the lights.
        const double Gap=D()-Driver;
        const double Target=High?std::clamp(Side,-4.7,4.7):Traffic[Id].Lane;
        const double Desired=Gap>27. && Time>.76?std::clamp((Target-X)*1.93,-3.3,3.3):0.;
        Slide+=std::clamp(Desired-Slide,-Dt*7.2,Dt*7.2);
        X+=Slide*Dt;
    }
};
struct Input { bool Gas=false,Brake=false; double Side=0; };
enum class Event { None, Ignition, Low, High, Wipe, Broken, Water, Laugh, Strike,
                   Shoulder, Warn, Miss, Enter, EngineOut, Walk, Done, HeadOn, Mirror };
struct Drive {
    int Station=1,Next=0,Check=0;
    double D=0,Speed=0,X=0,Lateral=0,Steer=0,Wet=0,Sweep=0,Hit=0;
    double Bore=-1,EnterX=0,Slow=0;
    // Keep the pursuer in world coordinates across a lane change, beam
    // switch and pass. Only a physical approach can reach the windscreen.
    bool Visible=false,FromRear=false,Charging=false;
    double EnemyD=0,EnemyX=0,EnemySpeed=0,Stride=0;
    int AvoidSide=0;
    Oncoming Other;
    bool EchoSeen=false;
    bool Started=false,High=false,Stopped=false,Walking=false,Dead=false,Finished=false;
    bool Inside() const {return Bore>=0;}
    bool Seated() const {return !Walking;}
    double Remaining() const {return Next<Count?Beats[Next].At-D:1e6;}
    int Radio() const {return Gates[Station].Station;}
    int Hour() const {return int(std::clamp(Bore/StopAt,0.,1.)*17.+1e-5);}
    Frame Place() const {
        if (!Inside()) {
            auto Point=Road(D,X);
            Point.Yaw+=std::atan(Lateral/std::max(6.,Speed))*.48;
            return Point;
        }
        const auto& Gate=Gates[Station];
        constexpr double R=8.;
        const double Arc=R*Pi*.5;
        if (Bore>=Arc) return Tunnel(Station,Bore-Arc+R+Gate.Side*EnterX,X);
        const double A=Bore/R;
        return {Gate.At-R+R*std::sin(A),EnterX+Gate.Side*R*(1-std::cos(A)),Gate.Side*A};
    }
    Event Use() {
        if (Dead || Walking) return Event::None;
        if (Stopped) {Walking=true;return Event::Walk;}
        if (!Started) {Started=true;return Event::Ignition;}
        High=!High;
        return High?Event::High:Event::Low;
    }
    Event Wipe() {
        if (!Started || Dead || Walking || Sweep>0) return Event::None;
        Sweep=1;
        return Event::Wipe;
    }
    Event Finish(int Branch) {
        if (!Walking || Finished || Branch!=Station) return Event::None;
        Finished=true;return Event::Done;
    }
    void Restore(int Section) {
        const int Chosen=Station;
        *this=Drive{};
        Station=Chosen;Check=std::clamp(Section,0,4);
        D=Checkpoints[Check];
        while (Next<Count && Beats[Next].At<D) ++Next;
    }
    inline static constexpr double Checkpoints[]={0,997,2420,4150,5728};
    void Spot() {
        if (!Visible && Next<Count && Beats[Next].Type==Risk::Stalker && Remaining()<155) {
            Visible=true;FromRear=false;Charging=false;AvoidSide=0;
            EnemyD=Beats[Next].At;EnemyX=Beats[Next].Lane*4.;EnemySpeed=Stride=0;
        }
    }
    Event Approach(double Dt) {
        Slow=Speed<2.2?Slow+Dt:0.;
        Spot();
        const bool WasCharging=Charging;
        if (!Visible && Slow>.76) {
            Visible=FromRear=true;
            AvoidSide=X>4.?-1:1;
            EnemyD=D-18;EnemyX=X+AvoidSide*1.9;EnemySpeed=Stride=0;
        }
        if (!Visible) return Event::None;
        const double Ahead=EnemyD-D;
        const bool Lit=!FromRear && High && Ahead>0 && Ahead<86;
        Charging=FromRear || Lit || (Slow>.76 && Ahead>0.);
        if (Ahead>0 && !Charging && Ahead<23. && !AvoidSide)
            AvoidSide=std::abs(X)>4.35?(X>0?-1:1):(EnemyX<X?-1:1);
        const double Goal=FromRear?6.5:Charging?-13.2:0.;
        EnemySpeed+=std::clamp(Goal-EnemySpeed,-Dt*26.,Dt*26.);
        EnemyD+=EnemySpeed*Dt;
        // Under dipped beams it sidesteps a passing driver. With the
        // lights up it commits to the lane and the car must evade.
        const double Target=FromRear?X+AvoidSide*1.81:Charging?X:
            AvoidSide?X+AvoidSide*3.2:EnemyX;
        const double LateralStep=std::clamp(std::clamp(Target,-6.6,6.6)-EnemyX,-5.8*Dt,5.8*Dt);
        EnemyX+=LateralStep;
        Stride+=std::hypot(EnemySpeed*Dt,LateralStep)/4.2;
        if (Charging && std::abs(EnemyD-D)<(FromRear?.96:2.73) && std::abs(EnemyX-X)<2.18) {
            Dead=true;return Event::Strike;
        }
        if (EnemyD<D-32) {Visible=Charging=FromRear=false;return Event::None;}
        return !WasCharging && Charging?Event::Laugh:Event::None;
    }
    Event Meet(double Dt) {
        if(!Other.Live() && Next<Count && Remaining()<121) {
            const int I=Moving(Beats[Next].At);
            if(I>=0)Other={I,0.,Traffic[I].Lane,0.};
        }
        if(!Other.Live())return Event::None;
        Other.Advance(Dt,D,X,High);
        const double Gap=Other.D()-D;
        // Both cars have a nose ahead of their pivot. Keep checking the
        // sides after the noses pass, until the rear bumpers clear.
        if(std::abs(Gap)<4.89 && std::abs(X-Other.X)<2.12) {
            Dead=true;
            return Event::HeadOn;
        }
        if(Gap < -4.89 && Next<Count && Moving(Beats[Next].At)==Other.Id)++Next;
        if(Gap < -42.)Other={};
        if(Other.Id==1 && High && !EchoSeen && Gap<94. && Gap>27.) {
            EchoSeen=true;return Event::Mirror;
        }
        return Event::None;
    }
    Event Step(double Dt,Input Keys) {
        if (!Started || Dead || Stopped || !(Dt>0)) return Event::None;
        Hit=std::max(0.,Hit-Dt);
        if (Sweep>0) {
            const double Prev=Sweep;
            Sweep=std::max(0.,Sweep-Dt*1.18);
            if (Prev>.52 && Sweep<=.52) Wet=0;
        }
        Wet=std::max(0.,Wet-Dt*.041);
        const double Target=Keys.Brake?0.:Keys.Gas?18.:12.3;
        Speed+=std::clamp(Target-Speed,-Dt*(Keys.Brake?7.5:3.6),Dt*4.6);
        if (Inside()) {
            // The last lit section cuts the motor. Empty car, no camera cut.
            const double Limit=std::sqrt(std::max(0.,2.*3.7*(StopAt-Bore)));
            Speed=std::min(Speed,Limit);
            Bore+=Speed*Dt;
            if(Bore<Pi*4) {
                Steer+=(Gates[Station].Side*.86-Steer)*std::min(Dt*4.,1.);
            } else {
                // Hand back the wheel after the slip road. The last lights
                // guide the car to a centred, accessible unloading point.
                const double Free=Saturate((Bore-13.)/10.)*Saturate((StopAt-Bore-82.)/29.);
                const double Aim=Free*std::clamp(Keys.Side,-1.,1.)-(1.-Free)*X*.55;
                Steer+=(Aim-Steer)*std::min(7.*Dt,1.);
                Lateral+=(Steer*std::min(4.7,Speed*.55)-Lateral)*std::min(Dt*7.,1.);
                X+=Lateral*Dt;
                if(std::abs(X)>2.47) {
                    X=std::copysign(2.47,X);
                    Lateral=0.;
                }
            }
            if (Bore>=StopAt-.02) {Bore=StopAt;Speed=0;Stopped=true;return Event::EngineOut;}
            return Event::None;
        }
        const double Desired=std::clamp(Keys.Side,-1.,1.);
        Steer+=(Desired-Steer)*std::min(Dt*8.,1.);
        Lateral+=(Steer*std::min(5.6,Speed*.62)-Lateral)*std::min(Dt*(Wet>.42?3.8:6.7),1.);
        X+=Lateral*Dt;
        Event Result=Event::None;
        if (std::abs(X)>5.86) {
            X=std::copysign(5.83,X);Lateral=0;
            if (Hit==0 && Speed>3.) {Speed*=.63; Hit=1.5; Result=Event::Shoulder;}
        }
        const double Prev=D;
        D+=Speed*Dt;
        if (Check<4 && D>=Checkpoints[Check+1]) ++Check;
        // Passing an exit is legal. Turning into a wrong one warns the
        // driver. A missed carrier restarts at the last service bay only.
        for (const auto& Gate:Gates) {
            if (Prev<Gate.At-8 && D>=Gate.At-8 && X*Gate.Side>=3.35) {
                if (Gate.Station==Radio()) {
                    EnterX=X;X=Lateral=0;Bore=D-(Gate.At-8);D=Gate.At-8;Visible=Charging=High=false;
                    return Event::Enter;
                }
                Result=Event::Miss;
            }
        }
        if (D>Gates[Station].At+25) {Dead=true;return Event::Miss;}
        const auto Threat=Approach(Dt);
        if (Threat==Event::Strike) return Threat;
        if (Threat==Event::Laugh) Result=Threat;
        const auto Encountered=Meet(Dt);
        if(Encountered!=Event::None)return Encountered;
        if(Next<Count && Moving(Beats[Next].At)>=0)return Result;
        if (Next<Count && Prev<Beats[Next].At-74 && Remaining()<=74) Result=Event::Warn;
        if (Next>=Count || D<Beats[Next].At-2.3) return Result;
        const auto& Ob=Beats[Next++];
        const double Dist=std::abs(X-4.*Ob.Lane);
        if (Ob.Type==Risk::Flood && Dist<3.0 && Speed>10.5) {
            Wet=1.;Speed*=.67;return Event::Water;
        }
        if ((Ob.Type==Risk::Wreck && Dist<2.36) || (Ob.Type==Risk::Debris && Dist>2.53) ||
            (Ob.Type==Risk::Glare && Dist<2.49)) {
            // Never cross a solid obstruction on a hit. A collision stops
            // the run and restores the most recent safe lay-by.
            Dead=true;
            return Event::Broken;
        }
        return Result;
    }
    Event Tick(double Dt,Input Keys) {
        // Bound each integration so the same gaps and lamps are sampled
        // during fast updates and during a long rendering frame.
        Event Result=Event::None;
        while (Dt>1.e-8 && !Dead && !Stopped) {
            const double Delta=std::min(Dt,1./90.);
            const Event Current=Step(Delta,Keys);
            if (Current!=Event::None) Result=Current;
            Dt-=Delta;
        }
        return Result;
    }
};
}

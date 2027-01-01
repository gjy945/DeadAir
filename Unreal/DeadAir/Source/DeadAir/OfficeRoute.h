#pragma once
#include <algorithm>
#include <cmath>

// The registration, the contact print and the live receiver are physical
// objects in different rooms. Only completed work survives a lost take.
namespace DAOffice {
enum class Station { None, Pane, Cord, Glass, File, Bag, Slot, Shade, Bath, Phone, Spool, Lens, Gate, Door, Test };
struct Action {Station At=Station::None;int Index=0;};
enum class Event {None, Glare, Stamp, Both, Locked, Lower, Print, Empty, Negative, Light, OpenBag, Low, Loaded,
    Cover, Spoil, Image, Rinse, Fix, Static, Live, Start, Miss, Cut, OffAxis, Pass, Unlatch, Slide, Divert};
enum class Stage { Windows, Exposure, Files, Loading, Washing, Switchboard, Tape, Align, Boarding, Passage, End };
struct Operator {double X=0.,Y=0.,Eye=160.;bool Low=false,Lit=false;};
inline double Ease(double t) {
    t=std::clamp(t,0.,1.);
    return t*t*(3.-2.*t);
}
inline double Glide(double a,bool up,double d) {return std::clamp(a+(up?d:-d),0.,1.);}
inline double PortX(int i) {return i%2?4410.:3190.;}
inline double PortY(int i) {return i>=2?480.:-480.;}
struct Visitor {Operator Pose;double* Exposure;};
inline bool Aligned(const Operator& p) {
    // Two stencil halves at (4750,1150,110) and (4800,1172.5,121.67).
    const double back=4750.-p.X;
    return p.Low && back>=60. && back<185. && std::abs(p.Y+back*.45-1150.)<21. &&
           std::abs(p.Eye+back*(28./120.)-110.)<16.;
}
inline bool InStrip(double x,double y) {return x>3650. && x<3940. && y<-1240. && y>-1945.;}
inline bool OnWalk(double x,double y) {return x>5340. && x<7620. && y>-191. && y<51.;}
inline bool Unwatched(double dot,bool visible) {return visible && dot<-.34;}
struct Route {
    Stage Step=Stage::Windows;
    int Dark=0,Stamped=0,File=0,Line=0,Wash=0,Disconnected=0;
    bool Open[4]={},BagOpen=false,Shaded=false,Playing=false;
    double Slat=0.,Cover=0.,Gate=0.,Panel[4]={},Clock=0.,Reel=0.,Alarm=0.,Leak=0.,Broadcast=0.;
    void Seed(int pair,int file,int line) {
        constexpr int pairs[]={3,5,6,9,10,12};
        Dark=pairs[pair%6];File=file%3;Line=line%3;
    }
    bool Black(int i) const {return (Dark&(1<<i))!=0;}
    bool Marked(int i) const {return (Stamped&(1<<i))!=0;}
    // An intermittent cross-connection imitates the call from the print.
    // Use the line already selected for this run. No additional RNG or timer
    // is needed on the remote end, including a player who joins mid-cycle.
    static constexpr double Cycle=3.4;
    int Crossed() const {return (Line+1+((Dark+File)&1))%3;}
    bool OffHook(int i) const {return i<0 || i>=3 || (Disconnected&(1<<i))!=0;}
    int LitPhone(double remaining) const {
        if (Step!=Stage::Switchboard || remaining<=0.)return -1;
        if (remaining>1.97)return Line;
        if (!OffHook(Crossed()) && ((remaining<=1.79 && remaining>1.48) ||
            (remaining<=1.23 && remaining>.88)))return Crossed();
        return -1;
    }
    bool EchoBegins(double from,double to) const {
        return Step==Stage::Switchboard && !OffHook(Crossed()) && from>1.79 && to<=1.79 && to>.88;
    }
    bool Broken() const {return Playing && Reel>=2.6 && Reel<5.4;}
    Event Use(Action a,Operator p={}) {
        using S=Station;
        using E=Event;
        const int i=a.Index;
        if (Step==Stage::End) return E::None;
        switch(a.At) {
        case S::Door:Open[i]=!Open[i];return E::Slide;
        case S::Pane:
            if (Step!=Stage::Windows || Marked(i))return E::None;
            if (!Black(i)) {Alarm=3.;return E::Glare;}
            Stamped|=1<<i;
            return Stamped==Dark?E::Both:E::Stamp;
        case S::Cord:
            if (Step!=Stage::Windows || Dark!=Stamped)return E::Locked;
            Step=Stage::Exposure;return E::Lower;
        case S::Glass:
            if (Step!=Stage::Exposure)return E::Locked;
            Step=Stage::Files;return E::Print;
        case S::File:
            if (Step!=Stage::Files)return E::Locked;
            if (i!=File) {Alarm=2.5;return E::Empty;}
            Step=Stage::Loading;return E::Negative;
        case S::Bag:case S::Slot:
            if (Step!=Stage::Loading)return E::Locked;
            if (p.Lit)return E::Light;
            if (a.At==S::Bag) {BagOpen=true;return E::OpenBag;}
            if (!BagOpen || !p.Low)return E::Low;
            Step=Stage::Washing;return E::Loaded;
        case S::Shade:
            if (Shaded)return E::None;
            Shaded=true;return E::Cover;
        case S::Bath:
            if (Step!=Stage::Washing)return E::Locked;
            if (p.Lit)return E::Light;
            if (i!=(Wash==0?1:Wash==1?0:2)) {Wash=0;Alarm=2.5;return E::Spoil;}
            if (++Wash<3)return Wash==1?E::Image:E::Rinse;
            Step=Stage::Switchboard;return E::Fix;
        case S::Phone:
            if (Step!=Stage::Switchboard)return E::Locked;
            if (OffHook(i))return E::None;
            if (i!=Line) {Disconnected|=1<<i;Alarm=1.9;return E::Static;}
            Step=Stage::Tape;return E::Live;
        case S::Spool:
            if (Step!=Stage::Tape)return E::Locked;
            if (!Playing) {Playing=true;Reel=0.;return E::Start;}
            if (Broken()) {Playing=false;Step=Stage::Align;return E::Cut;}
            Playing=false;return E::Miss;
        case S::Lens:
            if (Step!=Stage::Align)return E::Locked;
            if (!Aligned(p))return E::OffAxis;
            Step=Stage::Boarding;Alarm=4.;return E::Pass;
        case S::Gate:
            if (Step!=Stage::Boarding)return E::Locked;
            Step=Stage::Passage;return E::Unlatch;
        case S::Test:
            if (Broadcast>0.)return E::None;
            Broadcast=14.;return E::Divert;
        default:return E::None;
        }
    }
    bool Advance(double dt,Operator p,int occupied=0) {
        const Visitor Solo{p,&Leak};
        return AdvanceGroup(dt,&Solo,1,occupied)>=0;
    }
    // Each person accumulates exposure independently. A team in the strip
    // together must not run the clock faster or clear another player's timer.
    int AdvanceGroup(double dt,const Visitor* team,int count,int occupied=0) {
        if (Step==Stage::End || !(dt>0.))return -1;
        Clock+=dt;
        if (Playing)Reel=std::fmod(Reel+dt,7.);
        Alarm=std::max(0.,Alarm-dt);
        Broadcast=std::max(0.,Broadcast-dt);
        Slat=Glide(Slat,Step>Stage::Windows,dt*.74);
        Cover=Glide(Cover,Shaded,dt*1.1);
        Gate=Glide(Gate,Step==Stage::Passage,dt*1.25);
        int source=-1;
        for(int j=0;j<count;++j) {
            const auto& p=team[j].Pose;
            for(int i=0;i<4;++i)if(std::abs(p.Y-PortY(i))<86 && std::abs(p.X-PortX(i))<149)occupied|=1<<i;
            const bool exposed=Step==Stage::Washing && Cover<.95 && InStrip(p.X,p.Y) && (!p.Low || p.Lit);
            double& leak=*team[j].Exposure;
            leak=std::clamp(leak+dt*(exposed?1.:-1.85),0.,1.);
            if (leak>=.46 && Alarm<=0.) {Alarm=3.;source=j;}
            if (Gate>=1. && p.X>7925. && std::abs(p.Y)<339.)Step=Stage::End;
        }
        for (int i=0;i<4;++i) {
            if (Panel[i]>0. && (occupied&(1<<i)))Open[i]=true;
            Panel[i]=Glide(Panel[i],Open[i],dt*1.86);
        }
        return source;
    }
    void Retry() {Alarm=Leak=Broadcast=0.;Playing=false;Reel=0.;}
};
}

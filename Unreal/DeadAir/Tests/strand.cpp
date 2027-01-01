#include "../Source/DeadAir/StrandTrial.h"
#include <cassert>
#include <cstdio>
#include <iterator>

using namespace DAStrand;
namespace {
void Check(int rate,int rope,int gate,int phase,bool mirror) {
    Passage s;
    const double dt=1./rate;
    s.Mark=gate*34.;s.Loaded=rope;s.Offset=phase;
    const double start=s.Level();
    assert(s.Interact(Action::Boat)==Result::SetBrake);
    assert(s.Interact(Action::Clutch)==Result::SignalFirst);
    assert(s.Interact(Action::Stand)==Result::NoKit);
    assert(s.Interact(Action::Radio)==Result::SignalFirst);
    if(mirror) {
        assert(s.Interact(Action::Mirror)==Result::Kit);
        assert(s.Interact(Action::Stand)==Result::Sighting);
        assert(s.Interact(Action::Shutter,67.,1.)==Result::Miss && s.Aiming());
        s.LeaveScope();
        assert(s.Interact(Action::Stand)==Result::Sighting);
        assert(s.Interact(Action::Shutter,68.+360.,6.15)==Result::Answered && !s.Aiming());
    }
    assert(s.Interact(rope?Action::LeftLine:Action::RightLine)==Result::Slack && !s.Rescue);
    assert(s.Interact(rope?Action::RightLine:Action::LeftLine)==Result::Free && s.Rescue);
    if(!mirror)assert(s.Interact(Action::Radio)==Result::RadioContact);
    assert(s.Contact && !s.Done);
    assert(s.Interact(Action::Brake)==Result::Hauling);
    int hits=0;
    for(int j=0;j<rate*56;++j) {
        hits+=s.Tick(dt)==Result::Spanned;
        assert(s.Level()>=-.562 && s.Level()<=.792);
        assert(s.Raise>=0 && s.Raise<=1);
    }
    assert(hits==1 && s.Raise==1. && std::abs(s.Level()-start)<1e-6);
    assert(s.Interact(Action::Clutch)==Result::RunDrum);
    s.Tick(dt);
    assert(s.Interact(Action::Clutch)==Result::BrakeSlip);
    for(int i=0;i<rate*4 && !s.Matched();++i)s.Tick(dt);
    assert(s.Interact(Action::Clutch)==Result::Launch);
    assert(s.Interact(Action::Boat)==Result::SetBrake);
    s.Tick(3.26);
    assert(s.Interact(Action::Boat)==Result::Board);
    assert(s.Interact(Action::Call)==Result::Fix && !s.Done);
    auto steer=[&](double X,double Y) {
        for(int i=0;i<rate*34 && std::hypot(X-s.X,Y-s.Y)>2.1;++i) {
            const double err=Wrap(std::atan2(Y-s.Y,X-s.X)/Rad-s.Heading);
            const double x=s.X,y=s.Y;
            s.Tick(dt,std::abs(err)<30?1.:0.,std::clamp(err/15.-s.Rudder*.31,-1.,1.));
            assert(std::hypot(s.X-x,s.Y-y)<=4.7*dt);
        }
        if(std::hypot(X-s.X,Y-s.Y)>2.1 || s.Strikes) {
            std::fprintf(stderr,"Boat at %.1f,%.1f misses %.1f,%.1f (contacts %d, tide %d, rate %d)\n",
                         s.X,s.Y,X,Y,s.Strikes,phase,rate);
            assert(false);
        }
    };
    steer(79,17);steer(72,52);steer(68,70);steer(95,94);steer(96,132);
    steer(94,151);steer(125,176);steer(134,216);steer(126,235);steer(132,258);steer(148,281);steer(148,286);
    assert(s.AtPier() && s.Haze()>.99 && s.Distance>284.);
    assert(s.Interact(Action::Call)==Result::Moored && s.Done);
}
}
int main() {
    for(int v=0;v<=4500;++v) {
        Passage p,q;p.Scull=v*.001;
        q.ReadStroke(p.StrokeFrame(),0.);
        assert(p.StrokeFrame()<=30 && std::abs(p.Scull-q.Scull)<=.075001);
        q.ReadStroke(p.StrokeFrame(),.21);
        assert(q.Scull>=0. && std::abs(q.Scull-std::max(0.,p.Scull-.21))<=.075001);
    }
    int crossings=0;
    for(int rate:{24,30,60,90,144,240})for(int phase:{6,8,10,12}) {
        const double step=1./rate;
        Passage p;p.Current=Mode::Pilot;p.Offset=phase;
        Mode passenger=Mode::Walk;
        int leg=0,strokes=0,scrapes=0;
        double gas=0.,helm=0.;
        while(DAStrandTrial::Drive(p,leg,gas,helm,true) && p.Time<120.) {
            const double x=p.X,y=p.Y;
            if(p.Tick(step,gas,helm)==Result::Grounded)++scrapes;
            assert(std::hypot(p.X-x,p.Y-y)<4.7*step);
            if(p.CanPush()) {
                assert(p.Operate(Action::Call,passenger)==Result::Push);
                assert(p.Scull==SweepSeconds && p.Interact(Action::Call)==Result::None);
                ++strokes;
            }
        }
        assert(strokes==1 && scrapes==1 && p.AtPier() && p.Strikes==0);
        ++crossings;
    }
    for(int rate:{25,60,144}) {
        Passage p;p.Current=Mode::Pilot;p.Time=42.;p.X=BankX;p.Y=BankY;
        auto reverse=p,without=p,high=p;
        high.Time=14.;
        assert(!high.CanPush() && high.Interact(Action::Call)==Result::Fix);
        assert(p.Waterline(p.Level())>=BankTop+.38 && p.CanPush());
        assert(p.Interact(Action::Call)==Result::Push);
        for(int tick=0;tick<rate*4;++tick) {
            p.Tick(1./rate);reverse.Tick(1./rate,-1.);without.Tick(1./rate,1.);high.Tick(1./rate,1.);
        }
        assert(reverse.Y<BankY-6. && p.Y>BankY+7. && without.Y<BankY+2.5 && high.Y>BankY+12.);
        assert(!p.Dragging && !p.Strikes && !reverse.Strikes);
        without.Tick(19.,1.);
        assert(without.Y>BankY+7.);
    }
    std::printf("Shallows: %d low tide passages, 4501 wire values, reverse, free stroke, high water and passive drift.\n",crossings);

    int edges=0, roundedOut=0;
    for(int mark=-68;mark<=68;mark+=34)for(int side:{-1,1})for(bool inward:{false,true}) {
        Passage host;
        host.Contact=host.Spinning=true;
        host.Mark=mark;
        double angle=std::acos(-(mark+side*(15.-1.e-6))/102.);
        host.Tension=7.2*(inward?2.*Pi-angle:angle)/(2.*Pi);
        host.Needle=Passage::DialAt(host.Tension);
        const unsigned raw=unsigned(std::lround(host.Tension/7.2*65535.));
        assert(host.WireSample(raw)==raw);
        assert(host.Interact(Action::Clutch)==Result::Launch);
        const unsigned encoded=host.WireSample(raw);
        if(std::abs(Passage::DialAt(7.2*raw/65535.)-mark)>=15.)++roundedOut;
        Passage guest;
        guest.Mark=mark;
        guest.Needle=Passage::DialAt(7.2*encoded/65535.);
        assert(guest.Matched() && std::abs(guest.Needle-host.Needle)<.010);
        ++edges;
    }
    assert(roundedOut && edges==20);
    std::printf("Capstan: %d brake edges, %d raw rounding misses, all locked after transmission.\n",edges,roundedOut);
    int n=0;
    for(int rate:{15,30,60,144})for(int phase:{0,7,14,21,28,35,42,49})
        for(int line:{0,1})for(int mark=-2;mark<=2;++mark)for(bool mirror:{false,true}) {
            Check(rate,line,mark,phase,mirror);++n;
        }
    for(const auto& r:Rocks) {
        Passage p;p.Current=Mode::Pilot;p.X=r.X;p.Y=r.Y-r.Radius-2.5;
        p.Tick(1.25,1.);
        assert(p.Strikes && std::hypot(p.X-r.X,p.Y-r.Y)>=r.Radius+1.57);
        const double y=p.Y;
        p.Tick(1.,-1.);
        assert(p.Y<y-.62);
    }
    for(int frames:{32,64,180,300,3600}) {
        using namespace DAStrandTrial;
        Passage s;s.Current=Mode::Pilot;s.Time=Start;
        int leg=0,ticks=0;
        double throttle=0.,helm=0.;
        for(int i=1;i<=frames;++i) {
            while(ticks<i*Ticks/frames) {
                assert(Drive(s,leg,throttle,helm));
                s.Tick(Step,throttle,helm);
                ++ticks;
            }
        }
        assert(!Drive(s,leg,throttle,helm) && !s.Strikes && leg==Legs && s.AtPier());
        assert(std::abs(s.Distance*100.-TravelCm)<.05 && s.Haze()>.99);
    }
    Passage shared;
    Mode guest=Mode::Walk;
    assert(shared.Operate(Action::Stand,guest)==Result::NoKit);
    assert(shared.Interact(Action::Mirror)==Result::Kit);
    assert(shared.Operate(Action::Stand,guest)==Result::Sighting);
    assert(guest==Mode::Scope && !shared.Aiming());
    assert(shared.Interact(Action::Brake)==Result::Hauling);
    assert(shared.Operate(Action::Shutter,guest,12.,5.)==Result::Miss);
    assert(!shared.Contact && shared.Hoist && guest==Mode::Scope);
    assert(shared.Operate(Action::Shutter,guest,68.,6.15)==Result::Answered);
    assert(shared.Contact && shared.Current==Mode::Walk && guest==Mode::Walk);
    assert(shared.Interact(Action::Stand)==Result::Already);
    assert(shared.Operate(Action::Clutch,guest)==Result::RunDrum);
    for(int t=0;t<370 && !shared.Matched();++t)shared.Tick(.02);
    assert(shared.Interact(Action::Clutch)==Result::Launch);
    assert(shared.Operate(Action::Boat,guest)==Result::SetBrake);
    shared.Tick(4.);
    assert(shared.Operate(Action::Boat,guest)==Result::Board && shared.Pilot());
    assert(shared.Interact(Action::Call)==Result::Fix);
    assert(shared.Operate(Action::Call,guest)==Result::None);
    Passage port;port.Current=Mode::Pilot;
    port.Tick(2.,0.,1.);
    assert(port.Heading==90. && port.Y==3.82 && port.TowerBearing()<0.);
    port.X=62.;port.Y=22.;
    assert(port.ReefAhead());
    port.Heading=-90.;
    assert(!port.ReefAhead() && std::abs(port.TowerBearing())>145.);
    // Test returning to the beach well outside both harbour walls. A boundary
    // contact may hold the keel offshore, but must not move it to the dock.
    for(double x:{28.,63.,75.,79.,82.,94.,168.,209.})for(double steer:{-1.,0.,1.}) {
        Passage s;s.Current=Mode::Pilot;s.X=x;s.Y=12.2;s.Heading=90.;
        assert(s.Interact(Action::Call)==Result::Fix);
        assert(s.Interact(Action::Call)==Result::None);
        for(int i=0;i<320;++i) {
            const double a=s.X,b=s.Y;
            s.Tick(1./60.,-1.,steer);
            assert(std::hypot(s.X-a,s.Y-b)<2.3/60.);
            assert(s.Y>=3.82);
        }
    }
    std::printf("Strand: %d launches, two signals, tide, hoist, brake, steering and landfall. %zu collision recovery checks.\n",n,std::size(Rocks));
}

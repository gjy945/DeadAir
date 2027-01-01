#include "../Source/DeadAir/CourtRoute.h"
#include <cassert>
#include <cstdio>

using namespace DACourt;
namespace {
void play(int hz,int phone,int hour,int flip,int bits,bool late) {
    Passage p;
    p.Phone=phone;p.Hour=hour;p.Flip=flip;p.Lights=bits;
    const double dt=1./hz;
    auto frame=[&](bool watch=false){return p.Advance(dt,watch,false,false);};
    assert(!p.Done && p.Entry() && p.Picture(false)==Event::None);
    assert(p.Answer(phone)==Event::Before && p.SetClock(hour)==Event::Before && p.Immerse()==Event::Before);
    assert(p.Take()==Event::Camera && p.Take()==Event::None);
    if(late) {
        p.Time=154.999;
        assert(frame()==Event::Missed && !p.Entry() && frame()==Event::None);
    }
    assert(p.Picture(!late)==Event::None);
    assert(p.Picture(late)==(late?Event::Spare:Event::Negative));
    assert(p.Picture(late)==Event::None && p.Image);
    assert(p.Answer((phone+1)%3)==Event::DeadLine && !p.Called);
    assert(p.Answer(phone)==Event::Line && p.Called);
    assert(p.SetClock(-1)==Event::None && p.SetClock(12)==Event::None);
    assert(p.SetClock(1)==Event::WrongTime && !p.Timed);
    assert(p.SetClock(hour)==Event::Clock && p.Timed);
    assert(p.Immerse()==Event::LightLeak && !p.Printed);
    assert(p.Switch(-1)==Event::None && p.Switch(3)==Event::None);
    // Solve with the three physical switches, independent of the solver order.
    int mask=0;
    for(int n=1;n<8;++n)if(((n&1?3:0)^(n&2?7:0)^(n&4?6:0))==bits)mask=n;
    assert(mask);
    for(int i=0;i<3;++i)if(mask&(1<<i))assert(p.Switch(i)==Event::Lamps);
    assert(!p.Lights && p.Immerse()==Event::Develop && p.Printed);
    assert(p.Immerse()==Event::None && p.Switch(1)==Event::None);
    double before[]={p.Drop(0),p.Drop(1),p.Drop(2)};
    p.Mode=View::Compare;
    assert(p.Pick(flip)==Event::None);
    for(int i=0;i<3*hz;++i)assert(frame(true)==Event::None);
    for(int i=0;i<hz/3;++i)assert(frame()==Event::None);
    assert(frame(true)==Event::None && p.Away==0 && !p.Changed);
    int swaps=0;
    for(int i=0;i<hz;++i)swaps+=frame()==Event::Swap;
    assert(swaps==1 && p.Changed);
    for(int i=0;i<3;++i)assert(std::abs(before[i]-p.Drop(i)-(i==flip?.50:0.))<1e-6);
    assert(p.Pick(-1)==Event::None && p.Pick((flip+1)%3)==Event::WrongPane && !p.Solved);
    assert(p.Leave()==Event::None && p.Pick(flip)==Event::Opened && p.Mode==View::Walk);
    assert(p.Leave()==Event::None);
    for(int i=0;i<2*hz;++i)frame();
    assert(p.Leave()==Event::Exit && p.Done && p.Leave()==Event::None);
}
void motion(int hz) {
    const double dt=1./hz;
    Door d;
    d.Push(false);d.Advance(dt,false);
    assert(d.Open && d.Direction==-1 && d.Angle>0.);
    d.Push(true);d.Advance(dt,true);
    assert(d.Open && d.Direction==-1);
    for(int i=0;i<hz;++i)d.Advance(dt,false);
    assert(d.Angle==1.);
    d.Push(false);
    for(int i=0;i<hz;++i)d.Advance(dt,false);
    assert(d.Angle==0.);
    d.Push(true);assert(d.Open && d.Direction==1);
    Passage p;
    Visitor v;
    for(int pass=0;pass<2;++pass) {
        assert(p.Brake()==Event::Wheel);
        for(int i=0;i<16*hz;++i) {
            const double old=p.BedX(),x=v.X;
            p.Advance(dt,false,false,false);
            assert(std::abs(old-p.BedX())<=147.*dt);
            if(p.Rolling()) {
                if(i==hz*4 || i==hz*10) {
                    assert(p.Brake()==Event::Park && !p.Rolling());
                    const double stop=p.BedX();
                    for(int j=0;j<hz*2;++j) {
                        p.Advance(dt,false,false,false);
                        assert(p.BedX()==stop);
                        assert(p.BehindScreen(stop,2550.,1063.,stop,2111.));
                        assert(!p.BehindScreen(stop+260.,2550.,1063.,stop,2111.));
                        assert(!p.BehindScreen(stop,2300.,1063.,stop,2111.));
                        assert(!p.BehindScreen(stop,2550.,1170.,stop,2111.));
                        assert(!p.BehindScreen(stop,2650.,1063.,stop+270.,2111.));
                        assert(p.BehindScreen(stop+144.,2650.,1041.,stop,2111.));
                    }
                    assert(p.Brake()==Event::Wheel && p.Rolling() && p.Rolls==(pass==0));
                }
                assert(v.Advance(dt,p.BedX(),true,true,false,true,p.BedX())==Event::None);
                assert(std::abs(x-v.X)<=434.01*dt);
            }
        }
        assert(!p.Rolling() && p.Bed==(pass?0.:1.));
    }
    for(int k=-1;k<=1;++k) {
        const double x=k*600.;
        Visitor w;
        w.X=x;
        for(int i=0;i<2*hz;++i)assert(w.Advance(dt,x,true,false,false,false,0)==Event::None);
        assert(!w.Alarm && w.Reach==0.);
        int knocks=0,retreats=0,grabs=0;
        for(int i=0;i<hz;++i) {
            auto e=w.Advance(dt,x,true,false,true,true,0);
            knocks+=e==Event::Knock;retreats+=e==Event::Retreat;grabs+=e==Event::Grab;
        }
        assert(knocks==1 && retreats==1 && grabs==0 && w.Shy>0.);
        for(int i=0;i<10*hz && !grabs;++i) {
            const double previous=w.X;
            auto e=w.Advance(dt,x,true,false,false,true,0);
            assert(std::abs(previous-w.X)<=434.01*dt);
            grabs+=e==Event::Grab;
        }
        assert(grabs==1 && !w.Alarm);
    }
    // Sampling a second person must not advance the visitor twice, or
    // transfer a neighbour's cover. Keep the photograph reader independent
    // from the person studying the clock.
    Passage shared;
    shared.Mode=View::Clock;shared.Printed=true;shared.Changed=true;
    assert(shared.Pick(0)==Event::None);
    assert(shared.CheckPrint(1)==Event::WrongPane && shared.Mode==View::Clock);
    assert(shared.CheckPrint(0)==Event::Opened && shared.Mode==View::Clock);
    assert(shared.CheckPrint(0)==Event::None);
    Visitor exposed,covered;
    exposed.X=covered.X=600.;
    int alarm=0,loss=0;
    for(int i=0;i<hz;++i) {
        exposed.Move(dt,600.,true,false,618.);
        covered.X=exposed.X;
        auto a=exposed.Inspect(dt,600.,true,false,false,true);
        alarm+=a==Event::Knock;
        assert(covered.Inspect(dt,629.,true,true,false,true)==Event::None);
        assert(!covered.Alarm && covered.Reach==0. && covered.X==exposed.X);
        if(a==Event::Grab){++loss;break;}
    }
    assert(alarm==1 && loss==1);
    v.X=300.;
    for(int i=0;i<hz;++i)assert(v.Advance(dt,300,true,false,false,true,0)==Event::None);
}
}
int main() {
    int runs=0;
    assert(Sector(0,24)==-1);
    for(int n=0;n<12;++n)for(double offset:{-.48,0.,.48}) {
        double a=(n+offset)*3.141592653589793/6.;
        assert(Sector(68*std::sin(a),68*std::cos(a))==n);
    }
    for(int hz:{5,30,60,144}) {
        motion(hz);
        for(int phone=0;phone<3;++phone)for(int hour:{2,5,9})for(int flip=0;flip<3;++flip)
            for(int bits=1;bits<=7;++bits)for(bool late:{false,true}) {
                play(hz,phone,hour,flip,bits,late);++runs;
            }
    }
    std::printf("Court: %d photo, line, clock, lamp and blind permutations; windows, trolley and hinges at four rates.\n",runs);
}

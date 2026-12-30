#include "../Source/DeadAir/AirportRoute.h"
#include <cassert>
#include <cstdio>
using namespace DAAir;
using D=Device;
using P=Phase;
using R=Result;
static void run(int rate,int bag,int row,int wing,int tail,int minute) {
    Route r;
    r.Seed(bag,row,wing,tail,minute);
    const int side=Sector(wing),other=1-wing;
    const double dt=1./rate;
    const Place upper{4230,0,500},mat{4900,2130.*side,500},scope{7810,2500.*side,500};
    assert(r.Use({D::Reader})==R::Need && r.Use({D::Lost})==R::Empty);
    assert(r.Use({D::Case,(bag+1)%6})==R::OtherBag);
    if ((bag+minute+tail)%2) {
        assert(r.Advance(Collect-.01,{})==R::None && r.Advance(.02,{})==R::Lost);
        assert(r.Use({D::Case,bag})==R::OtherBag && r.Use({D::Lost})==R::Luggage);
    } else assert(r.Use({D::Case,bag})==R::Luggage);
    assert(r.Gone(bag) && !r.Gone((bag+1)%6));
    assert(r.Use({D::CheckIn,row})==R::Need && r.Use({D::Desk})==R::Manifest);
    for (int i=0;i<3;++i) {
        assert((r.Flight(i)%100==Number(bag))==(i==row));
        if (i!=row)assert(r.Use({D::CheckIn,i})==R::WrongFlight);
    }
    assert(r.Use({D::CheckIn,row})==R::Pass);
    assert(r.Advance(dt,{3900,0,500})==R::None && r.Advance(dt,upper)==R::Directions);
    assert(r.Use({D::Brake,other})==R::WrongWing && r.Slow(mat));
    const double before=r.Arm;
    r.Advance(dt,mat);
    assert(std::abs(r.Arm-before-dt*.38)<1.e-8);
    for (int j=0;r.Dial()!=minute;++j) {
        assert(j<rate*17 && r.Use({D::Brake,wing})==R::Clock);
        r.Advance(dt,mat);
    }
    assert(r.Use({D::Brake,wing})==R::Hold && r.Use({D::Scope,other},scope)==R::WrongWing);
    assert(r.Use({D::Scope,wing},scope)==R::Observe && r.Advance(dt,mat)==R::Cancel);
    assert(r.Use({D::Scope,wing},scope)==R::Observe && r.Use({D::Photo,(tail+1)%3},scope)==R::WrongTail);
    assert(r.Use({D::Photo,tail},scope)==R::Rebook && !r.Viewing);
    r.Time=28.;
    const Place scan{XWalk,1120.*side,500};
    assert(r.Advance(dt,scan,true)==R::None && r.Advance(dt,scan)==R::Dropped && r.Direction==side);
    assert(r.Use({D::Reverse})==R::Reverse && r.Direction==-side);
    assert(r.Advance(dt,{XWalk,0,0})==R::None && r.Advance(dt,{XWalk,0,500})==R::Message);
    assert(r.Use({D::Press,wing*3+r.Code()})==R::WrongWing);
    assert(r.Use({D::Press,other*3+(r.Code()+1)%3})==R::WrongStamp);
    assert(r.Use({D::Press,other*3+r.Code()})==R::Stamped);
    assert(r.Advance(25.,mat)==R::Call && r.Advance(40.,mat)==R::Missed && r.Flights==1);
    assert(r.Use({D::Reader})==R::Boarding && r.Use({D::Reader})==R::Admit);
    for(int i=0;i<rate;++i)r.Advance(dt,{10520.,0.,0.});
    assert(r.Open==1. && r.Step==P::Tunnel && r.Advance(dt,{10520.,0.,500.})==R::Arrived);
}
static void mixedParty(int count,int wing) {
    const int side=Sector(wing);
    Route r;
    r.Seed(3,2,wing,1,0);
    r.Step=P::Ascent;
    Traveller team[4]{};
    auto& last=team[count-1];
    last.Feet={4240.,0.,500.};
    assert(r.AdvanceParty(.1,team,count)==R::Directions);
    for(int i=0;i<count;++i)team[i].Feet={4900.,2130.*side,500.};
    r.AdvanceParty(.1,team,count);
    assert(std::abs(r.Arm-.038)<1.e-8 && std::abs(r.Time-.2)<1.e-8);
    assert(r.Use({D::Brake,wing})==R::Hold);
    const Place scope{7810.,2500.*side,500.};
    bool lens=false;
    assert(r.Operate({D::Scope,wing},scope,lens)==R::Observe && !r.Viewing);
    assert(r.Use({D::Photo,1},scope)==R::None);
    assert(r.Operate({D::Photo,0},scope,lens)==R::WrongTail && lens);
    assert(r.Operate({D::Photo,1},scope,lens)==R::Rebook && !lens);
    for(int i=0;i<count;++i)team[i]={{XWalk,1120.*side,500.},true};
    assert(r.AdvanceParty(.1,team,count)==R::None);
    last.Low=false;
    assert(r.AdvanceParty(.1,team,count)==R::Dropped && r.Direction==side);
    assert(r.AdvanceParty(.1,team,count)==R::None);
    r.Step=P::Tunnel;
    last.Feet={10560.,0.,500.};
    assert(r.AdvanceParty(1.,team,count)==R::Arrived);
    assert(r.AdvanceParty(.1,team,count)==R::None);
}
int main() {
    for(int n=2;n<=4;++n)for(int wing:{0,1})mixedParty(n,wing);
    for (int rate:{5,30,60,144})for(int i=0;i<6;++i)for(int j=0;j<3;++j)
        for(int k=0;k<2;++k)for(int l=0;l<3;++l)for(int m=0;m<6;++m)run(rate,i,j,k,l,m);
    for(int i=0;i<6;++i)for(int j=0;j<2600;++j) {
        auto a=Suitcase(i,j*.01),b=Suitcase(i,(j+1)*.01);
        const double v=std::hypot(a.X-b.X,a.Y-b.Y);
        assert(v>1.21 && v<1.22);
    }
    for(int lane:{1,-1})for(int i=0;i<32;++i) {
        const double x=Pan(lane,i,36.2);
        assert(x>=2760. && x<4040.);
        const double a=std::max(x,2780.);
        assert(Escalator({a,-lane*Rail,Deck(a)})==lane);
        assert(!Escalator({a,-lane*Rail,Deck(a)+65}));
    }
    puts("airport: 2592 routes, carousel seams, missed flight, scanner, both escalators");
}

#include "../Source/DeadAir/KarstRoute.h"
#include <cassert>
#include <iostream>

using namespace DAKarst;
int main() {
    int paths=0;
    for(int Hz:{24,30,50,60,120,144})for(int Side:{-1,1})for(bool Above:{false,true}) {
        const double Dt=1./Hz;
        Passage K;
        K.Pocket=Side;
        assert(K.Attach(Side)==Event::Short && !K.Busy());
        assert(K.Strike()==Event::Click && K.Strike()==Event::None);
        for(int I=0;I<2*Hz;++I)K.Move(Dt,0.,0.);
        assert(K.Heard && !K.Echo);
        K.Clip=K.Coil=true;
        assert(K.Attach(Side)==Event::Tie);
        for(int I=0;I<4*Hz;++I)K.Move(Dt,1.,0.);
        assert(K.Depth>4. && !K.Camp);
        for(int I=0;I<8*Hz;++I)K.Move(Dt,-1.,0.);
        assert(K.Mode==Ride::Free && !K.Camp && !K.Depth);
        assert(K.Attach(-1)==Event::Tie);
        bool Slipped=false;
        for(int I=0;I<12*Hz;++I)Slipped|=K.Move(Dt,1.,0.)==Event::Fall;
        assert(Slipped && !K.Camp);
        K.Reset();
        assert(K.Clip && K.Coil && K.Attach(Side)==Event::Tie);
        for(int I=0;I<35*Hz && !K.Camp;++I)
            assert(K.Move(Dt,1.,K.Depth<30.?1.:-1.)!=Event::Fall);
        assert(K.Camp && !K.Busy() && K.Depth==64. && !K.Wet);
        Passage Trial=K;
        bool Warned=false,Failed=false;
        for(int I=0;I<4*Hz;++I) {
            auto E=Trial.Ground(Dt,78.,Above?5.4:-9.,-63.3,true,false);
            Warned|=E==(Above?Event::Crack:Event::Sink);
            Failed|=E==(Above?Event::Break:Event::Taken);
        }
        assert(Warned && Failed);
        Trial.Reset();
        assert(Trial.Camp && !Trial.Broken && Trial.Tar==0.);
        for(int I=0;I<Hz;++I)Trial.Ground(Dt,79.,-9.,-63.3,false,false);
        for(int I=0;I<Hz;++I)Trial.Ground(Dt,79.,Spine(79.),-63.1,false,false);
        assert(!Trial.Tar);
        if (Above) {
            assert(K.Send()==Event::Line && K.Send()==Event::None);
            K.Track(Dt,false,false,false,18.,20.,1.);
            assert(K.Wing==Moth::Drawn);
        }
        for(int I=0;I<16*Hz;++I) {
            const double X=72.+2.*I*Dt;
            K.Ground(Dt,X,Above?5.4:Spine(X),-63.,false,false);
            K.Move(Dt,0.,0.);
        }
        assert(!K.Tar && !K.Broken && !K.Across);
        K.Ground(Dt,108.,Above?3.:-3.,-63.,false,false);
        assert(K.Across && K.High==Above && K.Send()==Event::None);
        assert(K.Wheel()==Event::Draw);
        for (int I=0;I<2*Hz;++I)K.Move(Dt,0.,0.);
        assert(K.Wheel()==Event::Overflow);
        for (int I=0;I<3*Hz;++I)K.Move(Dt,0.,0.);
        assert(!K.Height && !K.Busy() && K.Wheel()==Event::Draw);
        for (int I=0;I<20*Hz;++I)K.Move(Dt,0.,0.);
        assert(!K.Height && !K.Moored && K.Wheel()==Event::Draw);
        for (int I=0;I<12*Hz && !K.Band();++I)K.Move(Dt,0.,0.);
        assert(K.Wheel()==Event::Lock);
        for(int I=0;I<Hz;++I)K.Move(Dt,0.,0.);
        assert(K.Moored && K.Height==7.6 && !K.Busy());
        assert(K.Ground(Dt,162.,.4,-55.4,false,false)==Event::End);
        assert(K.Ground(Dt,162.,.4,-55.4,false,false)==Event::None);
        Passage Fly;
        Fly.Track(Dt,false,false,true,1.,1.,0.);
        assert(!Fly.Hunting());
        assert(Fly.Track(Dt,true,true,false,10.,2.,0.)==Event::Alarm);
        for (int I=0;I<4*Hz;++I)Fly.Track(Dt,false,false,false,.45,.4,8.);
        assert(Fly.Hunting() && Fly.Wing==Moth::Search);
        for (int I=0;I<2*Hz;++I)Fly.Track(Dt,false,false,false,.45,.4,8.);
        assert(!Fly.Hunting() && Fly.Wing==Moth::Return);
        assert(Fly.Track(Dt,true,false,false,.91,.4,8.)==Event::Sting);
        ++paths;
    }
    std::cout<<"Karst: "<<paths<<" pitch, bridge, tar, moth memory and lift routes passed.\n";
}

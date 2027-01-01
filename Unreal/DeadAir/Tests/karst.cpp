#include "../Source/DeadAir/KarstRoute.h"
#include <cassert>
#include <iostream>

using namespace DAKarst;
int main() {
    for(int Hz:{24,30,50,60,120,144}) {
        Passage host,late;
        assert(!host.PushLadder());
        host.Broken=true;
        assert(host.PushLadder() && !host.PushLadder());
        int n=0;
        while(!host.Placed()) {
            assert(host.RungCode() && host.RungCode()<63 && !host.PushLadder());
            late.ReceiveRungs(host.RungCode(),.055);
            assert(!late.Placed());
            host.ClockStep(1./Hz);
            assert(++n<2*Hz);
        }
        assert(double(n)/Hz>=1.74 && double(n)/Hz<=1.80);
        late.ReadWorld(host);
        assert(late.Placed() && !late.PushLadder() && late.Broken);
        late.Reset();
        assert(!late.Placed() && !late.Broken && !late.PushLadder());
        for(unsigned wire=0;wire<64;++wire) {
            late.ReceiveRungs(wire,.15);
            assert(late.Placed()==(wire==63) && bool(late.Ladder)==(wire!=0));
        }
    }
    std::cout<<"Karst ladder: 6 rates, 384 network states, one-way stops, duplicate pushes and camp reset PASS.\n";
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
            assert(K.Track(Dt,true,false,false,.9,1.,1.)==Event::None && K.Wing==Moth::Drawn);
            Passage Noisy=K;
            assert(Noisy.Track(Dt,true,true,false,7.,1.,1.)==Event::Alarm);
            assert(K.Track(Dt,true,false,true,9.,1.,1.)==Event::Alarm);
            K.Wing=Moth::Drawn;K.Search=K.Pursuit=0.;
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
    int groups=0;
    for(int Hz:{24,30,60,144})for(int Size:{2,3,4}) {
        Passage World,Person[4];
        const double Dt=1./Hz;
        World.Clip=World.Coil=true;
        assert(World.Strike()==Event::Click);
        for(int J=0;J<Size;++J) {
            Person[J].ReadWorld(World);
            if(J<2)assert(Person[J].Attach(J?1:-1)==Event::Tie);
        }
        int Echoes=0;
        for(int I=0;I<Hz*5;++I) {
            if(World.ClockStep(Dt)==Event::Long)++Echoes;
            for(int J=0;J<Size;++J) {
                auto& Body=Person[J];
                Body.ReadWorld(World);
                assert(Body.LineStep(Dt,J==0?1.:0.,0.)!=Event::Fall);
                assert(Body.Time==World.Time && Body.OnLine()==(J<2));
                if(I>=2*Hz && J<2)assert(Body.Mode==Ride::Descent);
            }
        }
        assert(Echoes==1 && std::abs(World.Time-5.)<.001);
        assert(Person[0].Depth>7.8 && Person[0].Pin==-1 && !Person[1].Depth && Person[1].Pin==1);
        assert(!World.Busy() && !World.Depth && !World.Wet);
        int Cracks=0,Breaks=0;
        for(int I=0;I<Hz;++I) {
            auto E=World.BridgeStep(Dt,true);
            Cracks+=E==Event::Crack;Breaks+=E==Event::Break;
            for(int J=0;J<Size;++J) {
                auto& Body=Person[J];Body.Camp=true;Body.Mode=Ride::Free;
                Body.ReadWorld(World);Body.Footing(Dt,82.,J?5.4:-9.,-63.,false);
                assert(Body.Broken==World.Broken);
            }
        }
        assert(Cracks==1 && Breaks==1 && Person[0].Tar>.4 && !Person[1].Tar);
        assert(Passage::Aboard(124.,-1.,-63.08) && !Passage::Aboard(124.,-1.,-55.42));
        assert(!Passage::Aboard(126.,3.,-63.08) && !Passage::Aboard(121.,0.,-63.08));
        assert(World.OperateLift()==Event::Draw);
        for(int I=0;I<Hz*10;++I) {
            World.LiftStep(Dt);
            for(int J=0;J<Size;++J)Person[J].ReadWorld(World);
        }
        assert(std::abs(World.Height-7.9)<.001 && World.Band() && Person[1].Band());
        assert(World.OperateLift()==Event::Lock && World.OperateLift()==Event::None);
        for(int I=0;I<Hz;++I)World.LiftStep(Dt);
        assert(World.Moored && !World.RunningLift() && World.Height==7.6);
        ++groups;
    }
    std::cout<<"Karst crew: "<<groups<<" shared clocks, independent control and raft runs passed.\n";
    std::cout<<"Karst: "<<paths<<" pitch, bridge, tar, moth memory and lift routes passed.\n";
}

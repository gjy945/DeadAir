#include "DAStation.h"
#include "CrewClock.h"
#include "Components/AudioComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using WashMode=DABath::Task;
using WashCue=DABath::Cue;
FVector PoolPoint(DABath::Point P,double Half=0.) {return {100.*P.X,100.*P.Y,100.*P.Z+Half};}
FVector PlatformPoint(const DABath::Basin& State,int Slot,double Half,FVector Offset=FVector::ZeroVector) {
    const DABath::Point Shift{Offset.X*.01,Offset.Y*.01,Offset.Z*.01};
    return PoolPoint(State.Rider(Shift,DABath::SharedPool::Seat(Slot),1.64),Half);
}
}

void ADADesk::SavePool(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    const auto& W=Basin.Water;
    const auto& P=Reader->Pool;
    auto& F=Frame.Pool;
    F.Time=W.Time;F.Water=W.Offset;F.Paper=W.PaperTime;F.Ball=W.Ball;
    F.Bits=uint16(P.Mode)|((W.Clear<0)<<3)|((W.Mirror<0)<<4)|(P.Warned<<5)|(P.Over<<6)|
           (W.ThroughDrain<<7)|(P.Arrived<<8)|(W.Ledger<<9)|(W.Complete<<10)|
           ((W.Throw<0.)<<11)|((W.Throw>0.)<<12)|(W.Bend<<13);
    F.Valve=FMath::RoundToInt(W.Valve*16000.);F.Side=FMath::RoundToInt(W.Lateral*10000.);
    F.Speed=FMath::RoundToInt(W.Speed*10000.);
    F.Lift=DACrewClock::EncodeTravel<uint8>(W.Lift);
    F.Ride=DACrewClock::EncodeTravel<uint16>(W.Ride);
    F.Hand=DACrewClock::EncodeTravel<uint16>(P.Hand);
    F.Risk=DACrewClock::EncodeTravel<uint8>(P.Risk);
    F.Seat=Reader->PoolSeat;F.Direction=Basin.Toward;
    F.Offset=Reader->RideOffset;F.Landing=Reader->PoolLanding;F.Landed=Reader->PoolLanded;
}

void ADADesk::PoolGrip(bool Grab) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    auto* Motion=Body->GetCharacterMovement();
    PoolDrive=0;PoolUntil=NextPoolInput=0.;
    if(Grab) {
        Body->UnCrouch();Motion->StopMovementImmediately();Motion->DisableMovement();
        if(IsLocalController()) {
            auto Key=[this](FName Id){return Binding(Id).GetDisplayName().ToString();};
            if(Pool.Mode==WashMode::Dial)
                Say(Key(TEXT("Left"))+TEXT(" 排水    ")+Key(TEXT("Right"))+TEXT(" 注水    ")+Key(TEXT("Use"))+TEXT(" 松手"),4.65f);
            if(Pool.Mode==WashMode::Raft)
                Say(Key(TEXT("Forward"))+TEXT(" 收绳    ")+Key(TEXT("Back"))+TEXT(" 退回岸边"),4.f);
            if(Pool.Mode==WashMode::Stream)
                Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 压格栅，把纸送进亮灯的槽口。"),4.6f);
        }
    } else {
        Pool.Mode=WashMode::Free;PoolSeat=0;
        Motion->SetMovementMode(MOVE_Walking);
        if(HasAuthority()){PoolLanding=Body->GetActorLocation();++PoolLanded;}
    }
    Body->ForceNetUpdate();
}
bool ADADesk::PoolTravel(bool Raft,bool Sweep) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    const double Half=Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    const FVector Goal=Raft?PlatformPoint(Pool,PoolSeat,Half,RideOffset):
        PoolPoint(Pool.Rung(),Half)+RideOffset*(1.-DABath::Ease(Pool.Hand/.28));
    FHitResult Hit;
    Body->SetActorLocation(Goal,Sweep,&Hit);
    const bool Blocked=Sweep && Hit.IsValidBlockingHit() && FVector::Dist(Body->GetActorLocation(),Goal)>=28.;
#if WITH_EDITOR
    if(Blocked && FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe"))) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck pool blocked seat=%d ride=%.4f goal=%s at=%s impact=%s normal=%s"),
            PoolSeat,Pool.Ride,*Goal.ToString(),*Body->GetActorLocation().ToString(),
            *Hit.ImpactPoint.ToString(),*Hit.ImpactNormal.ToString());
    }
#endif
    return !Blocked;
}
void ADADesk::ReceivePool(float Dt) {
    const auto& F=Shared.Pool;
    const auto Prior=Pool.Mode;
    Pool.Time=DACrewClock::LocalClock(Pool.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Extra=FMath::Clamp(Pool.Time-F.Time,0.,.15);
    const uint16 S=F.Bits;
    Pool.Mode=WashMode(S&7);Pool.Clear=(S&8)?-1:1;Pool.Mirror=(S&16)?-1:1;
    Pool.Warned=S&32;Pool.Over=S&64;Pool.ThroughDrain=S&128;Pool.Arrived=S&256;
    Pool.Ledger=S&512;Pool.Complete=S&1024;
    Pool.Throw=(S&2048)?-.91:(S&4096)?2.05:0.;
    Pool.Valve=F.Valve/16000.;Pool.Offset=DABath::To(F.Water,Pool.Throw,Extra*.39);
    Pool.Lift=F.Lift/255.;Pool.Risk=F.Risk/255.;
    Pool.PaperTime=F.Paper<0.?-1.:FMath::Min(16.,F.Paper+Extra);
    Pool.Speed=F.Speed/10000.;Pool.Lateral=FMath::Clamp(F.Side/10000.+Pool.Speed*Extra,-2.18,2.18);
    Pool.Bend=S>>13;
    Pool.Ball=F.Ball<0.?-1.:FMath::Min(Pool.BallEnd(),F.Ball+Extra);
    const double Hand=FMath::Min(1.,F.Hand/65535.+(Pool.Mode==WashMode::Ladder?Extra/3.85:0.));
    const double Ride=FMath::Clamp(F.Ride/65535.+Extra*F.Direction/11.8,0.,1.);
    const double Weight=Prior==Pool.Mode && HasFrame?1.-FMath::Exp(-31.*Dt):1.;
    Pool.Ride=FMath::Lerp(Pool.Ride,Ride,Weight);Pool.Hand=FMath::Lerp(Pool.Hand,Hand,Weight);
    PoolSeat=F.Seat;
    if(!Fallen()) {
        if(Pool.Busy() && Prior!=Pool.Mode)PoolGrip(true);
        if(Pool.Mode==WashMode::Raft || Pool.Mode==WashMode::Ladder) {
            RideOffset=F.Offset;PoolTravel(Pool.Mode==WashMode::Raft,false);
        } else if(!Pool.Busy() && (Prior!=WashMode::Free || PoolLanded!=F.Landed)) {
            GetPawn()->SetActorLocation(F.Landing,false,nullptr,ETeleportType::TeleportPhysics);
            PoolGrip(false);
        }
        const auto* Body=CastChecked<ADAOperator>(GetPawn());
        const FVector At=Body->GetActorLocation();
        const double Depth=Pool.Depth(At.X*.01,(At.Z-Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight())*.01);
        WadeSpeed=float(1.-FMath::Clamp(Depth*.38,0.,.55));
        if(Pool.Draw(At.X*.01,At.Y*.01) && Pool.Risk>.056)WadeSpeed*=.67f;
    }
    PoolLanded=F.Landed;
    PoseBath();
}

void ADADesk::PoolInput() {
    if(IsValid(MusicBox)) {
        const auto P=GetPawn()->GetActorLocation()*.01;
        MusicBox->SetVolumeMultiplier(.38f*float(DABath::Hush(P.X,P.Y)));
    }
    if(!Pool.Busy() || Pool.Mode==WashMode::Ladder)return;
    const bool Raft=Pool.Mode==WashMode::Raft;
    const int8 Dir=Screen==Page::Play?int(Held(Raft?TEXT("Forward"):TEXT("Right")))-
        int(Held(Raft?TEXT("Back"):TEXT("Left"))):0;
    if(Dir==PoolDrive && NextPoolInput>Pool.Time)return;
    PoolDrive=Dir;NextPoolInput=Pool.Time+.052;
    ServerPoolDrive(Dir);
}
void ADADesk::ServerPoolDrive_Implementation(int8 Direction) {
    if(!InBath || !Briefed || !GetPawn() || Fallen() || !Pool.Busy() || Direction< -1 || Direction>1)return;
    PoolDrive=Direction;PoolUntil=Pool.Time+.26;
}

void ADADesk::PoolOperate(ADADesk* Reader,AActor* Target) {
    auto& W=Basin.Water;
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || W.Complete)return;
    auto& P=Reader->Pool;
    Basin.Read(P);
    auto* Body=CastChecked<ADAOperator>(Reader->GetPawn());
    const FVector Here=Body->GetActorLocation();
    if(P.Mode==WashMode::Dial || P.Mode==WashMode::Stream) {
        if(P.Mode==WashMode::Stream)W.PaperTime=-1.;
        Reader->PoolGrip(false);JourneySound(TEXT("Snap"),Here,.52f);return;
    }
    if(P.Busy() || !Target || Target->Tags.IsEmpty() || Target->IsHidden())return;
    const FName Key=Target->Tags[0];
    const double Half=Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    bool Wheel=false,Sheet=false,Ladder=false,Tunnel=false;
    int Seats=0;
    for(const auto* Peer:LivingReaders())if(Peer!=Reader && Peer->CanHoldEquipment()) {
        const auto At=Peer->GetPawn()->GetActorLocation();
        Wheel|=Peer->Pool.Mode==WashMode::Dial;
        Sheet|=Peer->Pool.Mode==WashMode::Stream;
        Ladder|=Peer->Pool.Mode==WashMode::Ladder;
        Tunnel|=At.X>2600. && At.X<4006. && At.Y>322.;
        if(Peer->PoolSeat)Seats|=1<<Peer->PoolSeat;
    }
    if(Key==TEXT("WashFloat") && W.Launch()==WashCue::Toss) {
        JourneySound(TEXT("Puddle"),Target->GetActorLocation(),.79f);
    } else if(Key==TEXT("WashDial")) {
        if(Wheel)return Reader->ClientInfo(TEXT("队友在转阀轮。"),1.6f);
        if(Basin.Interlock(Seats!=0,Tunnel))
            return Reader->ClientInfo(Seats?TEXT("浮台上还有人。"):TEXT("有人在虹吸道里，先别放水。"),2.f);
        if(P.Turn()!=WashCue::Crank)return;
        Reader->PoolGrip(true);JourneySound(TEXT("Crank"),Here,.73f);
    } else if(Key==TEXT("WashRaft") || Key==TEXT("WashWinch")) {
        if(Wheel || W.Throw<0. || !P.High())return Reader->ClientInfo(TEXT("绳子松了，等水涨上来。"),2.f);
        if(W.Ride>0.)return Reader->ClientInfo(TEXT("等浮台靠岸。"),1.67f);
        if(P.Take()!=WashCue::Clutch)return;
        int Slot=1;
        while(Slot<=4 && (Seats&(1<<Slot)))++Slot;
        if(Slot>4){P.Mode=WashMode::Free;return;}
        Reader->PoolSeat=Slot;
        Reader->RideOffset=Here-PlatformPoint(P,Slot,Half);
        Reader->PoolGrip(true);JourneySound(TEXT("OakCreak"),Here,.64f);
    } else if(Key.ToString().StartsWith(TEXT("WashRung")) && Here.X>2580.) {
        if(Ladder)return Reader->ClientInfo(TEXT("梯子上还有人。"),1.72f);
        if(P.Climb()!=WashCue::Rungs)return;
        Reader->RideOffset=Here-PoolPoint(P.Rung(),Half);
        Reader->PoolGrip(true);JourneySound(TEXT("Chain"),Here,.48f);
    } else if(Key==TEXT("WashJet") && P.Arrived && !W.Ledger) {
        if(Sheet)return Reader->ClientInfo(TEXT("队友在压格栅。"),1.76f);
        if(P.Stamp()!=WashCue::Paper)return;
        W.PaperTime=W.Speed=W.Lateral=0.;
        Reader->PoolGrip(true);JourneySound(TEXT("Pages"),Here,.83f);
    } else if(Key==TEXT("WashRadio") && P.Arrived && W.Ledger) {
        PoolCall=W.Time+.52;NextPoolWait=0.;
    }
    Basin.Read(P);Basin.Read(Pool);PoseBath();
}

void ADADesk::TickPoolCrew(float Dt) {
    const auto People=LivingReaders();
    if(People.IsEmpty())return;
    auto& W=Basin.Water;
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.));
    const double Slice=Dt/Steps;
    for(int32 I=0;I<Steps && !W.Complete;++I) {
        ADADesk* Wheel=nullptr;
        ADADesk* Sheet=nullptr;
        int Votes=0,Passengers=0;
        bool Tunnel=false;
        auto Input=[&W](ADADesk* Peer){return Peer->PoolUntil>=W.Time?int(Peer->PoolDrive):0;};
        for(auto* Peer:People) {
            if(Peer->Fallen())continue;
            if(!Peer->CanHoldEquipment()) {
                if(Peer->Pool.Busy())Peer->PoolGrip(false);
                continue;
            }
            const FVector Here=Peer->GetPawn()->GetActorLocation();
            Tunnel|=Here.X>2600. && Here.X<4006. && Here.Y>322.;
            switch(Peer->Pool.Mode) {
            case WashMode::Dial:Wheel=Peer;break;
            case WashMode::Stream:Sheet=Peer;break;
            case WashMode::Raft:Votes+=Input(Peer);++Passengers;break;
            default:break;
            }
        }
        // Check both when the wheel is picked up and while it is turning.
        if(Wheel && Basin.Interlock(Passengers>0,Tunnel)) {
            Wheel->PoolGrip(false);Wheel->ClientInfo(TEXT("等队友过了水道再转。"),2.5f);Wheel=nullptr;
        }
        const auto Change=Basin.Sluice(Slice,Wheel!=nullptr,Wheel?Input(Wheel):0);
        if(Wheel && (Change==WashCue::Fill || Change==WashCue::Drain || (Input(Wheel)!=0 && Input(Wheel)*W.Valve>=.99999))) {
            Wheel->PoolGrip(false);
            JourneySound(TEXT("OpenLatch"),FVector(2476,84,367),.63f);
            Announce(W.Throw<0.?TEXT("水位在降，右边的台阶露出来了。"):TEXT("水位在涨，左边的绳子绷紧了。"),2.9f);
        }
        if(Change==WashCue::Low) {
            JourneySound(TEXT("Runoff"),FVector(2930,454,44),.9f);Announce(TEXT("水退下去了，蹲着过横梁。"),2.76f);
        } else if(Change==WashCue::High) {
            JourneySound(TEXT("OakCreak"),PoolPoint(W.Pontoon()),.68f);Announce(TEXT("浮台靠岸了。"),2.42f);
        } else if(Change==WashCue::Caught || Change==WashCue::Freed) {
            JourneySound(W.Plugged()?TEXT("Puddle"):TEXT("Sluice"),PoolPoint(W.Buoy()),.91f);
            Announce(W.Plugged()?TEXT("球卡住了，水停了。"):TEXT("球弹出来了，小心脚下！"),2.2f);
        } else if(Change==WashCue::Drift)JourneySound(TEXT("Puddle"),PoolPoint(W.Buoy()),.66f);
        const auto Sailing=Basin.Boat(Slice,Passengers>0,Votes);
        if(Sailing==WashCue::Retreat && !Passengers)JourneySound(TEXT("OakCreak"),PoolPoint(W.Pontoon()),.6f);
        const auto Slip=Basin.Paper(Slice,Sheet!=nullptr,Sheet?Input(Sheet):0);
        if(Slip==WashCue::Wake)JourneySound(TEXT("Sluice"),PoolPoint(W.Leaf()),.61f);
        if(Sheet && (Slip==WashCue::Lost || Slip==WashCue::Found)) {
            Sheet->PoolGrip(false);
            if(W.Ledger) {
                JourneySound(TEXT("Chain"),FVector(6142,0,365),.96f);
                Announce(TEXT("回水槽尽头的铁栅升起来了。"),3.5f);
            } else {
                JourneySound(TEXT("Pages"),FVector(4501,-21,353),.72f);
                Sheet->ClientInfo(TEXT("纸又漂回来了。"),2.21f);
            }
        }
        bool All=true,Someone=false,Exit=PoolCall>W.Time,InShallows=false,Pulling=false;
        for(auto* Peer:People) {
            if(Peer->Fallen() || !Peer->CanHoldEquipment())continue;
            auto& P=Peer->Pool;
            Basin.Read(P);
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            const bool Raft=P.Mode==WashMode::Raft;
            if(Raft || P.Mode==WashMode::Ladder) {
                if(!Raft)P.Hand=FMath::Min(1.,P.Hand+Slice/3.85);
                if(!Peer->PoolTravel(Raft,true)){DieHere(Body);continue;}
                if(Raft?(Sailing==WashCue::Bank || Sailing==WashCue::Retreat):P.Hand>=1.) {
                    if(Raft && Sailing==WashCue::Bank)P.Over=true;
                    Peer->PoolGrip(false);JourneySound(TEXT("Boots"),Body->GetActorLocation(),.45f);
                } else if(W.Time>Peer->NextGrip && (!Raft || (Basin.Toward && Peer->PoolSeat==1))) {
                    Peer->NextGrip=W.Time+.88;
                    JourneySound(Raft?TEXT("OakCreak"):TEXT("Chain"),Body->GetActorLocation(),.38f);
                }
            }
            const FVector Here=Body->GetActorLocation();
            const FVector Feet=(Here-FVector(0,0,Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()))*.01;
            const double Depth=P.Depth(Feet.X,Feet.Z);
            const bool Pull=W.Draw(Feet.X,Feet.Y);
            Peer->WadeSpeed=float(1.-FMath::Clamp(Depth*.38,0.,.55));
            InShallows|=Feet.X<16.3;Pulling|=Pull;
            if(!P.Busy()) {
                if(Feet.X>22.65 && Feet.X<25.49 && Feet.Z>2.59)P.Arrived=P.Over=false;
                if(P.Shore({Feet.X,Feet.Y,Feet.Z})==WashCue::Step) {
                    Basin.FirstLanding(P.ThroughDrain);P.ThroughDrain=W.ThroughDrain;
                    JourneySound(TEXT("Pages"),FVector(4512,38,361),.89f);
                }
                const auto Danger=P.Exposure(Slice,{Feet.X,Feet.Y,Feet.Z},Depth>(Body->bIsCrouched?.83:1.48));
                if(Danger==WashCue::Swept || Feet.Z< -2.5) {
                    JourneySound(TEXT("Sluice"),Here,.9f);DieHere(Body);continue;
                }
                if(Danger==WashCue::Warning || Danger==WashCue::Submerged) {
                    Peer->ClientInfo(Danger==WashCue::Warning?TEXT("脚下打滑，水在往下拽。"):TEXT("横梁下全是水，得先排出去。"),2.5f);
                    JourneySound(TEXT("Runoff"),Here,.7f);
                }
                if(Pull && P.Risk>.056) {
                    Body->AddActorWorldOffset(FVector(0.,-W.Clear*Slice*137.,0.),true);
                    Peer->WadeSpeed*=.67f;
                }
            }
            Someone=true;
            All&=P.Arrived && !P.Busy() && Feet.X>59. && FMath::Abs(Feet.Y)<2.66;
            Exit|=P.Arrived && Feet.X>63.65 && FMath::Abs(Feet.Y)<1.36;
        }
        if(W.Time>NextLap) {
            NextLap=W.Time+(Pulling?1.42:4.37);
            if(FMath::Abs(W.Offset-W.Throw)>.001)JourneySound(TEXT("Sluice"),FVector(2620,87,282),.59f);
            else if(InShallows && !W.Plugged())JourneySound(TEXT("Runoff"),FVector(1355,-599.*W.Clear,35),Pulling?.8f:.42f);
            else if(Sheet)JourneySound(TEXT("Puddle"),PoolPoint(W.Leaf()),.46f);
        }
        if(W.Ledger && W.Lift>.89 && Exit) {
            if(All && Someone) {
                W.Complete=true;JourneySound(TEXT("Relay"),FVector(6322,61,282),.56f);
                TravelTo(TEXT("/Game/Generated/L115"));
            } else if(W.Time>NextPoolWait) {
                NextPoolWait=W.Time+3.3;Announce(TEXT("库房电话响了，等人到齐。"),2.54f);
            }
        }
    }
    for(auto* Peer:People)Basin.Read(Peer->Pool);
    Basin.Read(Pool);PoseBath();
}

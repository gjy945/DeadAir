#include "DAStation.h"
#include "CrewClock.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using BoothCue=DAEcho::Cue;
using BoothEnd=DAEcho::End;
bool InStudio(const FVector& P) {return P.X>3040. && FMath::Abs(P.Y)<527.;}
}

void ADADesk::EchoImpact(ADAOperator* Source) {
    const auto Start=Source->GetActorLocation();
    if(Start.X<=0. || Booth.Done())return;
    for(auto* Peer:LivingReaders()) {
        auto* Body=Cast<ADAOperator>(Peer->GetPawn());
        if(!Body || Body->Fallen)continue;
        if(Body==Source) {
            Peer->Booth.Foot(.44);Peer->Booth.Impact(0.);continue;
        }
        const FVector End=Body->GetActorLocation();
        const double Meters=FVector::Dist(Start,End)*.01;
        if(Meters>=4.65 || End.X<=0.)continue;
        FCollisionQueryParams Trace(SCENE_QUERY_STAT(EchoLanding),false,Source);
        Trace.AddIgnoredActor(Body);
        if(GetWorld()->LineTraceTestByChannel(Start,End,ECC_Visibility,Trace))continue;
        Peer->Booth.Impact(Meters);
    }
}

void ADADesk::SaveEcho(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    const auto& E=Reader->Booth;
    auto& F=Frame.Echo;
    F.Time=E.Time;F.Phase=DACrewClock::EncodeTravel<uint16>(E.Phase/E.Sweep);
    F.Door=DACrewClock::EncodeTravel<uint16>(Booth.Open);
    F.Noise=DACrewClock::EncodeTravel<uint8>(E.Noise);
    F.Outage=DACrewClock::EncodeTravel<uint8>(E.Outage/3.25);
    F.Quiet=DACrewClock::EncodeTravel<uint8>(E.Quiet/6.);
    F.Tail=DACrewClock::EncodeTravel<uint8>(Booth.Tail/4.);
    F.Pings=uint16(E.Pings);
    F.Heel=DACrewClock::EncodeTravel<uint8>(E.Heel/E.Decay);
    F.Contact=DACrewClock::EncodeTravel<uint8>(E.Contact);
    F.Flags=int(E.Wearing)|(E.Scanning<<1)|(E.Follow<<2)|(Booth.CatchSet<<3)|(Booth.Unlocked<<4)|
        ((Booth.Source<0)<<5)|(uint16(Booth.Choice)<<6)|(uint16(Reader->EchoVote)<<8)|(uint16(CallLights)<<10);
}

void ADADesk::ReceiveEcho(float Dt) {
    const auto& F=Shared.Echo;
    const auto OldTail=Booth.Tail;
    const auto OldChoice=Booth.Choice;
    const uint16 B=F.Flags;
    Booth.Time=DACrewClock::LocalClock(Booth.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Elapsed=FMath::Clamp(Booth.Time-F.Time,0.,.14);
    CallLights=(B>>10)&63;
    Booth.Wearing=B&1;Booth.Scanning=B&2;Booth.Follow=B&4;Booth.CatchSet=B&8;Booth.Unlocked=B&16;
    Booth.Source=(B&32)?-1:1;Booth.Choice=BoothEnd((B>>6)&3);EchoVote=BoothEnd((B>>8)&3);
    Booth.Phase=FMath::Fmod(F.Phase*Booth.Sweep/65535.+Elapsed,Booth.Sweep);
    Booth.Outage=F.Outage*3.25/255.;Booth.Quiet=F.Quiet*6./255.;Booth.Tail=F.Tail*4./255.;
    Booth.Noise=F.Noise/255.;Booth.Pings=F.Pings;
    Booth.Heel=FMath::Max(0.,F.Heel*Booth.Decay/255.-Elapsed);Booth.Contact=F.Contact/255.;
    // Never extrapolate a steel leaf past a teammate holding it back.
    const double Door=F.Door/65535.;
    Booth.Open=!HasFrame || Door>=1.?Door:FMath::Lerp(Booth.Open,Door,1.-FMath::Exp(-34.*Dt));
    if(Booth.Done() && OldChoice!=Booth.Choice)
        EchoEvent(Booth.Choice==BoothEnd::Air?BoothCue::Broadcast:BoothCue::Erased);
    LocalEcho(OldTail);
}

void ADADesk::ClientEchoCue_Implementation(uint8 EventId) {
    if(InEcho && GetPawn())EchoEvent(BoothCue(EventId));
}
void ADADesk::ServerEchoToggle_Implementation() {
    if(!InEcho || !Briefed || !GetPawn() || Fallen() || Booth.Time-LastEchoToggle<.075)return;
    const auto Cue=Booth.Toggle();
    if(Cue==BoothCue::None)return;
    LastEchoToggle=Booth.Time;ClientEchoCue(uint8(Cue));
}

void ADADesk::EchoOperate(ADADesk* Reader,AActor* Target) {
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || !Target || Target->Tags.IsEmpty() || Booth.Done())return;
    auto& E=Reader->Booth;
    const auto Id=Target->Tags[0];
    const auto People=LivingReaders();
    if(Id==TEXT("EchoPhones")) {
        if(E.Phones()==BoothCue::Connected)Reader->ClientEchoCue(uint8(BoothCue::Connected));
        return;
    }
    if(Id==TEXT("EchoWall")) {
        if(Booth.Outage>0.)return;
        for(auto* Peer:People)if(Peer->Booth.Switch()==BoothCue::Lost)
            Peer->ClientEchoCue(uint8(BoothCue::Lost));
        return;
    }
    if(Id==TEXT("EchoTrap")) {
        if(!E.Wearing || Booth.CatchSet || Booth.Unlocked)return;
        for(auto* Peer:People) {
            auto& Q=Peer->Booth;
            Q.CatchSet=true;Q.Follow=false;Q.Answer=0.;Q.Noise=0.;
            Peer->ClientEchoCue(uint8(BoothCue::Free));
        }
        return;
    }
    if(Id==TEXT("EchoWheel") || Id==TEXT("EchoSteel")) {
        if(Booth.Unlocked)return;
        if(!E.Wearing)return Reader->ClientInfo(TEXT("门边有耳机插口。耳机还在入口的桌上。"),3.21f);
        if(!Booth.CatchSet)for(auto* Peer:People)if(Peer!=Reader && Peer->CanHoldEquipment()) {
            const auto At=Peer->GetPawn()->GetActorLocation()*.01;
            if(Peer->Booth.CanHearDoor(At.X,At.Y) && Peer->Booth.Noisy()) {
                Reader->ClientInfo(TEXT("门里还听得见队友的回声。"),2.7f);
                Peer->ClientEchoCue(uint8(BoothCue::Rattle));return;
            }
        }
        if(E.Handle()!=BoothCue::Set)return Reader->ClientEchoCue(uint8(BoothCue::Rattle));
        for(auto* Peer:People) {
            Peer->Booth.Unlocked=true;Peer->Booth.Follow=false;
            Peer->ClientEchoCue(uint8(BoothCue::Set));
        }
        return;
    }
    if(Booth.Open<.96 || (Id!=TEXT("EchoSpool") && Id!=TEXT("EchoErase")))return;
    // The last action is irreversible. Everyone present confirms at one
    // of the two props. A tap at the other prop changes an individual vote.
    for(auto* Peer:People)if(Peer->CanHoldEquipment() && !InStudio(Peer->GetPawn()->GetActorLocation())) {
        Announce(TEXT("还有人没进录音室。等人到齐再动母带。"),2.61f);return;
    }
    const auto Pick=Id==TEXT("EchoSpool")?BoothEnd::Air:BoothEnd::Wipe;
    Reader->EchoVote=Pick;
    DAEcho::Ballot Choices;
    for(auto* Peer:People)if(Peer->CanHoldEquipment())Choices.Add(Peer->EchoVote);
    CallLights=Choices.Lamps();
    if(Choices.Split()) {
        Announce(TEXT("有人想送回去，有人想抹掉。改主意就按另一台。"),4.7f);return;
    }
    if(Choices.Decision()!=Pick) {
        Announce(FString::Printf(TEXT("%s  %d / %d。每人都要按一次。"),
            Pick==BoothEnd::Air?TEXT("送回总机"):TEXT("抹掉母带"),int(Pick==BoothEnd::Air?Choices.Air:Choices.Wipe),int(Choices.Present)),3.8f);return;
    }
    for(auto* Peer:People) {
        const auto Cue=Peer->Booth.Print(Pick);
        if(Peer->IsLocalController())Peer->EchoEvent(Cue);
        CastChecked<ADAOperator>(Peer->GetPawn())->GetCharacterMovement()->DisableMovement();
    }
}

void ADADesk::TickEchoCrew(float Dt) {
    const auto People=LivingReaders();
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.));
    const double Before=Booth.Tail;
    if(!Booth.Done() && Booth.Open>=.96) {
        DAEcho::Ballot Choices;
        for(auto* Peer:People) {
            if(!Peer->CanHoldEquipment() || !InStudio(Peer->GetPawn()->GetActorLocation())) {
                Peer->EchoVote=BoothEnd::Undecided;continue;
            }
            Choices.Add(Peer->EchoVote);
        }
        CallLights=Choices.Lamps();
    }
    for(int32 I=0;I<Steps;++I) {
        const double Previous=Booth.Open;
        for(auto* Peer:People) {
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            const auto At=Body->GetActorLocation();
            auto& E=Peer->Booth;
            E.Open=Previous;
            const auto Cue=E.Tick(double(Dt)/Steps,At.X>120.,Body->GetVelocity().SizeSquared2D()>100.);
            if(Cue!=BoothCue::None)Peer->ClientEchoCue(uint8(Cue));
        }
        if(Booth.Unlocked && Booth.Open>Previous) {
            for(auto* Peer:People) {
                auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
                const auto At=Body->GetActorLocation()*.01;
                if(Booth.Resist(At.X,At.Y,Body->GetCapsuleComponent()->GetScaledCapsuleRadius()*.01,Previous)) {
                    if(Booth.Time>=NextEchoWait) {
                        Peer->ClientInfo(TEXT("门卡住了，往后退。"),2.1f);NextEchoWait=Booth.Time+3.;
                    }
                    break;
                }
            }
        }
        for(auto* Peer:People)Peer->Booth.Open=Booth.Open;
        if(Previous<1. && Booth.Open==1.)Announce(TEXT("门框低，蹲着过。"),3.8f);
    }
    LocalEcho(Before);
    if(Booth.Done() && Booth.Tail>=4.)AtTrialEnd=true;
}

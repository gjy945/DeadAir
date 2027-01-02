#include "DAStation.h"
#include "CrewClock.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/World.h"

using DACrewClock::EncodeTravel;
using DACrewClock::LocalClock;

void ADADesk::JourneyRay(ADADesk* Reader,AActor* Target,FVector Eye,FVector Sight) {
    auto* Operator=CastChecked<ADAOperator>(Reader->GetPawn());
    const auto Where=Target?Target->GetActorLocation():Eye;
    if(InKarst){KarstOperate(Reader,Target);return;}
    if(InGrove){GroveOperate(Reader,Target);return;}
    if(InEcho){EchoOperate(Reader,Target);return;}
    if(InArchive){ArchiveOperate(Reader,Target);return;}
    if(InBath){
        PoolOperate(Reader,Target);
#if WITH_EDITOR
        if(FParse::Param(FCommandLine::Get(),TEXT("DACrewPontoon")))
            UE_LOG(LogTemp,Display,TEXT("CrewCheck mooring hit %s eye=%s pitch=%.3f yaw=%.3f seat=%d"),
                *GetNameSafe(Target),*Eye.ToString(),Sight.Rotation().Pitch,Sight.Rotation().Yaw,Reader->PoolSeat);
#endif
        return;
    }
    if(InSpring){RillOperate(Reader,Target);return;}
    if(InSummit){UseSummit(Target,Reader);return;}
    if(InAerie){UseAerie(Target,Reader);return;}
    if(InCourt){CourtOperate(Target,Reader,Eye,Sight);return;}
    if(InBeacon){UseBeacon(Target,Reader);return;}
    if(InStrand){ShoreOperate(Target,Reader,Sight);return;}
    if(InAirport) {
        const auto Act=TerminalRay(Target,Operator,Reader->Air.Viewing,Eye,Sight);
        AirportOperate(Act,Reader,Where);
    } else if(InDesert) {
        const auto Act=SandRay(Target,Operator,Reader->Erg.Viewing,Eye,Sight);
#if WITH_EDITOR
        if(FParse::Param(FCommandLine::Get(),TEXT("DACrewCaravan")))
            UE_LOG(LogTemp,Display,TEXT("CrewCheck camp hit %s eye=%s pitch=%.3f yaw=%.3f tool=%d"),
                *GetNameSafe(Target),*Eye.ToString(),Sight.Rotation().Pitch,Sight.Rotation().Yaw,int(Act.Id));
#endif
        DesertOperate(Act,Reader,Where);
    }
}

void ADADesk::ClientJourneySound_Implementation(FName Sound,FVector_NetQuantize At,float Volume,bool Step) {
    if(InAirport || InDesert || InSummit || InAerie || InCourt || InStrand || InBeacon || InDive || InKarst || InGrove || InSpring || InBath || InArchive || InEcho)BaySound(Sound,At,Step?Volume*FieldPrefs.FootVolume:Volume);
}
void ADADesk::JourneySound(FName Sound,FVector At,float Volume,bool Step) {
    BaySound(Sound,At,Step?Volume*FieldPrefs.FootVolume:Volume);
    if(!InCrew() || !HasAuthority())return;
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
            Peer->ClientJourneySound(Sound,At,Volume,Step);
}

void ADADesk::SaveFlight(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    auto& F=Frame.Flight;
    F.Clock=Air.Time;
    F.State=uint32(Air.Step)|(Air.Bag<<4)|(Air.Row<<7)|(Air.Wing<<9)|(Air.Tail<<10)|(Air.Minute<<12)|
        (Air.InLost<<15)|(Air.Revealed<<16)|((Air.Direction<0)<<17)|(Reader->Air.Viewing<<18)|
        (Air.Dispatched<<19)|(Air.Scanned<<20);
    F.CargoMm=FMath::RoundToInt(Air.Travel*10.);
    F.CoverMs=FMath::RoundToInt(Air.Cover*1000.);
    F.Arm=FMath::RoundToInt(Air.Arm*10000.);
    F.Belt=FMath::RoundToInt(Air.Walk*10.);
    F.Boarding=FMath::RoundToInt(FMath::Max(0.,Air.Countdown)*32.);
    F.Gate=EncodeTravel<uint8>(Air.Open);
    F.Seal=EncodeTravel<uint8>(Air.Seal);
    F.Alarm=EncodeTravel<uint8>(Air.Camera/2.4);
}

void ADADesk::ReceiveFlight(float Dt) {
    const auto& F=Shared.Flight;
    const uint32 S=F.State;
    Air.Step=DAAir::Phase(S&15);
    Air.Bag=(S>>4)&7;Air.Row=(S>>7)&3;Air.Wing=(S>>9)&1;
    Air.Tail=(S>>10)&3;Air.Minute=(S>>12)&7;
    Air.InLost=S&(1<<15);Air.Revealed=S&(1<<16);
    Air.Direction=(S&(1<<17))?-1:1;
    Air.Viewing=S&(1<<18);
    Air.Time=LocalClock(Air.Time,F.Clock,Dt,!HasFrame,PlayerState);
    const double Gap=FMath::Clamp(Air.Time-F.Clock,0.,.14);
    Air.Dispatched=S&(1<<19);Air.Scanned=S&(1<<20);
    Air.Travel=F.CargoMm*.1;Air.Cover=F.CoverMs*.001;
    if(Gap>0.)Air.AdvanceCargo(Gap);
    Air.Walk=FMath::Fmod(F.Belt*.1+Gap*DAAir::CrossSpeed*Air.Direction+4440.,4440.);
    Air.Arm=F.Arm*.0001;
    Air.Countdown=FMath::Max(0.,F.Boarding/32.-26.*Gap);
    Air.Open=F.Gate/255.;Air.Seal=F.Seal/255.;Air.Camera=F.Alarm*(2.4/255.);
    if(!HasFrame)FlightSigns();
    AirportAmbience(Dt);
}

void ADADesk::SaveErg(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    auto& F=Frame.Erg;
    F.Clock=Erg.Time;
    static_assert(UE_ARRAY_COUNT(F.Pools)==DAErg::PatchCount);
    for(int I=0;I<DAErg::PatchCount;++I) {
        const auto& Patch=Erg.Pool[I];
        // Reader->Shared persists across publications. A dry slot must revoke its old expiry.
        if(Patch.Until<=Erg.Time){F.Pools[I]=FDAWetSand{};continue;}
        F.Pools[I].X=FMath::RoundToInt(Patch.Centre.X);
        F.Pools[I].Y=FMath::RoundToInt(Patch.Centre.Y);
        F.Pools[I].Ticks=FMath::CeilToInt((Patch.Until-Erg.Time)*20.);
    }
    F.State=uint32(Erg.At)|(Erg.Key<<4)|(Erg.Star<<6)|(Erg.Large<<8)|(Erg.Small<<11)|
        (Erg.Aligned<<13)|(Erg.Measured<<14)|(Erg.InStorm<<15)|(Reader->Erg.Water<<16)|
        (Reader->Erg.Viewing<<18)|(Reader->Erg.Warned<<19);
    F.Gust=FMath::RoundToInt(Erg.Plume*1000.);
    F.Heat=EncodeTravel<uint8>(Reader->Erg.Heat);
    F.Bolt=EncodeTravel<uint8>(Erg.Bolt);
    F.Float=EncodeTravel<uint8>(Erg.Float);
    F.Flag=EncodeTravel<uint8>(Erg.Flag);
    F.Rock=EncodeTravel<uint8>(Erg.Rock);
    for(int I=0;I<Spirits.Num() && I<4;++I) {
        const auto& S=Spirits[I];
        auto& T=F.Spirits[I];
        T.Feet=S.Feet;
        T.Yaw=FRotator::CompressAxisToByte(S.Angle);
        T.Motion=int(S.Pursuit)|(S.Wet<<1)|(!S.Trail.IsEmpty()<<2);
        T.Emergence=EncodeTravel<uint8>(S.Rise);
        T.Stride=EncodeTravel<uint8>(FMath::Frac(S.Stride));
    }
}

void ADADesk::ReceiveErg(float Dt) {
    const auto& F=Shared.Erg;
    const uint32 Bits=F.State;
    Erg.Time=LocalClock(Erg.Time,F.Clock,Dt,!HasFrame,PlayerState);
    for(int I=0;I<DAErg::PatchCount;++I) {
        const auto& Patch=F.Pools[I];
        Erg.Pool[I]={{double(Patch.X),double(Patch.Y)},Patch.Ticks?F.Clock+Patch.Ticks*.05:0.};
    }
    Erg.At=DAErg::Step(Bits&15);Erg.Key=(Bits>>4)&3;Erg.Star=(Bits>>6)&3;
    Erg.Large=(Bits>>8)&7;Erg.Small=(Bits>>11)&3;Erg.Aligned=Bits&(1<<13);
    Erg.Measured=Bits&(1<<14);Erg.InStorm=Bits&(1<<15);
    Erg.Water=(Bits>>16)&3;Erg.Viewing=Bits&(1<<18);Erg.Warned=Bits&(1<<19);
    Erg.Heat=F.Heat/255.;Erg.Bolt=F.Bolt/255.;Erg.Float=F.Float/255.;
    Erg.Flag=F.Flag/255.;Erg.Rock=F.Rock/255.;
    Erg.Plume=FMath::Max(0.,F.Gust*.001-FMath::Clamp(Erg.Time-F.Clock,0.,.14));
    for(int I=0;I<Spirits.Num() && I<4;++I) {
        auto& S=Spirits[I];
        const auto& T=F.Spirits[I];
        const auto Angle=FRotator::DecompressAxisFromByte(T.Yaw);
        const double Step=T.Stride/255.;
        // The hidden interval is the only time a spirit can return to its
        // den. In sight, interpolate the short way around both cyclic axes.
        if(!HasFrame || !T.Emergence || S.Rise==0.) {
            S.Feet=T.Feet;S.Angle=Angle;S.Stride=Step;
        } else {
            const double Alpha=1.-FMath::Exp(-23.*Dt);
            S.Feet=FMath::Lerp(S.Feet,FVector(T.Feet),Alpha);
            S.Angle+=Alpha*FMath::FindDeltaAngleDegrees(S.Angle,double(Angle));
            const double Gap=Step-FMath::Frac(S.Stride);
            S.Stride+=Alpha*(Gap-FMath::RoundToDouble(Gap));
            if(S.Stride<0.)S.Stride+=1.;
        }
        S.Rise=T.Emergence/255.;S.Pursuit=T.Motion&1;S.Wet=T.Motion&2;S.MirroredWalk=T.Motion&4;
        PoseSpirit(S);
    }
    if(!HasFrame && Erg.At!=DAErg::Step::Camp)DesertNotice(DAErg::Reply::Hint,GetPawn()->GetActorLocation(),this);
    DesertAmbience(Dt);
}

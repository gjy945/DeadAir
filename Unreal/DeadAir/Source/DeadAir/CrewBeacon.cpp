#include "DAStation.h"
#include "CrewClock.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

void ADADesk::SaveBeacon(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Cape;
    F.Time=Watch.Time;
    F.State=Watch.LongBeat | Watch.Order<<2 | Watch.Leak<<4 | (Watch.Hand+1)<<5 | (Watch.Decoy+1)<<8 |
        Watch.Heard<<10 | Watch.Found<<11 | Watch.Copied<<12 | Watch.Recording<<13 | Watch.Grounded<<14 |
        Watch.Off<<15 | Watch.Running<<16 | Watch.Shut[0]<<17 | Watch.Shut[1]<<18 | Watch.Full<<19 |
        Watch.Done<<20 | Reader->PinnedAtCape<<21 | Reader->ChasedAtCape<<22 | Watch.BellFrame()<<23;
    F.Heading=FRotator::CompressAxisToShort(Watch.Yaw);
    F.Tilt=FRotator::CompressAxisToShort(Watch.Aim);
    F.Fuse=FMath::RoundToInt(Watch.Trip*1000.);
    F.Fog=EncodeTravel<uint8>(QuietSea);
    for(int I=0;I<Ghouls.Num() && I<5;++I) {
        const auto& S=Ghouls[I];
        auto& T=F.Scouts[I];
        T.Feet=S.Feet;
        T.Yaw=FRotator::CompressAxisToByte(S.Angle);
        T.Motion=int(S.Pursuit) | S.Bait<<1 | (!S.Trail.IsEmpty())<<2 | S.LongStun<<3;
        T.Emergence=EncodeTravel<uint8>(S.Stunned/DABeacon::ReplayWindow);
        T.Stride=EncodeTravel<uint8>(FMath::Frac(S.Stride));
    }
}

void ADADesk::ReceiveBeacon(float Dt) {
    const auto& F=Shared.Cape;
    const uint32 S=F.State;
    Watch.Time=DACrewClock::LocalClock(Watch.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Age=FMath::Clamp(Watch.Time-F.Time,0.,.15);
    Watch.LongBeat=S&3;Watch.Order=(S>>2)&3;Watch.Leak=(S>>4)&1;
    Watch.Hand=int((S>>5)&7)-1;Watch.Decoy=int((S>>8)&3)-1;
    Watch.Heard=S&(1<<10);Watch.Found=S&(1<<11);Watch.Copied=S&(1<<12);
    Watch.Recording=S&(1<<13);Watch.Grounded=S&(1<<14);Watch.Off=S&(1<<15);
    Watch.Running=S&(1<<16);Watch.Shut[0]=S&(1<<17);Watch.Shut[1]=S&(1<<18);
    Watch.Full=S&(1<<19);Watch.Done=S&(1<<20);
    PinnedAtCape=S&(1<<21);ChasedAtCape=S&(1<<22);
    Watch.ReadBell(S>>23,Age);
    Watch.Trip=FMath::Max(0.,F.Fuse*.001-Age);
    Watch.Yaw=DABeacon::Wrap(FRotator::DecompressAxisFromShort(F.Heading)+
        (Watch.Sweeping() && !Watch.Diverted()?DABeacon::Sweep*Age:0.));
    Watch.Aim=DABeacon::Wrap(FRotator::DecompressAxisFromShort(F.Tilt));
    if(!HasFrame && Watch.Off)QuietSea=FMath::Min(.999,F.Fog/255.);
    const double Blend=HasFrame?1.-FMath::Exp(-24.*Dt):1.;
    for(int I=0;I<Ghouls.Num() && I<5;++I) {
        auto& Mob=Ghouls[I];
        const auto& T=F.Scouts[I];
        Mob.Feet=FMath::Lerp(Mob.Feet,FVector(T.Feet),Blend);
        Mob.Angle+=Blend*DABeacon::Wrap(FRotator::DecompressAxisFromByte(T.Yaw)-Mob.Angle);
        const double Gap=T.Stride/255.-FMath::Frac(Mob.Stride);
        Mob.Stride+=Blend*(Gap-FMath::RoundToDouble(Gap));
        if(Mob.Stride<0.)Mob.Stride+=1.;
        Mob.Stunned=FMath::Max(0.,T.Emergence*(DABeacon::ReplayWindow/255.)-Age);
        Mob.Pursuit=T.Motion&1;Mob.Bait=T.Motion&2;Mob.MirroredWalk=T.Motion&4;Mob.LongStun=T.Motion&8;
    }
    CapeLocal(Dt);
}

void ADADesk::TickCapeCrew(float Delta) {
    if(Watch.Done || !GetPawn())return;
    const auto People=LivingReaders();
    const FVector Well(-1500.,4000.,532.);
    auto Active=[](ADADesk* Peer) {
        return Peer && Peer->GetPawn() && !Peer->Fallen() && Peer->CanHoldEquipment();
    };
    // Advance the beam and the five castaways just once per world step.
    // Only the player caught by the current hand loses movement.
    for(double Left=Delta;Left>1.e-6;) {
        const double Dt=FMath::Min(Left,1./30.);
        Left-=Dt;
        if(Watch.Held() && !Active(Captive.Get()))ReleaseGrip();
        MoveCastaways(Dt);
        FVector Target=FVector::ZeroVector;
        if(Watch.Grounded) {
            if(auto* Bait=Landmark(Watch.Decoy?TEXT("CapeDecoy1"):TEXT("CapeDecoy0")))
                Target=Bait->GetActorLocation();
        } else if(const auto* Victim=Captive.Get())Target=Victim->GetPawn()->GetActorLocation();
        const auto Axis=(Target-FVector(0.,0.,DABeacon::LensZ*100.)).Rotation();
        BeaconEvent(Watch.Turn(Dt,Axis.Yaw,Axis.Pitch),Target);
        // The microphone hears feet close to the well. A distant teammate
        // can keep repairing the pump while someone else makes the tape.
        bool Quiet=Active(TapeReader.Get()) &&
            FVector::Dist2D(TapeReader->GetPawn()->GetActorLocation(),Well)<315.;
        for(auto* Peer:People) {
            if(!Active(Peer))continue;
            auto* Agent=CastChecked<ADAOperator>(Peer->GetPawn());
            const auto Here=Agent->GetActorLocation();
            const bool Safe=DABeacon::SafeDeck(Here.X*.01,Here.Y*.01);
            if(Peer->OnDeck && !Safe && !Watch.Off)
                Peer->ClientInfo(TEXT("塔灯正往这边扫。找石墙，站到背光面。"),4.f);
            Peer->OnDeck=Safe;
            Peer->CapeGrace=FMath::Max(0.,Peer->CapeGrace-Dt);
            Peer->ChasedAtCape=Ghouls.ContainsByPredicate([Agent](const FCastaway& S){
                return S.Pursuit && !S.Bait && S.Quarry.Get()==Agent;
            });
            const FVector Eye=Agent->IsLocallyControlled()?Agent->Eye->GetComponentLocation():
                Here+FVector(0,0,Agent->bIsCrouched?47.:70.);
            const bool Lit=!Safe && (BeaconLit(Eye,Agent) || BeaconLit(Here,Agent));
            if(Lit && !Peer->LightAlarm && Peer->CapeGrace<=0. && !Peer->PinnedAtCape)
                Peer->ClientInfo(TEXT("快躲到阴影里！"),1.5f);
            Peer->LightAlarm=Lit;
            const bool Drowned=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()< -105.;
            if(Drowned || Watch.Expose(Dt,Lit,Peer->CapeExposure,Peer->CapeGrace)==DABeacon::Event::Burn) {
                if(Peer->PinnedAtCape)ReleaseGrip();
                JourneySound(Drowned?TEXT("Puddle"):TEXT("SwitchArc"),Here,1.f);
                DieHere(Agent);
                if(TapeReader.Get()==Peer)Quiet=false;
            } else if(FVector::Dist2D(Here,Well)<315. && Agent->GetVelocity().Size2D()>=56.)Quiet=false;
        }
        const auto At=Watch.Recording?Well:FVector(-2800,-3400,510);
        BeaconEvent(Watch.Equipment(Dt,Quiet),At);
    }
    CapeLocal(Delta);
}

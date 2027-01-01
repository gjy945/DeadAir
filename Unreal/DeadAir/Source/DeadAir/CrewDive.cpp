#include "DAStation.h"
#include "CrewClock.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "EngineUtils.h"

namespace {
using DiveSignal=DADive::Result;
using Depth=DADive::Stage;
const FVector Projector(7.47,6.13,-49.1);
uint16 PackAim(FRotator R) {
    return FRotator::CompressAxisToByte(R.Yaw) | FRotator::CompressAxisToByte(R.Pitch)<<8;
}
FRotator UnpackAim(uint16 R) {
    return FRotator(FRotator::DecompressAxisFromByte(R>>8),FRotator::DecompressAxisFromByte(R&255),0.).GetNormalized();
}
}

double ADAOperator::RoomTilt()const {return ((DivePose>>16)&255)/255.;}
FQuat ADAOperator::DiverLook()const {
    return FRotator(-90.*RoomTilt(),0.,0.).Quaternion()*UnpackAim(uint16(DivePose)).Quaternion();
}
void ADADesk::SeaPose(ADAOperator* Person) {
    const bool Surface=Dive.Swimming() && Person->GetActorLocation().Z>122.;
    Person->DivePose=uint32(PackAim(GetControlRotation())) |
        (uint32(DACrewClock::EncodeTravel<uint8>(Dive.Tilt()))<<16) | (1u<<24) |
        (uint32(Dive.Swimming() && !Surface)<<25) | (uint32(Dive.NeedsAir())<<26) |
        (uint32(Dive.Moving())<<27) | (uint32(AtAirPocket)<<28) | (uint32(Dive.Grip)<<29);
}
void ADADesk::DiverSpawn() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Custom,7);
    if(IsLocalController()) {
        Agent->SetActorLocation({0,8,1112});
        SetControlRotation({-8.,0.,0.});
    } else {
        auto* Lead=FloorDesk();
        Dive.ReadSea(Lead->Dive);
        ClientSetLocation(Agent->GetActorLocation(),FRotator(-8.,0.,0.));
    }
    SeaPose(Agent);
    Agent->ForceNetUpdate();
}

// The same compressed movement input that predicts a walking step predicts
// the full three-dimensional stroke. There are no client position RPCs.
// In the flat the spare X axis encodes the duck key, never forward speed.
void ADADesk::DiveControls(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* M=CastChecked<UDAStride>(Agent->GetCharacterMovement());
    if(M->MovementMode!=MOVE_Custom || M->CustomMovementMode!=7)M->SetMovementMode(MOVE_Custom,7);
    if(Dive.Moving() || Dive.Aiming || AtAirPocket || (!HasAuthority() && !HasFrame))return;
    auto Axis=[&](FName A,FName B){return double(Held(A))-double(Held(B));};
    const FRotator Yaw(0.,GetControlRotation().Yaw,0.);
    FVector Wish=(Dive.Swimming()?GetControlRotation():Yaw).Vector()*Axis(TEXT("Forward"),TEXT("Back"))+
                 Yaw.RotateVector(FVector::RightVector)*Axis(TEXT("Right"),TEXT("Left"));
    if(Dive.Swimming())Wish.Z+=Axis(TEXT("Jump"),TEXT("Duck"));
    else {
        Wish=FRotator(-90.,0.,0.).RotateVector(Wish);
        Wish.X=Held(TEXT("Duck"))?-.25:0.;
    }
    M->Sprint=Held(TEXT("Run")) && !Wish.IsNearlyZero();
    Agent->AddMovementInput(Wish.GetClampedToMaxSize(1.),1.f,true);
}
void UDAStride::PhysCustom(float DeltaTime,int32 Iterations) {
    if(CustomMovementMode!=7){Super::PhysCustom(DeltaTime,Iterations);return;}
    if(!HasValidData() || DeltaTime<MIN_TICK_TIME || CharacterOwner->GetLocalRole()==ROLE_SimulatedProxy)return;
    auto* Desk=Cast<ADADesk>(CharacterOwner->GetController());
    Velocity=FVector::ZeroVector;
    if(!Desk || !Desk->InDive || Desk->Fallen() || Desk->Dive.Done ||
       Desk->Dive.Moving() || Desk->Dive.Aiming || Desk->AtAirPocket)return;
    FVector Wish=Acceleration.GetSafeNormal();
    const bool Duck=!Desk->Dive.Swimming() && Wish.X<-.06;
    if(!Desk->Dive.Swimming()) {Wish.X=0.;Wish.Normalize();}
    const bool Surge=Desk->Dive.Swimming() && !Desk->Dive.Grip &&
        UpdatedComponent->GetComponentLocation().Z< -860. && UpdatedComponent->GetComponentLocation().Z> -1940.;
    if(!Surge && Wish.IsNearlyZero() && (Desk->Dive.Swimming() || (!Duck && UpdatedComponent->GetComponentLocation().X>=-.01)))return;
    const FVector At=UpdatedComponent->GetComponentLocation();
    Desk->DivePhysics(DeltaTime,Wish,Sprint,Duck);
    Velocity=(UpdatedComponent->GetComponentLocation()-At)/DeltaTime;
}
void ADADesk::DivePhysics(double Dt,FVector Input,bool Fast,bool Duck) {
    const int N=FMath::Max(1,FMath::CeilToInt(60.*Dt));
    const FVector From=GetPawn()->GetActorLocation();
    for(int I=0;I<N;++I)DiveTravel(Dt/N,Input,Fast,Duck);
    const auto Here=GetPawn()->GetActorLocation();
    const double Travel=FVector::Dist(Here,From)*.01;
    if(HasAuthority() && Travel>Dt*.07 && (Dive.Swimming() || !Input.IsNearlyZero())) {
        if(!Input.IsNearlyZero() && !Dive.Grip) {
            LastStroke=Dive.Time;
            if(Fast)LastBoost=Dive.Time;
        }
        DiveFootage(Travel,Here*.01);
    }
}

void ADADesk::SaveDive(FDAWatchFrame& Frame,const ADADesk* Peer)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Sea;
    const auto& Body=Peer->Dive;
    F.Bits=uint32(Body.Where) | Dive.Tied<<2 | Dive.Open<<3 | Dive.Loose<<4 | Dive.Clear<<5 |
        Dive.Set<<6 | Dive.Torn<<7 | Dive.Done<<8 | Body.Spear<<9 | Body.Aiming<<10 |
        Body.Charged<<11 | (Dive.Track>0.)<<12 | (Dive.Gleam>0.)<<13 |
        AimOccupied<<14 | HasHarpoon<<15 | Peer->FinFocus<<16 | Peer->JawFocus<<17 |
        Peer->AtAirPocket<<18 | (FVector::Dist(DiverFish,DiverLast)<2.4)<<19 | (uint32(Body.Grip)<<20);
    F.Time=Dive.Time;
    F.Tank=FMath::RoundToInt(Body.Breath*500.);
    F.Slide=EncodeTravel<uint8>(Body.Slide);
    F.Tip=EncodeTravel<uint8>(Dive.Fall/1.65);
    F.Tar=EncodeTravel<uint8>(Body.Tar/3.3);
    F.Lure=EncodeTravel<uint8>(Dive.Lure/19.);
    F.Rest=EncodeTravel<uint8>(Body.Winded/12.);
    F.Echo=EncodeTravel<uint8>(Dive.Echo/16.);
    F.Start=Peer->DiveFrom*100.;
    F.Light=(AimOccupied?LureSight:GlowEnd)*100.;
    F.Fin=DiverFish*100.;F.Jaw=DarkFish*100.;
    F.Tail=PackAim(DiverFace);F.Gills=PackAim(DarkFace);
}
void ADADesk::ReceiveDive(float Dt) {
    const auto& F=Shared.Sea;
    const uint32 S=F.Bits;
    const auto Previous=Dive.Where;
    Dive.Time=DACrewClock::LocalClock(Dive.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Transit=FMath::Clamp(Dive.Time-F.Time,0.,.15);
    Dive.Where=Depth(S&3);Dive.Tied=S&4;Dive.Open=S&8;Dive.Loose=S&16;Dive.Clear=S&32;
    Dive.Set=S&64;Dive.Torn=S&128;Dive.Done=S&256;Dive.Spear=S&512;
    Dive.Aiming=S&1024;Dive.Charged=S&2048;Dive.Track=bool(S&4096);Dive.Gleam=bool(S&8192);
    AimOccupied=S&(1<<14);HasHarpoon=S&(1<<15);
    FinFocus=S&(1<<16);JawFocus=S&(1<<17);AtAirPocket=S&(1<<18);
    Dive.Grip=(S>>20)&3;
    Dive.Breath=F.Tank*.002;
    Dive.Slide=FMath::Min(1.,F.Slide/255.+Transit/2.36);
    Dive.Fall=F.Tip==255?1.65:F.Tip*(1.65/255.);
    Dive.Tar=F.Tar*(3.3/255.);Dive.Winded=F.Rest*(12./255.);Dive.Echo=F.Echo*(16./255.);
    Dive.Lure=FMath::Max(0.,F.Lure*(19./255.)-Transit);
    DiveFrom=FVector(F.Start)*.01;
    if(AimOccupied)LureSight=FVector(F.Light).GetSafeNormal();else GlowEnd=FVector(F.Light)*.01;
    const double Blend=HasFrame?1.-FMath::Exp(-25.*Dt):1.;
    DiverFish=FMath::Lerp(DiverFish,FVector(F.Fin)*.01,Blend);
    DarkFish=FMath::Lerp(DarkFish,FVector(F.Jaw)*.01,Blend);
    DiverFace=FMath::Lerp(DiverFace,UnpackAim(F.Tail),Blend);
    DarkFace=FMath::Lerp(DarkFace,UnpackAim(F.Gills),Blend);
    DiverLast=(S&(1<<19))?DiverFish:DiverFish+FVector(5,0,0);
    if(!Fallen()) {
        if(Dive.Moving() || Previous==Depth::Ascending || Previous==Depth::Descending)DiveSlide();
        if(HasFrame && Previous==Depth::Descending && Dive.Swimming())
            Say(Binding(TEXT("Jump")).GetDisplayName().ToString()+TEXT(" 上浮    ")+
                Binding(TEXT("Duck")).GetDisplayName().ToString()+TEXT(" 下潜。浮标下面拴着东西。"),6.f);
        DiveHint(GetPawn()->GetActorLocation()*.01);
        PlaceDiveEye();
    }
    PoseDive();
}

ADAOperator* ADADesk::LowPartner(FVector Sight)const {
    if(!GetPawn() || !Dive.CanGive() || Fallen() || AtAirPocket)return nullptr;
    const FVector At=GetPawn()->GetActorLocation();
    ADAOperator* Pick=nullptr;
    double Best=.855;
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
        auto* Person=*It;
        if(Person==GetPawn() || Person->Fallen || !(Person->DivePose&(1u<<26)))continue;
        const auto Delta=Person->GetActorLocation()-At;
        const double Dot=Sight.Dot(Delta.GetSafeNormal());
        if(Delta.SizeSquared()>FMath::Square(220.) || Dot<=Best)continue;
        if(GetWorld()->LineTraceTestByChannel(At,At+Delta,ECC_Visibility,FCollisionQueryParams(NAME_None,true,GetPawn())))continue;
        Best=Dot;Pick=Person;
    }
    return Pick;
}
void ADADesk::DiveReach(ADADesk* Reader,FVector Sight) {
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || Reader->Dive.Moving() || Reader->AtAirPocket || Dive.Done)return;
    auto& Body=Reader->Dive;
    if(Reader!=this)Body.ReadSea(Dive);
    APawn* Person=Reader->GetPawn();
    const FVector Origin=Person->GetActorLocation();
    const FVector Forward=FRotator(-90.*Body.Tilt(),0.,0.).RotateVector(Sight.GetSafeNormal());
    const FCollisionQueryParams Params(NAME_None,true,Person);
    DiveSignal Result=DiveSignal::None;
    if(Body.Aiming) {
        if(PilotLamp.Get()!=Reader)return;
        const auto Start=Projector+Forward*1.6;
        const auto End=Projector+Forward*18.;
        FHitResult Hit;
        const bool Blocked=GetWorld()->LineTraceSingleByChannel(Hit,Start*100.,End*100.,ECC_Visibility,Params);
        GlowEnd=Blocked?Hit.ImpactPoint*.01-Forward*.58:End;
        const bool Good=FVector::Dist(GlowEnd,Projector)>10. && FVector::Dist(GlowEnd,FVector(-12,-6,-63))>26. &&
                        GlowEnd.Z< -39. && GlowEnd.Z> -65. && FVector::Dist(Origin*.01,Projector)<4.;
        Result=Body.Throw(Good);
        PilotLamp.Reset();AimOccupied=false;
    } else if(auto* Buddy=Reader->LowPartner(Forward)) {
        auto* Partner=Cast<ADADesk>(Buddy->GetController());
        if(Partner && !Partner->AtAirPocket && Body.Equalize(Partner->Dive)) {
            JourneySound(TEXT("BleedHiss"),Buddy->GetActorLocation(),.82f);
            Reader->ClientInfo(TEXT("气分好了，留意自己的压力表。"),2.6f);
            Partner->ClientInfo(TEXT("队友接上了备用气管。"),2.6f);
            Partner->SeaPose(Buddy);
        }
        return;
    } else if(Body.Grip) {
        Result=Body.Hand(0,0.);
    } else {
        FHitResult Hit;
        GetWorld()->LineTraceSingleByChannel(Hit,Origin,Origin+Forward*246.,ECC_Visibility,Params);
        AActor* Device=NearbyGear(Origin,Forward,Hit);
        if(!Device)Device=Hit.GetActor();
        if(Device && Device->IsHidden())Device=nullptr;
        if(Device && (Device->ActorHasTag(TEXT("Torch")) || Supplies.Contains(Device))) {
            CrewUse(Reader,Device);return;
        }
        const FName Key=Device && !Device->Tags.IsEmpty()?Device->Tags[0]:NAME_None;
        if(Key==TEXT("DiveReel"))Result=Body.Tie();
        else if(Key==TEXT("DiveDoor") || Key==TEXT("DiveRight"))Result=Body.Door();
        else if((Key==TEXT("DiveGrip") && Body.Where==Depth::Flat) || (Key==TEXT("DiveFoot") && Body.Swimming())) {
            Reader->DiveFrom=Origin*.01;Result=Body.Rope();
        } else if(Key==TEXT("DiveSpear") && !Harpoon.IsValid()) {
            Result=Body.Salvage();
            if(Result==DiveSignal::Barbed){Harpoon=Reader;HasHarpoon=true;}
        } else if(Key==TEXT("DiveGong"))Result=Body.Sound();
        else if(Key==TEXT("DiveWinch"))Result=Body.Winch();
        else if(Key==TEXT("DiveAir"))Result=Body.Bottle();
        else if(Key==TEXT("DiveAim")) {
            if(AimOccupied) {Reader->ClientInfo(TEXT("队友正在瞄准。"),1.6f);return;}
            Result=Body.Project();
            if(Result==DiveSignal::Hook) {
                PilotLamp=Reader;AimOccupied=true;LureSight=Forward;SightTimeout=Dive.Time+22.;
            }
        } else {
            const FVector Ray=DiverFish-Origin*.01;
            if(!GetWorld()->LineTraceTestByChannel(Origin,DiverFish*100.,ECC_Visibility,Params))
                Result=Body.Strike(Ray.Size(),Forward.Dot(Ray.GetSafeNormal()));
            if(Result==DiveSignal::None)Result=Body.Hand(Reader->DiveCord(Forward),Origin.Z*.01);
        }
    }
    if(Result==DiveSignal::None)return;
    // Copy only the machine and animal state back. Air, injury, rope
    // position, hand and recovery always stay with the operator.
    if(Reader!=this)Dive.ReadSea(Body);
    if(Result==DiveSignal::Repel || Result==DiveSignal::Ring)FinTarget.Reset();
    DiveEvent(Result,Reader);
    PoseDive();
}
void ADADesk::TickDiveCrew(float Dt) {
    if(!GetPawn() || Dive.Done)return;
    const auto People=LivingReaders();
    auto Active=[&](ADADesk* Peer) {
        return Peer && People.Contains(Peer) && !Peer->Fallen() && Peer->CanHoldEquipment();
    };
    if(AimOccupied && (!Active(PilotLamp.Get()) || Dive.Time>SightTimeout)) {
        if(PilotLamp.IsValid()) {
            PilotLamp->Dive.Aiming=false;
            if(Active(PilotLamp.Get()))PilotLamp->ClientInfo(TEXT("探灯松开了，可以重新瞄。"),2.);
        }
        PilotLamp.Reset();AimOccupied=false;
    }
    if(HasHarpoon && !Active(Harpoon.Get())) {
        if(Harpoon.IsValid())Harpoon->Dive.Spear=false;
        Harpoon.Reset();HasHarpoon=false;
    }
    if(AimOccupied)LureSight=PilotLamp->GetControlRotation().Vector();
    for(double Remaining=Dt;Remaining>1.e-6;) {
        const double Step=FMath::Min(1./60.,Remaining);
        Remaining-=Step;
        const double Previous=Dive.Fall;
        DiveEvent(Dive.SeaStep(Step));
        if(Previous<1.47 && Dive.Fall>=1.47)JourneySound(TEXT("Puddle"),FVector(11,42,5),1.f);
        for(auto* Peer:People) {
            if(!Active(Peer))continue;
            auto& Body=Peer->Dive;
            if(Peer!=this)Body.ReadSea(Dive);
            const bool Sliding=Body.Moving();
            const auto Here=Peer->GetPawn()->GetActorLocation()*.01;
            if(Peer->AtAirPocket)continue;
            const auto Outcome=Body.DiverStep(Step,Here.Z,Dive.Time-Peer->LastBoost<.14);
            if(Sliding)Peer->DiveSlide();
            if(Outcome!=DiveSignal::None)DiveEvent(Outcome,Peer);
            if(!Peer->Fallen() && Dive.Torn && Body.Swimming() && Here.X< -17.25 && Here.X> -22. &&
                FMath::Abs(Here.Y+6.)<1.62 && Here.Z< -62.1 && Here.Z> -65.8) {
                Peer->AtAirPocket=true;
                Peer->GetPawn()->GetMovementComponent()->StopMovementImmediately();
                Peer->ClientInfo(TEXT("能喘气了。等还在水里的人过来。"),5.f);
            }
        }
        HuntDive(Step,FVector::ZeroVector,false,false);
    }
    int Here=0,InWater=0;
    ADADesk* Last=nullptr;
    for(auto* Peer:People) {
        if(!Active(Peer))continue;
        Peer->FinFocus=FinTarget.Get()==Peer && Dive.Track>0.;
        Peer->JawFocus=JawTarget.Get()==Peer && Dive.Gleam>0. && !Dive.Set;
        Peer->SeaPose(CastChecked<ADAOperator>(Peer->GetPawn()));
        if(Peer->AtAirPocket){++Here;Last=Peer;}
        else ++InWater;
    }
    if(Here && !InWater) {
        Dive.Done=true;
        DiveEvent(DiveSignal::Escape,Last);
    }
    if(!Fallen()){PlaceDiveEye();DiveHint(GetPawn()->GetActorLocation()*.01);}
    PoseDive();
}

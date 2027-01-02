#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

void ADADesk::PoseCastaways() {
    for (int I=0;I<Ghouls.Num();++I) {
        auto& S=Ghouls[I];
        if (!S.Body.IsValid())continue;
        auto* Body=S.Body.Get();
        const bool Grip=Watch.Hand==I || (S.Bait && Watch.Grounded);
        const bool Still=S.Trail.IsEmpty() && !S.Pursuit && !S.MirroredWalk;
        Body->SetVisibility(QuietSea<.92);
        const double Phase=Watch.Off?5.3+FMath::Min(.99,QuietSea*4.6):S.Stunned>0.?FMath::Min(6.29,5.3+((S.LongStun?DABeacon::ReplayWindow:DABeacon::NormalStun)-S.Stunned)*1.32):
            Grip?4.2+FMath::Frac(Watch.Time*1.1):
            Still?FMath::Fmod(Watch.Time+I*.41,3.):3.1+FMath::Frac(S.Stride);
        FVector Nose=S.Feet+FRotator(0.,S.Angle,0).Vector()*51.;
        const double Tilt=DuneHeight(Nose)?FMath::Clamp((Nose-S.Feet).Rotation().Pitch,-24.,24.):0.;
        Body->SetWorldLocationAndRotation(S.Feet,FRotator(0.,S.Angle-90.,-Tilt));
        Body->SetPosition(Phase,false);
    }
}

void ADADesk::MoveCastaways(double Dt) {
    const auto People=LivingReaders();
    for (int I=0;I<Ghouls.Num();++I) {
        auto& S=Ghouls[I];
        if (S.Stunned>0.) {S.Stunned=FMath::Max(0.,S.Stunned-Dt);continue;}
        if (Watch.Hand==I)continue;
        const bool Lure=Watch.Decoy==I;
        if (Lure!=S.Bait) {S.NextPath=0.;S.Trail.Reset();S.Search=S.Memory=S.Listen=0.;S.Pursuit=false;}
        S.Bait=Lure;
        if (Watch.Off) {S.Trail.Reset();S.Pursuit=false;continue;}
        const FVector Eyes=S.Feet+FVector(0.,0.,64.);
        // Choose only an unobstructed, forward-facing target. A running
        // player behind the rocks can draw a search, never a direct grab.
        ADAOperator* Agent=nullptr;
        ADADesk* Reader=nullptr;
        FVector Heard=FVector::ZeroVector;
        double Nearest=DBL_MAX,Noise=1040.;
        if(!Lure && Watch.Trip<=0. && Watch.Grace<=0.)for(auto* Peer:People) {
            if(Peer->CapeGrace>0. || Peer->Fallen() || !Peer->CanHoldEquipment())continue;
            auto* Candidate=CastChecked<ADAOperator>(Peer->GetPawn());
            const FVector Spot=Candidate->GetActorLocation();
            if(DABeacon::SafeDeck(Spot.X*.01,Spot.Y*.01))continue;
            const FVector Delta=Spot-S.Feet;
            const double D=Delta.Size2D();
            if(D<Noise && Candidate->GetVelocity().Size2D()>385.) {Noise=D;Heard=Spot;}
            const double Facing=FRotator(0.,S.Angle,0.).Vector().Dot(Delta.GetSafeNormal2D());
            if(!DABeacon::Visible(Facing,D*.01,true,false))continue;
            const double Weight=D-(Candidate==S.Quarry.Get()?95.:0.);
            if(Weight>=Nearest)continue;
            const FCollisionQueryParams Ray(NAME_None,true,Candidate);
            const FVector Head=Candidate->IsLocallyControlled()?Candidate->Eye->GetComponentLocation():
                Spot+FVector(0,0,Candidate->bIsCrouched?47.:70.);
            if(GetWorld()->LineTraceTestByChannel(Eyes,Head,ECC_Visibility,Ray) &&
               GetWorld()->LineTraceTestByChannel(Eyes,Spot+FVector(0,0,23),ECC_Visibility,Ray))continue;
            Agent=Candidate;Reader=Peer;Nearest=Weight;
        }
        const bool Sees=Agent!=nullptr;
        const FCollisionQueryParams Sight(NAME_None,true,Agent);
        if (Lure) {
            S.Quarry.Reset();
            const auto* Tape=Landmark(I==0?TEXT("CapeDecoy0"):TEXT("CapeDecoy1"));
            S.Last=Tape->GetActorLocation();
            S.Pursuit=true;
            if (FVector::Dist2D(S.Last,S.Feet)<167. &&
                !GetWorld()->LineTraceTestByChannel(Eyes,S.Last+FVector(0,0,41),ECC_Visibility,Sight)) {
                S.Angle=(S.Last-S.Feet).Rotation().Yaw;S.Trail.Reset();
                BeaconEvent(Watch.TakeBait(I),S.Last);continue;
            }
        } else if (Sees) {
            const FVector Here=Agent->GetActorLocation(),Offset=Here-S.Feet;
            const double Range=Offset.Size2D();
            S.Quarry=Agent;
            if (!S.Pursuit) {JourneySound(TEXT("ClumpCry"),Eyes,.92f);S.NextPath=0.;S.NextCry=Watch.Time+3.7;}
            S.Last=Here;S.Pursuit=true;S.Memory=6.;S.Search=0.;S.Listen=0.;
            if (Range<132. && FMath::Abs(Offset.Z-90.)<105. && Agent->GetCharacterMovement()->IsMovingOnGround() &&
                Reader->Watch.CanHold(Watch.Time,FVector::Dist2D(Here,FVector(-1500,4000,0))<520.) &&
                !GetWorld()->LineTraceTestByChannel(Eyes,Here,ECC_Visibility,Sight) &&
                Watch.Grab(I,!InCrew() || TapeReader.Get()==Reader || FVector::Dist2D(Here,FVector(-1500,4000,0))<315.)) {
                Agent->GetCharacterMovement()->StopMovementImmediately();
                JourneySound(TEXT("ClumpHit"),Eyes,1.f);S.Trail.Reset();
                if(InCrew()) {
                    Captive=Reader;Reader->PinnedAtCape=true;
                    Reader->ClientInfo(TEXT("脚被抓住了！按交互键挣脱。"),2.5f);
                } else Say(TEXT("它抓住了脚！灯塔转过来了。"),2.5f);
                continue;
            }
        } else if (S.Pursuit) {
            S.Memory-=Dt;
            if (S.Memory<=0. || FVector::Dist2D(S.Last,S.Feet)<89.) {
                S.Pursuit=false;S.Trail.Reset();S.Search=3.85;S.Listen=0.;
            }
        } else if (Watch.Ringing() && S.Search<=0. && Landmark(TEXT("CapeClock")) &&
                   Watch.HearsBell(.01*FVector::Dist2D(S.Feet,Landmark(TEXT("CapeClock"))->GetActorLocation()))) {
            // A heard location never replaces sight, pursuit memory, the
            // search at last contact, or the grounded recorder at the tower.
            const auto At=Landmark(TEXT("CapeClock"))->GetActorLocation();
            if(FVector::DistSquared2D(At,S.Last)>2500.) {
                S.NextPath=0.;S.Trail.Reset();
            }
            S.Last=At;S.Listen=4.8;
        } else if (Noise<1040. && !Watch.Held() && S.Search<=0.) {
            S.Last=Heard;S.Listen=3.1;S.Search=0.;
        }
        S.Seen=Sees;
        if (S.Search>0.) {
            S.Search=FMath::Max(0.,S.Search-Dt);
            S.Angle+=Dt*62.*FMath::Sin(3.28*S.Search);
            continue;
        }
        if (S.Pursuit && Watch.Time>S.NextCry) {
            JourneySound(TEXT("ClumpThroat"),Eyes,.74f);S.NextCry=Watch.Time+2.82;
        }
        const bool GoingHome=!S.Pursuit && S.Listen<=0.;
        S.Listen=FMath::Max(0.,S.Listen-Dt);
        const auto Goal=GoingHome?S.Home:S.Last;
        if (FVector::Dist2D(Goal,S.Feet)<39.) {
            S.Trail.Reset();
            if (GoingHome)S.Angle+=FMath::Clamp(DABeacon::Wrap((I==2?-143.:171.)-S.Angle),-79.*Dt,79.*Dt);
            else S.Angle+=93.*Dt;
            continue;
        }
        if (Watch.Time>=S.NextPath) {
            S.NextPath=Watch.Time+(S.Pursuit?.31:.64);
            TraceWadi(S.Feet,Goal,S.Trail);
        }
        if (S.Trail.IsEmpty())continue;
        const auto Next=S.Trail[0];
        const auto Dir=(Next-S.Feet).GetSafeNormal2D();
        S.Angle+=FMath::Clamp(DABeacon::Wrap(Dir.Rotation().Yaw-S.Angle),-319.*Dt,319.*Dt);
        const double Step=FMath::Min(FVector::Dist2D(Next,S.Feet),Dt*(S.Pursuit?352.:123.));
        FVector P=S.Feet+Dir*Step;
        if (!DuneHeight(P) || !SandEdge(S.Feet,P)) {S.Trail.Reset();continue;}
        S.Feet=P;
        if (FVector::Dist2D(P,Next)<4.)S.Trail.RemoveAt(0,1,EAllowShrinking::No);
        S.Stride+=Step/275.;
        S.Foot+=Step;
        if (S.Foot>=77.) {
            S.Foot-=77.;
            JourneySound(S.Pursuit?TEXT("ClumpHit"):TEXT("ClumpPalm"),P,S.Pursuit?.68f:.39f,true);
        }
    }
}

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
        const bool Still=S.Trail.IsEmpty() && !S.Pursuit;
        Body->SetVisibility(QuietSea<.92);
        const double Phase=Watch.Off?5.3+FMath::Min(.99,QuietSea*4.6):S.Stunned>0.?FMath::Min(6.29,5.3+(4.2-S.Stunned)*1.32):
            Grip?4.2+FMath::Frac(Watch.Time*1.1):
            Still?FMath::Fmod(Watch.Time+I*.41,3.):3.1+FMath::Frac(S.Stride);
        FVector Nose=S.Feet+FRotator(0.,S.Angle,0).Vector()*51.;
        const double Tilt=DuneHeight(Nose)?FMath::Clamp((Nose-S.Feet).Rotation().Pitch,-24.,24.):0.;
        Body->SetWorldLocationAndRotation(S.Feet,FRotator(0.,S.Angle-90.,-Tilt));
        Body->SetPosition(Phase,false);
    }
}

void ADADesk::MoveCastaways(double Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Here=Agent->GetActorLocation();
    const bool Safe=DABeacon::SafeDeck(Here.X*.01,Here.Y*.01) || Watch.Grace>0. || Watch.Off || Watch.Trip>0.;
    const FCollisionQueryParams Sight(NAME_None,true,Agent);
    for (int I=0;I<Ghouls.Num();++I) {
        auto& S=Ghouls[I];
        if (S.Stunned>0.) {S.Stunned=FMath::Max(0.,S.Stunned-Dt);continue;}
        if (Watch.Hand==I)continue;
        const bool Lure=Watch.Decoy==I;
        if (Lure!=S.Bait) {S.NextPath=0.;S.Trail.Reset();S.Search=S.Memory=S.Listen=0.;S.Pursuit=false;}
        S.Bait=Lure;
        if (Watch.Off) {S.Trail.Reset();S.Pursuit=false;continue;}
        const FVector Eyes=S.Feet+FVector(0.,0.,64.);
        const FVector Offset=Here-S.Feet;
        const double Range=Offset.Size2D();
        const double Facing=FRotator(0.,S.Angle,0.).Vector().Dot(Offset.GetSafeNormal2D());
        // Sight checks head and chest independently. Noise only draws an
        // investigation, never a grab through a slab or from behind.
        const bool Look=!Lure && DABeacon::Visible(Facing,Range*.01,true,Safe);
        const bool Sees=Look && (!GetWorld()->LineTraceTestByChannel(Eyes,Agent->Eye->GetComponentLocation(),ECC_Visibility,Sight) ||
                            !GetWorld()->LineTraceTestByChannel(Eyes,Here+FVector(0,0,23),ECC_Visibility,Sight));
        if (Lure) {
            const auto* Tape=Landmark(I==0?TEXT("CapeDecoy0"):TEXT("CapeDecoy1"));
            S.Last=Tape->GetActorLocation();
            S.Pursuit=true;
            if (FVector::Dist2D(S.Last,S.Feet)<167. &&
                !GetWorld()->LineTraceTestByChannel(Eyes,S.Last+FVector(0,0,41),ECC_Visibility,Sight)) {
                S.Angle=(S.Last-S.Feet).Rotation().Yaw;S.Trail.Reset();
                BeaconEvent(Watch.TakeBait(I),S.Last);continue;
            }
        } else if (Sees) {
            if (!S.Pursuit) {BaySound(TEXT("ClumpCry"),Eyes,.92f);S.NextPath=0.;S.NextCry=Watch.Time+3.7;}
            S.Last=Here;S.Pursuit=true;S.Memory=6.;S.Search=0.;S.Listen=0.;
            if (Range<132. && FMath::Abs(Offset.Z-90.)<105. && Agent->GetCharacterMovement()->IsMovingOnGround() &&
                !GetWorld()->LineTraceTestByChannel(Eyes,Here,ECC_Visibility,Sight) && Watch.Grab(I)) {
                Agent->GetCharacterMovement()->StopMovementImmediately();
                BaySound(TEXT("ClumpHit"),Eyes,1.f);S.Trail.Reset();
                Say(TEXT("它抓住了脚！灯塔转过来了。"),2.5f);continue;
            }
        } else if (S.Pursuit) {
            S.Memory-=Dt;
            if (S.Memory<=0. || FVector::Dist2D(S.Last,S.Feet)<89.) {
                S.Pursuit=false;S.Trail.Reset();S.Search=3.85;S.Listen=0.;
            }
        } else if (!Safe && Range<1040. && Agent->GetVelocity().Size2D()>385. && !Watch.Held()) {
            S.Last=Here;S.Listen=3.1;S.Search=0.;
        }
        S.Seen=Sees;
        if (S.Search>0.) {
            S.Search=FMath::Max(0.,S.Search-Dt);
            S.Angle+=Dt*62.*FMath::Sin(3.28*S.Search);
            continue;
        }
        if (S.Pursuit && Watch.Time>S.NextCry) {
            BaySound(TEXT("ClumpThroat"),Eyes,.74f);S.NextCry=Watch.Time+2.82;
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
            BaySound(S.Pursuit?TEXT("ClumpHit"):TEXT("ClumpPalm"),P,S.Pursuit?.68f:.39f);
        }
    }
}

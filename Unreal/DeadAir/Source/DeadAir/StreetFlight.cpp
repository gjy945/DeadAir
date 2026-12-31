#include "StreetFlight.h"
#include "DAStation.h"
#include "Components/AudioComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Camera/PlayerCameraManager.h"

void ADADesk::FindStreetWing(AActor* Part,FName Tag) {
    static const TCHAR* Pieces[]={TEXT("Imago"),TEXT("ForeL"),TEXT("ForeR"),TEXT("HindL"),TEXT("HindR")};
    for(int I=0;I<3;++I)for(int K=0;K<5;++K)
        if(Tag==FName(*FString::Printf(TEXT("StreetWing%d%s"),I,Pieces[K]))) {
            StreetWings[I][K]=Part;
            return;
        }
}

void ADADesk::TickStreetFlight(float Dt) {
    if(!HasAuthority() || (!InCrew() && Caught()))return;
    // Everyone on the road can attract the flock. Only the lead animal can
    // make contact. A player under the eaves does not become a through-wall target.
    TArray<ADAOperator*,TInlineAllocator<4>> Walkers;
    TArray<DASuburb::Light,TInlineAllocator<4>> Lamps;
    for(auto* Person:LivingReaders()) {
        auto* Body=Cast<ADAOperator>(Person->GetPawn());
        if(!Body || Body->Fallen)continue;
        const auto At=Body->GetActorLocation();
        Walkers.Add(Body);
        Lamps.Add(DASuburb::Light{At.X*.01,At.Y*.01,(At.Z+(Body->bIsCrouched?47.:70.))*.01,
            InCrew()?bool(Body->Wear&8):Body->Lit(),bool(Body->bIsCrouched)});
    }
    const double Porch=Street.Bell>0 && BellAt.Y<0?BellAt.X*.01:0.;
    const int Hit=StreetFlock.Tick(Dt,Lamps.GetData(),Lamps.Num(),Porch,Street.Monitor,Street.First);
    if(!Walkers.IsValidIndex(Hit))return;
    if(InCrew()){DieHere(Walkers[Hit]);return;}
    RetryAt=GetWorld()->GetTimeSeconds()+2.25f;
    Walkers[Hit]->GetCharacterMovement()->StopMovementImmediately();
    if(IsValid(Signal))Signal->Stop();
    PlayerCameraManager->StartCameraFade(0.f,1.f,.34f,FLinearColor::Black,true,true);
    Say(TEXT("它追着手电来的。听见扑翅声就关灯，来不及就蹲下。"),2.15f);
}

void ADADesk::PoseStreetFlight() {
    using Mode=DASuburb::Flight;
    const auto& F=StreetFlock;
    const FVector Lead(F.X*100.,F.Y*100.,F.Z*100.);
    const double T=F.Clock;
    const APawn* Listener=GetPawn();
    const double Range=Listener?FVector::DistSquared(Listener->GetActorLocation(),Lead):1.e12;
    const bool Closing=F.Mode==Mode::Focus || F.Mode==Mode::Dive;
    if(HeardFlight!=F.Mode && F.Mode==Mode::Dive)BaySound(TEXT("Rasp"),Lead,.79f);
    if(Range<2200.*2200. && (T-LastFlap>(Closing?.61:2.14) || (HeardFlight!=F.Mode && F.Mode==Mode::Focus))) {
        BaySound(TEXT("Wings"),Lead,Closing?.89f:F.Mode==Mode::Roost?.21f:.58f);
        LastFlap=T;
    }
    if(F.Mode==Mode::Focus && !ExplainedWings && Range<1100.*1100. && !Fallen()) {
        Say(TEXT("飞蛾在追手电光。"),2.1f);
        ExplainedWings=true;
    }
    HeardFlight=F.Mode;
    // Offset the scouts behind the lead animal, with a different phase and
    // trailing hind wings. All five pieces on one rig share a single pivot.
    for(int I=0;I<3;++I) {
        const double Side=I==1?-1.:1.;
        const double Phase=T*(I?24.+I*1.35:19.1)+I*1.73;
        const FQuat Heading(FVector::UpVector,F.Turn);
        const FVector Offset=I?Heading.RotateVector({-82.+18.*FMath::Cos(T*3.2+I),
            Side*(49.+14.*FMath::Sin(T*3.72+I)),45.+23.*FMath::Sin(T*2.63+I)}):FVector::ZeroVector;
        const auto Anchor=Lead+Offset+FVector(0,0,3.4*FMath::Sin(Phase*.52));
        const double Pitch=F.Mode==Mode::Dive?-17.:F.Mode==Mode::Climb?18.:3.2*FMath::Cos(Phase*.16);
        const FQuat Aim=Heading*FRotator(Pitch,90.+(I?Side*11.*FMath::Cos(T*2.1):0.),8.*FMath::Sin(Phase*.17)).Quaternion();
        for(int K=0;K<5;++K)if(auto* Piece=StreetWings[I][K].Get()) {
            const double Fold=K?(K%2?1.:-1.)*((K>2?.46:.82)*FMath::Sin(Phase-(K>2?.56:0.))+.12):0.;
            Piece->SetActorLocationAndRotation(Anchor,Aim*FQuat(FVector::RightVector,Fold));
        }
    }
}

// Four centimetre/angle words and one behaviour word. The host alone
// chooses prey and resolves impacts. Wings animate at local frame rate.
void ADADesk::WriteStreetFlight(TArray<uint16>& Words) const {
    const auto& F=StreetFlock;
    Words[2]=uint16(F.Mode);
    Words[3]=FMath::RoundToInt(F.X*100.);
    Words[4]=FMath::RoundToInt(F.Y*100.+500.);
    Words[5]=FMath::RoundToInt(F.Z*100.);
    Words[6]=FRotator::CompressAxisToShort(FMath::RadiansToDegrees(F.Turn));
}

void ADADesk::ReadStreetFlight(const TArray<uint16>& Words,float Dt) {
    auto& F=StreetFlock;
    if(Words[2]>uint16(DASuburb::Flight::Drawn))return;
    F.Mode=DASuburb::Flight(Words[2]);
    F.Clock+=Dt;
    const double Alpha=HasFrame?1.-FMath::Exp(-Dt*29.):1.;
    F.X=FMath::Lerp(F.X,Words[3]*.01,Alpha);
    F.Y=FMath::Lerp(F.Y,(int(Words[4])-500)*.01,Alpha);
    F.Z=FMath::Lerp(F.Z,Words[5]*.01,Alpha);
    const double Angle=FMath::DegreesToRadians(FRotator::DecompressAxisFromShort(Words[6]));
    F.Turn+=std::remainder(Angle-F.Turn,2.*UE_DOUBLE_PI)*Alpha;
}

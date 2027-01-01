#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"

bool ADADesk::DuneHeight(FVector& Position) const {
    if (!SandBed.IsValid())return false;
    FHitResult Hit;
    const FVector Base(Position.X,Position.Y,0.);
    if (!SandBed->LineTraceComponent(Hit,Base+FVector(0,0,6700),Base-FVector(0,0,1800),FCollisionQueryParams(NAME_None,true)))
        return false;
    Position.Z=Hit.ImpactPoint.Z;
    return Hit.ImpactNormal.Z>.735;
}

bool ADADesk::SandEdge(FVector From,FVector To) const {
    if(InDesert && Erg.Blocked({From.X,From.Y},{To.X,To.Y}))return false;
    const int Count=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(From,To)/66.));
    FVector Prev=From;
    const FVector Lift(0,0,InBeacon?58:109);
    const auto Body=FCollisionShape::MakeCapsule(InBeacon?46.f:33.f,InBeacon?46.f:96.f);
    const FCollisionQueryParams Test(NAME_None,false,GetPawn());
    for (int I=1;I<=Count;++I) {
        auto Next=FMath::Lerp(From,To,double(I)/Count);
        if (!DuneHeight(Next) || FMath::Abs(Next.Z-Prev.Z)>.91*FVector::Dist2D(Next,Prev)+1.5 ||
            GetWorld()->SweepTestByChannel(Prev+Lift,Next+Lift,FQuat::Identity,ECC_Pawn,Body,Test))return false;
        Prev=Next;
    }
    return true;
}

bool ADADesk::TraceWadi(FVector From,FVector To,TArray<FVector>& Waypoints) const {
    Waypoints.Reset();
    if (!DuneHeight(To))return false;
    if (SandEdge(From,To)) {Waypoints.Add(To);return true;}
    // Only form a local graph after a real obstruction. Both the edge cost
    // and heuristic are distances in 3D, so the low path can beat a crest.
    struct FVisit {FVector P;double Cost;FIntPoint Prev;};
    struct FOffer {FIntPoint Key;double Total,Cost;};
    auto Less=[](const FOffer& A,const FOffer& B){return A.Total<B.Total;};
    TMap<FIntPoint,FVisit> Visits;
    TArray<FOffer> Open;
    const FIntPoint Origin(0,0);
    Visits.Add(Origin,{From,0.,Origin});
    Open.HeapPush(FOffer{Origin,FVector::Dist(From,To),0.},Less);
    double Gap=FVector::Dist(From,To);
    FIntPoint Closest=Origin;
    bool Connected=false;
    for (int I=0;I<520 && !Open.IsEmpty();++I) {
        FOffer Top;
        Open.HeapPop(Top,Less,EAllowShrinking::No);
        const auto Current=Visits.FindChecked(Top.Key);
        if (Current.Cost<Top.Cost)continue;
        const double Remaining=FVector::Dist(Current.P,To);
        if (Remaining<Gap) {Gap=Remaining;Closest=Top.Key;}
        if (Remaining<156 && SandEdge(Current.P,To)) {Closest=Top.Key;Connected=true;break;}
        for (int X=-1;X<=1;++X) for (int Y=-1;Y<=1;++Y) {
            if (!X && !Y)continue;
            const FIntPoint Id=Top.Key+FIntPoint(X,Y);
            auto* Known=Visits.Find(Id);
            if (Known && Known->Cost<=Current.Cost+84.)continue;
            FVector Next=Known?Known->P:From+FVector(Id.X*84.,Id.Y*84.,0);
            if (!Known && !DuneHeight(Next))continue;
            const double Cost=Current.Cost+FVector::Dist(Current.P,Next);
            if ((Known && Known->Cost<=Cost) || !SandEdge(Current.P,Next))continue;
            Visits.Add(Id,{Next,Cost,Top.Key});
            Open.HeapPush(FOffer{Id,Cost+FVector::Dist(Next,To),Cost},Less);
        }
    }
    if (Closest==Origin)return false;
    TArray<FVector> Back;
    if (Connected)Back.Add(To);
    while (Closest!=Origin) {
        const auto& Cell=Visits.FindChecked(Closest);
        Back.Add(Cell.P);
        Closest=Cell.Prev;
    }
    // String-pull only across verified ground. The same sweep is applied
    // again to each substep, including when a movable drum has risen.
    for (int I=Back.Num()-1;I>=0;) {
        int J=FMath::Max(0,I-9);
        while (J<I && !SandEdge(From,Back[J]))++J;
        From=Back[J];Waypoints.Add(From);I=J-1;
    }
    return !Waypoints.IsEmpty();
}

void ADADesk::PoseSpirit(FSpirit& S) {
    if (!S.Body.IsValid())return;
    auto* Body=S.Body.Get();
    Body->SetVisibility(S.Rise>.015);
    if (S.Rise<=.015)return;
    const double Emergence=DAErg::Blend(S.Rise,0.,1.);
    Body->SetWorldLocationAndRotation(S.Feet-FVector(0,0,219.*(1.-Emergence)),FRotator(0,S.Angle-90,0));
    const bool Still=S.Trail.IsEmpty() && !S.Pursuit && !S.MirroredWalk;
    Body->SetPosition(Still?FMath::Fmod(Erg.Time,3.):(S.Pursuit?4.2:3.1)+FMath::Frac(S.Stride),false);
}

void ADADesk::MoveSpirits(double Dt) {
    const auto People=LivingReaders();
    for (auto& S:Spirits) {
        if (!Erg.InStorm || S.Wet) {
            S.Pursuit=S.Seen=false;S.Quarry.Reset();
            S.Search=0.;S.Trail.Reset();
            S.Rise=FMath::Max(0.,S.Rise-Dt*(S.Wet?2.81:.78));
            if (S.Rise==0 && !Erg.InStorm) {
                S.Wet=false;S.NextPath=0;S.Foot=0;S.Stride=0;
                S.Feet=S.Last=S.Home;
            }
            PoseSpirit(S);
            continue;
        }
        if(S.Rise==0 && People.ContainsByPredicate([&](const ADADesk* Traveller) {
            return !Traveller->Fallen() && FVector::Dist2D(S.Home,Traveller->GetPawn()->GetActorLocation())<505.;
        }))continue;
        S.Rise=FMath::Min(1.,S.Rise+Dt*.98);
        if (S.Rise<.69) {PoseSpirit(S);continue;}
        const FVector Eyes=S.Feet+FVector(0,0,176);
        const auto Forward=FRotator(0,S.Angle,0).Vector();
        ADAOperator* Agent=nullptr;
        double Best=DBL_MAX;
        for(auto* Reader:People) {
            auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
            if(Who->Fallen)continue;
            const FVector At=Who->GetActorLocation();
            const auto Gap=At-S.Feet;
            const double Distance=Gap.Size2D();
            const bool Safe=DAErg::Refuge({At.X,At.Y}) || Reader->Erg.Grace>0.;
            if(!DAErg::Sees(Forward.Dot(Gap.GetSafeNormal2D()),Distance,true,Safe))continue;
            const auto Head=Who->IsLocallyControlled()?Who->Eye->GetComponentLocation():
                At+FVector(0,0,Who->bIsCrouched?47.:70.);
            const FCollisionQueryParams Test(NAME_None,true,Who);
            if(GetWorld()->LineTraceTestByChannel(Eyes,Head,ECC_Visibility,Test) &&
               GetWorld()->LineTraceTestByChannel(Eyes,At+FVector(0,0,29),ECC_Visibility,Test))continue;
            const double Score=Distance-(S.Quarry.Get()==Who?144.:0.)-(Distance<114.?500.:0.);
            if(Score<Best) {Best=Score;Agent=Who;}
        }
        const bool Sees=Agent!=nullptr;
        if (Agent) {
            const auto Here=Agent->GetActorLocation();
            const auto Offset=Here-S.Feet;
            const double Range=Offset.Size2D();
            if (!S.Pursuit) {
                JourneySound(TEXT("Lament"),Eyes,1.f);
                S.NextCry=Erg.Time+4.7;
            }
            if (!S.Seen || S.Quarry.Get()!=Agent)S.NextPath=0.;
            S.Quarry=Agent;
            S.Seen=S.Pursuit=true;
            S.Last=Here;
            S.Search=4.23;
            if (Range<114. && FMath::Abs(Offset.Z-90.)<120. &&
                !Erg.Blocked({S.Feet.X,S.Feet.Y},{Here.X,Here.Y})) {
                JourneySound(TEXT("Rasp"),Here,1.f);
                if(InCrew()) {
                    DieHere(Agent);
                    S.Quarry.Reset();S.Pursuit=S.Seen=false;
                    S.NextPath=0.;S.Trail.Reset();PoseSpirit(S);
                    continue;
                }
                RetryAt=GetWorld()->GetTimeSeconds()+2.22f;
                Agent->GetCharacterMovement()->StopMovementImmediately();
                PlayerCameraManager->StartCameraFade(0.f,1.f,.33f,FLinearColor::Black,true,true);
                Say(TEXT("等它靠近，瞄准它泼水。帐篷和井边能补水。"),2.f);
                return;
            }
            if (Erg.Time>=S.NextCry) {S.NextCry=Erg.Time+5.25;JourneySound(TEXT("Rasp"),Eyes,.71f);}
        } else {
            S.Seen=false;
            if (S.Pursuit && (FVector::Dist2D(S.Last,S.Feet)<142. || (S.Trail.IsEmpty() && S.NextPath>Erg.Time))) {
                S.Search-=Dt;
                if (S.Search<=0.) {S.Pursuit=false;S.NextPath=0;S.Trail.Reset();}
            }
        }
        const bool Searching=S.Pursuit && !Sees && FVector::Dist2D(S.Last,S.Feet)<142.;
        if (Searching) {
            S.Trail.Reset();
            S.Angle+=Dt*62.*FMath::Sin(Erg.Time*2.4);
        } else if (Erg.Time>=S.NextPath) {
            FVector Goal=S.Last;
            if (!S.Pursuit) {
                Goal=S.Home;
                if (FVector::Dist2D(S.Feet,S.Home)<137.) {
                    // Patrol the site rather than waiting outside a refuge.
                    const double Phase=Erg.Time*.42+.001*S.Home.X;
                    Goal+=FVector(FMath::Sin(Phase)*620.,FMath::Cos(Phase)*525.,0);
                }
            }
            TraceWadi(S.Feet,Goal,S.Trail);
            S.NextPath=Erg.Time+(S.Trail.IsEmpty()?.72:S.Pursuit?.245:2.74);
        }
        double Budget=Dt*(S.Pursuit?435.:107.);
        while (Budget>.001 && !S.Trail.IsEmpty()) {
            const FVector Delta=S.Trail[0]-S.Feet;
            const double Advance=FMath::Min3(Budget,19.,Delta.Size2D());
            if (Advance<.01) {S.Trail.RemoveAt(0,1,EAllowShrinking::No);continue;}
            FVector Next=S.Feet+Delta.GetSafeNormal2D()*Advance;
            if (!DuneHeight(Next) || !SandEdge(S.Feet,Next)) {S.Trail.Reset();break;}
            S.Angle=FMath::FixedTurn(S.Angle,Delta.Rotation().Yaw,Advance*(S.Pursuit?.82:1.74));
            S.Feet=Next;
            Budget-=Advance;
            S.Stride+=Advance/(S.Pursuit?238.:142.);
            S.Foot+=Advance;
            if (S.Foot>(S.Pursuit?119.:71.)) {
                JourneySound(S.Pursuit?TEXT("Stride"):TEXT("SandStep3"),S.Feet,S.Pursuit?.94f:.47f);
                S.Foot=0.;
            }
            if (FVector::DistSquared2D(Next,S.Trail[0])<.25)S.Trail.RemoveAt(0,1,EAllowShrinking::No);
        }
        PoseSpirit(S);
    }
}

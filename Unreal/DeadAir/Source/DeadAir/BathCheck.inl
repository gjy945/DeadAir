// Both courses use the capsule, movement component and remappable interaction ray.
bool ADADesk::CheckBath(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const FString& Why) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("BathCheck failed %s at %s t=%.2f mode=%d progress=%.3f risk=%.2f"),
            *Why,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Pool.Time,int(Pool.Mode),Pool.Ride,Pool.Risk);
        return Ok;
    };
    if(!Check(Agent && !Hunter && Glazes.Num()==4 && RoomTone && !RoomTone->IsOneShot() &&
        Agent->Carrying()==Transfer && CheckLook(World,DAFilm::Slot::Bath),TEXT("grade, audio, arrival")))return false;
    auto* Raft=Landmark(TEXT("WashRaft"));
    if(!Check(Raft && PoolStays.Num()==4 && Raft->GetComponentsByTag(
        UStaticMeshComponent::StaticClass(),TEXT("SealedDrum")).Num()==4,TEXT("pontoons and lines")))return false;
    for(const auto& Cable:PoolStays)
        if(!Check(Cable.IsValid() && !Cable->IsCollisionEnabled(),TEXT("cable collision")))return false;
    auto* Mooring=Landmark(TEXT("WashWinch"));
    auto* Rope=Mooring?Mooring->FindComponentByClass<UStaticMeshComponent>():nullptr;
    if(!Check(Rope && Rope->GetCollisionResponseToChannel(ECC_Pawn)==ECR_Ignore,
              TEXT("coiled rope should not lift the player")))return false;
    auto* Movement=Agent->GetCharacterMovement();
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),Pair.Key.ToString()))return false;

    for(const auto* Id:{TEXT("WashIntake"),TEXT("WashSpill"),TEXT("WashLift"),TEXT("WashDial"),TEXT("WashRung5"),
            TEXT("WashBar1"),TEXT("WashCross"),TEXT("WashSlip"),TEXT("WashJet"),TEXT("WashFloat"),TEXT("WashRadio"),
            TEXT("WashWinch"),TEXT("WashRaft"),TEXT("WashArchA"),TEXT("WashArchB"),TEXT("WashEyeA"),TEXT("WashEyeB")})
        if(!Check(Landmark(Id)!=nullptr,Id))return false;
    if(!Check(!Landmark(TEXT("WashIntake"))->GetActorEnableCollision() &&
        !Landmark(TEXT("WashLift"))->GetActorEnableCollision() && Landmark(TEXT("WashSlip"))->IsHidden() &&
        Landmark(TEXT("WashBar1"))->GetActorEnableCollision(),TEXT("water and gate")))return false;
    const int Side=Transfer?1:-1;
    Pool.Clear=Side;Pool.Mirror=1;
    const double ClosedGate=Landmark(TEXT("WashCross"))->GetActorLocation().Z;
    constexpr float Dt=.02f;
    double Distance=0.,Highest=0.,Lowest=9999.,Crawl=0.,PeakRisk=0.;
    auto Frame=[&](double Along=0.,double Across=0.) {
        const auto Old=Agent->GetActorLocation();
        const auto Before=Old.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        Movement->TickComponent(Dt,LEVELTICK_All,&Movement->PrimaryComponentTick);
        for(int I=0;I<2 && !Caught() && Screen==Page::Play;++I)StepBath(Dt*.5,Along,Across);
        PoseBath();
        const FVector Here=Agent->GetActorLocation();
        Agent->Eye->SetWorldLocation(Here+FVector(0,0,Agent->bIsCrouched?47:70));
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Step=FMath::Sqrt(FVector::DistSquared2D(Old,Here)+FMath::Square(Feet-Before));
        Highest=FMath::Max(Feet,Highest);Lowest=FMath::Min(Feet,Lowest);Distance+=Step*.01;
        PeakRisk=FMath::Max(PeakRisk,Pool.Risk);
        if(Agent->bIsCrouched)Crawl+=Step*.01;
        return Check(Step<37. && !Caught(),TEXT("continuous travel"));
    };
    auto Wait=[&](int N) {
        for(int I=0;I<N;++I)if(!Frame())return false;
        return true;
    };
    auto Tap=[&](FName Id) {
        auto* Item=Landmark(Id);
        FRotator Aim;
        const FVector Foot=Agent->GetActorLocation()-FVector(0,0,93);
        if(!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Foot},nullptr,&Aim),
                  TEXT("reach ")+Id.ToString())) {
            if(Item) {
                FVector Mid,Half;Item->GetActorBounds(true,Mid,Half);
                FHitResult Hit;
                const auto From=Foot+FVector(0,0,163.);
                World->LineTraceSingleByChannel(Hit,From,From+(Mid-From).GetSafeNormal()*246.,ECC_Visibility,
                    FCollisionQueryParams(NAME_None,true,Agent));
                UE_LOG(LogTemp,Error,TEXT("Bath trace %s bounds %s +/- %s hit %s at %s"),*Id.ToString(),
                    *Mid.ToString(),*Half.ToString(),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if(!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || BathPrompt(Item)),TEXT("aim ")+Id.ToString()))return false;
        Press(Binding(TEXT("Use")));
        SetControlRotation(Aim+FRotator(0,132.,0));Agent->Eye->SetWorldRotation(GetControlRotation());
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=302.) {
        FVector Goal(100.*X,100.*Y,0.);
        const int Limit=FMath::CeilToInt(FVector::Dist2D(Agent->GetActorLocation(),Goal)/(Speed*Dt))+140;
        for(int I=0;I<Limit && FVector::Dist2D(Agent->GetActorLocation(),Goal)>7.4;++I) {
            Movement->MaxWalkSpeed=Speed*WadeSpeed;
            Agent->AddMovementInput((Goal-Agent->GetActorLocation()).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Movement->StopMovementImmediately();
        // The empty pool is 3.38 m below this waypoint. Keep simulating
        // gravity before checking the floor or aiming at the first rung.
        for(int I=0;I<60 && Movement->IsFalling();++I)if(!Frame())return false;
        if(!Wait(4))return false;
        if(FVector::Dist2D(Agent->GetActorLocation(),Goal)<10. && Movement->IsMovingOnGround())return true;
        const FVector Pos=Agent->GetActorLocation();
        FHitResult Hit;World->SweepSingleByChannel(Hit,Pos,Pos+(Goal-Pos).GetSafeNormal2D()*144.,FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(32.,88.),FCollisionQueryParams(NAME_None,false,Agent));
        return Check(false,FString::Printf(TEXT("walk %.2f %.2f blocked by %s %s %s"),X,Y,*GetNameSafe(Hit.GetActor()),
            *GetNameSafe(Hit.GetComponent()),*Hit.ImpactNormal.ToString()));
    };
    if(!Wait(24) || (!Transfer && (!Tap(TEXT("Torch")) || !Check(Agent->Carrying(),TEXT("torch")))))return false;
    if(!Walk(-2.66,0.) || !Walk(.43,-.09) || !Tap(TEXT("WashFloat")) ||
       !Check(Pool.Ball>=0.,TEXT("release")))return false;
    if(Transfer) {
        if(!Wait(24) || !Tap(TEXT("WashFloat")) || !Check(Pool.Bend>0,TEXT("second touch")) ||
           !Wait(392) || !Check(Pool.Plugged(),TEXT("ball at grate")))return false;
        auto* Shell=Landmark(TEXT("WashFloat"))->FindComponentByClass<UStaticMeshComponent>();
        const auto Q=Pool.Buoy();
        if(!Check(Shell && FVector::Dist(Shell->Bounds.Origin,FVector(Q.X,Q.Y,Q.Z)*100.)<.35,
                 TEXT("grate ball centre")))return false;
    } else if(!Wait(169))return false;
    // Deliberately enter the wrong arcade, feel the pull and back out.
    // Stay on the walking capsule throughout, with no trial teleport.
    if(!Transfer) {
        if(!Walk(4.52,-Side*3.94) || !Walk(8.48,-Side*6.) || !Walk(11.83,-Side*6.) ||
           !Wait(24) || !Check(Pool.Warned && PeakRisk>.1 && PeakRisk<.75,TEXT("side current")) ||
           !Walk(8.48,-Side*6.) || !Walk(4.52,-Side*3.94) ||
           !Check(!Pool.Warned && Pool.Risk==0.,TEXT("back in the shallows")))return false;
    }
    const int Lane=Transfer?-Side:Side;
    if(!Walk(4.52,Lane*3.94) ||
       !Walk(8.48,Lane*6.) || !Walk(14.84,Lane*6.) || !Walk(14.84,Lane*.73) ||
       !Check(Pool.Buoy().Y*Lane>5.38 && Pool.Risk==0. && Pool.Plugged()==Transfer,TEXT("safe opening")) ||
       !Walk(16.48,Lane*.73) || !Walk(22.83,Lane*.73) || !Walk(23.64,.19) ||
       !Check(PumpLanding,TEXT("upper landing")) || !Tap(TEXT("WashDial")))return false;
    if(Transfer) {
        UE_LOG(LogTemp,Display,TEXT("BathCheck blocked arcade PASS bend=%u risk=%.2f"),Pool.Bend,PeakRisk);
        for(int I=0;I<38;++I)if(!Frame(0.,-Side))return false;
        if(!Tap(TEXT("WashDial")) || !Check(!Pool.Busy() && Pool.Valve<-.4 && Pool.Throw==0.,TEXT("slack")) ||
           !Tap(TEXT("WashDial")))return false;
    }
    for(int I=0;I<143 && Pool.Busy();++I)if(!Frame(0.,Side))return false;
    if(!Wait(297) || !Check(Transfer?Pool.High():Pool.Low(),TEXT("sluice")))return false;
    if(Transfer) {
        if(!Walk(24.,-4.53) || !Tap(TEXT("WashWinch")) || !Check(Pool.Busy(),TEXT("mooring")))return false;
        for(int I=0;I<121;++I)if(!Frame(1.))return false;
        for(int I=0;I<131 && Pool.Busy();++I)if(!Frame(-1.))return false;
        if(!Wait(12) || !Check(Pool.Ride==0. && !Pool.Busy() && Movement->IsMovingOnGround(),TEXT("back to sill")) ||
           !Walk(25.09,-4.51) || !Tap(TEXT("WashRaft")))return false;
        for(int I=0;I<638 && Pool.Busy();++I)if(!Frame(1.))return false;
        if(!Wait(12) || !Check(Pool.Over && Pool.Arrived && !Pool.ThroughDrain,TEXT("raft bank")) ||
           !Walk(42.,-4.23))return false;
    } else {
        // An unplanned fall into the empty basin must not strand a player.
        if(!Walk(24.14,-1.29) || !Walk(27.55,-1.29) || !Wait(29) || !Walk(26.81,-.81) ||
           !Check(Lowest< -56.,TEXT("empty basin")) || !Tap(TEXT("WashRung5")) ||
           !Wait(222) || !Check(!Pool.Busy() && Movement->IsMovingOnGround() &&
           Agent->GetActorLocation().X<2550.,TEXT("ladder recovery")) ||
           !Walk(23.9,-.78) || !Walk(23.9,5.22) || !Walk(25.51,5.22) || !Walk(31.06,5.22,216.))return false;
        Agent->HoldCrouch(true);
        if(!Wait(9) || !Walk(33.04,5.22,138.))return false;
        Agent->HoldCrouch(false);
        if(!Wait(4) || !Check(Agent->bIsCrouched,TEXT("cannot stand under siphon")))return false;
        Agent->HoldCrouch(true);
        if(!Walk(34.96,5.22,136.))return false;
        Agent->HoldCrouch(false);
        if(!Wait(9) || !Check(!Agent->bIsCrouched && Crawl>3.6,TEXT("emerge from siphon")) ||
           !Walk(41.14,5.22) || !Walk(42.,5.22) || !Check(Pool.ThroughDrain,TEXT("low crossing")))return false;
    }
    if(!Walk(42.,0.) || !Walk(43.85,-.29) || !Tap(TEXT("WashJet")) ||
       !Check(Pool.Mode==DABath::Task::Stream && !Landmark(TEXT("WashSlip"))->IsHidden(),TEXT("wet paper")))return false;
    if(Transfer) {
        for(int I=0;I<810 && Pool.Busy();++I)if(!Frame(0.,-1.))return false;
        if(!Check(!Pool.Ledger && Pool.Arrived && Pool.High() && Pool.PaperTime<0.,TEXT("uncaught return")) ||
           !Tap(TEXT("WashJet")))return false;
    }
    for(int I=0;I<826 && Pool.Busy();++I) {
        const double Offset=Pool.Outlet()-Pool.Lateral-.31*Pool.Speed;
        if(!Frame(0.,Offset>.096?1.:Offset<-.096?-1.:0.))return false;
    }
    if(!Wait(106) || !Check(Pool.Ledger && Landmark(TEXT("WashCross"))->GetActorLocation().Z>ClosedGate+288.,
               TEXT("latch raised")) || !Walk(43.97,-1.68) || !Walk(53.75,-1.68) || !Walk(59.57,-1.68) ||
       !Walk(60.37,.0) || !Walk(62.22,.0))return false;
    if(Transfer) {
        if(!Tap(TEXT("WashRadio")))return false;
    } else {
        for(int I=0;I<84 && !Pool.Complete;++I) {
            Agent->AddMovementInput(FVector::ForwardVector,1.,true);
            if(!Frame())return false;
        }
    }
    if(!Check(Pool.Complete && Screen==Page::Play && Highest-Lowest>263.,TEXT("archive")))return false;
    UE_LOG(LogTemp,Display,TEXT("BathCheck %s %.2f m %.2f s rise %.2f m crawl %.2f m risk %.2f gate %.2f"),
        Transfer?TEXT("raft"):TEXT("siphon"),Distance,Pool.Time,(Highest-Lowest)*.01,Crawl,PeakRisk,Pool.Lift);
    return true;
}

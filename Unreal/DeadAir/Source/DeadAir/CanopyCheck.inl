// Real capsule and sight traces. The first route rides the lower basket.
// A carried torch arrives via the root bridge instead, without touching a gate.
bool ADADesk::CheckGrove(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const FString& Why) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("CanopyCheck failed %s at %s t=%.2f car=%.2f slide=%.2f dog=%s chase=%d"),
            *Why,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Grove.Time,Grove.T,Grove.Stream,
            *SnowDog.Feet.ToString(),int(SnowDog.Pursuit));
        return Ok;
    };
    if(!Check(Agent && Hunter && Hunter->Ready() && OceanSkin && RoomTone && !RoomTone->IsOneShot() &&
        Agent->Carrying()==Transfer && CheckLook(World,DAFilm::Slot::Grove),TEXT("film and hunter")))return false;
    auto* Movement=Agent->GetCharacterMovement();
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),Pair.Key.ToString()))return false;
    for(const auto* Id:{TEXT("BudWetBed"),TEXT("BudCrownBank"),TEXT("BudArchRoots"),TEXT("BudPillars"),
        TEXT("BudCar"),TEXT("BudHandle"),TEXT("BudCup"),TEXT("BudRain0"),TEXT("BudTapeA"),TEXT("BudTapeB"),
        TEXT("BudRun"),TEXT("BudHeart"),TEXT("BudWell"),TEXT("BudKnotA"),TEXT("BudTangleB"),
        TEXT("BudLink"),TEXT("BudBrace"),TEXT("BudVeilA"),TEXT("BudVeilB"),TEXT("BudSpotA"),TEXT("BudSpotB")})
        if(!Check(Landmark(Id)!=nullptr,Id))return false;
    if(!Check(Landmark(TEXT("BudVeilA"))->IsHidden() && Landmark(TEXT("BudVeilB"))->IsHidden(),
        TEXT("dry archways")))return false;
    // Trace the real passenger capsule on both branches, including the outboard seats.
    Grove.Direction=1;PoseGrove();
    bool ClearRide=true;
    for(int Arm:{-1,1})for(int Seat=0;Seat<=4;++Seat) {
        DACanopy::Water Track;
        Track.Arm=Arm;
        FVector Start;
        for(int Sample=0;Sample<=256;++Sample) {
            Track.T=Sample/256.;
            const auto Point=DACanopy::Seat(Track.Basket(),Seat);
            const FVector End(Point.X*100.,Point.Y*100.,Point.Z*100.+109.6);
            FHitResult Hit;
            if(Sample && World->SweepSingleByChannel(Hit,Start,End,FQuat::Identity,ECC_Pawn,
                Agent->GetCapsuleComponent()->GetCollisionShape(),FCollisionQueryParams(NAME_None,false,Agent))) {
                auto* Obstacle=Hit.GetActor();
                auto* Part=Cast<UStaticMeshComponent>(Hit.GetComponent());
                UE_LOG(LogTemp,Error,TEXT("CanopyCheck blocked arm=%d seat=%d actor=%s tag=%s mesh=%s at=%s hit=%s"),
                    Arm,Seat,*GetNameSafe(Obstacle),Obstacle && Obstacle->Tags.Num()?*Obstacle->Tags[0].ToString():TEXT("-"),
                    *GetNameSafe(Part?Part->GetStaticMesh():nullptr),*End.ToString(),*Hit.ImpactPoint.ToString());
                ClearRide=false;break;
            }
            Start=End;
        }
    }
    Grove.Direction=0;PoseGrove();
    if(!Check(ClearRide,TEXT("basket clearance")))return false;
    const int Side=Transfer?1:-1;
    Grove.Wet=Side;Grove.SpotY=-1.62*Side;Grove.SpotZ=1.29;PoseGrove();
    constexpr float Dt=.02f;
    double Distance=0.,Highest=0.,Lowest=9999.,Near=9999.,PursuerDistance=0.;
    bool Followed=false,Repelled=false;
    auto Frame=[&](double Along=0.,double Across=0.) {
        const auto Old=Agent->GetActorLocation(),Paw=SnowDog.Feet;
        Movement->TickComponent(Dt,LEVELTICK_All,&Movement->PrimaryComponentTick);
        for(int I=0;I<2 && !Caught() && Screen==Page::Play;++I)StepGrove(Dt*.5,Along,Across);
        PoseGrove();
        const FVector Here=Agent->GetActorLocation();
        Agent->Eye->SetWorldLocation(Here+FVector(0,0,70));
        const double Step=FVector::Dist(Old,Here),Pad=FVector::Dist(Paw,SnowDog.Feet);
        Highest=FMath::Max(Here.Z,Highest);Lowest=FMath::Min(Here.Z,Lowest);Distance+=Step*.01;
        Near=FMath::Min(FVector::Dist(Here,SnowDog.Feet)*.01,Near);PursuerDistance+=Pad*.01;
        Followed|=Grove.Lure>0. && FVector::Dist2D(FVector(6870.,20.,1900.),SnowDog.Feet)<263.;
        return Check(Step<38. && Pad<=11. && !Caught(),TEXT("physical travel"));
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
                UE_LOG(LogTemp,Error,TEXT("Canopy trace %s bounds %s +/- %s hit %s at %s"),*Id.ToString(),
                    *Mid.ToString(),*Half.ToString(),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if(!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || GrovePrompt(Item)),TEXT("aim ")+Id.ToString()))return false;
        Press(Binding(TEXT("Use")));
        SetControlRotation(Aim+FRotator(0,132.,0));Agent->Eye->SetWorldRotation(GetControlRotation());
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=365.) {
        FVector Goal(100.*X,100.*Y,0.);
        const int Limit=FMath::CeilToInt(FVector::Dist2D(Agent->GetActorLocation(),Goal)/(Speed*Dt))+140;
        for(int I=0;I<Limit && FVector::Dist2D(Agent->GetActorLocation(),Goal)>7.4;++I) {
            Movement->MaxWalkSpeed=Speed;
            Agent->AddMovementInput((Goal-Agent->GetActorLocation()).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Movement->StopMovementImmediately();
        if(!Wait(4))return false;
        if(FVector::Dist2D(Agent->GetActorLocation(),Goal)<10. && Movement->IsMovingOnGround())return true;
        const FVector Pos=Agent->GetActorLocation();
        FHitResult Hit;World->SweepSingleByChannel(Hit,Pos,Pos+(Goal-Pos).GetSafeNormal2D()*144.,FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(32.,88.),FCollisionQueryParams(NAME_None,false,Agent));
        return Check(false,FString::Printf(TEXT("walk %.2f %.2f blocked by %s %s %s"),X,Y,*GetNameSafe(Hit.GetActor()),
            *GetNameSafe(Hit.GetComponent()),*Hit.ImpactNormal.ToString()));
    };
    if(!Wait(16) || !Walk(3.36,-.22))return false;
    if(Transfer) {
        if(!Walk(8.,.3) || !Walk(9.5,9.3) || !Walk(9.4,21.36) || !Walk(9.5,25.3))return false;
        for(int X=11;X<=55;X+=2)if(!Walk(X,25.4+1.48*FMath::Sin(.136*(X-10.))))return false;
        if(!Check(Grove.AtBasin() && Highest>1970.,TEXT("root climb")) || !Walk(55.75,15.64))return false;
    } else {
        if(!Tap(TEXT("Torch")) || !Agent->Carrying() || !Walk(10.54,-.57) || !Tap(TEXT("BudGateA")) ||
           !Check(Grove.Choice==Side,TEXT("cable select")) || !Walk(13.62,0.) || !Tap(TEXT("BudHandle")) ||
           !Wait(800) || !Check(Grove.AtTop() && !Grove.Aboard && Movement->IsMovingOnGround(),TEXT("upper dock")))return false;
    }
    if(Transfer) {
        // Walk out of cover before touching the recorder. Test sight and a
        // real chase on the same crown that the player will have to cross.
        if(!Walk(61.37,15.5))return false;
        if(!Agent->Equipped())Press(Binding(TEXT("Equip")));
        if(Agent->Lit())Press(Binding(TEXT("Switch")));
        for(int I=0;I<225 && !SnowDog.Seen;++I) {
            if(Agent->GetActorLocation().Y>354.)Agent->AddMovementInput(FVector(0,-1,0),1.f,true);
            if(!Frame())return false;
        }
        Movement->StopMovementImmediately();
        if(!Check(SnowDog.Seen && SnowDog.Pursuit,TEXT("hound sight")))return false;
        const auto Paw=SnowDog.Feet;
        if(!Wait(8) || !Check(FVector::Dist2D(Paw,SnowDog.Feet)>35.,TEXT("hound breaks into a run")))return false;
        auto Flash=[&] {
            const auto Aim=(SnowDog.Feet+FVector(0,0,61)-Agent->Eye->GetComponentLocation()).Rotation();
            SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
            Press(Binding(TEXT("Switch")));
            return Frame();
        };
        if(!Flash() || !Check(BeamUntil>Grove.Time && SnowDog.Pursuit,TEXT("first glint")) ||
           !Flash() || !Flash() || !Check(RetreatUntil>Grove.Time && !SnowDog.Pursuit,TEXT("hound retreat")))return false;
        Repelled=true;
        if(!Flash() || !Walk(61.37,15.5) || !Walk(58.,15.5))return false;
    }
    if(!Walk(55.87,Side*14.56) || !Tap(Transfer?TEXT("BudTapeB"):TEXT("BudTapeA")) ||
       !Check(Grove.Chorus>0.,TEXT("sentinel")) || !Walk(58.,Side*15.5) || !Walk(63.97,Side*15.5) ||
       !Tap(Transfer?TEXT("BudLensB"):TEXT("BudLensA")) || !Check(Grove.Lens==Side,TEXT("mirror")))return false;
    for(int I=0;I<164 && Grove.Lens;++I)
        if(!Frame(Grove.SpotZ>.06?-1.:0.,FMath::Abs(Grove.SpotY)>.06?Side:0.))return false;
    if(!Check(Grove.Pipe && !Grove.Lens,TEXT("resin")) ||
       !Walk(58.,Side*15.5) || !Walk(55.34,Side*15.37) || !Walk(54.49,Side*8.12) ||
       !Check(!Landmark(Side<0?TEXT("BudVeilA"):TEXT("BudVeilB"))->IsHidden() &&
              !Landmark(Side<0?TEXT("BudVeilA"):TEXT("BudVeilB"))->GetActorEnableCollision() &&
              Landmark(Side<0?TEXT("BudVeilB"):TEXT("BudVeilA"))->IsHidden() &&
              Grove.CrossesWater({61.,15.5*Side,19.61},{56.,15.5*Side,20.71}),TEXT("rain on wet route only")) ||
       !Walk(55.44,Side*2.29) || !Walk(56.12,-.85) || !Tap(TEXT("BudCup")) ||
       !Check(Grove.Ladle,TEXT("rain")) || !Walk(55.25,.17) || !Tap(TEXT("BudRun")) ||
       !Check(Grove.Stream>=0.,TEXT("chute entrance")) || !Wait(355) ||
       !Check(Grove.Stream<0. && Movement->IsMovingOnGround(),TEXT("lower spillway")) ||
       !Check(Followed,TEXT("follow tape before it runs down")) ||
       !Walk(25.23,-.47) || !Tap(TEXT("BudHeart")) ||
       !Walk(26.07,-3.54) || !Walk(32.27,-4.02) || !Walk(38.,-1.99) || !Walk(42.,.04) ||
       !Tap(TEXT("BudWell")) || !Check(Grove.Complete && Screen==Page::Play && Lowest<0. && PursuerDistance>8.,TEXT("spring")))return false;
    UE_LOG(LogTemp,Display,TEXT("CanopyCheck %s %.2f m %.2f s climb %.2f m hound %.2f m nearest %.2f m repel=%d diversion=%d"),
        Transfer?TEXT("root"):TEXT("basket"),Distance,Grove.Time,(Highest-Lowest)*.01,PursuerDistance,Near,int(Repelled),int(Followed));
    return true;
}

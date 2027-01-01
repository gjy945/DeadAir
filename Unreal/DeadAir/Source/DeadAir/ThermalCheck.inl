// Drive both the pressure bypass and a quiet-water catch with the capsule
// and use ray. A voluntary slip down the line exercises reverse motion.
bool ADADesk::CheckThermal(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const FString& Why) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("ThermalCheck failed %s at %s t=%.2f mode=%d progress=%.3f wet=%.2f"),
            *Why,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Spring.Time,int(Spring.Mode),Spring.Grip,Spring.Steam);
        return Ok;
    };
    if(!Check(Agent && !Hunter && OceanSkin && RoomTone && !RoomTone->IsOneShot() &&
        Agent->Carrying()==Transfer && CheckLook(World,DAFilm::Slot::Bath),TEXT("grade, audio, arrival")))return false;
    auto* Movement=Agent->GetCharacterMovement();
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),Pair.Key.ToString()))return false;
    for(const auto* Id:{TEXT("RillCliff"),TEXT("RillStream"),TEXT("RillDial"),TEXT("RillGrip"),TEXT("RillSpout"),
        TEXT("RillWarnA"),TEXT("RillWarnB"),TEXT("RillLine"),TEXT("RillSeal"),TEXT("RillArm"),TEXT("RillCoffee"),
        TEXT("RillGlow"),TEXT("RillFlake8"),TEXT("RillExit"),TEXT("RillArch"),TEXT("RillBasin"),TEXT("RillTile3"),TEXT("RillFlash")})
        if(!Check(Landmark(Id)!=nullptr,Id))return false;
    // The reflected doorway is a coffee surface, not an interactive
    // disc or a second blocker in front of the real cup.
    {
        TInlineComponentArray<UStaticMeshComponent*> Parts(Landmark(TEXT("RillCoffee")));
        int32 Matches=0;
        for(auto* Part:Parts)if(Part->GetFName()==TEXT("StillCoffee")) {
            if(!Check(Part->GetMaterial(0) && Part->GetMaterial(0)->GetFName()==TEXT("M_StillCup") &&
                      Part->GetCollisionEnabled()==ECollisionEnabled::NoCollision &&
                      FMath::Abs(Part->GetComponentLocation().Z-1993.60)<.52,TEXT("cup surface")))return false;
            ++Matches;
        }
        if(!Check(Matches==1,TEXT("one reflected arcade")))return false;
    }
    if(!Check(Landmark(TEXT("RillSeal"))->IsHidden() && !Landmark(TEXT("RillSeal"))->GetActorEnableCollision() &&
        !Landmark(TEXT("RillArch"))->GetActorEnableCollision(),TEXT("invisible obstacles")))return false;
    Spring.SetPoint=Transfer?.64:.42;Spring.Flow=0.;
    constexpr float Dt=.02f;
    double Distance=0.,Highest=0.,Lowest=9999.,Crawl=0.,PeakSteam=0.;
    auto Frame=[&](double Along=0.,double Across=0.) {
        const auto Old=Agent->GetActorLocation();
        const auto Before=Old.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        Movement->TickComponent(Dt,LEVELTICK_All,&Movement->PrimaryComponentTick);
        for(int I=0;I<2 && !Caught() && Screen==Page::Play;++I)StepThermal(Dt*.5,Along,Across);
        PoseThermal();
        const FVector Here=Agent->GetActorLocation();
        Agent->Eye->SetWorldLocation(Here+FVector(0,0,Agent->bIsCrouched?47:70));
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Step=FMath::Sqrt(FVector::DistSquared2D(Old,Here)+FMath::Square(Feet-Before));
        Highest=FMath::Max(Feet,Highest);Lowest=FMath::Min(Feet,Lowest);Distance+=Step*.01;
        PeakSteam=FMath::Max(PeakSteam,Spring.Steam);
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
                UE_LOG(LogTemp,Error,TEXT("Thermal trace %s bounds %s +/- %s hit %s at %s"),*Id.ToString(),
                    *Mid.ToString(),*Half.ToString(),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if(!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || SpringPrompt(Item)),TEXT("aim ")+Id.ToString()))return false;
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
    if(!Wait(24) || (!Transfer && (!Tap(TEXT("Torch")) || !Check(Agent->Carrying(),TEXT("torch")))))return false;
    if(!Tap(TEXT("RillTape")) || !Check(Spring.Recording,TEXT("tape")) || !Walk(-.1,.19))return false;
    if(Transfer) {
        if(!Tap(TEXT("RillDial")) || !Check(Spring.Mode==DAThermal::Hold::Wheel,TEXT("wheel")))return false;
        for(int I=0;I<212 && !Spring.Diverted;++I)
            if(!Frame(0.,Spring.Temperature()>32.32?1.:0.))return false;
        if(!Check(Spring.Diverted && !Spring.Busy(),TEXT("bypass")))return false;
    } else {
        if(!Tap(TEXT("RillGrip")) || !Check(!Spring.Busy(),TEXT("heavy water")))return false;
        for(int I=0;I<501 && !Spring.Slack();++I)if(!Frame())return false;
    }
    if(!Walk(.31,.62) || !Tap(TEXT("RillGrip")) ||
       !Check(Spring.Mode==DAThermal::Hold::Climb,TEXT("handhold")))return false;
    for(int I=0;I<310 && !Spring.Upstream;++I)if(!Frame(1.))return false;
    if(!Wait(24) || !Check(Spring.Upstream && Movement->IsMovingOnGround(),TEXT("lower mantle")))return false;
    if(!Walk(4.7,.67))return false;
    Agent->HoldCrouch(true);
    if(!Wait(4) || !Check(Agent->bIsCrouched,TEXT("crouch")))return false;
    for(int X=5;X<=15;++X) {
        if(!Walk(X,DAThermal::Channel(X),154.))return false;
        if(X==9) {
            Agent->HoldCrouch(false);
            if(!Wait(4) || !Check(Agent->bIsCrouched,TEXT("ceiling blocks early stand")))return false;
            Agent->HoldCrouch(true);
        }
    }
    if(!Check(Agent->bIsCrouched && Crawl>10.,TEXT("re-press under low ceiling")))return false;
    Agent->HoldCrouch(false);
    if(!Wait(4) || !Check(!Agent->bIsCrouched,TEXT("clear lintel")))return false;
    for(int X=16;X<=22;++X)if(!Walk(X,DAThermal::Channel(X)))return false;
    if(!Transfer && (!Tap(TEXT("RillSurvey")) || !Check(Spring.Film,TEXT("negative"))))return false;
    for(int X=23;X<=50;++X) {
        const double Side=(X>=33 && X<=39)?(FMath::Sin((Spring.Time+.56)*1.27)>0.?-.67:.67):0.;
        if(!Walk(X,DAThermal::Shoal(X)+Side))return false;
    }
    if(!Tap(TEXT("RillLine")) || !Check(Spring.Mode==DAThermal::Hold::Ascend,TEXT("clipped on")))return false;
    if(Transfer) {
        for(int I=0;I<142;++I)if(!Frame(1.))return false;
        for(int I=0;I<160 && Spring.Busy();++I)if(!Frame(-1.))return false;
        if(!Wait(22) || !Check(!Spring.Outside && !Spring.Busy(),TEXT("reverse on rope")) || !Tap(TEXT("RillLine")))return false;
    }
    SetControlRotation(FRotator(-19.,180.,0.));
    for(int I=0;I<735 && !Spring.Outside;++I)if(!Frame(1.))return false;
    if(!Wait(20) || !Check(Spring.Outside && !Spring.Sealed && Movement->IsMovingOnGround(),TEXT("rim visible")))return false;
    SetControlRotation(FRotator(0.,0.,0.));
    if(Transfer) {
        if(!Walk(64.12,2.85) || !Check(Spring.Sealed && !Spring.Arch && Spring.Strike<0. &&
            Landmark(TEXT("RillSeal"))->GetActorEnableCollision(),TEXT("pit covered")) || !Tap(TEXT("RillCoffee")) ||
            !Wait(4) || !Check(Spring.Coffee && Spring.Arch && !Landmark(TEXT("RillArch"))->IsHidden(),TEXT("porcelain")))return false;
    } else {
        const auto Before=Landmark(TEXT("RillFlake8"))->GetActorLocation();
        if(!Walk(62.45,.45,482.) || !Check(Spring.Charged(),TEXT("running foot on stone")) ||
           !Walk(65.45,-.43,472.) || !Wait(165) ||
           !Check(!Spring.Coffee && Spring.Sealed && Spring.ExposedGate() && !Spring.Arch &&
            FVector::Dist(Before,Landmark(TEXT("RillFlake8"))->GetActorLocation())>92.,TEXT("blast and unseen exit")))return false;
        SetControlRotation(FRotator(0.,180.,0.));
        if(!Wait(6) || !Check(Spring.Arch && !Landmark(TEXT("RillArch"))->IsHidden(),TEXT("storm exit")))return false;
        UE_LOG(LogTemp,Display,TEXT("ThermalCheck stormstone PASS delay=2.20 radius=2.28 cup=0"));
    }
    if(!Walk(67.,.25) || !Walk(73.95,.11) || !Walk(75.73,.03))return false;
    if(Transfer) {
        if(!Tap(TEXT("RillExit")))return false;
    } else {
        for(int I=0;I<80 && !Spring.Complete;++I) {
            Agent->AddMovementInput(FVector::ForwardVector,1.f,true);
            if(!Frame())return false;
        }
    }
    if(!Check(Spring.Complete && Screen==Page::Play && Highest-Lowest>1850.,TEXT("wet exit")))return false;
    UE_LOG(LogTemp,Display,TEXT("ThermalCheck %s %.2f m %.2f s rise %.2f m crawl %.2f m exposure %.2f photo=%d"),
        Transfer?TEXT("valve"):TEXT("ebb"),Distance,Spring.Time,(Highest-Lowest)*.01,Crawl,PeakSteam,int(Spring.Film));
    return true;
}

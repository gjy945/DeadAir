// Play a complete run with the actual movement component. The player
// never teleports between devices. Only a deliberate miss can recover them.
bool ADADesk::CheckAerie(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    auto Check=[&](bool Ok,const TCHAR* What) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("AerieCheck failed: %s at %s"),What,
                      Agent?*Agent->GetActorLocation().ToString():TEXT("no player"));
        return Ok;
    };
    if(!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() && CheckLook(World,DAFilm::Slot::Day)
              && Agent->Carrying()==Transfer && SkyTime && Turntable.Num()==27,TEXT("daylight, rigging, music")))return false;
    for (const auto& Cue:BayClips)if(!Check(IsValid(Cue.Value),*Cue.Key.ToString()))return false;
    for (FName Key:{TEXT("AirHinge"),TEXT("AirGlass"),TEXT("AirRest"),TEXT("AirListen"),TEXT("AirLatch"),
                    TEXT("AirGrip0"),TEXT("AirGrip1"),TEXT("AirClimb0"),TEXT("AirClimb1"),TEXT("AirBreak0"),
                    TEXT("AirBreak1"),TEXT("AirBreak2"),TEXT("AirSun"),TEXT("Torch")})
        if(!Check(Landmark(Key)!=nullptr,*Key.ToString()))return false;
    if(!Check(!Landmark(TEXT("AirHinge"))->GetActorEnableCollision(),TEXT("open gap")))return false;
    for(int i=0;i<3;++i)for(int j=0;j<3;++j) {
        auto* A=Landmark(FName(*FString::Printf(TEXT("AirCount%d_%d"),i,j)));
        if(!Check(A && A->IsHidden()==(j>Crossing.Mark(i)),TEXT("real lantern count")))return false;
    }
    auto* Move=Agent->GetCharacterMovement();
    auto Eye=[&](){Agent->Eye->SetWorldLocation(Agent->GetActorLocation()+FVector(0,0,70));};
    auto Tap=[&](FName Key) {
        auto* Item=Landmark(Key);
        FRotator Aim;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,93);
        if (!Check(Item && !Item->IsHidden() && (Key==TEXT("Torch") || AeriePrompt(Item)) &&
                   CanReach(World,Item,Agent,{Feet},nullptr,&Aim),*Key.ToString()))return false;
        Eye();
        Agent->Eye->SetWorldRotation(Aim);
        if (!Check(Agent->Aim()==Item,*Key.ToString()))return false;
        Press(Binding(TEXT("Use")));
        Agent->Eye->SetWorldRotation(Aim+FRotator(0,153,0));
        return true;
    };
    constexpr float Dt=1.f/60;
    double Distance=0.;
    auto Frame=[&]() {
        const auto Before=Agent->GetActorLocation();
        if(!Bridging())Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
        TickAerie(Dt);
        Eye();
        double Stepped=FVector::Distance(Before,Agent->GetActorLocation());
        Distance+=.01*Stepped;
        return Check(Stepped<31.,TEXT("unexpected displacement"));
    };
    auto WaitFor=[&](int N){for(int i=0;i<N;++i)if(!Frame())return false;return true;};
    auto Walk=[&](double X,double Y) {
        const FVector Goal(X,Y,0);
        Move->MaxWalkSpeed=298.f;
        for(int i=0;i<650;++i) {
            const auto Now=Agent->GetActorLocation();
            if(FVector::Dist2D(Now,Goal)<7.)break;
            Agent->AddMovementInput((Goal-Now).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Move->StopMovementImmediately();
        if(!WaitFor(3))return false;
        if(!Check(FVector::Dist2D(Agent->GetActorLocation(),Goal)<8. && Move->IsMovingOnGround(),TEXT("walk"))) {
            UE_LOG(LogTemp,Error,TEXT("AerieCheck trying to reach %s after %.2f m"),*Goal.ToString(),Distance);
            return false;
        }
        return true;
    };
    if(!Walk(319,0) || (!Transfer && !Tap(TEXT("Torch"))) || !Tap(TEXT("AirRest")) ||
       !WaitFor(55) || !Check(Agent->Carrying() && SeatDrop>40.,TEXT("listen")))return false;
    Press(Binding(TEXT("Use")));
    const auto Y=Crossing.Calm*1800.;
    if(!Walk(1400,0) || !Walk(1400,Y) || !Walk(3200,Y) || !Walk(3200,0))return false;
    int Rope=0;
    while(Rope<3 && Crossing.LoadFor(Rope)!=1)++Rope;
    auto Cord=[](int i){return FName(*FString::Printf(TEXT("AirTackle%d"),i));};
    if(!Check(Rope<3,TEXT("ladder cable")) || !Tap(Cord((Rope+1)%3)) || !Walk(3021,0) ||
       !Check(Crossing.Pull>.21 && !Crossing.LadderDown,TEXT("wrong load")))return false;
    Press(Binding(TEXT("Use")));
    if(!Walk(3200,0) || !Tap(Cord(Rope)) || !Walk(2733,0) ||
       !Check(Crossing.LadderDown && Crossing.HeldLine<0,TEXT("haul ladder onto landing")) ||
       !Walk(3373,0) || !Tap(TEXT("AirClimb0")) || !WaitFor(269) || !Check(!Bridging() && Move->IsMovingOnGround(),TEXT("climb")))return false;
    if(!Walk(4320,0) || !Walk(4320,-1100) || !Tap(TEXT("AirGlass")))return false;
    SetControlRotation(FRotator(7,78,0));
    if(!WaitFor(25) || !Check(!Crossing.Saw && Agent->Eye->FieldOfView<32,TEXT("scope off axis")))return false;
    SetControlRotation((FVector(6500,-1800,1526)-Agent->Eye->GetComponentLocation()).Rotation());
    for(int i=0;i<510 && !Crossing.Saw;++i)if(!Frame())return false;
    Press(Binding(TEXT("Use")));
    if(!Check(Crossing.Saw && Agent->Eye->FieldOfView==83,TEXT("scope sight and cancel")))return false;
    if(!Walk(4320,0) || !Walk(5400,0))return false;
    auto Plate=[&](int i) {
        double Lane=(Crossing.Mark(i)-1)*258.;
        return Walk(5480,Lane) && Walk(5660,Lane) && Walk(5480,Lane);
    };
    if(!Plate(2) || !Check(Crossing.Progress==0,TEXT("wrong board")) ||
       !Plate(0) || !Plate(1) || !Plate(2) || !Check(Crossing.Freed(),TEXT("all springs freed")))return false;
    if(!Walk(5480,0) || !Walk(5870,0) || !Tap(TEXT("AirLatch")) || !WaitFor(116))return false;
    auto* Hinge=Landmark(TEXT("AirHinge"));
    if(!Check(Crossing.Rotation>0. && Crossing.Rotation<1. && !Hinge->GetActorEnableCollision() &&
        Hinge->GetActorRotation().Yaw>20 && Hinge->GetActorRotation().Yaw<78,TEXT("pivot in motion")))return false;
    // Brake early, look away, let the deck overshoot, then catch the return.
    Press(Binding(TEXT("Use")));
    if(!Check(!Crossing.Docked() && Crossing.Friction>0,TEXT("early brake")))return false;
    bool Passed=false;
    for(int i=0;i<960;++i) {
        if(!Frame())return false;
        Passed|=Crossing.Rotation>1.32;
        if (Passed && Crossing.Aligned())break;
    }
    if(!Check(Passed && !Hinge->GetActorEnableCollision(),TEXT("open swing")))return false;
    Press(Binding(TEXT("Use")));
    if(!Check(Hinge->GetActorEnableCollision() && Crossing.Docked() &&
            FMath::Abs(Hinge->GetActorRotation().Yaw)<.05,TEXT("turntable landing")) || !Walk(8430,0))return false;
    if(Transfer) {
        if(!Walk(8430,1600) || !Walk(10730,1600) || !Walk(10730,0))return false;
    } else {
        // Drop from the middle bar. Let gravity run until the recovery
        // catches us. Only that single frame may exceed our step limit.
        if(!Walk(8520,0) || !Tap(TEXT("AirGrip0")) || !WaitFor(251) ||
           !Check(Bridging() && Agent->GetActorLocation().X>9340,TEXT("above gap")))return false;
        const FVector Landing=SafePlank;
        Press(Binding(TEXT("Use")));
        bool Fell=false,Recovered=false;
        for(int i=0;i<160 && !Recovered;++i) {
            const FVector Before=Agent->GetActorLocation();
            Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
            const FVector Below=Agent->GetActorLocation();
            Distance+=FVector::Distance(Before,Below)*.01;
            Fell|=Move->IsFalling() && Below.Z<600.;
            TickAerie(Dt);
            Eye();
            Recovered=Agent->GetActorLocation().Equals(Landing,.05);
        }
        if(!Check(Fell && Recovered && Crossing.Across && Crossing.Docked() && !Crossing.Done &&
                  Landing.Equals(FVector(8420,0,1093),.05),TEXT("let go and recover on last landing")) ||
           !WaitFor(9) || !Check(Move->IsMovingOnGround(),TEXT("recovered floor")))return false;
        UE_LOG(LogTemp,Display,TEXT("AerieCheck overhand release, free fall and safe landing PASS"));
        if(!Walk(8520,0) || !Tap(TEXT("AirGrip0")) || !WaitFor(544) ||
           !Check(!Bridging() && Move->IsMovingOnGround(),TEXT("overhand")))return false;
    }
    SetControlRotation(FRotator(12.,163.,0));
    if(!Walk(11500,0) || !Tap(TEXT("AirListen")) || !WaitFor(93) ||
       !Check(!Crossing.Heard && Crossing.Across,TEXT("water behind listener")))return false;
    if(!Check(Crossing.Drifting() && !Crossing.Stir(),TEXT("single shared gust")))return false;
    if(!WaitFor(196))return false;
    int Diving=0,Climbing=0;
    for(int i=0;i<3;++i) {
        const auto* Leaf=Landmark(FName(*FString::Printf(TEXT("AirLoose%d_0"),i)));
        if(!Check(Leaf && !Leaf->IsHidden() && !Leaf->GetActorEnableCollision(),TEXT("free leaves")))return false;
        const auto At=Leaf->GetActorLocation();
        if(!Check(At.X>12900. && FMath::Abs(At.Y-100.*DAAerie::Jetty(i))<125.,TEXT("over the edge")))return false;
        if(i==Crossing.Outlet && At.Z<1000.)++Diving;
        if(i!=Crossing.Outlet && At.Z>1225.)++Climbing;
    }
    if(!Check(Diving==1 && Climbing==2 && !Crossing.Heard,TEXT("one downdraft only")))return false;
    UE_LOG(LogTemp,Display,TEXT("AerieCheck wind outlet=%d down=%d up=%d age=%.2f"),
        Crossing.Outlet,Diving,Climbing,Crossing.GustAge());
    const double Lane=DAAerie::Jetty(Crossing.Outlet)*100.;
    SetControlRotation((FVector(12850,Lane,752)-Agent->GetActorLocation()).Rotation());
    if(!WaitFor(41) || !Check(Crossing.Heard,TEXT("well sound")))return false;
    Press(Binding(TEXT("Use")));
    if(!Walk(11500,Lane) || !Walk(12801,Lane))return false;
    for(int i=0;i<120 && !Crossing.Done;++i) {
        Agent->AddMovementInput(FVector::ForwardVector,1.f,true);
        if(!Frame())return false;
    }
    if(!Check(Crossing.Done && Screen==Page::Play,TEXT("fall to the courtyard")))return false;
    UE_LOG(LogTemp,Display,TEXT("AerieCheck %.1f m, %.2f s, side %d, pattern %d, %s, well %d"),
        Distance,Crossing.Time,Crossing.Calm,Crossing.Order,Transfer?TEXT("covered"):TEXT("overhand"),Crossing.Outlet);
    return true;
}

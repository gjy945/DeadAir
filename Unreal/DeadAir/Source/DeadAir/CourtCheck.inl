// Validate the cooked world's physical props before playing both alternatives.
bool ADADesk::CheckCourt(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    auto Check=[&](bool Ok,const TCHAR* What) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("CourtCheck failed: %s at %s"),What,
            Agent?*Agent->GetActorLocation().ToString():TEXT("no agent"));
        return Ok;
    };
    if(!Check(Agent && BehindGlass && BehindGlass->Ready() && Witness && Witness->Ready() &&
              !Hunter && RoomTone && !RoomTone->IsOneShot() && CheckLook(World,DAFilm::Slot::Hall) &&
              Agent->Carrying()==Transfer,TEXT("lighting, visitor and inventory")))return false;
    for(const auto Name:{TEXT("YDeskLight"),TEXT("YCallLight"),TEXT("YBedLight"),TEXT("YTrayLight")}) {
        const auto* Part=Landmark(Name);
        const auto* Lamp=Part?Part->FindComponentByClass<UPointLightComponent>():nullptr;
        if(!Check(Lamp && Lamp->CastShadows && Lamp->ContactShadowLengthInWS &&
                  Lamp->ContactShadowLength>0,Name))return false;
    }
    const auto* LineLight=Landmark(TEXT("YCallLight"))->FindComponentByClass<UPointLightComponent>();
    if(!Check(!LineLight->IsVisible(),TEXT("quiet switchboard")))return false;
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),*Pair.Key.ToString()))return false;
    // The opening under the landing must stay walkable, but looking through
    // it from the film tray must never reveal sky over the rear wall.
    const FCollisionQueryParams ShellQuery(NAME_None,true,Agent);
    FHitResult Rear;
    if(!Check(World->LineTraceSingleByChannel(Rear,{134,3156,1065},{-1830,4178,1365},
            ECC_Visibility,ShellQuery) && FMath::Abs(Rear.ImpactPoint.Y-4074.)<2.,
            TEXT("darkroom rear wall above the lower ceiling")))return false;
    for(const FVector& At:{FVector(-1350,2694,1500),FVector(-1350,3300,1745)})
        if(!Check(World->LineTraceTestByChannel(At,At+FVector(160,0,0),ECC_Visibility,ShellQuery),
                  TEXT("stairwell side return")))return false;
    for(const auto Key:{TEXT("YLeaf0"),TEXT("YLeaf1"),TEXT("YCamera"),TEXT("Torch"),TEXT("YEntry"),
        TEXT("YDial"),TEXT("YHand"),TEXT("YClockLens"),TEXT("YBed"),TEXT("YBlanket"),TEXT("YFilmTray"),
        TEXT("YPaper"),TEXT("YProbe"),TEXT("YSeaWindow"),TEXT("YSeaBlind"),TEXT("YProofSpare")})
        if(!Check(Landmark(Key)!=nullptr,Key))return false;
    for(int i=0;i<3;++i)for(const auto Tag:{TEXT("YHook"),TEXT("YKnob"),TEXT("YSafe"),TEXT("YShutter"),TEXT("YLocal")}) {
        const auto Name=FString::Printf(TEXT("%s%d"),Tag,i);
        if(!Check(Landmark(FName(*Name))!=nullptr,*Name))return false;
    }
    // The user can press at any phase of the ringing animation. Check a
    // grazing line above each resting phone at both limits of its travel.
    for(int Index=0;Index<3;++Index) {
        const FName Key(*FString::Printf(TEXT("YHook%d"),Index));
        auto* Phone=Landmark(Key);
        auto* Receiver=Phone->FindComponentByClass<UBoxComponent>();
        if(!Check(Receiver && Receiver->GetCollisionResponseToChannel(ECC_Pawn)==ECR_Ignore,
                  TEXT("receiver must not block walking")))return false;
        const auto Base=Receiver->GetComponentLocation();
        const auto Edge=Base+FVector(0,0,Receiver->GetScaledBoxExtent().Z-.45);
        for(double Step:{0.,1.97,0.}) {
            Phone->SetActorLocation(ErgParts.FindChecked(Key).Rest.GetLocation()+FVector(0.,0.,Step));
            FHitResult Ring;
            if(!Check(Base.Equals(Receiver->GetComponentLocation(),.01) &&
                World->LineTraceSingleByChannel(Ring,Edge+FVector(98.,0.,0.),Edge,ECC_Visibility,ShellQuery) &&
                Ring.GetActor()==Phone,TEXT("receiver moved off key-down ray")))return false;
        }
    }
    if(!Check(!Landmark(TEXT("YEntry"))->IsHidden() && Landmark(TEXT("YProofSpare"))->IsHidden() &&
        Landmark(TEXT("YSeaBlind"))->GetActorEnableCollision() && Witness->IsHidden(),TEXT("entrance and unopened exit")))return false;
    auto* Move=Agent->GetCharacterMovement();
    auto Eye=[&](){Agent->Eye->SetWorldLocation(ViewingCourt()?CourtOptics():Agent->GetActorLocation()+FVector(0,0,70));};
    auto Face=[&](FRotator R) {
        SetControlRotation(R);
        Agent->Eye->SetWorldRotation(R);
    };
    auto Look=[&](const FVector& At) {
        Eye();
        Face((At-Agent->Eye->GetComponentLocation()).Rotation());
    };
    auto UseNow=[&](){
        Press(Binding(TEXT("Use")));
        Face(GetControlRotation()+FRotator(0.,151.,0.));
    };
    auto Tap=[&](FName Key) {
        auto* Item=Landmark(Key);
        FRotator Aim;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,93);
        if(!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Feet},nullptr,&Aim),*Key.ToString()))return false;
        Eye();Face(Aim);
        if(!Check(Agent->Aim()==Item && (Key==TEXT("Torch") || CourtPrompt(Item)),*Key.ToString()))return false;
        UseNow();
        return true;
    };
    constexpr float Dt=1.f/60;
    double Distance=0.,Duration=0.;
    bool Covered=false,Alarm=false;
    auto Frame=[&]() {
        auto Previous=Agent->GetActorLocation();
        if(!ViewingCourt())Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
        Eye();TickCourt(Dt);
        const auto Here=Agent->GetActorLocation();
        double Step=FVector::Distance(Previous,Here);
        Distance+=Step*.01;Duration+=Dt;
        Alarm|=PaneVisitor.Alarm;
        Covered|=Yard.Rolling() && FMath::Abs(Here.X-Yard.BedX())<117 && FMath::Abs(Here.X)<120 &&
                 Here.Y>2392 && Here.Y<2700 && PaneVisitor.Aperture() && !PaneVisitor.Alarm;
        return Check(Step<31.,TEXT("unexpected displacement or grab"));
    };
    auto WaitFor=[&](int N){for(int i=0;i<N;++i)if(!Frame())return false;return true;};
    auto Walk=[&](double X,double Y,float Speed=298.f) {
        const FVector Goal(X,Y,0);
        Move->MaxWalkSpeed=Speed;
        for(int i=0;i<1000;++i) {
            const auto Here=Agent->GetActorLocation();
            if(FVector::Dist2D(Here,Goal)<6.)break;
            Agent->AddMovementInput((Goal-Here).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Move->StopMovementImmediately();
        if(!WaitFor(3))return false;
        if(!Check(FVector::Dist2D(Agent->GetActorLocation(),Goal)<8. && Move->IsMovingOnGround(),TEXT("walk"))) {
            UE_LOG(LogTemp,Error,TEXT("CourtCheck goal %s after %.1f m"),*Goal.ToString(),Distance);
            return false;
        }
        return true;
    };
    if(!Walk(-1641,-70) || (!Transfer && !Tap(TEXT("Torch"))) || !Tap(TEXT("YCamera")) ||
       !Check(Agent->Carrying() && Yard.Camera,TEXT("camera pickup")))return false;
    if(Transfer) {
        // Let the source opening close. Skip the idle wait only.
        Yard.Time=154.96;
        if(!WaitFor(8) || !Check(Landmark(TEXT("YEntry"))->IsHidden() && !CourtFrame(),TEXT("faded entry")) ||
           !Walk(-1540,-552) || !Walk(-1540,-1250) || !Tap(TEXT("YProofSpare")) || !Walk(-1455,-1719))return false;
    } else {
        Look({-2174,0,185});
        if(!Check(CourtFrame(),TEXT("frame entrance")))return false;
        UseNow();
        if(!Walk(-1350,-520))return false;
    }
    if(!Check(Yard.Image,TEXT("entrance evidence")) || !Walk(-1200,-1850) || !Walk(-1200,-2052) ||
       !Tap(TEXT("YLeaf0")) || !Check(Yard.Doors[0].Open,TEXT("door immediate")) || !WaitFor(47) ||
       !Walk(-1200,-2550) || !Walk(-1670,-2485))return false;
    auto Indexed=[](const TCHAR* Base,int i) {return FName(*FString::Printf(TEXT("%s%d"),Base,i));};
    auto Call=[&](int i) {return Walk(-1670,-2485-282*i) && Tap(Indexed(TEXT("YHook"),i));};
    if(!Call((Yard.Phone+1)%3) || !Check(!Yard.Called,TEXT("silent line")))return false;
    const auto* ActiveHook=Landmark(FName(*FString::Printf(TEXT("YHook%d"),Yard.Phone)));
    if(!Check(ActiveHook && LineLight->IsVisible() &&
              FMath::Abs(LineLight->GetComponentLocation().Y-ActiveHook->GetActorLocation().Y)<1.,
              TEXT("bell lights the correct telephone")) || !Call(Yard.Phone) ||
       !Check(!LineLight->IsVisible(),TEXT("bell light cancelled on pickup")) ||
       !Check(Yard.Called,TEXT("live line")) || !Walk(-1200,-2680) || !Walk(-680,-2680) ||
       !Walk(220,-2680) || !Walk(1200,-2680) || !Check(Agent->GetActorLocation().Z>982,TEXT("upper landing")) ||
       !Walk(1200,-1960) || !Walk(1200,0) || !Tap(TEXT("YClockLens")))return false;
    Look({0,0,19});
    if(!WaitFor(32) || !Check(Yard.Read && Agent->Eye->FieldOfView<=33. && Agent->IsHidden(),TEXT("read garden clock")))return false;
    for(int k=0;k<12;++k) {
        const double Angle=k*UE_PI/6.;
        const FVector Mark(173.*FMath::Cos(Angle),173.*FMath::Sin(Angle),25);
        if(!Check(!World->LineTraceTestByChannel(CourtOptics(),Mark,ECC_Visibility,
            FCollisionQueryParams(NAME_None,true,Agent)),TEXT("unobstructed clock marks")))return false;
    }
    UseNow();
    if(!Check(!ViewingCourt() && !Agent->IsHidden() && Agent->Eye->FieldOfView==83,TEXT("release lens")) ||
       !Walk(1200,-2679) || !Walk(1850,-2679))return false;
    auto Dial=[&](int i) {
        const double Angle=i*UE_PI/6.;
        Look({2029.,-2679.+68*FMath::Sin(Angle),1060.+68*FMath::Cos(Angle)});
        if(!Check(CourtHour()==i && Agent->Aim()==Landmark(TEXT("YDial")),TEXT("clock hit")))return false;
        UseNow();
        return true;
    };
    if(!Dial(1) || !Check(!Yard.Timed,TEXT("wrong dial")) || !Dial(Yard.Hour) ||
       !Check(Yard.Timed,TEXT("set hour")) || !Walk(1200,-2679) || !Walk(1200,-1740) ||
       !Walk(1200,1200) || !Walk(1200,2070) || !Walk(1337,2070) || !Walk(1337,2545) || !Walk(1160,2545))return false;
    if(!Transfer) {
        if(!Tap(TEXT("YBlanket")) || !Check(Yard.Rolls,TEXT("release trolley")) ||
           !Walk(20,2545,146.f) || !Tap(TEXT("YBlanket")) || !Check(!Yard.Rolling(),TEXT("brake near centre")))return false;
        const double Mark=Yard.BedX();
        if(!WaitFor(138) || !Check(Yard.BedX()==Mark && !Alarm && PaneVisitor.Aperture(),TEXT("parked shelter")))return false;
        UE_LOG(LogTemp,Display,TEXT("CourtCheck screen parked x=%.1f visitor=%.1f hold=2.30"),Mark,PaneVisitor.X);
        if(!Tap(TEXT("YBlanket")) || !Check(Yard.Rolling() && Yard.Rolls,TEXT("resume without reversing")) ||
           !Walk(-644,2545,146.f) || !Check(Covered && !Alarm,TEXT("cross behind screen")))return false;
    } else {
        // Keep a direct sightline through the first pane. The figure must
        // recoil. Walk past the other panes before it returns to the glass.
        if(!Walk(605,2555))return false;
        Look({600,2111,1110});
        // The stationary screen can lead the visitor away from the window.
        // Measure eye contact from the first unobstructed frame, not arrival.
        int Approach=0,Contact=0;
        while(!PaneVisitor.Alarm && Approach<48){if(!Frame())return false;++Approach;}
        if(!Check(PaneVisitor.Alarm && PaneVisitor.Aperture(),TEXT("guard at open pane")))return false;
        while(PaneVisitor.Shy<=0. && Contact<24){if(!Frame())return false;++Contact;}
        UE_LOG(LogTemp,Display,TEXT("CourtCheck first pane approach=%d gaze=%d shy=%.3f"),Approach,Contact,PaneVisitor.Shy);
        if(!Check(Alarm && Contact>=20 && PaneVisitor.Shy>2.60 && PaneVisitor.Shy<=2.68,TEXT("guard recoil")))return false;
        if(!Walk(-644,2545,520.f))return false;
    }
    if(!Tap(TEXT("YLeaf1")) || !WaitFor(48) || !Walk(-644,3010) || !Walk(-462,3740) ||
       !Tap(TEXT("YFilmTray")) || !Check(!Yard.Printed,TEXT("white light interlock")) || !Walk(360,3010))return false;
    for(int i=Transfer?2:0;i<3;++i)
        if(!Walk(360,3010+i*242) || !Tap(Indexed(TEXT("YKnob"),i)))return false;
    if(!Check(!Yard.Lights,TEXT("safelights")) || !Walk(-462,3740) || !Tap(TEXT("YFilmTray")) ||
       !Check(Yard.Printed && !Yard.Changed,TEXT("print before change")) ||
       !Walk(-1650,3760) || !Walk(-1650,2440) || !Walk(-1200,2440) || !Walk(-1160,0) ||
       !Check(Agent->GetActorLocation().Z>1430 && Yard.Changed && !Witness->IsHidden(),TEXT("gallery")) ||
       !Tap(TEXT("YProbe")))return false;
    auto Choose=[&](int i) {
        Look({-2214.,600.*(i-1),1533.});
        if(!Check(ViewingCourt() && CourtPane()==i,TEXT("choose pane")))return false;
        UseNow();
        return true;
    };
    if(!Choose((Yard.Flip+1)%3) || !Check(!Yard.Solved,TEXT("wrong projection")) || !Choose(Yard.Flip) ||
       !Check(Yard.Solved && !ViewingCourt(),TEXT("matched aperture")) || !Walk(-1200,-2480) ||
       !Walk(-1273,-2940) || !Tap(TEXT("YSeaWindow")) ||
       !Check(Yard.Done && Screen==Page::Play,TEXT("open shore")))return false;
    UE_LOG(LogTemp,Display,TEXT("CourtCheck %.1f m, %.2f s, %s, phone %d, hour %d, pane %d, %s"),
        Distance,Duration,Transfer?TEXT("spare"):TEXT("camera"),Yard.Phone,Yard.Hour,Yard.Flip,
        Transfer?TEXT("recoil"):TEXT("trolley"));
    return true;
}

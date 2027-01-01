// Single map takes the open sandbar. Transfer takes the bridge and radio
// route; the helmsman only receives the same two axes the player controls.
bool ADADesk::CheckStrand(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    auto Check=[&](bool Ok,const TCHAR* What) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("StrandCheck failed: %s at %s time %.2f"),What,
            Agent?*Agent->GetActorLocation().ToString():TEXT("no agent"),Strand.Time);
        return Ok;
    };
    if(!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() && SkyTime && OceanSkin && SandSkin &&
        CheckLook(World,DAFilm::Slot::Bath) && Agent->Carrying()==Transfer,TEXT("land, water, sound, grade and inventory")))return false;
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),*Pair.Key.ToString()))return false;
    int Decks=0;
    for(TActorIterator<AActor> It(GetWorld());It;++It)
        if(const auto* Cover=It->FindComponentByClass<UStaticMeshComponent>())
            if(const auto* Paint=Cover->GetMaterial(0);Paint && Paint->GetFName()==TEXT("M_TidalDeck"))++Decks;
    if(!Check(Decks>=5,TEXT("weathered slipway and verandas")))return false;
    for(auto Key:{TEXT("SurfFlat"),TEXT("SurfSea"),TEXT("SurfMirror"),TEXT("SurfGlass"),TEXT("SurfBoat"),
            TEXT("SurfPort"),TEXT("SurfStarboard"),TEXT("SurfDrumWest"),TEXT("SurfDrumEast"),TEXT("SurfBank"),
            TEXT("SurfCapstan"),TEXT("SurfGate"),TEXT("SurfPainter"),TEXT("SurfHorn"),TEXT("SurfSearch"),TEXT("SurfTower"),TEXT("SurfTrawler"),
            TEXT("SurfTurtle"),TEXT("SurfBrake-1"),TEXT("SurfLift"),TEXT("SurfRadio"),TEXT("Torch")})
        if(!Check(Landmark(Key)!=nullptr,Key))return false;
    for(const auto Cottage:{FVector(-92.,-30.,3.15),FVector(68.,-27.,2.91)}) {
        const auto Through=[&](double X,double Z){
            const FVector Origin=(Cottage+FVector(X,-4.83,Z))*100.;
            return !World->LineTraceTestByChannel(Origin,Origin-FVector(0.,173.,0.),ECC_Visibility,
                                                   FCollisionQueryParams(NAME_None,true,Agent));
        };
        if(!Check(Through(.62,1.8) && !Through(.62,.78) && !Through(1.56,1.8),
                  TEXT("window clear above solid sill")))return false;
    }
    int Index=0;
    for(auto Rock:DAStrand::Rocks) {
        auto* Mark=Landmark(FName(*FString::Printf(TEXT("SurfRock%d"),Index++)));
        if(!Check(Mark && FVector::Dist2D(Mark->GetActorLocation(),FVector(Rock.X,Rock.Y,0)*100.)<.1,
            TEXT("shoal position")))return false;
    }
    auto* Move=Agent->GetCharacterMovement();
    auto Eye=[&](){Agent->Eye->SetWorldLocation(Sighted()?StrandLens():Agent->GetActorLocation()+FVector(0,0,70));};
    auto Face=[&](FRotator R){SetControlRotation(R);Agent->Eye->SetWorldRotation(R);};
    auto Tap=[&](FName Key) {
        auto* Item=Landmark(Key);
        FRotator Aim;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,93);
        if(!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Feet},nullptr,&Aim),*Key.ToString()))return false;
        Eye();Face(Aim);
        if(!Check(Agent->Aim()==Item && (Key==TEXT("Torch") || StrandPrompt(Item)),*Key.ToString()))return false;
        Press(Binding(TEXT("Use")));
        if(!Bridging())Face(GetControlRotation()+FRotator(0,129.,0));
        return true;
    };
    constexpr float Dt=1.f/50.;
    double Walked=0.,Idle=0.;
    auto Frame=[&](double Throttle=0.,double Helm=0.) {
        const auto Old=Agent->GetActorLocation();
        if(!Bridging())Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
        Eye();AdvanceStrand(Dt,Throttle,Helm);
        double Step=FVector::Dist(Old,Agent->GetActorLocation());
        if(!Bridging())Walked+=Step*.01;
        return Check(Step<36.,TEXT("continuous movement"));
    };
    auto Wait=[&](int Steps){
        for(int i=0;i<Steps;++i)if(!Frame())return false;
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=298.) {
        const FVector Goal(X*100.,Y*100.,0.);
        for(int i=0;i<1800;++i) {
            const auto Here=Agent->GetActorLocation();
            if(FVector::Dist2D(Here,Goal)<6.5)break;
            Move->MaxWalkSpeed=Speed*WadeSpeed;
            Agent->AddMovementInput((Goal-Here).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Move->StopMovementImmediately();
        if(!Wait(3))return false;
        if(!Check(FVector::Dist2D(Agent->GetActorLocation(),Goal)<8. && Move->IsMovingOnGround(),TEXT("on foot"))) {
            UE_LOG(LogTemp,Error,TEXT("StrandCheck goal %.2f %.2f after %.2f m"),X,Y,Walked);
            return false;
        }
        return true;
    };
    if(!Wait(35) || !Walk(-92.48,-31.98) || (!Transfer && (!Tap(TEXT("Torch")) || !Tap(TEXT("SurfMirror")))) ||
       !Check(Agent->Carrying(),TEXT("lamp")) || !Walk(-91.08,-29.16) || !Walk(-91.08,-22.) ||
       !Walk(-85.,-14.) || !Walk(-82.,-9.35) || !Tap(TEXT("SurfGlass")))return false;
    if(!Transfer) {
        if(!Check(Sighted(),TEXT("mounted mirror")))return false;
        Eye();Face({.1,44.,0.});Press(Binding(TEXT("Use")));
        if(!Check(!Strand.Contact && Sighted(),TEXT("missed reflection")) || !Wait(5) || !Frame(1.) ||
            !Check(!Sighted() && Agent->Eye->FieldOfView==83,TEXT("release lens")) || !Tap(TEXT("SurfGlass")))return false;
        Eye();Face({6.15,68.,0.});
        const FVector From=StrandLens();
        if(!Check(!World->LineTraceTestByChannel(From,From+GetControlRotation().Vector()*16000.,ECC_Visibility,
                FCollisionQueryParams(NAME_None,true,Agent)),TEXT("sightline")))return false;
        Press(Binding(TEXT("Use")));
        if(!Check(Strand.Contact && !Sighted() && !Agent->IsHidden(),TEXT("answered signal")))return false;
    } else if(!Check(!Strand.Contact && !Sighted(),TEXT("empty tripod")))return false;
    if(!Walk(-80.,-6.) || !Walk(-55.,-3.) || !Walk(-48.,-5.4) || !Walk(-45.86,-5.52) ||
       !Tap(TEXT("SurfCleat0")) || !Check(Strand.Rescue==Transfer,TEXT("taut and slack lines")))return false;
    if(!Transfer && (!Walk(-42.14,-5.52) || !Tap(TEXT("SurfCleat1"))))return false;
    if(!Check(Strand.Rescue,TEXT("turtle freed")))return false;
    if(Transfer) {
        if(!Walk(-40.,-9.) || !Walk(-38.,-24.) || !Walk(-10.63,-23.49) || !Tap(TEXT("SurfBrake-1")) ||
           !Check(Strand.Hoist && !Landmark(TEXT("SurfLift"))->GetActorEnableCollision(),TEXT("hoist engaged")) ||
           !Wait(283) || !Check(Strand.Raise>=1. && Landmark(TEXT("SurfLift"))->GetActorEnableCollision(),TEXT("span ready")) ||
           !Walk(-8.,-24.) || !Walk(0,-24.) || !Check(Agent->GetActorLocation().Z>840,TEXT("bridge deck")) ||
           !Walk(40.,-24.) || !Walk(56.,-18.) || !Walk(67.5,-19.) || !Walk(67.5,-26.58) ||
           !Tap(TEXT("SurfRadio")) || !Check(Strand.Contact,TEXT("rescue radio")) || !Walk(67.5,-18.))return false;
    } else {
        if(!Walk(-32.,-1.75))return false;
        while((Strand.Level()>.03 || Strand.Rising()) && Idle<57.) {if(!Frame())return false;Idle+=Dt;}
        if(!Walk(-24.,8.82,452.) || !Walk(-14.,9.8,452.) || !Walk(0.,9.8,452.) ||
           !Check(Agent->GetActorLocation().Z<140,TEXT("exposed sandbar")) ||
           !Walk(22.,9.8,452.) || !Walk(38.6,8.26,452.) || !Walk(41.,-2.6,452.) || !Walk(57.,-4.1))return false;
    }
    if(!Walk(69.,-6.58) || !Walk(77.,-5.22) || !Tap(TEXT("SurfCapstan")) ||
       !Check(Strand.Spinning,TEXT("cast drum")) || !Wait(5) || !Tap(TEXT("SurfCapstan")) ||
       !Check(!Strand.Cast,TEXT("early release")))return false;
    for(int i=0;i<210 && !Strand.Matched();++i)if(!Frame())return false;
    if(!Tap(TEXT("SurfCapstan")) || !Check(Strand.Cast && !Strand.Spinning,TEXT("braked in slot")) ||
       !Walk(77.62,-4.71) || !Walk(77.62,3.56) || !Wait(21) || !Tap(TEXT("SurfHorn")) ||
       !Check(Strand.Pilot() && Cockpit==0.,TEXT("boarded")) || !Wait(37) ||
       !Check(Cockpit==1. && Landmark(TEXT("SurfPainter"))->IsHidden(),TEXT("line cast off")))return false;
    Press(Binding(TEXT("Use")));
    if(!Check(Strand.LastCall==Strand.Time && !Strand.Done && Strand.TowerBearing()<0.,TEXT("radio bearing")))return false;
    const auto* Port=Landmark(TEXT("SurfPort"));
    const auto* Starboard=Landmark(TEXT("SurfStarboard"));
    const FQuat Folded=Port->GetActorQuat();
    if(!Check(!Port->GetActorEnableCollision() && !Starboard->GetActorEnableCollision() &&
        !Landmark(TEXT("SurfBank"))->GetActorEnableCollision(),TEXT("loose oars and soft bottom")))return false;
    // Never set the hull transform or the heading from the test navigator.
    int Leg=0;
    double Throttle=0.,Helm=0.;
    for(int i=0;i<6000 && DAStrandTrial::Drive(Strand,Leg,Throttle,Helm);++i)
        if(!Frame(Throttle,Helm))return false;
    const auto Width=(Port->GetActorLocation()-Starboard->GetActorLocation()).Size();
    if(!Check(FMath::Abs(Width-137.992)<.03 && Folded.AngularDistance(Port->GetActorQuat())>.31 &&
        Port->GetActorQuat().AngularDistance(Starboard->GetActorQuat())>1.,TEXT("rowlock spacing and sweep")))return false;
    UE_LOG(LogTemp,Display,TEXT("StrandCheck rowlocks=%.3f stroke=%.2f"),Width,Folded.AngularDistance(Port->GetActorQuat()));
    if(!Check(Leg==DAStrandTrial::Legs && !Strand.Strikes && Strand.AtPier() &&
              Strand.Haze()>.99,TEXT("safe channel and dock")))return false;
    Press(Binding(TEXT("Use")));
    if(!Check(Strand.Done && Screen==Page::Play,TEXT("landfall")))return false;
    UE_LOG(LogTemp,Display,TEXT("StrandCheck %.1f m on foot, %.1f m afloat, %.2f s, tide wait %.2f s, %s, line %d, mark %.0f"),
        Walked,Strand.Distance,Strand.Time,Idle,Transfer?TEXT("bridge radio"):TEXT("shoal mirror"),Strand.Loaded,Strand.Mark);
    return true;
}

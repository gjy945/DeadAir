// Probe the cooked geometry twice, with a missed stop on the campaign run.
bool ADADesk::CheckCity(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Day)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Message) {
        Valid&=Pass;
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("CityCheck failure: %s"),Message);
    };
    Require(Hunter && Hunter->Ready(),TEXT("guide present"));
    for (auto& Clip:BayClips) Require(IsValid(Clip.Value),*Clip.Key.ToString());
    for (const auto* Name:{TEXT("CityABell"),TEXT("CityAdoorStopCentre"),TEXT("CityRideBell"),TEXT("CityRideLight"),
        TEXT("CityMap"),TEXT("CityPunch0"),TEXT("CityPunch1"),TEXT("CityPunch2"),TEXT("CityRideShell"),
        TEXT("CityRideDeck"),TEXT("CityRideDoorStopCentre"),TEXT("CityReader"),TEXT("CityExitGate"),
        TEXT("CityRideCord"),TEXT("CityRideLit"),TEXT("CityKerb"),
        TEXT("CityCar0"),TEXT("CityCar1"),TEXT("CityCar2"),TEXT("CityCar3"),TEXT("CityGaugeHand"),
        TEXT("CityGaugeBand"),TEXT("CityVent"),TEXT("CityPump"),TEXT("CityCover"),TEXT("CityLadder")})
        Require(StopPart(Name)!=nullptr,Name);
    if (!Valid) return false;
    for(const TCHAR* Prefix:{TEXT("CityA"),TEXT("CityRide")}) {
        auto* Back=StopPart(FName(*(FString(Prefix)+TEXT("Back"))));
        auto* Cap=StopPart(FName(*(FString(Prefix)+TEXT("Button"))));
        if(!Back || !Cap)return false;
        const auto Parts=Back->GetComponentsByTag(UStaticMeshComponent::StaticClass(),TEXT("BellTrim"));
        auto* Face=Cast<UStaticMeshComponent>(Cap->GetRootComponent());
        Require(Parts.Num()==6 && Face && Face->GetMaterial(0) &&
            Face->GetMaterial(0)->GetName()==TEXT("M_TransitRed"),TEXT("switch plunger and seal loaded"));
        for(auto* Part:Parts)
            Require(CastChecked<UStaticMeshComponent>(Part)->GetCollisionEnabled()==ECollisionEnabled::NoCollision,
                TEXT("trim does not steal input"));
    }
    const FVector Start=Agent->GetActorLocation();
    UE_LOG(LogTemp,Display,TEXT("CityCheck spawn %s parts=%d moving=%d"),*Start.ToString(),CityParts.Num(),TransitPieces.Num());
    auto* Motion=Agent->GetCharacterMovement();
    auto Set=[&](FVector P) {
        Agent->SetActorLocation(P,false,nullptr,ETeleportType::TeleportPhysics);
        PreviousFeet=P;
    };
    TArray<FVector> Area;
    auto Flood=[&](const TCHAR* Label,FVector At) {
        Set(At);
        Area=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        for (const auto& Pt:Area) Bounds+=Pt;
        UE_LOG(LogTemp,Display,TEXT("CityCheck %s floor=%d low=%s high=%s"),Label,Area.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Require(Area.Num()>4 && Area.Num()<155000,Label);
    };
    auto Touch=[&](FName Key,bool Aboard=false) {
        AActor* Target=StopPart(Key);
        FVector Here;FRotator Aim;
        bool Hit=Target && CityPrompt(Target);
        if (Hit && Aboard) {
            TArray<FVector> Aisle;
            for (const auto& P:Area) if (FMath::Abs(P.X-2160)<79 && FMath::Abs(P.Y-City.Position())<161 && P.Z>32) Aisle.Add(P);
            Hit=CanReach(World,Target,Agent,Aisle,&Here,&Aim);
        } else if (Hit) Hit=CanReach(World,Target,Agent,Area,&Here,&Aim);
        if (Hit) {
            Set(Here);
            if (Aboard) {
                // CanReach uses a clearance of 3 cm. Settle the real capsule
                // on the deck before measuring its offset for the whole ride.
                Motion->StopMovementImmediately();
                Motion->SetMovementMode(MOVE_Falling);
                Motion->SetMovementMode(MOVE_Walking);
                Require(DAFooting::Surface(Agent)==StopPart(TEXT("CityRideDeck"))->GetRootComponent(),
                        TEXT("passenger stands on shuttle deck"));
            }
            Agent->Eye->SetWorldRotation(Aim);
            Hit=Agent->Aim()==Target;
            if (Hit) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,146,0));
        }
        UE_LOG(LogTemp,Display,TEXT("CityCheck touch %s hit=%d"),*Key.ToString(),Hit);
        Require(Hit,*Key.ToString());
        return Hit;
    };
    auto Walk=[&](FVector From,FVector To,const TCHAR* What) {
        Set(From+FVector(0,0,92));
        Motion->StopMovementImmediately();
        Motion->SetMovementMode(MOVE_Walking);
        for (int I=0;I<600 && FVector::Dist2D(Agent->GetActorLocation(),To)>15.;++I) {
            Agent->AddMovementInput((To-From).GetSafeNormal2D(),1.,true);
            Motion->TickComponent(1.f/60,LEVELTICK_All,&Motion->PrimaryComponentTick);
        }
        Motion->StopMovementImmediately();
        FVector End=Agent->GetActorLocation()-FVector(0,0,92);
        UE_LOG(LogTemp,Display,TEXT("CityCheck walk %s got=%s"),What,*End.ToString());
        Require(FVector::Dist(End,To)<27.,What);
        PreviousFeet=Agent->GetActorLocation();
    };
    const auto* Hound=Hunter.Get();
    const FVector AtGuide=Hound->GetActorLocation();
    Hunter->Hear(AtGuide,4500);
    const FPrey Guest{AtGuide+FVector(75,0,0),AtGuide+FVector(75,0,151),false,false,FVector(-1,0,0),true};
    Require(!Hunter->Advance(.1f,Guest) && !Hunter->Pursuing() && !Hunter->Investigating() && !Hunter->Sees(Guest),
            TEXT("hound ignores light and footsteps"));
    Flood(TEXT("inside"),Start);
    Require(!CanReach(World,StopPart(TEXT("CityMap")),Agent,Area),TEXT("arrival doors secure"));
    auto* Cap=StopPart(TEXT("CityAButton"));
    const FVector Rest=Cap->GetActorLocation();
    if (!Touch(TEXT("CityABell"))) return false;
    Require(Cap->GetActorLocation().Y-Rest.Y>.61,TEXT("ticket switch moves on press"));
    Require(City.Ticket,TEXT("ticket on initial press"));
    for(int I=0;I<9;++I) TickCity(.1f);
    Require(Cap->GetActorLocation().Equals(Rest,.02),TEXT("ticket switch returned"));
    Walk({-2530,-1960,36},{-2180,-1960,11},TEXT("exit low-floor bus"));
    Flood(TEXT("interchange"),Start);
    Require(Area.ContainsByPredicate([](const FVector& P) {
        return FMath::Abs(P.X)<58. && FMath::Abs(P.Y-DACity::Route::Cross)<80. && FMath::Abs(P.Z-14.1)<.1;
    }),TEXT("raised refuge walkable at crossing"));
    if (!Touch(TEXT("CityMap"))) return false;
    for (int I=0;I<3;++I) {
        const FName RouteId=*FString::Printf(TEXT("CityPath%d%d"),City.Change,I);
        Require(StopPart(RouteId) && !StopPart(RouteId)->IsHidden(),TEXT("correct route overlay"));
        if (I!=City.Stop()) Touch(*FString::Printf(TEXT("CityPunch%d"),I));
    }
    Require(!City.Stamped && City.Studied,TEXT("wrong punch returns ticket"));
    Touch(*FString::Printf(TEXT("CityPunch%d"),City.Stop()));
    Require(City.Stamped,TEXT("correct punch"));
    if (!Valid) return false;
    for(int I=0;I<500 && City.Leg!=5;++I) TickCity(.1f);
    Require(City.Leg==5 && !Hunter->Pursuing() && Hunter->GetActorLocation().X==1280.,TEXT("guide across refuge"));
    const auto Previous=City;
    if(!Touch(Transfer?TEXT("CityRequest1"):TEXT("CityRequest0")))return false;
    const double When=City.RequestAt;
    Set({-1240.,1450.,103.});
    for(int J=0;J<150 && !City.Safe();++J)TickCity(.1f);
    Require(City.Safe() && When>=0. && !Caught(),TEXT("all lanes waiting at the second refuge"));
    for(int I=0;I<4;++I) {
        const auto* Car=StopPart(*FString::Printf(TEXT("CityCar%d"),I));
        Require(Car && FMath::Abs(Car->GetActorLocation().Y-City.StopY(I))<.1,TEXT("stop line"));
    }
    // Move a grounded player across both kerbs at the game's walk speed.
    // Tick real car transforms and swept impact tests for every movement step.
    Set({-1015.,City.Zebra,103.});
    Motion->StopMovementImmediately();
    Motion->SetMovementMode(MOVE_Walking);
    const float PaceBefore=Motion->MaxWalkSpeed;
    Motion->MaxWalkSpeed=298.f;
    for (int J=0;J<540 && Agent->GetActorLocation().X<1005. && !Caught();++J) {
        Agent->AddMovementInput(FVector::ForwardVector,1.f,true);
        Motion->TickComponent(1.f/60,LEVELTICK_All,&Motion->PrimaryComponentTick);
        TickCity(1.f/60);
    }
    Motion->StopMovementImmediately();
    Motion->MaxWalkSpeed=PaceBefore;
    UE_LOG(LogTemp,Display,TEXT("CityCheck north crossing distance=%.1f cm"),Agent->GetActorLocation().X+1015.);
    Require(!Caught() && City.Safe() && Agent->GetActorLocation().X>=1005.,TEXT("second refuge clear"));
    for(int J=0;J<440 && City.Pending();++J)TickCity(.1f);
    Require(!City.Pending() && !Caught(),TEXT("traffic released"));
    for(int I=0;I<4;++I) {
        const auto* Vehicle=StopPart(*FString::Printf(TEXT("CityCar%d"),I));
        Require(Vehicle && FMath::Abs(Vehicle->GetActorLocation().Y-DACity::Car::Y(I,City.Clock))<.1,TEXT("return to traffic"));
    }
    UE_LOG(LogTemp,Display,TEXT("CityCheck four stationary cars, second crossing and release checked"));
    City=Previous;PoseCity(City.Clock,true);
    if (!Transfer) {
        City.Clock=4.4;
        Set({DACity::Car::Lanes[0],DACity::Car::Y(0,City.Clock),92});
        TickCity(.04f);
        Require(Caught(),TEXT("unattended car hits pedestrian"));
        ResetCity();
        Require(!Caught() && City.Stamped && Agent->GetActorLocation().X<-1000.,TEXT("safe pavement with punched ticket"));
    }
    Require(!CanReach(World,StopPart(TEXT("CityPump")),Agent,Area),TEXT("platform isolated before ride"));
    Require(!CanReach(World,StopPart(TEXT("CityRideBell")),Agent,Area),TEXT("reader controls entry"));
    if (!Touch(TEXT("CityReader"))) return false;
    for(int I=0;I<8;++I) TickCity(.1f);
    Walk({2480,-350,11},{2160,-350,36},TEXT("board shuttle"));
    Flood(TEXT("board"),Start);
    if (!Touch(TEXT("CityRideBell"),true)) return false;
    Require(RidingBus() && Motion->MovementMode==MOVE_None,TEXT("departure latches before turning"));
    const FVector Offset=Agent->GetActorLocation()-StopPart(TEXT("CityRideDeck"))->GetActorLocation();
    bool Aligned=true,Pull=false;
    double Drift=0.;
    for(int I=0;I<895 && (City.Phase==DACity::Journey::Closing || City.Phase==DACity::Journey::Riding);++I) {
        TickCity(1.f/48);
        const FVector Delta=Agent->GetActorLocation()-StopPart(TEXT("CityRideDeck"))->GetActorLocation()-Offset;
        if (Delta.Size()>.025 && Aligned) {
            UE_LOG(LogTemp,Display,TEXT("CityCheck drift frame=%d state=%d delta=%s rider=%s deck=%s"),I,
                int32(City.Phase),*Delta.ToString(),*Agent->GetActorLocation().ToString(),*StopPart(TEXT("CityRideDeck"))->GetActorLocation().ToString());
        }
        Drift=FMath::Max(Drift,Delta.Size());
        Aligned&=Delta.Size()<.025;
        if (!Transfer && !Pull && City.BesideLight()) {
            Press(Binding(TEXT("Use")));
            Pull=true;
        }
    }
    Require(Aligned && City.Requested==!Transfer && City.Late()==Transfer,TEXT("carriage, moving bell and missed stop"));
    Require(StopPart(TEXT("CityRideLit"))->IsHidden()==Transfer,TEXT("request lamp follows bell"));
    if (Transfer) Press(Binding(TEXT("Use")));
    for(int I=0;I<10;++I) TickCity(.1f);
    UE_LOG(LogTemp,Display,TEXT("CityCheck ride offset=%d requested=%d handRelease=%d distance=%.1f"),Aligned,City.Requested,Transfer,City.Position()-City.Origin);
    Require(City.Phase==DACity::Journey::Docked && City.Door==1. && Motion->IsMovingOnGround(),TEXT("alight"));
    UE_LOG(LogTemp,Display,TEXT("CityCheck peak passenger drift %.5f cm"),Drift);
    if (City.Phase!=DACity::Journey::Docked) return false;
    Walk({2160,8720,36},{2550,8720,11},TEXT("alight shuttle"));
    Flood(TEXT("terminal"),{2160,8720,129});
    Walk({3040,8770,11},{4690,8770,-207},TEXT("down service ramp"));
    Walk({4690,8770,-207},{3040,8770,11},TEXT("up service ramp"));
    Touch(TEXT("CityCover"));
    Require(!City.Opened,TEXT("pressure latch"));
    Touch(TEXT("CityVent"));
    Touch(TEXT("CityPump"));
    if (!City.Running || !City.Outlet) return false;
    for (int I=0;I<130 && !City.OnMark();++I) TickCity(.07f);
    const auto Gauge=StopPart(TEXT("CityGaugeHand"))->GetActorLocation().Z;
    Require(FMath::Abs(Gauge-StopPart(TEXT("CityGaugeBand"))->GetActorLocation().Z)<8,TEXT("water gauge agrees"));
    Touch(TEXT("CityPump"));
    Touch(TEXT("CityCover"));
    for(int I=0;I<16;++I) TickCity(.1f);
    Require(City.Equalized && City.Cover==1.,TEXT("lid moved"));
    Touch(TEXT("CityLadder"));
    Require(City.Finished && Screen==Page::Play,TEXT("ladder leads out"));
    return Valid;
}

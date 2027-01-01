// Exercise two itineraries through mapped inputs, swept movement and actual
// sight lines. The transfer run deliberately misses the bag and first call.
bool ADADesk::CheckAirport(bool Transfer) {
    using P=DAAir::Phase;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || Hunter || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Hall,.032f))return false;
    bool Valid=true;
    auto Check=[&](bool Good,const TCHAR* Label) {
        if (!Good)UE_LOG(LogTemp,Error,TEXT("AirportCheck failed: %s"),Label);
        Valid&=Good;
    };
    Check(Agent->Carrying()==Transfer && !Agent->Lit(),TEXT("carried torch"));
    for (const auto& Cue:BayClips)Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (const auto& Pair:AirInputs)Check(AirPart(Pair.Key)!=nullptr,*Pair.Key.ToString());
    Check(WingSign.IsValid() && StampSign.IsValid() && BoardSign.IsValid(),TEXT("readouts"));
    for (auto& Step:Treads)Check(Step.IsValid(),TEXT("chain of steps"));
    for(int I=0;I<WalkTiles.Num();++I) {
        Check(WalkTiles[I].IsValid(),TEXT("belt"));
        if(I<16 || !WalkTiles[I].IsValid())continue;
        auto* Plate=WalkTiles[I]->FindComponentByClass<UStaticMeshComponent>();
        Check(Plate && Plate->GetMaterial(0) && Plate->GetMaterial(0)->GetFName()==
            ((I-16)%5?FName(TEXT("M_MovingTread")):FName(TEXT("M_AttentionTread"))),TEXT("belt materials"));
    }
    int Glazed=0;
    for(TActorIterator<AActor> It(World);It;++It)if(It->Tags.Num() && It->Tags[0].ToString().StartsWith(TEXT("AirWindow"))) {
        auto* Window=It->FindComponentByClass<UStaticMeshComponent>();
        Check(Window && Window->GetMaterial(0) && Window->GetMaterial(0)->GetFName()==TEXT("M_ConcourseGlass") &&
            Window->GetCollisionResponseToChannel(ECC_Visibility)==ECR_Ignore,TEXT("scuffed glass is transparent to photos"));
        ++Glazed;
    }
    Check(Glazed==13,TEXT("terminal glazing"));
    auto Id=[](const TCHAR* Type,int I){return FName(FString::Printf(TEXT("Air%s%d"),Type,I));};
    for (auto Sign:{TEXT("AirPanel0"),TEXT("AirPanel1"),TEXT("AirBeltNo"),TEXT("AirDirectory"),TEXT("AirUp"),TEXT("AirLeft"),
                    TEXT("AirFlight0"),TEXT("AirFlight1"),TEXT("AirFlight2"),TEXT("AirM17"),TEXT("AirWing0"),TEXT("AirWing1")}) {
        auto* Part=AirPart(Sign);
        Check(Part && Part->FindComponentByClass<UTextRenderComponent>(),Sign);
    }
    for (int I=0;I<3;++I)Check(AirPart(Id(TEXT("Tail"),I))!=nullptr,TEXT("aircraft number"));
    if (!Valid)return false;
    const FVector Start=Agent->GetActorLocation();
    auto* Move=Agent->GetCharacterMovement();
    auto Set=[&](FVector At) {
        Move->StopMovementImmediately();
        Move->SetMovementMode(MOVE_Walking);
        Agent->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
        Move->bForceNextFloorCheck=true;
    };
    TArray<FVector> Floor;
    auto Flood=[&](bool Open) {
        Set(Start);
        Floor=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        bool C=false,W=false;
        for (const auto& Pt:Floor) {
            Bounds+=Pt;
            C|=Pt.X>7400 && Pt.Y<-2400 && Pt.Z>=499;
            W|=Pt.X>7400 && Pt.Y>2400 && Pt.Z>=499;
        }
        UE_LOG(LogTemp,Display,TEXT("AirportCheck floor %d from %s to %s"),Floor.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Check(Floor.Num()>45000 && Floor.Num()<130000 && C && W,TEXT("connected check-in and both piers"));
        Check((Bounds.Max.X>10510)==Open && Bounds.Max.X<10870 && Bounds.Min.X>-980 && Bounds.Min.Y>-3300 && Bounds.Max.Y<3300,TEXT("gated jet bridge"));
    };
    auto Tap=[&](FName Key) {
        auto* Device=AirPart(Key);
        FVector At;
        FRotator Aim;
        bool Ok=Device && (Key==TEXT("Torch") || AirportPrompt(Device)) && CanReach(World,Device,Agent,Floor,&At,&Aim);
        if (Ok) {
            Set(At);
            Agent->Eye->SetWorldLocationAndRotation(At+FVector(0,0,70),Aim);
            Ok=Agent->Aim()==Device;
            if (Ok)Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,151,0));
        }
        UE_LOG(LogTemp,Display,TEXT("AirportCheck ray %s %d stage %d"),*Key.ToString(),Ok,int(Air.Step));
        Check(Ok,*Key.ToString());
    };
    Flood(false);
    Tap(TEXT("AirStub"));
    if (!Transfer)Tap(TEXT("Torch"));
    Check(Agent->Carrying(),TEXT("inspection lamp"));
    if (Transfer) {
        Air.Advance(DAAir::Collect,AirportPosition());
        PoseAirport();
        Check(AirPart(Id(TEXT("Case"),Air.Bag))->IsHidden() && !AirPart(TEXT("AirFound"))->IsHidden(),TEXT("ten laps"));
        Tap(TEXT("AirLost"));
    } else {
        Tap(Id(TEXT("Case"),(Air.Bag+1)%6));
        Check(Air.Step==P::Claim,TEXT("wrong colour"));
        Tap(Id(TEXT("Case"),Air.Bag));
    }
    Check(Air.Step==P::Directory,TEXT("one bag"));
    Tap(TEXT("AirDesk"));
    Tap(Id(TEXT("Check"),(Air.Row+1)%3));
    Check(Air.Step==P::CheckIn,TEXT("wrong boarding desk"));
    Tap(Id(TEXT("Check"),Air.Row));
    Check(Air.Step==P::Ascent,TEXT("tag matched"));
    auto Frame=[&]() {
        Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
        TickAirport(1.f/60);
    };
    for (int Lane:{1,-1}) {
        Set({Lane>0?2803.:4038.,-Lane*DAAir::Rail,Lane>0?93.:593.});
        for (int I=0;I<660;++I)Frame();
        const auto At=Agent->GetActorLocation();
        UE_LOG(LogTemp,Display,TEXT("AirportCheck escalator %d %s"),Lane,*At.ToString());
        Check(Lane==1?(At.X>4055 && At.Z>588):(At.X<2785 && At.Z<97),TEXT("automatic floor travel"));
    }
    Tap(TEXT("AirMap"));
    Check(Air.Step==P::Meeting,TEXT("changed wing"));
    Tap(Id(TEXT("Brake"),1-Air.Wing));
    Check(Air.Step==P::Meeting,TEXT("wrong wing"));
    const int Side=DAAir::Sector(Air.Wing);
    Set({4890,2130.*Side,593});
    for(int I=0;I<1100 && Air.Dial()!=Air.Minute;++I)TickAirport(1.f/60);
    Tap(Id(TEXT("Brake"),Air.Wing));
    Check(Air.Step==P::Survey,TEXT("correct minute"));
    Tap(Id(TEXT("Scope"),Air.Wing));
    Check(Air.Viewing,TEXT("scope in reach"));
    Set({7845,2500.*Side,593});
    auto Sight=[&](int I) {
        const FVector From=Agent->GetActorLocation()+FVector(0,0,70);
        const auto Aim=(AirPart(Id(TEXT("Tail"),I))->GetActorLocation()-From).Rotation();
        Agent->Eye->SetWorldLocationAndRotation(From,Aim);
        const auto Hit=AirportAction(Agent->Aim());
        UE_LOG(LogTemp,Display,TEXT("AirportCheck scope %d saw %d"),I,Hit.Index);
        Check(Hit.Key==DAAir::Device::Photo && Hit.Index==I,TEXT("window sight line"));
        Press(Binding(TEXT("Use")));
    };
    Sight((Air.Tail+1)%3);Sight((Air.Tail+2)%3);
    Check(Air.Viewing,TEXT("wrong registration"));
    Sight(Air.Tail);
    Check(!Air.Viewing && Air.Step==P::Cross,TEXT("photo accepted"));
    const auto Unsent=Air;
    auto* Case=AirPart(Id(TEXT("Case"),Air.Bag));
    Check(Case && !Case->IsHidden() && Case->GetActorLocation().Z>500.,TEXT("tagged baggage delivered"));
    Tap(Id(TEXT("Case"),Air.Bag));
    Check(Air.Dispatched && !AirportPrompt(Case),TEXT("case dispatch once"));
    Air.Time=3.8;
    Set({DAAir::XWalk,2201.*Side,593});
    // Step onto the belt after the handle has passed. Both travel at belt speed.
    for (int I=0;I<46;++I)TickAirport(1.f/60);
    Set({DAAir::XWalk,2190.*Side,593});
    for(int I=0;I<251;++I)Frame();
    const auto Upright=Agent->GetActorLocation();
    Check(Air.Scanned && Air.Cover>2.59 && Air.Camera==0. && Air.Direction==-Side &&
          !Agent->bIsCrouched && Upright.Y*Side<940 && Upright.Y*Side>550 &&
          AirPart(Id(TEXT("Beam"),Air.Wing))->IsHidden() && !AirPart(Id(TEXT("Glow"),Air.Wing))->IsHidden(),
          TEXT("luggage shields a standing passenger"));
    UE_LOG(LogTemp,Display,TEXT("AirportCheck screened bag=%d wing=%d cover=%.3f rider=%.2f case=%.2f"),
        Air.Bag,Air.Wing,Air.Cover,Upright.Y*Side,Case->GetActorLocation().Y*Side);
    Air=Unsent;PoseAirport();
    Set({DAAir::XWalk,1120.*Side,593});
    Air.Time=7.*FMath::CeilToInt(Air.Time/7.);
    TickAirport(.03f);
    Check(Air.Direction==Side && Air.Camera>0,TEXT("red light reversed belt"));
    Tap(Id(TEXT("Reverse"),Air.Wing));
    Set({DAAir::XWalk,1811.*Side,593});
    Agent->Crouch();
    for (int I=0;I<760;++I)Frame();
    const auto Across=Agent->GetActorLocation();
    UE_LOG(LogTemp,Display,TEXT("AirportCheck walk %s crouched=%d"),*Across.ToString(),int(Agent->bIsCrouched));
    Check(Agent->bIsCrouched && Across.Y*Side<-2210 && Air.Step==P::Endorse && Air.Revealed,TEXT("low passage"));
    Agent->UnCrouch();
    for (int I=0;I<12;++I)Frame();
    Tap(Id(TEXT("Press"),Air.Wing*3+Air.Code()));
    Tap(Id(TEXT("Press"),(1-Air.Wing)*3+(Air.Code()+1)%3));
    Check(Air.Step==P::Endorse,TEXT("wrong press and wing"));
    Tap(Id(TEXT("Press"),(1-Air.Wing)*3+Air.Code()));
    Check(Air.Step==P::Depart && Air.Seal==1.,TEXT("stamp"));
    if (Transfer) {
        Check(Air.Advance(66.,AirportPosition())==DAAir::Result::Missed && Air.Flights==1,TEXT("same pass reissued"));
    }
    Tap(TEXT("AirReader"));
    Check(Air.Step==P::Depart && Air.Countdown==1000,TEXT("request earlier call"));
    Tap(TEXT("AirReader"));
    for (int I=0;I<49;++I)TickAirport(1.f/60);
    Check(Air.Step==P::Tunnel && Air.Open==1,TEXT("gate slides"));
    Flood(true);
    // An uninterrupted walk catches gaps hidden by isolated interaction
    // probes. Approach the belt from the side, take the stair, go around
    // the sorting pit and bypass the scanner on the window side.
    const double S=Side;
    const FVector2D Walk[]={{150,0},{276,585},{1077,588},{1485,431},{1757,0},{2473,-139},
        {2797,-138},{3464,-138},{4139,-138},{4347,0},{4358,S*1553},{4768,S*2044},
        {4580,S*1730},{4580,S*1280},{5260,S*1183},{5260,S*1922},{5447,S*2070},{6253,S*2122},
        {6810,S*2054},{6888,S*2451},{7517,S*2514},{7800,S*2337},{7762,S*1585},
        {7771,S*1041},{7780,0},{8050,0}};
    double Distance=0.;
    Move->MaxWalkSpeed=317.f;
    for (const auto& Point:Walk) {
        const FVector Goal(Point.X,Point.Y,0);
        for (int I=0;I<530;++I) {
            const FVector Before=Agent->GetActorLocation();
            if (FVector::Dist2D(Before,Goal)<9.)break;
            Agent->AddMovementInput((Goal-Before).GetSafeNormal2D(),1.f,true);
            Frame();
            const double Stride=FVector::Dist(Before,Agent->GetActorLocation());
            Check(Stride<13.,TEXT("no snap on escalator"));
            Distance+=Stride;
        }
        Move->StopMovementImmediately();
        const FVector Here=Agent->GetActorLocation();
        if (FVector::Dist2D(Here,Goal)>9. || !Move->IsMovingOnGround()) {
            UE_LOG(LogTemp,Error,TEXT("AirportCheck blocked %s vs %s"),*Here.ToString(),*Goal.ToString());
            return false;
        }
    }
    UE_LOG(LogTemp,Display,TEXT("AirportCheck walking route side=%d %.2f m to scanner bypass"),Side,Distance*.01);
    for (int I=0;I<540 && Air.Step!=P::End;++I) {
        Move->MaxWalkSpeed=360.f;
        Agent->AddMovementInput(FVector(1,0,0),1.f,true);
        Frame();
    }
    UE_LOG(LogTemp,Display,TEXT("AirportCheck boarded at %s"),*Agent->GetActorLocation().ToString());
    Check(Air.Step==P::End && Screen==Page::Play,TEXT("walk to sand"));
    return Valid;
}

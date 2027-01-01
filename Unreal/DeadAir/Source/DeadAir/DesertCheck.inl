// Check both orders of the first two landmarks. Each tap goes through the
// active binding, the character's 246 cm trace and the actual collision mesh.
bool ADADesk::CheckDesert(bool Transfer) {
    using S=DAErg::Step;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || Hunter || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Day,.047f))return false;
    bool Valid=true;
    auto Check=[&](bool Good,const TCHAR* Label) {
        if (!Good)UE_LOG(LogTemp,Error,TEXT("DesertCheck failed: %s"),Label);
        Valid&=Good;
        return Good;
    };
    auto Id=[](const TCHAR* Type,int I){return FName(FString::Printf(TEXT("Erg%s%d"),Type,I));};
    Check(Agent->Carrying()==Transfer && !Agent->Lit(),TEXT("carried torch"));
    Check(Spirits.Num()==4 && SandBed.IsValid() && SkyTime && WetSand,TEXT("cast, sky and terrain"));
    for (const auto& Cue:BayClips)Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (FName Name:{FName(TEXT("SandStep1")),FName(TEXT("SandStep2")),FName(TEXT("SandStep3"))}) {
        auto* StepClip=BayClips.FindRef(Name).Get();
        Check(StepClip && StepClip->IsOneShot() && StepClip->GetDuration()>.17f && StepClip->GetDuration()<.25f,TEXT("single step without tail"));
    }
    for (const auto& Pair:ErgInputs)Check(Landmark(Pair.Key)!=nullptr,*Pair.Key.ToString());
    for (auto& Ghost:Spirits) {
        Check(Ghost.Body.IsValid() && !Ghost.Body->IsVisible(),TEXT("no clear-day apparitions"));
        Check(SandEdge(Ghost.Home,Ghost.Home),TEXT("spirit den unblocked"));
    }
    if (!Valid)return false;
    auto* Move=Agent->GetCharacterMovement();
    const FVector Start=Agent->GetActorLocation();
    // All the settled work sites must agree with the DCC height survey.
    for (FVector Ground:{FVector(424,0,70),FVector(3000,-1600,460),FVector(4555,-3502,-90),
            FVector(7740,-600,320),FVector(9300,2300,120),FVector(11400,2400,530),
            FVector(13390,-1120,730),FVector(15502,-1078,480)}) {
        const double Datum=Ground.Z;
        if (!Check(DuneHeight(Ground) && FMath::Abs(Ground.Z-Datum)<4.,TEXT("height at station")))
            UE_LOG(LogTemp,Error,TEXT("DesertCheck terrain %s expected %.1f"),*Ground.ToString(),Datum);
    }
    Check(Plumes.Num()==16,TEXT("suspended dust"));
    auto Set=[&](FVector At) {
        Move->StopMovementImmediately();
        Move->SetMovementMode(MOVE_Walking);
        Agent->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
        Move->bForceNextFloorCheck=true;
        Agent->Eye->SetWorldLocation(At+FVector(0,0,70));
    };
    auto FeetAt=[&](double X,double Y) {
        FVector Feet(X,Y,0);
        Check(DuneHeight(Feet),TEXT("stable ground"));
        return Feet;
    };
    const auto WalkShape=FCollisionShape::MakeCapsule(33.f,90.f);
    const FCollisionQueryParams Query(NAME_None,false,Agent);
    auto Tap=[&](FName Key) {
        auto* Item=Landmark(Key);
        if (!Item)return Check(false,*Key.ToString());
        FVector Centre,Extent;
        Item->GetActorBounds(true,Centre,Extent);
        TArray<FVector> Nearby;
        for (double Radius:{119.,154.,88.,191.,65.})for (int A=0;A<24;++A) {
            auto P=Centre+FRotator(0,180+A*15,0).Vector()*Radius;
            if (!DuneHeight(P) || World->OverlapBlockingTestByChannel(P+FVector(0,0,93),FQuat::Identity,ECC_Pawn,WalkShape,Query))continue;
            Nearby.Add(P);
        }
        FVector At;
        FRotator Aim;
        bool Ok=!Item->IsHidden() && (Key==TEXT("Torch") || DesertPrompt(Item)) && CanReach(World,Item,Agent,Nearby,&At,&Aim);
        if (Ok) {
            Set(At);
            Agent->Eye->SetWorldRotation(Aim);
            Ok=Agent->Aim()==Item;
            if (Ok)Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,151,0));
        }
        if (!Ok)UE_LOG(LogTemp,Error,TEXT("DesertCheck target %s %s at %s, space=%d"),*Key.ToString(),
            *GetNameSafe(Item),*Centre.ToString(),Nearby.Num());
        return Check(Ok,*Key.ToString());
    };
    if (!Transfer)Tap(TEXT("Torch"));
    Check(Agent->Carrying(),TEXT("collect lamp"));
    Tap(TEXT("ErgChart"));
    Tap(TEXT("ErgBottle"));
    Check(Erg.At==S::Survey && Erg.Water==3 && Landmark(TEXT("ErgBottle"))->IsHidden(),TEXT("kit without sustained aim"));
    if (!Transfer)Tap(TEXT("ErgBearing"));
    Tap(TEXT("ErgRefill"));
    for (FName Key:{FName(TEXT("ErgDraw")),FName(TEXT("ErgPour")),FName(TEXT("ErgDrain")),FName(TEXT("ErgPour")),
        FName(TEXT("ErgDraw")),FName(TEXT("ErgPour"))})Tap(Key);
    if (Transfer)Tap(TEXT("ErgBearing"));
    Check(Erg.Measured && Erg.Large==4 && Erg.At==S::Court,TEXT("balanced after either itinerary"));
    const int Other=(Erg.Key+1)%3;
    Check(Landmark(Id(TEXT("Column"),Erg.Key))->GetActorScale3D().Z<Landmark(Id(TEXT("Column"),Other))->GetActorScale3D().Z,
          TEXT("shaft scale matches chosen shadow"));
    Tap(Id(TEXT("Channel"),Other));
    Check(Erg.At==S::Court,TEXT("long shadow denied"));
    Tap(Id(TEXT("Channel"),Erg.Key));
    for(int I=0;I<100;++I)TickDesert(1.f/60);
    Check(Erg.Float==1. && Erg.At==S::Rope,TEXT("float up"));
    Tap(TEXT("ErgLine"));
    Erg.Time=3.;Tap(TEXT("ErgPeg"));
    Check(Erg.At==S::Signal,TEXT("slack line"));
    Erg.Time=5.;Tap(TEXT("ErgPeg"));
    Check(Erg.At==S::Stars && Erg.Plume>0,TEXT("release on gust"));
    if (!Valid)return false;
    auto& Ghost=Spirits[3];
    auto TestFrom=[&](double DX,double DY) {
        auto Spot=FeetAt(Ghost.Home.X+DX,Ghost.Home.Y+DY);
        Set(Spot+FVector(0,0,93));
        Agent->Eye->SetWorldRotation((Ghost.Feet+FVector(0,0,133)-Agent->Eye->GetComponentLocation()).Rotation());
    };
    TestFrom(-484,512);
    Ghost.Angle=-47.;
    Erg.Time=44.;Erg.Plume=0;
    for(int I=0;I<43;++I)TickDesert(1.f/60);
    Check(Erg.InStorm && !Ghost.Pursuit && Ghost.Body->IsVisible(),TEXT("no rear acquisition"));
    Ghost.Angle=133.;
    TickDesert(1.f/60);
    Check(Hunted() && Ghost.Pursuit && Ghost.Seen,TEXT("immediate sight"));
    auto Previous=Ghost.Feet;
    for(int I=0;I<17;++I) {
        TickDesert(1.f/60);
        Check(FVector::Dist(Previous,Ghost.Feet)<11. && SandEdge(Previous,Ghost.Feet),TEXT("continuous pursuit"));
        Previous=Ghost.Feet;
    }
    Check(FVector::Dist2D(Ghost.Home,Ghost.Feet)>94,TEXT("pursuer motion"));
    const auto Last=Ghost.Last;
    Set(FeetAt(13280,-1110)+FVector(0,0,93));
    for(int I=0;I<130;++I)TickDesert(1.f/60);
    Check(Ghost.Pursuit && Ghost.Last.Equals(Last,1.) && FVector::Dist2D(Last,Ghost.Feet)<153,TEXT("search last seen"));
    for(int I=0;I<238;++I)TickDesert(1.f/60);
    Check(!Ghost.Pursuit && !Caught(),TEXT("give up at refuge"));
    TestFrom(-484,512);
    Check(DesertAction(Agent->Aim()).Id==DAErg::Thing::Splash,TEXT("clear throw"));
    Press(Binding(TEXT("Use")));
    Check(Erg.Water==2 && Ghost.Wet,TEXT("water repels"));
    for (int I=0;I<62;++I)TickDesert(1.f/60);
    Check(!Ghost.Body->IsVisible() && !Ghost.Pursuit,TEXT("no return during same storm"));
    Agent->Eye->SetWorldRotation(FRotator(-78.,26.,0.));
    const auto Pour=DesertAction(Agent->Aim());
    Check(Pour.Id==DAErg::Thing::Soak,TEXT("ground in reach"));
    Press(Binding(TEXT("Use")));
    Agent->Eye->SetWorldRotation(FRotator(0.,0.,0.));
    const auto Spot=Erg.Pool[0];
    Check(Spot.Until>Erg.Time && Erg.Water==1,TEXT("shared wet ground"));
    const auto WadiOrigin=FeetAt(Spot.Centre.X-310.,Spot.Centre.Y);
    const auto EndSpot=FeetAt(Spot.Centre.X+310.,Spot.Centre.Y);
    TArray<FVector> Trail;
    Check(!SandEdge(WadiOrigin,EndSpot) && TraceWadi(WadiOrigin,EndSpot,Trail) && Trail.Num()>=2 &&
          FVector::Dist2D(Trail.Last(),EndSpot)<1.,TEXT("detour around water"));
    FVector Cursor=WadiOrigin;
    double Around=0.;
    for(const auto& Next:Trail) {
        Check(!Erg.Blocked({Cursor.X,Cursor.Y},{Next.X,Next.Y}),TEXT("wet shortcut"));
        Around+=FVector::Dist2D(Cursor,Next);
        Cursor=Next;
    }
    FDAWatchFrame WetFrame;
    SaveErg(WetFrame,this);
    Check(WetFrame.Erg.Pools[0].Ticks>0,TEXT("puddle reaches crew"));
    const auto DryTime=Erg.Time;
    Erg.Time=Spot.Until+.1;
    SaveErg(WetFrame,this);
    Check(!WetFrame.Erg.Pools[0].Ticks && SandEdge(WadiOrigin,EndSpot),TEXT("dry crossing reopens for crew"));
    Erg.Time=DryTime;
    UE_LOG(LogTemp,Display,TEXT("DesertCheck water path segments=%d cm=%.1f life=%.2f"),Trail.Num(),Around,Spot.Until-Erg.Time);
    Tap(Id(TEXT("Cache"),2));
    Check(Erg.Water==3,TEXT("water cache"));
    Erg.Time=206.;
    for (int I=0;I<110;++I)TickDesert(1.f/60);
    Check(!Erg.InStorm && Erg.Now().Moon==1 && !Ghost.Body->IsVisible(),TEXT("cold clear sky"));
    Erg.Heat=.99995;
    Set(FeetAt(3000,-1460)+FVector(0,0,93));
    TickDesert(.05f);
    Check(Caught(),TEXT("exposure"));
    ResetDesert();
    Check(!Caught() && Erg.At==S::Stars && Erg.Checkpoint()==2 && Erg.Heat==0 && Agent->Carrying(),TEXT("checkpoint and torch"));
    for (int N=0;N<3;++N) if (const auto* Star=Landmark(Id(TEXT("Star"),N))) {
        for (const FVector Eye:{FVector(13229,-1120,893),FVector(13333,-1100,850),FVector(13404,-1124,893),
                                 FVector(13360,-1256,889),FVector(13374,-970,846)}) {
            FHitResult Obstruction;
            if (World->LineTraceSingleByChannel(Obstruction,Eye,Star->GetActorLocation(),ECC_Visibility,Query)) {
                UE_LOG(LogTemp,Error,TEXT("DesertCheck blocked bearing %d from %s at %s"),N,*Eye.ToString(),*Obstruction.ImpactPoint.ToString());
                Valid=false;
            }
        }
    }
    Tap(TEXT("ErgScope"));
    Check(Erg.Viewing,TEXT("scope"));
    for (int I=1;I<=3;++I) {
        const int N=(Erg.Star+I)%3;
        auto* Beacon=Landmark(Id(TEXT("Star"),N));
        if (!Check(Beacon!=nullptr,TEXT("ridge beacon")))return false;
        const auto From=Agent->Eye->GetComponentLocation();
        Agent->Eye->SetWorldRotation((Beacon->GetActorLocation()-From).Rotation());
        auto Act=DesertAction(Agent->Aim());
        if (Act.Id!=DAErg::Thing::Beacon || Act.N!=N) {
            FHitResult Block;
            World->LineTraceSingleByChannel(Block,From,Beacon->GetActorLocation(),ECC_Visibility,Query);
            UE_LOG(LogTemp,Error,TEXT("DesertCheck beacon %d blocked at %s by %s"),N,*Block.ImpactPoint.ToString(),*GetNameSafe(Block.GetComponent()));
        }
        Check(Act.Id==DAErg::Thing::Beacon && Act.N==N,TEXT("scope sightline"));
        Press(Binding(TEXT("Use")));
        Check(I==3?Erg.At==S::Door:Erg.Viewing,TEXT("identify the correct light group"));
    }
    auto GateBlocked=[&]() {
        FHitResult Contact;
        auto Prev=FeetAt(15460,-900)+FVector(0,0,94);
        for (int X=15490;X<=16570;X+=30) {
            const FVector Next=FeetAt(X,-900)+FVector(0,0,94);
            if (World->SweepSingleByChannel(Contact,Prev,Next,FQuat::Identity,ECC_Pawn,WalkShape,Query)) {
                const auto* Solid=Cast<UStaticMeshComponent>(Contact.GetComponent());
                UE_LOG(LogTemp,Display,TEXT("DesertCheck pass: lift %.2f hit %s at %s"),Erg.Bolt,
                    *GetNameSafe(Solid?Solid->GetStaticMesh():nullptr),*Contact.ImpactPoint.ToString());
                if (Erg.At==S::Door)Check(Contact.GetActor()==Landmark(TEXT("ErgBolt")),TEXT("closed stone blocks pass"));
                return true;
            }
            Prev=Next;
        }
        return false;
    };
    Check(GateBlocked(),TEXT("solid pass before winch"));
    Tap(TEXT("ErgCatch"));
    for (int I=0;I<121;++I)TickDesert(1.f/60);
    Check(Erg.At==S::Pass && Erg.Bolt==1 && !GateBlocked(),TEXT("lift clears actual pass"));
    Set(Start);
    // Isolate the locomotion pass from the time-of-day cases above. No
    // teleport, floor snapping or flight during the walk between landmarks.
    double Metres=0.;
    auto Walk=[&](double X,double Y) {
        const FVector Goal(X,Y,0.);
        Move->MaxWalkSpeed=303.f;
        for (int Frame=0;Frame<1320;++Frame) {
            const auto Before=Agent->GetActorLocation();
            if (FVector::Dist2D(Before,Goal)<9.)break;
            Agent->AddMovementInput((Goal-Before).GetSafeNormal2D(),1.f,true);
            Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
            const double Step=FVector::Dist(Before,Agent->GetActorLocation());
            if (!Check(Step<28.,TEXT("walking continuity")))return false;
            Metres+=Step*.01;
        }
        Move->StopMovementImmediately();
        const auto Here=Agent->GetActorLocation();
        if (FVector::Dist2D(Here,Goal)>9. || !Move->IsMovingOnGround()) {
            UE_LOG(LogTemp,Error,TEXT("DesertCheck blocked %s vs %s after %.1f m"),*Here.ToString(),*Goal.ToString(),Metres);
            return false;
        }
        return true;
    };
    const FVector2D Route[]={{286,0},{303,117},{638,109},{1158,38},{2218,-787},{2898,-1440},{3518,-1629},
             {4055,-3012},{4393,-3160},{4590,-3190},{4583,-3344},{5094,-3207},{6549,-2760},{6780,-1595},{6670,-626},
             {7334,-756},{7609,-770},{8088,-753},{8543,-313},{9004,-31},{9277,2049},
             {10207,2190},{11237,2270},{11662,1639},{11800,43},{12433,-846},{13265,-1104},
             {14480,-961},{15396,-902},{16168,-925},{16632,-907}};
    for (const auto& P:Route)if (!Walk(P.X,P.Y))return false;
    TickDesert(1.f/60);
    Check(Erg.At==S::End && GEngine->GetWorldContextFromWorldChecked(GetWorld()).TravelURL.Contains(TEXT("L093")),TEXT("continuous walk across the snow line"));
    UE_LOG(LogTemp,Display,TEXT("DesertCheck %.1f m, water, 4 dens, direct sight, search, retreat, stars and pass"),Metres);
    return Valid;
}

bool ADADesk::CheckTide(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Works)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Name) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("TideCheck failure %s"),Name);
        Valid&=Pass;
    };
    for (auto Id:{TEXT("TideWest"),TEXT("TideEast"),TEXT("TideBrake"),TEXT("TideBeam"),TEXT("TideWeight"),
        TEXT("TideLatch"),TEXT("TideBridgeDeck"),TEXT("TideBridgeTimber0"),TEXT("TideBridgeRail1"),
        TEXT("TideAnchor"),TEXT("TideDropAnchor"),TEXT("TideFloat"),TEXT("TideBand-1"),TEXT("TideGate"),
        TEXT("TideBypass"),TEXT("TideFeed"),TEXT("TideWaste"),TEXT("TidePhone"),TEXT("TideSump"),TEXT("TideBead")})
        Require(Tidal(Id)!=nullptr,Id);
    for (const auto& Audio:BayClips) Require(IsValid(Audio.Value),*Audio.Key.ToString());
    Require(BridgeParts.Num()==27,TEXT("deck and attached rails"));
    int StairModels=0;
    for(TActorIterator<AActor> It(World);It;++It) {
        auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
        if(!Mesh || !Mesh->GetStaticMesh() || Mesh->GetStaticMesh()->GetFName()!=TEXT("OakFlight"))continue;
        ++StairModels;
        Require(Mesh->GetMaterial(0) && Mesh->GetMaterial(0)->GetFName()==TEXT("M_BallastFlight"),
            TEXT("stair actor uses new oak material"));
    }
    Require(StairModels>=6,TEXT("stair models"));
    Require(Hunter && Hunter->Ready(),TEXT("hound ready"));
    for(auto Key:{TEXT("TideSalmon0"),TEXT("TideSalmon1"),TEXT("TideSalmon2")}) {
        const auto* Fish=Tidal(Key);
        const auto* Body=Fish?Fish->FindComponentByClass<UStaticMeshComponent>():nullptr;
        Require(Body && !Fish->GetActorEnableCollision() && Body->GetMaterial(0) &&
                Body->GetMaterial(0)->GetFName()==TEXT("M_BallastSalmon"),TEXT("saltwater shoal"));
    }
    Require(Tidal(TEXT("TideWash"))!=nullptr,TEXT("cleat reflection"));
    if (!Valid) return false;
    const FVector Start=Agent->GetActorLocation();
    Tide.Sea=Transfer?1:0;Tide.Mark=Transfer?.26:.59;
    PoseTide();
    TArray<FVector> Area;
    auto Flood=[&](const TCHAR* Step) {
        Agent->SetActorLocation(Start);
        Area=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        for(const auto& P:Area) Bounds+=P;
        UE_LOG(LogTemp,Display,TEXT("TideCheck %s count=%d low=%s high=%s"),Step,Area.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Require(Area.Num()>50 && Area.Num()<35000,Step);
    };
    auto Touch=[&](FName Id) {
        auto* Target=Tidal(Id);
        FVector From; FRotator Look;
        bool Pass=Target && CanReach(World,Target,Agent,Area,&From,&Look);
        if (Pass) {
            Agent->SetActorLocation(From);
            Agent->Eye->SetWorldRotation(Look);
            Pass=Agent->Aim()==Target;
            if (Pass) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Look+FRotator(0,155,0));
        }
        Require(Pass,*Id.ToString());
    };
    Agent->SetActorLocation({600,1200,-520});
    TickTide(.02f);
    Require(Caught(),TEXT("fall into missing span"));
    ResetTide();
    Require(!Caught() && !Tide.Docked() && Agent->GetActorLocation().Z>-405,TEXT("return above gap"));
    Flood(TEXT("disconnected"));
    Require(!CanReach(World,Tidal(TEXT("TideAnchor")),Agent,Area),TEXT("gap stops descent"));
    Touch(TEXT("TideBrake"));Require(!Tide.Latched,TEXT("brake interlock"));
    Touch(Transfer?TEXT("TideWest"):TEXT("TideEast"));
    Require(!Tide.Vented,TEXT("bolted shutter"));
    Touch(Transfer?TEXT("TideEast"):TEXT("TideWest"));
    Require(Tide.Vented,TEXT("sea vent"));
    for (int I=0;I<9;++I) TickTide(.1f);
    Touch(TEXT("TideBrake"));Require(!Tide.Latched,TEXT("missed catch"));
    for (int I=0;I<40 && !Tide.Aligned();++I) TickTide(.05f);
    Touch(TEXT("TideBrake"));Require(Tide.Latched,TEXT("pendulum between cheeks"));
    if (!Valid) return false;
    for (int I=0;I<75;++I) TickTide(.05f);
    Require(Tide.Docked(),TEXT("span settled"));
    Flood(TEXT("connected"));
    Require(!CanReach(World,Tidal(TEXT("TidePhone")),Agent,Area),TEXT("flood door shut"));
    auto* Movement=Agent->GetCharacterMovement();
    // A collision-free plank can still cross the camera. Probe the
    // rendered bounds in local space from waist to head on the actual walk.
    TArray<FTransform> Boards;
    for (TActorIterator<AActor> It(World); It; ++It) {
        if (It->GetActorEnableCollision() || It->IsHidden()) continue;
        auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
        if (Mesh && Mesh->GetStaticMesh() && Mesh->GetStaticMesh()->GetName()==TEXT("Cube"))
            Boards.Add(Mesh->GetComponentTransform());
    }
    Require(Boards.Num()>100,TEXT("decorative spans sampled"));
    const FBox Board(FVector(-50.),FVector(50.));
    auto Walk=[&](FVector Feet,FVector End) {
        Agent->SetActorLocation(Feet+FVector(0,0,93));
        Movement->StopMovementImmediately();
        Movement->SetMovementMode(MOVE_Walking);
        bool OnFloor=true,Unobstructed=true;
        for(int Step=0;Step<660 && FVector::Dist2D(Agent->GetActorLocation(),End)>29;++Step) {
            Agent->AddMovementInput((End-Feet).GetSafeNormal2D(),1.,true);
            Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
            OnFloor&=Movement->IsMovingOnGround();
            if (Unobstructed && Step%3==0) for (const auto& Part:Boards) {
                const FVector A=Part.InverseTransformPosition(Agent->GetActorLocation()-FVector(0,0,25));
                const FVector B=Part.InverseTransformPosition(Agent->GetActorLocation()+FVector(0,0,81));
                if (FMath::LineBoxIntersection(Board,A,B,B-A)) {
                    UE_LOG(LogTemp,Error,TEXT("TideCheck waist/head clip at %s beam %s"),
                        *Agent->GetActorLocation().ToString(),*Part.GetLocation().ToString());
                    Unobstructed=false;break;
                }
            }
        }
        Movement->StopMovementImmediately();
        const FVector Last=Agent->GetActorLocation()-FVector(0,0,92);
        UE_LOG(LogTemp,Display,TEXT("TideCheck walk %s to %s got %s grounded=%d"),*Feet.ToString(),*End.ToString(),*Last.ToString(),OnFloor);
        Require(OnFloor && Unobstructed && FVector::Dist(Last,End)<33,TEXT("walk whole span"));
    };
    const FVector Corners[]={{0,0,0},{1200,0,-240},{1200,1200,-480},{0,1200,-720},
        {0,0,-960},{1200,0,-1200},{1200,1200,-1440},{0,1200,-1680},{0,0,-1920}};
    for(int I=0;I<8;++I) Walk(Corners[I],Corners[I+1]);
    Walk(Corners[4],Corners[6]);Walk(Corners[6],Corners[4]);
    if (!Transfer) {
        Require(Hunter->Exercise(),TEXT("hound patrol across elevations"));
        Hunter->Portrait({1200,1200,-1440},FRotator::ZeroRotator);
        Agent->SetActorLocation({1262,1200,-1347});
        Agent->Eye->SetWorldRotation(FRotator::ZeroRotator);
        for(int Step=0;Step<12 && !Caught();++Step) TickHunt(1.f/60);
        Require(Caught(),TEXT("hound intercepts"));
        const FVector Before=Hunter->GetActorLocation();
        ResetTide();
        Require(!Caught() && Tide.Docked() && Hunter->GetActorLocation().Equals(Before,1.) &&
            FVector::Dist(Agent->GetActorLocation(),Before)>860,TEXT("retry preserves bridge and hound"));
    }
    Agent->SetActorLocation({540,340,-1980});
    TickTide(.02f);
    Require(Caught(),TEXT("sump recovery"));
    ResetTide();
    Require(!Caught() && Tide.Docked() && Agent->GetActorLocation().Z>-656,TEXT("resume above sump"));
    // Check both states against the actual actors, then restore the scene
    // to exercise the standard route, including the grazing wheel traces.
    const auto Saved=Tide;
    Tide.Time=0.;PoseTide();
    const FVector Crest=Tidal(TEXT("TideSalmon0"))->GetActorLocation();
    const auto* Lead=Tidal(TEXT("TideLead4"));
    Require(Lead && !Lead->GetActorEnableCollision() && !Lead->IsHidden() &&
        Lead->GetActorLocation().Z>-910.,TEXT("taut physical lead"));
    Require(Tide.Taut(),TEXT("strain at crest"));
    Touch(TEXT("TideAnchor"));
    Require(Tide.Siphon,TEXT("release plug"));
    // Allow for the full .86 to .26 drop, chain travel, pressure dwell and door stroke.
    int OpenSignals=0;
    for(int J=0;J<105;++J)if(Tide.Tick(.1)==DATide::Result::Open)++OpenSignals;
    PoseTide();
    Require(Lead && Lead->IsHidden(),TEXT("line released with coil"));
    Require(OpenSignals==1 && Tide.Drained && Tide.Door==1. && !Tide.Siphon && !Tide.Fill && !Tide.Dump,TEXT("siphon opens gate once"));
    Tide=Saved;Tide.Time=PI/1.61;PoseTide();
    Require(Lead && !Lead->IsHidden() && Lead->GetActorLocation().Z<-940.,TEXT("lead slack on ebb"));
    Require(Crest.Z-Tidal(TEXT("TideSalmon0"))->GetActorLocation().Z>170. && !Tide.Taut(),TEXT("shoal follows ebb"));
    Touch(TEXT("TideAnchor"));Require(Tide.Released && !Tide.Siphon,TEXT("slack anchor only makes noise"));
    UE_LOG(LogTemp,Display,TEXT("TideCheck shoal crest, siphon, slack drop and pump fallback PASS"));
    if (Transfer) Touch(TEXT("TideBypass"));
    Require(Tide.Bypassed==Transfer,TEXT("optional bypass"));
    if(!Transfer) {
        // Find a real grazing ray at the wheel rim, then move the first
        // obstruction in front of it. The same helper serves both peers.
        auto* Wheel=Tidal(TEXT("TideWaste"));
        FVector From;FRotator Face;
        bool Graze=false,Occluded=false;
        if(CanReach(World,Wheel,Agent,Area,&From,&Face)) {
            const FVector Origin=From+FVector(0,0,70);
            for(int Step=1;Step<=100 && !Graze;++Step)for(int Sign:{-1,1}) {
                const FVector Dir=(Face+FRotator(Sign*Step*.12,0,0)).Vector();
                FHitResult Edge;
                World->LineTraceSingleByChannel(Edge,Origin,Origin+Dir*246.,ECC_Visibility,
                    FCollisionQueryParams(NAME_None,true,Agent));
                if(Edge.GetActor()==Wheel || NearbyGear(Origin,Dir,Edge)!=Wheel)continue;
                Graze=true;
                Edge.bBlockingHit=true;Edge.Distance=3.f;
                Occluded=NearbyGear(Origin,Dir,Edge)!=Wheel;
                break;
            }
        }
        Require(Graze && Occluded,TEXT("rim forgiveness stops at wall"));
    }
    Touch(TEXT("TideWaste"));
    for (int I=0;I<400 && !Tide.Between();++I) Tide.Tick(.05);
    PoseTide();
    Touch(TEXT("TideWaste"));Touch(TEXT("TideFeed"));
    Require(Tide.Fill && !Tide.Dump,TEXT("reversing flow"));
    Touch(TEXT("TideFeed"));
    for (int I=0;I<96;++I) Tide.Tick(.05);
    PoseTide();
    Require(Tide.Drained && Tide.Door==1.,TEXT("gate lifted"));
    Flood(TEXT("ward"));
    Touch(TEXT("TidePhone"));
    Require(Tide.Finished && Screen==Page::Play,TEXT("ward transfer"));
    return Valid;
}

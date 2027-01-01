// Use the player collision and interaction rays in the generated level.
// The two runs intentionally use opposite pressure lines and office sides.
bool ADADesk::CheckUtility(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Works)) return false;
    bool Valid=true;
    auto Check=[&](bool Ok,const TCHAR* What) {
        if (!Ok) UE_LOG(LogTemp,Error,TEXT("UtilityCheck failed: %s"),What);
        Valid&=Ok;
    };
    for (auto* Smile:{Hunter.Get(),SecondSmile.Get()}) Check(Smile && Smile->Ready(),TEXT("smile patrol"));
    for (const auto& Cue:BayClips) Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (auto Id:{TEXT("UtilWheel0"),TEXT("UtilWheel1"),TEXT("UtilCarBrake"),TEXT("UtilPull"),TEXT("UtilCarApron"),
                  TEXT("UtilBridgeWay"),TEXT("UtilShutter"),TEXT("UtilSend"),TEXT("UtilLampLight"),TEXT("UtilDoor0"),
                  TEXT("UtilDoor1"),TEXT("UtilPhone0"),TEXT("UtilPhone1"),TEXT("UtilRecall0"),TEXT("UtilRecall1"),
                  TEXT("UtilFeedCage"),TEXT("UtilFeedPilot"),TEXT("UtilTread"),TEXT("UtilTestLight"),TEXT("UtilPlateLight"),TEXT("UtilLampLens")})
        Check(PlantPiece(Id)!=nullptr,Id);
    Check(Trolley.Num()==8 && Span.Num()==11 && Barrier.Num()==5 && Carrier.Num()==5 &&
          OfficePanel[0].Num()==3 && OfficePanel[1].Num()==3,TEXT("linked mechanical groups"));
    if (!Valid) return false;
    const auto Start=Agent->GetActorLocation();
    auto* Move=Agent->GetCharacterMovement();
    auto Set=[&](FVector P) {
        Move->StopMovementImmediately();
        Agent->SetActorLocation(P,false,nullptr,ETeleportType::TeleportPhysics);
    };
    TArray<FVector> Floor;
    auto Flood=[&](bool Across) {
        Set(Start);
        Floor=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        for (const auto& Pt:Floor) Bounds+=Pt;
        UE_LOG(LogTemp,Display,TEXT("UtilityCheck floor %d %s - %s"),Floor.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Check(Floor.Num()>2600 && Floor.Num()<155000 && Bounds.Max.Z>501,TEXT("high walk and low walk"));
        Check(Across?Bounds.Max.X>14900:Bounds.Max.X>7100 && Bounds.Max.X<7360,TEXT("bridge reachability"));
    };
    auto Touch=[&](const TCHAR* Name,AActor* Item=nullptr) {
        auto* Device=Item?Item:PlantPiece(Name);
        FVector At;
        FRotator Aim;
        bool Ok=Device && (Item || UtilityPrompt(Device)) && CanReach(World,Device,Agent,Floor,&At,&Aim);
        if (Ok) {
            Set(At);
            Agent->Eye->SetWorldLocationAndRotation(At+FVector(0,0,70),Aim);
            Ok=Agent->Aim()==Device;
            if (Ok) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,143,0));
        }
        UE_LOG(LogTemp,Display,TEXT("UtilityCheck ray %s %d"),Name,Ok);
        Check(Ok,Name);
    };
    // Keep the real character grounded through ramp seams, tracking its
    // actual displacement. No location corrections inside either walk.
    auto Walk=[&](const TCHAR* Label,std::initializer_list<FVector2D> Stops,bool Alongside=false) {
        Move->SetMovementMode(MOVE_Walking);
        Move->MaxWalkSpeed=Alongside?262.f:298.f;
        double Metres=0.,High=0.;
        int Covered=0;
        for (auto Point:Stops) {
            const FVector Goal(Point.X,Point.Y,0.);
            for (int I=0,Still=0;I<2200 && Still<45;++I) {
                const FVector Before=Agent->GetActorLocation();
                if (FVector::Dist2D(Before,Goal)<8.) break;
                Agent->AddMovementInput((Goal-Before).GetSafeNormal2D(),1.,true);
                Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
                const auto After=Agent->GetActorLocation();
                High=FMath::Max(High,After.Z);
                const double Travel=FVector::Dist2D(Before,After);
                Still=Travel<.015?Still+1:0;
                Metres+=Travel*.01;
                if (Alongside) {
                    Utility.Step(1./60.,After.X,After.Y,After.Z-90.);
                    PoseUtility();
                    if (FMath::Abs(After.X-Utility.Cart)<97.) ++Covered;
                }
            }
            Move->StopMovementImmediately();
            const auto End=Agent->GetActorLocation();
            if (FVector::Dist2D(End,Goal)>=8. || !Move->IsMovingOnGround()) {
                UE_LOG(LogTemp,Error,TEXT("UtilityCheck blocked %s goal=%s stop=%s"),Label,*Goal.ToString(),*End.ToString());
                return false;
            }
        }
        UE_LOG(LogTemp,Display,TEXT("UtilityCheck route %s %.2f m peak %.2f cm alongside %d frames"),Label,Metres,High,Covered);
        return Alongside?Covered>905:High>0.;
    };
    Flood(false);
    Set(Start);
    Check(Walk(TEXT("gantry"),{{1195,-67},{1786,-164},{1841,-510},{3186,-511},{5288,-511},{7174,-510},{7180,-162}}),
          TEXT("upper ramp from spawn"));
    const FCollisionQueryParams Ignore(NAME_None,false,Agent);
    auto Shut=[&]() {
        return World->SweepTestByChannel({7160,-140,92},{8105,-140,92},FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(33.f,90.f),Ignore);
    };
    Check(Shut(),TEXT("cannot jump past the counterweight"));
    if (!Transfer) {
        TArray<AActor*> Torches;
        UGameplayStatics::GetAllActorsWithTag(World,TEXT("Torch"),Torches);
        Check(!Agent->Carrying() && Torches.Num()==1,TEXT("loose torch"));
        if (Torches.Num()==1) Touch(TEXT("Torch"),Torches[0]);
    }
    Check(Agent->Carrying(),TEXT("torch retained"));
    Touch(TEXT("UtilCarBrake"));
    Check(!Utility.Released,TEXT("brake interlock"));
    Touch(Utility.Live?TEXT("UtilWheel0"):TEXT("UtilWheel1"));
    Check(!Utility.Vented && Utility.Rattle>0,TEXT("empty pressure line"));
    Touch(Utility.Live?TEXT("UtilWheel1"):TEXT("UtilWheel0"));
    Check(Utility.Vented,TEXT("live pressure line"));
    Touch(TEXT("UtilCarBrake"));
    Check(Utility.Released,TEXT("cart starts on press"));
    Touch(TEXT("UtilPull"));
    Check(!Utility.Released,TEXT("remote stop"));
    Touch(TEXT("UtilPull"));
    Check(Utility.Released,TEXT("remote release"));
    Set({2188,-1,332});
    TickUtility(.14f);
    Check(Utility.Cart==DAUtility::Route::Start && Utility.Speed==0,TEXT("brake ahead of player"));
    const FVector Patroller(2070,436,240);
    Hunter->Portrait(Patroller,FRotator(0,-90,0));
    const FPrey Covered{{2070,-151,240},{2070,-151,401}};
    Check(!Hunter->Sees(Covered),TEXT("shield blocks both sight lines"));
    FPrey BehindShield=Covered;
    BehindShield.Portable=Covered.Feet+FVector(0,0,14);
    // A moving cover panel blocks the deployed signal at eye level too.
    Check(!Hunter->Sees({Covered.Feet,BehindShield.Portable}),TEXT("signal occluded by moving cover"));
    // The first impact on the rail should be heard through the divider
    // without painting a target on the player behind the steel sheet.
    Set({1936,-158,335});
    Agent->Eye->SetWorldLocationAndRotation({1936,-158,405},FRotator(0,0,0));
    Hunter->Portrait({2944,440,DAUtility::Height(2944)},FRotator(0,0,0));
    TickUtility(.05f);
    Check(Hunter->Investigating() && !Hunter->Pursuing(),TEXT("wheel noise draws a patrol without giving it sight"));
    Hunter->Portrait(Patroller,FRotator(0,-90,0));
    // From a standing start the cart needs a longer run-up than a player.
    Check(Walk(TEXT("haulage"),{{6900,-158}},true),TEXT("walk in moving cover down incline"));
    Check(Hunter->Sees(Covered),TEXT("shield vacates previous position"));
    for (int I=0;I<240;++I) Utility.Step(1./60.,6900,-158,0);
    PoseUtility();
    Check(Utility.Ready() && !Shut(),TEXT("weight lowers bridge"));
    Check(Walk(TEXT("elbow"),{{7241,-152},{8141,-152},{8690,-109},{8690,1956},{9630,1984}}),
          TEXT("bridge and turn"));
    Hunter->Portrait({3566,442,DAUtility::Height(3566)},FRotator(0,-90,0));
    FPrey Face{{3566,-118,DAUtility::Height(3566)},{3566,-118,DAUtility::Height(3566)+160}};
    const FPrey Rear{{3566,574,DAUtility::Height(3566)},{3566,574,DAUtility::Height(3566)+160}};
    Check(!Hunter->Sees(Rear) && Hunter->Sees(Face),TEXT("no rear detection or false low rail cover"));
    FPrey Lured=Face;
    Lured.Portable={3875,440,DAUtility::Height(3875)+14};
    Hunter->Advance(.02f,Lured);
    Check(Hunter->Investigating() && !Hunter->Pursuing(),TEXT("floor signal draws first patrol"));
    Lured.Lamp=true;
    Hunter->Advance(.02f,Lured);
    Check(Hunter->Pursuing(),TEXT("lit player takes priority over floor signal"));
    Face.Look=(Hunter->GetActorLocation()+FVector(0,0,186)-Face.Eyes).GetSafeNormal();
    Hunter->Advance(.02f,Face);
    Check(Hunter->HoldingGaze(),TEXT("eyes met before approach"));
    Face.TravelSpeed=200.;
    Face.Feet.Y+=4.;Face.Eyes.Y+=4.;
    Hunter->Advance(.02f,Face);
    Check(!Hunter->HoldingGaze() && Hunter->Pursuing(),TEXT("walking into smile breaks eye contact protection"));
    Face.Look=FVector(1,0,0);
    const FVector Old=Hunter->GetActorLocation();
    for (int I=0;I<18;++I) Hunter->Advance(1.f/60,Face);
    const double Closing=FVector::Dist2D(Old,Hunter->GetActorLocation());
    UE_LOG(LogTemp,Display,TEXT("UtilityCheck pursuit %.2f cm"),Closing);
    Check(Hunter->Pursuing() && Closing>38. && Closing<139.,TEXT("engage without a warp"));
    const auto HeldAt=Hunter->GetActorLocation();
    Face.TravelSpeed=91.;
    for (int I=0;I<86;++I) {
        Face.Feet.Y-=1.52; Face.Eyes.Y-=1.52;
        Face.Look=(HeldAt+FVector(0,0,186)-Face.Eyes).GetSafeNormal();
        Hunter->Advance(1.f/60,Face);
        if (I==74) Check(Hunter->HoldingGaze() && HeldAt.Equals(Hunter->GetActorLocation(),.01),TEXT("meet eyes and stop"));
    }
    Check(Hunter->Repelled() && !Hunter->Pursuing(),TEXT("back out under eye contact"));
    const FVector Station(11596,2000,0);
    SecondSmile->Portrait(Station,FRotator(0,180,0));
    FPrey Visitor{{10945,1990,0},{10945,1990,163}};
    Visitor.Look=FVector(0,1,0);
    Visitor.Lamp=true;
    SecondSmile->Advance(.02f,Visitor);
    Check(SecondSmile->Pursuing(),TEXT("lit visitor seen at once"));
    Visitor.Lamp=false;
    Visitor.Relay={12890,2000,241};
    for (int I=0;I<44;++I) SecondSmile->Advance(1.f/60,Visitor);
    Check(SecondSmile->Investigating() && SecondSmile->GetActorLocation().X>Station.X+112.,
          TEXT("travelling lamp draws guard away"));
    // BreakOff starts 2.8 seconds of forced retreat. Keep both kinds
    // of light under test before applying the checkpoint grace period.
    {
        const auto Before=Utility;
        Utility.Use(DAUtility::Key::Send);
        Utility.Step(.75,9660,2000,0.);
        const double Stopped=Utility.Beacon;
        auto* Light=PlantPiece(TEXT("UtilTestLight"))->FindComponentByClass<ULightComponent>();
        auto* Tread=PlantPiece(TEXT("UtilTread"));
        auto BothLamps=[&](float Required) {
            for(const auto* Id:{TEXT("UtilFeedPilot"),TEXT("UtilFeedCage")}) {
                auto* Mesh=PlantPiece(Id)->FindComponentByClass<UStaticMeshComponent>();
                float Emission=-1.f;
                if(!Mesh || !Mesh->GetMaterial(0) ||
                   !Mesh->GetMaterial(0)->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Feed")),Emission) ||
                   Emission!=Required)return false;
            }
            return true;
        };
        Set({Utility.PlateX,Utility.PlateY,94});
        Check(!World->OverlapBlockingTestByChannel(Agent->GetActorLocation(),FQuat::Identity,ECC_Pawn,
              Agent->GetCapsuleComponent()->GetCollisionShape(),FCollisionQueryParams(NAME_None,false,Agent)),TEXT("plate footing clear"));
        Utility.Step(.31,Utility.PlateX,Utility.PlateY,2.);
        PoseUtility();
        Check(Utility.Weighted && BothLamps(1.f) && Light && Light->IsVisible() && Tread->GetActorLocation().Z<.25 &&
            PlantPiece(TEXT("UtilLampLens"))->IsHidden() && Utility.Beacon==Stopped,TEXT("line transfers to test lamp"));
        SecondSmile->Portrait(Station,FRotator(0,180,0));
        Visitor.Lamp=true;
        SecondSmile->Advance(.02f,Visitor);
        Check(SecondSmile->Pursuing(),TEXT("own torch overrides passing work light"));
        Visitor.Lamp=false;
        const auto Target=Utility.Bait();
        Visitor.Relay={Target.X,Target.Y,Target.Z};
        Check(SecondSmile->CanSeeBait(Visitor.Relay),TEXT("test lamp clear of wall hardware"));
        for(int I=0;I<60;++I)SecondSmile->Advance(1.f/60,Visitor);
        const double Distance=SecondSmile->GetActorLocation().X-Station.X;
        Check(SecondSmile->Investigating() && Distance>120.,TEXT("distant light draws gallery smile"));
        SecondSmile->BreakOff();
        Utility.Step(5.10,9740.,2000.,0.);
        PoseUtility();
        Check(!Utility.Weighted && Utility.Diverted() && Utility.Beacon==Stopped && Tread->GetActorLocation().Z>1.7,
              TEXT("relay remains shut after pressure lifted"));
        Utility.Step(.24,9740.,2000.,0.);
        PoseUtility();
        Check(!Utility.Diverted() && BothLamps(0.f) && Light && !Light->IsVisible() && !PlantPiece(TEXT("UtilLampLens"))->IsHidden()
            && FMath::Abs(Utility.Beacon-Stopped-51.1)<.01,TEXT("contact returns and motor restarts"));
        UE_LOG(LogTemp,Display,TEXT("UtilityCheck test feed, passenger %.1f cm, restart %.1f cm"),Distance,Utility.Beacon-Stopped);
        Utility=Before;
        PoseUtility();
    }
    Set({8590,-121,94});
    TickUtility(.1f);
    Check(Utility.Safe==2,TEXT("landing checkpoint"));
    Set({7653,-162,-206});
    TickUtility(.1f);
    Check(Caught(),TEXT("shaft fall"));
    ResetUtility();
    Check(!Caught() && Agent->GetActorLocation().X>8110 && Utility.Ready(),TEXT("retry without repeating valve"));
    Flood(true);
    Touch(TEXT("UtilSend"));
    Check(Utility.Outbound && !Utility.Connected,TEXT("inspection light before takeoff"));
    for (int I=0;I<4;++I) Utility.Step(1./60.,12120,1787,0);
    Check(!Utility.Open[0] && Utility.Panels[0]==0.,TEXT("approach does not open a closed door"));
    for (auto ID:{TEXT("UtilDoor0"),TEXT("UtilDoor1")}) Touch(ID);
    for (int I=0;I<60;++I) Utility.Step(1./60.,9100,2000,0);
    PoseUtility();
    Flood(true);
    Set({9560,2000,94});
    Check(Walk(TEXT("offices"),{{12120,2000},{12120,1374},{12120,1996},{13640,1996},{13640,2630}}),
          TEXT("both furnished offices accessible"));
    UseUtility(PlantPiece(TEXT("UtilDoor1")));
    Set({13640,2225,94});TickUtility(.19f);
    Check(Utility.Open[1]>0. && Utility.Panels[1]==1.,TEXT("door cannot close on player"));
    Check(PlantPiece(Utility.Office?TEXT("UtilPhone0"):TEXT("UtilPhone1"))->IsHidden(),TEXT("only working phone present"));
    Touch(TEXT("UtilRecall0"));
    Check(!Utility.Outbound,TEXT("recall from side office"));
    Touch(TEXT("UtilRecall1"));
    Check(Utility.Outbound,TEXT("return from far office"));
    const auto* PhoneId=Utility.Office?TEXT("UtilPhone1"):TEXT("UtilPhone0");
    Touch(PhoneId);
    Check(!Utility.Done && !Utility.Connected,TEXT("an unpowered phone cannot finish the route"));
    Set({8680,-122,94});
    for (int I=0;I<385 && !Utility.Connected && !Caught();++I) TickUtility(1.f/30);
    const double Collector=DAUtility::Portal(Utility.Office)-337.;
    Check(Utility.Connected && Utility.Beacon>=Collector && Utility.Beacon<Collector+13. &&
          !PlantPiece(Utility.Office?TEXT("UtilCold1"):TEXT("UtilCold0"))->IsHidden(),
          TEXT("contact shoe feeds the right office"));
    Check(!Caught(),TEXT("live rail traversal"));
    Touch(PhoneId);
    Check(Utility.Done && Screen==Page::Play,TEXT("working receiver"));
    return Valid;
}

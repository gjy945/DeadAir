bool ADADesk::CheckWard(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Works)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Label) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("WardCheck failure %s"),Label);
        Valid&=Pass;
    };
    Require(Hunter && Hunter->Ready(),TEXT("Clump ready"));
    for (const auto& Audio:BayClips) Require(IsValid(Audio.Value),*Audio.Key.ToString());
    for (auto Id:{TEXT("WardDesk"),TEXT("WardCart"),TEXT("WardViewer"),TEXT("WardRotary"),TEXT("WardSlide"),
            TEXT("WardPhone0"),TEXT("WardPhone1"),TEXT("WardCall0"),TEXT("WardCall1"),TEXT("WardGate"),
            TEXT("WardGateSill"),TEXT("WardDrive"),TEXT("WardVan"),TEXT("WardRadio"),TEXT("WardShutter"),TEXT("WardBus"),
            TEXT("WardContact00"),TEXT("WardContact01"),TEXT("WardContact02"),TEXT("WardContact10"),TEXT("WardContact11")})
        Require(Clinic(Id)!=nullptr,Id);
    auto Id=[](const TCHAR* Base,int I) {return FName(*FString::Printf(TEXT("Ward%s%d"),Base,I));};
    for (int I=0;I<4;++I) for (auto Part:{TEXT("Pulse"),TEXT("Paper"),TEXT("Clip"),TEXT("Mattress"),TEXT("Drop"),TEXT("Feed")})
        Require(Clinic(Id(Part,I))!=nullptr,Part);
    for (int I=0;I<14;++I) Require(Clinic(Id(TEXT("Pin"),I))!=nullptr,TEXT("registration"));
    if (!Valid) return false;
    const FVector Start=Agent->GetActorLocation();
    TArray<FVector> Area;
    auto Flood=[&](const TCHAR* Step) {
        Agent->SetActorLocation(Start);
        Area=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        for (const FVector& P:Area) Bounds+=P;
        UE_LOG(LogTemp,Display,TEXT("WardCheck %s samples=%d low=%s high=%s"),Step,Area.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Require(Area.Num()>50 && Area.Num()<65000,Step);
    };
    auto Touch=[&](FName Key) {
        auto* Target=Clinic(Key);
        FVector At;FRotator Look;
        bool Ok=Target && WardPrompt(Target) && CanReach(World,Target,Agent,Area,&At,&Look);
        if (Ok) {
            Agent->SetActorLocation(At);
            Agent->Eye->SetWorldRotation(Look);
            Ok=Agent->Aim()==Target;
            if (Ok) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Look+FRotator(0,155,0));
        }
        Require(Ok,*Key.ToString());
    };
    auto Open=[&](int I) {
        Touch(Id(TEXT("L_"),I));
        Require(Ward.Door[I].Open,TEXT("instant switch"));
        Ward.Door[I].Advance(.49,false);
        PoseWard(true);
    };
    Flood(TEXT("observation"));
    Require(!CanReach(World,Clinic(TEXT("WardViewer")),Agent,Area),TEXT("two closed doors"));
    Touch(TEXT("WardDesk"));
    for (int I=0;I<4;++I) {
        auto* Chart=Clinic(Id(TEXT("Clip"),I));
        Require(CanReach(World,Chart,Agent,Area),TEXT("all beds reachable"));
    }
    Touch(Id(TEXT("Clip"),(Ward.Bed+1)%4));Require(!Ward.Film,TEXT("wrong bed"));
    Touch(Id(TEXT("Clip"),Ward.Bed));Require(Ward.Film,TEXT("strip collected"));
    Require(!WardPrompt(Clinic(Id(TEXT("Clip"),Ward.Bed))),TEXT("spent chart has no prompt"));
    Require(Clinic(Id(TEXT("Paper"),Ward.Bed))->IsHidden(),TEXT("taken card"));
    if (!Transfer) Require(Hunter->CheckWardHunt([this](int Index,bool Opened) {
        Ward.Door[Index].Open=Opened;
        Ward.Door[Index].Travel=Opened?1.:0.;
        PoseWard(true);
        Hunter->Reconsider();
    }),TEXT("closed ward and attack"));
    Open(0);Open(1);
    Agent->SetActorLocation({900,-500,93});
    Require(WardObstructed(0) && !WardObstructed(1),TEXT("player in threshold"));
    Agent->SetActorLocation(Start);
    Flood(TEXT("ring"));
    Require(!CanReach(World,Clinic(TEXT("WardViewer")),Agent,Area),TEXT("lightbox sealed"));
    Require(!CanReach(World,Clinic(TEXT("WardPhone0")),Agent,Area),TEXT("side rooms sealed"));
    for (int I=2;I<8;++I) Open(I);
    Flood(TEXT("lab"));
    Open(8);Open(9);
    Flood(TEXT("two loops"));
    int Switches=0;
    for (TActorIterator<AActor> It(World);It;++It) {
        if (It->Tags.IsEmpty() || !It->Tags[0].ToString().StartsWith(TEXT("WardPad_"))) continue;
        ++Switches;
        Require(WardDevice(*It).Kind==DAWard::Use::Door && CanReach(World,*It,Agent,Area),*It->Tags[0].ToString());
    }
    Require(Switches==20,TEXT("pad on both faces"));
    Touch(TEXT("WardCart"));Require(Ward.Across,TEXT("roll trolley"));
    Agent->SetActorLocation(Start);
    Ward.Advance(1.21);PoseWard(true);
    Require(FMath::Abs(Clinic(TEXT("WardCart"))->GetActorLocation().Y)<1,TEXT("trolley across"));
    Touch(TEXT("WardCart"));Ward.Advance(1.21);PoseWard(true);
    Require(!Ward.Across && Ward.Cart==0,TEXT("trolley return"));
    for (int I:{0,1}) {
        Require(Clinic(Id(TEXT("Return"),I)) && Clinic(Id(TEXT("Bell"),I)),TEXT("call lamps"));
        Touch(Id(TEXT("Call"),1-I));
        Require(Ward.Receiving()==I,TEXT("other end rings"));
        Touch(Id(TEXT("Call"),I));
        Require(!Ward.Page && Ward.Door[4+I].Open && Ward.Door[8+I].Open,TEXT("answer leaves doors open"));
    }
    Touch(TEXT("WardCall0"));
    Agent->SetActorLocation({1470,800,93});
    Require(WardObstructed(5),TEXT("partner in entrance"));
    Agent->SetActorLocation(Start);
    Touch(TEXT("WardCall0"));
    Require(!Ward.Page && !Ward.Door[5].Open && !Ward.Door[9].Open &&
            Ward.Door[4].Open && Ward.Door[8].Open,TEXT("close only receiving room"));
    Ward.Door[5].Advance(.5,false);Ward.Door[9].Advance(.5,false);PoseWard(true);
    Touch(TEXT("WardCall0"));Require(!Ward.Page,TEXT("no call into shut room"));
    Open(5);Open(9);
    UE_LOG(LogTemp,Display,TEXT("WardCheck both remote bells, pickup, paired door release and obstruction checked"));
    Touch(Id(TEXT("Phone"),Ward.Line));Require(!Ward.Called,TEXT("no line until registered"));
    Touch(TEXT("WardViewer"));Require(Ward.Mounted && !Ward.Read,TEXT("mounted"));
    for (int I=0;I<3 && Ward.Angle!=0;++I) Touch(TEXT("WardRotary"));
    for (int I=0;I<2 && Ward.Offset!=0;++I) Touch(TEXT("WardSlide"));
    Require(Ward.Read && Clinic(TEXT("WardPin0"))->GetActorLocation().Equals({1900,261,220},1.),TEXT("visible marks aligned"));
    Require(Clinic(TEXT("WardContact00"))->IsHidden()==bool(Ward.Line) &&
        Clinic(TEXT("WardContact10"))->IsHidden()!=bool(Ward.Line),TEXT("line glyph"));
    Touch(Id(TEXT("Phone"),1-Ward.Line));Require(!Ward.Called,TEXT("wrong line"));
    Require(!CanReach(World,Clinic(TEXT("WardRadio")),Agent,Area),TEXT("inner gate shut"));
    Touch(Id(TEXT("Phone"),Ward.Line));Require(Ward.Called,TEXT("dispatch"));
    Ward.Advance(2.2);PoseWard(true);
    Flood(TEXT("motor court"));
    Require(!CanReach(World,Clinic(TEXT("WardBus")),Agent,Area),TEXT("street gate shut"));
    // Exercise actual character movement both ways across the ramp joints.
    auto* Movement=Agent->GetCharacterMovement();
    auto CrossRamp=[&](FVector Feet,FVector End) {
        Agent->SetActorLocation(Feet+FVector(0,0,93));
        Movement->StopMovementImmediately();
        Movement->SetMovementMode(MOVE_Walking);
        bool OnFloor=true;
        for (int I=0;I<600 && FVector::Dist2D(Agent->GetActorLocation(),End)>24;++I) {
            Agent->AddMovementInput((End-Feet).GetSafeNormal2D(),1.,true);
            Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
            OnFloor&=Movement->IsMovingOnGround();
        }
        Movement->StopMovementImmediately();
        const auto Last=Agent->GetActorLocation()-FVector(0,0,92);
        UE_LOG(LogTemp,Display,TEXT("WardCheck ramp %s to %s got %s grounded=%d"),*Feet.ToString(),*End.ToString(),*Last.ToString(),OnFloor);
        Require(OnFloor && FVector::Dist(Last,End)<30,TEXT("walk entire ramp"));
    };
    CrossRamp({3140,0,0},{5420,0,-264});CrossRamp({5420,0,-264},{3140,0,0});
    Touch(TEXT("WardRadio"));Require(Ward.Beacon,TEXT("radio"));
    Ward.Advance(3.4);PoseWard(true);
    Flood(TEXT("bus stop"));
    Touch(TEXT("WardBus"));Require(Ward.Finished && Screen==Page::Play,TEXT("street line"));
    return Valid;
}

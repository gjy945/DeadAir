// Use the same 246 cm aim trace and binding as a live player. Move the
// camera away after every tap to catch interactions requiring held focus.
bool ADADesk::CheckSummit(bool Transfer) {
    using S=DASummit::Stage;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    bool Valid=true;
    auto Check=[&](bool Good,const TCHAR* Label) {
        if (!Good)UE_LOG(LogTemp,Error,TEXT("SummitCheck failed: %s"),Label);
        Valid&=Good;
        return Good;
    };
    if (!Check(Agent && Hunter && Hunter->Ready() && RoomTone && !RoomTone->IsOneShot(),TEXT("cast, agent and ambience")))return false;
    Check(CheckLook(World,DAFilm::Slot::Day),TEXT("daylight"));
    Check(Agent->Carrying()==Transfer && !Agent->Lit(),TEXT("torch transfer"));
    Check(SandBed.IsValid() && SkyTime && Plumes.Num()==7,TEXT("surface, sky and spindrift"));
    for (const auto& Cue:BayClips)Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (const auto& Pair:SnowInputs)Check(Landmark(Pair.Key)!=nullptr,*Pair.Key.ToString());
    for (auto Id:{TEXT("SnowStep1"),TEXT("SnowStep2"),TEXT("SnowStep3"),TEXT("IceStep1"),TEXT("IceStep2"),TEXT("IceStep3")}) {
        auto* Clip=BayClips.FindRef(Id).Get();
        Check(Clip && Clip->IsOneShot() && Clip->GetDuration()>.06 && Clip->GetDuration()<.25,TEXT("one footfall"));
    }
    if (!Valid)return false;
    auto Id=[](const TCHAR* Type,int I){return FName(FString::Printf(TEXT("Alp%s%d"),Type,I));};
    auto* Move=Agent->GetCharacterMovement();
    const FVector Start=Agent->GetActorLocation();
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
        bool Ok=!Item->IsHidden() && (Key==TEXT("Torch") || SummitPrompt(Item)) && CanReach(World,Item,Agent,Nearby,&At,&Aim);
        if (Ok) {
            Set(At);
            Agent->Eye->SetWorldRotation(Aim);
            Ok=Agent->Aim()==Item;
            if (Ok)Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,151,0));
        }
        if (!Ok)UE_LOG(LogTemp,Error,TEXT("SummitCheck target %s %s at %s, space=%d"),*Key.ToString(),
            *GetNameSafe(Item),*Centre.ToString(),Nearby.Num());
        return Check(Ok,*Key.ToString());
    };
    if (!Transfer)Tap(TEXT("Torch"));
    Check(Agent->Carrying(),TEXT("collect lamp"));
    Tap(TEXT("AlpKit"));
    Check(Rescue.At==S::Search && !SummitDial().IsEmpty() && Landmark(TEXT("AlpKit"))->IsHidden(),TEXT("receiver bearing"));
    Tap(Id(TEXT("Crust"),(1+Rescue.Pocket)%3));
    Check(Rescue.At==S::Search,TEXT("wrong drift"));
    Tap(Id(TEXT("Crust"),Rescue.Pocket));
    Tap(Id(TEXT("Cord"),1-Rescue.GoodAnchor));
    Check(Rescue.At==S::Rig && SummitDial().IsEmpty(),TEXT("bent anchor rejected"));
    Set({6500,800,1609});
    TickSummit(.05f);
    Check(Caught(),TEXT("unsecured crossing"));
    ResetSummit();
    Check(!Caught() && Agent->Carrying() && Rescue.At==S::Rig,TEXT("restore buckle and torch"));
    Tap(Id(TEXT("Cord"),Rescue.GoodAnchor));
    Check(Rescue.At==S::Crossing,TEXT("secure anchor"));
    Set({6500,800,1609});Move->Velocity=FVector(460,0,0);
    TickSummit(.05f);
    Check(Tethered(),TEXT("gust catches sprint"));
    Set({7420,800,1713});TickSummit(.05f);
    Check(Rescue.At==S::Release,TEXT("opposite bank"));
    Tap(TEXT("AlpCharge"));
    Set(FeetAt(9000,-600)+FVector(0,0,93));
    for (int I=0;I<90 && !Caught();++I)TickSummit(.1f);
    Check(Caught(),TEXT("open snow burial"));
    ResetSummit();
    Check(!Caught() && Rescue.At==S::Release && Rescue.SlideAge==0.,TEXT("restore trigger"));
    Tap(TEXT("AlpCharge"));
    Set(FeetAt(Transfer?9000.:8700.,Transfer?600.:-1500.)+FVector(0,0,93));
    Check(Climber().Occluded,TEXT("crag occlusion"));
    for (int I=0;I<120 && !Caught();++I) {
        TickSummit(.1f);
        if (I==53)Check(Plumes[2]->IsVisible() && !Landmark(Id(TEXT("Slide"),4))->IsHidden(),TEXT("moving front"));
    }
    Check(!Caught() && Rescue.At==S::CampTwo && !Landmark(Id(TEXT("Plug"),3))->GetActorEnableCollision() &&
        !Plumes[2]->IsVisible(),TEXT("lee and release"));
    if (!Valid)return false;
    Set(FeetAt(12308,553)+FVector(0,0,93));
    Move->Crouch(false);TickSummit(.02f);
    Check(Agent->bIsCrouched && !Rescue.Disturbed && Hunter->IsHidden(),TEXT("quiet pass"));
    Move->UnCrouch(false);
    TickSummit(.02f);
    Check(Hunted() && !Hunter->IsHidden() && SnowDog.Seen,TEXT("tent sightline"));
    const auto Origin=SnowDog.Feet;
    for (int I=0;I<15;++I) {
        const auto Before=SnowDog.Feet;
        TickSummit(1.f/60);
        Check(FVector::Dist(Before,SnowDog.Feet)<11. && SandEdge(Before,SnowDog.Feet),TEXT("continuous paws"));
    }
    Check(FVector::Dist2D(Origin,SnowDog.Feet)>70.,TEXT("hound advances on snow"));
    SnowDog.Angle=(SnowDog.Feet-Agent->GetActorLocation()).Rotation().Yaw;
    TickSummit(.01f);
    Check(!SnowDog.Seen && SnowDog.Pursuit,TEXT("no rear sight, last position retained"));
    auto Illuminate=[&]() {
        Agent->Eye->SetWorldRotation((SnowDog.Feet+FVector(0,0,57)-Agent->Eye->GetComponentLocation()).Rotation());
        Agent->ToggleTorch();TickSummit(.02f);
    };
    SnowDog.Angle=(Agent->GetActorLocation()-SnowDog.Feet).Rotation().Yaw;
    Illuminate();
    Check(BeamUntil>Rescue.Time && SnowDog.Pursuit,TEXT("one illumination"));
    Illuminate();Illuminate();
    Check(RetreatUntil>Rescue.Time && !Hunted() && !SnowDog.Trail.IsEmpty(),TEXT("second flash sends hound away"));
    Illuminate();
    Set(FeetAt(11640,258)+FVector(0,0,93));
    for (int I=0;I<160;++I)TickSummit(.1f);
    Check(!Caught() && !Hunted() && !Rescue.HoundAwake() && Rescue.HoundAge==15.,TEXT("hound freezes"));
    Tap(TEXT("AlpTag"));
    Check(Rescue.At==S::Glacier,TEXT("rescue card"));
    const int Lane=Transfer?1:0;
    const auto Y=DASummit::LaneY(Lane)*100.;
    Set(FeetAt(15600,Y)+FVector(0,0,93));
    Rescue.Time=30.+Lane*7.5;
    TickSummit(.02f);
    Check(Caught(),TEXT("closed ice"));
    ResetSummit();
    Check(!Caught() && Rescue.At==S::Glacier && Agent->Carrying(),TEXT("card retained"));
    Rescue.Time=30.+Lane*7.5;PoseSummit();
    Tap(Id(TEXT("Jack"),Lane));
    Check(Rescue.ProppedLane==-1,TEXT("closed slot refuses spreader"));
    Rescue.Time+=6.6;PoseSummit();
    Tap(Id(TEXT("Jack"),Lane));
    Check(Rescue.ProppedLane==Lane && !SummitPrompt(Landmark(Id(TEXT("Jack"),1-Lane))),TEXT("shared single charge"));
    Rescue.Time+=3.;PoseSummit();
    Check(!Landmark(Id(TEXT("Piston"),Lane*2))->IsHidden() && DASummit::Gap(Rescue.Time,Lane)==0. &&
        Rescue.Opening(Lane)>2.3,TEXT("ice held against natural closure"));
    Set(FeetAt(15600,Y)+FVector(0,0,93));TickSummit(.016f);
    Check(!Caught(),TEXT("protected capsule"));
    UE_LOG(LogTemp,Display,TEXT("SummitCheck spreader lane=%d gap=%.2f steel=%.2f"),Lane,DASummit::Gap(Rescue.Time,Lane),Rescue.Opening(Lane));
    Rescue.Time=Rescue.BleedAt-1.;
    PoseSummit();
    const auto* Tube=Landmark(Id(TEXT("Piston"),Lane*2));
    const auto* Rod=Landmark(Id(TEXT("Piston"),Lane*2+1));
    if(Tube && Rod) {
        const double Lap=50.*(Tube->GetActorScale3D().Z+Rod->GetActorScale3D().Z)-
                         FMath::Abs(Tube->GetActorLocation().Y-Rod->GetActorLocation().Y);
        Check(!Tube->IsHidden() && !Rod->IsHidden() && Lap>20. && Lap<26.5,TEXT("telescopic overlap on release"));
        UE_LOG(LogTemp,Display,TEXT("SummitCheck bleed lane=%d overlap=%.2f cm"),Lane,Lap);
    } else Check(false,TEXT("missing spreader halves"));
    auto Cross=[&](){
        Set(FeetAt(16603,Y)+FVector(0,0,93));
        TickSummit(.02f);
    };
    Cross();
    Check(Rescue.At==S::Relay,TEXT("cross the choke"));
    Tap(TEXT("AlpSend"));
    Check(Rescue.At==S::Relay,TEXT("static"));
    for (int I=0;I<3;++I)Tap(Id(TEXT("Tune"),Transfer?0:1));
    Check(Rescue.Channel==Rescue.Dial,TEXT("tuning"));
    Tap(TEXT("AlpDish"));
    Check(Rescue.Aiming && !SummitDial().IsEmpty(),TEXT("antenna unlocked"));
    SetControlRotation(FRotator(0,DialStart+Rescue.Azimuth,0));TickSummit(.05f);
    Agent->Eye->SetWorldRotation(FRotator(70,126,0));
    Press(Binding(TEXT("Use")));
    Check(Rescue.Reception()>.99 && !Rescue.Aiming,TEXT("fixed without retarget"));
    Tap(TEXT("AlpSend"));
    Check(Rescue.At==S::Escape,TEXT("reply"));
    if (!Valid)return false;
    Set(Start);
    double Metres=0.;
    auto Walk=[&](double X,double Y) {
        const FVector Goal(X,Y,0.);
        Move->MaxWalkSpeed=303.f;
        for (int Frame=0;Frame<1320;++Frame) {
            const auto Before=Agent->GetActorLocation();
            if (FVector::Dist2D(Before,Goal)<9.)break;
            Agent->AddMovementInput((Goal-Before).GetSafeNormal2D(),1.f,true);
            Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
            if (Before.X>14900. && Before.X<16600.) {
                Rescue.Time+=1./60.;
                PoseSummit();
                if (!Check(!Rescue.Pinched(Climber().Feet),TEXT("ice closes on walking capsule")))return false;
            }
            const double Step=FVector::Dist(Before,Agent->GetActorLocation());
            if (!Check(Step<28.,TEXT("walking continuity")))return false;
            Metres+=Step*.01;
        }
        Move->StopMovementImmediately();
        const auto Here=Agent->GetActorLocation();
        if (FVector::Dist2D(Here,Goal)>9. || !Move->IsMovingOnGround()) {
            UE_LOG(LogTemp,Error,TEXT("SummitCheck blocked %s vs %s after %.1f m"),*Here.ToString(),*Goal.ToString(),Metres);
            return false;
        }
        return true;
    };
    const FVector2D Route[]={{260,0},{330,126},{630,107},{1110,-132},{2220,-1110},{3000,-1010},{3760,-270},
        {4350,-197},{5246,705},{5530,800},{5732,800},{6500,800},{7268,800},{7640,782},{8600,-494},
        {8800,-789},{9300,-790},{10430,-251},{11630,309},{12400,763},{13000,706},{13800,383},
        {14500,Y},{14900,Y},{16612,Y},{17100,-645},{18500,712},{19750,1311},{19891,1172},
        {20500,1066},{21830,0},{22200,0},{23221,0}};
    Rescue.Time=31.8+7.5*Lane;PoseSummit();
    for (const auto& P:Route)if (!Walk(P.X,P.Y))return false;
    TickSummit(1.f/60);
    Check(Rescue.At==S::End && Screen==Page::Play,TEXT("cloud pier"));
    UE_LOG(LogTemp,Display,TEXT("SummitCheck %.1f m, real aim, slide cover, ice lane %d, hound and radio"),Metres,Lane);
    return Valid;
}

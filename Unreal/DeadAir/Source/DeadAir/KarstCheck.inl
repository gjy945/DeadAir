// Use the game capsule, traces, remapped use action and live flight model.
// Two separate launches cover both galleries, the two anchors and both banks.
bool ADADesk::CheckKarst(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    auto Check=[&](bool Ok,const TCHAR* What) {
        if (!Ok)UE_LOG(LogTemp,Error,TEXT("KarstCheck failed %s at %s time %.2f ride %d wet %.2f tar %.2f moth %s state %d"),
            What,Agent?*Agent->GetActorLocation().ToString():TEXT("null"),Karst.Time,int(Karst.Mode),Karst.Wet,Karst.Tar,
            *MothHere.ToString(),int(Karst.Wing));
        return Ok;
    };
    if (!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() && CheckLook(World,DAFilm::Slot::Cave) &&
        Agent->Carrying()==Transfer,TEXT("survey and playback")))return false;
    for (const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),*Pair.Key.ToString()))return false;
    for (const auto* Id:{TEXT("Torch"),TEXT("PitCase"),TEXT("PitPinL"),TEXT("PitPinR"),TEXT("PitCoilL"),
        TEXT("PitCoilR"),TEXT("PitChime"),TEXT("PitImago"),TEXT("PitLadder"),TEXT("PitForeR"),TEXT("PitLantern"),TEXT("PitLoose"),
        TEXT("PitPlate"),TEXT("PitHand0"),TEXT("PitValve"),TEXT("PitFloat"),TEXT("PitRail"),TEXT("PitRaft")})
        if (!Check(Landmark(Id)!=nullptr,Id))return false;
    auto* Woodwork=Landmark(TEXT("PitRaft"))->FindComponentByClass<UInstancedStaticMeshComponent>();
    auto* Deck=Woodwork?Cast<UStaticMeshComponent>(Woodwork->GetAttachParent()):nullptr;
    if(!Check(Deck && Deck->GetMaterial(0) && Deck->GetMaterial(0)->GetFName()==TEXT("M_CaissonOak") &&
              Woodwork->GetInstanceCount()==58 && !Woodwork->IsCollisionEnabled(),TEXT("float fittings")))return false;
    FTransform LowClamp,HighClamp;
    if(!Check(Woodwork->GetInstanceTransform(0,LowClamp,true),TEXT("lower clamp")))return false;
    const int Side=Transfer?1:-1;
    Karst.Pocket=Side;PoseKarst();
    auto* Move=Agent->GetCharacterMovement();
    auto Tap=[&](FName Id) {
        AActor* Item=Landmark(Id);
        FRotator Aim;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,93);
        if (!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Feet},nullptr,&Aim),
                   *FString::Printf(TEXT("reach %s"),*Id.ToString()))) {
            if (Item) {
                FVector Centre,SpanSize;
                Item->GetActorBounds(true,Centre,SpanSize);
                const auto From=Feet+FVector(0,0,163);
                FHitResult Hit;
                World->LineTraceSingleByChannel(Hit,From,From+(Centre-From).GetSafeNormal()*246.,
                    ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
                UE_LOG(LogTemp,Error,TEXT("Karst trace %s pivot %s bounds %s +/- %s hit %s %s at %s hidden %d collision %d"),
                    *Id.ToString(),*Item->GetActorLocation().ToString(),*Centre.ToString(),*SpanSize.ToString(),
                    *GetNameSafe(Hit.GetActor()),*GetNameSafe(Hit.GetComponent()),*Hit.ImpactPoint.ToString(),
                    int(Item->IsHidden()),int(Item->GetActorEnableCollision()));
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if (!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || KarstPrompt(Item)),
                   *FString::Printf(TEXT("aim %s got %s"),*Id.ToString(),*GetNameSafe(Agent->Aim()))))return false;
        Press(Binding(TEXT("Use")));
        SetControlRotation(Aim+FRotator(0,138.,0));Agent->Eye->SetWorldRotation(GetControlRotation());
        return true;
    };
    constexpr float Dt=.02f;
    double Walked=0.,Nearest=999.,Height=0.;
    bool Followed=false,Disturbed=false;
    auto Frame=[&](double Down=0.,double Across=0.) {
        const auto Old=Agent->GetActorLocation();
        Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
        for (int I=0;I<2 && Screen==Page::Play && !Caught();++I)StepKarst(Dt*.5,Down,Across);
        PoseKarst();
        Agent->Eye->SetWorldLocation(Agent->GetActorLocation()+FVector(0,0,70));
        const auto Travel=FVector::Dist(Old,Agent->GetActorLocation());
        Walked+=Travel*.01;
        Height=FMath::Max(Height,Karst.Height);
        Nearest=FMath::Min(Nearest,FVector::Dist(MothHere,Agent->GetActorLocation()*.01));
        Followed|=Karst.Wing==DAKarst::Moth::Drawn;
        Disturbed|=Karst.Hunting();
        return Check(Travel<34. && !Caught(),TEXT("swept movement"));
    };
    auto Wait=[&](int Count) {
        for(int I=0;I<Count;++I)if(!Frame())return false;
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=413.) {
        const FVector Goal(X*100.,Y*100.,0.);
        const int Limit=FMath::CeilToInt(FVector::Dist2D(Agent->GetActorLocation(),Goal)/(Speed*Dt))+150;
        for(int I=0;I<Limit && !Karst.Done && FVector::Dist2D(Agent->GetActorLocation(),Goal)>7.5;++I) {
            Move->MaxWalkSpeed=Speed;
            Agent->AddMovementInput((Goal-Agent->GetActorLocation()).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Move->StopMovementImmediately();
        if(Karst.Done)return true;
        if (!Wait(3))return false;
        if (FVector::Dist2D(Agent->GetActorLocation(),Goal)<10. && Move->IsMovingOnGround())return true;
        const auto P=Agent->GetActorLocation();
        FHitResult Hit;
        World->SweepSingleByChannel(Hit,P,P+(Goal-P).GetSafeNormal2D()*144.,FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(32,88),FCollisionQueryParams(NAME_None,false,Agent));
        return Check(false,*FString::Printf(TEXT("walk %.2f %.2f blocked by %s %s"),X,Y,*GetNameSafe(Hit.GetActor()),*Hit.ImpactNormal.ToString()));
    };
    if (!Wait(18) || !Walk(6.22,0.))return false;
    if (!Transfer && (!Tap(TEXT("Torch")) || !Agent->Carrying()))return false;
    if (!Tap(TEXT("PitCase")) || !Karst.Clip || !Walk(12.4,0.) || !Tap(TEXT("PitChime")) || !Wait(48) ||
        !Check(Karst.Heard && DustUntil>Karst.Time,TEXT("stone return")))return false;
    if (!Walk(16.,Side*5.) || !Walk(24.85,Side*6.1) || !Tap(Side<0?TEXT("PitCoilL"):TEXT("PitCoilR")) ||
        !Check(Karst.Coil,TEXT("line")) || !Walk(30.,Side*5.28) || !Walk(36.,0.) || !Walk(42.05,Side*1.45) ||
        !Tap(Side<0?TEXT("PitPinL"):TEXT("PitPinR")) || !Wait(90) || !Check(Karst.Busy(),TEXT("hang")))return false;
    if (!Transfer) {
        for (int I=0;I<65;++I)if (!Frame(1.,0.))return false;
        for (int I=0;I<245 && Karst.Busy();++I)if (!Frame(-1.,0.))return false;
        if (!Wait(10) || !Check(!Karst.Busy() && !Karst.Camp,TEXT("reverse on rope")) ||
            !Tap(TEXT("PitPinL")) || !Wait(80))return false;
    }
    for (int I=0;I<1600 && !Karst.Camp;++I) {
        const double Wish=Karst.Depth<30.?1.69:-1.71;
        if (!Frame(1.,FMath::Clamp((Wish-Karst.Offset)*3.,-1.,1.)))return false;
    }
    if (!Wait(20) || !Check(Karst.Camp && !Karst.Busy() && Move->IsMovingOnGround(),TEXT("bottom of pitch")) ||
        !Walk(56.,0.))return false;
    if (Transfer) {
        if (!Walk(64.,4.48) || !Tap(TEXT("PitSend")) || !Walk(71.,5.4) || !Walk(105.,5.4,248.) ||
            !Check(Followed && !Karst.Broken,TEXT("lamp pass")))return false;
    } else {
        // Run onto the near end, hear it split and retreat. Release the
        // survey light to draw off the moth. The broken span stays broken.
        if (!Walk(71.,5.4) || !Walk(76.9,5.4,529.) ||
            !Check(Karst.Broken && Disturbed && !Landmark(TEXT("PitLoose"))->GetActorEnableCollision(),
                   TEXT("sprint, pursuit and lost span")) ||
            !Walk(69.,4.47,530.) || !Walk(64.,4.48,530.) || !Tap(TEXT("PitSend")) ||
            !Check(!Karst.Hunting(),TEXT("diversion")))return false;
        Disturbed=false;
        // Check both returns. First put real weight on the narrow rails, then
        // walk back and use the stone route while the broken boards stay down.
        auto* Ladder=Landmark(TEXT("PitLadder"));
        auto* Rungs=Ladder->FindComponentByClass<UBoxComponent>();
        if(!Walk(71.,5.4) || !Walk(83.41,4.76,251.) || !Tap(TEXT("PitLadder")) ||
            !Check(Karst.Ladder>0. && !Karst.Placed() && Rungs && Rungs->GetCollisionResponseToChannel(ECC_Pawn)==ECR_Ignore,
                   TEXT("ladder cannot support someone mid-flight")) || !Wait(98) ||
            !Check(Karst.Placed() && Karst.Broken && !KarstPrompt(Ladder),TEXT("both rails down")) ||
            !Walk(88.,4.76,215.) || !Check(DAFooting::Surface(Agent)==Rungs,TEXT("actual bridge footing")) ||
            !Walk(90.5,4.76,212.) || !Walk(71.1,4.76,257.))return false;
        UE_LOG(LogTemp,Display,TEXT("KarstCheck ladder span=%.1f width=%.1f round trip PASS"),
               Rungs->GetScaledBoxExtent().X*2.,Rungs->GetScaledBoxExtent().Y*2.);
        if (!Walk(68.,-4.65) || !Walk(72.,-5.7))return false;
        for (int X=74;X<=104;X+=2)if(!Walk(X,DAKarst::Spine(X),285.))return false;
        if (!Check(!Disturbed && Karst.Broken && Followed && Karst.Tar==0.,TEXT("under the roost")))return false;
    }
    if (!Walk(108.,0.) || !Check(Karst.Across && Karst.High==Transfer,TEXT("bank")) ||
        !Walk(117.,0.) || !Walk(126.,0.) || !Tap(TEXT("PitValve")))return false;
    if (!Transfer) {
        if (!Wait(83))return false;
        Press(Binding(TEXT("Use")));
        if (!Wait(84) || !Check(!Karst.Moored && !Karst.Busy(),TEXT("release early")) || !Tap(TEXT("PitValve")))return false;
    }
    if (!Wait(475) || !Check(Karst.Band(),TEXT("two yellow marks")))return false;
    if(!Check(Woodwork->GetInstanceTransform(0,HighClamp,true) &&
              (HighClamp.GetLocation()-LowClamp.GetLocation()).Equals(FVector(0,0,Karst.Height*100.),.15),
              TEXT("fittings follow the deck")))return false;
    Press(Binding(TEXT("Use")));
    if (!Wait(39) || !Check(Karst.Moored && Move->IsMovingOnGround(),TEXT("top landing")) ||
        !Walk(137.,0.) || !Walk(152.,-1.) || !Walk(162.,0.) ||
        !Check(Karst.Done && Screen==Page::Play,TEXT("exit at 74")))return false;
    UE_LOG(LogTemp,Display,TEXT("KarstCheck %s %.2f m %.2f s height %.2f m closest moth %.2f m"),
        Transfer?TEXT("bridge"):TEXT("tar"),Walked,Karst.Time,Height,Nearest);
    return true;
}

// Drive the two sides of the moving bay with the live capsule, ray and key bindings.
bool ADADesk::CheckArchive(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const FString& Why) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("ArchiveCheck failed %s at %s t=%.2f grip=%d bay=%.2f heat=%.2f tape=%.2f"),
            *Why,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Records.Time,int(Records.Mode),
            Records.Carriage,Records.Heat,Records.Tape);
        return Ok;
    };
    if(!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() &&
        Agent->Carrying()==Transfer && CheckLook(World,DAFilm::Slot::Hall),TEXT("grade, audio, arrival")))return false;
    auto* Movement=Agent->GetCharacterMovement();
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),Pair.Key.ToString()))return false;
    for(const auto* Id:{TEXT("FileWheel"),TEXT("FileTruck"),TEXT("FilePhone"),TEXT("FileTakeL"),TEXT("FileTakeR"),
            TEXT("FileSwitch"),TEXT("FileArc"),TEXT("FileFeedA"),TEXT("FileGlowB0"),TEXT("FileSignalR0"),
            TEXT("FileSignalL3"),TEXT("FileDeck"),TEXT("FileNeedle"),TEXT("FileReelL"),TEXT("FileReelR"),
            TEXT("FileSignalBar5"),TEXT("FileLeaf"),TEXT("Torch"),TEXT("FileSignalSpark0"),TEXT("FileSignalSpark5"),TEXT("FileSignalSmoke0")})
        if(!Check(Landmark(Id)!=nullptr,Id))return false;
    if(!Check(FileBays.Num()>12 && Landmark(TEXT("FileTruck"))->GetActorEnableCollision() &&
        Landmark(TEXT("FileLeaf"))->GetActorEnableCollision(),TEXT("moving parts")))return false;
    auto* Supply=Landmark(TEXT("FileReelL"))->FindComponentByTag<UStaticMeshComponent>(TEXT("TapePack"));
    auto* TakeUp=Landmark(TEXT("FileReelR"))->FindComponentByTag<UStaticMeshComponent>(TEXT("TapePack"));
    auto* Phones=Landmark(TEXT("FileDeck"))->FindComponentByTag<UStaticMeshComponent>(TEXT("MonitorHeadphones"));
    if(!Check(Supply && TakeUp && Phones && !Phones->IsCollisionEnabled() &&
        Supply->GetComponentScale().X>TakeUp->GetComponentScale().X,TEXT("feed reel and leads")))return false;
    const int Side=Transfer && !FParse::Param(FCommandLine::Get(),TEXT("DAArchiveLeft"))?1:-1;
    Records.Original=Side;
    constexpr float Dt=.02f;
    double Distance=0.,Highest=0.,Lowest=9999.,PeakRisk=0.;
    auto Frame=[&](double Along=0.,double Across=0.) {
        const auto Old=Agent->GetActorLocation();
        const auto Before=Old.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        Movement->TickComponent(Dt,LEVELTICK_All,&Movement->PrimaryComponentTick);
        for(int I=0;I<2 && !Caught() && Screen==Page::Play;++I)StepArchive(Dt*.5,Along,Across);
        PoseArchive();
        const FVector Here=Agent->GetActorLocation();
        Agent->Eye->SetWorldLocation(Here+FVector(0,0,Agent->bIsCrouched?47:70));
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Step=FMath::Sqrt(FVector::DistSquared2D(Old,Here)+FMath::Square(Feet-Before));
        Highest=FMath::Max(Feet,Highest);Lowest=FMath::Min(Feet,Lowest);Distance+=Step*.01;
        PeakRisk=FMath::Max(PeakRisk,Records.Heat);
        return Check(Step<37. && !Caught(),TEXT("continuous travel"));
    };
    auto Wait=[&](int N) {
        for(int I=0;I<N;++I)if(!Frame())return false;
        return true;
    };
    auto Tap=[&](FName Id) {
        auto* Item=Landmark(Id);
        FRotator Aim;
        const FVector Foot=Agent->GetActorLocation()-FVector(0,0,93);
        if(!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Foot},nullptr,&Aim),
                  TEXT("reach ")+Id.ToString())) {
            if(Item) {
                FVector Mid,Half;Item->GetActorBounds(true,Mid,Half);
                FHitResult Hit;
                const auto From=Foot+FVector(0,0,163.);
                World->LineTraceSingleByChannel(Hit,From,From+(Mid-From).GetSafeNormal()*246.,ECC_Visibility,
                    FCollisionQueryParams(NAME_None,true,Agent));
                UE_LOG(LogTemp,Error,TEXT("Archive trace %s bounds %s +/- %s hit %s at %s"),*Id.ToString(),
                    *Mid.ToString(),*Half.ToString(),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if(!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || ArchivePrompt(Item)),TEXT("aim ")+Id.ToString()))return false;
        Press(Binding(TEXT("Use")));
        SetControlRotation(Aim+FRotator(0,132.,0));Agent->Eye->SetWorldRotation(GetControlRotation());
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=302.) {
        FVector Goal(100.*X,100.*Y,0.);
        const int Limit=FMath::CeilToInt(FVector::Dist2D(Agent->GetActorLocation(),Goal)/(Speed*Dt))+140;
        for(int I=0;I<Limit && FVector::Dist2D(Agent->GetActorLocation(),Goal)>7.4;++I) {
            Movement->MaxWalkSpeed=Speed;
            Agent->AddMovementInput((Goal-Agent->GetActorLocation()).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Movement->StopMovementImmediately();
        // Settle the capsule before testing the next interaction ray.
        for(int I=0;I<60 && Movement->IsFalling();++I)if(!Frame())return false;
        if(!Wait(4))return false;
        if(FVector::Dist2D(Agent->GetActorLocation(),Goal)<10. && Movement->IsMovingOnGround())return true;
        const FVector Pos=Agent->GetActorLocation();
        FHitResult Hit;World->SweepSingleByChannel(Hit,Pos,Pos+(Goal-Pos).GetSafeNormal2D()*144.,FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(32.,88.),FCollisionQueryParams(NAME_None,false,Agent));
        return Check(false,FString::Printf(TEXT("walk %.2f %.2f blocked by %s %s %s"),X,Y,*GetNameSafe(Hit.GetActor()),
            *GetNameSafe(Hit.GetComponent()),*Hit.ImpactNormal.ToString()));
    };
    if(!Wait(22) || !Walk(-2.62,.04) || (!Transfer && !Tap(TEXT("Torch"))) ||
       !Check(Agent->Carrying(),TEXT("torch")) || !Walk(.62,.03) || !Walk(2.61,.53) ||
       !Tap(TEXT("FilePhone")) || !Check(Records.Listening,TEXT("room tone")) ||
       !Walk(5.36,.1) || !Walk(6.31,.04))return false;
    auto Slide=[&](int Wing) {
        if(!Tap(TEXT("FileWheel")) || !Check(Records.Hands(),TEXT("crank seized")))return false;
        int Signals=0;
        for(int I=0;I<300;++I) {
            if(!Frame(0.,-Wing))return false;
            if(!Landmark(Wing<0?TEXT("FileSignalL0"):TEXT("FileSignalR0"))->IsHidden())Signals|=1;
            if(!Landmark(Wing<0?TEXT("FileSignalL3"):TEXT("FileSignalR3"))->IsHidden())Signals|=2;
        }
        Press(Binding(TEXT("Use")));
        const double Y=Landmark(TEXT("FileTruck"))->GetActorLocation().Y;
        return Check(!Records.Hands() && Records.ClearSide()==Wing && Y*Wing< -89.8 &&
           Signals==(Wing==Side?3:2),TEXT("bay, meter, hands")) &&
           Walk(6.21,1.01*Wing) && Walk(10.29,1.01*Wing) && Walk(15.43,1.01*Wing);
    };
    if(!Transfer) {
        if(!Slide(-Side) || !Tap(Side>0?TEXT("FileTakeL"):TEXT("FileTakeR")) ||
           !Check(!Records.Spool && Records.Listening && Records.Leader,TEXT("spliced tape")) ||
           !Walk(6.29,-Side*1.01) || !Walk(6.18,0.))return false;
    }
    const FName OriginalId=Side<0?TEXT("FileTakeL"):TEXT("FileTakeR");
    if(!Slide(Side) || !Tap(OriginalId) || !Check(Records.Spool && !Records.Listening &&
        Landmark(OriginalId)->IsHidden() && !Landmark(OriginalId)->GetActorEnableCollision(),TEXT("take master")) ||
       !Walk(16.28,Side*.79) || !Walk(18.24,Side*.8))return false;
    if(Transfer) {
        if(!Walk(18.24,4.24) || !Tap(TEXT("FileSwitch")) || !Check(Records.Dead &&
           Landmark(TEXT("FileGlowB0"))->IsHidden() && Landmark(TEXT("FileSignalSmoke0"))->IsHidden(),TEXT("isolate")) || !Walk(18.24,.87))return false;
    }
    if(!Walk(20.99,.86))return false;
    if(!Transfer) {
        for(int I=0;I<330 && !Records.Amber();++I)if(!Frame())return false;
        if(!Check(Records.Amber() && !Landmark(TEXT("FileMeter"))->IsHidden(),TEXT("cable warning")))return false;
        for(int I=0;I<75 && !Records.Arc();++I)if(!Frame())return false;
        if(!Check(Records.Arc() && !Landmark(TEXT("FileSignalSmoke0"))->IsHidden() &&
            (!Landmark(TEXT("FileSignalSpark0"))->IsHidden() ||
             !Landmark(TEXT("FileSignalSpark5"))->IsHidden()),TEXT("live fault")) ||
            !Walk(22.21,.86) || !Check(Records.Alarm && Records.Heat>0.,TEXT("heat alarm")) ||
            !Walk(20.99,.86))return false;
        for(int I=0;I<215 && (Records.Phase()>.28 || Records.Heat>0.);++I)if(!Frame())return false;
        if(!Check(!Records.Alarm && Records.Heat==0.,TEXT("cooldown")))return false;
        PeakRisk=0.;
    }
    if(!Walk(26.73,.93) || !Check(PeakRisk==0.,TEXT("cable run")) ||
       !Walk(30.89,.76) || !Walk(32.74,.09) || !Tap(TEXT("FileDeck")))return false;
    auto* Spare=Landmark(TEXT("FileLeader"));
    if(!Check(Spare && Spare->IsHidden()==Transfer,TEXT("leader on table")))return false;
    if(!Transfer) {
        for(int I=0;I<520 && Records.Hands();++I)if(!Frame(1.))return false;
        if(!Check(Records.Joined && Spare->IsHidden() && !Records.Hands() && !Records.Copied &&
            Records.Tape>=2.8,TEXT("held splice")) || !Tap(TEXT("FileDeck")))return false;
        UE_LOG(LogTemp,Display,TEXT("ArchiveCheck spare leader PASS %.2f"),Records.Tape);
    }
    if(Transfer) {
        for(int I=0;I<520 && Records.Hands();++I)if(!Frame(1.))return false;
        if(!Check(!Records.Hands() && Records.Spool && !Records.Copied,TEXT("slip")) ||
           !Tap(TEXT("FileDeck")))return false;
    }
    auto Wind=[&](double Mark) {
        for(int I=0;I<1250 && Records.Hands() && Records.Tape<Mark;++I)
            if(!Frame(Records.Speed<Records.Target()?1.:0.))return false;
        return Check(Records.Tape>=Mark,TEXT("advance"));
    };
    if(!Wind(5.64))return false;
    for(const auto* Id:{TEXT("FileReelL"),TEXT("FileReelR")}) {
        const FVector Pivot(0.,0.,24.48);
        const auto* Reel=Landmark(Id);
        const FVector Hub=Reel->GetActorLocation()+Reel->GetActorQuat().RotateVector(Pivot);
        if(!Check(FVector::Dist(Hub,ErgParts.FindRef(Id).Rest.GetLocation()+Pivot)<.05,TEXT("stationary hub")))return false;
    }
    Press(Binding(TEXT("Use")));
    const double Mark=Records.Tape;
    if(!Wait(68) || !Check(!Records.Hands() && Records.Tape==Mark,TEXT("resume at splice")) ||
       !Tap(TEXT("FileDeck")) || !Wind(12.) || !Check(Records.Copied &&
       !Landmark(TEXT("FileSignalBar5"))->IsHidden(),TEXT("copied")))return false;
    if(!Check(Supply->GetComponentScale().X<TakeUp->GetComponentScale().X &&
        !Supply->IsCollisionEnabled() && !TakeUp->IsCollisionEnabled(),TEXT("wound reel")))return false;
    if(!Walk(32.66,-2.) || !Walk(36.17,-2.) || !Walk(38.67,-.16) || !Tap(TEXT("FileLeaf")) ||
       !Wait(45) || !Check(Records.Open && Records.Opening==1. &&
       Landmark(TEXT("FileLeaf"))->GetActorLocation().X>4057.,TEXT("hinged leaf")))return false;
    for(int I=0;I<112 && !Records.Done;++I) {
        Agent->AddMovementInput(FVector::ForwardVector,1.f,true);
        if(!Frame())return false;
    }
    if(!Check(Records.Done && Screen==Page::Play && Highest-Lowest<68.,TEXT("fire escape")))return false;
    UE_LOG(LogTemp,Display,TEXT("ArchiveCheck %s %.2f m %.2f s peak %.2f tape %.2f crates %d"),
        Transfer?TEXT("isolated"):TEXT("live"),Distance,Records.Time,PeakRisk,Records.Tape,FileBays.Num()-1);
    return true;
}

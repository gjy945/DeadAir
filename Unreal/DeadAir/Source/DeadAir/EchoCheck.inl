// Use the live character, real collision and remapped actions even in NullRHI.
bool ADADesk::CheckEcho(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const FString& Why) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("EchoCheck failed %s at %s t=%.2f noise=%.2f gap=%.2f"),
            *Why,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Booth.Time,Booth.Noise,Booth.Open);
        return Ok;
    };
    if(!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() && EchoGlass &&
        Agent->Carrying()==Transfer && CheckLook(World,DAFilm::Slot::Cave),TEXT("grade, audio, arrival")))return false;
    if(Transfer) {
        // Checking the sign alone misses a lost MasterRight option, the standalone default.
        const auto* Game=World->GetAuthGameMode();
        const bool Left=FParse::Param(FCommandLine::Get(),TEXT("DAArchiveLeft"));
        if(!Check(Game && UGameplayStatics::HasOption(Game->OptionsString,TEXT("MasterLeft"))==Left &&
                  UGameplayStatics::HasOption(Game->OptionsString,TEXT("MasterRight"))!=Left &&
                  Booth.Source==(Left?-1:1),TEXT("single master channel from archive")))return false;
    }
    for(const auto* Key:{TEXT("EchoSpool"),TEXT("EchoErase")}) {
        auto* Device=Landmark(Key);
        if(!Check(Device && Device->GetComponentsByTag(UStaticMeshComponent::StaticClass(),TEXT("CallContact")).Num()==4,
                  TEXT("four isolated contacts")))return false;
        for(int Pin=0;Pin<4;++Pin) {
            const FName Id(*FString::Printf(TEXT("CallLamp%d"),Pin));
            const auto Parts=Device->GetComponentsByTag(UStaticMeshComponent::StaticClass(),Id);
            if(!Check(Parts.Num()==3,TEXT("lamp parts")))return false;
            for(auto* Part:Parts) {
                auto* Cover=CastChecked<UStaticMeshComponent>(Part);
                if(!Check(!Cover->IsVisible() && !Cover->IsCollisionEnabled(),TEXT("lamp clearance")))return false;
            }
        }
    }
    auto* Movement=Agent->GetCharacterMovement();
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),Pair.Key.ToString()))return false;
    for(const auto* Tag:{TEXT("EchoPhones"),TEXT("EchoWall"),TEXT("EchoTrap"),TEXT("EchoWheel"),
        TEXT("EchoSteel"),TEXT("EchoSpool"),TEXT("EchoErase"),TEXT("Torch")})
        if(!Check(Landmark(Tag)!=nullptr,Tag))return false;
    constexpr float Dt=.02f;
    double Distance=0.,Highest=-9999.,Lowest=9999.;
    auto Frame=[&]() {
        const auto Old=Agent->GetActorLocation();
        const auto Before=Old.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        Movement->TickComponent(Dt,LEVELTICK_All,&Movement->PrimaryComponentTick);
        if(Screen==Page::Play)TickEcho(Dt);
        const FVector Here=Agent->GetActorLocation();
        Agent->Eye->SetWorldLocation(Here+FVector(0,0,Agent->bIsCrouched?47:70));
        const double Feet=Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Step=FMath::Sqrt(FVector::DistSquared2D(Old,Here)+FMath::Square(Feet-Before));
        Highest=FMath::Max(Feet,Highest);Lowest=FMath::Min(Feet,Lowest);Distance+=Step*.01;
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
                UE_LOG(LogTemp,Error,TEXT("Echo trace %s bounds %s +/- %s hit %s at %s"),*Id.ToString(),
                    *Mid.ToString(),*Half.ToString(),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
            }
            return false;
        }
        SetControlRotation(Aim);Agent->Eye->SetWorldRotation(Aim);
        if(!Check(Agent->Aim()==Item && (Id==TEXT("Torch") || EchoPrompt(Item)),TEXT("aim ")+Id.ToString()))return false;
        Press(Binding(TEXT("Use")));
        SetControlRotation(Aim+FRotator(0,132.,0));Agent->Eye->SetWorldRotation(GetControlRotation());
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=260.) {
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
    if(!Wait(18) || !Walk(-5.2,.0) || !Walk(-4.23,-.28) || (!Transfer && !Tap(TEXT("Torch"))) ||
       !Check(Agent->Carrying(),TEXT("torch pickup")) || !Walk(-3.88,-.23) ||
       !Tap(TEXT("EchoPhones")) || !Check(Booth.Audible() && !Landmark(TEXT("EchoPhones"))->GetActorEnableCollision(),
       TEXT("headset pickup")))return false;
    if(!Agent->LampSwitchOn())Press(Binding(TEXT("Switch")));
    if(!Check(Agent->Lit(),TEXT("lamp still works in vestibule")) || !Walk(-.21,0.) ||
       !Check(!Agent->Lit() && Agent->LampSwitchOn(),TEXT("no projected torch light")) ||
       !Walk(3.98,.0))return false;
    Press(Binding(TEXT("Echo")));
    if(!Wait(5) || !Check(!Booth.Audible(),TEXT("passive pickup")))return false;
    const auto Sent=Booth.Pings;
    Footstep(false,true);
    if(!Wait(12) || !Check(Booth.Ringing() && Booth.Contact>.99 && Booth.Noise>.1,TEXT("heel return")) ||
       !Wait(65) || !Check(!Booth.Ringing() && Booth.Pings==Sent,TEXT("passive fade")))return false;
    UE_LOG(LogTemp,Display,TEXT("EchoCheck heel PASS no extra pings"));
    Press(Binding(TEXT("Echo")));
    EchoStep(true,true);EchoStep(true,false);
    if(!Wait(6) || !Check(Booth.Follow,TEXT("borrowed breath")))return false;
    if(Transfer) {
        if(!Walk(3.98,-7.93) || !Walk(8.,-7.93) || !Walk(8.,-11.33) || !Tap(TEXT("EchoTrap")) ||
           !Check(Booth.CatchSet && !Booth.Follow && Booth.Audible(),TEXT("remote loop")) ||
           !Walk(8.,-7.96) || !Walk(16.,-7.96) || !Walk(16.,-.05))return false;
    } else {
        if(!Walk(8.,0.) || !Walk(8.,3.42) || !Tap(TEXT("EchoWall")) ||
           !Check(Booth.Outage>3. && !Booth.Audible(),TEXT("lost signal")) || !Wait(169) ||
           !Check(Booth.Audible(),TEXT("relock")) || !Walk(8.,.0) || !Walk(16.,.0))return false;
    }
    if(!Walk(17.74,0.) || !Walk(22.32,.0,181.) ||
       !Check(Lowest< -203. && Highest-Lowest<265.,TEXT("stairs")) || !Walk(25.68,0.))return false;
    if(!Transfer) {
        if(!Tap(TEXT("EchoWheel")) || !Check(!Booth.Unlocked,TEXT("reject a live pulse")))return false;
        Press(Binding(TEXT("Echo")));
        if(!Wait(116) || !Check(!Booth.Audible() && !Booth.Follow,TEXT("quiet")))return false;
    }
    if(!Tap(TEXT("EchoWheel")) || !Check(Booth.Unlocked,TEXT("release")) || !Wait(64) ||
       !Check(Booth.Open>.15 && Booth.Open<.98 && Booth.Clearance(25.68,0.,Booth.Open)>.30,
              TEXT("hold before pushing the player")) || !Walk(24.45,.0) || !Wait(64) ||
       !Check(Booth.Open==1. && Landmark(TEXT("EchoSteel"))->GetActorLocation().Y< -98.,
              TEXT("clear hinge and opening")))return false;
    if(!Transfer)Press(Binding(TEXT("Echo")));
    Agent->HoldCrouch(true);
    if(!Wait(6) || !Check(Agent->bIsCrouched,TEXT("duck at the sill")) || !Walk(28.,0.,146.))return false;
    Agent->HoldCrouch(false);
    if(!Wait(5) || !Check(Agent->bIsCrouched,TEXT("steel lintel")))return false;
    Agent->HoldCrouch(true);
    if(!Walk(29.36,.0,146.))return false;
    Agent->HoldCrouch(false);
    if(!Wait(6) || !Check(!Agent->bIsCrouched,TEXT("stand up past the frame")) ||
       !Walk(32.,.0) || !Walk(35.69,.06) ||
       !Tap(Transfer?TEXT("EchoErase"):TEXT("EchoSpool")) ||
       !Check(Booth.Choice==(Transfer?DAEcho::End::Wipe:DAEcho::End::Air),TEXT("one ending")) ||
       !Wait(210) || !Check(Screen==Page::End,TEXT("end of tape")))return false;
    if(!Check(Landmark(Transfer?TEXT("EchoErase"):TEXT("EchoSpool"))->FindComponentByTag<UStaticMeshComponent>(
        TEXT("CallLamp0"))->IsVisible(),TEXT("pilot confirmation")))return false;
    UE_LOG(LogTemp,Display,TEXT("EchoCheck %s %.2f m %.2f s drop %.2f m pings %d track %d"),
        Transfer?TEXT("erase"):TEXT("air"),Distance,Booth.Time,(Highest-Lowest)*.01,int(Booth.Pings),Booth.Source);
    return true;
}

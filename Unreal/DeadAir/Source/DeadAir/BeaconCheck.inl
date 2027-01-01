// The same capsule, collision queries, remapped inputs and live projectors
// run on both paths. No teleports, flags, prefilled tank or disabled enemies.
bool ADADesk::CheckBeacon(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    auto Check=[&](bool Ok,const TCHAR* What) {
        if(!Ok)UE_LOG(LogTemp,Error,TEXT("BeaconCheck failed: %s pos=%s t=%.2f yaw=%.2f hold=%d trip=%.2f bait=%d"),
            What,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Watch.Time,Watch.Yaw,Watch.Hand,Watch.Trip,Watch.Decoy);
        return Ok;
    };
    if (!Check(Agent && !Hunter && Ghouls.Num()==5 && RoomTone && !RoomTone->IsOneShot() && SandBed.IsValid() &&
               OceanSkin && CheckLook(World,DAFilm::Slot::Night) && Agent->Carrying()==Transfer,TEXT("weather, cast and kit")))return false;
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),*Pair.Key.ToString()))return false;
    for(auto Id:{TEXT("CapeRay0"),TEXT("CapeRay1"),TEXT("CapeRay2"),TEXT("CapeTower"),TEXT("CapeShip"),
        TEXT("CapeEarth0"),TEXT("CapeEarth1"),TEXT("CapeDecoy0"),TEXT("CapeDecoy1"),TEXT("CapeRecord"),
        TEXT("CapeClock"),TEXT("CapeGrave0"),TEXT("CapeGrave1"),TEXT("CapeGrave2"),TEXT("CapeBreak"),TEXT("CapeDive"),TEXT("Torch")})
        if(!Check(Landmark(Id)!=nullptr,Id))return false;
    auto* Move=Agent->GetCharacterMovement();
    auto Eye=[&](){Agent->Eye->SetWorldLocation(Agent->GetActorLocation()+FVector(0,0,70));};
    auto Face=[&](FRotator R){SetControlRotation(R);Agent->Eye->SetWorldRotation(R);};
    auto Tap=[&](FName Key) {
        auto* Item=Landmark(Key);
        FRotator Aim;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,93);
        if(!Check(Item && !Item->IsHidden() && CanReach(World,Item,Agent,{Feet},nullptr,&Aim),*FString::Printf(TEXT("reach %s"),*Key.ToString())))return false;
        Eye();Face(Aim);
        if(!Check(Agent->Aim()==Item && (Key==TEXT("Torch") || BeaconPrompt(Item)),*Key.ToString()))return false;
        Press(Binding(TEXT("Use")));
        Face(GetControlRotation()+FRotator(0,137.,0));
        return true;
    };
    constexpr float Dt=1.f/50.;
    double Walked=0.,Nearest=9999.;
    int Releases=0;
    FVector Behind(-3410.,-619.,0.),Ahead(-3160.,-574.,0.);
    if(!DuneHeight(Behind) || !DuneHeight(Ahead))return false;
    Behind.Z+=138.;Ahead.Z+=138.;
    int Covered=0;
    int HeardWatch=0;
    const auto Dial=Landmark(TEXT("CapeClock"))->GetActorLocation();
    auto Frame=[&]() {
        const auto Old=Agent->GetActorLocation();
        Move->TickComponent(Dt,LEVELTICK_All,&Move->PrimaryComponentTick);
        Eye();TickBeacon(Dt);
        if (Watch.Time<6. && BeaconLit(Ahead)) {
            if (!Check(!BeaconLit(Behind),TEXT("full-height stone shadow")))return false;
            ++Covered;
        }
        double Step=FVector::Dist(Old,Agent->GetActorLocation());
        Walked+=Step*.01;
        if(Watch.Ringing())for(int I=0;I<Ghouls.Num();++I) {
            const auto& S=Ghouls[I];
            if(!S.Pursuit && S.Listen>0. && FVector::Dist2D(S.Last,Dial)<2.)HeardWatch|=1<<I;
        }
        for(const auto& S:Ghouls)Nearest=FMath::Min(Nearest,FVector::Dist2D(Old,S.Feet));
        if(Watch.Held() && Watch.Elapsed>.72) {
            UE_LOG(LogTemp,Display,TEXT("BeaconCheck grip %d at %.2f m %.2f m, t=%.2f"),Watch.Hand,
                Agent->GetActorLocation().X*.01,Agent->GetActorLocation().Y*.01,Watch.Time);
            Face({21.,-115.,0.});Press(Binding(TEXT("Use")));++Releases;
            if(!Check(!Watch.Held() && Watch.Grace>1.,TEXT("break grip while looking away")))return false;
        }
        return Check(Step<36. && !Caught(),TEXT("continuous movement outside the beam"));
    };
    auto Wait=[&](int Steps) {
        for(int i=0;i<Steps;++i)if(!Frame())return false;
        return true;
    };
    auto Walk=[&](double X,double Y,double Speed=461.) {
        const FVector Goal(X*100.,Y*100.,0.);
        for(int i=0;i<725;++i) {
            const auto Here=Agent->GetActorLocation();
            if(FVector::Dist2D(Here,Goal)<7.5)break;
            Move->MaxWalkSpeed=Speed;
            if(!Watch.Held())Agent->AddMovementInput((Goal-Here).GetSafeNormal2D(),1.f,true);
            if(!Frame())return false;
        }
        Move->StopMovementImmediately();
        if(!Wait(3))return false;
        if(!Check(FVector::Dist2D(Agent->GetActorLocation(),Goal)<9. && Move->IsMovingOnGround(),TEXT("on foot"))) {
            const FVector Origin=Agent->GetActorLocation();
            FHitResult Block;
            if (World->SweepSingleByChannel(Block,Origin,Origin+(Goal-Origin).GetSafeNormal2D()*155.,FQuat::Identity,
                ECC_Pawn,FCollisionShape::MakeCapsule(32,88),FCollisionQueryParams(NAME_None,false,Agent)))
                UE_LOG(LogTemp,Error,TEXT("BeaconCheck hit %s %s %s normal %s"),*GetNameSafe(Block.GetActor()),
                    *GetNameSafe(Block.GetComponent()),*Block.ImpactPoint.ToString(),*Block.ImpactNormal.ToString());
            UE_LOG(LogTemp,Error,TEXT("BeaconCheck goal %.2f %.2f after %.2f m"),X,Y,Walked);
            return false;
        }
        return true;
    };
    if(!Wait(35) || !Walk(-78.61,-1.93) || (!Transfer && !Tap(TEXT("Torch"))) ||
        !Tap(TEXT("CapeRadio")) || !Check(Watch.Heard && Agent->Carrying(),TEXT("distress call")) ||
        !Walk(-78.93,.14) || !Walk(-77.,.14) || !Walk(-74.,.14) || !Walk(-63.,.14) || !Walk(-52.,-3.81))return false;
    const int Marker=(Watch.LongBeat+3-Watch.Order)%3;
    if(!Walk(-42.,-6.) || !Walk(-41.94,-12.+6.*Marker) ||
        !Tap(FName(*FString::Printf(TEXT("CapeGrave%d"),Marker))) || !Check(Watch.Found,TEXT("matching signal")) ||
        !Walk(-40.,2.33) || !Walk(-36.4,6.3) || !Walk(-34.9,12.) || !Walk(-22.,18.) ||
        (!Transfer && (!Tap(TEXT("CapeClock")) || !Check(Watch.Bell>16. && !Watch.Ringing(),TEXT("wind then leave")))) ||
        !Walk(-13.,27.) || !Walk(-15.,38.41) || !Check(Covered>=12,TEXT("exposed side of wall")))return false;
    int Attempts=0;
    for (int I=0;I<800 && !Watch.Copied;++I) {
        if (!Watch.Held() && !Watch.Recording) {
            if (!Tap(TEXT("CapeRecord")))return false;
            ++Attempts;
        }
        if (!Frame())return false;
    }
    UE_LOG(LogTemp,Display,TEXT("BeaconCheck clock listeners=%d bypass=%d"),HeardWatch,int(Transfer));
    if(!Check(Transfer?HeardWatch==0:HeardWatch!=0,TEXT("mechanical clock hearing")))return false;
    UE_LOG(LogTemp,Display,TEXT("BeaconCheck well releases=%d takes=%d copied=%d t=%.2f"),Releases,Attempts,Watch.Copied,Watch.Time);
    if (!Check(Watch.Copied && Releases>0 && Attempts>0,TEXT("record after breaking a real grip")))return false;
    // Both anchors share the exposed strip beyond the well. Use the
    // sheltered approach and read the actual beam before crossing it.
    {
        if (!Walk(-10.54,37.42))return false;
        const double Before=Watch.Time;
        while(DABeacon::Wrap(105.73-Watch.Yaw)>-14. && Watch.Time-Before<22.)
            if (!Frame())return false;
    }
    if(!Walk(-5.,42.) || !Walk(15.,34.) || !Walk(24.,26.))return false;
    auto Tie=[&](int Id) {
        const FName Anchor=Id?TEXT("CapeEarth1"):TEXT("CapeEarth0");
        return Tap(Anchor) && Check(Watch.Decoy==Id,TEXT("attach")) &&
               Tap(Anchor) && Check(Watch.Decoy==-1 && Watch.Copied,TEXT("recover tape")) &&
               Tap(Anchor) && Check(Watch.Decoy==Id,TEXT("reattach"));
    };
    if(Transfer) {
        if(!Walk(36.,22.) || !Walk(37.,0.) || !Walk(36.,-19.) || !Walk(30.13,-22.14) ||
            !Tie(1) || !Walk(26.,-18.1) || !Walk(23.5,-12.))return false;
    } else {
        if(!Walk(30.97,16.24) || !Tie(0) || !Walk(30.,10.7) || !Walk(27.,4.))return false;
    }
    if(!Walk(21.62,-3.))return false;
    for(int i=0;i<300 && Watch.Trip<=0.;++i)if(!Frame())return false;
    if(!Check(Watch.Trip>0.,TEXT("diverted beam on copper")) || !Tap(TEXT("CapeBreak")) ||
        !Check(Watch.Off,TEXT("dark lighthouse")) || !Walk(21.,-11.) || !Walk(5.,-14.) ||
        !Walk(-15.,-19.) || !Walk(-18.,-29.) || !Walk(-26.4,-34.) || !Tap(TEXT("CapePump")) ||
        !Walk(-27.,-30.5) || !Walk(-30.74,-30.4) || !Walk(-30.76,Watch.Leak?-32.65:-35.35) ||
        !Tap(Watch.Leak?TEXT("CapeValve1"):TEXT("CapeValve0")) || !Wait(202) ||
        !Check(Watch.Full,TEXT("air supply")) || !Walk(-39.,-27.) || !Walk(-44.,-18.) ||
        !Walk(-52.,-12.44) || !Walk(-55.,-5.) || !Walk(-62.7,.14) || !Walk(-74.,.14) ||
        !Walk(-77.,.14) || !Walk(-79.,.14) || !Walk(-80.61,-.79) || !Tap(TEXT("CapeDive")) ||
        !Check(Watch.Done && Screen==Page::Play,TEXT("return to dive bag")))return false;
    UE_LOG(LogTemp,Display,TEXT("BeaconCheck %.2f m, %.2f s, grave %d, earth %d, leak %d, closest %.2f m, escaped %d, recording tries %d, wall %d ticks"),
        Walked,Watch.Time,Marker,int(Transfer),Watch.Leak,Nearest*.01,Releases,Attempts,Covered);
    return true;
}

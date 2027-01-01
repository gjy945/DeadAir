// Check the original meshes, visibility traces, two different net releases,
// both gravity changes, gas consumption and a real swim through the cave.
bool ADADesk::CheckDive(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto Check=[&](bool Ok,const TCHAR* Text) {
        if (!Ok)UE_LOG(LogTemp,Error,TEXT("DiveCheck %s at %s time %.2f gas %.2f Tiny %s giant %s"),
            Text,Agent?*Agent->GetActorLocation().ToString():TEXT("none"),Dive.Time,Dive.Breath,
            *DiverFish.ToString(),*DarkFish.ToString());
        return Ok;
    };
    if (!Check(Agent && !Hunter && RoomTone && !RoomTone->IsOneShot() && OceanSkin && DarkBody.IsValid() &&
        SpearBody.IsValid() && Agent->Carrying()==Transfer && CheckLook(GetWorld(),DAFilm::Slot::Bath),TEXT("kit and ocean")))return false;
    for(const auto& Pair:BayClips)if(!Check(IsValid(Pair.Value),*Pair.Key.ToString()))return false;
    for (const auto* Id:{TEXT("DiveBow"),TEXT("DiveWater"),TEXT("DiveFloor"),TEXT("DiveArch"),TEXT("DiveCab"),
        TEXT("DiveNet24"),TEXT("DiveChair"),TEXT("DiveBait"),TEXT("DiveFlash"),TEXT("DiveGrade"),TEXT("DiveFog")})
        if (!Check(Landmark(Id)!=nullptr,Id))return false;
    auto Here=[&](){return Agent->GetActorLocation()*.01;};
    auto Aim=[&](FVector Ray) {
        SetControlRotation(FRotator(-90.*Dive.Tilt(),0.,0.).UnrotateVector(Ray).Rotation());
        PlaceDiveEye();
    };
    auto Tap=[&](FName Key) {
        auto* Actor=Landmark(Key);
        if (!Check(Actor && !Actor->IsHidden(),*Key.ToString()))return false;
        FVector Center,Shell;
        Actor->GetActorBounds(false,Center,Shell);
        for(double X:{0.,-.36,.36,-.73,.73})for(double Y:{0.,.32,-.32,.69,-.69})
        for(double Z:{0.,.26,-.26,.68,-.68}) {
            const auto Ray=Center+Shell*FVector(X,Y,Z)-Agent->GetActorLocation();
            Aim(Ray);
            if (Agent->Aim()!=Actor)continue;
            Press(Binding(TEXT("Use")));
            Aim(FVector(0.,-1.,0.));
            return true;
        }
        UE_LOG(LogTemp,Error,TEXT("Dive target %s bounds %s +/- %s"),*Key.ToString(),*Center.ToString(),*Shell.ToString());
        return Check(false,*Key.ToString());
    };
    double Metres=0.,Nearest=100.,Jaw=100.;
    constexpr double Dt=.02;
    auto Frame=[&](FVector Direction,bool Boost=false) {
        const FVector Old=Here();
        Swim(Dt,Direction,Boost);
        Metres+=FVector::Dist(Here(),Old);
        Nearest=FMath::Min(Nearest,FVector::Dist(Here(),DiverFish));
        Jaw=FMath::Min(Jaw,FVector::Dist(Here(),DarkFish));
        return Check(!Caught(),TEXT("capture"));
    };
    auto Wait=[&](double Time) {
        for (int I=0;I<FMath::CeilToInt(Time/Dt);++I)if (!Frame(FVector::ZeroVector))return false;
        PlaceDiveEye();PoseDive();
        return true;
    };
    bool Repelled=false;
    auto Go=[&](FVector Dest,bool Boost=false,bool Surface=false) {
        for(int I=0;I<2200 && !Dive.Done;++I) {
            FVector Diff=Dest-Here();
            if (Surface)Diff.Z=0.;
            if (Diff.Size()<.112) {PlaceDiveEye();PoseDive();return true;}
            const FVector Bearing=DiverFish-Here();
            if (Transfer && !Repelled && Dive.CanStrike(Bearing.Size(),1.) && Bearing.Size()<4.5) {
                Aim(Bearing);
                if (!Check(DivePrompt(Agent->Aim())!=nullptr,TEXT("counter prompt")))return false;
                const double Reserve=Dive.Breath;
                Press(Binding(TEXT("Use")));
                if (!Check(!Dive.Loose && !Dive.Track && Dive.Echo>0. && Dive.Breath<Reserve,TEXT("counter clang")))return false;
                Repelled=true;
            }
            Aim(Diff);
            if (!Frame(Diff.GetSafeNormal(),Boost))return false;
        }
        return Check(Dive.Done,*FString::Printf(TEXT("could not reach %s"),*Dest.ToString()));
    };
    if (!Transfer && (!Go({0.,.35,10.28}) || !Tap(TEXT("Torch")) || !Agent->Carrying()))return false;
    if (!Go({0.,-.27,9.46}) || !Tap(TEXT("DiveReel")) || !Dive.Tied ||
        !Go({0.,0.,6.29}) || !Tap(Transfer?TEXT("DiveRight"):TEXT("DiveDoor")) || !Wait(1.81) ||
        !Check(Dive.Ready(),TEXT("chair falls after looking away")) || !Tap(TEXT("DiveGrip")) ||
        !Wait(2.5) || !Check(Dive.Swimming() && Here().Z<.55,TEXT("rope descent")))return false;
    if (Transfer) {
        if (!Tap(TEXT("DiveFoot")) || !Wait(2.5) || !Check(Dive.Tilt()==1.,TEXT("climb back")) ||
            !Tap(TEXT("DiveGrip")) || !Wait(2.5) || !Go({8.2,-4.81,0.},true,true) ||
            !Check(Dive.Track>0.,TEXT("loud surface strokes alert Tiny")) ||
            !Go({16.8,-9.86,0.},true,true) || !Tap(TEXT("DiveSpear")) ||
            !Check(Dive.Spear && Here().Z>1.4,TEXT("spear on dry ground")) || !Wait(4.6) ||
            !Check(Dive.Track==0.,TEXT("hunter lost the trail")) ||
            !Go({25.7,-6.3,0.},false,true) || !Go({31.1,2.5,-9.2}))return false;
    } else {
        if (!Go({31.86,2.,0.},false,true) || !Tap(TEXT("DiveGong")) ||
            !Check(Dive.Loose && Dive.Echo>0.,TEXT("ring and release")) || !Go({33.22,4.96,-8.8}))return false;
        auto CatchLine=[&]() {
            const auto Tie=DADive::Guide::At(1,Here().Z);
            const auto Ray=FVector(Tie.X,Tie.Y,Tie.Z)-Here();
            Aim(-Ray);
            if(!Check(!DiveCord(GetControlRotation().Vector()),TEXT("rope behind diver")))return false;
            Aim(Ray);
            const auto From=Here();
            Press(Binding(TEXT("Use")));Aim(FVector(0.,-1.,0.));PoseDive();
            const auto* Wrap=Landmark(TEXT("DiveLoop0"));
            return Check(Dive.Grip==1 && Wrap && !Wrap->IsHidden() && Here().Equals(From,.001),TEXT("catch wet rope"));
        };
        if(!CatchLine())return false;
        for(int I=0;I<240 && Here().Z> -14.;++I)if(!Frame(-FVector::UpVector,true))return false;
        if(!Check(Here().Z<= -14. && Dive.Grip==1,TEXT("descend on handline")))return false;
        const auto Hold=Here();
        if(!Wait(.6) || !Check(FVector::Dist(Hold,Here())<.001,TEXT("hold against eddy")))return false;
        const auto Face=GetControlRotation();
        Press(Binding(TEXT("Use")));
        if(!Check(!Dive.Grip && GetControlRotation().Equals(Face,.01),TEXT("free hands")) || !Wait(.43))return false;
        const auto Drift=FVector::Dist(Hold,Here());
        if(!Check(Drift>.02 && Drift<.65,TEXT("tide resumes on release")) || !CatchLine())return false;
        for(int I=0;I<260 && Dive.Grip;++I)if(!Frame(-FVector::UpVector))return false;
        if(!Check(!Dive.Grip && Here().Z< -20.51,TEXT("lower splice")))return false;
        UE_LOG(LogTemp,Display,TEXT("DiveCheck handline held=0.60 drift=%.3f depth=%.2f"),Drift,Here().Z);
    }
    if (!Go({33.36,6.41,-21.53}) || !Check(Repelled==Transfer,TEXT("hunter response")) || !Tap(TEXT("DiveWinch")) ||
        !Check(Dive.Clear && Dive.Loose!=Transfer && Dive.Breath<92.,TEXT("net and cylinder")) ||
        !Go({18.14,8.45,-39.27}) || !Tap(TEXT("DiveAir")) ||
        !Check(Dive.Charged && Dive.Breath>95.,TEXT("gas change")))return false;
    if (Transfer) {
        Press(Binding(TEXT("Switch")));
        if (!Check(Agent->Lit(),TEXT("lamp lit at air bank")) || !Wait(.26))return false;
        auto Occluded=[&]() {
            FHitResult Hit;
            if (!GetWorld()->LineTraceSingleByChannel(Hit,DarkFish*100.,Here()*100.,ECC_Visibility,
                FCollisionQueryParams(NAME_None,true,Agent)))return false;
            UE_LOG(LogTemp,Display,TEXT("Dive sight line interrupted by %s at %s"),
                Hit.GetActor()?*Hit.GetActor()->GetActorLabel():TEXT("rock"),*Hit.ImpactPoint.ToString());
            return true;
        };
        if (!Check(!Dive.Gleam && Occluded(),TEXT("bank shields the light")) ||
            !Go({14.71,11.2,-42.}))return false;
        // The patrol keeps moving while the map settles. On a late crossing
        // the keel can still mask the first metre beyond the cylinder bank.
        // Keep swimming clear with the torch on until the light is exposed.
        auto Exposed=[&]() {
            return Dive.Gleam>4.68 && !GetWorld()->LineTraceTestByChannel(DarkFish*100.,Here()*100.,ECC_Visibility,
                FCollisionQueryParams(NAME_None,true,Agent));
        };
        for (int I=0;I<160 && !Exposed();++I) {
            const FVector TowardOpenWater=FVector(15.47,14.96,-46.71)-Here();
            Aim(TowardOpenWater);
            if (!Frame(TowardOpenWater.GetSafeNormal()))return false;
        }
        if (!Check(Exposed(),TEXT("giant sees lamp in open water")))return false;
        Press(Binding(TEXT("Switch")));
        if (!Wait(.7) || !Check(!Agent->Lit() && Dive.Gleam>0.,TEXT("pursuit memory")))return false;
        // Leave at right angles. Going straight back to the hull here
        // crosses the last observed ray, even with the torch switched off.
        if (!Go({12.8,16.6,-46.6},true) || !Go({8.6,13.8,-48.8},true) ||
            !Go({8.12,10.8,-48.13}) || !Check(!Dive.Gleam,TEXT("lost the light")))return false;
    }
    if (!Go({8.28,7.36,-48.15}) || !Tap(TEXT("DiveAim")) || !Dive.Aiming)return false;
    if (!Transfer) {
        Aim({0.,0.,1.});
        Press(Binding(TEXT("Use")));
        if (!Check(!Dive.Set && !Dive.Aiming,TEXT("bad aim remains recoverable")) ||
            !Tap(TEXT("DiveAim")))return false;
    }
    Aim({.16,1.,-.28});
    Press(Binding(TEXT("Use")));
    if (!Check(Dive.Set,TEXT("throw lamp")) || !Wait(14.) ||
        !Check(Dive.Torn && !Dive.Set,TEXT("snare tears")) ||
        !Go({6.,10.,-48.8}) || !Go({2.1,9.2,-52.4}) || !Go({-5.,-.7,-58.4}) || !Go({-10.,-6.,-63.5}) ||
        !Go({-17.86,-6.,-64.1}) || !Check(Dive.Done && Screen==Page::Play,TEXT("through hollow")))return false;
    UE_LOG(LogTemp,Display,TEXT("DiveCheck %s %.2f m %.2f s closest Tiny %.2f m giant %.2f m reserve %.1f bar"),
        Transfer?TEXT("harpoon"):TEXT("bell"),Metres,Dive.Time,Nearest,Jaw,Dive.Breath*2.08);
    return true;
}

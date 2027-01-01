// Check the assembled UE geometry, not a second copy of the tile layout.
// Flood from the actual spawn with crawl headroom, then require a legal,
// standing pose with an unobstructed key trace for every target we press.
bool ADADesk::CheckDrain(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Cave)) return false;
    bool Valid=true;
    auto Check=[&](bool Ok,const TCHAR* Label) {
        if (!Ok) UE_LOG(LogTemp,Error,TEXT("DrainCheck failed: %s"),Label);
        Valid&=Ok;
    };
    Check(Hunter && Hunter->Ready(),TEXT("hound circuit"));
    TArray<AActor*> Sheets;
    UGameplayStatics::GetAllActorsWithTag(World,TEXT("DrainWake"),Sheets);
    Check(Sheets.Num()==6 && OceanSkin!=nullptr,TEXT("east channel wake"));
    for (auto* Sheet:Sheets) {
        const auto* Reach=Sheet->FindComponentByClass<UStaticMeshComponent>();
        Check(Reach && Reach->GetMaterial(0)==OceanSkin.Get(),TEXT("continuous wake material"));
    }
    Check(Vermin.Num()==DACulvert::Colony::Count && Lurker.IsValid(),TEXT("creatures"));
    for (const auto& Rat:Vermin)
        Check(Rat.IsValid() && Rat->GetNumBones()>=54 && Rat->GetBoneIndex(TEXT("Tail6_026"))>=0,TEXT("rat bones"));
    for (const auto& Cue:BayClips) Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (const auto* Id:{TEXT("DrainExit"),TEXT("DrainGrille"),TEXT("DrainKnockL"),TEXT("DrainKnockR"),TEXT("DrainLine"),
            TEXT("DrainFloat"),TEXT("DrainJam"),TEXT("DrainLever"),TEXT("DrainHandle"),TEXT("DrainWaterCut"),
            TEXT("DrainWaterLock"),TEXT("DrainTin"),TEXT("DrainJet0_0"),TEXT("DrainJet1_1"),TEXT("DrainJet2_2")})
        Check(Sewer(Id)!=nullptr,Id);
    if (!Valid)return false;
    Check(Sewer(TEXT("DrainJam"))->GetComponentsBoundingBox(true).Intersect(
              Sewer(TEXT("DrainLever"))->GetComponentsBoundingBox(true)),TEXT("wrench seated in wheel"));
    auto* Motion=Agent->GetCharacterMovement();
    const auto Start=Agent->GetActorLocation();
    const FCollisionQueryParams Ignore(NAME_None,false,Agent);
    auto Set=[&](FVector Centre) {
        Motion->StopMovementImmediately();
        Agent->SetActorLocation(Centre,false,nullptr,ETeleportType::TeleportPhysics);
        PreviousFeet=Centre;
    };
    TArray<FVector> Floor;
    auto Flood=[&]() {
        Set(Start);
        const auto Seen=ReachableFloor(World,Agent,false,true,true);
        FBox Bounds(ForceInit);
        Floor.Reset();
        for (const auto& Pt:Seen) {
            Bounds+=Pt;
            if (!World->OverlapBlockingTestByChannel(Pt+FVector(0,0,93),FQuat::Identity,ECC_Pawn,
                      FCollisionShape::MakeCapsule(33.f,90.f),Ignore)) Floor.Add(Pt);
        }
        UE_LOG(LogTemp,Display,TEXT("DrainCheck floor=%d standing=%d low=%s high=%s"),
            Seen.Num(),Floor.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Check(Seen.Num()>1400 && Seen.Num()<155000 && Bounds.Max.Y>9550. && Bounds.Min.X<-2050.,TEXT("reachable ledges"));
    };
    Flood();
    auto Touch=[&](FName Id,AActor* Torch=nullptr) {
        AActor* Device=Torch?Torch:Sewer(Id);
        FVector Where;FRotator Look;
        bool Hit=Device && (Torch || DrainPrompt(Device)) && CanReach(World,Device,Agent,Floor,&Where,&Look);
        if (Hit) {
            Set(Where);
            Agent->Eye->SetWorldLocationAndRotation(Where+FVector(0,0,70),Look);
            Hit=Agent->Aim()==Device;
            if (Hit) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Look+FRotator(0,138,0));
        }
        UE_LOG(LogTemp,Display,TEXT("DrainCheck ray %s hit=%d"),*Id.ToString(),Hit);
        Check(Hit,*Id.ToString());
    };
    if (!Transfer) {
        TArray<AActor*> Torches;
        UGameplayStatics::GetAllActorsWithTag(World,TEXT("Torch"),Torches);
        Check(!Agent->Carrying() && Torches.Num()==1,TEXT("torch available"));
        if (Torches.Num()==1) Touch(TEXT("Torch"),Torches[0]);
    }
    Check(Agent->Carrying(),TEXT("torch retained"));
    auto Step=[&](double Seconds) {
        for (int I=0;I<FMath::RoundToInt(Seconds*30.);++I) {
            if (Caught()) break;
            TickDrain(1.f/30);
        }
    };
    auto Walk=[&](FVector A,FVector B,bool Duck,bool Pass,const TCHAR* Label) {
        Set(A+FVector(0,0,92));
        Motion->SetMovementMode(MOVE_Walking);
        if (Duck) Agent->Crouch();
        bool Crouched=false;
        for (int I=0;I<420 && FVector::Dist2D(Agent->GetActorLocation(),B)>9.;++I) {
            Agent->AddMovementInput((B-A).GetSafeNormal2D(),1.,true);
            Motion->TickComponent(1.f/60,LEVELTICK_All,&Motion->PrimaryComponentTick);
            Crouched|=Agent->bIsCrouched;
        }
        Motion->StopMovementImmediately();
        const auto End=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        UE_LOG(LogTemp,Display,TEXT("DrainCheck %s end=%s crouched=%d"),Label,*End.ToString(),Crouched);
        Check((FVector::Dist(End,B)<24.)==Pass && Crouched==Duck,Label);
        Agent->UnCrouch();
        Motion->TickComponent(1.f/60,LEVELTICK_All,&Motion->PrimaryComponentTick);
        Check(!Agent->bIsCrouched,TEXT("stand on far side"));
    };
    // Unlike the isolated collision probes, these two trips do not reposition
    // the pawn between corners. Start at the real spawn, stop at the wheel,
    // then use that exact position for the way back after the diversion.
    // Timed threats are exercised separately below.
    struct Stop { double X,Y;bool Duck=false; };
    auto Follow=[&](std::initializer_list<Stop> Waypoints,const TCHAR* Label) {
        Motion->SetMovementMode(MOVE_Walking);
        double Distance=0.;
        for (auto Point:Waypoints) {
            if (Point.Duck) Agent->Crouch();else Agent->UnCrouch();
            const FVector Goal(Point.X,Point.Y,0.);
            const auto Origin=Agent->GetActorLocation();
            int Stalled=0;
            for (int I=0;I<1200 && Stalled<35;++I) {
                const auto Current=Agent->GetActorLocation();
                if (FVector::Dist2D(Current,Goal)<9.) break;
                Agent->AddMovementInput((Goal-Current).GetSafeNormal2D(),1.,true);
                Motion->TickComponent(1.f/60,LEVELTICK_All,&Motion->PrimaryComponentTick);
                const double Moved=FVector::Dist2D(Agent->GetActorLocation(),Current);
                Distance+=Moved;
                Stalled=Moved<.025?Stalled+1:0;
            }
            Motion->StopMovementImmediately();
            const auto Feet=Agent->GetActorLocation();
            if (FVector::Dist2D(Feet,Goal)>=9. || Agent->bIsCrouched!=Point.Duck || !Motion->IsMovingOnGround()) {
                UE_LOG(LogTemp,Error,TEXT("DrainCheck route %s blocked from %s to %s at %s crouched=%d"),
                       Label,*Origin.ToString(),*Goal.ToString(),*Feet.ToString(),Agent->bIsCrouched);
                return false;
            }
        }
        UE_LOG(LogTemp,Display,TEXT("DrainCheck route %s %.2f m"),Label,Distance*.01);
        return true;
    };
    const double Side=Drain.Dry;
    Touch(TEXT("DrainLine"));
    Set({98,460,94});
    Step(3.5);
    Check(Sewer(TEXT("DrainFloat"))->GetActorLocation().X*Side>558.,TEXT("test float direction"));
    Set({-1200*Side,1620,38});
    Step(1.);
    Check(Caught(),TEXT("wrong branch sweeps the player"));
    ResetDrain();
    for (const double X:{-1200.,1200.,0.,-2000.,2400.,400.}) {
        const double Y=X==0?3200.:X==-2000?4400.:X==2400?4800.:X==400?6400.:1600.;
        const FVector A(X,Y-276,-12),B(X,Y+276,-12);
        Walk(A,B,false,false,TEXT("blocked overhead"));
        Walk(A,B,true,true,TEXT("crawl under springing"));
    }
    Set({0,2400,82});
    Step(1.25);
    Check(Caught(),TEXT("nest contact"));
    ResetDrain();
    Touch(Transfer?TEXT("DrainKnockL"):TEXT("DrainKnockR"));
    Set({Side*1095,2040,93});
    Step(3.8);
    Check(!Caught() && Drain.Rats.Centre*Side>896.,TEXT("noise drew colony"));
    Set({0,2400,82});Step(.92);
    Check(!Caught() && FMath::Abs(Vermin[1]->GetComponentLocation().X)>800.,TEXT("cross after knock"));
    const auto GateSweep=[&]() {
        FHitResult Hit;
        const bool Blocked=World->SweepSingleByChannel(Hit,{-800,4275,93},{-800,4610,93},FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(33.f,88.f),Ignore);
        UE_LOG(LogTemp,Display,TEXT("DrainCheck gate hit=%s at=%s"),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
        return Blocked;
    };
    Check(GateSweep(),TEXT("grille physically blocks channel"));
    Walk({-800,4155,-12},{-800,4580,-12},false,false,TEXT("grille closed"));
    Set(Start);
    Check(Follow({{0,449},{0,800},{1200*Side,800},{1200*Side,1310},{1200*Side,1890,true},
                  {1200*Side,2400},{0,2400},{0,2910},{0,3490,true},{0,4000},{-2000,4000},
                  {-2000,4100},{-2000,4700,true},{-2000,5500},{-1555,5500}},
                 Transfer?TEXT("west to wheel"):TEXT("east to wheel")),TEXT("inbound route"));
    const auto WheelPose=Agent->GetActorLocation();
    Touch(TEXT("DrainLever"));Check(!Drain.Diverted,TEXT("spanner jam"));
    Touch(TEXT("DrainJam"));Check(Drain.Loose && Sewer(TEXT("DrainJam"))->IsHidden(),TEXT("remove obstruction"));
    Touch(TEXT("DrainLever"));
    Set({-1410,5504,94});Step(4.2);
    auto Surface=[&](FName Key) {
        return Sewer(Key)->GetComponentsBoundingBox(true).Max.Z;
    };
    Check(Drain.Shift==1. && Surface(TEXT("DrainWaterCut"))<0 &&
          Surface(TEXT("DrainWaterLock"))>60,TEXT("diversion"));
    Check(!GateSweep(),TEXT("gate retracts clear of head"));
    Walk({-800,4155,-12},{-800,4580,-12},false,true,TEXT("grille raised"));
    Set(WheelPose);
    Check(Follow({{-800,5500},{-800,4000},{2400,4000},{2400,4500},{2400,5100,true},{2400,5600}},
                 TEXT("wheel through raised grille")),TEXT("diverted channel"));
    if (Transfer) {
        Check(Follow({{2400,7150},{1470,7150},{400,7200}},TEXT("return valve")),TEXT("long branch"));
    } else {
        Check(Follow({{400,5600},{400,6110},{400,6700,true},{400,7200}},TEXT("low bypass")),TEXT("short branch"));
    }
    Check(Follow({{400,8730},{400,9470}},TEXT("boiler to ladder")),TEXT("outbound route"));
    Set({675,4100,94}); SetControlRotation({0,0,0});
    if (!Agent->Lit()) Press(Binding(TEXT("Switch")));
    Step(6.);
    Check(Caught() && Drain.Teeth.Mode==DACulvert::Glare::Closing,TEXT("glare pursuit"));
    ResetDrain();
    Set({675,4100,94});Step(2.);
    Check(Drain.Teeth.Warning(),TEXT("glare warning"));
    SetControlRotation({-49,0,0});
    Step(.6);Check(Drain.Teeth.Cover==0,TEXT("beam attracts even while looking down"));
    Press(Binding(TEXT("Switch")));Step(5.);
    Check(!Caught() && Drain.Teeth.Mode==DACulvert::Glare::Gone && !Lurker->IsVisible(),TEXT("dark and head down"));
    // Test the real trace and the audible route before the separate flash test.
    // Put the observer back behind masonry to leave the hunter with sound alone.
    if(!Transfer) {
        auto* Tin=Sewer(TEXT("DrainTin"));
        Check(Tin->GetActorEnableCollision(),TEXT("tin available on right ledge"));
        Touch(TEXT("DrainTin"));
        Check(!Tin->GetActorEnableCollision() && !DrainPrompt(Tin) && Drain.Tin.Released>=0.,
            TEXT("single push, no second use"));
        Set({-1440,5510,94});
        const auto Before=Tin->GetActorLocation();
        Step(.32);
        const auto Falling=Tin->GetActorLocation();
        Check(Falling.X<Before.X && Falling.Y>Before.Y,TEXT("slides off ledge"));
        bool Heard=false;
        double ApproachDistance=0.;
        for(int I=0;I<310;++I) {
            const auto Last=Hunter->GetActorLocation();
            Step(1./30.);
            if(Hunter->Investigating()) {
                Heard=true;
                ApproachDistance+=FVector::Dist2D(Last,Hunter->GetActorLocation());
            }
        }
        const auto Landed=Tin->GetActorLocation();
        Check(Heard && ApproachDistance>120. && !Hunter->Pursuing(),TEXT("hound investigates drifting can"));
        Check(!Caught() && Landed.Y>7238. && Landed.Y<7244. && Landed.Z<0.,TEXT("can at downstream bend"));
        UE_LOG(LogTemp,Display,TEXT("DrainCheck tin travel %.1f cm hound investigation %.1f cm"),
            Landed.Y-Before.Y,ApproachDistance);
    }
    auto Approach=[&](){
        Hunter->Portrait({2296,6500,0},{0,90,0});
        const FPrey Rear{{2296,6050,1},{2296,6050,161}};
        FPrey Front{{2296,7070,1},{2296,7070,161}};
        Front.Look=FVector(1,0,0);
        Check(!Hunter->Sees(Rear) && Hunter->Sees(Front),TEXT("hound sightline"));
        const FVector Initial=Hunter->GetActorLocation();
        for(int I=0;I<20;++I) Hunter->Advance(.025f,Front);
        const double Travel=FVector::Dist2D(Initial,Hunter->GetActorLocation());
        UE_LOG(LogTemp,Display,TEXT("DrainCheck pursuit %.2f cm"),Travel);
        Check(Hunter->Pursuing() && Travel>90. && Travel<257.,TEXT("chase on ledge"));
        Hunter->Hear({2400.,5320.,4.},4230.f);
        Check(Hunter->Pursuing() && !Hunter->Investigating(),TEXT("visible runner beats the can"));
        for (bool Lit:{true,false,true}) {
            Front.Look=(Hunter->GetActorLocation()+FVector(0,52,52)-Front.Eyes).GetSafeNormal();
            Front.Lamp=Lit;Hunter->Advance(.04f,Front);
        }
        Check(Hunter->Repelled(),TEXT("flash twice"));
        Hunter->BreakOff();
    };
    Approach();
    Set({428,7500,85});
    Step(8.);
    Check(Caught() && Drain.Heat>=.275,TEXT("steam exposure"));
    ResetDrain();
    Touch(TEXT("DrainHandle"));
    Set({1511,7098,93});Step(2.);
    Check(Drain.Bypass==1. && Sewer(TEXT("DrainJet2_2"))->IsHidden(),TEXT("vent shut"));
    Walk({400,7260,-12},{400,8870,0},false,true,TEXT("steam race"));
    Touch(TEXT("DrainExit"));
    Check(Drain.Finished && Screen==Page::Play,TEXT("exit ladder"));
    return Valid;
}

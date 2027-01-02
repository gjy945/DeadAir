// Independent walkable-space probe and actual remappable key presses. A
// continuous travel run uses different panes, cabinet and receiver from solo.
bool ADADesk::CheckOffice(bool Transfer) {
    using Stage4=DAOffice::Stage;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Hall))return false;
    bool Valid=true;
    auto Check=[&](bool Good,const TCHAR* Label) {
        if (!Good)UE_LOG(LogTemp,Error,TEXT("OfficeCheck failed: %s"),Label);
        Valid&=Good;
    };
    Check(Hunter && Hunter->Ready(),TEXT("duller"));
    Check(Transfer==Agent->Carrying() && !Agent->Lit(),TEXT("dark lamp on arrival"));
    for (const auto& Cue:BayClips)Check(IsValid(Cue.Value),*Cue.Key.ToString());
    for (const auto& Pair:LabInputs)Check(LabPart(Pair.Key)!=nullptr,*Pair.Key.ToString());
    if (!Valid)return false;
    const FVector Start=Agent->GetActorLocation();
    auto* Move=Agent->GetCharacterMovement();
    auto Set=[&](FVector At) {
        Move->StopMovementImmediately();Move->SetMovementMode(MOVE_Walking);
        Agent->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
    };
    auto Id=[](const TCHAR* Word,int I) {return FName(FString::Printf(TEXT("Lab%s%d"),Word,I));};
    TArray<FVector> Floor;
    auto Flood=[&](bool Rooms,bool Exit) {
        Set(Start);
        Floor=ReachableFloor(World,Agent);
        FBox Bounds(ForceInit);
        bool Darkroom=false,Sound=false;
        for (const auto& Pt:Floor) {
            Bounds+=Pt;
            Darkroom|=Pt.X>3930 && Pt.Y<-1130;
            Sound|=Pt.X>3980 && Pt.Y>900;
        }
        UE_LOG(LogTemp,Display,TEXT("OfficeCheck floor %d %s to %s"),Floor.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Check(Floor.Num()>12000 && Floor.Num()<46000 && (Bounds.Max.X>7880)==Exit,TEXT("turnstile"));
        Check(Darkroom==Rooms && Sound==Rooms,TEXT("darkroom and recording booth"));
    };
    auto Touch=[&](FName Key,AActor* Override=nullptr) {
        auto* Device=Override?Override:LabPart(Key);
        FVector At;
        FRotator Aim;
        bool Ok=Device && (Override || OfficePrompt(Device)) && CanReach(World,Device,Agent,Floor,&At,&Aim);
        if (Ok) {
            Set(At);
            Agent->Eye->SetWorldLocationAndRotation(At+FVector(0,0,70),Aim);
            Ok=Agent->Aim()==Device;
            if (Ok) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,145,0));
        }
        Check(Ok,*Key.ToString());
        UE_LOG(LogTemp,Display,TEXT("OfficeCheck ray %s %d stage %d"),*Key.ToString(),Ok,int(Lab.Step));
    };
    auto CrouchAim=[&](FVector At,FVector Point,DAOffice::Station Goal) {
        Set(At);Agent->Crouch();Move->Crouch();
        const auto Feet=Agent->GetActorLocation();
        const auto Eye=Feet+FVector(0,0,47);
        Agent->Eye->SetWorldLocationAndRotation(Eye,(Point-Eye).Rotation());
        const auto* Hit=Agent->Aim();
        UE_LOG(LogTemp,Display,TEXT("OfficeCheck crouch from %s at %s ended at %s"),*Eye.ToString(),*Point.ToString(),
            Hit && !Hit->Tags.IsEmpty()?*Hit->Tags[0].ToString():*GetNameSafe(Hit));
        Check(Agent->bIsCrouched && LabAction(Hit).At==Goal,TEXT("crouched trace"));
        Press(Binding(TEXT("Use")));
        Agent->UnCrouch();Move->UnCrouch();
    };
    auto Settle=[&](double Time) {
        for(int I=0;I<FMath::RoundToInt(60.*Time);++I)Lab.Advance(1./60.,{0,0});
        PoseOffice();
    };
    Flood(false,false);
    if (!Transfer) {
        TArray<AActor*> Items;
        UGameplayStatics::GetAllActorsWithTag(World,TEXT("Torch"),Items);
        Check(Items.Num()==1,TEXT("loose torch"));
        if (Items.Num()==1)Touch(TEXT("Torch"),Items[0]);
    }
    Check(Agent->Carrying() && Agent->Equipped() && !Agent->Lit(),TEXT("pickup or carry"));
    Touch(TEXT("LabCord"));
    Check(Lab.Step==Stage4::Windows,TEXT("cannot skip both dark windows"));
    int First=-1;
    for (int I=0;I<4;++I) {
        auto* Pane=LabPart(Id(TEXT("Pane"),I));
        const bool Dark=Lab.Black(I);
        Check(LabPart(Id(TEXT("Dark"),I)) && LabPart(Id(TEXT("Dark"),I))->IsHidden()!=Dark,TEXT("opaque pane matches seed"));
        if (Dark && First<0) {
            First=I;
            const auto Window=Pane->GetActorLocation();
            const auto Stand=FVector(Window.X,Window.Y-FMath::Sign(Window.Y)*585.,93);
            Set(Stand);
            const FVector Eye=Stand+FVector(0,0,70);
            Agent->Eye->SetWorldLocationAndRotation(Eye,(Window-Eye).Rotation());
            Check(!Agent->Aim(),TEXT("distant beam outside key range"));
            Agent->ToggleTorch();
            for (int J=0;J<50;++J)TickOffice(1.f/60);
            Agent->ToggleTorch();
            Check(Lab.Marked(I),TEXT("mark with beam"));
        } else Touch(Id(TEXT("Pane"),I));
        Check(Dark==Lab.Marked(I) && (Dark || Lab.Alarm>0.),TEXT("glare and safe panes"));
    }
    Touch(TEXT("LabCord"));
    Settle(1.5);
    Check(Lab.Step==Stage4::Exposure && Lab.Slat>=1.,TEXT("lowered venetians"));
    Touch(TEXT("LabGlass"));
    Check(Lab.Step==Stage4::Files && !LabPart(TEXT("LabPhoto"))->IsHidden(),TEXT("exposure"));
    Touch(Id(TEXT("File"),(Lab.File+1)%3));
    Check(Lab.Step==Stage4::Files && Lab.Alarm>0.,TEXT("empty cabinet"));
    Touch(Id(TEXT("File"),Lab.File));
    Check(Lab.Step==Stage4::Loading,TEXT("matching negative"));
    Touch(TEXT("LabTest"));
    Check(Lab.Broadcast>0.,TEXT("broadcast"));
    for (int I=0;I<4;++I) {
        Touch(Id(TEXT("Door"),I));Settle(.8);
        Check(Lab.Open[I] && Lab.Panel[I]==1.,TEXT("door opens after looking away"));
    }
    Flood(true,false);
    // Verify a hand on each side of the jamb and a body stopping the door.
    Touch(TEXT("LabPress0_1"));
    Check(!Lab.Open[0],TEXT("inside close"));
    Set({3190,-459,93});TickOffice(.1f);
    Check(Lab.Open[0] && Lab.Panel[0]==1.,TEXT("body reverses moving door"));
    Touch(TEXT("LabPress0_-1"));Settle(.8);
    Check(Lab.Panel[0]==0.,TEXT("outer switch"));
    Touch(TEXT("LabDoor0"));Settle(.8);
    Agent->ToggleTorch();Touch(TEXT("LabBag"));
    Check(!Lab.BagOpen,TEXT("protect plate from flashlight"));
    Agent->ToggleTorch();Touch(TEXT("LabBag"));
    CrouchAim({3109,-1031,93},{2997,-1031,49},DAOffice::Station::Slot);
    Check(Lab.Step==Stage4::Washing,TEXT("loaded underneath bench"));
    const FCollisionQueryParams Ignore(NAME_None,false,Agent);
    auto Cross=[&](double Half) {
        return !World->SweepTestByChannel({3610,-1520,Half+3},{4020,-1520,Half+3},FQuat::Identity,
            ECC_Pawn,FCollisionShape::MakeCapsule(33.f,Half),Ignore);
    };
    Check(!Cross(90) && Cross(50),TEXT("lit crawl before closing blind"));
    Touch(TEXT("LabShade"));Settle(1.1);
    Check(Cross(90) && Lab.Cover==1.,TEXT("standing shortcut"));
    // The floor flood alone can miss a snag on a frame or the edge of a
    // drawer. Cross both wings with one walking pawn and no corrections.
    Set(Start);
    Move->MaxWalkSpeed=317.f;
    const FVector2D Loop[]={{193,0},{794,20},{1034,20},{1034,-674},{1450,-674},{2200,-674},
        {2289,-182},{2790,-182},{3190,-254},{3190,-660},{3335,-1418},{3543,-1512},
        {4112,-1512},{4380,-1237},{4410,-750},{4410,-254},{3340,-166},{3190,167},
        {3190,779},{3264,1428},{3594,1434},{4127,1436},{4525,1123},{4410,779},
        {4410,252},{4668,0}};
    double Metres=0.;
    for (const auto& Stop:Loop) {
        const FVector Goal(Stop.X,Stop.Y,0);
        for (int Frame=0;Frame<400;++Frame) {
            const auto Before=Agent->GetActorLocation();
            if (FVector::Dist2D(Before,Goal)<8.)break;
            Agent->AddMovementInput((Goal-Before).GetSafeNormal2D(),1.,true);
            Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
            Metres+=FVector::Dist2D(Before,Agent->GetActorLocation())*.01;
        }
        Move->StopMovementImmediately();
        if (!Move->IsMovingOnGround() || FVector::Dist2D(Agent->GetActorLocation(),Goal)>=8.) {
            UE_LOG(LogTemp,Error,TEXT("OfficeCheck blocked %s at %s"),*Goal.ToString(),*Agent->GetActorLocation().ToString());
            return false;
        }
    }
    UE_LOG(LogTemp,Display,TEXT("OfficeCheck floor walk %.2f m through both wings"),Metres);
    Touch(TEXT("LabTray1"));Touch(TEXT("LabTray2"));
    Check(!Lab.Wash && Lab.Step==Stage4::Washing,TEXT("spoil only one sheet"));
    Touch(TEXT("LabTray1"));Touch(TEXT("LabTray0"));Touch(TEXT("LabTray2"));
    Check(Lab.Step==Stage4::Switchboard && !LabPart(TEXT("LabPrint"))->IsHidden(),TEXT("print on fixing line"));
    Set({4400,-1179,93});
    auto Ring=[&](int Which) {
        for (int I=0;I<3;++I) {
            auto* Lamp=LabPart(Id(TEXT("Ring"),I));
            Check(Lamp && !Lamp->IsHidden()==(I==Which),TEXT("ring lamp"));
        }
    };
    TickOffice(.01f);Ring(Lab.Line);
    auto Pulse=[&](int Frames,int Which) {
        for(int I=0;I<Frames;++I)TickOffice(1.f/60);
        Ring(Which);
    };
    Pulse(92,-1);Pulse(10,Lab.Crossed());Pulse(21,-1);Pulse(16,Lab.Crossed());
    Touch(Id(TEXT("Phone"),Lab.Crossed()));
    Check(Lab.Step==Stage4::Switchboard && Lab.OffHook(Lab.Crossed()) &&
        !OfficePrompt(LabPart(Id(TEXT("Phone"),Lab.Crossed()))),TEXT("off hook after feedback"));
    Ring(-1);Pulse(74,Lab.Line);
    UE_LOG(LogTemp,Display,TEXT("OfficeCheck two pulses on %d, disconnected %d, print line %d"),
        Lab.Crossed(),Lab.Disconnected,Lab.Line);
    Touch(Id(TEXT("Phone"),Lab.Line));
    Touch(TEXT("LabSpool"));Settle(1.);
    Touch(TEXT("LabSpool"));
    Check(Lab.Step==Stage4::Tape && !Lab.Playing,TEXT("premature pause"));
    Touch(TEXT("LabDrum0"));Settle(3.3);
    Check(Lab.Broken() && !LabPart(TEXT("LabCrash"))->IsHidden(),TEXT("glass cue"));
    Touch(TEXT("LabDrum1"));
    Touch(TEXT("LabLens"));
    Check(Lab.Step==Stage4::Align,TEXT("off axis"));
    CrouchAim({4664,1111,93},{4870,1204,138},DAOffice::Station::Lens);
    Check(Lab.Step==Stage4::Boarding,TEXT("match the two half circles"));
    if (!Valid)return false;
    // The charge needs both the forward cone and a visible unguarded back.
    Hunter->Portrait({2840,114,0},FRotator(0,0,0));
    FPrey Seen{{3800,114,0},{3800,114,161}};
    Seen.Look={-1,0,0};
    Check(!Hunter->Sees({{2600,114,0},{2600,114,160}}) && Hunter->Sees(Seen),TEXT("no eyes in back"));
    // The charge caps at 568 cm/s before applying the saved difficulty.
    // Compare against one simulated frame including only rounding tolerance.
    const auto* Shift=GetGameInstance<UDANightShift>();
    const double MaxStep=568.*(Shift?DACampaign::Pursuit(Shift->Campaign.Difficulty):1.f)/60.+.01;
    auto Pace=[&]() {
        const FVector Begin=Hunter->GetActorLocation();
        for (int I=0;I<36;++I) {
            const auto Old=Hunter->GetActorLocation();
            Hunter->Advance(1.f/60,Seen);
            Check(FVector::Dist2D(Old,Hunter->GetActorLocation())<=MaxStep,TEXT("no warp"));
        }
        return FVector::Dist2D(Hunter->GetActorLocation(),Begin);
    };
    const double Slow=Pace();
    Seen.Look={1,0,0};
    const double Rush=Pace();
    UE_LOG(LogTemp,Display,TEXT("OfficeCheck facing %.1f cm back %.1f cm"),Slow,Rush);
    Check(Hunter->Pursuing() && Slow>86. && Slow<141. && Rush>276.,TEXT("charge on exposed back"));
    Set({3800,114,93});
    for (int I=0;I<144 && !Caught();++I)TickOffice(1.f/60);
    Check(Caught(),TEXT("contact"));
    ResetOffice();
    Check(!Caught() && Lab.Step==Stage4::Boarding && !Lab.Playing,TEXT("keep pass on retry"));
    Touch(TEXT("LabReader"));Settle(1.5);
    Check(Lab.Gate==1. && Lab.Step==Stage4::Passage,TEXT("open airside"));
    Flood(true,true);
    // Use a real grounded movement component while the walk opposes the pawn.
    Set({4775,-85,93});Hunter->BreakOff();
    const auto Begin=Agent->GetActorLocation();
    int Frames=0,OnBelt=0;
    while (Screen==Page::Play && Lab.Step!=Stage4::End && Frames++<1600 && !Caught()) {
        const auto Where=Agent->GetActorLocation();
        if (DAOffice::OnWalk(Where.X,Where.Y))++OnBelt;
        Move->MaxWalkSpeed=407.f;
        Agent->AddMovementInput(FVector(1,0,0),1.,true);
        Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
        TickOffice(1.f/60);
    }
    const auto End=Agent->GetActorLocation();
    UE_LOG(LogTemp,Display,TEXT("OfficeCheck boarding %.2f m opposing belt %d frames endpoint %s"),(End.X-Begin.X)*.01,OnBelt,*End.ToString());
    Check(OnBelt>433 && OnBelt<540 && !Caught() && Lab.Step==Stage4::End && Screen==Page::Play,TEXT("walk to terminal"));
    return Valid;
}

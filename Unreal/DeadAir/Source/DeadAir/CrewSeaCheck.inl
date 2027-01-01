// Networked interaction probes use the actual camera ray and key binding.
// Only the walk between stations is skipped. Door movement, line of sight,
// the unobserved interval and the voyage run on their normal clocks.
if(InCourt) {
    const auto At=Me->GetActorLocation();
    auto Numbered=[](const TCHAR* Tag,int N){return FName(*FString::Printf(TEXT("%s%d"),Tag,N));};
    auto Face=[&](FVector Aim){
        const auto Gaze=(Aim-Me->Eye->GetComponentLocation()).Rotation();
        SetControlRotation(Gaze);Me->Eye->SetWorldRotation(Gaze);
    };
    auto SelectPane=[&](int N){
        Face({-2214.,600.*(N-1),1533.});
        if(CourtPane()!=N)return false;
        Press(Binding(TEXT("Use")));SetControlRotation(FRotator::ZeroRotator);return true;
    };
    if(VisitorTest) {
        if(!Guest && ProbePhase==2) {
            Place(Me,{605,2555,993},FRotator(0,90,0));
            Place(Other,{1200,1920,993});
            Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && (Guest?Other:Me)->Fallen && !(Guest?Me:Other)->Fallen &&
           (Guest || Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ward loss PASS"));Phase(4);
        }
        return;
    }
    if(Postcard) {
        if(!Guest && ProbePhase==2 && Yard.Changed) {
            if(!Reach(TEXT("YProbe"),Other))return Fail(TEXT("late easel"));
            Phase(3);
        }
        if(Guest && ProbePhase==2 && Yard.Printed && Yard.Changed && !Witness->IsHidden() &&
            TryAt(Landmark(TEXT("YProbe"))))Phase(3);
        if(Guest && ProbePhase==3 && ViewingCourt() && Since()>.42) {
            if(!SelectPane(Yard.Flip))return Fail(TEXT("late projection"));
            Phase(4);
        }
        if(ProbePhase==(Guest?4:3) && Yard.Solved && !ViewingCourt()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck late negative PASS"));Phase(5);
        }
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.55) {
        if(!Reach(TEXT("YCamera"),Me) || !Yard.Camera)return Fail(TEXT("take camera"));
        Place(Me,{-1000,-590,93});
        Place(Other,{-1641,-70,93},FRotator(0,180,0));
        Phase(3);
    }
    if(Guest && ProbePhase==2 && Yard.Camera && At.X< -1580. && FMath::Abs(At.Y)<100.) {
        Face({-2174,0,185});
        if(!CourtFrame())return Fail(TEXT("frame cloud bridge"));
        Press(Binding(TEXT("Use")));SetControlRotation(FRotator::ZeroRotator);Phase(3);
    }
    if(ProbePhase==3 && Yard.Image && Landmark(TEXT("YCamera"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck entry exposure PASS"));
        if(!Guest && (!Reach(TEXT("YLeaf0"),Me) || !Yard.Doors[0].Open))return Fail(TEXT("entry hinge"));
        Phase(4);
    }
    if(ProbePhase==4 && Yard.Doors[0].Angle>.8 && !Yard.Called) {
        auto* Source=Landmark(TEXT("YCallLight"));
        const auto* Light=Source?Source->FindComponentByClass<ULightComponent>():nullptr;
        const auto* Hook=Landmark(Numbered(TEXT("YHook"),Yard.Phone));
        if(!Light || !Light->IsVisible() || !Hook ||
            FMath::Abs(Hook->GetActorLocation().Y-Source->GetActorLocation().Y)>1.)
            return Fail(TEXT("unlit ringing telephone"));
    }
    if(!Guest && ProbePhase==4 && Yard.Doors[0].Angle>=1.) {
        if(!Reach(Numbered(TEXT("YHook"),(Yard.Phone+1)%3),Me) || Yard.Called ||
           !Reach(Numbered(TEXT("YHook"),Yard.Phone),Other))return Fail(TEXT("ringing booth"));
        Phase(5);
    }
    if(Guest && ProbePhase==4 && Yard.Doors[0].Angle>.9 && TryAt(Landmark(Numbered(TEXT("YHook"),Yard.Phone))))Phase(5);
    if(ProbePhase==5 && Yard.Called) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck switchboard call PASS"));
        if(!Guest && !Reach(TEXT("YClockLens"),Other))return Fail(TEXT("courtyard tripod"));
        Phase(6);
    }
    if(ProbePhase==6) {
        const auto* Source=Landmark(TEXT("YCallLight"));
        const auto* Light=Source?Source->FindComponentByClass<ULightComponent>():nullptr;
        if(!Light || Light->IsVisible())return Fail(TEXT("bell lamp stayed on"));
    }
    if(Guest && ProbePhase==6 && TryAt(Landmark(TEXT("YClockLens"))))Phase(7);
    if(Guest && ProbePhase==7 && ViewingCourt() && Yard.Zoom>=.97) {
        if(Me->Eye->FieldOfView>34. || Me->IsHidden())return Fail(TEXT("clock sight"));
        Press(Binding(TEXT("Use")));Phase(8);
    }
    if(!Guest && ProbePhase==6 && Partner->ViewingCourt()) {
        if(ViewingCourt() || Me->Eye->FieldOfView<82.)return Fail(TEXT("borrowed lens"));
        Phase(7);
    }
    if(!Guest && ProbePhase==7 && !Partner->ViewingCourt()) {
        Place(Me,{1850,-2679,993});
        const double Radians=Yard.Hour*UE_PI/6.;
        Face({2029.,-2679.+68*sin(Radians),1060.+68*cos(Radians)});
        if(CourtHour()!=Yard.Hour || Me->Aim()!=Landmark(TEXT("YDial")))return Fail(TEXT("dial focus"));
        Press(Binding(TEXT("Use")));Phase(8);
    }
    if(ProbePhase==8 && Yard.Timed && !ViewingCourt()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck garden clock PASS"));
        if(!Guest)Place(Other,{605,2555,993},FRotator(-3,-90,0));
        Phase(9);
    }
    if(Guest && ProbePhase==9 && At.Y>2300.)Face({600,2111,1110});
    if(ProbePhase==9 && (Guest?PaneVisitor.Alarm:Partner->PaneVisitor.Alarm))Phase(10);
    if(ProbePhase==10 && !Other->Fallen && !Me->Fallen &&
       (Guest?!PaneVisitor.Alarm && Since()>.32:PaneVisitor.Shy>1.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ward standoff PASS"));
        if(!Guest) {
            Place(Other,{1200,1980,993});
            if(!Reach(TEXT("YBlanket"),Me) || !Yard.Rolls)return Fail(TEXT("brake foot"));
        }
        Phase(11);
    }
    if(!Guest && ProbePhase==11 && Yard.Bed>.055 && Yard.Rolling()) {
        if(!Reach(TEXT("YBlanket"),Me) || Yard.Rolling())return Fail(TEXT("pedal lock"));
    }
    if(ProbePhase==11 && Yard.Bed>.052 && !Yard.Rolling()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck parking brake PASS x=%.2f"),Yard.BedX());
        Phase(71);
    }
    if(!Guest && ProbePhase==71 && Since()>1.05 && !Yard.Rolling()) {
        if(!Reach(TEXT("YBlanket"),Other))return Fail(TEXT("guest access to parked trolley"));
        Phase(72);
    }
    if(Guest && ProbePhase==71 && !Yard.Rolling() && At.Y>2245. && TryAt(Landmark(TEXT("YBlanket"))))Phase(72);
    if(ProbePhase==72 && Yard.Bed>.081 && Yard.Rolling()) {
        if(!Yard.Rolls)return Fail(TEXT("reversed after guest release"));
        if(FMath::Abs(Landmark(TEXT("YBlanket"))->GetActorLocation().X-Yard.BedX())>6.)return Fail(TEXT("bed shift"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck rolling cover PASS"));
        if(!Guest) {
            if(!Reach(TEXT("YLeaf1"),Me) || !Reach(TEXT("YFilmTray"),Me) || Yard.Printed)return Fail(TEXT("light leak"));
            // Watch and compare from the same spot. Relocating the guest a
            // second time as they press F races the incoming camera ray.
            if(!Reach(TEXT("YProbe"),Other))return Fail(TEXT("easel"));
        }
        Phase(12);
    }
    if(Guest && ProbePhase==12 && At.Z>1380. && FMath::Abs(At.Y)<200.)Face({-2214.,600.*(Yard.Flip-1),1533.});
    if(!Guest && ProbePhase==12 && Since()>1.) {
        int Mask=0;
        while(Mask<8 && ((Mask&1?3:0)^(Mask&2?7:0)^(Mask&4?6:0))!=Yard.Lights)++Mask;
        for(int I=0;I<3;++I)if((Mask>>I)&1)
            if(!Reach(Numbered(TEXT("YKnob"),I),Me))return Fail(TEXT("developing lights"));
        if(Yard.Lights || !Reach(TEXT("YFilmTray"),Me) || !Yard.Printed)return Fail(TEXT("develop negative"));
        Phase(13);
    }
    if(Guest && ProbePhase==12 && Yard.Printed)Phase(13);
    if(ProbePhase==13 && Yard.Dark>=1. && Since()>2.5) {
        if(Yard.Changed || !Witness->IsHidden())return Fail(TEXT("watched blind moved"));
        if(Guest)SetControlRotation(FRotator::ZeroRotator);
        Phase(14);
    }
    if(ProbePhase==14 && Yard.Changed && !Witness->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck unwatched blind PASS"));
        Phase(15);
    }
    if(Guest && ProbePhase==15 && TryAt(Landmark(TEXT("YProbe"))))Phase(16);
    if(Guest && ProbePhase==16 && Yard.Mode==DACourt::View::Compare && Since()>.36) {
        if(!SelectPane((Yard.Flip+1)%3))return Fail(TEXT("comparison angle"));
        Phase(17);
    }
    if(Guest && ProbePhase==17 && Since()>.46) {
        if(Yard.Solved || !ViewingCourt() || !SelectPane(Yard.Flip))return Fail(TEXT("matching blind"));
        Phase(18);
    }
    if(ProbePhase==(Guest?18:15) && Yard.Solved && !ViewingCourt() && Yard.Reveal>=.82) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck old negative PASS"));Phase(19);
    }
    if(!Guest && ProbePhase==19 && Since()>.6) {
        if(!Reach(TEXT("YSeaWindow"),Me) || !Yard.Done)return Fail(TEXT("sea exit"));
        Phase(20);
    }
    return;
}
if(InStrand) {
    const bool LateSailor=Shipmates && FParse::Param(FCommandLine::Get(),TEXT("DALateSailor"));
    const bool Driver=Guest && !LateSailor;
    auto Paddle=[&](const TCHAR* Name,bool Down){
        const auto Key=Binding(Name);
        if(IsInputKeyDown(Key)!=Down)MoveKey(Key,Down?IE_Pressed:IE_Released);
    };
    if(LateSailor && ProbePhase==2 && Strand.Pilot())Phase(14);
    if(!Guest && ProbePhase==2 && Since()>.55) {
        if(Turtle) {
            if(!Reach(Strand.Loaded?TEXT("SurfCleat0"):TEXT("SurfCleat1"),Me) || Strand.Rescue ||
               !Reach(Strand.Loaded?TEXT("SurfCleat1"):TEXT("SurfCleat0"),Other))return Fail(TEXT("taut net"));
        } else if(!Reach(TEXT("SurfMirror"),Me) || !Strand.Lens ||
                  !Reach(TEXT("SurfGlass"),Other))return Fail(TEXT("tripod pickup"));
        Phase(3);
    }
    if(Driver && ProbePhase==2) {
        // ClientSetLocation puts the test hand above sloping sand. Allow
        // that one placement to settle before sending the single use ray.
        if(Turtle && Since()>1.42 && TryAt(Landmark(Strand.Loaded?TEXT("SurfCleat1"):TEXT("SurfCleat0"))))Phase(3);
        else if(!Turtle && Strand.Lens && TryAt(Landmark(TEXT("SurfGlass"))))Phase(3);
    }
    if(!Turtle) {
        if(Driver && ProbePhase==3 && Strand.Aiming() && Since()>.45) {
            SetControlRotation(FRotator(1,40,0));Press(Binding(TEXT("Use")));Phase(4);
        }
        if(Driver && ProbePhase==4 && Since()>.42) {
            if(!Sighted() || Strand.Contact || Me->Eye->FieldOfView>38.)return Fail(TEXT("mirror miss"));
            SetControlRotation(FRotator(6.15,68.,0.));Press(Binding(TEXT("Use")));
            SetControlRotation(FRotator::ZeroRotator);Phase(5);
        }
        if(!Guest && ProbePhase==3 && Partner->Strand.Aiming()) {
            if(Sighted() || Me->Eye->FieldOfView<82.)return Fail(TEXT("shared mirror zoom"));
            Phase(5);
        }
    } else {
        if(ProbePhase==3 && Strand.Rescue) {
            if(Strand.Contact)return Fail(TEXT("radio bypass"));
            if(!Guest && !Reach(TEXT("SurfBrake-1"),Me))return Fail(TEXT("hoist handwheel"));
            Phase(4);
        }
        if(ProbePhase==4 && Strand.Raise>=1.) {
            if(!Landmark(TEXT("SurfLift"))->GetActorEnableCollision())return Fail(TEXT("tide bridge"));
            if(!Guest && !Reach(TEXT("SurfRadio"),Me))return Fail(TEXT("radio station"));
            Phase(5);
        }
    }
    if(ProbePhase==5 && Strand.Contact && !Strand.Aiming()) {
        if(Turtle){UE_LOG(LogTemp,Display,TEXT("CrewCheck turtle radio PASS"));}
        else {UE_LOG(LogTemp,Display,TEXT("CrewCheck mirror reply PASS"));}
        if(!Guest && (!Reach(TEXT("SurfCapstan"),Me) || !Strand.Spinning))return Fail(TEXT("rope drum"));
        Phase(6);
    }
    if(!Guest && ProbePhase==6 && Strand.Matched() && Since()>.32) {
        if(!TryAt(Landmark(TEXT("SurfCapstan"))) || !Strand.Cast)return Fail(TEXT("drum stop"));
        Phase(7);
    }
    if(ProbePhase==(Guest?6:7) && Strand.Cast && Strand.Slip>=1.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck brake needle=%.6f mark=%.0f phase=%.7f spinning=%d"),
            Strand.Needle,Strand.Mark,Strand.Tension,int(Strand.Spinning));
        if(Strand.Spinning || !Strand.Matched())return Fail(TEXT("drum lock"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck capstan stop PASS"));
        if(!Guest) {
            if(!Reach(TEXT("SurfHorn"),Me) || Strand.Pilot())return Fail(TEXT("left passenger behind"));
            Place(Me,{7770,194,184});
            Place(Other,{7762,356,184});
        }
        Phase(8);
    }
    if(Driver && ProbePhase==8 && Me->GetActorLocation().X>7600 && Since()>.38 &&
       TryAt(Landmark(TEXT("SurfHorn"))))Phase(9);
    if(ProbePhase==(Guest?9:8) && Strand.Pilot() && Cockpit>=1. && Me->OnSkiff && Other->OnSkiff) {
        if(AtHelm!=Driver || Me->Aisle.Equals(Other->Aisle,10.) ||
           Me->GetCharacterMovement()->IsComponentTickEnabled() || Other->GetCharacterMovement()->IsComponentTickEnabled() ||
           !Landmark(TEXT("SurfPainter"))->IsHidden())return Fail(TEXT("boat seats"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck pier assembly PASS"));
        if(!Guest)Press(Binding(TEXT("Use")));
        Phase(10);
    }
    if(ProbePhase==10 && Feedback.Contains(TEXT("白塔在你"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck passenger bearing PASS"));
        // Fix just the sea phase for the rescue run. No changes to the
        // actual steering, boat positions, time step or network conditions.
        if(Turtle && !Guest)Strand.Offset=10.-Strand.Time;
        if(Driver)Paddle(TEXT("Forward"),true);
        Phase(11);
    }
    if(ProbePhase==11 && Strand.Y>11.) {
        const auto* Oar=Landmark(TEXT("SurfPort"));
        const auto* Mate=Landmark(TEXT("SurfStarboard"));
        if(!Oar || !Mate || Oar->GetActorQuat().AngularDistance(Mate->GetActorQuat())<.72 ||
           FMath::Abs((Oar->GetActorLocation()-Mate->GetActorLocation()).Size()-137.992)>.06)
            return Fail(TEXT("oar pivots"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck under sail PASS"));
        if(Driver && Shipmates)Paddle(TEXT("Forward"),false);
        Phase(Turtle?12:14);
    }
    if(Shipmates) {
        if(ProbePhase==14 && Strand.Pilot() && FMath::Abs(Strand.Speed)<.18) {
            TArray<FVector> Positions;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(!It->OnSkiff || It->GetCharacterMovement()->IsComponentTickEnabled())return;
                const FVector Bench=FRotator(0,Strand.Heading,0).UnrotateVector(It->GetActorLocation()-
                    FVector(Strand.X*100.,Strand.Y*100.,Strand.Level()*100.));
                if(!Bench.Equals(It->Aisle,3.))return;
                for(auto Pos:Positions)if((Pos-Bench).Size()<62.)return Fail(TEXT("seat overlap"));
                Positions.Add(Bench);
            }
            if(Positions.Num()!=4)return;
            if(AtHelm!=Driver)return Fail(TEXT("late pilot"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck all benches PASS"));Phase(15);
        }
        if(ProbePhase==15 && !Guest && AtHelm) {
            if(Skipper.Get()!=this || Since()>23.)return Fail(TEXT("helm timeout"));
            Paddle(TEXT("Forward"),true);Phase(16);
        }
        if(ProbePhase==(Guest?15:16) && Strand.Speed>1.8 && Strand.Y>18.) {
            if(AtHelm==Guest)return Fail(TEXT("helm owner"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pilot recovery PASS"));Phase(17);
        }
        return;
    }
    // Sail the complete route on the server using only the guest's bound
    // keys. The navigator never writes a transform or moves the pier.
    if(ProbePhase==12 && Turtle) {
        if(!Guest && Strand.CanPush())Press(Binding(TEXT("Use")));
        if(Strand.Scull>1. && Strand.Shelf()>.06) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck passenger stroke PASS x=%.2f y=%.2f tide=%.2f remaining=%.2f"),
                Strand.X,Strand.Y,Strand.Level(),Strand.Scull);
            Phase(14);
        }
        if(Strand.Y>120.)return Fail(TEXT("missed low water"));
    }
    if((ProbePhase==12 || ProbePhase==14) && Driver) {
        static int Leg=0;
        double Gas=0.,Helm=0.;
        DAStrandTrial::Drive(Strand,Leg,Gas,Helm,Turtle);
        Paddle(TEXT("Forward"),Gas>0.);
        Paddle(TEXT("Right"),Helm>.16);
        Paddle(TEXT("Left"),Helm<-.16);
    }
    if(ProbePhase==14 && Strand.AtPier()) {
        if(!Guest && (Strand.Distance<290. || Strand.Strikes))return Fail(TEXT("reef collision"));
        if(Guest) {UE_LOG(LogTemp,Display,TEXT("CrewCheck reef channel PASS"));}
        else {UE_LOG(LogTemp,Display,TEXT("CrewCheck reef channel PASS sailed=%.1f"),Strand.Distance);}
        Phase(15);
    }
    if(ProbePhase==15 && !Guest && Since()>.65) {
        if(Strand.AtPier())Press(Binding(TEXT("Use")));
        Phase(16);
    }
    return;
}

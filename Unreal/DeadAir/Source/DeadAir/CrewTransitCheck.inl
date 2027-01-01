// The editor probes move the players between fixtures, then operate each
// one by normal input. The bus, crossing, colony and gaze run in real time.
if(InCity) {
    const bool Refuge=FParse::Param(FCommandLine::Get(),TEXT("DACrewRefuge"));
    if(Crosswalk) {
        if(ProbePhase==2 && !Guest) {
            for(int Lane=0;Lane<4;++Lane) {
                const double Y=DACity::Car::Y(Lane,City.Clock);
                if(FMath::Abs(Y)>1800.)continue;
                Place(Me,{DACity::Car::Lanes[Lane],Y,93});Phase(3);break;
            }
        }
        if((Guest?ProbePhase==2:ProbePhase==3) &&
            (Guest?Other->Fallen && !Me->Fallen:Me->Fallen && !Other->Fallen && Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck car impact PASS"));
            if(!Guest && !Reach(TEXT("CityABell"),Other))return Fail(TEXT("survivor bell"));
            Phase(4);
        }
        if(Guest && ProbePhase==4 && Since()>.38 && TryAt(StopPart(TEXT("CityABell"))))Phase(5);
        if(ProbePhase==(Guest?5:4) && City.Ticket && City.FirstDoor==1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survivor ticket PASS"));Phase(6);
        }
        return;
    }
    using Trip=DACity::Journey;
    if(Busload && (LatePassenger || ProbePhase>=9)) {
        if(City.Phase==Trip::Riding) {
            if(!LatePassenger && ProbePhase==9) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck bus departed PASS"));Phase(10);
            }
            if(Guest && !LatePassenger && !City.Requested && City.BesideLight() && ProbePhase!=11 && ProbePhase!=23) {
                Press(Binding(TEXT("Use")));Phase(ProbePhase>=20?23:11);
            }
            const FVector Deck(2160,StopPart(TEXT("CityRideDeck"))->GetActorLocation().Y,0);
            TArray<FVector,TInlineAllocator<4>> Riders;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(!It->OnShuttle || It->Aisle.Z<=0.)return;
                if(It->GetCharacterMovement()->IsComponentTickEnabled() ||
                   FVector::Dist(It->GetActorLocation(),Deck+It->Aisle)>.2)
                    return Fail(TEXT("late passenger drifting"));
                for(const FVector& OtherSpot:Riders)
                    if(FVector::Dist2D(OtherSpot,It->Aisle)<77.)return Fail(TEXT("late passenger overlap"));
                Riders.Add(It->Aisle);
            }
            if(Riders.Num()==4 && ProbePhase<20) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck four passengers PASS"));
                Phase(ProbePhase==11?23:20);
            }
        }
        if(City.Phase==Trip::Docked && City.Door==1. && ProbePhase>=20 && ProbePhase<24) {
            int Count=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(It->OnShuttle || !It->GetCharacterMovement()->IsComponentTickEnabled() ||
                   FMath::Abs(It->GetActorLocation().Y-City.Destination-It->Aisle.Y)>4.)
                    return Fail(TEXT("passenger left on bus"));
                ++Count;
            }
            if(Count!=4 || !Me->GetCharacterMovement()->IsMovingOnGround())
                return Fail(TEXT("missing passenger at terminus"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four alight PASS"));Phase(24);
        }
        return;
    }
    auto CityButton=[&](int I){return FName(*FString::Printf(TEXT("CityPunch%d"),I));};
    auto Part=[&](FName Id){return StopPart(Id);};
    if(Me->Fallen || Other->Fallen)return Fail(TEXT("unexpected traffic loss"));
    if(Refuge && (ProbePhase==4 || ProbePhase==70 || ProbePhase==71) && City.Stamped && City.FirstDoor==1.) {
        const FName Switch(TEXT("CityRequest0"));
        if(ProbePhase==4) {
            if(!Guest) {
                if(!Reach(Switch,Other))return Fail(TEXT("refuge call box"));
                Phase(70);
            } else if(TryAt(Part(Switch)))Phase(70);
            return;
        }
        if(ProbePhase==70) {
            if(!City.Safe())return;
            for(int I=0;I<4;++I) {
                const auto* Vehicle=Part(*FString::Printf(TEXT("CityCar%d"),I));
                if(!Vehicle || FMath::Abs(Vehicle->GetActorLocation().Y-City.StopY(I))>.5)
                    return Fail(TEXT("mismatched stop lines"));
            }
            UE_LOG(LogTemp,Display,TEXT("CrewCheck signal stop PASS"));Phase(71);
        }
        if(!Guest && Since()<.65)return;
    }
    if(!Guest) {
        if(ProbePhase==2) {
            if(!Reach(TEXT("CityABell"),Me) || !City.Ticket || !Reach(TEXT("CityMap"),Other))
                return Fail(TEXT("bus ticket"));
            Phase(3);
        }
        if(ProbePhase==3 && City.Studied) {
            if(!Reach(CityButton((City.Stop()+1)%3),Me) || City.Stamped ||
               !Reach(CityButton(City.Stop()),Other))return Fail(TEXT("reject wrong punch"));
            Phase(4);
        }
        if(ProbePhase==(Refuge?71:4) && City.Stamped && City.FirstDoor==1.) {
            if(!Reach(TEXT("CityReader"),Me) || !City.Board)return Fail(TEXT("reader"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared ticket PASS"));
            Place(Me,{2160,-370,131});Phase(5);
        }
        if(ProbePhase==5 && City.Door==1. && OnShuttleDeck(Me)) {
            if(!TryAt(Part(TEXT("CityRideBell"))) || City.Inside() ||
                !Feedback.Contains(TEXT("没上车")))return Fail(TEXT("leave no passenger behind"));
            Phase(6);
        }
        if(ProbePhase==6 && Since()>.42) {
            Place(Other,{2160,-554,130});Phase(7);
        }
        if(ProbePhase==7 && OnShuttleDeck(Other) && Since()>.45) {
            if(Busload && !FPaths::FileExists(Private/TEXT("passengers-ready")))return;
            if(!TryAt(Part(TEXT("CityRideBell"))) || !City.Inside())return Fail(TEXT("ring from aisle"));
            Phase(8);
        }
    } else {
        if(ProbePhase==2 && City.Ticket && TryAt(Part(TEXT("CityMap"))))Phase(3);
        if(ProbePhase==3 && City.Studied && TryAt(Part(CityButton(City.Stop()))))Phase(4);
        if(ProbePhase==(Refuge?71:4) && City.Board && City.Stamped && City.FirstDoor==1. &&
           !Part(TEXT("CityValid"))->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared ticket PASS"));Phase(5);
        }
        if(ProbePhase==5 && City.Door==1. && Feedback.Contains(TEXT("没上车")))Phase(8);
    }
    if(ProbePhase==8 && City.Phase==Trip::Closing && Me->OnShuttle && Other->OnShuttle) {
        if(FMath::Abs(Me->Aisle.Y-Other->Aisle.Y)<110.)return Fail(TEXT("overlapping aisle positions"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck all aboard PASS"));Phase(9);
    }
    if((ProbePhase==9 || ProbePhase==10) && City.Phase==Trip::Riding) {
        const FVector Deck=Part(TEXT("CityRideDeck"))->GetActorLocation();
        for(auto* Rider:{Me,Other}) {
            if(!Rider->OnShuttle || Rider->GetCharacterMovement()->IsComponentTickEnabled() ||
                FVector::Dist(Rider->GetActorLocation(),FVector(2160,Deck.Y,0)+Rider->Aisle)>.17)
                return Fail(TEXT("deck passenger drift"));
        }
        if(ProbePhase==9 && City.Ride>1.) {
            if(!Guest) {
                Press(Binding(TEXT("Use")));
                if(City.Requested)return Fail(TEXT("early request accepted"));
            }
            Phase(10);
        }
        if(Guest && !LateBell && ProbePhase==10 && City.BesideLight() && !City.Requested) {
            SetControlRotation(FRotator(30,0,0));
            Press(Binding(TEXT("Use")));Phase(11);
        }
    }
    if((ProbePhase==10 || ProbePhase==11) && City.Ride>15. && City.Phase==Trip::Riding) {
        if(City.Requested==LateBell || Part(TEXT("CityRideLit"))->IsHidden()!=LateBell)
            return Fail(TEXT("request indicator"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck riding together PASS"));Phase(12);
    }
    if(ProbePhase==12 && LateBell && City.Late() && Since()>2.65) {
        if(City.Door!=0. || !Me->OnShuttle || !Other->OnShuttle)return Fail(TEXT("unrequested stop opened"));
        if(Guest)Press(Binding(TEXT("Use")));
        Phase(13);
    }
    if(ProbePhase==(LateBell?13:12) && City.Phase==Trip::Docked && City.Door==1.) {
        if(Me->OnShuttle || Other->OnShuttle || !Me->GetCharacterMovement()->IsMovingOnGround() ||
            FMath::Abs(Me->GetActorLocation().Y-City.Destination-Me->Aisle.Y)>3.)
            return Fail(TEXT("release at platform"));
        if(LateBell) {UE_LOG(LogTemp,Display,TEXT("CrewCheck emergency release PASS"));}
        else {UE_LOG(LogTemp,Display,TEXT("CrewCheck shared stop PASS"));}
        Phase(14);
    }
    if(!Guest) {
        if(ProbePhase==14 && Since()>.6) {
            if(!Reach(TEXT("CityCover"),Me) || City.Opened || !Reach(TEXT("CityVent"),Other))
                return Fail(TEXT("pressure lock"));
            Phase(15);
        }
        if(ProbePhase==15 && City.Outlet) {
            if(!Reach(TEXT("CityPump"),Me) || !City.Running || !Reach(TEXT("CityPump"),Other))
                return Fail(TEXT("start pressure pump"));
            Phase(16);
        }
        if(ProbePhase==16 && City.Equalized && !City.Running) {
            if(!City.OnMark() || !Reach(TEXT("CityCover"),Me) || !City.Opened)
                return Fail(TEXT("manhole release"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pressure release PASS"));Phase(17);
        }
        if(ProbePhase==17 && City.Cover==1.) {
            if(!Reach(TEXT("CityLadder"),Other))return Fail(TEXT("reach drain ladder"));Phase(18);
        }
    } else {
        if(ProbePhase==14 && TryAt(Part(TEXT("CityVent"))))Phase(15);
        if(ProbePhase==15 && City.Outlet && City.Running && FMath::Abs(City.Level-City.Band())<.018 &&
           TryAt(Part(TEXT("CityPump"))))Phase(16);
        if(ProbePhase==16 && City.Equalized && City.Opened && City.Cover>.1 && City.Cover<1.) {
            if(!City.OnMark() || FMath::Abs(Part(TEXT("CityGaugeHand"))->GetActorLocation().Z-
               Part(TEXT("CityGaugeBand"))->GetActorLocation().Z)>8.)return Fail(TEXT("gauge mismatch"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pressure release PASS"));Phase(17);
        }
        if(ProbePhase==17 && City.Cover==1. && Part(TEXT("CityCover"))->GetActorLocation().X>5553. &&
           TryAt(Part(TEXT("CityLadder")))) {
            Phase(19);
        }
    }
    return;
}

if(InDrain) {
    using Glare=DACulvert::Glare;
    const bool Outfall=FParse::Param(FCommandLine::Get(),TEXT("DACrewOutfall"));
    if(Backwash) {
        static bool WasSwept=false;
        if(ProbePhase==2 && WasSwept) {
            if(Me->Fallen || Other->Fallen || Drain.Drift>=0. || Drain.Diverted || Drain.Heat>0.)
                return Fail(TEXT("culvert respawn"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck culvert restart PASS"));Phase(8);
        }
        if(!Guest && ProbePhase==2) {
            // Identical levels of the same fork. Only one arm is flooded.
            Place(Me,{-1200.*Drain.Dry,1120,82});
            Place(Other,{1200.*Drain.Dry,1120,82});Phase(3);
        }
        if((Guest?ProbePhase==2:ProbePhase==3) &&
            (Guest?Other->Fallen && !Me->Fallen:Me->Fallen && !Other->Fallen && Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck one washed away PASS"));
            WasSwept=true;Phase(4);
        }
        if(!Guest && ProbePhase==4 && Since()>.91) {
            Place(Other,{-1200.*Drain.Dry,1100,82});Phase(5);
        }
        return;
    }
    if(Me->Fallen || Other->Fallen)return Fail(TEXT("culvert injury"));
    if(ProbePhase==2) {
        if(Me->Wear&8)Press(Binding(TEXT("Switch")));
        if(!Guest && !Reach(TEXT("DrainLine"),Other))return Fail(TEXT("float string"));
        Phase(3);
    }
    if(Guest && ProbePhase==3 && Since()>.41 && TryAt(Sewer(TEXT("DrainLine"))))Phase(4);
    if(ProbePhase==(Guest?4:3) && Drain.Drift>1.2 &&
        Sewer(TEXT("DrainFloat"))->GetActorLocation().X*Drain.Dry>160.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared float PASS dry=%d"),Drain.Dry);
        if(!Guest) {
            if(!Reach(Drain.Dry<0?TEXT("DrainKnockL"):TEXT("DrainKnockR"),Me))return Fail(TEXT("rat knock"));
            Place(Me,{0,544,94});
        }
        Phase(5);
    }
    if(ProbePhase==5 && Drain.Rats.Centre*Drain.Dry>919. &&
       Vermin[4]->GetComponentLocation().X*Drain.Dry>876.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck rat diversion PASS"));
        if(!Guest && !Reach(TEXT("DrainJam"),Other))return Fail(TEXT("wrench handoff"));
        Phase(6);
    }
    if(Guest && ProbePhase==6 && TryAt(Sewer(TEXT("DrainJam"))))Phase(7);
    if(!Guest && ProbePhase==6 && Drain.Loose) {
        if(!Reach(TEXT("DrainLever"),Me) || !Drain.Diverted)return Fail(TEXT("turn unlocked wheel"));
        Phase(7);
    }
    if(ProbePhase==7 && Drain.Shift>.25 && Drain.Shift<.97 && Drain.Clearance>0. &&
       Sewer(TEXT("DrainJam"))->IsHidden() && !Sewer(TEXT("DrainJam"))->GetActorEnableCollision())Phase(8);
    if(ProbePhase==8 && Drain.Shift==1. && Sewer(TEXT("DrainGrille"))->GetActorLocation().Z>235. &&
       Sewer(TEXT("DrainWaterCut"))->GetActorLocation().Z< -50. &&
       Sewer(TEXT("DrainWaterLock"))->GetActorLocation().Z>12.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck water switch PASS"));
        if(!Guest) {
            Place(Me,{575,4010,89},FRotator(-45,0,0));
            Place(Other,{870,4050,89},FRotator(0,0,0));
        }
        Phase(9);
    }
    // One person looks down while the other stays exposed. Both must see
    // the approach and the turn back through the corner, not a despawn.
    if(ProbePhase==9 && !Guest)SetControlRotation(FRotator(-45,0,0));
    if(ProbePhase==9 && Drain.Teeth.Mode==Glare::Closing && Drain.Teeth.Along<2060.) {
        if(!Lurker.IsValid() || !Lurker->IsVisible() || (!Guest &&
           (Drain.Teeth.LastSeen<800. || Drain.Teeth.Cover>.01)))return Fail(TEXT("wrong visitor target"));
        Phase(10);
    }
    if(ProbePhase==10 || ProbePhase==11)SetControlRotation(FRotator(-48,0,0));
    if(ProbePhase==10 && Drain.Teeth.Mode==Glare::Leaving && Lurker->IsVisible())Phase(11);
    if(ProbePhase==11 && Drain.Teeth.Mode==Glare::Gone && !Lurker->IsVisible()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck paired glare PASS"));
        if(Outfall) {
            if(!Guest && !Reach(TEXT("DrainTin"),Other))return Fail(TEXT("reach can"));
            Phase(35);
        } else Phase(39);
    }
    if(Guest && ProbePhase==35 && TryAt(Sewer(TEXT("DrainTin"))))Phase(36);
    if(ProbePhase==(Guest?36:35) && Drain.Tin.Released>=0.) {
        if(!Guest)Place(Other,{926,4097,94});
        Phase(37);
    }
    if(ProbePhase==37 && Drain.Tin.Age(Drain.Clock)>1.1) {
        const auto* Tin=Sewer(TEXT("DrainTin"));
        if(!Tin || Tin->GetActorEnableCollision() || Tin->GetActorLocation().Y<5400. ||
           Tin->GetActorLocation().Y>6400.)return Fail(TEXT("tin not moving"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck drifting can PASS"));Phase(38);
    }
    if(ProbePhase==38 && Drain.Tin.Age(Drain.Clock)>=DACulvert::RattleCan::End) {
        if(FMath::Abs(Sewer(TEXT("DrainTin"))->GetActorLocation().Y-7241.)>1.)return Fail(TEXT("tin not at bend"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck can at bend PASS"));Phase(39);
    }
    if(ProbePhase==39) {
        if(!Guest && !Reach(TEXT("DrainHandle"),Other))return Fail(TEXT("return valve"));
        Phase(12);
    }
    if(Guest && ProbePhase==12 && TryAt(Sewer(TEXT("DrainHandle"))))Phase(13);
    if(ProbePhase==(Guest?13:12) && Drain.Vented && Drain.Bypass==1. &&
        Sewer(TEXT("DrainJet2_2"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck steam return PASS"));
        if(!Guest && !Reach(TEXT("DrainExit"),Other))return Fail(TEXT("service access"));
        Phase(14);
    }
    if(ProbePhase==14 && Guest && TryAt(Sewer(TEXT("DrainExit"))))Phase(15);
    return;
}

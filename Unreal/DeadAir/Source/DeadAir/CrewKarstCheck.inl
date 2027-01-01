// Real key edges, turn-away use rays and movement on the line, bridge and lift.
// Only reposition between stations. Never set a solved valve or a bridge state.
if(InKarst) {
    const auto At=Me->GetActorLocation();
    auto Stand=[&](ADAOperator* Who,FVector Where) {
        Place(Who,Where);
        if(Who==Me)Me->Eye->SetWorldLocation(Where+FVector(0,0,70));
    };
    auto Tap=[&](FName Key) {return TryAt(Landmark(Key));};
    auto KeyEdge=[&](FName Key,bool On) {MoveKey(Binding(Key),On?IE_Pressed:IE_Released);};
    if(WinchTest) {
        if(!Guest && ProbePhase==2 && Since()>.6) {
            for(auto* Climber:LivingReaders()) {
                Climber->Karst.Clip=Climber->Karst.Coil=Climber->Karst.Camp=true;
                Stand(CastChecked<ADAOperator>(Climber->GetPawn()),{11100,Climber==this?-101.:101.,-6308});
            }
            Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Survey==2 && Karst.Across && At.X>=11000.) {
            if(LateCaver) {
                if(!Karst.Coil || Karst.Busy() || At.Z> -6200. || At.X>11500.)return Fail(TEXT("unsafe cave arrival"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck bank arrival PASS"));
            } else UE_LOG(LogTemp,Display,TEXT("CrewCheck bank saved PASS"));
            Phase(4);
        }
        static TWeakObjectPtr<ADADesk> WheelHand;
        if(!Guest && ProbePhase==2)WheelHand=Partner;
        if(!Guest && ProbePhase==4 && LivingReaders().Num()==4)Phase(5);
        if(!Guest && ProbePhase==5 && Since()>1.8) {
            int Index=0;
            for(auto* Climber:LivingReaders()) {
                auto* Body=CastChecked<ADAOperator>(Climber->GetPawn());
                const auto Where=Climber==WheelHand.Get()?FVector(12600,0,-6308):FVector(12413,133.*(Index++-1),-6308);
                Body->GetCharacterMovement()->StopMovementImmediately();
                Body->SetActorLocation(Where,false,nullptr,ETeleportType::TeleportPhysics);
                Climber->ClientSetLocation(Where,FRotator::ZeroRotator);
            }
            Phase(6);
        }
        if(Guest && !LateCaver && ProbePhase==4 && At.X>12550. && Tap(TEXT("PitValve")))Phase(6);
        if((ProbePhase==6 || ProbePhase==4) && Karst.Mode==DAKarst::Ride::Lifting && Karst.Height>.31) {
            int Count=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(It->GetActorLocation().X>12200.)++Count;
            if(Count!=4 || FMath::Abs(At.Z+6308.-100.*Karst.Height)>23.)return Fail(TEXT("raft not carrying four"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four aboard PASS"));Phase(7);
        }
        if(!Guest && ProbePhase==7 && Karst.Height>7.39 && Karst.Pump>0.) {
            if(!WheelHand.IsValid() || !WheelHand->CanHoldEquipment())Press(Binding(TEXT("Use")));
            else return Fail(TEXT("previous wheel hand still connected"));
        }
        if(ProbePhase==7 && Karst.Moored && !Karst.Busy() && At.Z> -5580.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck winch takeover PASS"));Phase(8);
        }
        return;
    }
    if(Fracture) {
        if(ProbePhase==2 && Survey==1 && Karst.Camp && !Me->Fallen && !Other->Fallen && At.X>5500. &&
           At.X<5900. && At.Z< -6200. && !Karst.Broken && !Karst.Busy()) {
            if(!Karst.Clip || !Karst.Coil || !Landmark(TEXT("PitLoose"))->GetActorEnableCollision())
                return Fail(TEXT("incomplete camp restore"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survey restart PASS"));Phase(10);
        }
        if(!Guest && ProbePhase==2 && Since()>.78 && !Survey) {
            Karst.Camp=Karst.Coil=Karst.Clip=Partner->Karst.Camp=true;
            Stand(Me,{6400,448,-6308});
            Stand(Other,{7320,540,-6308});
            Phase(3);
        }
        if(Guest && ProbePhase==2 && Survey==1 && At.X>7200.) {
            SetControlRotation(FRotator::ZeroRotator);
            KeyEdge(TEXT("Forward"),true);KeyEdge(TEXT("Run"),true);Phase(3);
        }
        if(ProbePhase==3 && Karst.Broken && Karst.Hunting() && WingFocus==Guest) {
            if(Landmark(TEXT("PitLoose"))->GetActorEnableCollision() || Me->Fallen || Other->Fallen)
                return Fail(TEXT("wrong collision after bridge break"));
            if(Guest) {KeyEdge(TEXT("Forward"),false);KeyEdge(TEXT("Run"),false);}
            UE_LOG(LogTemp,Display,TEXT("CrewCheck split bridge PASS"));Phase(4);
        }
        if(!Guest && ProbePhase==4 && Since()>.62) {
            if(!Tap(TEXT("PitSend")))return Fail(TEXT("lantern release"));
            Phase(5);
        }
        if(ProbePhase==(Guest?4:5) && Karst.Beacon>0. && !Karst.Hunting() && Karst.Broken && !WingFocus) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck moth diversion PASS"));
            if(!Guest)Stand(Other,{6050,100,-6308});
            Phase(40);
        }
        // Let the decoy cross first. The moth passes directly over the rail
        // on its way to the launch point, while the runner is still noisy.
        if(ProbePhase==40 && Karst.Beacon<16.5 && Karst.Beacon>10.) {
            if(!Guest)Stand(Other,{8341,476,-6308});
            Phase(41);
        }
        if(!Guest && (ProbePhase==40 || ProbePhase==41) && (Other->Fallen || Since()>11.)) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck unseated rail t=%.3f fallen=%d wing=%d beacon=%.1f range=%.2f"),
                   Karst.Ladder,int(Other->Fallen),int(Karst.Wing),Karst.Beacon,FVector::Dist(MothHere,Other->GetActorLocation()*.01));
            return Fail(TEXT("ladder not lowered"));
        }
        if(Guest && ProbePhase==41 && Since()>.28 && FMath::Abs(At.X-8341.)<18. && Tap(TEXT("PitLadder")))Phase(42);
        if((Guest?ProbePhase==42:ProbePhase==41) && Karst.Placed()) {
            auto* Rack=Landmark(TEXT("PitLadder"));
            FVector Mid,Half;
            Rack->GetActorBounds(true,Mid,Half);
            if(!Karst.Broken || FMath::Abs(Mid.X-8800.)>2. || Half.X<175. || Half.Y>31.)
                return Fail(TEXT("bridge did not seat"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck bridge ladder PASS center=%.2f half=%.2f"),Mid.X,Half.Y);
            Phase(43);
        }
        if(ProbePhase==43 && Since()>.51) {
            if(!Guest)Stand(Other,{8110,-938,-6308});
            Phase(6);
        }
        // The host stays on the safe bank. After the first casualty the
        // dead guest must see the effect follow the surviving player too.
        if((!Guest && ProbePhase==6) || (Guest && ProbePhase==7)) {
            if(Other->GetActorLocation().Y< -850. && !Other->Fallen) {
                const auto* Hand=ErgParts.Find(TEXT("PitHand3"));
                if(Hand && Hand->Actor.IsValid() &&
                   Hand->Actor->GetActorLocation().Z>Hand->Rest.GetLocation().Z+32.) {
                    if(Guest && Observing.Get()!=Other)return Fail(TEXT("lost viewer"));
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck %s tar PASS"),Guest?TEXT("spectator"):TEXT("remote"));
                    Phase(Guest?71:61);
                }
            }
        }
        if(ProbePhase==(Guest?6:61) && (Guest?Me:Other)->Fallen && !(Guest?Other:Me)->Fallen &&
            (!Guest || Observing.Get()==Other)) {
            if(!Guest && (Partner->Karst.Tar<.99 || Karst.Tar!=0.))return Fail(TEXT("tar spread between players"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck tar casualty PASS"));Phase(7);
        }
        if(!Guest && ProbePhase==7 && Since()>.75) {Stand(Me,{8110,-938,-6308});Phase(8);}
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.7) {
        Stand(Me,{622,0,92});Stand(Other,{1240,0,92});
        if(!Tap(TEXT("PitCase")) || !Karst.Clip)return Fail(TEXT("clip"));
        Phase(3);
    }
    if(Guest && ProbePhase==2 && Karst.Clip && At.X>1200. && Tap(TEXT("PitChime")))Phase(3);
    if(ProbePhase==3 && Karst.Heard && DustUntil>Karst.Time) {
        if(Landmark(TEXT("PitDust1"))->IsHidden())return Fail(TEXT("missing rock dust"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck cave echo PASS side=%d"),Karst.Pocket);
        Phase(4);
    }
    if(!Guest && ProbePhase==4 && Since()>.52) {
        Stand(Me,{2485,610.*Karst.Pocket,92});
        if(!Tap(Karst.Pocket<0?TEXT("PitCoilL"):TEXT("PitCoilR")) || !Karst.Coil)return Fail(TEXT("line in gallery"));
    }
    if(ProbePhase==4 && Karst.Coil && Landmark(TEXT("PitCoilL"))->IsHidden() && Landmark(TEXT("PitCoilR"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared coil PASS"));
        if(!Guest) {
            Stand(Other,{4205,145,92});Stand(Me,{4205,-145,92});
            if(!Tap(TEXT("PitPinL")) || !Karst.OnLine())return Fail(TEXT("left pin"));
        }
        Phase(5);
    }
    if(Guest && ProbePhase==5 && At.X>4150. && Tap(TEXT("PitPinR")))Phase(6);
    if(ProbePhase==(Guest?6:5) && Karst.Mode==DAKarst::Ride::Descent && UsedPins==3 && Other->RopeSide && Me->RopeSide) {
        if(Me->RopeSide==Other->RopeSide || Landmark(TEXT("PitLineL"))->IsHidden() || Landmark(TEXT("PitLineR"))->IsHidden())
            return Fail(TEXT("wrong harness"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck twin anchors PASS"));
        if(Guest)KeyEdge(TEXT("Forward"),true);
        else KeyEdge(TEXT("Right"),true);
        Phase(7);
    }
    if(ProbePhase==7 && (Guest?At:Other->GetActorLocation()).Z< -398.) {
        if((Guest?Other->GetActorLocation():At).Z<72.)return Fail(TEXT("shared rope axis"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck separate ropes PASS"));
        if(!Guest){KeyEdge(TEXT("Right"),false);KeyEdge(TEXT("Forward"),true);}
        Phase(8);
    }
    if(ProbePhase==8 && Karst.Depth>29. && Karst.Depth<34.) {KeyEdge(TEXT("Left"),true);Phase(9);}
    if(ProbePhase==9 && Karst.Offset< -1.53) {KeyEdge(TEXT("Left"),false);Phase(10);}
    if(ProbePhase==10 && Karst.Camp && !Karst.Busy()) {
        KeyEdge(TEXT("Forward"),false);
        if(Guest && Survey!=0)return Fail(TEXT("premature camp save"));
        Phase(11);
    }
    if(ProbePhase==11 && Survey==1 && !UsedPins && Other->GetActorLocation().Z< -6200.) {
        if(Me->Fallen || Other->Fallen || Karst.Wet>.01 || !Me->GetCharacterMovement()->IsMovingOnGround()) {
            if(Since()<.45)return;
            return Fail(TEXT("wet or suspended at landing"));
        }
        UE_LOG(LogTemp,Display,TEXT("CrewCheck survey camp PASS"));
        Phase(12);
    }
    if(!Guest && ProbePhase==12 && Since()>.67) {
        Stand(Me,{6400,448,-6308});Stand(Other,{7110,540,-6308});
        if(!Tap(TEXT("PitSend")) || Karst.Beacon<=0.)return Fail(TEXT("moving lamp"));
        Phase(13);
    }
    if(Guest && ProbePhase==12 && At.X>7000. && Karst.Beacon>0.) {
        SetControlRotation(FRotator::ZeroRotator);
        KeyEdge(TEXT("Forward"),true);Phase(13);
    }
    if(ProbePhase>=13 && ProbePhase<25 && (Me->Fallen || Other->Fallen))return Fail(TEXT("casualty on quiet route"));
    if(ProbePhase==13 && (Guest?At:Other->GetActorLocation()).X>9160.) {
        if(Karst.Hunting() || Karst.Broken || Karst.Beacon<=0.)return Fail(TEXT("quiet boards"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck lamp crossing PASS"));Phase(14);
    }
    if(Guest && ProbePhase==14 && Karst.Across) {KeyEdge(TEXT("Forward"),false);Phase(15);}
    if(!Guest && ProbePhase==14 && Partner->Karst.Across) {Stand(Me,{11100,0,-6308});Phase(15);}
    if(ProbePhase==15 && Survey==2 && Karst.Across) {
        if(Me->Fallen || Other->Fallen || Karst.Broken)return Fail(TEXT("dry crossing"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck crew ashore PASS"));Phase(16);
    }
    if(!Guest && ProbePhase==16 && Since()>.47) {
        Stand(Me,{12600,0,-6308});
        if(!Tap(TEXT("PitValve")) || Karst.Busy() || Karst.RunningLift())return Fail(TEXT("lift left without passenger"));
        Stand(Other,{12410,-114,-6308});
        Phase(17);
    }
    if(Guest && ProbePhase==16 && At.X>12300.)Phase(17);
    if(ProbePhase==17 && Since()>.38 && !Karst.Busy() && !Karst.Height) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck lift interlock PASS"));Phase(18);
    }
    if(!Guest && ProbePhase==18 && Since()>.52 && !Karst.Busy() && !Tap(TEXT("PitValve")))return Fail(TEXT("first lift"));
    if(ProbePhase==18 && Karst.Height>.97 && Karst.Pump>0.) {
        if(Guest)Press(Binding(TEXT("Use")));
        Phase(19);
    }
    if(ProbePhase==19 && Karst.Pump<0.)Phase(20);
    if(ProbePhase==20 && !Karst.Busy() && !Karst.Height && !Karst.Moored) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck water return PASS"));Phase(21);
    }
    if(!Guest && ProbePhase==21 && Since()>.62 && !Karst.Busy() && !Tap(TEXT("PitValve")))return Fail(TEXT("second lift"));
    if(ProbePhase==21 && Karst.Height>=7.36 && Karst.Band() && Karst.Pump>0.) {
        if(Guest)Press(Binding(TEXT("Use")));
        Phase(22);
    }
    if(ProbePhase==22 && Survey==3 && Karst.Moored && !Karst.Busy() && At.Z> -5565. && Other->GetActorLocation().Z> -5565.) {
        if(FMath::Abs(At.X-(Guest?12410:12600))>29. || !Landmark(TEXT("PitRaft"))->GetActorEnableCollision())
            return Fail(TEXT("lift position"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck partner brake PASS height=%.2f"),Karst.Height);
        Phase(23);
    }
    if(!Guest && ProbePhase==23 && Since()>.57) {Stand(Other,{15940,0,-5548});Phase(24);}
    if(Guest && ProbePhase==23 && At.X>15800.) {
        SetControlRotation(FRotator::ZeroRotator);KeyEdge(TEXT("Forward"),true);Phase(24);
    }
    if(ProbePhase==24 && (Guest?AtRoots:Partner->AtRoots)) {
        if(AtTrialEnd || Karst.Done)return Fail(TEXT("not all at stake"));
        if(Guest)KeyEdge(TEXT("Forward"),false);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck root assembly PASS"));Phase(25);
    }
    if(!Guest && ProbePhase==25 && Since()>.72) {
        Stand(Me,{15940,75,-5548});KeyEdge(TEXT("Forward"),true);Phase(26);
    }
    // The receiving map verifies stake 74 after both pawns cross.
    return;
}

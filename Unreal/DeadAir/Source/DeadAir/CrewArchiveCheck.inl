if(InArchive) {
    using TestState=DAArchive::Control;
    const auto Here=Me->GetActorLocation();
    auto Stand=[&](ADAOperator* Who,FVector Where) {
        Place(Who,Where);
        if(Who==Me)Me->Eye->SetWorldLocation(Where+FVector(0,0,70));
    };
    auto Tap=[&](FName Key){return TryAt(Landmark(Key));};
    auto Hold=[&](FName Key,bool On) {
        const auto K=Binding(Key);
        if(IsInputKeyDown(K)!=On)MoveKey(K,On?IE_Pressed:IE_Released);
    };
    const int Wing=Records.Original;
    const FName Reel=Wing<0?TEXT("FileTakeL"):TEXT("FileTakeR");
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewBrake"))) {
        // All input after the placement goes through ordinary use and wind.
        if(!Guest && ProbePhase==2 && Since()>.94) {
            Vault.Master.Spool=Vault.Master.Dead=Vault.Master.Leader=true;
            Stand(Me,{3270.,-88.,97.});Stand(Other,{3274.,15.,97.});Phase(3);
        }
        if(Guest && ProbePhase==2 && Here.X>3200. && Records.Leader && Records.Spool && Since()>.68 &&
           Tap(TEXT("FileDeck")))Phase(3);
        if(ProbePhase==3 && FileBusy==TestState::Reels && !Landmark(TEXT("FileLeader"))->IsHidden()) {
            if(Guest)Hold(TEXT("Forward"),true);
            UE_LOG(LogTemp,Display,TEXT("CrewCheck spare on desk PASS"));Phase(4);
        }
        if(!Guest && ProbePhase==4 && Records.Runaway() && Records.Fault>.29 && !Records.Braked) {
            if(!Tap(TEXT("FileDeck")))return Fail(TEXT("other hand too far"));
        }
        if(ProbePhase==4 && Records.Braked && FileBusy==TestState::Reels && Records.Hands()==Guest && !Records.Joined) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck partner brake PASS"));Phase(5);
        }
        if(ProbePhase==5 && Records.Joined && !Records.Hands() && FileBusy==TestState::Free &&
           Landmark(TEXT("FileLeader"))->IsHidden()) {
            if(Guest)Hold(TEXT("Forward"),false);
            UE_LOG(LogTemp,Display,TEXT("CrewCheck leader spent PASS tape=%.3f"),Records.Tape);Phase(6);
        }
        return;
    }
    if(FileFour) {
        int Count=0;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(!It->Fallen)++Count;
        if(ProbePhase==2 && Count==4 && Records.Spool && Records.Dead && Records.ClearSide()==Wing &&
           !Records.Hands() && FileBusy==TestState::Free && Landmark(Reel)->IsHidden() &&
           !Landmark(Reel)->GetActorEnableCollision() && Landmark(TEXT("FileSignalSmoke0"))->IsHidden() &&
           FMath::Abs(Landmark(TEXT("FileTruck"))->GetActorLocation().Y+90.*Wing)<.8) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four at stacks PASS wing=%d rail=%.2f"),Wing,Records.Carriage);Phase(3);
        }
        return;
    }
    if(FileArc) {
        static bool Shock=false;
        if(ProbePhase==2 && Shock && !Me->Fallen && !Other->Fallen && Here.X<100. && Records.Heat==0. &&
           !Records.Alarm && !Records.Dead && !Records.Hands() && !Records.Spool) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck archive restart PASS"));Phase(9);return;
        }
        if(!Guest && ProbePhase==2 && Since()>.9 && Records.Amber() && Records.Phase()<3.55) {
            Stand(Me,{2050.,91.,97.});Stand(Other,{2410.,72.,97.});Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Here.X>2000. && Records.Arc() &&
           (Guest?Records.Alarm:Partner->Records.Alarm && Records.Heat==0.)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck live feeder PASS"));Phase(4);
        }
        if(ProbePhase==4 && Me->Fallen==Guest && Other->Fallen!=Guest) {
            Shock=true;UE_LOG(LogTemp,Display,TEXT("CrewCheck one shock PASS"));Phase(5);
        }
        if(!Guest && ProbePhase==5 && Since()>1.8){Stand(Me,{2396.,-55.,97.});Phase(6);}
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.86) {
        Stand(Me,{261.,53.,96.});
        if(!Tap(TEXT("FilePhone")))return Fail(TEXT("archivist phone"));
        Phase(3);
    }
    if(ProbePhase==(Guest?2:3) && Records.Listening) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck listen circuit PASS"));Phase(4);
    }
    if(ProbePhase==4 && Records.Pulse()==0 && FMath::Fmod(Records.Time,.92)<.62) {
        if(Landmark(Wing<0?TEXT("FileSignalL0"):TEXT("FileSignalR0"))->IsHidden() ||
           Landmark(Wing<0?TEXT("FileSignalR3"):TEXT("FileSignalL3"))->IsHidden())return Fail(TEXT("first latch"));
        Phase(5);
    }
    if(ProbePhase==5 && Records.Pulse()==3 && FMath::Fmod(Records.Time,.92)<.6) {
        if(Landmark(TEXT("FileSignalL3"))->IsHidden() || Landmark(TEXT("FileSignalR3"))->IsHidden())
            return Fail(TEXT("last latch"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck matched knocks PASS wing=%d"),Wing);Phase(6);
    }
    if(!Guest && ProbePhase==6 && Since()>.84) {
        Stand(Me,{631.,4.,97.});Stand(Other,{1190.,-112.*Wing,97.});
        if(!Tap(TEXT("FileWheel")))return Fail(TEXT("first grip"));
        Hold(Wing<0?TEXT("Right"):TEXT("Left"),true);Phase(7);
    }
    if(ProbePhase==(Guest?6:7) && Feedback.Contains(TEXT("过道里有人")) && !Records.Hands() && FMath::Abs(Records.Carriage)<.25) {
        if(!Guest)Hold(Wing<0?TEXT("Right"):TEXT("Left"),false);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck aisle stop PASS rail=%.3f"),Records.Carriage);Phase(8);
    }
    if(!Guest && ProbePhase==8 && Since()>.8) {
        Stand(Other,{1538.,101.*Wing,97.});Stand(Me,{631.,4.,97.});
        if(!Tap(TEXT("FileWheel")))return Fail(TEXT("second grip"));
        Hold(Wing<0?TEXT("Right"):TEXT("Left"),true);Phase(9);
    }
    if(Guest && ProbePhase==8 && Here.X>1500. && FileBusy==TestState::Shelves && Records.Carriage*Wing< -.885) {
        if(!Tap(Reel))return Fail(TEXT("take across aisle"));
        Phase(9);
    }
    if(ProbePhase==9 && Records.Spool && !Records.Hands() && !Records.Listening && FileBusy==TestState::Free) {
        if(!Guest)Hold(Wing<0?TEXT("Right"):TEXT("Left"),false);
        if(!Landmark(Reel)->IsHidden() || Landmark(Reel)->GetActorEnableCollision())return Fail(TEXT("stale reel"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck master across aisle PASS wing=%d"),Wing);Phase(10);
    }
    if(!Guest && ProbePhase==10 && Since()>.72) {
        Stand(Me,{1824.,424.,97.});
        if(!Tap(TEXT("FileSwitch")))return Fail(TEXT("circuit breaker"));
        Stand(Other,{3274.,9.,97.});Phase(11);
    }
    if(ProbePhase==(Guest?10:11) && Records.Dead && Landmark(TEXT("FileGlowB0"))->IsHidden() &&
       Landmark(TEXT("FileSignalSmoke0"))->IsHidden() && (!Guest || Here.X>3200.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck cold wire PASS"));Phase(12);
    }
    if(Guest && ProbePhase==12 && Since()>.58) {
        if(!Tap(TEXT("FileDeck")))return Fail(TEXT("first deck"));
        Phase(13);
    }
    // Do not enqueue press and release on one input frame at the splice.
    // After handing off, the wind key becomes walking input again.
    if(ProbePhase==15 || ProbePhase==18)Hold(TEXT("Forward"),false);
    if(Records.Mode==TestState::Reels && ProbePhase!=26 && ProbePhase!=15 &&
       !(Guest && Records.Tape>4.46 && !FileLoss)) {
        if(Records.Speed<Records.Target()-.01)Hold(TEXT("Forward"),true);
        if(Records.Speed>Records.Target()+.035)Hold(TEXT("Forward"),false);
    }
    if(ProbePhase==(Guest?13:12) && FileBusy==TestState::Reels && Records.Tape>1.7) {
        if(Records.Hands()!=Guest || Records.Speed<.62)return Fail(TEXT("separate hands"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck spinning archive PASS tape=%.2f"),Records.Tape);Phase(14);
    }
    if(FileLoss) {
        if(ProbePhase==14 && Records.Tape>3.4 && FileBusy==TestState::Reels) {
            if(!Guest)Stand(Me,{3270.,-88.,97.});
            UE_LOG(LogTemp,Display,TEXT("CrewCheck mid splice PASS tape=%.2f"),Records.Tape);Phase(26);
        }
        return;
    }
    if(Guest && ProbePhase==14 && Records.Tape>4.46) {
        Hold(TEXT("Forward"),false);Press(Binding(TEXT("Use")));Phase(15);
    }
    if(ProbePhase==(Guest?15:14) && FileBusy==TestState::Free && Records.Speed<.005 && Records.Tape>4.4 &&
       Records.Tape<6. && !Records.Copied && !Records.Hands()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck spool handoff PASS tape=%.2f"),Records.Tape);Phase(16);
    }
    if(!Guest && ProbePhase==16 && Since()>.73) {
        Stand(Other,{3115.,-169.,97.});Stand(Me,{3274.,9.,97.});
        if(!Tap(TEXT("FileDeck")))return Fail(TEXT("second deck"));
        Phase(17);
    }
    if(ProbePhase==(Guest?16:17) && Records.Copied && !Records.Hands() && !Landmark(TEXT("FileSignalBar5"))->IsHidden()) {
        if(!Guest)Hold(TEXT("Forward"),false);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck tape copy PASS"));Phase(18);
    }
    if(!Guest && ProbePhase==18 && Since()>.77) {
        Stand(Me,{3867.,-16.,97.});
        if(!Tap(TEXT("FileLeaf")))return Fail(TEXT("file leaf"));
        Phase(19);
    }
    if(ProbePhase==(Guest?18:19) && Records.Opening>.99 && Landmark(TEXT("FileLeaf"))->GetActorLocation().X>4057.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck archive latch PASS"));Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.6) {
        if(Other->GetActorLocation().X>3400.)return Fail(TEXT("winder walked after release"));
        Stand(Me,{4210.,0.,97.});Phase(21);
    }
    if(ProbePhase==(Guest?20:21) && !Records.Done && !AtTrialEnd && Feedback.Contains(TEXT("等人到齐"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck fire assembly PASS"));Phase(22);
    }
    if(!Guest && ProbePhase==22 && Since()>.92){Stand(Other,{3887.,28.,97.});Phase(23);}
    return;
}

// Use equipment through the same press and immediate turn as a player. Only
// the staging positions and the four-person ballot setup are test fixtures.
if(InEcho) {
    using Ending=DAEcho::End;
    const auto Here=Me->GetActorLocation();
    auto Stand=[&](ADAOperator* Who,FVector Where) {
        Place(Who,Where);
        if(Who==Me)Me->Eye->SetWorldLocation(Where+FVector(0,0,Who->bIsCrouched?40.:70.));
    };
    auto Tap=[&](FName Key){return TryAt(Landmark(Key));};
    auto Hold=[&](FName Key,bool On) {
        const auto K=Binding(Key);
        if(IsInputKeyDown(K)!=On)MoveKey(K,On?IE_Pressed:IE_Released);
    };
    if(LastOnly && Booth.Source!=(EraseReel?-1:1))return Fail(TEXT("direct channel"));
    if(Choir) {
        int Count=0;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(!It->Fallen)++Count;
        if(ProbePhase==2 && Count==4 && Booth.CatchSet && Booth.Open==1. && Booth.Wearing!=Guest) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck open on arrival PASS"));Phase(3);
        }
        if(!Guest && ProbePhase==3 && Since()>1.1 && LivingReaders().Num()==4) {
            int Seat=0;
            for(auto* Peer:LivingReaders()) {
                auto* Person=CastChecked<ADAOperator>(Peer->GetPawn());
                const FVector Spot(3375.,-145.+(Seat++)*95.,-127.);
                Person->GetCharacterMovement()->StopMovementImmediately();Person->SetActorLocation(Spot);
                Peer->ClientSetLocation(Spot,FRotator::ZeroRotator);
            }
            Phase(4);
        }
        if(!Guest && ProbePhase==4 && Since()>.85) {
            int Votes=0;
            for(auto* Peer:LivingReaders()) {
                if(Booth.Done())return Fail(TEXT("insufficient four votes"));
                EchoOperate(Peer,Landmark(TEXT("EchoSpool")));++Votes;
            }
            if(Votes!=4 || !Booth.Done())return Fail(TEXT("missing votes"));
            Phase(5);
        }
        if(ProbePhase==(Guest?3:5) && Booth.Choice==Ending::Air && EchoVote==Ending::Air && CallLights==4) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four confirm PASS track=%d"),Booth.Source);Phase(6);
        }
        if(ProbePhase==6 && Booth.Tail==4. && Screen==Page::End && AtTrialEnd) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four credits PASS"));Phase(7);
        }
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.82) {
        Stand(Me,{-388.,-23.,97.});
        if(!Tap(TEXT("EchoPhones")))return Fail(TEXT("first set"));
        Phase(3);
    }
    if(ProbePhase==(Guest?2:3) && Booth.Wearing!=Guest && Since()>.55 && (Guest?Other->GetActorLocation().X> -445.:!Partner->Booth.Wearing)) {
        if(!Landmark(TEXT("EchoPhones"))->GetActorEnableCollision())return Fail(TEXT("shared headset gone"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private receiver PASS"));Phase(4);
    }
    if(!Guest && ProbePhase==4 && Since()>.58) {
        Stand(Me,{800.,342.,97.});Stand(Other,{-388.,-23.,97.});Phase(5);
    }
    if(Guest && ProbePhase==4 && Here.X> -420. && Other->GetActorLocation().X>700. && Since()>.94) {
        if(!Tap(TEXT("EchoPhones")))return Fail(TEXT("second set"));
        Phase(5);
    }
    if(ProbePhase==5 && Booth.Audible() && (Guest || Partner->Booth.Audible())) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck two headsets PASS track=%d"),Booth.Source);Phase(6);
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewHeel"))) {
        if(ProbePhase==6 && Since()>.47) {
            Press(Binding(TEXT("Echo")));Phase(7);
        }
        if(!Guest && ProbePhase==7 && !Booth.Scanning && !Partner->Booth.Scanning) {
            Stand(Me,{390.,-61.,97.});Stand(Other,{430.,67.,97.});Phase(8);
        }
        if(Guest && ProbePhase==7 && Here.X>300. && !Booth.Scanning && Since()>.79) {
            Hold(TEXT("Jump"),true);Phase(8);
        }
        if(Guest && ProbePhase==8 && Since()>.12)Hold(TEXT("Jump"),false);
        if(ProbePhase==8 && Booth.Ringing() && !Booth.Audible()) {
            if((Booth.Contact>.94)!=Guest)return Fail(TEXT("undamped shared impact"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared thump PASS contact=%.2f"),Booth.Contact);
            Phase(9);
        }
        if(ProbePhase==9 && Since()>1.55 && !Booth.Ringing() && !Booth.Audible()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck heel decay PASS"));Phase(10);
        }
        if(!Guest && ProbePhase==10 && Since()>.67) {
            Stand(Me,{2550.,0.,-126.});Stand(Other,{2881.,0.,-126.});Phase(11);
        }
        if(Guest && ProbePhase==10 && Here.X>2770.)Phase(11);
        if(!Guest && ProbePhase==11 && Since()>.46) {
            Footstep(false,true);
            if(!Booth.Ringing() || Partner->Booth.Ringing())return Fail(TEXT("heel through leaf"));
            Phase(12);
        }
        if(ProbePhase==(Guest?11:12) && Since()>(Guest?1.12:.54)) {
            if(Guest && Booth.Ringing())return Fail(TEXT("heel heard from far side"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck baffled heel PASS"));Phase(13);
        }
        return;
    }
    if(!Guest && ProbePhase==6 && Since()>.8) {
        if(!Tap(TEXT("EchoWall")))return Fail(TEXT("wall switch"));
        Phase(7);
    }
    if(ProbePhase==(Guest?6:7) && Booth.Outage>1. && !Booth.Audible()) {
        Press(Binding(TEXT("Echo")));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck silent circuit PASS"));Phase(8);
    }
    if(ProbePhase==8 && Booth.Outage==0. && Booth.Audible()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck circuit restored PASS"));Phase(9);
    }
    if(!Guest && ProbePhase==9 && Since()>.76) {
        Stand(Me,{2568.,0.,-126.});Stand(Other,EraseReel?FVector(800.,-1133.,97.):FVector(2325.,52.,-126.));
        if(!EraseReel)Press(Binding(TEXT("Echo")));
        Phase(10);
    }
    if(EraseReel) {
        if(Guest && ProbePhase==9 && Here.Y< -1050. && Since()>1.1) {
            if(!Tap(TEXT("EchoTrap")))return Fail(TEXT("trap"));
            Phase(10);
        }
        if(ProbePhase==10 && Booth.CatchSet && !Booth.Follow && Booth.Audible()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck empty booth PASS"));Phase(12);
        }
    } else {
        if(!Guest && ProbePhase==10 && Booth.Quiet>.9 && Booth.Noise<.20 && Partner->Booth.Audible()) {
            if(!Tap(TEXT("EchoWheel")) || Booth.Unlocked)return Fail(TEXT("open with guest scanning"));
            Phase(11);
        }
        if(ProbePhase==(Guest?9:11) && !Booth.Unlocked && Booth.Audible()==Guest &&
           Feedback.Contains(Guest?TEXT("关掉测距"):TEXT("队友的回声"))) {
            if(Guest)Press(Binding(TEXT("Echo")));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck second footfall PASS"));Phase(12);
        }
    }
    if(!Guest && ProbePhase==12 && Since()>1.15 &&
       (EraseReel || (!Partner->Booth.Noisy() && !Booth.Noisy()))) {
        if(!Tap(TEXT("EchoWheel")))return Fail(TEXT("hush wheel"));
        Phase(13);
    }
    if(ProbePhase==(Guest?12:13) && Booth.Unlocked && Booth.Open>.17 && Booth.Open<.92 && Since()>1.22) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck halted steel PASS door=%.3f"),Booth.Open);Phase(14);
    }
    if(!Guest && ProbePhase==14 && Since()>.86) {Stand(Me,{2445.,0.,-126.});Phase(15);}
    if(ProbePhase==(Guest?14:15) && Booth.Open==1. && Landmark(TEXT("EchoSteel"))->GetActorLocation().Y< -98.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck quiet hinge PASS"));Phase(16);
    }
    if(!Guest && ProbePhase==16 && Since()>.71) {
        Stand(Me,{2445.,0.,-126.});Hold(TEXT("Duck"),true);Phase(17);
    }
    if(!Guest && ProbePhase==17 && Me->bIsCrouched){Hold(TEXT("Forward"),true);Phase(18);}
    if(ProbePhase==(Guest?16:18)) {
        const auto* Who=Guest?Other:Me;
        const double X=Who->GetActorLocation().X;
        if(Who->bIsCrouched && X>2750. && X<2890.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck duck under wheel PASS at %s"),*Who->GetActorLocation().ToString());Phase(19);
        }
    }
    if(!Guest && ProbePhase==19 && Here.X>2990.) {
        Hold(TEXT("Forward"),false);Hold(TEXT("Duck"),false);Phase(20);
    }
    const FName Final=EraseReel?TEXT("EchoErase"):TEXT("EchoSpool");
    const FName Opposite=EraseReel?TEXT("EchoSpool"):TEXT("EchoErase");
    if(!Guest && ProbePhase==20 && !Me->bIsCrouched && Since()>.48) {
        Stand(Me,{3569.,6.,-126.});
        if(!Tap(Final))return Fail(TEXT("early print"));
        Phase(21);
    }
    if(ProbePhase==(Guest?19:21) && !Booth.Done() && EchoVote==Ending::Undecided && Feedback.Contains(TEXT("等人到齐"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck studio assembly PASS"));Phase(22);
    }
    if(!Guest && ProbePhase==22 && Since()>.71) {
        Stand(Other,{3274.,57.,-126.});
        if(!Tap(Final))return Fail(TEXT("first choice"));
        Phase(23);
    }
    if(ProbePhase==(Guest?22:23) && !Booth.Done() && Feedback.Contains(TEXT("1 / 2"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck first decision PASS"));Phase(24);
    }
    if(!Guest && ProbePhase==24 && Since()>.72) {
        Stand(Me,{3272.,-40.,-126.});Stand(Other,{3569.,6.,-126.});Phase(25);
    }
    if(Guest && ProbePhase==24 && Here.X>3520. && Since()>1.1) {
        if(!Tap(Opposite))return Fail(TEXT("other decision"));
        Phase(25);
    }
    if(ProbePhase==25 && !Booth.Done() && CallLights==9 && Feedback.Contains(TEXT("改主意"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck split decision PASS"));Phase(26);
    }
    if(Guest && ProbePhase==26 && Since()>.68) {
        if(!Tap(Final))return Fail(TEXT("final choice"));
        Phase(27);
    }
    if(ProbePhase==(Guest?27:26) && Booth.Done()) {
        if(Booth.Choice!=(EraseReel?Ending::Wipe:Ending::Air) || Booth.Audible() || CallLights!=(EraseReel?16:2))return Fail(TEXT("different endings"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck %s PASS track=%d"),EraseReel?TEXT("blank tape"):TEXT("broadcast master"),Booth.Source);
        Phase(28);
    }
    if(ProbePhase==28 && Screen==Page::End && AtTrialEnd && Booth.Tail==4. && AtEnd) {
        if(!ReelTitle().Contains(EraseReel?TEXT("空白母带"):TEXT("送回总机")))return Fail(TEXT("incorrect final menu"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck end credits PASS"));Phase(29);
    }
    return;
}

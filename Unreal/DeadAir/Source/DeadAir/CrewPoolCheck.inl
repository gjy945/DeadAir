// Shared ball and independently sampled depth. Follow a low swimmer with a
// high crossing in the same session, then pass control to the far grating.
if(InBath) {
    using TestMode=DABath::Task;
    auto Stand=[&](ADAOperator* Who,FVector Where) {
        Place(Who,Where);
        if(Who==Me)Me->Eye->SetWorldLocation(Where+FVector(0,0,70));
    };
    auto Tap=[&](FName Key){return TryAt(Landmark(Key));};
    auto Down=[&](FName Key){MoveKey(Binding(Key),IE_Pressed);};
    auto Up=[&](FName Key){MoveKey(Binding(Key),IE_Released);};
    const auto Here=Me->GetActorLocation();
    if(PoolFour || PoolLoss) {
        if(!Guest && ProbePhase==2 && LivingReaders().Num()==(PoolFour?4:2) && Since()>.78) {
            Basin.Water.Offset=Basin.Water.Throw=2.05;Basin.Water.Valve=1.;
            int Index=0;
            for(auto* User:LivingReaders()) {
                auto* Person=CastChecked<ADAOperator>(User->GetPawn());
                // Keep the first guest beside the coil to catch a collision
                // regression. Place the capsule on the floor like a walker.
                const FVector At=User==this?FVector(2400.,-452.,362.):FVector(2502.,-539.+(Index++)*86.,362.);
                Person->GetCharacterMovement()->StopMovementImmediately();
                Person->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
                User->ClientSetLocation(At,FRotator::ZeroRotator);
            }
            Phase(3);
        }
        if(!Guest && ProbePhase==3 && Since()>.69 && (PoolLoss || Tap(TEXT("WashWinch"))))Phase(4);
        if(Guest && ProbePhase==2 && Pool.High() && Here.X>2450. && Since()>.4 &&
           (Tap(TEXT("WashRaft")) || Tap(TEXT("WashWinch"))))Phase(4);
        if(PoolLoss) {
            if(Guest && ProbePhase==4 && PoolSeat){Down(TEXT("Forward"));Phase(5);}
            if(ProbePhase==(Guest?5:4) && Pool.Ride>.27) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck loose cable PASS"));Phase(7);
            }
            return;
        }
        if(!Guest && ProbePhase==4) {
            int Slots=0;
            for(auto* User:LivingReaders())if(User->PoolSeat)Slots|=1<<User->PoolSeat;
            if(Slots==30){Down(TEXT("Forward"));Phase(5);}
            else if(Since()>8.) {
                for(auto* User:LivingReaders())if(User->GetPawn())
                    UE_LOG(LogTemp,Error,TEXT("CrewCheck waiting at mooring seat=%d mode=%d at=%s"),
                        User->PoolSeat,int(User->Pool.Mode),*User->GetPawn()->GetActorLocation().ToString());
                return Fail(TEXT("incomplete pontoon boarding"));
            }
        }
        if(ProbePhase==(Guest?4:5) && Pool.Ride>.41) {
            const auto Center=Pool.Pontoon();
            int Count=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                const auto At=It->GetActorLocation();
                if(FVector::Dist2D(At,{Center.X*100.,Center.Y*100.,0.})<149.)++Count;
                if(*It!=Me && FVector::Dist2D(At,Here)<48.)return Fail(TEXT("pool seat overlap"));
            }
            if(Count!=4 || !PoolSeat || Pool.Mode!=TestMode::Raft) {
                UE_LOG(LogTemp,Error,TEXT("Pool readers=%d seat=%d mode=%d ride=%.3f"),Count,PoolSeat,int(Pool.Mode),Pool.Ride);
                return Fail(TEXT("missing pool passenger"));
            }
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four on board PASS seat=%d"),PoolSeat);Phase(6);
        }
        if(ProbePhase==6 && Pool.Arrived && !Pool.Busy() && Here.X>4006. && Me->GetCharacterMovement()->IsMovingOnGround()) {
            if(!Guest)Up(TEXT("Forward"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four disembarked PASS at %s"),*Here.ToString());Phase(7);
        }
        return;
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewPlug"))) {
        if(!Guest && ProbePhase==2 && Since()>.8) {
            Stand(Me,{43.,-9.,96.});
            if(!Tap(TEXT("WashFloat")))return Fail(TEXT("ball reach"));
            Phase(3);
        }
        if(!Guest && ProbePhase==3 && Pool.CanTip() && Pool.Ball>.62) {
            if(!Tap(TEXT("WashFloat")))return Fail(TEXT("ball return"));
            Phase(4);
        }
        if(ProbePhase==(Guest?2:4) && Pool.Bend && Pool.Buoy().Y*Pool.Clear< -5.6 && !Pool.Plugged()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck palm pass PASS"));Phase(5);
        }
        if(ProbePhase==5 && Pool.Plugged()) {
            if(FMath::Abs(Pool.Buoy().X-13.67)>.01)return Fail(TEXT("missed grate"));
            if(!Guest) {
                Stand(Other,{1273.,-600.*Pool.Clear,106.});
                Stand(Me,{1289.,600.*Pool.Clear,106.});
            }
            UE_LOG(LogTemp,Display,TEXT("CrewCheck grate sealed PASS"));Phase(6);
        }
        if(ProbePhase==6 && Since()>6. && Here.X>1200. && Pool.Plugged()) {
            if(Pool.Risk>0. || Pool.Warned || Me->Fallen || Other->Fallen)return Fail(TEXT("wet feet while plugged"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck still feet PASS"));Phase(7);
        }
        if(ProbePhase==7 && !Pool.Plugged() && Pool.Ball>21.25 &&
           (Guest?Pool.Warned && Pool.Risk>.12:Partner->Pool.Warned && Partner->Pool.Risk>.19 && Pool.Risk==0.)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck suction returns PASS"));Phase(8);
        }
        return;
    }
    if(PoolFoam) {
        static bool Swept=false;
        if(ProbePhase==2 && Swept && !Pool.Busy() && !Me->Fallen && !Other->Fallen && Here.X<100. && Pool.Risk==0.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pool restart PASS"));Phase(9);return;
        }
        if(!Guest && ProbePhase==2 && Since()>.87) {
            Stand(Me,{1290.,600.*Pool.Clear,103.});Stand(Other,{1290.,-600.*Pool.Clear,103.});Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Here.X>1200. && Pool.Warned==Guest && !Other->Fallen && Since()>.78) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck split current PASS"));Phase(4);
        }
        if(ProbePhase==4 && Me->Fallen==Guest && Other->Fallen!=Guest) {
            Swept=true;UE_LOG(LogTemp,Display,TEXT("CrewCheck lost swimmer PASS"));Phase(5);
        }
        if(!Guest && ProbePhase==5 && Since()>1.8){Stand(Me,{1296.,-545.*Pool.Clear,105.});Phase(6);}
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.76) {
        Stand(Me,{43.,-9.,96.});
        if(!Tap(TEXT("WashFloat")))return Fail(TEXT("ball aim"));
        Phase(3);
    }
    if(ProbePhase==(Guest?2:3) && Pool.Ball>4.76 && Pool.Buoy().Y*Pool.Clear>5.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck beach ball PASS"));Phase(4);
    }
    if(!Guest && ProbePhase==4 && Since()>.52) {
        Stand(Other,{1273.,-600.*Pool.Clear,106.});Stand(Me,{1289.,600.*Pool.Clear,106.});Phase(5);
    }
    if(ProbePhase==(Guest?4:5) && Here.X>1200. &&
        (Guest?Pool.Warned && Pool.Risk>.12:Partner->Pool.Warned && Partner->Pool.Risk>.2 && Pool.Risk==0.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck current warning PASS"));Phase(6);
    }
    if(!Guest && ProbePhase==6 && Since()>.56) {
        Stand(Me,{2364.,19.,371.});Stand(Other,{2374.,513.,371.});
        if(!Tap(TEXT("WashDial")))return Fail(TEXT("pool wheel"));
        Down(TEXT("Left"));Phase(7);
    }
    if(!Guest && ProbePhase==7 && Pool.Throw<0.) {
        Up(TEXT("Left"));
    }
    if(ProbePhase==(Guest?6:7) && Pool.Low() && Pool.Risk<.001 && !Pool.Busy()) {
        if(!Guest)Up(TEXT("Left"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck quiet landing PASS"));Phase(8);
    }
    if(!Guest && ProbePhase==8 && Since()>.58) {
        Stand(Other,{3065.,522.,34.});Stand(Me,{2364.,19.,371.});
        if(!Tap(TEXT("WashDial")))return Fail(TEXT("dry wheel aim"));
        if(Pool.Busy())return Fail(TEXT("opened under swimmer"));
        Phase(9);
    }
    if(ProbePhase==(Guest?8:9) && Other->GetActorLocation().X>2250. && (Guest?Here.X>2960.:Since()>.51) &&
       Pool.Low() && !Pool.Busy() && (Guest || Feedback.Contains(TEXT("虹吸道")))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck interlock PASS"));Phase(10);
    }
    if(Guest && ProbePhase==10 && Since()>.7) {
        SetControlRotation(FRotator::ZeroRotator);Down(TEXT("Duck"));Phase(101);
    }
    if(Guest && ProbePhase==101 && Me->bIsCrouched) {Down(TEXT("Forward"));Phase(102);}
    if(ProbePhase==(Guest?102:10)) {
        auto* Swimmer=Guest?Me:Other;
        const auto At=Swimmer->GetActorLocation();
        if(At.X>3240. && At.X<3400. && At.Z<0. && Swimmer->bIsCrouched) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck low beam PASS at %s"),*At.ToString());Phase(103);
        }
    }
    if(Guest && ProbePhase==103 && Here.X>3500.) {Up(TEXT("Duck"));Phase(104);}
    if(Guest && ProbePhase==104 && Here.X>4130.) {Up(TEXT("Forward"));Phase(11);}
    if(ProbePhase==(Guest?11:103) && Pool.ThroughDrain && (Guest?Pool.Arrived:!Pool.Arrived && Partner->Pool.Arrived)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck low arrival PASS"));Phase(12);
    }
    if(!Guest && ProbePhase==12 && Since()>.6) {
        Stand(Me,{2364.,19.,371.});
        if(!Tap(TEXT("WashDial")))return Fail(TEXT("reverse wheel"));
        Down(TEXT("Right"));Phase(13);
    }
    if(!Guest && ProbePhase==13 && Pool.Throw>0.) {
        Up(TEXT("Right"));
    }
    if(ProbePhase==(Guest?12:13) && Pool.High() && Pool.ThroughDrain && !Pool.Busy()) {
        if(!Guest)Up(TEXT("Right"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck rising water PASS"));Phase(14);
    }
    if(!Guest && ProbePhase==14 && Since()>.61) {
        Stand(Me,{2400.,-453.,369.});
        if(!Tap(TEXT("WashWinch")))return Fail(TEXT("raft winch"));
        Down(TEXT("Forward"));Phase(15);
    }
    if(ProbePhase==(Guest?14:15) && Pool.Ride>.27 && (Pool.Mode==TestMode::Raft)!=Guest && Pool.Arrived==Guest) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck off mooring PASS"));Phase(16);
    }
    if(ProbePhase==16 && Pool.Arrived && !Pool.Busy() && Other->GetActorLocation().X>4006. && Pool.ThroughDrain) {
        if(!Guest)Up(TEXT("Forward"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck both ashore PASS"));Phase(17);
    }
    if(!Guest && ProbePhase==17 && Since()>.83) {Stand(Other,{4385.,-29.,368.});Phase(18);}
    if(Guest && ProbePhase==17 && Here.X>4350. && Tap(TEXT("WashJet")))Phase(18);
    if(ProbePhase==18 && Pool.PaperTime>.19 && !Landmark(TEXT("WashSlip"))->IsHidden() &&
       (Pool.Mode==TestMode::Stream)==Guest) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck gutter slip PASS"));Phase(19);
    }
    if(Guest && ProbePhase==19 && Pool.Mode==TestMode::Stream) {
        const double ToLight=Pool.Outlet()-Pool.Lateral-.43*Pool.Speed;
        const int Goal=ToLight>.067?1:ToLight<-.067?-1:0;
        // Do not release and press the same key in one UE input frame.
        for(int Side:{-1,1}) {
            const auto Key=Binding(Side<0?TEXT("Left"):TEXT("Right"));
            if(IsInputKeyDown(Key)!=(Goal==Side))MoveKey(Key,Goal==Side?IE_Pressed:IE_Released);
        }
    }
    if(Guest && ProbePhase==19 && !Pool.Busy() && (Held(TEXT("Left")) || Held(TEXT("Right")) || !Pool.Ledger)) {
        Up(TEXT("Right"));Up(TEXT("Left"));
        if(!Pool.Ledger)return Fail(TEXT("slip missed on return current"));
    }
    if(ProbePhase==19 && Pool.Ledger && Pool.Lift>.96 && Landmark(TEXT("WashSlip"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dry ledger PASS"));Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.66) {
        Stand(Me,{6222.,0.,366.});
        if(!Tap(TEXT("WashRadio")))return Fail(TEXT("pool radio"));
        Phase(21);
    }
    if(ProbePhase==(Guest?20:21) && !Pool.Complete && !AtTrialEnd && Feedback.Contains(TEXT("等人到齐"))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck archive assembly PASS"));Phase(22);
    }
    if(!Guest && ProbePhase==22 && Since()>.93) {
        Stand(Other,{6008.,-63.,371.});
        if(!Tap(TEXT("WashRadio")))return Fail(TEXT("entrance call"));
        Phase(23);
    }
    return;
}

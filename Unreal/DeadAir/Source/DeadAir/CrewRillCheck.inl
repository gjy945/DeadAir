// Reach at key-down, then turn immediately. Walk to stations with fixtures,
// but the valve, climbs, heat, spectator path and shared gaze run at game speed.
if(InSpring) {
    using ProbeHold=DAThermal::Hold;
    auto Stand=[&](ADAOperator* Person,FVector Point,float Yaw=0.f) {
        Place(Person,Point,FRotator(0,Yaw,0));
        if(Person==Me)Me->Eye->SetWorldLocation(Point+FVector(0,0,70));
    };
    auto Turn=[&](float Yaw) {
        const FRotator Angle(0,Yaw,0);
        SetControlRotation(Angle);Me->Eye->SetWorldRotation(Angle);
    };
    auto Tap=[&](FName Tag){return TryAt(Landmark(Tag));};
    auto Down=[&](FName Id){MoveKey(Binding(Id),IE_Pressed);};
    auto Up=[&](FName Id){MoveKey(Binding(Id),IE_Released);};
    const auto Here=Me->GetActorLocation();
    if(LateRim) {
        if(ProbePhase!=2 || !Spring.Outside || !Spring.Upstream || !Spring.Sealed ||
           !Landmark(TEXT("RillSeal"))->GetActorEnableCollision() || Spring.Arch || Spring.Busy())return;
        TArray<FVector> Places;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
            const auto Where=It->GetActorLocation();
            if(Where.Z<1980. || Where.Z>2035. || Where.X<6300. || Where.X>6600. || It->Fallen)return;
            for(const auto& Seat:Places)if(FVector::DistSquared2D(Seat,Where)<85.*85.)return;
            Places.Add(Where);
        }
        if(Places.Num()==4) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four above rim PASS at %s"),*Here.ToString());
            Phase(3);
        }
        return;
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewFault"))) {
        // Only the start is staged. An actual guest sprint trips the stone.
        if(!Guest && ProbePhase==2 && Since()>.94) {
            Spring.Upstream=Partner->Spring.Upstream=true;
            Spring.Outside=Partner->Spring.Outside=true;
            Stand(Me,{6412.,285.,2031.});Stand(Other,{6025.,45.,2031.});
            Phase(3);
        }
        if(Guest && ProbePhase==2 && Spring.Outside && Here.X>5980. && Since()>.54) {
            Turn(0);Down(TEXT("Forward"));Down(TEXT("Run"));Phase(3);
        }
        if(Guest && ProbePhase==3 && Here.X>6217.) {
            Up(TEXT("Run"));Up(TEXT("Forward"));Phase(4);
        }
        if(ProbePhase==(Guest?4:3) && Spring.Charged() && !Me->Fallen && !Other->Fallen) {
            if(Spring.Arch || Spring.Coffee)return Fail(TEXT("printed before blast"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck live stone PASS"));Phase(5);
        }
        if(ProbePhase==5 && Spring.Strike>=DAThermal::Spring::Delay && Me->Fallen==Guest && Other->Fallen!=Guest) {
            // The runner can still see the post until the strike. Allow the
            // same 230ms of uninterrupted cover required in a normal crossing.
            if(Spring.Arch)return Fail(TEXT("unseen arch while facing tile"));
            if(!Spring.Sealed)return;
            UE_LOG(LogTemp,Display,TEXT("CrewCheck isolated blast PASS"));
            Phase(6);
        }
        if(!Guest && ProbePhase==6 && Since()>.61)Turn(180);
        if(ProbePhase==6 && Spring.Arch && !Spring.Coffee && !Landmark(TEXT("RillArch"))->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck storm arch PASS"));Phase(7);
        }
        return;
    }
    if(Scalded) {
        static bool Drowned=false;
        if(ProbePhase==2 && Drowned && !Me->Fallen && !Other->Fallen && !Spring.Upstream && Here.X<300.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck bath restart PASS"));Phase(9);return;
        }
        if(!Guest && ProbePhase==2 && Since()>.9) {
            Spring.Upstream=Partner->Spring.Upstream=true;
            const double Y=DAThermal::Shoal(36.)*100.;
            Stand(Me,{3600.,Y-68.,DAThermal::Ridge(36.)*100.+112.});
            Stand(Other,{3600.,Y+68.,DAThermal::Ridge(36.)*100.+112.});
            Spring.Time=4.99;Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Spring.Upstream && Here.X>3450. && !Me->Fallen && !Other->Fallen) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck steam banks PASS"));Phase(4);
        }
        if(ProbePhase==4 && Me->Fallen==Guest && Other->Fallen!=Guest) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck one scald PASS"));Drowned=true;Phase(5);
        }
        return;
    }
    if(!Guest && ProbePhase==2 && Since()>.81) {
        Stand(Me,{-139.,21.,108.});Stand(Other,{-10.,19.,109.});
        if(!Tap(TEXT("RillTape")))return Fail(TEXT("spring tape aim"));
        Phase(3);
    }
    if(ProbePhase==(Guest?2:3) && Spring.Recording) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bath tape PASS"));Phase(4);
    }
    if(Guest && ProbePhase==4 && !Spring.Busy() && Since()>.4 && Tap(TEXT("RillDial")))Phase(5);
    if(ColdValve) {
        if(ProbePhase==(Guest?5:4) && RillClaimed && (Spring.Mode==ProbeHold::Wheel)==Guest) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck dial occupied PASS"));
            Phase(6);
        }
        return;
    }
    if(Guest && ProbePhase==5 && Spring.Mode==ProbeHold::Wheel) {Down(TEXT("Right"));Phase(6);}
    if(Guest && ProbePhase==6 && Spring.Temperature()<=32.58) {Up(TEXT("Right"));Phase(7);}
    if(ProbePhase==(Guest?7:4) && Spring.Diverted && !RillClaimed && !Spring.Busy()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck flow dial PASS"));Phase(8);
    }
    if(!Guest && ProbePhase==8 && Since()>.6) {
        Stand(Me,{31.,62.,110.});
        if(!Tap(TEXT("RillGrip")))return Fail(TEXT("first baton aim"));
        Phase(9);
    }
    if(!Guest && ProbePhase==9 && Spring.Mode==ProbeHold::Climb) {Down(TEXT("Forward"));Phase(10);}
    if(!Guest && ProbePhase==10 && Spring.Upstream && !Spring.Busy()) {
        Up(TEXT("Forward"));Stand(Other,{31.,62.,110.});Phase(11);
    }
    if(Guest && ProbePhase==8 && Here.X>14. && Other->GetActorLocation().X>311. && Tap(TEXT("RillGrip")))Phase(9);
    if(Guest && ProbePhase==9 && Spring.Mode==ProbeHold::Climb) {Down(TEXT("Forward"));Phase(10);}
    if(ProbePhase==(Guest?10:11) && Spring.Upstream && !Spring.Busy() && Other->GetActorLocation().Z>397. && (Guest || Partner->Spring.Upstream)) {
        if(Guest)Up(TEXT("Forward"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck first ledge PASS"));Phase(12);
    }
    if(!Guest && ProbePhase==12 && Since()>.72) {
        Stand(Me,{2200.,67.,630.});
        if(!Tap(TEXT("RillSurvey")))return Fail(TEXT("survey aim"));
        Phase(13);
    }
    if(ProbePhase==(Guest?12:13) && Spring.Film) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck developed film PASS"));Phase(14);
    }
    if(!Guest && ProbePhase==14 && Since()>.65) {
        Stand(Me,{4920.,303.,859.});Stand(Other,{5000.,300.,865.});Phase(15);
    }
    if(Guest && ProbePhase==14 && Here.X>4960. && Tap(TEXT("RillLine")))Phase(15);
    if(Guest && ProbePhase==15 && Spring.Mode==ProbeHold::Ascend) {Turn(180);Down(TEXT("Forward"));Phase(16);}
    if(ProbePhase==(Guest?16:15) && (Guest?Spring.Grip>.28:Other->GetActorLocation().Z>1125.)) {
        if(Spring.Busy()!=Guest || Spring.Sealed)return Fail(TEXT("personal rope"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private rope PASS"));Phase(17);
    }
    if(Guest && ProbePhase==17 && Spring.Outside && !Spring.Busy()) {Up(TEXT("Forward"));Turn(180);Phase(18);}
    if(!Guest && ProbePhase==17 && Partner->Spring.Outside) {
        if(Spring.Sealed)return Fail(TEXT("early cap"));
        Stand(Me,{5000.,300.,865.});
        if(!Tap(TEXT("RillLine")))return Fail(TEXT("second ascender"));
        Phase(18);
    }
    if(!Guest && ProbePhase==18 && Spring.Mode==ProbeHold::Ascend) {Turn(180);Down(TEXT("Forward"));Phase(19);}
    if(ProbePhase==(Guest?18:19) && Spring.Outside && Other->GetActorLocation().Z>1970. && Other->GetActorLocation().X>5860. && (Guest || Partner->Spring.Outside)) {
        if(!Guest)Up(TEXT("Forward"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck second rim PASS"));Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.67) {
        Stand(Me,{6412.,285.,2031.});Stand(Other,{6438.,123.,2031.},180);Phase(21);
    }
    if(Guest && ProbePhase==20 && Here.X>6400.) {Turn(180);Phase(21);}
    if(ProbePhase==21 && Since()>.77) {
        if(Spring.Sealed || Landmark(TEXT("RillSeal"))->GetActorEnableCollision())return Fail(TEXT("covered in view"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck uncovered rim PASS"));
        Turn(0);Phase(22);
    }
    if(ProbePhase==22 && Spring.Sealed && !Spring.Arch && Landmark(TEXT("RillSeal"))->GetActorEnableCollision()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck closed shaft PASS"));Phase(23);
    }
    if(!Guest && ProbePhase==23 && Since()>.67 && Tap(TEXT("RillCoffee")))Phase(24);
    if(ProbePhase==(Guest?23:24) && Spring.Coffee) {
        if(Spring.Arch)return Fail(TEXT("tile in sight"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck hidden arch PASS"));Phase(25);
    }
    if(ProbePhase==25 && Since()>.85) {Turn(180);Phase(26);}
    if(ProbePhase==26 && Spring.Arch && !Landmark(TEXT("RillArch"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck porcelain PASS"));Phase(27);
    }
    if(!Guest && ProbePhase==27 && Since()>.64) {
        Stand(Me,{7573.,3.,2035.});
        if(!Tap(TEXT("RillExit")))return Fail(TEXT("wet exit"));
        Phase(28);
    }
    if(ProbePhase==(Guest?27:28) && Feedback.Contains(TEXT("等人到齐")) && !AtTrialEnd && !Spring.Complete) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck tile assembly PASS"));Phase(29);
    }
    if(!Guest && ProbePhase==29 && Since()>1.) {
        Stand(Other,{7428.,-56.,2033.});
        if(!Tap(TEXT("RillExit")))return Fail(TEXT("porcelain passage"));
        Phase(30);
    }
    return;
}

// Isolate interactions with the same traces and movement input used in play.
// Only the editor fixtures below place actors between distant test stations.
if(InUtility) {
    if(!SecondSmile || !SecondSmile->Ready())return Fail(TEXT("missing second passenger"));
    const auto* Wheel=Utility.Live?TEXT("UtilWheel1"):TEXT("UtilWheel0");
    if(Duet) {
        if(ProbePhase==2 && !Guest) {
            Hunter->Portrait({3566,442,DAUtility::Height(3566)},FRotator(0,-90,0));
            SecondSmile->Portrait({11596,2000,0},FRotator(0,180,0));
            Place(Me,{3566,-118,DAUtility::Height(3566)+93.},FRotator(0,-90,0));
            Place(Other,{10945,1990,93},FRotator(0,90,0));
            Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Hunter->Pursuing() && SecondSmile->Pursuing()) {
            if(!Guest && (Quarry.Get()!=Me || SecondQuarry.Get()!=Other))return Fail(TEXT("crossed patrol targets"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck separate passengers PASS"));Phase(4);
        }
        if(ProbePhase==4 && !Guest && Since()>.48) {
            Place(Me,{7653,-162,-206});
            if(!Reach(Wheel,Other))return Fail(TEXT("survivor valve"));
            Phase(5);
        }
        if(ProbePhase==(Guest?4:5) && (Guest?Other->Fallen:Me->Fallen) && !(Guest?Me->Fallen:Other->Fallen)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pipe loss PASS"));Phase(6);
        }
        if(Guest && ProbePhase==6 && TryAt(PlantPiece(Wheel)))Phase(7);
        if(ProbePhase==(Guest?7:6) && Utility.Vented && Utility.Bleed>.8) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck partner vent PASS"));Phase(8);
        }
        return;
    }
    if(Other->Fallen || Me->Fallen)return Fail(TEXT("rail injury"));
    if(ProbePhase==2) {
        if(Me->Wear&8)Press(Binding(TEXT("Switch")));
        if(!Guest && !Reach(Wheel,Other))return Fail(TEXT("wheel setup"));
        Phase(3);
    }
    if(Guest && ProbePhase==3 && Since()>.38 && TryAt(PlantPiece(Wheel)))Phase(4);
    if(ProbePhase==(Guest?4:3) && Utility.Vented && Utility.Bleed>.84) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck pressure drop PASS"));
        if(!Guest) {
            Place(Other,{2188,-1,332});
            if(!Reach(TEXT("UtilPull"),Me) || !Utility.Released)return Fail(TEXT("brake"));
        }
        Phase(5);
    }
    if(ProbePhase==5 && Utility.Released && Since()>.6 && Utility.Speed==0. && Utility.Cart==Utility.Start) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck occupied rail PASS"));Phase(6);
    }
    if(ProbePhase==6 && !Guest && Since()>.5) {
        Place(Other,{-183,-68,335});
        Place(Me,{63,170,335});
        Phase(7);
    }
    if(ProbePhase==(Guest?6:7) && Utility.Speed>210. && Utility.Cart>2620. && Utility.Cart<6100.)Phase(8);
    if(ProbePhase==8 && Utility.Docked() && Utility.Bridge>.15 && Utility.Bridge<.87 && !Utility.Ready())Phase(9);
    if(ProbePhase==9 && Utility.Ready() && PlantPiece(TEXT("UtilShutter"))->GetActorLocation().Z>257.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck counterweight PASS"));
        if(!Guest && !Reach(TEXT("UtilSend"),Other))return Fail(TEXT("carrier switch"));
        Phase(10);
    }
    if(ProbePhase==10 && Guest && TryAt(PlantPiece(TEXT("UtilSend"))))Phase(11);
    if(ProbePhase==(Guest?11:10) && Utility.Gliding() && Utility.Beacon>Utility.Home+130. && !Utility.Connected) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck carrier switch PASS"));
        if(!Guest)Place(Other,{Utility.PlateX,Utility.PlateY,94});
        Phase(16);
    }
    if(ProbePhase==16 && Utility.Weighted && Utility.Pedal>.96 && !Utility.Gliding() &&
       !Utility.Connected && PlantPiece(TEXT("UtilLampLens"))->IsHidden() &&
       PlantPiece(TEXT("UtilTread"))->GetActorLocation().Z<.25) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck held treadle PASS"));Phase(17);
    }
    if(ProbePhase==17 && !Guest && Since()>.69) {
        Place(Other,{8570,-137,94});
        Phase(18);
    }
    if(ProbePhase==(Guest?17:18) && !Utility.Weighted && Utility.Diverted() &&
       Utility.Pedal<.1 && !Utility.Connected && Utility.Beacon<Utility.Home+1100.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck delayed contact PASS"));Phase(19);
    }
    if(ProbePhase==19 && !Utility.Diverted() && !Utility.Connected && Utility.Gliding() &&
       !PlantPiece(TEXT("UtilLampLens"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck feed restored PASS"));Phase(12);
    }
    if(ProbePhase==12 && Utility.Connected) {
        if(!Guest) {
            if(!Reach(Utility.Office?TEXT("UtilDoor1"):TEXT("UtilDoor0"),Me))return Fail(TEXT("relay door"));
            Place(Me,{8740,820,94});
        }
        Phase(13);
    }
    const auto* PhoneId=Utility.Office?TEXT("UtilPhone1"):TEXT("UtilPhone0");
    if(ProbePhase==13 && Utility.Panels[Utility.Office]==1. && !PlantPiece(PhoneId)->IsHidden() &&
        PlantPiece(Utility.Office?TEXT("UtilPhone0"):TEXT("UtilPhone1"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared relay PASS"));
        if(!Guest && !Reach(PhoneId,Other))return Fail(TEXT("live desk"));
        Phase(14);
    }
    if(ProbePhase==14 && Guest && Since()>.34 && TryAt(PlantPiece(PhoneId)))Phase(15);
    return;
}

if(InOffice) {
    using LabStage=DAOffice::Stage;
    auto PartId=[](const TCHAR* Key,int I) {return FName(*FString::Printf(TEXT("Lab%s%d"),Key,I));};
    if(Me->Fallen || Other->Fallen)return Fail(TEXT("office injury"));
    int First=0,Last=3;
    while(First<4 && !Lab.Black(First))++First;
    while(Last>=0 && !Lab.Black(Last))--Last;
    if(First>=Last)return Fail(TEXT("missing pane choices"));
    if(ProbePhase==2) {
        if(Me->Wear&8)Press(Binding(TEXT("Switch")));
        if(!Guest && !AfterPrint && !Reach(PartId(TEXT("Pane"),First),Other))return Fail(TEXT("left pane"));
        Phase(AfterPrint?7:3);
    }
    if(Guest && ProbePhase==3 && Since()>.41 && TryAt(LabPart(PartId(TEXT("Pane"),First))))Phase(4);
    if(!Guest && ProbePhase==3 && Lab.Marked(First)) {
        if(!Reach(PartId(TEXT("Pane"),Last),Me))return Fail(TEXT("second pane"));
        Phase(4);
    }
    if(ProbePhase==4 && Lab.Stamped==Lab.Dark && !LabPart(PartId(TEXT("Checked"),Last))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck two windows PASS"));
        if(!Guest && !Reach(TEXT("LabCord"),Me))return Fail(TEXT("pull cord"));
        Phase(5);
    }
    if(ProbePhase==5 && Lab.Slat==1.) {
        if(!Guest && !Reach(TEXT("LabGlass"),Other))return Fail(TEXT("glass setup"));
        Phase(6);
    }
    if(Guest && ProbePhase==6 && TryAt(LabPart(TEXT("LabGlass"))))Phase(7);
    if(ProbePhase==((Guest || AfterPrint)?7:6) && Lab.Step>=LabStage::Files && Lab.Slat==1. &&
       !LabPart(TEXT("LabPhoto"))->IsHidden() && !LabPart(PartId(TEXT("Bar"),Lab.File))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck contact plate PASS file=%d"),Lab.File);
        if(!Guest) {
            if(!Reach(PartId(TEXT("File"),Lab.File),Me) || !Reach(TEXT("LabTest"),Me) ||
               !Reach(TEXT("LabDoor0"),Me) || !Reach(TEXT("LabBag"),Other))return Fail(TEXT("file to pouch"));
        }
        Phase(8);
    }
    if(Guest && ProbePhase==8 && Lab.Step==LabStage::Loading && TryAt(LabPart(TEXT("LabBag"))))Phase(9);
    if(ProbePhase==(Guest?9:8) && Lab.BagOpen && Lab.Broadcast>1. && Lab.Panel[0]==1.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck open pouch PASS"));
        if(!Guest)Place(Other,{3109,-1031,93},FRotator(0,180,0));
        Phase(10);
    }
    auto LowPress=[&](FVector Point,DAOffice::Station At) {
        const FRotator Gaze=(Point-Me->Eye->GetComponentLocation()).Rotation();
        SetControlRotation(Gaze);Me->Eye->SetWorldRotation(Gaze);
        auto* Device=Me->Aim();
        return Device && LabAction(Device).At==At && Click(Device,Gaze);
    };
    if(Guest && ProbePhase==10 && Since()>.34) {MoveKey(Binding(TEXT("Duck")),IE_Pressed);Phase(11);}
    if(Guest && ProbePhase==11 && Me->bIsCrouched && Since()>.45 &&
       LowPress({2997,-1031,49},DAOffice::Station::Slot))Phase(12);
    if(ProbePhase==(Guest?12:10) && Lab.Step==LabStage::Washing) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck safe loading PASS"));
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Released);
        else if(!Reach(TEXT("LabShade"),Me))return Fail(TEXT("shade switch"));
        Phase(13);
    }
    if(ProbePhase==13 && Lab.Cover==1. && Lab.Shaded) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck darkroom shade PASS"));
        if(!Guest && (!Reach(TEXT("LabTray1"),Me) || !Reach(TEXT("LabTray0"),Other)))return Fail(TEXT("washing setup"));
        Phase(14);
    }
    if(Guest && ProbePhase==14 && Lab.Wash==1 && TryAt(LabPart(TEXT("LabTray0"))))Phase(15);
    if(!Guest && ProbePhase==14 && Lab.Wash==2) {
        if(!Reach(TEXT("LabTray2"),Me))return Fail(TEXT("fixer"));
        Phase(15);
    }
    if(ProbePhase==15 && Lab.Step==LabStage::Switchboard && !LabPart(TEXT("LabPrint"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck developed sheet PASS"));
        if(!Guest && !Reach(PartId(TEXT("Phone"),Lab.Crossed()),Other))return Fail(TEXT("interference setup"));
        Phase(16);
    }
    if(ProbePhase==16 && !LabPart(PartId(TEXT("Ring"),Lab.Crossed()))->IsHidden()) {
        if(!LabPart(PartId(TEXT("Ring"),Lab.Line))->IsHidden())return Fail(TEXT("overlapping lamps"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck crossed line PASS desk=%d echo=%d"),Lab.Line,Lab.Crossed());
        Phase(160);
    }
    if(Guest && ProbePhase==160 && Since()>.38 && TryAt(LabPart(PartId(TEXT("Phone"),Lab.Crossed()))))Phase(161);
    if(ProbePhase==(Guest?161:160) && Lab.OffHook(Lab.Crossed()) && Lab.Step==LabStage::Switchboard) {
        if(!LabPart(PartId(TEXT("Ring"),Lab.Crossed()))->IsHidden())return Fail(TEXT("interference still lit"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck extension silent PASS mask=%d"),Lab.Disconnected);
        if(!Guest && !Reach(PartId(TEXT("Phone"),Lab.Line),Other))return Fail(TEXT("receiver setup"));
        Phase(162);
    }
    if(ProbePhase==162 && !LabPart(PartId(TEXT("Ring"),Lab.Line))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ringing line PASS line=%d"),Lab.Line);Phase(17);
    }
    if(Guest && ProbePhase==17 && Since()>.32 && TryAt(LabPart(PartId(TEXT("Phone"),Lab.Line))))Phase(18);
    if(!Guest && ProbePhase==17 && Lab.Step==LabStage::Tape) {
        if(!Reach(TEXT("LabSpool"),Me))return Fail(TEXT("start reel"));
        Phase(18);
    }
    if(ProbePhase==18 && Lab.Broken() && !LabPart(TEXT("LabCrash"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck broken tape PASS"));Phase(19);
    }
    if(!Guest && ProbePhase==19 && Since()>.53) {
        if(!Reach(TEXT("LabSpool"),Me) || Lab.Step!=LabStage::Align)return Fail(TEXT("cut reel"));
        Place(Other,{4664,1111,93},FRotator(0,24,0));Phase(20);
    }
    if(Guest && ProbePhase==19 && Lab.Step==LabStage::Align) {MoveKey(Binding(TEXT("Duck")),IE_Pressed);Phase(20);}
    if(Guest && ProbePhase==20 && Me->bIsCrouched && Since()>.55 &&
       LowPress({4870,1204,138},DAOffice::Station::Lens))Phase(21);
    // The host may read the pass before the next client snapshot. Both
    // Boarding and Passage prove the partner's crouched print was accepted.
    if(ProbePhase==(Guest?21:20) && Lab.Step>=LabStage::Boarding) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared boarding pass PASS"));
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Released);
        else if(!Reach(TEXT("LabReader"),Me))return Fail(TEXT("pass reader"));
        Phase(22);
    }
    if(ProbePhase==22 && Lab.Gate==1. && Lab.Step==LabStage::Passage) {
        if(!Guest)Place(Other,{5990,-85,93});
        Phase(23);
    }
    if(ProbePhase==23) {
        const double X=(Guest?Me:Other)->GetActorLocation().X;
        if(X>5400. && X<5920.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck reverse walk PASS x=%.1f"),X);
            if(Guest) {
                SetControlRotation(FRotator::ZeroRotator);
                MoveKey(Binding(TEXT("Run")),IE_Pressed);MoveKey(Binding(TEXT("Forward")),IE_Pressed);
            }
            Phase(24);
        }
    }
    // Confirm departure after both replacement controllers reach baggage claim.
    return;
}

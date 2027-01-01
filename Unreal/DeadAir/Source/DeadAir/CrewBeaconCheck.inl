if(InBeacon) {
    if(Ghouls.Num()!=5 || Hunter)return Fail(TEXT("lighthouse cast"));
    if(BeamTest) {
        if(!Guest && ProbePhase==2 && Since()>.5) {
            FVector Lit(-3160.,-574.,0.),Shade(-3410.,-619.,0.);
            if(!DuneHeight(Lit) || !DuneHeight(Shade))return Fail(TEXT("stone foundation"));
            Place(Me,Lit+FVector(0,0,93));
            Place(Other,Shade+FVector(0,0,93));
            Watch.Yaw=Lit.Rotation().Yaw-7.;
            Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && (Guest?Other:Me)->Fallen && !(Guest?Me:Other)->Fallen &&
           (Guest || Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck beam shelter PASS"));Phase(4);
        }
        if(!Guest && ProbePhase==4 && Since()>.55) {
            if(!Reach(TEXT("CapeRadio"),Other))return Fail(TEXT("survivor reach"));
            Phase(5);
        }
        if(Guest && ProbePhase==4 && TryAt(Landmark(TEXT("CapeRadio"))))Phase(5);
        if(ProbePhase==5 && Watch.Heard) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survivor radio PASS"));Phase(6);
        }
        return;
    }
    const FName Marker(*FString::Printf(TEXT("CapeGrave%d"),(Watch.LongBeat+3-Watch.Order)%3));
    if(!Guest && ProbePhase==2 && Since()>.55) {
        // Fix only the starting azimuth. Spins, lures, grabs, pressure,
        // breaker deadline and the rest of the journey tick in real time.
        Watch.Yaw=-88.;
        if(!Reach(TEXT("CapeRadio"),Me) || !Watch.Heard || !Reach(Marker,Other))return Fail(TEXT("distress setup"));
        Phase(3);
    }
    if(Guest && ProbePhase==2 && Watch.Heard && TryAt(Landmark(Marker)))Phase(3);
    static bool BellHeard=false;
    if(ProbePhase==3 && Watch.Found) {
        BellHeard=false;
        if(!Guest && (!Reach(TEXT("CapeClock"),Me) || Watch.Bell<16. || Watch.Ringing()))
            return Fail(TEXT("alarm spring"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck distress lamp PASS"));
        if(!Guest && (!Reach(TEXT("CapePump"),Me) || !Watch.Running || !Reach(TEXT("CapeRecord"),Other)))
            return Fail(TEXT("pump and well"));
        Phase(4);
    }
    if(ProbePhase>=4 && ProbePhase<=6 && !BellHeard && Watch.Ringing()) {
        BellHeard=true;
        UE_LOG(LogTemp,Display,TEXT("CrewCheck cemetery alarm PASS age=%.2f recording=%d"),Watch.TakeAt(),int(Watch.Recording));
    }
    if(ProbePhase>=4 && ProbePhase<=6 && !Watch.Copied) {
        if(!Guest && PinnedAtCape) {
            // A second castaway can reach the pump operator while the other
            // player is recording. The person it grabbed must break free.
            if(Partner->PinnedAtCape || Captive.Get()!=this)return Fail(TEXT("grip affects both players"));
            const bool Recording=Watch.Recording;
            Press(Binding(TEXT("Use")));
            if(PinnedAtCape || Watch.Recording!=Recording)return Fail(TEXT("break grip at pump"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pump grip PASS recording=%d"),int(Recording));
        }
        if(!Guest && Partner->PinnedAtCape && (PinnedAtCape || Captive.Get()!=Partner))
            return Fail(TEXT("wrong grip owner"));
        if(Guest && PinnedAtCape && ProbePhase!=6) {
            Press(Binding(TEXT("Use")));Phase(6);
        }
        if(Guest && !PinnedAtCape && !Watch.Recording && (ProbePhase==4 || Since()>.52) &&
           TryAt(Landmark(TEXT("CapeRecord")))) {
            Phase(5);
        }
        return;
    }
    if(ProbePhase>=4 && ProbePhase<=6 && Watch.Copied) {
        if(!BellHeard)return Fail(TEXT("silent clock"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck well recording PASS"));
        if(!Guest) {
            if(!Reach(TEXT("CapeEarth0"),Me) || Watch.Decoy!=0 || !Reach(TEXT("CapeBreak"),Other))
                return Fail(TEXT("anchor and cabinet"));
            Place(Me,DeckStart);
        }
        Phase(7);
    }
    if(ProbePhase==7 && Watch.Trip>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck diverted ray PASS"));Phase(8);
    }
    if(Guest && ProbePhase==8 && TryAt(Landmark(TEXT("CapeBreak"))))Phase(9);
    if(ProbePhase==(Guest?9:8) && Watch.Off) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck open breaker PASS"));
        if(!Guest && (!Watch.Running || !Reach(Watch.Leak?TEXT("CapeValve1"):TEXT("CapeValve0"),Me) ||
           !Watch.Shut[Watch.Leak]))return Fail(TEXT("hose repair"));
        Phase(10);
    }
    if(ProbePhase==10 && Watch.Full) {
        if(Watch.Running || !Watch.Shut[Watch.Leak] || Watch.Shut[1-Watch.Leak])return Fail(TEXT("pressure fault"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck airtight hose PASS"));
        if(!Guest && !Reach(TEXT("CapeDive"),Other))return Fail(TEXT("bag reach"));
        Phase(11);
    }
    if(Guest && ProbePhase==11 && TryAt(Landmark(TEXT("CapeDive"))))Phase(12);
    return;
}

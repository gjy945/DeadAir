// Independent editor processes press F and turn away immediately. Only the
// listen server positions the characters. Clients must see real moving parts.
if(InTide) {
    if(Undertow) {
        static bool WasLost=false;
        if(ProbePhase==2 && WasLost) {
            if(Me->Fallen || Other->Fallen || Tide.Vented || Tide.Docked())return Fail(TEXT("bad span respawn"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck span restart PASS"));Phase(5);
        }
        if(!Guest && ProbePhase==2) {
            Place(Me,{600,1200,-648});Phase(3);
        }
        if((Guest?ProbePhase==2:ProbePhase==3) && (Guest?Other->Fallen && !Me->Fallen:
            Me->Fallen && !Other->Fallen && Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck span loss PASS"));Phase(4);WasLost=true;
        }
        if(!Guest && ProbePhase==4 && Since()>.84) {
            Place(Other,{600,1200,-648});Phase(5);
        }
        return;
    }
    const FName Window=Tide.Sea?TEXT("TideEast"):TEXT("TideWest");
    auto Lift=[&](FName Id){return Tidal(Id)->GetActorLocation().Z-TideOrigins.FindRef(Id).Z;};
    if(ProbePhase==2 && (Me->Fallen || Other->Fallen))return Fail(TEXT("operator missing after hotel"));
    if(!Guest) {
        if(ProbePhase==2) {
            if(!Reach(TEXT("TideBrake"),Me) || Tide.Latched || !Reach(Window,Other))return Fail(TEXT("sea window"));
            Phase(3);
        }
        if(ProbePhase==3 && Tide.Vented && Tide.Time-Tide.CatchStart>.65) {
            if(!Reach(TEXT("TideBrake"),Me) || Tide.Latched)return Fail(TEXT("missed weight"));
            Phase(4);
        }
        if(ProbePhase==4 && Tide.Time-Tide.CatchStart>1.56) {
            if(!Reach(TEXT("TideBrake"),Me) || !Tide.Latched)return Fail(TEXT("brake release"));
            Phase(5);
        }
    } else if(ProbePhase==2 && TryAt(Tidal(Window)))Phase(5);
    if(ProbePhase==5 && Tide.Bridge>.89 && !Tide.Docked()) {
        if(FMath::Abs(Lift(TEXT("TideLatch")))>.1 || Lift(TEXT("TideBridgeDeck"))>-390.)
            return Fail(TEXT("latch before deck"));
        Phase(6);
    }
    if(ProbePhase==6 && Tide.Docked() && Lift(TEXT("TideLatch"))<-148.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bridge stop PASS"));
        if(!Guest) {
            Hunter->Portrait({0,0,-1920},FRotator(0,90,0));
            if(!Reach(TEXT("TideAnchor"),Other))return Fail(TEXT("anchor handoff"));
        }
        Phase(7);
    }
    // Press in the middle of the visible band, clear of the latency margins.
    const bool Crest=FParse::Param(FCommandLine::Get(),TEXT("DACrewHighwater"));
    if(Guest && ProbePhase==7 && (Crest?Tide.Swell()>.96:Tide.Swell()<.32)
        && TryAt(Tidal(TEXT("TideAnchor"))))Phase(8);
    if((Guest?ProbePhase==8:ProbePhase==7) && Tide.Released && Tide.Chain>.1 && Tide.Chain<1. &&
        Tidal(TEXT("TideAnchor"))->IsHidden() && !Tidal(TEXT("TideAnchor"))->GetActorEnableCollision())Phase(9);
    if(ProbePhase==9 && Tide.Chain==1.) {
        if(Tide.Siphon!=Crest)return Fail(TEXT("anchor phase mismatch"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck anchor fall PASS"));
        if(Crest)Phase(79);
        else if(!Guest && (!Reach(TEXT("TideBypass"),Me) || !Tide.Bypassed ||
            !Reach(TEXT("TideFeed"),Me) || !Tide.Fill || !Reach(TEXT("TideWaste"),Other)))
            return Fail(TEXT("pump handoff"));
        if(!Crest)Phase(10);
    }
    if(ProbePhase==79 && !Tide.Drained && Tide.Water<.782) {
        if(!Tide.Siphon || Tide.Fill || Tide.Dump || Tide.Bypassed)return Fail(TEXT("siphon took manual route"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck drain plug PASS"));Phase(13);
    }
    // The scripted jump to the pump moves a capsule down 4 metres. Wait
    // until it has settled on the floor before aiming at this narrow valve.
    if(Guest && ProbePhase==10 && Since()>.2 && Tide.Bypassed && Tide.Fill &&
        Me->GetCharacterMovement()->IsMovingOnGround() && TryAt(Tidal(TEXT("TideWaste"))))Phase(11);
    if(!Guest && ProbePhase==10 && Since()>2.) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck pump handoff fill=%d dump=%d recent=%s other=%s"),
            Tide.Fill,Tide.Dump,*GetNameSafe(Partner->RecentUse.Get()),*Other->GetActorLocation().ToString());
        return Fail(TEXT("guest did not turn pump valve"));
    }
    if((Guest?ProbePhase==11:ProbePhase==10) && Tide.Fill && Tide.Dump && !Tide.Drained)Phase(12);
    // The host must hold both valves past the guest observation window.
    if(ProbePhase==12 && Since()>(Guest?.14:.74)) {
        if(!Tide.Dump || !Tide.Fill || Tide.Drained)return Fail(TEXT("two open valves"));
        if(!Guest && (!Reach(TEXT("TideFeed"),Me) || Tide.Fill))return Fail(TEXT("stop fill"));
        Phase(13);
    }
    if(Guest && ProbePhase==13 && (Crest || (!Tide.Fill && Tide.Dump && Tide.Water<Tide.Mark+.022 &&
        TryAt(Tidal(TEXT("TideWaste"))))))Phase(14);
    if((Guest?ProbePhase==14:ProbePhase==13) && Tide.Drained && Tide.Between() &&
        !Tide.Dump && !Tide.Fill && Tide.Door<1. && Tide.Door>.1) {
        if(FMath::Abs(Lift(TEXT("TideFloat"))+89.-145.*Tide.Water)>.1)return Fail(TEXT("float out of sync"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared water PASS band=%.3f"),Tide.Mark);Phase(15);
    }
    if(ProbePhase==15 && Tide.Door==1. && Lift(TEXT("TideGate"))>297.) {
        if(!Guest && !Reach(TEXT("TidePhone"),Other))return Fail(TEXT("phone at dock"));
        if(!Guest || TryAt(Tidal(TEXT("TidePhone")))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck flood gate PASS"));Phase(16);
        }
    }
    return;
}
if(InWard) {
    if(Swipe) {
        // Along the clear cross aisle the second player steps into the
        // swing after wind-up. The original target sidesteps out of reach.
        if(!Guest && ProbePhase==2 && Since()>.4) {
            Place(Me,{1270,0,93});Place(Other,{1250,210,93});
            Hunter->Portrait({1075,0,0},FRotator::ZeroRotator);
            Hunter->Provoke({1270,0,0},960.f);Phase(3);
        }
        if((Guest?ProbePhase==2:ProbePhase==3) && Hunter->Striking() &&
            Hunter->ArmFrame()>1 && Hunter->ArmFrame()<128) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck committed sweep PASS"));
            if(!Guest) {
                Place(Me,{1270,-177,93});
                Place(Other,{1250,0,93});
            }
            Phase(4);
        }
        if(ProbePhase==4 && Since()>1.35)return Fail(TEXT("missing impact on crossing"));
        if(ProbePhase==4 && (Hunter->ArmFrame()&128))Phase(5);
        if(ProbePhase==5 && (Guest?Me->Fallen && !Other->Fallen && Observing.Get()==Other:
            !Me->Fallen && Other->Fallen)) {
            if(!Guest)Place(Me,{455,-251,93});
            Phase(6);
        }
        if(ProbePhase==6 && !Hunter->Striking() && Since()>.5) {
            if(Guest?Other->Fallen:Me->Fallen)return Fail(TEXT("sidestep hit"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck crossing hit PASS"));Phase(7);
        }
        return;
    }
    auto Id=[](const TCHAR* K,int I){return FName(*FString::Printf(TEXT("Ward%s%d"),K,I));};
    const auto Film=Id(TEXT("Clip"),Ward.Bed),Phone=Id(TEXT("Phone"),Ward.Line);
    const auto L=FName(TEXT("WardL_0"));
    const auto& Leaf=Ward.Door[0];
    auto Marked=[&](){return Ward.Read && Clinic(TEXT("WardPin0"))->GetActorLocation().Equals({1900,261,220},1.)
        && Clinic(TEXT("WardContact00"))->IsHidden()==bool(Ward.Line)
        && Clinic(TEXT("WardContact10"))->IsHidden()!=bool(Ward.Line);};
    const bool Callback=FParse::Param(FCommandLine::Get(),TEXT("DACrewCallback"));
    if(Callback && (ProbePhase==2 || ProbePhase>=70)) {
        const FName Dial(TEXT("WardCall0"));
        const auto Closed=[&](){return !Ward.Door[5].Open && !Ward.Door[9].Open &&
            Ward.Door[5].Travel==0. && Ward.Door[9].Travel==0.;};
        if(!Guest) {
            if(ProbePhase==2) {
                if(!Reach(TEXT("WardL_5"),Me) || !Reach(TEXT("WardL_9"),Me))return Fail(TEXT("open receiving room"));
                Phase(70);
            }
            if(ProbePhase==70 && Ward.Door[9].Travel==1. && Ward.Door[5].Travel==1.) {
                Place(Me,{1470,800,93});
                if(!Reach(Dial,Other))return Fail(TEXT("page attendant"));
                Phase(71);
            }
            if(ProbePhase==71 && Ward.Page==2) {
                if(!WardObstructed(5))return Fail(TEXT("operator straddling track"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck return call PASS"));Phase(72);
            }
            if(ProbePhase==72 && Since()>1.35) {
                if(Ward.Page!=2 || !Ward.Door[5].Open || !Ward.Door[9].Open)return Fail(TEXT("sealed on teammate"));
                Place(Me,{1230,571,93});Phase(73);
            }
            if(ProbePhase==73 && Closed() && !Ward.Page) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck remote isolation PASS"));Phase(74);
            }
            if(ProbePhase==74 && Since()>.54) {
                if(!Reach(TEXT("WardDesk"),Me) || !Reach(L,Other))return Fail(TEXT("back to observation"));
                Phase(3);
            }
        } else {
            if(ProbePhase==2 && Ward.Door[5].Travel==1. && Ward.Door[9].Travel==1. && TryAt(Clinic(Dial)))
                Phase(70);
            if(ProbePhase==70 && Ward.Page==2) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck return call PASS"));Phase(71);
            }
            if(ProbePhase==71 && Since()>.32 && TryAt(Clinic(Dial)))Phase(72);
            if(ProbePhase==72 && Since()>.64) {
                if(Ward.Page!=2 || !Ward.Door[5].Open || !Ward.Door[9].Open)return Fail(TEXT("lost receiver after interlock"));
                Phase(73);
            }
            if(ProbePhase==73 && Since()>1.04 && TryAt(Clinic(Dial)))Phase(74);
            if(ProbePhase==74 && !Ward.Page && Closed()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck remote isolation PASS"));Phase(75);
            }
            if(ProbePhase==75 && TryAt(Clinic(L)))Phase(3);
        }
        return;
    }
    if(!Guest) {
        if(ProbePhase==2) {
            if(Me->Fallen || Other->Fallen || !Reach(TEXT("WardDesk"),Me) || !Reach(L,Other))
                return Fail(TEXT("ward entrance"));
            Phase(3);
        }
        if(ProbePhase==3 && Leaf.Travel==1. && Since()>.87) {
            Place(Other,{675,-497,93});
            if(!Reach(TEXT("WardPad_0"),Me) || Leaf.Open)return Fail(TEXT("close observation door"));
            Phase(4);
        }
        if(ProbePhase==4 && Leaf.Travel<.74 && !Leaf.Open) {
            Place(Other,{900,-500,93});Phase(5);
        }
        if(ProbePhase==5 && Since()>.55) {
            if(Leaf.Travel!=1. || !Leaf.Open || !WardObstructed(0) ||
                !Reach(TEXT("WardPad_0"),Me) || !Leaf.Open)return Fail(TEXT("obstructed ward door"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ward clearance PASS"));
            if(!Reach(Id(TEXT("Clip"),(Ward.Bed+1)%4),Me) || Ward.Film ||
                !Reach(Film,Other))return Fail(TEXT("ward card handoff"));
            Phase(6);
        }
        if(ProbePhase==6 && Ward.Film) {
            if(!Reach(TEXT("WardL_2"),Me) || !Ward.Door[2].Open)return Fail(TEXT("radiography door"));
            Phase(7);
        }
        if(ProbePhase==7 && Ward.Door[2].Travel==1.) {
            if(!Reach(TEXT("WardViewer"),Me) || !Ward.Mounted)return Fail(TEXT("mount radiograph"));
            Phase(8);
        }
        if(ProbePhase==8 && Since()>.24) {
            if(Ward.Angle) {
                if(!Reach(TEXT("WardRotary"),Me))return Fail(TEXT("radiograph rotation"));
                Phase(8);
            } else {
                Place(Me,{1725,0,93});
                if(!Reach(TEXT("WardSlide"),Other))return Fail(TEXT("radiograph registration"));
                Phase(9);
            }
        }
        if(ProbePhase==9 && Marked()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared film PASS bed=%d line=%d"),Ward.Bed,Ward.Line);
            if(!Reach(TEXT("WardL_3"),Me) || !Ward.Door[3].Open)return Fail(TEXT("ambulance door"));
            Phase(10);
        }
        if(ProbePhase==10 && Ward.Door[3].Travel==1.) {
            if(!Reach(TEXT("WardCart"),Me) || !Ward.Across)return Fail(TEXT("push gurney"));
            Place(Me,{3100,451,93});Place(Other,{2783,80,93});Phase(11);
        }
        if(ProbePhase==11 && Since()>1.56) {
            if(Ward.Cart<.25 || Ward.Cart>.65)return Fail(TEXT("gurney failed to stop"));
            Place(Other,{3130,-310,93});Phase(12);
        }
        if(ProbePhase==12 && Ward.Cart==1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cart obstruction PASS"));
            if(!Reach(Id(TEXT("Phone"),1-Ward.Line),Me) || Ward.Called)return Fail(TEXT("wrong line"));
            Place(Me,{1150,-1180,93});
            if(!Reach(Id(TEXT("L_"),6+Ward.Line),Other))return Fail(TEXT("access phone bay"));
            Phase(13);
        }
        if(ProbePhase==13 && Ward.Door[6+Ward.Line].Travel==1.) {
            if(!Reach(Phone,Other))return Fail(TEXT("relay dispatch"));
            Phase(14);
        }
        if(ProbePhase==14 && Ward.Called) {
            // Pull the operator out of the room with the nest.
            Place(Other,{1110,510,93});Phase(15);
        }
        if(ProbePhase==15 && Ward.Gate==1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ward line PASS"));
            if(!Reach(TEXT("WardRadio"),Me) || !Ward.Beacon)return Fail(TEXT("ambulance radio"));
            Phase(16);
        }
        if(ProbePhase==16 && Ward.Shutter==1.) {
            if(!Reach(TEXT("WardBus"),Other))return Fail(TEXT("bus stop"));
            Phase(17);
        }
    } else {
        if(ProbePhase==2 && TryAt(Clinic(L)))Phase(3);
        if(ProbePhase==3 && Leaf.Open && Leaf.Travel>.75)Phase(4);
        if(ProbePhase==4 && !Leaf.Open && Leaf.Travel<1.)Phase(5);
        if(ProbePhase==5 && Leaf.Open && Leaf.Travel==1. &&
            FVector::Dist2D(Clinic(L)->GetActorLocation(),WardOrigin.FindRef(L))>83.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ward clearance PASS"));Phase(6);
        }
        if(ProbePhase==6 && TryAt(Clinic(Film)))Phase(7);
        if(ProbePhase==7 && Ward.Film && Clinic(Id(TEXT("Paper"),Ward.Bed))->IsHidden() &&
            Ward.Mounted && Ward.Angle==0 && TryAt(Clinic(TEXT("WardSlide"))))Phase(8);
        if(ProbePhase==8 && !Ward.Read && Since()>.46 && TryAt(Clinic(TEXT("WardSlide"))))Phase(8);
        if(ProbePhase==8 && Marked()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared film PASS bed=%d line=%d"),Ward.Bed,Ward.Line);Phase(9);
        }
        if(ProbePhase==9 && Ward.Across && Ward.Cart>.25 && Ward.Cart<.65)Phase(10);
        if(ProbePhase==10 && Since()>.75 && Ward.Cart>.25 && Ward.Cart<.65 &&
            Clinic(TEXT("WardCart"))->GetActorLocation().Y>181.)Phase(11);
        if(ProbePhase==11 && Ward.Cart==1. && FMath::Abs(Clinic(TEXT("WardCart"))->GetActorLocation().Y)<1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cart obstruction PASS"));Phase(12);
        }
        if(ProbePhase==12 && TryAt(Clinic(Id(TEXT("L_"),6+Ward.Line))))Phase(13);
        if(ProbePhase==13 && Ward.Door[6+Ward.Line].Travel==1. && TryAt(Clinic(Phone)))Phase(14);
        if(ProbePhase==14 && Ward.Called && Ward.Gate>.1 && Ward.Gate<1.)Phase(15);
        if(ProbePhase==15 && Ward.Gate==1. && Ward.Beacon && Ward.Shutter>.1 && Ward.Shutter<1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ward line PASS"));Phase(16);
        }
        if(ProbePhase==16 && Ward.Shutter==1. && TryAt(Clinic(TEXT("WardBus"))))Phase(17);
    }
    return;
}

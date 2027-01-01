// Use live input for the sideways walk, both ends of the line, the
// pressure change and the swim out. Station placements skip open water.
if(InDive) {
    const FVector At=Me->GetActorLocation();
    auto FaceWater=[&](FVector Ray) {
        SetControlRotation(FRotator(-90.*Dive.Tilt(),0,0).UnrotateVector(Ray).Rotation());
        PlaceDiveEye();
    };
    auto UseWater=[&]() {
        Press(Binding(TEXT("Use")));
        FaceWater({0.,-1.,0.}); // holding the crosshair would hide an RPC bug
    };
    auto TapSea=[&](FName Key) {
        auto* Item=Landmark(Key);
        if(!Item || Item->IsHidden())return false;
        FVector Center,Shell;
        Item->GetActorBounds(false,Center,Shell);
        for(double X:{0.,-.36,.36,-.73,.73})for(double Y:{0.,.32,-.32,.69,-.69})
        for(double Z:{0.,.26,-.26,.68,-.68}) {
            FaceWater(Center+Shell*FVector(X,Y,Z)-Me->GetActorLocation());
            if(Me->Aim()!=Item)continue;
            UseWater();
            return true;
        }
        return false;
    };
    if(LateDiver && ProbePhase==2) {
        if(!Dive.Ready() || !HasHarpoon || Dive.Spear || Dive.Breath<95.99 || Dive.Tilt()!=1. || At.Z<990.)
            return Fail(TEXT("late diver received an occupied rig"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dry arrival PASS"));Phase(15);
    }
    if(ProbePhase==2 && Since()>.58 && Me->InSea() && Other->InSea()) {
        if(Dive.Tilt()!=1. || Other->RoomTilt()!=1. || Me->GetCharacterMovement()->CustomMovementMode!=7)
            return Fail(TEXT("sideways gravity"));
        if(Guest) {
            SetControlRotation(FRotator::ZeroRotator);
            MoveKey(Binding(TEXT("Forward")),IE_Pressed);
        } else {
            if(NightTest) {
                Place(Me,{0,35,1028});
                if(!TapSea(TEXT("Torch")) || Satchel.Held()!=DABag::Lamp)return Fail(TEXT("diver's lamp"));
            }
            Place(Me,{0,-27,946});
            if(!TapSea(TEXT("DiveReel")) || !Dive.Tied)return Fail(TEXT("secure lifeline"));
            Place(Me,{0,0,629});
            if(!TapSea(TEXT("DiveDoor")) || !Dive.Open)return Fail(TEXT("tilt door"));
        }
        Phase(3);
    }
    if(Guest && ProbePhase==3 && At.Z<983.) {
        MoveKey(Binding(TEXT("Forward")),IE_Released);
        Phase(4);
    }
    if(ProbePhase==(Guest?4:3) && Dive.Ready() && (Guest || Other->GetActorLocation().Z<989.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dry line PASS z=%.1f"),(Guest?Me:Other)->GetActorLocation().Z);
        if(!Guest)Place(Other,{0,0,629});
        Phase(5);
    }
    if(Guest && ProbePhase==5 && At.Z<660. && TapSea(TEXT("DiveGrip")))Phase(6);
    if(Guest && ProbePhase==6 && Dive.Moving() && Dive.Tilt()<.85 && Dive.Tilt()>.13)Phase(7);
    if((Guest?ProbePhase==7 && Dive.Swimming():ProbePhase==5 && Partner->Dive.Swimming()) &&
       (Guest?Other:Me)->RoomTilt()>.99) {
        if(FMath::Abs((Guest?Me:Other)->GetActorLocation().Z-48.)>8.)return Fail(TEXT("rope endpoint"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck split depth PASS"));
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Pressed);
        Phase(8);
    }
    if(Guest && ProbePhase==8 && At.Z< -313.) {
        MoveKey(Binding(TEXT("Duck")),IE_Released);
        Phase(9);
    }
    if(ProbePhase==(Guest?9:8) && (Guest?Dive.Breath:Partner->Dive.Breath)<94.9 &&
       (Guest?At.Z:Other->GetActorLocation().Z)< -306.) {
        if(!Guest && Dive.Breath!=96.)return Fail(TEXT("shared oxygen"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck tank reserve PASS bar=%.2f z=%.1f"),
            (Guest?Dive.Breath:Partner->Dive.Breath)*2.08,(Guest?At.Z:Other->GetActorLocation().Z));
        Phase(10);
    }
    if(!Guest && ProbePhase==10 && Since()>.48) {
        if(!TapSea(TEXT("DiveGrip")) || !Dive.Moving())return Fail(TEXT("second descent"));
        Phase(11);
    }
    if(ProbePhase==(Guest?10:11) && Dive.Swimming() && Other->Underwater())Phase(12);
    if(ProbePhase<12)return;
    if(Lifeline) {
        // The first pair are already afloat. One has the only harpoon.
        // Join two more players in the tilted room, then sever that client.
        const FVector Island(1680,-986,277);
        if(!Guest && ProbePhase==12) {
            Place(Other,Island);
            Phase(13);
        }
        if(Guest && ProbePhase==12 && FVector::Dist(At,Island)<45. && TapSea(TEXT("DiveSpear")))Phase(13);
        if(ProbePhase==13 && HasHarpoon && (Guest?Dive.Spear:Harpoon.Get()==Partner)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hook secured PASS"));Phase(15);
        }
        if(ProbePhase==15 && HasHarpoon) {
            int Dry=0,SeaCount=0;
            FVector LastDry=FVector::ZeroVector;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(!It->InSea() || It->Fallen)continue;
                ++SeaCount;
                if(It->RoomTilt()<.99)continue;
                if(Dry && FVector::Dist(LastDry,It->GetActorLocation())<70.)return Fail(TEXT("overlapping divers"));
                LastDry=It->GetActorLocation();
                ++Dry;
            }
            if(SeaCount==4 && Dry==2) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck two above two below PASS"));
                Phase(16);
            }
        }
        if(ProbePhase==16 && !HasHarpoon && !Dive.Spear && !Landmark(TEXT("DiveSpear"))->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck loose harpoon PASS"));Phase(17);
        }
        if(!Guest && ProbePhase==17 && Since()>.89) {
            Place(Me,Island);
            if(!TapSea(TEXT("DiveSpear")) || !Dive.Spear || Harpoon.Get()!=this)return Fail(TEXT("replacement diver"));
        }
        if(ProbePhase==17 && HasHarpoon && Guest!=Dive.Spear && Landmark(TEXT("DiveSpear"))->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hook reassigned PASS"));Phase(18);
        }
        return;
    }
    if(DonorTest) {
        if(!Guest && ProbePhase==12) {
            Place(Me,{1735,880,-4010});
            Place(Other,{1735,995,-4010});
            Partner->Dive.Breath=18.;
            Phase(13);
        }
        if(!Guest && ProbePhase==13 && Since()>.42) {
            FaceWater(Other->GetActorLocation()-At);
            if(LowPartner(GetControlRotation().Vector())!=Other)return Fail(TEXT("spare hose"));
            const double Total=Dive.Breath+Partner->Dive.Breath;
            UseWater();
            if(FMath::Abs(Total-Dive.Breath-Partner->Dive.Breath)>.001 || Partner->Dive.Breath!=Dive.Breath)
                return Fail(TEXT("gas conservation"));
            Phase(14);
        }
        if(ProbePhase==(Guest?12:14) && Dive.Breath>45. && Dive.Breath<60.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck coupled air PASS bar=%.2f"),Dive.Breath*2.08);
            Phase(15);
        }
        if(!Guest && ProbePhase==15 && Since()>.65) {
            Dive.Clear=true;
            Place(Other,{828,736,-4815});
            Phase(16);
        }
        if(Guest && ProbePhase==15 && Dive.Clear && TapSea(TEXT("DiveAim")))Phase(16);
        if(!Guest && ProbePhase==16 && PilotLamp.Get()==Partner && AimOccupied) {
            Partner->Dive.Breath=.74;
            Phase(17);
        }
        if(Guest && ProbePhase==16 && Dive.Aiming)Phase(17);
        if(ProbePhase==17 && (Guest?Me:Other)->Fallen && !(Guest?Other:Me)->Fallen && !AimOccupied &&
           (!Guest || Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck diver lost PASS"));
            Phase(18);
        }
        if(!Guest && ProbePhase==18 && Since()>.64) {
            Place(Me,{828,736,-4815});
            if(!TapSea(TEXT("DiveAim")) || PilotLamp.Get()!=this)return Fail(TEXT("lamp reassignment"));
        }
        if(ProbePhase==18 && AimOccupied && (Guest || Dive.Aiming)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck free projector PASS"));Phase(19);
        }
        return;
    }
    if(NightTest) {
        // Both predators are in open water, with different victims.
        if(!Guest && ProbePhase==12) {
            Place(Me,{1547,1496,-4671});
            Place(Other,{2570,310,-761});
            DiverFish={30.,7.,-7.};
            DarkFish={1.5,16.,-51.};
            Press(Binding(TEXT("Switch")));
            if(!(Me->Wear&8))return Fail(TEXT("lamp activation"));
            Phase(13);
        }
        if(Guest && ProbePhase==12 && At.X>2400.) {
            SetControlRotation(FRotator(0,180,0));
            MoveKey(Binding(TEXT("Run")),IE_Pressed);
            MoveKey(Binding(TEXT("Forward")),IE_Pressed);
            Phase(13);
        }
        if(ProbePhase==13 && Dive.Track>0. && Dive.Gleam>0. && JawFocus!=Guest && FinFocus==Guest) {
            if(Guest) {
                MoveKey(Binding(TEXT("Forward")),IE_Released);
                MoveKey(Binding(TEXT("Run")),IE_Released);
            } else if(FinTarget.Get()!=Partner || JawTarget.Get()!=this)return Fail(TEXT("wrong diver"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck split pursuit PASS"));
            Phase(14);
        }
        if(!Guest && ProbePhase==14 && Since()>.71) {
            Press(Binding(TEXT("Switch")));
            if(Me->Wear&8)return Fail(TEXT("lamp still on"));
            Phase(15);
        }
        if(ProbePhase==(Guest?14:15) && !((Guest?Other:Me)->Wear&8) && Since()>.56 && Dive.Gleam>0. && Dive.Track>0.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck dark memory PASS"));
            if(!Guest) {
                Place(Me,{1814,845,-3927});
                Place(Other,{0,0,-365});
            }
            Phase(16);
        }
        if(ProbePhase==16 && !Dive.Gleam && !Dive.Track && !Me->Fallen && !Other->Fallen) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck lost both PASS"));Phase(17);
        }
        return;
    }
    if(!Guest && ProbePhase==12) {
        Place(Other,{3186,200,0});
        Place(Me,{3336,641,-2153});
        Phase(13);
    }
    if(Guest && ProbePhase==12 && At.X>3090. && TapSea(TEXT("DiveGong")))Phase(13);
    if(ProbePhase==13 && Dive.Loose && Dive.Echo>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared gong PASS"));
        if(!Guest) {
            const auto Knot=DADive::Guide::At(2,-13.);
            Place(Other,{100.*Knot.X-72.,100.*Knot.Y,-1300.});
        }
        Phase(32);
    }
    if(Guest && ProbePhase==32 && FMath::Abs(At.Z+1300.)<8. && Since()>.3) {
        const auto Knot=DADive::Guide::At(2,At.Z*.01);
        FaceWater(FVector(Knot.X*100.,Knot.Y*100.,At.Z)-At);
        UseWater();Phase(33);
    }
    if(Guest && ProbePhase==33 && Dive.Grip==2) {
        MoveKey(Binding(TEXT("Duck")),IE_Pressed);Phase(34);
    }
    if(!Guest && ProbePhase==32 && Partner->Dive.Grip==2) {
        if(Dive.Grip)return Fail(TEXT("both divers attached"));
        Phase(34);
    }
    if(ProbePhase==34 && (Guest?At.Z:Other->GetActorLocation().Z)<-1510.) {
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Released);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck lee rope PASS depth=%.2f"),(Guest?At.Z:Other->GetActorLocation().Z)*.01);
        Phase(35);
    }
    if(Guest && ProbePhase==35 && Since()>.42) {
        if(Dive.Grip!=2)return Fail(TEXT("lost lee rope"));
        UseWater();Phase(36);
    }
    if((Guest?ProbePhase==36 && !Dive.Grip:ProbePhase==35 && !Partner->Dive.Grip)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck free hands PASS"));
        if(!Guest) {
            if(!TapSea(TEXT("DiveWinch")) || !Dive.Clear)return Fail(TEXT("mooring cable"));
            Place(Me,{1814,845,-3927});
            Place(Other,{828,736,-4815});
        }
        Phase(14);
    }
    if(ProbePhase==14 && Dive.Clear) {
        if(Guest) {
            if(At.Z< -4750. && TapSea(TEXT("DiveAim")))Phase(15);
        } else if(Since()>.5) {
            if(!TapSea(TEXT("DiveAir")) || !Dive.Charged || Partner->Dive.Charged)return Fail(TEXT("cylinder"));
            Phase(15);
        }
    }
    if(Guest && ProbePhase==15 && Dive.Aiming && Since()>.58) {
        FaceWater({.16,1.,-.28});
        UseWater();
        Phase(16);
    }
    if(ProbePhase==(Guest?16:15) && Dive.Set && !AimOccupied && !Dive.Aiming) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bait release PASS"));
        Phase(17);
    }
    const FVector Tunnel(-1000,-600,-6350);
    if(ProbePhase==17 && Dive.Torn && !Dive.Set) {
        if(!Guest)Place(Other,Tunnel,FRotator(0,180,0));
        Phase(18);
    }
    if(Guest && ProbePhase==18 && FVector::Dist(At,Tunnel)<33.) {
        FaceWater({-1,0,-.06});
        MoveKey(Binding(TEXT("Forward")),IE_Pressed);
        Phase(19);
    }
    if(ProbePhase==(Guest?19:18) && (Guest?AtAirPocket:Partner->AtAirPocket)) {
        if(AtTrialEnd || Dive.Done || (Guest?At:Other->GetActorLocation()).X> -1720.)return Fail(TEXT("early transfer"));
        if(Guest)MoveKey(Binding(TEXT("Forward")),IE_Released);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck air pocket PASS x=%.2f"),(Guest?At:Other->GetActorLocation()).X);
        Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.63) {
        Place(Me,Tunnel,FRotator(0,180,0));
        FaceWater({-1,0,-.06});
        MoveKey(Binding(TEXT("Forward")),IE_Pressed);
        Phase(21);
    }
    // The receiving controller confirms both arrivals on L008.
    return;
}

// Included in CrewProbe to reuse its real key presses, ray checks and
// private profile guard. Only the host selects test positions.
if(InFarm || InTown) {
    if(InFarm) {
        using T=DAHarvest::Threat;
        static bool Replanted=false;
        auto Part=[&](FName Tag){return FarmPieces.FindRef(Tag).Get();};
        if(SoilLoss && Replanted && ProbePhase==2) {
            if(Me->Fallen || Other->Fallen || Farm.Door || Farm.HasBelt || Burrow.Mode!=T::Buried)
                return Fail(TEXT("field wipe left farm state"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck field restart PASS"));Phase(99);
        }
        const FVector Soil(2510,700,93),Track(2520,35,95);
        auto RingSoil=[&](ADAOperator* Who){
            Place(Who,Soil);
            Burrow.At={27.,7.};Burrow.Listen({25.1,7.});
        };
        if(!Guest) {
            if(ProbePhase==2) {
                if(!FieldOnly && Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("field lost equipment"));
                RingSoil(SoilLoss?Me:Other);
                Phase(3);
            }
            if(SoilLoss) {
                if(ProbePhase==3 && Me->Fallen && !Other->Fallen && Observing.Get()==Other) {
                    if(!Reach(TEXT("FarmDoorL"),Other))return Fail(TEXT("living partner at shed"));
                    Phase(4);
                }
                if(ProbePhase==4 && Farm.Store==1 && Burrow.Mode==T::Buried && Since()>3.) {
                    RingSoil(Other);
                    Replanted=true;
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck burrow loss PASS"));Phase(5);
                }
                return;
            }
            if(ProbePhase==3 && Burrow.Mode==T::Strike && Burrow.Warning<.61) {
                if(!OnSoil(Other))return Fail(TEXT("burrow target off soil"));
                Place(Other,Track);Phase(4);
            }
            if(ProbePhase==4 && Burrow.Mode==T::Sinking) {
                if(Other->Fallen || OnSoil(Other))return Fail(TEXT("track did not protect partner"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck field escape PASS"));
                if(!Reach(TEXT("FarmDoorL"),Me))return Fail(TEXT("shed door"));
                Place(Me,{216,0,95});Phase(5);
            }
            if(ProbePhase==5 && Farm.Store==1) {
                if(!Reach(TEXT("FarmBelt"),Other))return Fail(TEXT("field belt"));
                Phase(6);
            }
            if(ProbePhase==6 && Farm.HasBelt && Since()>.43) {
                if(!Farm.Aligned()) {
                    if(!Reach(TEXT("FarmVane"),Me))return Fail(TEXT("pump direction"));
                    Phase(6);
                } else {
                    if(!Reach(TEXT("FarmBrake"),Other))return Fail(TEXT("brake reach"));
                    Phase(7);
                }
            }
            if(ProbePhase==7 && Farm.Pumping) {
                Place(Other,Track);
                if(!Reach(Farm.Low?TEXT("FarmWest"):TEXT("FarmEast"),Me) || Farm.Pressure<=0)
                    return Fail(TEXT("backflow branch"));
                Place(Me,{4260,0,95});Phase(8);
            }
            if(ProbePhase==8 && Since()>.62) {
                if(!Reach(Farm.Low?TEXT("FarmEast"):TEXT("FarmWest"),Me) || !Farm.Draining)
                    return Fail(TEXT("low sluice"));
                Place(Me,{4260,0,95});
                if(!Reach(Farm.Low?TEXT("FarmWest"):TEXT("FarmEast"),Other))return Fail(TEXT("guest bypass reach"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared vane PASS"));Phase(16);
            }
            if(ProbePhase==16 && Farm.Released) {
                Place(Other,Track);
                Phase(17);
            }
            if(ProbePhase==17 && Farm.Rushing() && Since()>1.47) {
                if(Part(TEXT("FarmSpill"))->IsHidden() || Farm.Flush>3.45 || Burrow.Last.Distance(Farm.Pond)>.1)
                    return Fail(TEXT("host diversion did not reach the pond"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bypass PASS"));Phase(9);
            }
            if(ProbePhase==9 && Farm.Doors>=1.) {
                if(!Reach(TEXT("FarmFilm"),Other))return Fail(TEXT("film retrieval"));
                Phase(10);
            }
            if(ProbePhase==10 && Farm.Carry && Farm.Gust()<.57) {
                if(!Reach(TEXT("FarmDry"),Me) || Farm.Drying<=0)return Fail(TEXT("drying rack"));
                Phase(11);
            }
            if(ProbePhase==11 && Since()>.52) {
                if(!Reach(*FString::Printf(TEXT("FarmTape%d"),Farm.Track),Other))return Fail(TEXT("soundtrack reach"));
                Phase(12);
            }
            if(ProbePhase==12 && Farm.Sync) {
                if(Farm.Dry || !Part(TEXT("FarmFilm"))->IsHidden())return Fail(TEXT("film and audio parallel"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared granary PASS"));Phase(13);
            }
            if(ProbePhase==13 && Farm.Dry) {
                if(!Reach(TEXT("FarmProjector"),Me) || !Farm.Playing)return Fail(TEXT("projector reach"));
                Phase(14);
            }
            if(ProbePhase==14 && Farm.Screen==1. && Since()>2.4) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared projector PASS"));Phase(15);
                if(!Reach(TEXT("FarmScreen"),Me))return Fail(TEXT("screen reach"));
            }
        } else {
            if(SoilLoss) {
                if(ProbePhase==2 && Other->Fallen && !Me->Fallen && TryAt(Part(TEXT("FarmDoorL"))))Phase(3);
                if(ProbePhase==3 && Farm.Store==1. && !Me->Fallen) {
                    Replanted=true;
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck burrow loss PASS"));Phase(4);
                }
                return;
            }
            if(ProbePhase==2 && Burrow.Mode==T::Strike && !Part(TEXT("FarmWake"))->IsHidden() && Hunted())Phase(3);
            if(ProbePhase==3 && Burrow.Mode==T::Sinking && !Me->Fallen && !Hunted()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck field escape PASS"));Phase(4);
            }
            if(ProbePhase==4 && Farm.Store==1 && TryAt(Part(TEXT("FarmBelt"))))Phase(5);
            if(ProbePhase==5 && Farm.HasBelt && Part(TEXT("FarmBelt"))->IsHidden() && Farm.Aligned() &&
                TryAt(Part(TEXT("FarmBrake"))))Phase(6);
            if(ProbePhase==6 && Farm.Pumping && Farm.Spin>0 && Farm.Pressure>0 && !Farm.Draining)Phase(7);
            if(ProbePhase==7 && Farm.Draining && TryAt(Part(Farm.Low?TEXT("FarmWest"):TEXT("FarmEast"))))Phase(16);
            if(ProbePhase==16 && Farm.Drain>.23 && Farm.Drain<.87 && Farm.Rushing()) {
                if(Part(TEXT("FarmSpill"))->IsHidden())return Fail(TEXT("guest dry outlet"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared vane PASS"));Phase(17);
            }
            if(ProbePhase==17 && Farm.Released && Farm.Flush==0 && Part(TEXT("FarmSpill"))->IsHidden()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bypass PASS"));Phase(8);
            }
            if(ProbePhase==8 && Farm.Doors==1. && Part(TEXT("FarmWater"))->GetActorLocation().Z<97. &&
                TryAt(Part(TEXT("FarmFilm"))))Phase(9);
            if(ProbePhase==9 && Farm.Carry && Farm.Drying>0 && HeardRecorder==Farm.Track &&
                TryAt(Part(*FString::Printf(TEXT("FarmTape%d"),Farm.Track))))Phase(10);
            if(ProbePhase==10 && Farm.Sync && Farm.Drying>0 && Part(TEXT("FarmFilm"))->IsHidden()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared granary PASS"));Phase(11);
            }
            if(ProbePhase==11 && Farm.Playing && Farm.Screen==1. && !Part(TEXT("FarmSpool"))->IsHidden() &&
                Part(TEXT("FarmVeil"))->GetActorLocation().Z>580.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared projector PASS"));Phase(12);
            }
        }
        return;
    }
    if(InTown) {
        if(StreetDoors.Num()!=4 || Me->Fallen || Other->Fallen)return Fail(TEXT("town arrival"));
        const FVector Camera(2430,0,93),Echo(1476,-89,93);
        if(!Guest) {
            if(ProbePhase==2) {
                if(!Doll.Ready || !Guard.Ready)return Fail(TEXT("missing patrol graph"));
                if(!CastleOnly && !FieldOnly && Partner->Satchel.Held()!=DABag::Lamp)
                    return Fail(TEXT("lost crew lamp at castle"));
                if(!Reach(TEXT("TownPrint"),Other))return Fail(TEXT("town photo"));
                Phase(3);
            }
            if(ProbePhase==3 && Town.Found) {
                if(!Reach(TEXT("TownLeaf0"),Me))return Fail(TEXT("cottage latch"));
                Place(Me,{50,0,93});
                Phase(4);
            }
            if(ProbePhase==4 && FMath::Abs(StreetDoors[0].Angle)>97 && !(Other->Wear&8)) {
                if(!Reach(TEXT("TownHide0"),Other))return Fail(TEXT("cottage shelter"));
                Phase(5);
            }
            if(ProbePhase==5 && Partner->Concealed && Town.Bar()>2.29 && Town.Bar()<3.16) {
                if(Concealed || !Reach(TEXT("TownPiano"),Me) || !Town.Music)return Fail(TEXT("private hiding / long beat"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared cottage PASS"));
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.53) {
                if(!Reach(TEXT("TownTripod"),Other))return Fail(TEXT("camera handle"));
                Phase(7);
            }
            if(ProbePhase==7 && Partner->Aiming && Feedback.Contains(TEXT("没拍全"))) {
                if(Aiming || Town.Exposed)return Fail(TEXT("private shutter release"));
                Place(Other,Camera,FRotator(17,0,0));Phase(8);
            }
            if(ProbePhase==8 && Town.Exposed && !Partner->Aiming) {
                if(Town.Clock<166 || Town.Clock>170)return Fail(TEXT("dusk on shutter"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck tripod shutter PASS"));
                Phase(9);
            }
            if(ProbePhase==9 && Since()>.55) {
                // Two people on opposite sides of the toy. The one behind
                // is closer but must never override the one in its view.
                Place(Me,{2420,-226,93});Place(Other,Echo);
                Doll.Feet={2091,-226,0};Doll.Angle=167;Doll.Repath=0;Doll.Chase=false;
                Town.Clock=196;
                Phase(10);
            }
            if(ProbePhase==10 && Doll.Chase && Since()>.48) {
                if(Doll.Tracked.Get()!=Other || TownSight(Doll) || Town.Sun()!=0)
                    return Fail(TEXT("town rear sight or wrong quarry"));
                if(!Reach(TEXT("TownTripod"),Me) || !Town.Fired || Town.Hold<4.)
                    return Fail(TEXT("night flash from camera"));
                Place(Other,{2700,1100,129});Place(Me,{4600,0,325});
                Phase(21);
            }
            if(ProbePhase==21 && Since()>1.12) {
                if(Town.Hold<=0 || Town.Hold>3.5 || !Doll.Chase || FVector::Dist2D(Doll.Last,Echo)>10.)
                    return Fail(TEXT("escaped during exposure"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck held frame PASS"));
                Phase(11);
            }
            if(ProbePhase==11 && Doll.Survey>3.35) {
                if(FVector::Dist2D(Doll.Last,Echo)>10. || Doll.Chase)
                    return Fail(TEXT("wooden patrol followed hidden player"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck town sight PASS"));Phase(12);
            }
            if(ProbePhase==12 && Since()>.39) {
                if(!Town.Bridge) {
                    if(!Reach(TEXT("TownPrism"),Me))return Fail(TEXT("castle mirror"));
                    Phase(12);
                } else if(Town.Gate==1.) {
                    if(!Reach(TEXT("TownBell"),Other))return Fail(TEXT("clock reach"));
                    AlarmTown(Other->GetActorLocation());
                    Phase(13);
                }
            }
            if(ProbePhase==13 && Town.Decoy>0 && !Guard.Chase && FVector::Dist2D(Guard.Feet,{8920,813,1180})<100.) {
                if(!Reach(TEXT("TownBrake"),Me) || !Town.Stopped)return Fail(TEXT("guard diversion"));
                Phase(14);
            }
            if(ProbePhase==14 && Since()>.5) {
                if(!Reach(Town.Right?TEXT("TownModelRight"):TEXT("TownModelLeft"),Other))
                    return Fail(TEXT("toy tower"));
                Phase(15);
            }
            if(ProbePhase==15 && Town.Set) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck bell diversion PASS"));
                if(!Reach(TEXT("TownCrown"),Me) || !Town.Invited)return Fail(TEXT("throne"));
                Place(Me,{8900,0,1273});
                Place(Other,{10520,-57,1273},FRotator(0,-19,0));
                Phase(16);
            }
            if(ProbePhase==16 && Town.Scale>1.22)Phase(17);
            if(ProbePhase==17 && Town.Opening==1.) {
                if(Toy(TEXT("TownCurtain"))->GetActorEnableCollision())return Fail(TEXT("curtain collision"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared curtain PASS"));Phase(18);
            }
            if(ProbePhase==18 && Since()>.63) {
                Place(Other,{11465,65,1273});Phase(19);
            }
        } else {
            if(ProbePhase==2 && TryAt(Toy(TEXT("TownPrint"))))Phase(3);
            if(ProbePhase==3 && Town.Found && Toy(TEXT("TownPrint"))->IsHidden()) {
                if(Me->Lit())Press(Binding(TEXT("Switch")));
                Phase(4);
            }
            if(ProbePhase==4 && FMath::Abs(StreetDoors[0].Angle)>96 && !Me->Lit() && TryAt(Toy(TEXT("TownHide0"))))Phase(5);
            if(ProbePhase==5 && Concealed && Town.Music) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared cottage PASS"));Phase(6);
            }
            if(ProbePhase==6 && (TryAt(Toy(TEXT("TownTripod"))) || TryAt(Toy(TEXT("TownLens")))))Phase(7);
            if(ProbePhase==7 && Aiming && Since()>.2) {
                SetControlRotation(FRotator(0,159,0));Press(Binding(TEXT("Use")));Phase(8);
            }
            if(ProbePhase==8 && Aiming && Feedback.Contains(TEXT("没拍全")) &&
                FVector::Dist2D(Me->GetActorLocation(),Camera)<6.) {
                SetControlRotation(FRotator(17,0,0));Press(Binding(TEXT("Use")));
                SetControlRotation(FRotator(0,-165,0));Phase(9);
            }
            if(ProbePhase==9 && Town.Exposed && !Aiming && Town.Clock>=166.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck tripod shutter PASS"));Phase(10);
            }
            if(ProbePhase==10 && Town.Night() && Doll.Chase && Doll.Distance>25. && Hunted() && Town.Hold>0)Phase(21);
            if(ProbePhase==21 && Since()>.95 && Town.Fired && Town.Hold>0 && Town.Hold<3.5 && Doll.Chase) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck held frame PASS"));Phase(11);
            }
            if(ProbePhase==11 && Town.Night() && !Doll.Chase && FVector::Dist2D(Doll.Feet,Echo)<85.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck town sight PASS"));Phase(12);
            }
            if(ProbePhase==12 && Town.Gate==1. && BridgeShown && Toy(TEXT("TownGlass"))->GetActorEnableCollision() &&
                TryAt(Toy(TEXT("TownBell"))))Phase(13);
            if(ProbePhase==13 && Town.Decoy>0 && Town.Stopped && !Guard.Chase &&
                TryAt(Toy(Town.Right?TEXT("TownModelRight"):TEXT("TownModelLeft"))))Phase(14);
            if(ProbePhase==14 && Town.Set && Town.Stopped) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck bell diversion PASS"));Phase(15);
            }
            if(ProbePhase==15 && Town.Invited && Me->GetActorLocation().X>10460) {
                SetControlRotation(FRotator(0,-19,0));
                if(Town.Scale>1.29)Phase(16);
            }
            if(ProbePhase>=16 && ProbePhase<=18)SetControlRotation(FRotator(0,159,0));
            if(ProbePhase==16 && Town.Open && Town.Opening==1. && !Toy(TEXT("TownCurtain"))->GetActorEnableCollision())Phase(17);
            if(ProbePhase==17) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared curtain PASS"));Phase(20);
            }
        }
        return;
    }
}

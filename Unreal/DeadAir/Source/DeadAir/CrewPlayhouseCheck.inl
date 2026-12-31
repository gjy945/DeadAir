// Paired editor probes drive real interactions after the host selects
// standable test positions. Moving bases carry both networked capsules.
if(InStage) {
    const FVector SpotDesk(2065,0,93),Back(328,0,93);
    const FVector Mark(3100,370*(Stage.Mark-1),140);
    if(!Guest) {
        if(ProbePhase==2) {
            if(!StageOnly && !FieldOnly && !CastleOnly && Partner->Satchel.Held()!=DABag::Lamp)
                return Fail(TEXT("stage inventory after castle"));
            if(!Reach(TEXT("ShowProgram"),Other))return Fail(TEXT("playbill reach"));
            Phase(3);
        }
        if(ProbePhase==3 && Stage.Read) {
            if(!Reach(TEXT("ShowLeaf0"),Me))return Fail(TEXT("theatre door reach"));
            Place(Me,Back);Phase(4);
        }
        if(ProbePhase==4 && FMath::Abs(StreetDoors[0].Angle)>97.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck playbill PASS"));
            // Mark 1 is under the beam on the first downbeat. The
            // over-network shutter must use the F press before the turn.
            Stage.Mark=1;
            Hunter->Portrait({1500,898,0},FRotator(0,180,0));
            if(!Reach(TEXT("ShowHouse"),Me))return Fail(TEXT("start overture"));
            Place(Me,Back);Place(Other,SpotDesk,{5,0,0});Phase(5);
        }
        if(ProbePhase==5 && Stage.Held) {
            if(!Stage.Clapping() || Stage.Beam()!=1 || !Stage.Catches(1))return Fail(TEXT("follow spot latched late"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck spotlight PASS"));
            Hunter->Portrait(Mark,FRotator(0,180,0));
            Place(Other,{1168,889,93});Phase(51);
        }
        if(ProbePhase==51 && Partner->QuietSeat.Joined) {
            if(QuietSeat.Joined || !Other->bIsCrouched || !Stage.Clapping())return Fail(TEXT("wrong ticket holder"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck guest in audience PASS"));Phase(52);
        }
        if(ProbePhase==52 && !Partner->QuietSeat.Joined && !Other->bIsCrouched) {
            Place(Other,{3330,521,233});
            if(!Reach(TEXT("ShowBrake"),Me))return Fail(TEXT("release scenery"));
            Place(Me,{3670,-763,233});Phase(6);
        }
        if(ProbePhase==6 && Since()>.77) {
            if(Stage.Travel!=0. || FVector::Dist(Hunter->GetActorLocation(),Mark)>1.)
                return Fail(TEXT("flat pushed partner or unfroze actor"));
            Place(Other,{3620,0,233});Phase(7);
        }
        if(ProbePhase==7 && Stage.Travel==1. && StageCovered()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck truck clearance PASS"));
            Phase(8);
        }
        if(ProbePhase==8 && Since()>.55) {
            // Move the lift with a rider already standing on it.
            if(!Reach(TEXT("ShowTrap"),Me) || !Stage.Open)return Fail(TEXT("stage trap reach"));
            Phase(9);
        }
        if(ProbePhase==9 && Stage.Hatch==1. && Since()>1.85) {
            if(!Company->IsHidden() || !Hunter->IsHidden() || FMath::Abs(Other->GetActorLocation().Z+118.)>7.)
                return Fail(TEXT("host sees guest leave lift base"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck stage descent PASS z=%.2f"),Other->GetActorLocation().Z);
            if(!Reach(TEXT("ShowLanding"),Other))return Fail(TEXT("understage phone"));
            Phase(10);
        }
    } else {
        if(ProbePhase==2 && TryAt(Prop(TEXT("ShowProgram"))))Phase(3);
        if(ProbePhase==3 && Stage.Read && FMath::Abs(StreetDoors[0].Angle)>95.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck playbill PASS"));Phase(4);
        }
        if(ProbePhase==4 && Stage.Clapping() && Stage.Mark==1 && Stage.Beam()==1 &&
            FVector::Dist2D(Me->GetActorLocation(),SpotDesk)<10.) {
            SetControlRotation(FRotator(5,0,0));Press(Binding(TEXT("Use")));
            SetControlRotation(FRotator(0,162,0));Phase(5);
        }
        if(ProbePhase==5 && Stage.Held && FVector::Dist2D(Me->GetActorLocation(),FVector(1168,889,93))<15.) {
            SetControlRotation(FRotator::ZeroRotator);
            MoveKey(Binding(TEXT("Duck")),IE_Pressed);Phase(51);
        }
        if(ProbePhase==51 && Me->bIsCrouched && Feedback.Contains(TEXT("当观众"))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck guest in audience PASS"));
            MoveKey(Binding(TEXT("Duck")),IE_Released);Phase(52);
        }
        if(ProbePhase==52 && Stage.Held && Stage.Released && Stage.Travel==0. && !Hunter->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck spotlight PASS"));Phase(6);
        }
        if(ProbePhase==6 && Stage.Travel==1. && StageCovered()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck truck clearance PASS"));Phase(7);
        }
        if(ProbePhase==7 && Stage.Open && Stage.Hatch==1. && Company->IsHidden() &&
            Hunter->IsHidden() && FMath::Abs(Me->GetActorLocation().Z+118.)<7.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck stage descent PASS z=%.2f"),Me->GetActorLocation().Z);Phase(8);
        }
        if(ProbePhase==8 && TryAt(Prop(TEXT("ShowLanding"))))Phase(9);
    }
    return;
}

if(InHotel) {
    using PhaseLift=DAHotel::Lift;
    using FlightPath=DAHotel::Flight;
    const bool HasLamp=!StageOnly && !FieldOnly && !CastleOnly && !HotelOnly;
    const auto Suitcase=FName(*FString::Printf(TEXT("InnCase%d"),Hotel.Guest));
    const int Cab=BoilerLoss?Hotel.Express:1-Hotel.Express;
    const FVector Pit(6800,0,-527),Upper(5110,35,93),ShadeStand(4351,218,93);
    const auto Rider=[&](int I){return FVector(5661,I?120:-120,93);};
    auto PushCar=[&](int I) {
        return TryAt(Inn(I?TEXT("InnButton1"):TEXT("InnButton0"))) ||
               TryAt(Inn(I?TEXT("InnPanel1"):TEXT("InnPanel0")));
    };
    if(!Guest) {
        if(ProbePhase==2) {
            if(HasLamp && Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("hotel inventory after theatre"));
            if(!Reach(TEXT("InnLedger"),Me) || !Hotel.Signed || !Reach(TEXT("InnService"),Other))
                return Fail(TEXT("luggage desk"));
            Phase(3);
        }
        if(ProbePhase==3 && Hotel.Called) {
            const FName Leaf(*FString::Printf(TEXT("InnLeaf%d"),Hotel.Guest*2));
            if(!Reach(Leaf,Me))return Fail(TEXT("guest door"));
            Place(Me,Upper);Phase(4);
        }
        if(ProbePhase==4 && FMath::Abs(StreetDoors[Hotel.Guest*2].Angle)>96.) {
            if(!Reach(Suitcase,Other))return Fail(TEXT("suitcase reach"));
            Phase(5);
        }
        if(ProbePhase==5 && Hotel.Delivered && Hotel.Checked==Hotel.Guest) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck luggage PASS"));
            if(!Reach(TEXT("InnPiano"),Me) || Hotel.Overhead)return Fail(TEXT("ballroom light"));
            if(HasLamp)Place(Other,ShadeStand,FRotator(-3,95,0));
            else if(!Reach(TEXT("InnSide"),Other))return Fail(TEXT("shade switch"));
            Phase(6);
        }
        if(ProbePhase==6 && Hotel.Slide>.78) {
            if(HasLamp && (Hotel.Side || !Partner->RoomLamp))return Fail(TEXT("beam lure"));
            if(!Reach(TEXT("InnTable"),Me) || !Hotel.Key)return Fail(TEXT("key under scout"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck scout lure PASS"));
            Place(Me,Rider(Hotel.Express));
            Place(Other,Upper);Phase(7);
        }
        if(ProbePhase==7 && Hotel.Signal>2.9) {
            if(!PushCar(Hotel.Express) || Hotel.Phase!=PhaseLift::Waiting)return Fail(TEXT("lift took off alone"));
            Place(Other,Rider(Cab));Phase(8);
        }
        if(ProbePhase==8 && Since()>.62) {
            if(!PushCar(Hotel.Express) || Hotel.Phase!=PhaseLift::Closing)return Fail(TEXT("lift dispatch"));
            Phase(9);
        }
        if(ProbePhase==9 && Hotel.Sealed>.45) {
            Place(Other,Upper);Phase(10);
        }
        if(ProbePhase==10 && Since()>.64) {
            if(Hotel.Phase!=PhaseLift::Waiting || Hotel.Depth!=0. || Hotel.Door(0)<1. || Hotel.Door(1)<1.)
                return Fail(TEXT("threshold did not reopen both leaves"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck lift reversal PASS"));
            Place(Other,Rider(Cab));Phase(11);
        }
        if(ProbePhase==11 && Hotel.Down() && Hotel.Back==1.) {
            const auto A=Me->GetActorLocation(),B=Other->GetActorLocation();
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cabs cars=%d express=%d host=%s guest=%s"),
                Hotel.Cabins,Hotel.Express,*A.ToString(),*B.ToString());
            if(Hotel.Car!=Cab || FMath::Abs(A.Z+527.)>8. || FMath::Abs(B.Z-Hotel.Z(Cab)-93.)>8. ||
                (Hotel.Cabins==3)==BoilerLoss || Hotel.Door(Cab)!=0.)return Fail(TEXT("lift rider floor"));
            if(BoilerLoss){UE_LOG(LogTemp,Display,TEXT("CrewCheck shared cab PASS"));}
            else {UE_LOG(LogTemp,Display,TEXT("CrewCheck split cabs PASS"));}
            Phase(12);
        }
        if(ProbePhase==12 && Since()>.61) {
            Place(Me,Pit);
            if(!BoilerLoss) {
                if(!Reach(TEXT("InnRinse"),Other))return Fail(TEXT("reach cold water header"));
                Phase(61);
            } else {Place(Other,{7970,721,-527});Phase(13);}
        }
        if(ProbePhase==61 && Hotel.Spray()) {
            // The other player is still at the valve upstairs. Walk the
            // host through the clear lane on real character movement.
            Place(Me,{7750,721,-527});Phase(63);
        }
        if(ProbePhase==63) {
            const auto At=Me->GetActorLocation();
            if(!Hotel.Spray() || Brood.Hunting() || Since()>3. || FMath::Abs(At.Y-721.)>45.)
                return Fail(TEXT("rinse did not cover partner on foot"));
            if(At.X<7960.)Me->AddMovementInput(FVector::ForwardVector,1.f,true);
            else {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck partner walk PASS cm=%.1f"),At.X-7750.);
                Place(Me,Pit);
                Place(Other,{7970,721,-527});Phase(62);
            }
        }
        if(ProbePhase==62 && Since()>.97) {
            if(Brood.Hunting() || !Plumes.IsValidIndex(2) || !Plumes[2]->IsVisible())
                return Fail(TEXT("moth saw quiet guest through rinse"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cold curtain PASS"));
            // Stay on the same sightline. We can skip the tail of the
            // reservoir in this probe without altering player positions.
            Hotel.Rinse=.51;Phase(13);
        }
        if(ProbePhase==13 && Brood.Mode==FlightPath::Hunt && Since()>.23) {
            if(Matron.Tracked.Get()!=Other)return Fail(TEXT("moth chose wrong passenger"));
            Place(Other,Pit+FVector(-80,0,0));Phase(14);
        }
        if(ProbePhase==14 && Brood.Mode==FlightPath::Search && Brood.Search<3.2) {
            if(FVector::Dist2D(Matron.Feet,FVector(7970,721,-620))>76.)
                return Fail(TEXT("nest abandoned last sighting"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck nest search PASS"));
            if(!Reach(TEXT("InnBait"),Other))return Fail(TEXT("boiler lure switch"));
            Phase(15);
        }
        if(ProbePhase==15 && Brood.Mode==FlightPath::Feeding && Hotel.Lure>0.) {
            // The work lamp draws the moth across the boiler entrance.
            // Step back into the lift corridor while the line bleeds down.
            Place(Other,{6190,-54,-527});
            if(BoilerLoss) {
                // Start in the middle of a live pulse. Let the normal
                // simulation accumulate damage on just one survivor.
                Hotel.Drive=.32;Place(Me,{7480,-820,-527});Phase(16);
            } else {
                if(!Reach(TEXT("InnHandle"),Me) || !Hotel.Diverted)return Fail(TEXT("pressure routing"));
                Place(Me,{6190,54,-527});Phase(17);
            }
        }
        if(ProbePhase==16 && Me->Fallen && Observing.Get()==Other && Partner->Heat==0.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck steam loss PASS"));
            if(!Reach(TEXT("InnHandle"),Other))return Fail(TEXT("remaining engineer"));
            Phase(17);
        }
        if(ProbePhase==17 && (Other->Fallen || (!BoilerLoss && Me->Fallen)))return Fail(TEXT("operator lost while venting"));
        if(ProbePhase==17 && Hotel.CanSpin()) {
            if(!BoilerLoss){UE_LOG(LogTemp,Display,TEXT("CrewCheck valve handoff PASS"));}
            if(!Reach(TEXT("InnStarter"),Other))return Fail(TEXT("fan operator"));
            Phase(18);
        }
        if(ProbePhase==18 && Hotel.Fan && Hotel.Shutter>=1.) {
            if(!Reach(TEXT("InnReceiver"),Other))return Fail(TEXT("fire stair receiver"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hotel stairs PASS"));Phase(19);
        }
    } else {
        if(ProbePhase==2 && Hotel.Signed && TryAt(Inn(TEXT("InnService"))))Phase(3);
        if(ProbePhase==3 && Hotel.Called && FMath::Abs(StreetDoors[Hotel.Guest*2].Angle)>95. &&
            TryAt(Inn(Suitcase)))Phase(4);
        if(ProbePhase==4 && Hotel.Delivered && !Hotel.Overhead) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck luggage PASS"));Phase(5);
        }
        if(ProbePhase==5) {
            if(HasLamp && FVector::Dist2D(Me->GetActorLocation(),ShadeStand)<5.) {
                SetControlRotation(FRotator(-3,95,0));
                if(!Me->Lit())Press(Binding(TEXT("Switch")));
                Phase(6);
            } else if(!HasLamp && TryAt(Inn(TEXT("InnSide"))))Phase(6);
        }
        if(ProbePhase==6 && Hotel.Key && Inn(TEXT("InnKey"))->IsHidden() && Hotel.WingAway()) {
            if(Me->Lit())Press(Binding(TEXT("Switch")));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck scout lure PASS"));Phase(7);
        }
        if(ProbePhase==7 && Hotel.Phase==PhaseLift::Closing && Hotel.Sealed>.09)Phase(8);
        if(ProbePhase==8 && Hotel.Phase==PhaseLift::Waiting && Hotel.Door(Cab)==1.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck lift reversal PASS"));Phase(9);
        }
        if(ProbePhase==9 && Since()>.26 && InsideCar(Cab) && PushCar(Cab))Phase(10);
        if(ProbePhase==10 && Hotel.Down() && Hotel.Back==1. &&
            FMath::Abs(Me->GetActorLocation().Z-Hotel.Z(Cab)-93.)<8.) {
            if(BoilerLoss){UE_LOG(LogTemp,Display,TEXT("CrewCheck shared cab PASS"));}
            else {UE_LOG(LogTemp,Display,TEXT("CrewCheck split cabs PASS"));}
            Phase(11);
        }
        if(ProbePhase==11 && !BoilerLoss && TryAt(Inn(TEXT("InnRinse"))))Phase(61);
        if(ProbePhase==61 && Hotel.Spray() && Hotel.Drained && Plumes.IsValidIndex(2) && Plumes[2]->IsVisible()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cold curtain PASS"));Phase(62);
        }
        if(((BoilerLoss && ProbePhase==11) || (ProbePhase==62 && !Hotel.Spray() && Hotel.Drained)) &&
           Brood.Mode==FlightPath::Hunt && Hunted())Phase(12);
        if(ProbePhase==12 && Brood.Mode==FlightPath::Search) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck nest search PASS"));Phase(13);
        }
        if(ProbePhase==13 && TryAt(Inn(TEXT("InnBait"))))Phase(14);
        if(ProbePhase==14 && (!BoilerLoss || (Other->Fallen && TryAt(Inn(TEXT("InnHandle")))))) {
            if(BoilerLoss){UE_LOG(LogTemp,Display,TEXT("CrewCheck steam loss PASS"));}
            Phase(15);
        }
        if(ProbePhase==15 && Hotel.CanSpin() && TryAt(Inn(TEXT("InnStarter")))) {
            if(!BoilerLoss){UE_LOG(LogTemp,Display,TEXT("CrewCheck valve handoff PASS"));}
            Phase(16);
        }
        if(ProbePhase==16 && Hotel.Shutter>=1. && TryAt(Inn(TEXT("InnReceiver")))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hotel stairs PASS"));Phase(20);
        }
    }
    return;
}

// Two independent applications. Accelerate the climbs between fixtures, but
// let the full slide, the moving assemblies and the players' actions run.
if(InSummit) {
    using S=DASummit::Stage;
    auto Ground=[&](double X,double Y) {
        FVector P(X,Y,0);
        if(!DuneHeight(P))Fail(TEXT("snow floor"));
        return P+FVector(0,0,93);
    };
    auto Mark=[](const TCHAR* Stem,int N){return FName(*FString::Printf(TEXT("Alp%s%d"),Stem,N));};
    if(!Hunter || !Hunter->Ready() || !SandBed.IsValid())return Fail(TEXT("missing climber rig"));
    if(Avalanche) {
        static bool Restarting=false;
        if(Restarting) {
            if(ProbePhase==2 && !Me->Fallen && !Other->Fallen && Rescue.At==S::Camp &&
               !Landmark(TEXT("AlpKit"))->IsHidden() && !Observing.IsValid()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck snow restart PASS"));Phase(25);
            }
            return;
        }
        if(!Guest && ProbePhase==2) {
            Rescue.At=S::Release;Rescue.Occupied=false;
            if(!Reach(TEXT("AlpCharge"),Me) || Rescue.At!=S::Slide)return Fail(TEXT("charge tug"));
            Place(Me,Ground(9000,-600));Place(Other,Ground(8700,-1500));Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Rescue.At==S::CampTwo && (Guest?Other:Me)->Fallen &&
           !(Guest?Me:Other)->Fallen && (Guest || Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck slide survivor PASS"));
            if(!Guest && !Reach(TEXT("AlpTag"),Other))return Fail(TEXT("surviving climber"));
            Phase(4);
        }
        if(Guest && ProbePhase==4 && TryAt(Landmark(TEXT("AlpTag"))))Phase(5);
        if(ProbePhase==(Guest?5:4) && Rescue.At==S::Glacier) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survivor card PASS"));Phase(6);
        }
        if(!Guest && ProbePhase==6 && Since()>.61){Place(Other,{15900,-800,3550});Phase(7);}
        if(ProbePhase>=6 && Other->Fallen && Me->Fallen)Restarting=true;
        return;
    }
    if(PairFlash) {
        if(!Guest && ProbePhase==2) {
            for(auto* Member:{this,Partner}) {
                Member->Satchel.Equip(Member->Satchel.Put(DABag::Lamp));
                Member->RoomLamp=false;Member->SendBag();
            }
            Rescue.At=S::CampTwo;Rescue.Occupied=true;
            Place(Me,Ground(12308,553));Place(Other,Ground(12630,327));Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Hunted() && !Hunter->IsHidden() && Satchel.Held()==DABag::Lamp) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck snow pursuit PASS"));Phase(4);
        }
        if(ProbePhase==4 && (Guest?bool(Other->Wear&8):Since()>.35)) {
            SetControlRotation((SnowDog.Feet+FVector(0,0,57)-Me->Eye->GetComponentLocation()).Rotation());
            RoomPress(3);Phase(5);
        }
        if(ProbePhase==5 && (Me->Wear&8) && (Other->Wear&8) && !Hunted() && Rescue.HoundAwake() &&
           !Me->Fallen && !Other->Fallen && (Guest || RetreatUntil>Rescue.Time)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck two lights PASS"));Phase(6);
        }
        return;
    }
    if(Me->Fallen || Other->Fallen) {
        UE_LOG(LogTemp,Error,TEXT("Alpine loss stage=%d me=%s fallen=%d other=%s fallen=%d"),
            int(Rescue.At),*Me->GetActorLocation().ToString(),Me->Fallen,*Other->GetActorLocation().ToString(),Other->Fallen);
        return Fail(TEXT("unexpected alpine death"));
    }
    if(!Guest && ProbePhase==2) {
        Rescue.Occupied=false;
        if(!Reach(TEXT("AlpKit"),Other))return Fail(TEXT("receiver stand"));
        Phase(3);
    }
    if(Guest && ProbePhase==2 && TryAt(Landmark(TEXT("AlpKit"))))Phase(3);
    if(ProbePhase==3 && Rescue.At==S::Search && !SummitDial().IsEmpty() && Landmark(TEXT("AlpKit"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared beacon PASS cache=%d anchor=%d channel=%d"),Rescue.Pocket,Rescue.GoodAnchor,Rescue.Channel);
        Phase(4);
    }
    if(!Guest && ProbePhase==4 && Since()>.46) {
        if(!Reach(Mark(TEXT("Crust"),Rescue.Pocket),Me) || Rescue.At!=S::Rig)return Fail(TEXT("snow buckle"));
        // Approach both anchors from uphill of the lamp, never from the
        // first bridge plank. The plank is lethal before either clip is set.
        Place(Me,Ground(5450,Rescue.GoodAnchor?658.:942.));
        if(!TryAt(Landmark(Mark(TEXT("Cord"),1-Rescue.GoodAnchor))) || Rescue.At!=S::Rig)return Fail(TEXT("bent post"));
        Place(Other,Ground(5450,Rescue.GoodAnchor?942.:658.));
        Phase(5);
    }
    if(Guest && ProbePhase==4 && Rescue.At==S::Rig && TryAt(Landmark(Mark(TEXT("Cord"),Rescue.GoodAnchor))))Phase(5);
    if(ProbePhase==5 && Rescue.At==S::Crossing) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck secured rope PASS"));
        if(!Guest) {
            Place(Me,Ground(5540,800));MoveKey(Binding(TEXT("Duck")),IE_Pressed);
            Place(Other,{6160,800,1614});
        }
        Phase(6);
    }
    if(!Guest && ProbePhase==6 && Since()>.56 && Belaying) {
        Rescue.Time=FMath::CeilToDouble(Rescue.Time/9.)*9.;
        Other->GetCharacterMovement()->Velocity=FVector(462,0,0);
        Phase(7);
    }
    if(!Guest && ProbePhase==7 && Since()>.32) {
        if(Partner->Tethered() || !Belaying)return Fail(TEXT("protected runner"));
        MoveKey(Binding(TEXT("Duck")),IE_Released);Place(Other,{7420,800,1713});Phase(8);
    }
    if(ProbePhase==(Guest?6:8) && Rescue.At==S::Release && !Tethered()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck belay crossing PASS"));Phase(9);
    }
    if(!Guest && ProbePhase==9 && Since()>.45 && !Me->bIsCrouched) {
        if(!Reach(TEXT("AlpCharge"),Me) || Rescue.At!=S::Slide)return Fail(TEXT("slide trigger"));
        Place(Me,Ground(8700,-1500));Place(Other,Ground(9000,600));Phase(10);
    }
    if(ProbePhase==(Guest?9:10) && Rescue.At==S::Slide && Rescue.SlideAge>4. && Plumes.Num()==7 &&
       !Landmark(TEXT("AlpSlide4"))->IsHidden() && Climber().Occluded) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck moving snow PASS"));Phase(11);
    }
    if(ProbePhase==11 && Rescue.At==S::CampTwo && !Landmark(TEXT("AlpPlug3"))->GetActorEnableCollision()) {
        if(!Guest && !Reach(TEXT("AlpTag"),Other))return Fail(TEXT("card position"));
        Phase(12);
    }
    if(Guest && ProbePhase==12 && TryAt(Landmark(TEXT("AlpTag"))))Phase(13);
    if(ProbePhase==(Guest?13:12) && Rescue.At==S::Glacier) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck tent card PASS"));Phase(14);
    }
    if(!Guest && ProbePhase==14 && Since()>.49) {
        Rescue.Time=6.+15.*FMath::CeilToDouble(Rescue.Time/15.);
        PoseSummit();
        if(!Reach(TEXT("AlpJack0"),Other))return Fail(TEXT("ice valve access"));
        Phase(31);
    }
    // This probe teleports from the tent. Let the client land on the
    // sloped rock and receive the host clock before its single key press.
    if(Guest && ProbePhase==14 && Since()>.92 && Me->GetCharacterMovement()->IsMovingOnGround() &&
       DASummit::Gap(Rescue.Time,0)>2.6 && TryAt(Landmark(TEXT("AlpJack0")))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck valve pressed t=%.3f stance=%s"),Rescue.Time,*Me->GetActorLocation().ToString());
        Phase(31);
    }
    if(ProbePhase==31 && Rescue.ProppedLane==0 && Rescue.BleedAt-Rescue.Time<7.) {
        if(DASummit::Gap(Rescue.Time,0)>.01 || Rescue.Opening(0)<2.3 ||
           Landmark(TEXT("AlpPiston0"))->IsHidden() || SummitPrompt(Landmark(TEXT("AlpJack1"))))
            return Fail(TEXT("ice valve replication"));
        if(!Guest)Place(Me,Ground(15600,-1220));
        Phase(32);
    }
    if(ProbePhase==32 && Since()>.56 && !(Guest?Other:Me)->Fallen && (Guest?Other:Me)->GetActorLocation().X>15500.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ice support PASS width=%.2f"),Rescue.Opening(0));
        if(!Guest)Place(Other,Ground(16760,-1190));
        Phase(Guest?33:15);
    }
    if(ProbePhase==(Guest?33:15) && Rescue.At==S::Relay) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ice crossing PASS"));
        if(!Guest) {
            Place(Me,Ground(17140,-1140));
            if(!Reach(TEXT("AlpDish"),Other))return Fail(TEXT("dish position"));
        }
        Phase(16);
    }
    if(Guest && ProbePhase==16 && TryAt(Landmark(TEXT("AlpDish"))))Phase(17);
    if(ProbePhase==(Guest?17:16) && (Guest?HoldingDish():DishHand.Get()==Partner)) {
        if(!Guest) {
            if(HoldingDish())return Fail(TEXT("host stole dish"));
        }
        Phase(18);
    }
    // Each click is a distinct press, not a burst of inputs in one frame.
    if(!Guest && ProbePhase==18 && Rescue.Dial!=Rescue.Channel && Since()>.17) {
        if(!Reach(TEXT("AlpTune1"),Me))return Fail(TEXT("radio switch"));
        Phase(18);
    }
    if(Guest && ProbePhase==18 && Rescue.Dial==Rescue.Channel) {
        auto Aim=GetControlRotation();
        Aim.Yaw+=FMath::Clamp(FMath::FindDeltaAngleDegrees(Rescue.DishYaw,double(Rescue.Azimuth)),-10.,10.)*Dt*4.;
        SetControlRotation(Aim);
        if(Rescue.Reception()>.985){Press(Binding(TEXT("Use")));Phase(19);}
    }
    if(ProbePhase==(Guest?19:18) && !Rescue.Aiming && Rescue.Reception()>.90) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dish operator PASS"));Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.46) {
        if(!Reach(TEXT("AlpSend"),Me) || Rescue.At!=S::Escape)return Fail(TEXT("send 09"));
        Phase(21);
    }
    if(ProbePhase==(Guest?20:21) && Rescue.At==S::Escape) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck radio reply PASS"));Phase(22);
    }
    if(!Guest && ProbePhase==22 && Since()>.55){Place(Other,{23270,0,5010});Phase(23);}
    return;
}

if(InAerie) {
    using Ride=DAAerie::Ride;
    if(Hunter || Me->Fallen || Other->Fallen || Turntable.Num()!=27) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck cloud rig pursuer=%s fallen=%d/%d parts=%d pawn=%s other=%s"),
            *GetNameSafe(Hunter),int(Me->Fallen),int(Other->Fallen),Turntable.Num(),
            *Me->GetActorLocation().ToString(),*Other->GetActorLocation().ToString());
        return Fail(TEXT("cloud rig"));
    }
    const auto* Runner=Guest?Me:Other;
    const auto At=Runner->GetActorLocation();
    int Rope=0;
    while(Rope<3 && Crossing.LoadFor(Rope)!=1)++Rope;
    if(Rope==3)return Fail(TEXT("missing hoist"));
    const FName Tug(*FString::Printf(TEXT("AirTackle%d"),Rope));
    if(Riggers) {
        // A climber leaves the room while still holding the working line.
        // The remaining three must see the cleat release before the next pull.
        const bool Late=FParse::Param(FCommandLine::Get(),TEXT("DALateRigger"));
        const bool Original=Guest && !Late;
        auto NearRope=[&](){return FVector::Dist2D(Me->GetActorLocation(),FVector(3200,0,453))<55. &&
            Me->GetCharacterMovement()->IsMovingOnGround();};
        if(!Guest && ProbePhase==2) {Place(Other,{3200,0,453});Phase(3);}
        if(Original && ProbePhase==2 && Since()>.49 && NearRope() && TryAt(Landmark(Tug)))Phase(3);
        if(ProbePhase<=3 && !Crossing.LadderDown && Crossing.HeldLine==Rope && MyLine==Original &&
           !Landmark(Tug)->GetActorEnableCollision() && KnotPosition.X>2930.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck occupied hoist PASS held=%d order=%d outlet=%d mine=%d"),
                Crossing.HeldLine,Crossing.Order,Crossing.Outlet,MyLine);
            Phase(4);
        }
        if(Original) {
            if(ProbePhase==4 && Leave) {
                Press(EKeys::Escape);SelectRow(Lines().Num()-2);Press(EKeys::Enter);
                if(Screen!=Page::Leave)return Fail(TEXT("climber exit confirmation"));
                SelectRow(1);Press(EKeys::Enter);Phase(5);
            }
            return;
        }
        if(ProbePhase==4 && Crossing.HeldLine<0 && !MyLine && !Crossing.LadderDown && Landmark(Tug)->GetActorEnableCollision()) {
            if(!Guest) {
                int Online=0;
                for(const auto* Peer:LivingReaders())if(Peer->CanHoldEquipment())++Online;
                if(Online!=3)return;
            }
            UE_LOG(LogTemp,Display,TEXT("CrewCheck released hoist PASS"));Phase(5);
        }
        if(!Guest && ProbePhase==5 && FPaths::FileExists(Private/TEXT("hoist-ready"))) {
            for(auto* Reader:LivingReaders())if(Reader!=this && Reader->CanHoldEquipment()) {
                const FVector Start(3200,0,453);
                Reader->GetPawn()->SetActorLocation(Start,false,nullptr,ETeleportType::TeleportPhysics);
                Reader->ClientSetLocation(Start,FRotator::ZeroRotator);
                break;
            }
            Phase(6);
        }
        if(Late && ProbePhase==5 && NearRope())Phase(7);
        if(Late && ProbePhase==7 && Since()>.38 && TryAt(Landmark(Tug)))Phase(8);
        if(Late && ProbePhase==8 && MyLine && Crossing.HeldLine==Rope) {
            SetControlRotation(FRotator::ZeroRotator);MoveKey(Binding(TEXT("Back")),IE_Pressed);
            UE_LOG(LogTemp,Display,TEXT("CrewCheck new rigger PASS"));Phase(9);
        }
        if(ProbePhase>=5 && ProbePhase<10 && Crossing.HeldLine<0 && !MyLine && Crossing.LadderDown &&
           !Landmark(Tug)->GetActorEnableCollision()) {
            if(ProbePhase==9)MoveKey(Binding(TEXT("Back")),IE_Released);
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hoist handover PASS"));Phase(10);
        }
        return;
    }
    const auto Rider=Guest?CloudRide:Partner->CloudRide;
    if(!Guest && ProbePhase==2) {
        Place(Other,{3200,0,453});Phase(3);
    }
    if(Guest && ProbePhase==2 && Since()>.52 && At.X>3100. && Me->GetCharacterMovement()->IsMovingOnGround() &&
       TryAt(Landmark(Tug)))Phase(3);
    if(ProbePhase==3 && Crossing.HeldLine==Rope && (Guest?MyLine:Hauler.Get()==Partner)) {
        if((!Guest && MyLine) || FVector::Dist(KnotPosition,At)>210.)return Fail(TEXT("wrong rope hand"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck rope operator PASS cord=%d order=%d outlet=%d"),Rope,Crossing.Order,Crossing.Outlet);
        if(Guest){SetControlRotation(FRotator::ZeroRotator);MoveKey(Binding(TEXT("Back")),IE_Pressed);}
        Phase(4);
    }
    if(ProbePhase==4 && Crossing.LadderDown && Crossing.HeldLine<0 && !MyLine &&
       !Landmark(Tug)->GetActorEnableCollision()) {
        if(Guest)MoveKey(Binding(TEXT("Back")),IE_Released);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ladder locked PASS"));Phase(5);
    }
    if(!Guest && ProbePhase==5 && Since()>.6){Place(Other,{3373,0,453});Phase(6);}
    if(Guest && ProbePhase==5 && At.X>3300. && TryAt(Landmark(TEXT("AirClimb0"))))Phase(6);
    if(ProbePhase==6 && Rider==Ride::Ladder && At.Z>650 && At.Z<1010) {
        if((Guest?Other:Me)->GetActorLocation().Z>300. || (!Guest && Bridging()))return Fail(TEXT("two riders on ladder"));
        Phase(7);
    }
    if(ProbePhase==7 && Rider==Ride::Free && At.X>3560. && At.Z>1070.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private ascent PASS"));Phase(8);
    }
    if(!Guest && ProbePhase==8 && Since()>.42){Place(Other,{4320,-1100,1093});Phase(9);}
    if(Guest && ProbePhase==8 && At.Y< -1010. && TryAt(Landmark(TEXT("AirGlass"))))Phase(9);
    if(Guest && ProbePhase==9 && Binoculars()) {
        SetControlRotation((FVector(6500,-1800,1526)-Me->Eye->GetComponentLocation()).Rotation());
        if(Crossing.Saw && Me->Eye->FieldOfView<32.){Press(Binding(TEXT("Use")));Phase(10);}
    }
    if(ProbePhase==(Guest?10:9) && Rider==Ride::Free && (Guest?Crossing.Saw:Partner->Crossing.Saw) && Me->Eye->FieldOfView>82.) {
        if(!Guest && Crossing.Saw)return Fail(TEXT("shared scope leaked"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck lantern sight PASS"));Phase(11);
    }
    auto Board=[&](int N){return FVector(5660.,(Crossing.Mark(N)-1)*258.,1095.);};
    if(!Guest && ProbePhase==11 && Since()>.46){Place(Me,Board(0));Phase(12);}
    if(!Guest && ProbePhase==12 && Crossing.Progress==1 && Since()>.4){Place(Other,Board(1));Phase(13);}
    if(!Guest && ProbePhase==13 && Crossing.Progress==2 && Since()>.4){Place(Me,Board(2));Phase(14);}
    if(ProbePhase==(Guest?11:14) && Crossing.Freed()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck three boards PASS"));Phase(15);
    }
    if(!Guest && ProbePhase==15 && Since()>.55) {
        Place(Me,{5870,0,1093});
        if(!TryAt(Landmark(TEXT("AirLatch"))) || !Crossing.Swinging)return Fail(TEXT("free pivot"));
        Place(Me,{5400,0,1093});Place(Other,{5870,0,1093});Phase(16);
    }
    if(Guest && ProbePhase==15 && Crossing.Swinging && Crossing.Rotation>.11 && At.X>5800.) {
        Press(Binding(TEXT("Use")));Phase(16);
    }
    if(ProbePhase==16 && Crossing.Swinging && Crossing.Rotation>1.23 && !Landmark(TEXT("AirHinge"))->GetActorEnableCollision())Phase(17);
    if(Guest && ProbePhase==17 && Crossing.Aligned() && Since()>.5) {
        Press(Binding(TEXT("Use")));Phase(18);
    }
    if(Guest && ProbePhase==18 && Crossing.Swinging && Since()>1.)Phase(17);
    if(ProbePhase==(Guest?18:17) && Crossing.Docked() && Landmark(TEXT("AirHinge"))->GetActorEnableCollision()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bridge brake PASS"));Phase(19);
    }
    if(!Guest && ProbePhase==19 && Since()>.53){Place(Other,{8420,0,1093});Phase(20);}
    if(ProbePhase==(Guest?19:20) && Crossing.Across && At.X>8210.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared landing PASS"));Phase(21);
    }
    if(!Guest && ProbePhase==21 && Since()>.58){Place(Other,{8520,0,1093});Phase(22);}
    if(Guest && ProbePhase==21 && At.X>8480. && TryAt(Landmark(TEXT("AirGrip0"))))Phase(22);
    if(ProbePhase==22 && Rider==Ride::Bars && At.X>9410. && At.X<9990.) {
        if(Guest)Press(Binding(TEXT("Use")));
        Phase(23);
    }
    if(ProbePhase==23 && Rider==Ride::Free && At.X>9300. && At.Z<840.)Phase(24);
    if(ProbePhase==24 && At.X>8350. && At.X<8480. && At.Z>1070.) {
        if((Guest?Other:Me)->GetActorLocation().X>6000. || !Crossing.Docked())return Fail(TEXT("shared recovery"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private bars PASS"));Phase(25);
    }
    if(!Guest && ProbePhase==25 && Since()>.55){Place(Other,{11500,0,1093});Phase(26);}
    if(Guest && ProbePhase==25 && At.X>11410. && TryAt(Landmark(TEXT("AirListen"))))Phase(26);
    if(Guest && ProbePhase==26 && Rider==Ride::UpperSeat)
        SetControlRotation((FVector(12850,100.*DAAerie::Jetty(Crossing.Outlet),752)-At).Rotation());
    if(ProbePhase==26 && Crossing.Heard && Rider==Ride::UpperSeat) {
        if((Guest && SeatDrop<45.f) || (!Guest && (SeatDrop!=0.f || Bridging())))return Fail(TEXT("shared seat"));
        if(!Crossing.Drifting())return Fail(TEXT("missing bench gust"));
        const auto* Leaf=Landmark(FName(*FString::Printf(TEXT("AirLoose%d_0"),Crossing.Outlet)));
        if(!Leaf || Leaf->IsHidden() || Leaf->GetActorLocation().X<=11700.)return Fail(TEXT("missing moving leaf"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck wind release PASS lane=%d age=%.2f x=%.1f"),
            Crossing.Outlet,Crossing.GustAge(),Leaf->GetActorLocation().X);
        UE_LOG(LogTemp,Display,TEXT("CrewCheck listening post PASS"));
        if(Guest)Press(Binding(TEXT("Use")));
        Phase(27);
    }
    if(!Guest && ProbePhase==27 && Since()>.55 && Rider==Ride::Free) {
        Place(Other,{13200,100.*DAAerie::Jetty(Crossing.Outlet),635});
        Other->GetCharacterMovement()->SetMovementMode(MOVE_Falling);Phase(28);
    }
    return;
}

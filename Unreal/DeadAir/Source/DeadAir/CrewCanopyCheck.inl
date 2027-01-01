// Start on the floor of the tree. Movement on the moving cable and the
// chute, aim, lens heat, water, sounds, and exit all run in the game.
if(InGrove) {
    const FVector Feet=Me->GetActorLocation();
    const int ArmSide=Grove.Wet;
    auto Stand=[&](ADAOperator* Who,FVector Where) {
        Place(Who,Where);
        if(Who==Me)Me->Eye->SetWorldLocation(Where+FVector(0,0,70));
    };
    auto Tap=[&](FName Key){return TryAt(Landmark(Key));};
    auto Label=[&](const TCHAR* A,const TCHAR* B){return FName(ArmSide<0?A:B);};
    const FName Disk=Label(TEXT("BudLensA"),TEXT("BudLensB"));
    if(BerryCrew) {
        if(!Guest && ProbePhase==2 && LivingReaders().Num()==4 && Since()>1.) {
            int Index=0;
            for(auto* Reader:LivingReaders()) {
                auto* P=CastChecked<ADAOperator>(Reader->GetPawn());
                const FVector Seat=Reader==this?FVector(1362,0,208):FVector(1431,68.*(Index++-1),208);
                P->GetCharacterMovement()->StopMovementImmediately();
                P->SetActorLocation(Seat,false,nullptr,ETeleportType::TeleportPhysics);
                Reader->ClientSetLocation(Seat,FRotator::ZeroRotator);
            }
            Phase(3);
        }
        if(!Guest && ProbePhase==3 && Since()>.64 && Tap(TEXT("BudHandle")))Phase(4);
        if(ProbePhase==(Guest?2:4) && Grove.Aboard && Grove.T>.33) {
            const auto P=Grove.Basket();
            int Count=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(FVector::Dist(It->GetActorLocation(),FVector(100.*P.X,100.*P.Y,100.*P.Z+109.6))<226.)++Count;
                if(*It!=Me && FVector::Dist2D(It->GetActorLocation(),Feet)<54.)return Fail(TEXT("overlapping basket riders"));
            }
            if(Count!=4 || !BasketSlot)return Fail(TEXT("missing basket rider"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck four harnesses PASS slot=%d"),BasketSlot);Phase(5);
        }
        if(ProbePhase==5 && Grove.AtTop() && !Grove.Aboard && Feet.Z>1975. && Me->GetCharacterMovement()->IsMovingOnGround()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck canopy landing PASS"));Phase(6);
        }
        return;
    }
    if(PairLight) {
        if(!Guest && ProbePhase==2 && Since()>.61) {
            for(auto* Peer:{this,Partner}) {
                Peer->Satchel.Equip(Peer->Satchel.Put(DABag::Lamp));
                Peer->RoomLamp=false;Peer->SendBag();Peer->Protection=0.;
            }
            Stand(Me,{6070,500,2008});Stand(Other,{6220,400,2008});Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && SnowDog.Pursuit && Satchel.Held()==DABag::Lamp) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck canopy scent PASS"));Phase(4);
        }
        auto Flash=[&](){
            SetControlRotation((SnowDog.Feet+FVector(0,0,61)-Me->Eye->GetComponentLocation()).Rotation());
            RoomPress(3);
        };
        // Sight extends to 18.5 m, but the torch only reaches 13.3 m.
        // On a long join the dog may be at the far end of its patrol.
        // Wait until both players can light its face. Do not change the
        // path, move the hound or relax the live hit test.
        auto InBeam=[&](ADAOperator* Observer) {
            const auto Head=SnowDog.Feet+FVector(0,0,61);
            const auto Eye=Observer->GetActorLocation()+FVector(0,0,70);
            return FVector::DistSquared2D(Head,Eye)<1160.*1160. &&
                !GetWorld()->LineTraceTestByChannel(Head,Eye,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Observer));
        };
        if(!Guest && ProbePhase==4 && Since()>.25 && SnowDog.Pursuit && InBeam(Me) && InBeam(Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck paired range %.1f %.1f"),
                FVector::Dist2D(SnowDog.Feet,Me->GetActorLocation()),FVector::Dist2D(SnowDog.Feet,Other->GetActorLocation()));
            Flash();Phase(5);
        }
        if(ProbePhase==(Guest?4:5) && ((Guest?Other:Me)->Wear&8) && SnowDog.Pursuit) {
            if(!Guest && BeamUntil<Grove.Time)return;
            UE_LOG(LogTemp,Display,TEXT("CrewCheck one flash PASS"));Phase(6);
        }
        if(Guest && ProbePhase==6 && Since()>.14) {Flash();Phase(7);}
        if(ProbePhase==(Guest?7:6) && (Other->Wear&8) && (Me->Wear&8) && !SnowDog.Pursuit &&
           !Me->Fallen && !Other->Fallen && (Guest || RetreatUntil>Grove.Time)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck paired flashes PASS"));Phase(8);
        }
        return;
    }
    if(OrphanLens) {
        if(!Guest && ProbePhase==2 && Since()>.71) {
            Stand(Me,{5587.,1456.*ArmSide,2008.});Stand(Other,{6397.,1550.*ArmSide,2008.});
            if(!Tap(Label(TEXT("BudTapeA"),TEXT("BudTapeB"))))return Fail(TEXT("call before glass"));
            Phase(3);
        }
        if(Guest && ProbePhase==2 && Feet.X>6300. && Grove.Lure>0. && Tap(Disk))Phase(3);
        if(ProbePhase==3 && GlassBusy && bool(Grove.Lens)==Guest) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck mirror claimed PASS"));Phase(4);
        }
        return;
    }
    if(Me->Fallen || Other->Fallen)return Fail(TEXT("lost in canopy"));
    if(!Guest && ProbePhase==2 && Since()>.62) {
        Stand(Me,{1054.,57.*ArmSide,105.});Stand(Other,{1362.,0.,210.});
        if(!Tap(Label(TEXT("BudGateA"),TEXT("BudGateB"))) || Grove.Choice!=ArmSide)
            return Fail(TEXT("choice of cable"));
        Phase(3);
    }
    if(Guest && ProbePhase==2 && Feet.X>1320. && Grove.Choice==ArmSide && Tap(TEXT("BudHandle")))Phase(3);
    if(ProbePhase==3 && Grove.Direction>0 && Grove.T>.33) {
        if(Grove.Aboard!=Guest || Grove.Arm!=ArmSide || (Guest?Feet.Z<372.:Feet.Z>240.))return Fail(TEXT("wrong passenger"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck separate basket PASS"));Phase(4);
    }
    if(ProbePhase==4 && Grove.AtTop() && !Grove.Aboard && (Guest?Feet.Z>1970.:Other->GetActorLocation().Z>1970.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck upper stop PASS"));Phase(5);
    }
    if(!Guest && ProbePhase==5 && Since()>.61) {
        Stand(Me,{5587.,1456.*ArmSide,2008.});Stand(Other,{6397.,1550.*ArmSide,2008.});
        if(!Tap(Label(TEXT("BudTapeA"),TEXT("BudTapeB"))))return Fail(TEXT("tape release"));
        Phase(6);
    }
    if(ProbePhase==(Guest?5:6) && Grove.Chorus>0. && Grove.Lure>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck tree chorus PASS"));Phase(7);
    }
    if(Guest && ProbePhase==7 && Feet.X>6300. && Tap(Disk))Phase(8);
    if(Guest && ProbePhase==8 && Grove.Lens==ArmSide) {
        MoveKey(Binding(TEXT("Back")),IE_Pressed);
        MoveKey(Binding(ArmSide<0?TEXT("Left"):TEXT("Right")),IE_Pressed);Phase(9);
    }
    if(Guest && ProbePhase==9 && Grove.SpotZ<.194) {
        MoveKey(Binding(TEXT("Back")),IE_Released);Phase(10);
    }
    if(Guest && ProbePhase==10 && Grove.SpotY*ArmSide>-.20) {
        MoveKey(Binding(ArmSide<0?TEXT("Left"):TEXT("Right")),IE_Released);Phase(11);
    }
    if(ProbePhase==(Guest?11:7) && Grove.Pipe && !Grove.Lens && !GlassBusy) {
        if(!Grove.OnTarget() || Grove.Lure<=0.)return Fail(TEXT("reflected light or distraction"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared sun PASS"));Phase(12);
    }
    if(!Guest && ProbePhase==12 && Since()>.5) {
        Stand(Other,{5612.,-85.,2008.});Stand(Me,{5525.,17.,2008.});Phase(13);
    }
    if(Guest && ProbePhase==12 && Feet.X<5700. && Grove.Pressure>.79 && Tap(TEXT("BudCup")))Phase(13);
    if(ProbePhase==13 && JarOut && Grove.Ladle==Guest && Landmark(TEXT("BudCup"))->IsHidden()) {
        auto* Curtain=Landmark(Label(TEXT("BudVeilA"),TEXT("BudVeilB")));
        auto* OtherArch=Landmark(Label(TEXT("BudVeilB"),TEXT("BudVeilA")));
        if(!Curtain || !OtherArch || Curtain->IsHidden() || !OtherArch->IsHidden() ||
           Curtain->GetActorEnableCollision() || !Grove.CrossesWater({61.,ArmSide*15.5,19.6},{57.,ArmSide*15.5,20.6}))
            return Fail(TEXT("shared rainfall"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck wet arch PASS side=%d"),int(ArmSide));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck rain vessel PASS"));Phase(14);
    }
    if(!Guest && ProbePhase==14 && Since()>.62) {Stand(Other,{5525.,17.,2008.});Phase(15);}
    if(Guest && ProbePhase==14 && Feet.X<5570. && Tap(TEXT("BudRun")))Phase(15);
    if(ProbePhase==15 && (Guest?Grove.Stream>.32:Partner->Grove.Stream>.32)) {
        if(Guest?!Grove.Ladle:Grove.Heavy())return Fail(TEXT("slide carried the wrong player"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck separate chute PASS"));
        if(!Guest && !Tap(TEXT("BudRun")))return Fail(TEXT("second slide"));
        Phase(16);
    }
    if(!Guest && ProbePhase==16 && Grove.Stream<0. && Feet.Z<200. && Other->GetActorLocation().Z<200.) {
        Stand(Other,{2523.,-47.,111.});Phase(17);
    }
    if(Guest && ProbePhase==16 && Grove.Stream<0. && Feet.X<2600. && Tap(TEXT("BudHeart")))Phase(17);
    if(ProbePhase==17 && Grove.Restored && !Grove.Ladle && !JarOut && Grove.Drip>=1.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck spring restored PASS"));Phase(18);
    }
    if(!Guest && ProbePhase==18 && Since()>.57) {
        if(!Reach(TEXT("BudWell"),Me))return Fail(TEXT("well reach"));
        Phase(19);
    }
    if(ProbePhase==(Guest?18:19) && Feedback.Contains(TEXT("等人到齐")) && !AtTrialEnd && !Grove.Complete) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck spring assembly PASS"));Phase(20);
    }
    if(!Guest && ProbePhase==20 && Since()>.73) {
        Stand(Other,{3920.,30.,53.});
        if(!Tap(TEXT("BudWell")))return Fail(TEXT("spring departure"));
        Phase(21);
    }
    return;
}

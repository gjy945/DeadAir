// Included by the editor-only station checks to share their physical
// capsule flood and line-of-sight interaction probes.
bool ADADesk::CheckHotel(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Hall)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Name) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("HotelCheck failure %s"),Name);
        Valid&=Pass;
    };
    Require(Matron.Ready && Matron.Graph.Size()>500,TEXT("route through plant"));
    for(auto Name:{TEXT("InnFog0"),TEXT("InnFog1"),TEXT("InnMist")}) {
        auto* Steam=Inn(Name);
        Require(Steam && Steam->IsHidden() && !Steam->GetActorEnableCollision(),TEXT("no dry steam or solid plume"));
    }
    Require(StreetDoors.Num()==6 && Plumes.Num()==3 && Inn(TEXT("InnRinse")) && Inn(TEXT("InnCold")),TEXT("laundry header, two hot outlets and a cold jet"));
    for(auto Id:{TEXT("InnLedger"),TEXT("InnService"),TEXT("InnTable"),TEXT("InnTiles"),TEXT("InnPiano"),
        TEXT("InnSide"),TEXT("InnKey"),TEXT("InnHandle"),TEXT("InnBait"),TEXT("InnStarter"),
        TEXT("InnCar0"),TEXT("InnCar1"),TEXT("InnPanel0"),TEXT("InnPanel1"),TEXT("InnShutter"),TEXT("InnReceiver"),
        TEXT("InnGlow0"),TEXT("InnGlow1"),TEXT("InnRoof0"),TEXT("InnRoof1"),TEXT("InnButton0"),TEXT("InnButton1")})
        Require(Inn(Id)!=nullptr,Id);
    for(const auto& Clip:BayClips)Require(IsValid(Clip.Value),*Clip.Key.ToString());
    for(int I=0;I<2;++I) for(auto* Part:{TEXT("Imago"),TEXT("ForeL"),TEXT("ForeR"),TEXT("HindL"),TEXT("HindR")})
        Require(Inn(FName(*FString::Printf(TEXT("InnMoth%d%s"),I,Part)))!=nullptr,Part);
    if (!Valid) return false;
    const FVector Start=Agent->GetActorLocation();
    TArray<FVector> Area;
    auto Flood=[&](const TCHAR* Step,FVector Here) {
        Agent->SetActorLocation(Here);
        Area=ReachableFloor(World,Agent,false,true);
        FBox Bounds(ForceInit);
        for(const auto& P:Area) Bounds+=P;
        UE_LOG(LogTemp,Display,TEXT("HotelCheck %s count=%d min=%s max=%s"),Step,Area.Num(),*Bounds.Min.ToString(),*Bounds.Max.ToString());
        Require(Area.Num()>30 && Area.Num()<46000,Step);
    };
    auto UseFrom=[&](FName Id,const TArray<FVector>& Floor) {
        auto* Target=Inn(Id);
        FVector From;FRotator Look;
        bool Pass=Target && CanReach(World,Target,Agent,Floor,&From,&Look);
        if (Pass) {
            Agent->SetActorLocation(From);
            Agent->Eye->SetWorldRotation(Look);
            Pass=Agent->Aim()==Target;
            if(Pass) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Look+FRotator(0,153,0));
        }
        Require(Pass,*Id.ToString());
    };
    auto Touch=[&](FName Id){UseFrom(Id,Area);};
    auto Near=[&](FVector Mark,double Dist) {
        return Area.ContainsByPredicate([&](const FVector& P){return FVector::Dist(P,Mark)<Dist;});
    };
    Hotel.Guest=Transfer?2:1;Hotel.Express=0;
    Flood(TEXT("reception"),Start);
    Require(!CanReach(World,Inn(TEXT("InnCase1")),Agent,Area),TEXT("shut doors block cases"));
    Require(!CanReach(World,Inn(TEXT("InnPanel0")),Agent,Area),TEXT("lift locked"));
    Touch(TEXT("InnLedger")); Touch(TEXT("InnService"));
    Require(Hotel.Signed && Hotel.Called,TEXT("register and false porter"));
    for(int I=0;I<6;++I) {
        const FName Id(*FString::Printf(TEXT("InnLeaf%d"),I));
        Touch(Id);
        Agent->SetActorLocation(Start);
        for(int J=0;J<10;++J) TickHotel(.08f);
    }
    for(const auto& Door:StreetDoors) Require(FMath::Abs(Door.Angle)>95,TEXT("hinge after glancing away"));
    Flood(TEXT("guest floor"),Start);
    for(int I=0;I<3;++I) {
        const FName Case(*FString::Printf(TEXT("InnCase%d"),I));
        Require(CanReach(World,Inn(Case),Agent,Area),*Case.ToString());
        Require(Near({1800.+800.*I,580,0},181),TEXT("service room floor"));
    }
    Touch(TEXT("InnCase0"));
    Require(!Hotel.Delivered,TEXT("wrong guest rejected"));
    Touch(Transfer?TEXT("InnCase2"):TEXT("InnCase1"));
    Require(Hotel.Delivered,TEXT("correct baggage slip"));
    Touch(TEXT("InnTable")); Require(!Hotel.Key,TEXT("cannot lift a guarded key"));
    Touch(TEXT("InnPiano"));
    Require(!Hotel.Overhead,TEXT("overhead switched off"));
    if (Transfer) {
        if (!Agent->Lit()) Agent->ToggleTorch();
        Agent->SetActorLocation({4351,218,93});
        Agent->Eye->SetWorldRotation((FVector(4308,663,142)-Agent->Eye->GetComponentLocation()).Rotation());
    } else Touch(TEXT("InnSide"));
    const FVector Scout=Inn(TEXT("InnMoth0Imago"))->GetActorLocation();
    const FQuat Wing=Inn(TEXT("InnMoth0ForeL"))->GetActorQuat();
    for(int J=0;J<95;++J) TickHotel(.09f);
    if (Transfer) Agent->ToggleTorch();
    Require(Hotel.WingAway() && FVector::Dist(Scout,Inn(TEXT("InnMoth0Imago"))->GetActorLocation())>460 &&
        !Wing.Equals(Inn(TEXT("InnMoth0ForeL"))->GetActorQuat(),.001),TEXT("articulated scout changes perch"));
    Touch(TEXT("InnTable"));
    Require(Hotel.Key && Inn(TEXT("InnKey"))->IsHidden(),TEXT("room key in pocket"));
    for(int J=0;J<36;++J)TickHotel(.1f);
    Flood(TEXT("lifts open"),Start);
    const int Car=Transfer?1:0;
    const double Y=Car?120.:-120.;
    auto Inside=Area.FilterByPredicate([&](const FVector& P){return P.X>5605 && P.X<5710 && FMath::Abs(P.Y-Y)<72;});
    const FName CarPanel=Car?TEXT("InnPanel1"):TEXT("InnPanel0");
    Require(Near({5660,120,0},83) && Near({5660,-120,0},83),TEXT("both cabs walkable"));
    UseFrom(Transfer?FName(TEXT("InnButton1")):CarPanel,Inside);
    Require(Hotel.Car==Car && Hotel.Wrong()==Transfer,TEXT("selected from inside"));
    if(!Valid) return false;
    Agent->SetActorLocation({5661,Y,93});
    auto* Movement=Agent->GetCharacterMovement();
    Movement->StopMovementImmediately();
    Movement->SetMovementMode(MOVE_Walking);
    for(int J=0;J<396;++J) {
        TickHotel(1.f/60);
        Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
    }
    const FVector Low=Agent->GetActorLocation();
    UE_LOG(LogTemp,Display,TEXT("HotelCheck cab=%d actor=%s deck=%.2f grounded=%d"),Car,*Low.ToString(),Hotel.Z(),Movement->IsMovingOnGround());
    Require(Hotel.Down() && Hotel.Back==1. && FMath::Abs(Low.Z-Hotel.Z()-92)<5. && Movement->IsMovingOnGround(),TEXT("ride to stop"));
    Flood(TEXT("arrival"),Low);
    Require(!Near({5000,5,0},277),TEXT("no floor leak"));
    Require(Near({6700,0,-620},165),TEXT("arrival opens to boiler room"));
    Require(FMath::Abs(Inn(Car?TEXT("InnGlow1"):TEXT("InnGlow0"))->GetActorLocation().Z-Hotel.Z()-185)<.1
        && FMath::Abs(Inn(Car?TEXT("InnRoof1"):TEXT("InnRoof0"))->GetActorLocation().Z-Hotel.Z()-243)<.1,TEXT("lit ceiling follows car"));
    Require(FMath::Abs(Inn(CarPanel)->GetActorLocation().Z-Hotel.Z()-99)<.1,TEXT("control panel stays with cab"));
    if (Transfer) {
        Require(Near({6130,185,-300},81),TEXT("laundry"));
        Touch(TEXT("InnRinse"));
        Require(Hotel.Drained && !Hotel.Spray(),TEXT("cold tank responds to a single press"));
        Hotel.Tick(.62);PoseHotel();
        Require(Hotel.Spray() && Plumes[2]->IsVisible() && !Inn(TEXT("InnMist"))->IsHidden(),TEXT("cold plume fills right aisle"));
        const auto Left=Hotel.Rinse;
        Touch(TEXT("InnRinse"));
        Require(Hotel.Rinse==Left,TEXT("header tank cannot be refilled"));
        UE_LOG(LogTemp,Display,TEXT("HotelCheck laundry tap, plume and spent tank checked"));
        Agent->SetActorLocation({6110,130,-207});
        for(int J=0;J<290 && Agent->GetActorLocation().Y<1080;++J) {
            Agent->AddMovementInput(FVector::RightVector,1.,true);
            Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
        }
        Movement->StopMovementImmediately();
        const auto End=Agent->GetActorLocation();
        UE_LOG(LogTemp,Display,TEXT("HotelCheck linen chute %s"),*End.ToString());
        Require(End.Z<-515 && End.Y>1070 && Movement->IsMovingOnGround(),TEXT("descend chute"));
    }
    Require(!CanReach(World,Inn(TEXT("InnReceiver")),Agent,Area),TEXT("fire curtain shut"));
    // A creature that loses sight still has to fly to the last visible
    // position. The boilers must block both its vision and the shortcut.
    if (!Transfer) {
        const FVector SeenAt(7970,721,-527);
        const FVector Hidden(6800,0,-527);
        Agent->SetActorLocation(SeenAt);
        const auto Dry=Hotel;
        Hotel.Drained=true;Hotel.Rinse=12.;PoseHotel();
        FlyHotel(.05);
        Require(!Brood.Hunting() && Plumes[2]->IsVisible() && !Inn(TEXT("InnMist"))->IsHidden(),TEXT("spray hides a quiet passenger"));
        Hotel=Dry;PoseHotel();
        Require(Inn(TEXT("InnMist"))->IsHidden(),TEXT("spray clears on the same tick as sight"));
        FlyHotel(.05);
        UE_LOG(LogTemp,Display,TEXT("HotelCheck wet and clear line of sight checked"));
        Require(Brood.Mode==DAHotel::Flight::Hunt && FVector::Dist2D(Matron.Last,SeenAt)<1.,TEXT("nest sees the near lane"));
        Agent->SetActorLocation(Hidden);
        FlyHotel(.05);
        Require(Brood.Mode==DAHotel::Flight::Hunt && FVector::Dist2D(Matron.Last,SeenAt)<1.,TEXT("boiler conceals retreat"));
        for (int J=0;J<45 && Brood.Mode==DAHotel::Flight::Hunt;++J) FlyHotel(.05);
        Require(Brood.Mode==DAHotel::Flight::Search && FVector::Dist2D(Matron.Feet,SeenAt)<76.,TEXT("search last sighting"));
        for (int J=0;J<79;++J) FlyHotel(.05);
        Require(Brood.Mode==DAHotel::Flight::Search,TEXT("keeps searching"));
        for (int J=0;J<10;++J) FlyHotel(.05);
        Require(Brood.Mode==DAHotel::Flight::Return,TEXT("breaks off search"));
        for (int J=0;J<77;++J) FlyHotel(.05);
        Require(Brood.Mode==DAHotel::Flight::Watch,TEXT("returned to nest"));
        // Land a signal on the visible side of the boiler. A running
        // player at contact range still takes priority over the light.
        Agent->SetActorLocation(SeenAt);
        Agent->Eye->SetWorldRotation(FRotator(-86,180,0));
        Require(Toss(DABag::Signal),TEXT("portable signal thrown"));
        TickGear(1.25f);
        Agent->SetActorLocation(Hidden);
        const FVector LitAt=LightBait();
        const double InitialDistance=FVector::Dist2D(Matron.Feet,LitAt);
        for(int J=0;J<8;++J)FlyHotel(.04);
        Require(!LitAt.IsZero() && Brood.Mode==DAHotel::Flight::Feeding &&
            FVector::Dist2D(Matron.Feet,LitAt)<InitialDistance-35.,TEXT("moth approaches real signal"));
        const FVector Before=Matron.Feet;
        Agent->SetActorLocation(Before+FVector(-78.,0.,93.));
        FlyHotel(.05);
        Require(Caught(),TEXT("nest contact"));
        TickGear(15.f);
        ResetHotel();
        Require(!Caught() && Hotel.Key && Hotel.Down() && Agent->GetActorLocation().Z<-500.
            && Matron.Feet.Equals(Before,.01),TEXT("retry at lower landing without moving moth"));
        UE_LOG(LogTemp,Display,TEXT("HotelCheck search=4.2s retry at %s"),*Agent->GetActorLocation().ToString());
    }
    Touch(TEXT("InnBait"));
    Require(Hotel.Lure>0,TEXT("work lamp decoy"));
    const FVector StartFlight=Matron.Feet;
    const FVector LampEdge(6664,-740,-620);
    Require(!Matron.Graph.Free(StartFlight,LampEdge),TEXT("straight flight blocked"));
    double Travel=0.;
    Agent->SetActorLocation({7070,0,-527});
    for (int J=0;J<290 && FVector::Dist2D(Matron.Feet,LampEdge)>48.;++J) {
        const FVector Last=Matron.Feet;
        FlyHotel(.04);
        const double Distance=FVector::Dist(Last,Matron.Feet);
        Travel+=Distance;
        if (Distance>13. || !Matron.Graph.Free(Last,Matron.Feet)) {
            Require(false,TEXT("decoy flight sweeps and speed"));break;
        }
    }
    UE_LOG(LogTemp,Display,TEXT("HotelCheck lure path=%.1f direct=%.1f left=%.1f"),Travel,
        FVector::Dist2D(StartFlight,LampEdge),FVector::Dist2D(Matron.Feet,LampEdge));
    Require(FVector::Dist2D(Matron.Feet,LampEdge)<49. && Travel>FVector::Dist2D(StartFlight,LampEdge),TEXT("detour to work lamp"));
    Touch(TEXT("InnHandle"));
    Require(Hotel.Diverted,TEXT("steam diverted"));
    Agent->SetActorLocation({7090,0,-527});
    for(int I=0;I<84 && !Caught();++I) TickHotel(.09f);
    Require(Hotel.CanSpin() && !Caught(),TEXT("line relieved"));
    Touch(TEXT("InnStarter"));
    Require(Hotel.Fan && !Hotel.PipeOn() && !Hotel.Spray(),TEXT("exhaust"));
    for(int I=0;I<20;++I) TickHotel(.1f);
    Require(Hotel.Shutter==1. && !Caught(),TEXT("fire curtain raised"));
    Flood(TEXT("fire stair"),{8570,-142,-527});
    Require(Near({9110,1016,-300},112),TEXT("upper landing"));
    Agent->SetActorLocation({9100,-34,-527});
    Movement->StopMovementImmediately();
    Movement->SetMovementMode(MOVE_Walking);
    for (int J=0;J<330 && Agent->GetActorLocation().Y<967;++J) {
        Agent->AddMovementInput(FVector::RightVector,1.,true);
        Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
    }
    Movement->StopMovementImmediately();
    const FVector Landing=Agent->GetActorLocation();
    UE_LOG(LogTemp,Display,TEXT("HotelCheck walked stair %s"),*Landing.ToString());
    Require(Landing.Y>960 && FMath::Abs(Landing.Z+208)<5 && Movement->IsMovingOnGround(),TEXT("ascend fire stair on foot"));
    Touch(TEXT("InnReceiver"));
    Require(Hotel.Finished && Screen==Page::Play,TEXT("stairs to next level"));
    return Valid;
}

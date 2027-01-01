// Connected players use the bound action and immediately look away. Positions
// between fixtures are shortened here only, not in gameplay or the movement test.
auto SightLine=[&](AActor* Distant) {
    if(!Distant)return false;
    const auto Look=(Distant->GetActorLocation()-Me->Eye->GetComponentLocation()).Rotation();
    SetControlRotation(Look);Me->Eye->SetWorldRotation(Look);
    Press(Binding(TEXT("Use")));
    const auto Away=FRotator(0,Look.Yaw+170,0);
    SetControlRotation(Away);Me->Eye->SetWorldRotation(Away);
    return true;
};
if(InAirport) {
    using P=DAAir::Phase;
    auto Tag=[](const TCHAR* Id,int I){return FName(*FString::Printf(TEXT("Air%s%d"),Id,I));};
    const int Sign=DAAir::Sector(Air.Wing);
    const auto Case=Tag(TEXT("Case"),Air.Bag),CheckDesk=Tag(TEXT("Check"),Air.Row);
    if(Hunter || Me->Fallen || Other->Fallen)return Fail(TEXT("wrong arrivals"));
    if(ProbePhase==2) {
        if(!StubSign.IsValid() || !StampSign.IsValid() || !DeskSigns[Air.Row].IsValid() ||
           !DeskSigns[Air.Row]->Text.ToString().Contains(FString::FromInt(Air.Flight(Air.Row))) ||
           !StubSign->Text.ToString().Contains(FString::FromInt(DAAir::Number(Air.Bag))))return Fail(TEXT("pass mismatched with boards"));
        if(!Guest && !Layover) {
            // Put the correct suitcase on the near straight and leave the
            // belt running while the second process locates and clicks it.
            // Direct starts can spend part of the first carousel lap loading.
            // Move to the next matching instant. The peer clock never rewinds.
            const double Near=2.-Air.Bag*DAAir::Cycle/6.;
            Air.Time=Near+DAAir::Cycle*FMath::CeilToDouble((Air.Time+.5-Near)/DAAir::Cycle);
            PoseAirport();
            Place(Other,{390,-525,93});
        }
        Phase(3);
    }
    if(Guest && ProbePhase==3 && !Layover && Since()>.45 && TryAt(AirPart(Case))) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck carousel click bag=%d time=%.3f y=%.1f"),Air.Bag,Air.Time,AirPart(Case)->GetActorLocation().Y);
        Phase(4);
    }
    if(ProbePhase==(Guest && !Layover?4:3) && Air.Step>=P::Directory && AirPart(Case)->IsHidden()) {
        if(Air.InLost!=Layover)return Fail(TEXT("bag route"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bag receipt PASS bag=%d row=%d wing=%d tail=%d minute=%d"),Air.Bag,Air.Row,Air.Wing,Air.Tail,Air.Minute);
        if(!Guest) {
            if(!Layover && !Reach(TEXT("AirDesk"),Me))return Fail(TEXT("baggage desk"));
            if(!Reach(CheckDesk,Other))return Fail(TEXT("check-in placement"));
        }
        Phase(5);
    }
    if(Guest && ProbePhase==5 && Air.Step==P::CheckIn && TryAt(AirPart(CheckDesk)))Phase(6);
    if(ProbePhase==(Guest?6:5) && Air.Step==P::Ascent) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck shared manifest PASS"));
        if(!Guest)Place(Other,{2805,-DAAir::Rail,93});
        Phase(7);
    }
    const auto Rider=(Guest?Me:Other)->GetActorLocation();
    if(ProbePhase==7 && Rider.X>3160 && Rider.X<3720 && Rider.Z>177 && Rider.Z<521)Phase(8);
    if(ProbePhase==8 && Air.Step==P::Meeting && Rider.Z>575 && Rider.X>4050) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck escalator ascent PASS x=%.1f z=%.1f"),Rider.X,Rider.Z);
        Phase(9);
    }
    if(!Guest && ProbePhase==9 && Since()>.42) {
        Place(Other,{4890,Sign*2130.,593});
        Air.Arm=Air.Minute+.09;
        Phase(10);
    }
    if(!Guest && ProbePhase==10 && Since()>.61) {
        if(!Air.Slow(Partner->AirportPosition()) || Air.Arm>Air.Minute+.55 ||
           !Reach(Tag(TEXT("Brake"),Air.Wing),Me) || Air.Step!=P::Survey)return Fail(TEXT("clock mat and brake"));
        Phase(11);
    }
    if(ProbePhase==(Guest?9:11) && Air.Step==P::Survey && Air.Dial()==Air.Minute) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck clock brake PASS"));
        if(!Guest && !Reach(Tag(TEXT("Scope"),Air.Wing),Other))return Fail(TEXT("camera stand"));
        Phase(12);
    }
    if(Guest && ProbePhase==12 && TryAt(AirPart(Tag(TEXT("Scope"),Air.Wing))))Phase(13);
    if(ProbePhase==(Guest?13:12) && (Guest?Air.Viewing:Partner->Air.Viewing)) {
        if(!Guest && (Air.Viewing || Me->Eye->FieldOfView<82))return Fail(TEXT("borrowed zoom"));
        if(!Guest)Place(Other,{7845,2500.*Sign,593});
        Phase(14);
    }
    if(ProbePhase==14 && Since()>.61 && (!Guest || Me->Eye->FieldOfView<50.)) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private lens PASS"));
        if(Guest && !SightLine(AirPart(Tag(TEXT("Tail"),(Air.Tail+1)%3))))return Fail(TEXT("other tail"));
        Phase(15);
    }
    if(Guest && ProbePhase==15 && Since()>.44) {
        if(Air.Step!=P::Survey || !Air.Viewing || !SightLine(AirPart(Tag(TEXT("Tail"),Air.Tail))))return Fail(TEXT("photo ray"));
        Phase(16);
    }
    if(ProbePhase==(Guest?16:15) && Air.Step==P::Cross && !Air.Viewing) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck aircraft photo PASS"));
        if(!Guest) {
            Air.Time=7.*FMath::CeilToDouble(Air.Time/7.);
            Place(Other,{DAAir::XWalk,1120.*Sign,593});
        }
        Phase(17);
    }
    if(ProbePhase==17 && Air.Direction==Sign && Air.Camera>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck scanner reverse PASS"));
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Pressed);
        Phase(18);
    }
    if(!Guest && ProbePhase==18 && Other->bIsCrouched && Since()>.52) {
        Place(Other,{DAAir::XWalk,1510.*Sign,553});
        Air.Time=7.*FMath::CeilToDouble(Air.Time/7.);Air.Camera=0.;
        if(!Reach(Tag(TEXT("Reverse"),Air.Wing),Me))return Fail(TEXT("belt reset"));
        Phase(19);
    }
    if(ProbePhase==(Guest?18:19) && Air.Direction==-Sign && (Guest?Me:Other)->bIsCrouched &&
       Rider.Y*Sign<928 && Rider.Y*Sign>565 && Air.Sweeping() && Air.Camera==0.)Phase(20);
    if(ProbePhase==20 && Air.Revealed && Air.Step>=P::Endorse && StampSign->IsVisible()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck low crossing PASS"));
        if(Guest)MoveKey(Binding(TEXT("Duck")),IE_Released);
        else if(!Reach(Case,Other))return Fail(TEXT("checked bag stand"));
        Phase(25);
    }
    if(Guest && ProbePhase==25 && Since()>.46 && !Me->bIsCrouched && TryAt(AirPart(Case)))Phase(26);
    if(ProbePhase==(Guest?26:25) && Air.Dispatched && Air.Travel>304 && Air.Travel<790) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck checked bag PASS distance=%.1f"),Air.Travel);
        if(!Guest) {
            Air.Time=7.*FMath::CeilToDouble(Air.Time/7.)+4.5;
            Place(Me,{DAAir::XWalk,2192.*Sign,593});
        }
        Phase(27);
    }
    if(ProbePhase==27 && Air.Scanned && Air.Cover>1.7 && Air.Camera==0. && !Air.Sweeping() &&
       Air.Direction==-Sign && AirPart(Tag(TEXT("Beam"),Air.Wing))->IsHidden() &&
       !AirPart(Tag(TEXT("Glow"),Air.Wing))->IsHidden() && AirPart(Case)->GetActorLocation().Y*Sign<1000.) {
        const auto* Passenger=Guest?Other:Me;
        if(!Passenger->bIsCrouched && Passenger->GetActorLocation().Y*Sign<939.) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck upright crossing PASS cover=%.3f wing=%d"),Air.Cover,Air.Wing);
            Phase(28);
        }
    }
    if(ProbePhase==28 && Since()>.82) {
        if(!Guest && !Reach(Tag(TEXT("Press"),(1-Air.Wing)*3+Air.Code()),Me))return Fail(TEXT("press accepted"));
        Phase(21);
    }
    if(ProbePhase==21 && !Guest && Air.Step==P::Depart && Since()>.57) {
        if(!Reach(TEXT("AirReader"),Me) || Air.Countdown>1000.)return Fail(TEXT("boarding"));
        if(!Reach(TEXT("AirReader"),Other))return Fail(TEXT("reader placement"));
        Phase(22);
    }
    if(Guest && ProbePhase==21 && Air.Step==P::Depart && Air.Countdown<1001. && TryAt(AirPart(TEXT("AirReader"))))Phase(22);
    if(ProbePhase==22 && Air.Step==P::Tunnel && Air.Open==1. && BoardSign->Text.ToString()==TEXT("OPEN") &&
       FMath::Abs(AirPart(TEXT("AirGate0"))->GetActorLocation().Y)>300) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck boarding gate PASS"));Phase(23);
    }
    if(!Guest && ProbePhase==23 && Since()>.55) {
        Place(Other,{10570,0,593});Phase(24);
    }
    return;
}

if(InDesert) {
    using S=DAErg::Step;
    if(Spirits.Num()!=4 || Hunter || !SandBed.IsValid())return Fail(TEXT("desert cast"));
    auto Mark=[](const TCHAR* Id,int I){return FName(*FString::Printf(TEXT("Erg%s%d"),Id,I));};
    auto Ground=[&](double X,double Y) {
        FVector Here(X,Y,0);
        if(!DuneHeight(Here))Fail(TEXT("dune floor"));
        return Here+FVector(0,0,93);
    };
    if(Caravan) {
        // The first pair finish the water puzzle before the other two enter.
        // No ordering assumption about the two UDP connections. Their
        // actual positions determine who operates the compass and rope.
        static TWeakObjectPtr<ADAOperator> First,Surveyor,Rigger;
        const bool Late=FParse::Param(FCommandLine::Get(),TEXT("DALateSurveyor"));
        if(!Guest && ProbePhase==2) {
            First=Other;
            if(!Reach(TEXT("ErgBottle"),Me))return Fail(TEXT("camp supplies"));
            for(auto Id:{TEXT("ErgDraw"),TEXT("ErgPour"),TEXT("ErgDrain"),TEXT("ErgPour"),TEXT("ErgDraw"),TEXT("ErgPour")})
                if(!Reach(Id,Me))return Fail(TEXT("water before join"));
        }
        if(ProbePhase==2 && Erg.Measured && !Erg.Aligned && Erg.At==S::Survey &&
           Erg.Large==4 && Erg.Small==3 && Erg.Water==3 && Landmark(TEXT("ErgBottle"))->IsHidden() &&
           !Landmark(TEXT("ErgLevel0"))->IsHidden() && !Landmark(TEXT("ErgLevel1"))->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck measured camp PASS key=%d star=%d late=%d"),Erg.Key,Erg.Star,int(Late));
            Phase(3);
        }
        if(!Guest && ProbePhase==3 && FPaths::FileExists(Private/TEXT("camp-ready"))) {
            auto Readers=LivingReaders();
            if(Readers.Num()!=4 || !First.IsValid())return Fail(TEXT("missing passenger"));
            Surveyor.Reset();Rigger.Reset();
            for(auto* Desk:Readers) {
                if(Desk->Erg.Water!=3)return Fail(TEXT("dry late arrival"));
                if(Desk==this || Desk->GetPawn()==First.Get())continue;
                (Surveyor.IsValid()?Rigger:Surveyor)=CastChecked<ADAOperator>(Desk->GetPawn());
            }
            // Guest loading can outlast the first calm spell. The compass
            // sits beside a den. Set the approach within a clear period
            // without winding back either peer's clock. The sandfall case
            // covers a deliberately occupied den and the real water cost.
            const double Cycle=FMath::Fmod(Erg.Time,109.);
            if(Cycle>21. && Cycle<73.)Erg.Time+=73.-Cycle;
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survey weather start=%.2f arrival=%.2f"),Erg.Time,Cycle);
            if(!Rigger.IsValid() || !Surveyor.IsValid() || !Reach(TEXT("ErgBearing"),Surveyor.Get()))
                return Fail(TEXT("late compass position"));
            Phase(4);
        }
        // After a test-only warp onto a steep ridge, let the capsule find
        // its floor before aiming. The input itself is still a single tap.
        auto Arrived=[&](FName Tag) {
            auto* Target=Landmark(Tag);
            if(!Target || FVector::DistSquared2D(Me->GetActorLocation(),Target->GetActorLocation())>FMath::Square(280.) ||
               !Me->GetCharacterMovement()->IsMovingOnGround())return false;
            if(ProbePhase==3) {Phase(8);return false;}
            if(ProbePhase!=8 || Since()<.32)return false;
            return TryAt(Target);
        };
        if(Late && !Erg.Aligned && Arrived(TEXT("ErgBearing"))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck joined compass PASS"));Phase(4);
        }
        if(!Guest && ProbePhase==4 && Erg.At==S::Court && Erg.Aligned) {
            if(!Surveyor.IsValid() || Surveyor->Fallen)return Fail(TEXT("lost compass operator"));
            // Return the reader to the oasis while the other player rigs the line.
            Place(Surveyor.Get(),Ground(4375.,-3750.));
            if(!Reach(Mark(TEXT("Channel"),Erg.Key),Me))return Fail(TEXT("four player channel"));
            Phase(5);
        }
        if(!Guest && ProbePhase==5 && Erg.At==S::Rope && Erg.Float==1.) {
            if(!Rigger.IsValid() || !Reach(TEXT("ErgLine"),Rigger.Get()))return Fail(TEXT("late rope position"));
            Phase(6);
        }
        if(Late && Erg.At==S::Rope && Erg.Float==1. && Arrived(TEXT("ErgLine"))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck joined rope PASS"));Phase(5);
        }
        if(ProbePhase<7 && Erg.At==S::Signal && Erg.Aligned && Erg.Measured && Erg.Water==3 &&
           Landmark(TEXT("ErgLine"))->IsHidden() && !Me->Fallen) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck camp relay PASS"));Phase(7);
        }
        return;
    }
    if(Heatwave) {
        static bool Reopening=false;
        if(Reopening) {
            if(ProbePhase==2 && !Me->Fallen && !Other->Fallen && Erg.At==S::Camp && Erg.Water==0 &&
               !Landmark(TEXT("ErgBottle"))->IsHidden() && !Observing.IsValid()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck camp restart PASS"));Phase(30);
            }
            return;
        }
        if(ProbePhase==2 && !Guest) {
            if(!Reach(TEXT("ErgBottle"),Me))return Fail(TEXT("camp setup"));
            Place(Me,Ground(3000,-1460));
            Erg.Time=206.;Erg.Heat=.9999;
            Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && (Guest?Other:Me)->Fallen && !(Guest?Me:Other)->Fallen &&
           Erg.At==S::Survey && Erg.Water==3 && (Guest?Erg.Heat<.1:Observing.Get()==Other)) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck separate heat PASS"));
            if(!Guest && !Reach(TEXT("ErgBearing"),Other))return Fail(TEXT("exposure survivor stand"));
            Phase(4);
        }
        if(Guest && ProbePhase==4 && TryAt(Landmark(TEXT("ErgBearing"))))Phase(5);
        if(ProbePhase==(Guest?5:4) && Erg.Aligned) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck survivor compass PASS"));Phase(6);
        }
        if(!Guest && ProbePhase==6 && Since()>.5)Partner->Erg.Heat=.9999;
        if(ProbePhase==6 && Other->Fallen && Me->Fallen)Reopening=true;
        return;
    }
    if(Sandfall) {
        auto& Ghost=Spirits[3];
        if(ProbePhase==2 && !Guest) {
            if(!Reach(TEXT("ErgBottle"),Me))return Fail(TEXT("get water"));
            Place(Me,Ground(13280,-1110));
            Place(Other,Ground(Ghost.Home.X-484,Ghost.Home.Y+512));
            Erg.Time=44.;Ghost.Angle=133.;Phase(3);
        }
        if(ProbePhase==(Guest?2:3) && Erg.InStorm && Erg.Water==3 && Ghost.Pursuit && Ghost.Body->IsVisible() &&
           FVector::Dist2D(Ghost.Feet,Ghost.Home)>39.) {
            if(!Guest && Ghost.Quarry.Get()!=Other)return Fail(TEXT("target in shelter"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck storm contact PASS"));Phase(4);
        }
        if(Guest && ProbePhase==4) {
            const auto Look=(Ghost.Feet+FVector(0,0,132)-Me->Eye->GetComponentLocation()).Rotation();
            SetControlRotation(Look);Me->Eye->SetWorldRotation(Look);
            if(DesertAction(Me->Aim()).Id!=DAErg::Thing::Splash)return Fail(TEXT("spray visibility"));
            Press(Binding(TEXT("Use")));SetControlRotation(FRotator(0,Look.Yaw+153,0));Phase(5);
        }
        if(ProbePhase==(Guest?5:4) && Ghost.Wet && !Ghost.Pursuit && !Ghost.Body->IsVisible() && Erg.InStorm) {
            if(Erg.Water!=(Guest?2:3) || Me->Fallen || Other->Fallen)return Fail(TEXT("stolen water"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck water rescue PASS"));
            if(Guest) {
                const FRotator Down(-78.,26.,0.);
                SetControlRotation(Down);Me->Eye->SetWorldRotation(Down);
                if(DesertAction(Me->Aim()).Id!=DAErg::Thing::Soak)return Fail(TEXT("ground throw"));
                Press(Binding(TEXT("Use")));SetControlRotation(FRotator::ZeroRotator);
            }
            Phase(9);
        }
        if(ProbePhase==9 && Erg.Pool[0].Until>Erg.Time && Erg.InStorm) {
            const auto& Patch=Erg.Pool[0];
            if(Erg.Water!=(Guest?1:3) || !WetSand ||
                !Erg.Blocked({Patch.Centre.X-315.,Patch.Centre.Y},{Patch.Centre.X+315.,Patch.Centre.Y}))
                return Fail(TEXT("shared wet ground"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck wet crossing PASS x=%.1f y=%.1f water=%d remaining=%.2f"),
                   Patch.Centre.X,Patch.Centre.Y,Erg.Water,Patch.Until-Erg.Time);
            if(!Guest && !Reach(TEXT("ErgCache2"),Other))return Fail(TEXT("spare water"));
            Phase(6);
        }
        if(Guest && ProbePhase==6 && TryAt(Landmark(TEXT("ErgCache2"))))Phase(7);
        if(ProbePhase==(Guest?7:6) && Erg.Water==3 && (Guest || Partner->Erg.Water==3) && Ghost.Wet) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck individual refill PASS"));Phase(8);
        }
        return;
    }
    if(Me->Fallen || Other->Fallen)return Fail(TEXT("survey injury"));
    if(ProbePhase==2) {
        if(!Guest && !Reach(TEXT("ErgBottle"),Other))return Fail(TEXT("canteen stand"));
        Phase(3);
    }
    if(Guest && ProbePhase==3 && TryAt(Landmark(TEXT("ErgBottle"))))Phase(4);
    if(ProbePhase==(Guest?4:3) && Erg.At==S::Survey && Erg.Water==3 && Landmark(TEXT("ErgBottle"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck canteens PASS key=%d star=%d"),Erg.Key,Erg.Star);
        if(!Guest) {
            if(!Reach(TEXT("ErgBearing"),Other))return Fail(TEXT("compass stand"));
            for(auto Id:{TEXT("ErgDraw"),TEXT("ErgPour"),TEXT("ErgDrain"),TEXT("ErgPour"),TEXT("ErgDraw"),TEXT("ErgPour")})
                if(!Reach(Id,Me))return Fail(TEXT("measure"));
        }
        Phase(5);
    }
    if(Guest && ProbePhase==5 && Erg.Measured && !Erg.Aligned && TryAt(Landmark(TEXT("ErgBearing"))))Phase(6);
    // One replication interval can include the companion's channel press.
    // The measured volumes, visible water and compass stay latched in Rope.
    if(ProbePhase==(Guest?6:5) && (Erg.At==S::Court || Erg.At==S::Rope) && Erg.Aligned && Erg.Measured && Erg.Large==4 && Erg.Small==3 &&
        !Landmark(TEXT("ErgLevel0"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bearing and water PASS"));
        if(!Guest && !Reach(Mark(TEXT("Channel"),Erg.Key),Me))return Fail(TEXT("short column"));
        Phase(7);
    }
    if(ProbePhase==7 && Erg.At==S::Rope && Erg.Float==1.) {
        if(!Guest && !Reach(TEXT("ErgLine"),Other))return Fail(TEXT("well placement"));
        Phase(8);
    }
    if(Guest && ProbePhase==8 && TryAt(Landmark(TEXT("ErgLine"))))Phase(9);
    if(ProbePhase==(Guest?9:8) && Erg.At==S::Signal && Landmark(TEXT("ErgLine"))->IsHidden()) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck well rope PASS"));Phase(10);
    }
    if(!Guest && ProbePhase==10 && Since()>.52 && Erg.Now().Wind>.7) {
        if(!Reach(TEXT("ErgPeg"),Me) || Erg.At!=S::Stars)return Fail(TEXT("gust"));
        Place(Me,Ground(9300,2190));Phase(11);
    }
    if(ProbePhase==(Guest?10:11) && Erg.At==S::Stars && Erg.InStorm && Erg.Flag==1. && Erg.Plume>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck signal gust PASS"));
        if(!Guest && !Reach(TEXT("ErgScope"),Other))return Fail(TEXT("summit scope stand"));
        Phase(12);
    }
    if(Guest && ProbePhase==12 && TryAt(Landmark(TEXT("ErgScope"))))Phase(13);
    if(ProbePhase==(Guest?13:12) && (Guest?Erg.Viewing:Partner->Erg.Viewing) && Since()>.51) {
        if((Guest && Me->Eye->FieldOfView>38) || (!Guest && (Erg.Viewing || Me->Eye->FieldOfView<82)))return Fail(TEXT("desert zoom"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck private scope PASS"));
        if(Guest && !SightLine(Landmark(Mark(TEXT("Star"),(Erg.Star+2)%3))))return Fail(TEXT("first ridge"));
        Phase(14);
    }
    if(Guest && ProbePhase==14 && Since()>.43) {
        if(!Erg.Viewing || Erg.At!=S::Stars || !SightLine(Landmark(Mark(TEXT("Star"),Erg.Star))))return Fail(TEXT("second ridge"));
        Phase(15);
    }
    if(ProbePhase==(Guest?15:14) && !Erg.Viewing && Erg.At>=S::Door) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck ridge group PASS"));
        if(!Guest && !Reach(TEXT("ErgCatch"),Me))return Fail(TEXT("capstan"));
        Phase(16);
    }
    if(ProbePhase==16 && Erg.At==S::Pass && Erg.Bolt==1. &&
       Landmark(TEXT("ErgBolt"))->GetActorLocation().Z-ErgParts.FindChecked(TEXT("ErgBolt")).Rest.GetLocation().Z>880.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck raised stone PASS"));Phase(17);
    }
    if(ProbePhase==17 && !Guest && Since()>.55) {
        Place(Other,Ground(16640,-900));Phase(18);
    }
    return;
}

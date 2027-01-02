#include "DAStation.h"
#include "Components/LocalFogVolumeComponent.h"
#if WITH_EDITOR
#include "DAWatch.h"
#include "Highway.h"
#include "MotorCheck.h"
#include "StrandTrial.h"
#include "DAPursuer.h"
#include "TapeStore.h"
#include "Camera/CameraComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "EngineUtils.h"
#include "Engine/World.h"
#include "Engine/StaticMesh.h"
#include "Kismet/GameplayStatics.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "InputKeyEventArgs.h"
#include "Camera/CameraActor.h"
#include "GameFramework/PlayerStart.h"
#include "Engine/Light.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInterface.h"
#include "Components/TextRenderComponent.h"
#include "Components/SkeletalMeshComponent.h"
extern DABay::Position EscortFloor(float Along);
extern bool CrewReachPoint(AActor*,ADAOperator*,FVector&,FRotator&);

// MSVC exceeds its optimizer limit on this editor-only multiplayer test (C4883).
// Scope the opt-out to the probe so the next unity source keeps its build flags.
#if defined(_MSC_VER) && !defined(__clang__)
UE_DISABLE_OPTIMIZATION_SHIP
#endif
void ADADesk::CrewProbe(float Dt) {
    if(!DATape::PrivateProfile()) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck requires private profiles"));
        FPlatformMisc::RequestExitWithStatus(false,1);return;
    }
    auto Fail=[](const TCHAR* What) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck failed %s"),What);
        FPlatformMisc::RequestExitWithStatus(false,1);
    };
    const double Now=FPlatformTime::Seconds();
    FString Endpoint;
    const bool Guest=FParse::Value(FCommandLine::Get(),TEXT("DAJoin="),Endpoint);
    const bool Fifth=FParse::Param(FCommandLine::Get(),TEXT("DAFullRoom"));
    const bool Four=FParse::Param(FCommandLine::Get(),TEXT("DACrewFour"));
    const bool Convoy=FParse::Param(FCommandLine::Get(),TEXT("DACrewConvoy"));
    const bool RoadOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewRoad"));
    const bool FieldOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewField"));
    const bool CastleOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewTown"));
    const bool StageOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewStage"));
    const bool HotelOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewHotel"));
    const bool TideOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewTide"));
    const bool CityOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewCity"));
    const bool UtilityOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewUtility"));
    const bool OfficeOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewOffice"));
    const bool AirportOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewAirport"));
    const bool DesertOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewDesert"));
    const bool SummitOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewSummit"));
    const bool AerieOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewAerie"));
    const bool CourtOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewCourt"));
    const bool LastOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewEcho"));
    const bool EraseReel=FParse::Param(FCommandLine::Get(),TEXT("DACrewErase"));
    const bool Choir=FParse::Param(FCommandLine::Get(),TEXT("DACrewChoir"));
    const bool FilesOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewArchive"));
    const bool FileLoss=FParse::Param(FCommandLine::Get(),TEXT("DACrewSplice"));
    const bool FileArc=FParse::Param(FCommandLine::Get(),TEXT("DACrewArc"));
    const bool FileFour=FParse::Param(FCommandLine::Get(),TEXT("DACrewStacks"));
    const bool PoolOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewBath"));
    const bool PoolFour=FParse::Param(FCommandLine::Get(),TEXT("DACrewPontoon"));
    const bool PoolLoss=FParse::Param(FCommandLine::Get(),TEXT("DACrewMooring"));
    const bool PoolFoam=FParse::Param(FCommandLine::Get(),TEXT("DACrewEddy"));
    const bool RillOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewThermal"));
    const bool LateRim=FParse::Param(FCommandLine::Get(),TEXT("DACrewRim"));
    const bool ColdValve=FParse::Param(FCommandLine::Get(),TEXT("DACrewValve"));
    const bool Scalded=FParse::Param(FCommandLine::Get(),TEXT("DACrewPlume"));
    const bool GardenOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewCanopy"));
    const bool BerryCrew=FParse::Param(FCommandLine::Get(),TEXT("DACrewBasket"));
    const bool OrphanLens=FParse::Param(FCommandLine::Get(),TEXT("DACrewGlass"));
    const bool PairLight=FParse::Param(FCommandLine::Get(),TEXT("DACrewGlint"));
    const bool KarstOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewKarst"));
    const bool Fracture=FParse::Param(FCommandLine::Get(),TEXT("DACrewFracture"));
    const bool WinchTest=FParse::Param(FCommandLine::Get(),TEXT("DACrewWinch"));
    const bool LateCaver=WinchTest && FParse::Param(FCommandLine::Get(),TEXT("DALateCaver"));
    const bool DiveOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewDive"));
    const bool Lifeline=FParse::Param(FCommandLine::Get(),TEXT("DACrewLifeline"));
    const bool LateDiver=Lifeline && FParse::Param(FCommandLine::Get(),TEXT("DALateDiver"));
    const bool DonorTest=FParse::Param(FCommandLine::Get(),TEXT("DACrewDonor"));
    const bool NightTest=FParse::Param(FCommandLine::Get(),TEXT("DACrewBlackwater"));
    const bool CapeOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewBeacon"));
    const bool BeamTest=FParse::Param(FCommandLine::Get(),TEXT("DACrewGlare"));
    const bool StrandOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewStrand"));
    const bool VisitorTest=FParse::Param(FCommandLine::Get(),TEXT("DACrewVisitor"));
    const bool Postcard=FParse::Param(FCommandLine::Get(),TEXT("DACrewPostcard"));
    const bool Shipmates=FParse::Param(FCommandLine::Get(),TEXT("DACrewShipmates"));
    const bool Turtle=FParse::Param(FCommandLine::Get(),TEXT("DACrewTurtle"));
    const bool Riggers=FParse::Param(FCommandLine::Get(),TEXT("DACrewRiggers"));
    const bool Avalanche=FParse::Param(FCommandLine::Get(),TEXT("DACrewAvalanche"));
    const bool PairFlash=FParse::Param(FCommandLine::Get(),TEXT("DACrewSnowdog"));
    const bool Layover=FParse::Param(FCommandLine::Get(),TEXT("DACrewLayover"));
    const bool Heatwave=FParse::Param(FCommandLine::Get(),TEXT("DACrewHeatwave"));
    const bool Caravan=FParse::Param(FCommandLine::Get(),TEXT("DACrewCaravan"));
    const bool Sandfall=FParse::Param(FCommandLine::Get(),TEXT("DACrewSandfall"));
    const bool Duet=FParse::Param(FCommandLine::Get(),TEXT("DACrewDuet"));
    const bool AfterPrint=FParse::Param(FCommandLine::Get(),TEXT("DACrewAfterprint"));
    const bool DrainOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewDrain"));
    const bool Busload=FParse::Param(FCommandLine::Get(),TEXT("DACrewBusload"));
    const bool LatePassenger=Busload && FParse::Param(FCommandLine::Get(),TEXT("DALatePassenger"));
    const bool LateBell=FParse::Param(FCommandLine::Get(),TEXT("DACrewLatebell"));
    const bool Backwash=FParse::Param(FCommandLine::Get(),TEXT("DACrewBackwash"));
    const bool Crosswalk=FParse::Param(FCommandLine::Get(),TEXT("DACrewCrosswalk"));
    const bool WardOnly=FParse::Param(FCommandLine::Get(),TEXT("DACrewWard"));
    const bool Undertow=FParse::Param(FCommandLine::Get(),TEXT("DACrewUndertow"));
    const bool Swipe=FParse::Param(FCommandLine::Get(),TEXT("DACrewSwipe"));
    const bool BoilerLoss=FParse::Param(FCommandLine::Get(),TEXT("DACrewBoiler"));
    const bool SoilLoss=FParse::Param(FCommandLine::Get(),TEXT("DACrewSoil"));
    const bool Rejoin=FParse::Param(FCommandLine::Get(),TEXT("DACrewRejoin"));
    static bool Recalled=false;
    FString Private;
    FParse::Value(FCommandLine::Get(),TEXT("userdir="),Private);
    const bool Leave=(Four || Riggers) && FPaths::FileExists(Private/TEXT("leave-room"));
    if(!InCrew()) {
        if(Leave && Screen==Page::Title) {
            if(ProbePhase!=99)UE_LOG(LogTemp,Display,TEXT("CrewCheck returned to menu PASS"));
            ProbePhase=99;return;
        }
        if(Fifth && InRoom() && Feedback.Contains(TEXT("房间已满"))) {
            if(ProbePhase!=5)UE_LOG(LogTemp,Display,TEXT("CrewCheck no vacancy PASS"));
            ProbePhase=5;return;
        }
        if(ProbePhase!=0)return;
        if(LatePassenger && !FPaths::FileExists(Private/TEXT("join-bus"))) {
            static bool Waiting=false;
            if(!Waiting)UE_LOG(LogTemp,Display,TEXT("CrewCheck waiting for bus PASS"));
            Waiting=true;return;
        }
        ProbePhase=1;
        static bool Tried=false;
        if(Tried && !(Guest && Rejoin && Recalled))return Fail(TEXT("unexpected return to title"));
        Tried=true;
        if(Screen!=Page::Title)return Fail(TEXT("main menu"));
        SelectRow(1);
        Press(EKeys::Enter);
        if(!InRoom())return Fail(TEXT("room page"));
        // A live WireGuard profile on the test PC must never redirect a
        // localhost probe or turn its listen server into a guest.
        ReadRoomLink(DARoomLink::None,false);
        SelectRow(0);
        if(Guest) {
            FString Normal;
            if(!UDANightShift::Endpoint(Endpoint,Normal) || !Normal.StartsWith(TEXT("127.0.0.1:")))return Fail(TEXT("loopback"));
            RoomAddress=Normal;SelectRow(2);
        }
        UE_LOG(LogTemp,Display,TEXT("CrewCheck dial %s"),Guest?TEXT("join"):TEXT("host"));
        if(!Guest && LastOnly) {
            GetGameInstance<UDANightShift>()->MasterTrack=EraseReel?-1:1;
            UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L006"),true,TEXT("listen"));
        }
        else if(!Guest && FilesOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L115"),true,TEXT("listen"));
        else if(!Guest && PoolOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L037"),true,TEXT("listen"));
        else if(!Guest && RillOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L027"),true,TEXT("listen"));
        else if(!Guest && GardenOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L023"),true,TEXT("listen"));
        else if(!Guest && KarstOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L008"),true,TEXT("listen"));
        else if(!Guest && DiveOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L007"),true,TEXT("listen"));
        else if(!Guest && CapeOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L097"),true,TEXT("listen"));
        else if(!Guest && (CourtOnly || StrandOnly))UGameplayStatics::OpenLevel(this,
            StrandOnly?TEXT("/Game/Generated/L048"):TEXT("/Game/Generated/L188"),true,TEXT("listen"));
        else if(!Guest && (SummitOnly || AerieOnly))UGameplayStatics::OpenLevel(this,
            AerieOnly?TEXT("/Game/Generated/L063"):TEXT("/Game/Generated/L093"),true,TEXT("listen"));
        else if(!Guest && (AirportOnly || DesertOnly))UGameplayStatics::OpenLevel(this,
            DesertOnly?TEXT("/Game/Generated/L046"):TEXT("/Game/Generated/L036"),true,TEXT("listen"));
        else if(!Guest && (UtilityOnly || OfficeOnly))UGameplayStatics::OpenLevel(this,
            OfficeOnly?TEXT("/Game/Generated/L004"):TEXT("/Game/Generated/L002"),true,TEXT("listen"));
        else if(!Guest && (CityOnly || DrainOnly))UGameplayStatics::OpenLevel(this,
            DrainOnly?TEXT("/Game/Generated/L034"):TEXT("/Game/Generated/L011"),true,TEXT("listen"));
        else if(!Guest && (TideOnly || WardOnly))UGameplayStatics::OpenLevel(this,
            WardOnly?TEXT("/Game/Generated/L109"):TEXT("/Game/Generated/L054"),true,TEXT("listen"));
        else if(!Guest && (StageOnly || HotelOnly))UGameplayStatics::OpenLevel(this,
            HotelOnly?TEXT("/Game/Generated/L005"):TEXT("/Game/Generated/L074"),true,TEXT("listen"));
        else if(!Guest && (FieldOnly || CastleOnly))UGameplayStatics::OpenLevel(this,
            CastleOnly?TEXT("/Game/Generated/L094"):TEXT("/Game/Generated/L010"),true,TEXT("listen"));
        else if(!Guest && RoadOnly)UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L069"),true,TEXT("listen"));
        else if(Guest)Press(EKeys::Enter);
        else {
            if(!DATape::PrivateProfile())return Fail(TEXT("host needs a private userdir"));
            Press(EKeys::Enter);
            if(Screen!=Page::Library || !HostFile)return Fail(TEXT("host library"));
            SelectRow(0);Press(EKeys::Enter);
            if(Screen!=Page::NewFile)return Fail(TEXT("host new campaign"));
            CloseName();NewName=TEXT("夜班联机");SelectRow(2);Press(EKeys::Enter);
        }
        return;
    }
    // During a pending connection GetNetMode can already return NM_Client.
    if(Fifth) {
        if(HasFrame)return Fail(TEXT("fifth player admitted"));
        return;
    }
    auto* Me=Cast<ADAOperator>(GetPawn());
    if(!Me || !Me->Suit || (!InEcho && !InArchive && !InBath && !InSpring && !InKarst && !InDive && !InCourt && !InStrand && !InBeacon && !InAerie && !InDesert && !InAirport && !InHotel && !InFarm && !InTown && !InPark && !OnRoad && (!Hunter || !Hunter->Ready())) || (OnRoad && (!Motorway || !Motorway->Ready())))return;
    if(Me->Joints.Bind.Num()<90)return Fail(TEXT("wardrobe"));
    ADAOperator* Other=nullptr;
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(*It!=Me)Other=*It;
    if(!Guest && InEcho && Choir && !Other && !Booth.Unlocked) {
        Booth.Phones();Booth.Bypass();Booth.Handle();
        UE_LOG(LogTemp,Display,TEXT("CrewCheck wheel before join PASS"));
    }
    if(!Guest && InArchive && FileFour && !Other && !Vault.Master.Spool) {
        Vault.Master.Carriage=-.9*Vault.Master.Original;
        ArchiveOperate(this,Landmark(Vault.Master.Original<0?TEXT("FileTakeL"):TEXT("FileTakeR")));
        ArchiveOperate(this,Landmark(TEXT("FileSwitch")));
        if(!Vault.Master.Spool || !Vault.Master.Dead)return Fail(TEXT("empty stacks"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck stored before join PASS"));
    }
    if(!Guest && InSpring && LateRim && !Other) {
        // Seal the opening by looking away, using the normal group rule.
        static bool Announced=false;
        if(!Spring.Outside) {
            Spring.Outside=Spring.Upstream=true;
            Me->SetActorLocation({6450.,116.,2041.},false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator::ZeroRotator);
        }
        if(Spring.Sealed && !Announced) {
            Announced=true;
            UE_LOG(LogTemp,Display,TEXT("CrewCheck sealed before join PASS"));
        }
        return;
    }
    if(!Guest && InSpring && ColdValve && ProbePhase==6 && !RillClaimed && !RillHandle.IsValid()) {
        const FVector Spot(-10.,19.,112.);
        Me->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
        Me->Eye->SetWorldLocation(Spot+FVector(0,0,70));
        auto* Dial=Landmark(TEXT("RillDial"));
        const auto Face=(Dial->GetActorLocation()-Me->Eye->GetComponentLocation()).Rotation();
        SetControlRotation(Face);Me->Eye->SetWorldRotation(Face);
        if(Me->Aim()!=Dial)return Fail(TEXT("valve takeover reach"));
        Press(Binding(TEXT("Use")));
        if(RillHandle.Get()!=this || Spring.Mode!=DAThermal::Hold::Wheel)return Fail(TEXT("stuck spring wheel"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck free dial PASS"));ProbePhase=7;ProbeAt=Now;return;
    }
    if(!Guest && InGrove && OrphanLens && ProbePhase==4 && !GlassBusy && !GlassHand.IsValid()) {
        const auto Point=FVector(6397.,Grove.Wet*1550.,2008.);
        Me->SetActorLocation(Point,false,nullptr,ETeleportType::TeleportPhysics);
        auto* Disc=Landmark(Grove.Wet<0?TEXT("BudLensA"):TEXT("BudLensB"));
        const auto Face=(Disc->GetActorLocation()-Point-FVector(0,0,70)).Rotation();
        SetControlRotation(Face);Me->Eye->SetWorldLocationAndRotation(Point+FVector(0,0,70),Face);
        if(Me->Aim()!=Disc)return Fail(TEXT("vacant mirror aim"));
        Press(Binding(TEXT("Use")));
        if(Grove.Lens!=Grove.Wet || GlassHand.Get()!=this)return Fail(TEXT("mirror stuck after disconnect"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck free mirror PASS"));ProbePhase=5;
        return;
    }
    if(!Guest && InCourt && Postcard && !Other && !Yard.Printed) {
        Yard.Camera=Yard.Image=Yard.Called=Yard.Timed=true;Yard.Lights=0;
        CourtEvent(Yard.Immerse());
        Yard.Advance(2.4,false,false,false);
        PoseCourt(0);
        if(!Yard.Changed)return Fail(TEXT("late exposure setup"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck curtain raised before join PASS"));
    }
    if(!Guest && InAirport && Layover && !Other && Air.Step==DAAir::Phase::Claim) {
        Air.Advance(DAAir::Collect,{});
        PoseAirport();
        UseAirport(AirPart(TEXT("AirLost")));
        UseAirport(AirPart(TEXT("AirDesk")));
        if(!Air.InLost || Air.Step!=DAAir::Phase::CheckIn)return Fail(TEXT("layover setup"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck bag before join PASS"));
    }
    if(!Guest && InOffice && AfterPrint && !Other && ProbePhase==0 && Lab.Step==DAOffice::Stage::Windows) {
        for(int I=0;I<4;++I)if(Lab.Black(I))
            UseOffice(LabPart(*FString::Printf(TEXT("LabPane%d"),I)));
        UseOffice(LabPart(TEXT("LabCord")));
        UseOffice(LabPart(TEXT("LabGlass")));
        if(Lab.Step!=DAOffice::Stage::Files)return Fail(TEXT("prepare darkroom"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck printed before join PASS"));
    }
    if(InArchive && FileLoss && !Guest && ProbePhase==26 && !Vault.Master.Hands() && !Records.Hands() &&
       Records.Speed==0. && Records.Tape>2. && !Records.Copied) {
        if(Records.Tape<3.4 || Records.Fault>.01)return Fail(TEXT("lost splice on link drop"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck stopped deck PASS tape=%.2f"),Records.Tape);
        ArchiveOperate(this,Landmark(TEXT("FileDeck")));
        if(Records.Mode!=DAArchive::Control::Reels)return Fail(TEXT("reclaim torn tape"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck reclaimed deck PASS"));ProbePhase=27;
    }
    if(InBath && PoolLoss && !Guest && ProbePhase==7 && Basin.Toward==-2 && Pool.Ride>0.) {
        UE_LOG(LogTemp,Display,TEXT("CrewCheck unoccupied return PASS"));ProbePhase=8;
    }
    if(InBath && PoolLoss && !Guest && ProbePhase==8 && Pool.Ride==0.) {
        PoolOperate(this,Landmark(TEXT("WashWinch")));
        if(Pool.Mode!=DABath::Task::Raft || PoolSeat!=1)return Fail(TEXT("lost shore mooring"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck reclaimed pallet PASS"));ProbePhase=9;
    }
    if(!Other && !Guest && ProbePhase==19 && Rejoin)Recalled=true;
    if(!Other || !Other->Suit || Other->Joints.Bind.Num()<90)return;
    if(Convoy && !Guest && OnRoad) {
        int Seats=1;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(*It!=Me) {
            auto* Rider=Cast<ADADesk>(It->GetController());
            if(!Rider || !Rider->Briefed || !Rider->RoadSeat)return;
            Seats|=1<<Rider->RoadSeat;
            if(Rider->RoadSeat==1)Other=*It;
        }
        if(Seats!=15)return;
    }
    auto* Partner=Cast<ADADesk>(Other->GetController());
    if((Guest && !HasFrame) || (!Guest && (!Partner || !Partner->Briefed)))return;
    if(ProbePhase==0) {
        // Check the first usable frame before the other machine can start
        // collecting gear. By the end of the handshake the lens can belong
        // to the team even though the map was correctly reset.
        if(InDive && (Dive.Done || Dive.Swimming() || AtAirPocket || Me->OnSkiff || Hunter ||
           (!LateDiver && (Dive.Tied || Dive.Open))))
            return Fail(TEXT("stale submersion"));
        if(InCourt && !CourtOnly && (Yard.Camera || Yard.Printed || ViewingCourt() || Hunter))
            return Fail(TEXT("stale courtyard"));
        if(InBeacon && !CapeOnly && (Watch.Off || Watch.Done || Watch.Held() || Watch.Heard || Hunter || Me->OnSkiff))
            return Fail(TEXT("stale lighthouse"));
        if(InStrand && !StrandOnly && (Strand.Contact || Strand.Pilot() || Strand.Lens || Hunter))
            return Fail(TEXT("stale shoreline"));
        ProbePhase=1;ProbeAt=Now;
        UE_LOG(LogTemp,Display,TEXT("CrewCheck pair %s local=%s other=%s Bones=%d"),Guest?TEXT("guest"):TEXT("host"),
            *Me->GetActorLocation().ToString(),*Other->GetActorLocation().ToString(),Me->Joints.Bind.Num());
    }
    auto Phase=[&](int I){
        ProbeAt=Now;ProbePhase=I;
        UE_LOG(LogTemp,Display,TEXT("CrewCheck %s phase=%d"),*UGameplayStatics::GetCurrentLevelName(this),I);
    };
    auto Since=[&](){return Now-ProbeAt;};
    if(Since()>((Four || Convoy || Busload || Caravan || Riggers || Shipmates || Lifeline || InEcho || InArchive || InBath || InSpring || InGrove || InKarst || InStrand)?95.:InUtility?42.:22.)) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck timeout phase=%d here=%s other=%s fallen=%d/%d pressure=%.3f bypass=%d"),
            ProbePhase,*Me->GetActorLocation().ToString(),*Other->GetActorLocation().ToString(),int(Me->Fallen),int(Other->Fallen),Hotel.Pressure,int(Hotel.Diverted));
        if(InCourt)UE_LOG(LogTemp,Error,TEXT("Court photo=%d called=%d time=%d lights=%d tray=%d change=%d view=%d visitor=%.1f"),Yard.Image,Yard.Called,Yard.Timed,Yard.Lights,Yard.Printed,Yard.Changed,int(Yard.Mode),PaneVisitor.X);
        if(InEcho)UE_LOG(LogTemp,Error,TEXT("Echo t=%.2f worn=%d scan=%d feed=%d catch=%d door=%.3f vote=%d end=%d tail=%.2f text=%s"),
            Booth.Time,Booth.Wearing,Booth.Scanning,Booth.Source,Booth.CatchSet,Booth.Open,int(EchoVote),int(Booth.Choice),Booth.Tail,*Feedback);
        if(InArchive)UE_LOG(LogTemp,Error,TEXT("Vault clock=%.3f mode=%d busy=%d rail=%.3f original=%d spool=%d dead=%d tape=%.3f speed=%.3f heat=%.3f open=%.3f"),
            Records.Time,int(Records.Mode),int(FileBusy),Records.Carriage,Records.Original,Records.Spool,Records.Dead,Records.Tape,Records.Speed,Records.Heat,Records.Opening);
        if(InBath)UE_LOG(LogTemp,Error,TEXT("Pool mode=%d height=%.3f seat=%d hand=%.2f boat=%.2f shore=%d slip=%.3f dial=%.2f"),
           int(Pool.Mode),Pool.Offset,PoolSeat,Pool.Hand,Pool.Ride,Pool.Arrived,Pool.PaperTime,Pool.Valve);
        if(InSpring)UE_LOG(LogTemp,Error,TEXT("Spring mode=%d up=%d sky=%d closed=%d arch=%d valve=%d temp=%.2f grip=%.3f film=%d"),
            int(Spring.Mode),Spring.Upstream,Spring.Outside,Spring.Sealed,Spring.Arch,RillClaimed,Spring.Temperature(),Spring.Grip,Spring.Film);
        if(InGrove)UE_LOG(LogTemp,Error,TEXT("Garden side=%d rope=%.3f seats=%d aboard=%d direction=%d lens=%d spot=%.2f,%.2f heat=%.2f pipe=%d jar=%d hand=%d water=%.2f slide=%.2f spring=%d dog=%s"),
            Grove.Wet,Grove.T,int(BasketSlot),Grove.Aboard,Grove.Direction,Grove.Lens,Grove.SpotY,Grove.SpotZ,Grove.Heat,Grove.Pipe,JarOut,Grove.Ladle,Grove.Pressure,Grove.Stream,Grove.Restored,*SnowDog.Feet.ToString());
        if(InKarst)UE_LOG(LogTemp,Error,TEXT("Cave camp=%d survey=%d across=%d pin=%d mode=%d echo=%d coil=%d used=%d offset=%.3f depth=%.3f down=%d dir=%d broken=%d tar=%.3f wing=%d target=%d height=%.3f pump=%.1f moored=%d"),
            Karst.Camp,Survey,Karst.Across,Karst.Pin,int(Karst.Mode),Karst.Heard,Karst.Coil,UsedPins,Karst.Offset,Karst.Depth,int(DownRope),int(AcrossRope),Karst.Broken,Karst.Tar,int(Karst.Wing),WingFocus,Karst.Height,Karst.Pump,Karst.Moored);
        if(InDive)UE_LOG(LogTemp,Error,TEXT("Dive where=%d tied=%d open=%d tilt=%.2f air=%.1f strike=%.2f loose=%d clear=%d aimed=%d cast=%d torn=%d exit=%d/%d pose=%x/%x mode=%d/%d"),
            int(Dive.Where),Dive.Tied,Dive.Open,Dive.Tilt(),Dive.Breath,LastStroke,Dive.Loose,Dive.Clear,Dive.Aiming,Dive.Set,
            Dive.Torn,AtAirPocket,Dive.Done,Me->DivePose,Other->DivePose,int(Me->GetCharacterMovement()->MovementMode),Me->GetCharacterMovement()->CustomMovementMode);
        if(InBeacon)UE_LOG(LogTemp,Error,TEXT("Beam held=%d me=%d tape=%d copy=%d decoy=%d trip=%.3f off=%d full=%d yaw=%.2f"),
            Watch.Hand,PinnedAtCape,Watch.Recording,Watch.Copied,Watch.Decoy,Watch.Trip,Watch.Off,Watch.Full,Watch.Yaw);
        if(InStrand)UE_LOG(LogTemp,Error,TEXT("Boat contact=%d cast=%d heading=%.2f x=%.1f y=%.1f drive=%d"),Strand.Contact,Strand.Cast,Strand.Heading,Strand.X,Strand.Y,AtHelm);
        if(InSummit)UE_LOG(LogTemp,Error,TEXT("Peak stage=%d t=%.2f snow=%.2f dish=%d yaw=%.2f dial=%d dog=%d"),
            int(Rescue.At),Rescue.Time,Rescue.SlideAge,HoldingDish(),Rescue.DishYaw,Rescue.Dial,Rescue.HoundAwake());
        if(InAerie)UE_LOG(LogTemp,Error,TEXT("Aerie ride=%d line=%d mine=%d down=%d stroke=%d rot=%.2f seen=%d heard=%d"),
            int(CloudRide),Crossing.HeldLine,MyLine,Crossing.LadderDown,Crossing.Progress,Crossing.Rotation,Crossing.Saw,Crossing.Heard);
        if(InAirport)UE_LOG(LogTemp,Error,TEXT("Flight state phase=%d bag=%d wing=%d minute=%d arm=%.2f viewer=%d time=%.2f walk=%d gate=%.2f"),
            int(Air.Step),Air.Bag,Air.Wing,Air.Minute,Air.Arm,Air.Viewing,Air.Time,Air.Direction,Air.Open);
        if(InDesert)UE_LOG(LogTemp,Error,TEXT("Dune state step=%d water=%d cans=%d/%d view=%d key=%d star=%d time=%.2f storm=%d count=%d"),
            int(Erg.At),Erg.Water,Erg.Large,Erg.Small,Erg.Viewing,Erg.Key,Erg.Star,Erg.Time,Erg.InStorm,Spirits.Num());
        if(InUtility)UE_LOG(LogTemp,Error,TEXT("Utility state vent=%d brake=%d cart=%.1f speed=%.1f bridge=%.3f sent=%d lamp=%.1f connected=%d"),
            Utility.Vented,Utility.Released,Utility.Cart,Utility.Speed,Utility.Bridge,Utility.Sent,Utility.Beacon,Utility.Connected);
        if(InOffice)UE_LOG(LogTemp,Error,TEXT("Office state stage=%d dark=%d stamps=%d file=%d bag=%d wash=%d line=%d reel=%.2f low=%d light=%d gate=%.3f"),
            int(Lab.Step),Lab.Dark,Lab.Stamped,Lab.File,Lab.BagOpen,Lab.Wash,Lab.Line,Lab.Reel,Me->bIsCrouched,Me->Wear,Lab.Gate);
        if(InCity)UE_LOG(LogTemp,Error,TEXT("Transit state ticket=%d door=%.3f phase=%d t=%.2f seated=%d/%d gauge=%.3f cover=%.3f"),
            City.Ticket,City.Door,int(City.Phase),City.Ride,Me->OnShuttle,Other->OnShuttle,City.Level,City.Cover);
        if(InDrain)UE_LOG(LogTemp,Error,TEXT("Culvert shift=%.3f gaze=%d position=%.1f cover=%.2f light=%d/%d"),
            Drain.Shift,int(Drain.Teeth.Mode),Drain.Teeth.Along,Drain.Teeth.Cover,Me->Wear,Other->Wear);
        return Fail(TEXT("wait for partner action"));
    }
    if(ProbePhase==1 && Since()>.4) {
        // A controller is replaced by ServerTravel. Acknowledge the handoff
        // once on the receiving map, after both pawns are actually present.
        if(InCity && !CityOnly) {
            if(City.Phase!=DACity::Journey::Boarding || Me->OnShuttle || Other->OnShuttle)
                return Fail(TEXT("arrival bus already moved"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ambulance bay PASS"));
        }
        if(InDrain && !DrainOnly) {
            if(Drain.Loose || Me->OnShuttle || Other->OnShuttle)return Fail(TEXT("wrong state on reaching interceptor"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck open shaft PASS"));
        }
        if(InUtility && !UtilityOnly) {
            if(Utility.Vented || Utility.Sent || Utility.Docked())return Fail(TEXT("stale pipe state"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck service ladder PASS"));
        }
        if(InAirport && !AirportOnly) {
            if(Air.Step!=DAAir::Phase::Claim || Air.InLost)return Fail(TEXT("stale suitcase"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck office departure PASS"));
        }
        if(InDesert && !DesertOnly) {
            if(Erg.At!=DAErg::Step::Camp || Erg.Water || Erg.Viewing)return Fail(TEXT("stale survey"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck jet bridge PASS"));
        }
        if(InSummit && !SummitOnly) {
            if(Rescue.At!=DASummit::Stage::Camp || Rescue.Aiming || Rescue.Disturbed || Rescue.Arrest>0.)return Fail(TEXT("stale beacon"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck snow line PASS"));
        }
        if(InAerie && !AerieOnly) {
            if(Crossing.LadderDown || Crossing.HeldLine>=0 || Crossing.Done || Hunter || Bridging())return Fail(TEXT("stale skyway"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck cloud pier PASS"));
        }
        if(InCourt && !CourtOnly) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck courtyard drop PASS"));
        }
        if(InEcho && !LastOnly) {
            if(Hunter || Booth.Done() || Booth.Wearing || Booth.Open!=0. || Me->InSea())return Fail(TEXT("stale deck"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck dark threshold PASS track=%d"),Booth.Source);
        }
        if(InArchive && !FilesOnly) {
            if(Hunter || Records.Spool || Records.Hands() || Records.Tape!=0. || Records.Copied || Me->InSea())
                return Fail(TEXT("stale archive"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck pool telephone PASS"));
        }
        if(InBath && !PoolOnly) {
            if(Hunter || Pool.Ball>=0. || Pool.Arrived || Pool.Busy() || Pool.Ledger || Me->InSea())
                return Fail(TEXT("stale pool"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck tile bath PASS"));
        }
        if(InSpring && !RillOnly) {
            if(Hunter || Spring.Diverted || Spring.Sealed || Spring.Upstream || Spring.Busy() || Me->InSea())
                return Fail(TEXT("stale spring"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck hot spring PASS"));
        }
        if(InGrove && !GardenOnly) {
            if(Me->RopeSide || Me->InSea() || !Hunter || !Hunter->Ready() || Grove.Pipe || Grove.Restored || Grove.Heavy())
                return Fail(TEXT("stale cave rig"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck stake 74 PASS"));
        }
        if(InKarst && !KarstOnly) {
            if(Hunter || Karst.Camp || Karst.Coil || Me->InSea() || Me->RopeSide || Me->GetActorLocation().Z<0.)
                return Fail(TEXT("bad transition to ninth way"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck chalk passage PASS"));
        }
        if(InDive && !DiveOnly) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck dive bag PASS"));
        }
        if(InBeacon && !CapeOnly) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck lighthouse mooring PASS"));
        }
        if(InStrand && !StrandOnly) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck sea window PASS"));
        }
        if(InOffice && !OfficeOnly) {
            if(Lab.Step!=DAOffice::Stage::Windows || Lab.Stamped)return Fail(TEXT("stale office state"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck switchboard arrival PASS"));
        }
        Phase(2);UE_LOG(LogTemp,Display,TEXT("CrewCheck handshake PASS"));
    }
    if(ProbePhase<2)return;
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewRadio"))){ProbeIntercom(Guest);return;}
    auto Tagged=[&](FName Tag)->AActor* {
        for(TActorIterator<AActor> It(GetWorld());It;++It)if(It->ActorHasTag(Tag))return *It;
        return nullptr;
    };
    auto Click=[&](AActor* Target,FRotator Gaze){
        SetControlRotation(Gaze);Me->Eye->SetWorldRotation(Gaze);
        if(Me->Aim()!=Target) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck failed aim %s saw %s at %s"),*GetNameSafe(Target),*GetNameSafe(Me->Aim()),*Me->GetActorLocation().ToString());
            return false;
        }
        if(Caravan || PoolFour)UE_LOG(LogTemp,Display,TEXT("CrewCheck tap %s eye=%s pitch=%.3f yaw=%.3f"),
            *GetNameSafe(Target),*Me->Eye->GetComponentLocation().ToString(),Gaze.Pitch,Gaze.Yaw);
        Press(Binding(TEXT("Use")));
        // Same-tick turn. No later trace can hit the intended target.
        const auto Away=FRotator(0,Gaze.Yaw+160,0);
        SetControlRotation(Away);Me->Eye->SetWorldRotation(Away);
        return true;
    };
    auto Reach=[&](FName Tag,ADAOperator* Person)->bool {
        AActor* Device=Tagged(Tag);
        FVector Stand;FRotator Face;
        if(!Device || !CrewReachPoint(Device,Person,Stand,Face) || Person->Fallen) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck station %s device=%s fallen=%d at=%s"),*Tag.ToString(),*GetNameSafe(Device),
                int(Person->Fallen),*Person->GetActorLocation().ToString());
            return false;
        }
        Person->GetCharacterMovement()->StopMovementImmediately();
        Person->SetActorLocation(Stand,false,nullptr,ETeleportType::TeleportPhysics);
        if(Person==Me)return Click(Device,Face);
        CastChecked<ADADesk>(Person->GetController())->ClientSetLocation(Stand,Face);
        return true;
    };
    auto TryAt=[&](AActor* Device) {
        if(!Device)return false;
        if(Me->Aim()==Device)return Click(Device,Me->Eye->GetComponentRotation());
        FVector C,R;Device->GetActorBounds(true,C,R);
        const auto From=Me->Eye->GetComponentLocation();
        if(FVector::Dist(From,C)>260+R.Size())return false;
        for(double H:{0.,.5,-.6,.85,-.86})for(double X:{0.,-.5,.5})for(double Y:{0.,-.5,.5}) {
            const auto Dir=(C+FVector(X*R.X,Y*R.Y,H*R.Z)-From).Rotation();
            Me->Eye->SetWorldRotation(Dir);
            if(Me->Aim()==Device)return Click(Device,Dir);
        }
        return false;
    };
    auto MoveKey=[&](FKey Key,EInputEvent E){
        InputKey(FInputKeyEventArgs(nullptr,FInputDeviceId::CreateFromInternalId(0),Key,E,E==IE_Pressed?1.f:0.f,false,FPlatformTime::Cycles64()));
    };
    if(Four) {
        // The first guest claims the lamp before either late joiner connects.
        // Check all four rigs, separate spawn points, the shared pickup and
        // its one owner on every process, including each new client.
        const bool First=Guest && !FParse::Param(FCommandLine::Get(),TEXT("DALate"));
        if(First && ProbePhase==2) {
            if(!TryAt(Tagged(TEXT("Torch"))))return Fail(TEXT("first guest aim"));
            Phase(3);
        }
        if(First && ProbePhase==3 && Satchel.Held()==DABag::Lamp && FixedKit[DABag::Lamp]->IsHidden()) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck first claim PASS"));Phase(4);
        }
        if(ProbePhase==5 && First && Leave) {
            Press(EKeys::Escape);SelectRow(Lines().Num()-2);Press(EKeys::Enter);
            if(Screen!=Page::Leave)return Fail(TEXT("leave confirmation"));
            SelectRow(1);Press(EKeys::Enter);Phase(6);return;
        }
        if(ProbePhase==5 && !First) {
            int Players=0,Drops=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It)++Players;
            for(const auto& Pair:Supplies)
                if(Cast<ADALooseKit>(Pair.Key.Get()) && Pair.Value==DABag::Lamp)++Drops;
            if(Players==3 && Drops==1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck departure loot PASS"));Phase(6);
            }
        }
        if(ProbePhase>=5 || !FixedKit[DABag::Lamp]->IsHidden())return;
        int Owners=0;
        TArray<FVector> Spots;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
            if(!It->Suit || It->Joints.Bind.Num()<90 || It->Fallen)return;
            if(!Guest) {
                auto* Desk=Cast<ADADesk>(It->GetController());
                if(!Desk || !Desk->Briefed)return;
            }
            Owners+=((It->Wear&7)==DABag::Lamp);
            for(const auto& Prev:Spots)
                if(FVector::Dist2D(Prev,It->GetActorLocation())<64.)return;
            Spots.Add(It->GetActorLocation());
        }
        if(Spots.Num()==4 && Owners==1 && (Satchel.Find(DABag::Lamp)>=0)==First) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck full room PASS"));Phase(5);
        }
        return;
    }
    if(OnRoad) {
        using namespace DAMotor;
        auto& Car=Motorway->Car;
        auto Boarded=[&](){
            return Me->InCar && !Me->GetActorEnableCollision() && !Me->GetCharacterMovement()->IsComponentTickEnabled() &&
                !Me->Suit->IsVisible() && !Me->Hand->IsVisible();
        };
        if(Convoy) {
            // Driver, right, left and centre each have one action to make.
            // All four worlds must agree about four separate standing capsules.
            if(Car.Walking && ProbePhase!=63) {
                TArray<FVector> Seen;
                for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                    if(It->InCar || !It->GetActorEnableCollision() || !It->GetCharacterMovement()->IsWalking())return;
                    const auto P=It->GetActorLocation();
                    if(FVector::Dist2D(Me->GetActorLocation(),P)>500.)return;
                    for(auto S:Seen)if(FVector::Dist2D(S,P)<128.)return;
                    Seen.Add(P);
                }
                if(Seen.Num()!=4)return;
                if(ProbePhase!=10 && ProbePhase!=9 && ProbePhase!=62)return Fail(TEXT("missed convoy handoff"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck four exits PASS seat=%d radio=%d"),int(RoadSeat),Car.Radio());
                Phase(63);
            }
            if(ProbePhase==63) {
                if(!Guest && Since()>1.5) {
                    if(!Reach(*FString::Printf(TEXT("HighwayPhone%d"),Car.Station),Me))return Fail(TEXT("convoy booth"));
                    Phase(64);
                }
                return;
            }
            if(ProbePhase==64)return;
            if(RoadSeat>=2) {
                if(ProbePhase==2 && Car.Started && Car.High && (RoadSeat==2 || Car.Sweep>0)) {
                    Press(Binding(RoadSeat==2?TEXT("Wipe"):TEXT("Switch")));
                    Phase(61);
                }
                if(ProbePhase==61 && Car.Dead)Phase(62);
                return;
            }
        }
        auto OnFoot=[&](){
            return !Me->InCar && Car.Walking && Me->GetActorEnableCollision() && Me->GetCharacterMovement()->IsWalking() &&
                Me->GetCharacterMovement()->IsComponentTickEnabled() && Me->Suit->IsVisible() &&
                FVector::Dist2D(Me->GetActorLocation(),Other->GetActorLocation())>370. &&
                FVector::Dist2D(Me->GetActorLocation(),Other->GetActorLocation())<475.;
        };
        if(ProbePhase==2 && !Boarded())return Fail(TEXT("character still active in cabin"));
        if(!Guest) {
            if(ProbePhase==2 && RoadOnly && !Recalled && !Partner->RoomLamp) {
                Partner->Satchel=DABag::State::Legacy(true,false);
                Partner->RoomLamp=true;Partner->SendBag();
                GetGameInstance<UDANightShift>()->Checkpoint.Add(Partner->CrewTicket,FDAEntry{Partner->Satchel,true});
                if(Rejoin)Phase(19);
            }
            if(ProbePhase==19 && Recalled && Partner->Satchel.Held()==DABag::Lamp) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck cabin rejoin PASS"));Phase(2);
            }
            if(ProbePhase==2 && Since()>.62) {
                if(!Partner->RoadSeat || Partner->Satchel.Held()!=DABag::Lamp || !Other->InCar) {
                    UE_LOG(LogTemp,Error,TEXT("CrewCheck cabin seat=%d seated=%d held=%d lampSlot=%d lit=%d"),
                        int(Partner->RoadSeat),int(Other->InCar),int(Partner->Satchel.Held()),Partner->Satchel.Find(DABag::Lamp),int(Partner->RoomLamp));
                    return Fail(TEXT("passenger seat or inventory"));
                }
                Car.Restore(1);
                Press(Binding(TEXT("Use")));Phase(3);
            }
            if(ProbePhase==3 && Car.High && Car.Sweep>0) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck passenger switches PASS"));Phase(4);
            }
            if(ProbePhase==4 && !Car.High && Since()>.72) {
                for(int I=0;I<3000 && !Car.Dead;++I) {
                    auto Step=Car.Tick(1./30.,{});
                    if(Car.Dead)Motorway->Change(Step);
                }
                if(!Car.Dead || !Caught() || Car.Check!=1)return Fail(TEXT("missed staged collision"));
                Phase(5);
            }
            if(ProbePhase==5 && !Caught() && !Car.Started && Car.D==Drive::Checkpoints[1]) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck service bay PASS"));Phase(6);
            }
            if(ProbePhase==6 && Since()>.66) {
                Press(Binding(TEXT("Use")));Phase(7);
            }
            // At the wrong-way car return to real time. Only the remote
            // navigator can dip the lamps here. The host must observe the
            // change and a physical return to the far lane before advancing.
            if(ProbePhase==71) {
                if(Car.Dead || Car.Other.Id!=1)return Fail(TEXT("missed live encounter"));
                if(!Car.High && Car.Other.Slide<-.34 && Car.Other.X<-2.45) {
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck dipped traffic PASS"));Phase(72);
                }
                return;
            }
            if(ProbePhase==7 || (ProbePhase==8 && Since()>.85) ||
                (ProbePhase==72 && Since()>.83) || (ProbePhase==9 && Since()>.7)) {
                // Run the actual collision integrator faster between checks.
                // Hold real-time windows for clients to see a figure, an
                // active tunnel, a stall, and then leave the car themselves.
                for(int I=0;I<135 && !Car.Stopped && !Car.Dead;++I) {
                    auto Step=DAMotor::TestDriver(Car);
                    if(Step==DAMotor::Event::Enter || Step==DAMotor::Event::EngineOut)Motorway->Change(Step);
                    if(ProbePhase==7 && Car.Visible && Car.D>1790){Phase(8);break;}
                    if(ProbePhase==8 && Car.Other.Id==1) {
                        if(!Car.High)Press(Binding(TEXT("Use")));
                        if(Car.Other.Slide>2. && Car.Other.X>-3.5) {Phase(71);break;}
                    }
                    if(ProbePhase==72 && Car.Bore>95){Phase(9);break;}
                }
                if(Car.Dead)return Fail(TEXT("driver failed obstacle course"));
                if(Car.Stopped) {
                    Motorway->UpdatePose();
                    if(Car.Hour()!=17 || Car.Next!=Count || ProbePhase!=9)return Fail(TEXT("highway tunnel"));
                    Phase(10);
                }
            }
            if(ProbePhase==10 && OnFoot() && Since()>.98) {
                if(Other->InCar || !Other->GetActorEnableCollision() || Partner->Satchel.Held()!=DABag::Lamp)
                    return Fail(TEXT("passenger still seated"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared road PASS AM=%d"),Car.Radio());
                if(!Reach(*FString::Printf(TEXT("HighwayPhone%d"),Car.Station),Other))return Fail(TEXT("lay-by phone"));
                Phase(11);
            }
        } else {
            if(ProbePhase==2 && Rejoin && !Recalled && Satchel.Held()==DABag::Lamp) {
                Recalled=true;
                HangUp();return;
            }
            if(ProbePhase==2 && Car.Started && !Car.Dead && Car.D>990) {
                if(Satchel.Held()!=DABag::Lamp || !RoadSeat)return Fail(TEXT("missing passenger equipment"));
                if(Rejoin)UE_LOG(LogTemp,Display,TEXT("CrewCheck cabin rejoin PASS"));
                Motorway->Look(23.,0.);
                Press(Binding(TEXT("Use")));
                if(!Convoy)Press(Binding(TEXT("Wipe")));
                Phase(3);
            }
            if(ProbePhase==3 && Car.High && Car.Sweep>0 && Car.Speed>0) {
                const auto Yaw=FMath::RadiansToDegrees(Car.Place().Yaw);
                if(FMath::Abs(FRotator::NormalizeAxis(GetControlRotation().Yaw-Yaw)-23.)>1.)return Fail(TEXT("passenger free look"));
                if(!Convoy)Press(Binding(TEXT("Switch")));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck passenger switches PASS"));Phase(4);
            }
            if(ProbePhase==4 && Car.Dead && Caught())Phase(5);
            if(ProbePhase==5 && !Car.Dead && !Car.Started && !Caught() && Car.D==Drive::Checkpoints[1]) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck service bay PASS"));Phase(6);
            }
            if(ProbePhase==6 && Car.Visible && !Car.High && Car.EnemyD>Car.D)Phase(7);
            if(ProbePhase==7 && Car.Other.Id==1 && Car.Other.Slide>.1 && Car.High) {
                if(Car.Other.D()<=Car.D+27.)return Fail(TEXT("late meeting snapshot"));
                Press(Binding(TEXT("Switch")));Phase(71);
            }
            if(ProbePhase==71 && Car.Other.Id==1 && !Car.High && Car.Other.Slide<-.1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck dipped traffic PASS"));Phase(72);
            }
            if(ProbePhase==72 && Car.Inside() && !Car.Stopped && Car.Bore>10)Phase(8);
            if(ProbePhase==8 && Car.Stopped && Car.Hour()==17) {Press(Binding(TEXT("Use")));Phase(9);}
            if(ProbePhase==9 && OnFoot() && Me->Lit() && Motorway->IsExit(Motorway->Phones[Car.Station].Get()) &&
                Motorway->TailDoors[Car.Station]->GetActorEnableCollision()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared road PASS AM=%d"),Car.Radio());Phase(10);
            }
            if(ProbePhase==10 && TryAt(Motorway->Phones[Car.Station].Get()))Phase(11);
        }
        return;
    }
    if(InStreet) {
        if(Convoy) {
            int People=0,Lamps=0;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It) {
                if(It->InCar || It->Fallen || !It->Suit || !It->Suit->IsVisible())return;
                ++People;
                if((It->Wear&7)==DABag::Lamp)++Lamps;
            }
            if(ProbePhase==2 && People==4 && Lamps==1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck four street PASS"));Phase(3);
            }
            return;
        }
        if(ProbePhase==2 && !Me->Fallen && (!Guest || (Me->Lit() && Satchel.Held()==DABag::Lamp))) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck street arrival PASS"));Phase(3);
        }
        if(ProbePhase<3)return;
        if(StreetDoors.Num()!=6)return Fail(TEXT("street door count"));
        if(Me->Fallen || Other->Fallen) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck street %s caught at %s, dog=%s, flight=%d, phase=%d"),
                Me->Fallen?TEXT("local"):TEXT("partner"),*(Me->Fallen?Me:Other)->GetActorLocation().ToString(),
                Hunter?*Hunter->GetActorLocation().ToString():TEXT("none"),int(StreetFlock.Mode),ProbePhase);
            return Fail(TEXT("street cast"));
        }
        auto& Door=StreetDoors[4];
        const FName Receiver=Street.First?TEXT("StreetRadioEast"):TEXT("StreetRadioWest");
        const FName Tape=Street.First?TEXT("StreetTapeWest"):TEXT("StreetTapeEast");
        const bool Porch=FParse::Param(FCommandLine::Get(),TEXT("DACrewPorch"));
        auto SeeFlock=[&](){
            const FVector Centre(StreetFlock.X*100.,StreetFlock.Y*100.,StreetFlock.Z*100.);
            for(int I=0;I<3;++I)for(int K=0;K<5;++K) {
                const auto* Piece=StreetWings[I][K].Get();
                if(!Piece || Piece->GetActorEnableCollision() ||
                    FVector::Dist(Piece->GetActorLocation(),Centre)>(I?160.:4.))return false;
            }
            return true;
        };
        const bool WithAlarm=FParse::Param(FCommandLine::Get(),TEXT("DACrewAlarm"));
        if(!Guest) {
            if(ProbePhase==3 && Since()>.55) {
                if(!Reach(TEXT("HouseDoor4"),Other))return Fail(TEXT("front door reach"));
                // Stand one body width inside the sweep. The door must pause
                // for a player who did not touch its handle, then resume.
                const auto Pivot=Door.Body->GetActorLocation();
                const auto Into=Door.Shut.RotateVector(FVector::RightVector);
                const double Sign=((Other->GetActorLocation()-Pivot)|Into)>0?-1.:1.;
                Me->SetActorLocation(Pivot+FRotator(0,Door.Shut.Yaw+Sign*69.,0).Vector()*84.+FVector(0,0,94));
                Phase(4);
            }
            if(ProbePhase==4 && Door.Goal!=0 && Since()>.92) {
                if(FMath::Abs(Door.Angle)<12 || FMath::Abs(Door.Angle)>72)return Fail(TEXT("door swept through partner"));
                if(!Reach(TEXT("HouseDoor0"),Me))return Fail(TEXT("west entrance"));
                Phase(5);
            }
            if(ProbePhase==5 && FMath::Abs(Door.Angle)>96 && Since()>.48) {
                if(!Reach(TEXT("HouseDoor2"),Me) || !Reach(TEXT("StreetMonitor"),Other))return Fail(TEXT("upstairs television"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hinges PASS"));Phase(6);
            }
            if(ProbePhase==6 && Street.Monitor && Street.Phase>2.35) {
                if(Street.Lit(Street.First) || !Street.Lit(1-Street.First))return Fail(TEXT("power sequence"));
                if(Porch) {
                    const FVector StreetSpot(2520,-146,93);
                    Other->GetCharacterMovement()->StopMovementImmediately();
                    Other->SetActorLocation(StreetSpot,false,nullptr,ETeleportType::TeleportPhysics);
                    Partner->ClientSetLocation(StreetSpot,FRotator(0,180,0));Phase(44);
                } else {
                    if(!Reach(Receiver,Other))return Fail(TEXT("receiver reach"));
                    Phase(7);
                }
            }
            if(ProbePhase==44 && StreetFlock.Mode==DASuburb::Flight::Focus && (Other->Wear&8)) {
                if(!SeeFlock())return Fail(TEXT("host moth pose"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck lit crossing PASS"));Phase(45);
            }
            if(ProbePhase==45 && StreetFlock.Mode==DASuburb::Flight::Search && !(Other->Wear&8)) {
                if(!Reach(TEXT("StreetBell"),Me) || Street.Bell<=0)return Fail(TEXT("street bell reach"));
                Phase(46);
            }
            if(ProbePhase==46 && StreetFlock.Mode==DASuburb::Flight::Drawn && Since()>.95) {
                const auto* Source=CallLamps[BellAt.X<3380?0:1].Get();
                if(!Source || Source->Intensity<530 || !SeeFlock())return Fail(TEXT("porch flare"));
                // The caller must leave the sounding bell. Standing in the
                // doorway for the whole recording is fatal when the dog arrives.
                FVector Cover;FRotator Look;
                auto* Upstairs=Tagged(TEXT("StreetMonitor"));
                if(!Upstairs || !CrewReachPoint(Upstairs,Me,Cover,Look))return Fail(TEXT("porch retreat"));
                Me->GetCharacterMovement()->StopMovementImmediately();
                Me->SetActorLocation(Cover,false,nullptr,ETeleportType::TeleportPhysics);
                if(!Reach(Receiver,Other))return Fail(TEXT("diversion radio"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck porch diversion PASS"));Phase(7);
            }
            if(ProbePhase==7 && Street.Matched && Since()>1.25) {
                if(!Reach(Tape,Other))return Fail(TEXT("bedroom reach"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck street tuning PASS first=%d"),Street.First);Phase(8);
            }
            if(ProbePhase==8 && Street.Recording && !(Other->Wear&8)) {
                // The other room's light switch can be operated during the take.
                if(!WithAlarm && (!Reach(TEXT("StreetFuse"),Me) || !Street.Bypassed))return Fail(TEXT("fuse while recording"));
                Phase(9);
            }
            if(ProbePhase==9 && Street.Saved && Since()>3.65) {
                if(!Reach(TEXT("StreetWinch"),Me) || !Street.Released || Street.Bypassed==WithAlarm ||
                    ((Street.Bell>0)!=WithAlarm))return Fail(TEXT("winch branch"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared tape PASS alarm=%d"),int(WithAlarm));Phase(10);
            }
            if(ProbePhase==10 && Street.Garage==1. && Since()>2.) {
                const auto Centre=PressurePad.GetCenter();
                FVector Spot(Centre.X,Centre.Y,PressurePad.Max.Z+93);
                Other->GetCharacterMovement()->StopMovementImmediately();
                Other->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Spot,FRotator(0,-90,0));Phase(11);
            }
            if(ProbePhase==11 && Street.Gate==1. && Since()>2.62) {
                if(!Street.Driven || PressurePad.IsInsideXY(Me->GetActorLocation()))return Fail(TEXT("guest pressure plate"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared suburb PASS"));
                if(Porch){Phase(12);return;}
                const FVector Lane(7690,0,93);
                Other->SetActorLocation(Lane,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Lane,FRotator::ZeroRotator);Phase(12);
            }
        } else {
            if(ProbePhase==3 && TryAt(Door.Body.Get()))Phase(4);
            if(ProbePhase==4 && FMath::Abs(Door.Angle)>14 && FMath::Abs(Door.Angle)<72 && Since()>.4)Phase(5);
            if(ProbePhase==5 && FMath::Abs(Door.Angle)>96 && TryAt(Tagged(TEXT("StreetMonitor")))) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hinges PASS"));Phase(6);
            }
            if(ProbePhase==6 && Street.Monitor && Street.Phase>1.87 && !Street.Lit(Street.First) &&
                Street.Lit(1-Street.First) && BulbOn[1-Street.First] && !BulbOn[Street.First])Phase(7);
            if(Porch && ProbePhase==7 && StreetFlock.Mode==DASuburb::Flight::Focus && Me->Lit() &&
                FMath::Abs(Me->GetActorLocation().Y)<280.) {
                if(!SeeFlock())return Fail(TEXT("guest moth pose"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck lit crossing PASS"));
                Press(Binding(TEXT("Switch")));Phase(44);
            }
            if(Porch && ProbePhase==44 && !Me->Lit() && StreetFlock.Mode==DASuburb::Flight::Drawn && Street.Bell>0) {
                const auto* Lamp=CallLamps[BellAt.X<3380?0:1].Get();
                if(Lamp && Lamp->Intensity>530 && SeeFlock()) {
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck porch diversion PASS"));Phase(45);
                }
            }
            if(Porch && ProbePhase==45 && Me->GetActorLocation().Y<-900 && !Me->Lit()) {
                Press(Binding(TEXT("Switch")));Phase(46);
            }
            if(((ProbePhase==7 && !Porch) || (ProbePhase==46 && Me->Lit())) && TryAt(Tagged(Receiver)))Phase(8);
            if(ProbePhase==8 && Street.Scanning && Street.Strength()>.90 && TryAt(Tagged(Receiver)))Phase(9);
            if(ProbePhase==9 && Street.Matched && TryAt(Tagged(Tape))) {
                if(!Me->Lit())return Fail(TEXT("lamp for interrupted tape"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck street tuning PASS first=%d"),Street.First);Phase(10);
            }
            if(ProbePhase==10 && Feedback.Contains(TEXT("录坏"))) {
                Press(Binding(TEXT("Switch")));Phase(11);
            }
            // A lit recorder and the decoy bell are separate disturbances.
            // Wait for the last ring, as a player must, before trying a clean take.
            if(ProbePhase==11 && !Me->Lit() && Street.Bell<=0. && Since()>.35 && TryAt(Tagged(Tape)))Phase(12);
            if(ProbePhase==12 && Street.Recording && Street.Tape>2. && Street.Bypassed!=WithAlarm)Phase(13);
            if(ProbePhase==13 && Street.Saved && Street.Released && Street.Garage>0 && Street.Garage<1. &&
                ((Street.Bell>0)==WithAlarm)) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared tape PASS alarm=%d"),int(WithAlarm));Phase(14);
            }
            if(ProbePhase==14 && Street.Garage==1. && Street.Driven && PressurePad.IsInsideXY(Me->GetActorLocation()) &&
                Street.Gate>.2 && !StreetShutter->GetActorQuat().Equals(GarageClosed,.05))Phase(15);
            if(ProbePhase==15 && Street.Gate==1. &&
                StreetGate->GetActorLocation().Y>=FenceClosed.Y+423.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared suburb PASS"));Phase(16);
            }
        }
        return;
    }
    auto Place=[&](ADAOperator* Person,FVector Spot,FRotator Look=FRotator::ZeroRotator) {
        Person->GetCharacterMovement()->StopMovementImmediately();
        Person->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
        // The second late arrival may not be the walking probe's default partner.
        if(Person!=Me)CastChecked<ADADesk>(Person->GetController())->ClientSetLocation(Spot,Look);
        else {SetControlRotation(Look);Me->Eye->SetWorldRotation(Look);}
    };
    #include "CrewHillsCheck.inl"
    #include "CrewPlayhouseCheck.inl"
    #include "CrewInfirmaryCheck.inl"
    #include "CrewTransitCheck.inl"
    #include "CrewPipeworkCheck.inl"
    #include "CrewCrossingCheck.inl"
    #include "CrewAlpineCheck.inl"
    #include "CrewSeaCheck.inl"
    #include "CrewBeaconCheck.inl"
    #include "CrewDiveCheck.inl"
    #include "CrewKarstCheck.inl"
    #include "CrewCanopyCheck.inl"
    #include "CrewRillCheck.inl"
    #include "CrewEchoCheck.inl"
    #include "CrewArchiveCheck.inl"
    #include "CrewPoolCheck.inl"
    static bool Lost=false;
    if(InPark || InPower) {
        if(ProbePhase==2 && (Me->Fallen || (Guest && Satchel.Held()!=DABag::Lamp))) {
            UE_LOG(LogTemp,Error,TEXT("CrewCheck lost equipment at %s held=%d lamp=%d wear=%d"),*UGameplayStatics::GetCurrentLevelName(this),
                int(Satchel.Held()),int(RoomLamp),int(Me->Wear));
            return Fail(TEXT("missing entry items"));
        }
    }
    if(InPark) {
        if(Traffic.Num()!=6 || Vacant.Num()!=8 || PullHandles.Num()!=2 || !CallLens.IsValid())
            return Fail(TEXT("garage population"));
        const bool CheckBell=FParse::Param(FCommandLine::Get(),TEXT("DACrewParking"));
        const auto& Ground=Traffic[0];
        if(CheckBell && ProbePhase==41 && Ground.Motion.Lured && Ground.Headlights && LastCall==1 &&
            PullAngle>40 && Ground.Motion.X>-1150 && Ground.Motion.Active()) {
            for(auto& Handle:PullHandles)if(!Handle.IsValid() || Handle->GetActorRotation().Roll<40.)
                return Fail(TEXT("garage handle"));
            Phase(42);
        }
        if(CheckBell && ProbePhase==42 && Ground.Motion.Lured && LastCall==2 && !Ground.Headlights &&
            Ground.Motion.X>1250 && PullAngle==0) {
            if(!Parking.Authorized || !Parking.Tripped || !Parking.EntryCircuit || LastStrip!=3)
                return Fail(TEXT("remote axle switch"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck ground bell PASS"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck two axles blue gate PASS"));
            Phase(Guest?5:6);
        }
        if(!Guest) {
            if(ProbePhase==2 && Since()>.45) {
                if(!Reach(TEXT("Donor"),Me) || !Parking.Ticket)return Fail(TEXT("garage ticket"));
                if(!Reach(TEXT("JumpPack"),Other))return Fail(TEXT("jump pack reach"));
                Phase(3);
            }
            if(ProbePhase==3 && Parking.Battery && Since()>.2) {
                if(!Reach(TEXT("Roller"),Me) || !Parking.Running)return Fail(TEXT("roller ignition"));
                // Keep both people outside the car's sweep during accelerated travel.
                const FVector Roof(-1309,492,1593);
                Other->SetActorLocation(Roof);Partner->ClientSetLocation(Roof,FRotator::ZeroRotator);
                Me->SetActorLocation(FVector(932,104,992));
                Phase(4);
            }
            if(ProbePhase==4 && Since()>1.1) {
                for(int I=0;I<100 && !Parking.Powered;++I)TickPark(.095f);
                if(!Parking.Powered)return Fail(TEXT("roller position"));
                if(Parking.EntryTicket!=CheckBell && !Reach(TEXT("Reverser"),Me))return Fail(TEXT("circuit switch"));
                if(CheckBell) {
                    if(!Reach(TEXT("Pay"),Me) || !Parking.NeedsCar())return Fail(TEXT("miswired booth"));
                    Me->SetActorLocation(FVector(1410,930,98));
                    if(!Reach(TEXT("RelayCall"),Other))return Fail(TEXT("remote bell reach"));
                }
                Phase(CheckBell?41:5);
            }
            if(ProbePhase==5 && Since()>.52) {
                if(!Reach(TEXT("Pay"),Me) || !Parking.Authorized)return Fail(TEXT("pay terminal"));
                Phase(6);
            }
            if(ProbePhase==6 && Parking.Open() && Since()>2.86) {
                if(Other->Fallen || Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("guest lost at garage"));
                if(!Reach(TEXT("Grid"),Me) || !Parking.Finished)return Fail(TEXT("garage gate"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared park PASS"));Phase(7);
            }
        } else {
            if(ProbePhase==2 && TryAt(Tagged(TEXT("JumpPack"))))Phase(3);
            if(ProbePhase==3 && Parking.Ticket && Parking.Battery && Parking.Running && Parking.Travel>80 &&
                Tagged(TEXT("JumpPack"))->IsHidden() && Roller->GetActorLocation().X<1430.)Phase(4);
            if(ProbePhase==4 && Parking.Powered && Parking.Blackout() && LightsOut && Filled && Shared.Space!=0)
                Phase(CheckBell?40:5);
            if(CheckBell && ProbePhase==40 && Parking.NeedsCar() && !LightsOut && LastStrip==1 && LastBellGlow==3 &&
               TryAt(Tagged(TEXT("RelayCall"))))Phase(41);
            if(ProbePhase==5 && Parking.Open() && !LightsOut && FMath::Abs(Roller->GetActorLocation().X+1510.)<1. &&
               FMath::Abs((Parking.EntryCircuit?EntryArm:ExitArm)->GetActorRotation().Pitch)>80.) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared park PASS"));Phase(6);
            }
        }
        return;
    }
    if(InPower) {
        const FName Leads[]={TEXT("BranchOne"),TEXT("BranchTwo"),TEXT("BranchThree")};
        const bool Overhead=FParse::Param(FCommandLine::Get(),TEXT("DACrewSwitchroom"));
        auto AtCraneEnd=[&]() {
            return Power.Direction==0 && Power.Crab>=1 && CraneSpan.IsValid() &&
                   FMath::Abs(CraneSpan->GetActorLocation().X-4385)<.5;
        };
        if(!Guest) {
            // The simulated operator has no movement input between actions.
            // Take cover after either route's last remote switch. The hound
            // can still hunt both players while the host finishes the job.
            auto TakeCover=[&]() {
                FVector Shelter(350,1560,93);
                const FRotator Away(0,18,0);
                if(!GetWorld()->FindTeleportSpot(Other,Shelter,Away) ||
                   !GetWorld()->LineTraceTestByChannel(FVector(1180,1135,85),Shelter+FVector(0,0,62),
                      ECC_Visibility,FCollisionQueryParams(NAME_None,false,Other)))return false;
                Other->GetCharacterMovement()->StopMovementImmediately();
                Other->SetActorLocation(Shelter,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Shelter,Away);
                UE_LOG(LogTemp,Display,TEXT("CrewCheck passenger shelter PASS"));
                return true;
            };
            if(ProbePhase==2 && Since()>.5) {
                // One player is the nearer target. Their partner, behind
                // them, has the lamp and must land two distinct flashes.
                const FVector TorchAt(2110,2160,93);
                Me->SetActorLocation(FVector(1970,2160,93));SetControlRotation(FRotator::ZeroRotator);
                Other->SetActorLocation(TorchAt,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(TorchAt,FRotator(-15,180,0));
                Hunter->Portrait(FVector(1660,2160,0),FRotator::ZeroRotator);
                Phase(51);
            }
            if(ProbePhase==51 && Hunter->Repelled()) {
                if(Quarry.Get()!=Me || Me->Fallen || Other->Fallen || Since()<.52 || Hunter->Pursuing())
                    return Fail(TEXT("support light and independent target"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck partner flash PASS"));Phase(52);
            }
            if(ProbePhase==52 && Since()>.38) {
                if(!Reach(TEXT("Diesel"),Other))return Fail(TEXT("diesel location"));
                Me->SetActorLocation(FVector(184,1765,93));Phase(3);
            }
            if(ProbePhase==3 && Power.Primed && Since()>.5) {
                if(Power.Isolated() || !Reach(Leads[Power.Fault],Other))return Fail(TEXT("remote cutout location"));
                Phase(31);
            }
            if(ProbePhase==31 && Power.Source==DAPower::Feed::Bridge && Since()>.56) {
                if(CutAngle[Power.Fault]>-42.f)return Fail(TEXT("physical cutout"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck branch matched PASS"));
                if(Overhead) {
                    if(!Reach(TEXT("CraneWest"),Other))return Fail(TEXT("travelling crane location"));
                    Phase(61);
                } else {
                    if(!TakeCover())return Fail(TEXT("missing generator cover"));
                    if(!Reach(TEXT("Selector"),Me) || Power.Source!=DAPower::Feed::Fan)return Fail(TEXT("fan source"));
                    Phase(4);
                }
            }
            if(ProbePhase==61 && Power.Direction==1 && Power.Crab>.045f) {
                if(!TakeCover())return Fail(TEXT("missing crane operator cover"));
                if(!Reach(TEXT("PhaseDial"),Me) || !Power.Unlatched)return Fail(TEXT("relay lid"));
                Me->SetActorLocation(FVector(266,1805,93));
                Phase(62);
            }
            if(ProbePhase==62 && Power.Lid==1 && Power.Left() && Power.Right() && Since()>.86) {
                if(!Reach(TEXT("PhaseDial"),Me) || !Power.Matched)return Fail(TEXT("contact overlap"));
                Me->SetActorLocation(FVector(266,1805,93));Phase(63);
            }
            if(ProbePhase==63 && AtCraneEnd() && BoxCover.IsValid() && BoxCover->GetActorRotation().Yaw>106) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck travelling crane PASS"));Phase(5);
            }
            if(ProbePhase==4 && Since()>.6) {
                const FVector Pad(DAPower::TreadX,DAPower::TreadY,93);
                Other->GetCharacterMovement()->StopMovementImmediately();
                Other->SetActorLocation(Pad,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Pad,FRotator(-20,90,0));
                Phase(41);
            }
            if(ProbePhase==41 && Power.Weighted && Since()>.48) {
                if(Power.Valve>0 || Power.Bleeding || !WeighsOnTread(Other) ||
                   !Reach(TEXT("Purge"),Me) || !Power.Bleeding)return Fail(TEXT("red valve and guest tread"));
                Me->SetActorLocation(FVector(245,1782,93));Phase(42);
            }
            if(ProbePhase==42 && Power.Weighted && Power.Valve>.58f) {
                if(WeighsOnTread(Me) || !WeighsOnTread(Other) || Power.Steam<.95f || ExhaustSignal!=3 ||
                    !Vapour[0].IsValid() || !Vapour[0]->IsVisible())return Fail(TEXT("guest pedal load"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared steam PASS"));Phase(43);
            }
            if(ProbePhase==43 && Power.Ready()) {
                if(ExhaustSignal!=4 || Power.Steam<.9f || Other->Fallen || !TakeCover())
                    return Fail(TEXT("guest pressure latch"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck latched pedal PASS"));Phase(5);
            }
            if(ProbePhase==5 && Power.Ready() && Since()>1.4) {
                if(!Reach(TEXT("Tie"),Me) || !Power.Connected)return Fail(TEXT("power up"));
                Me->SetActorLocation(FVector(184,1765,93));Phase(6);
            }
            if(ProbePhase>2 && ProbePhase<7 && (Other->Fallen || Partner->Satchel.Held()!=DABag::Lamp)) {
                UE_LOG(LogTemp,Error,TEXT("CrewCheck power phase=%d fallen=%d held=%d rider=%s hound=%s"),
                    ProbePhase,int(Other->Fallen),int(Partner->Satchel.Held()),*Other->GetActorLocation().ToString(),
                    *Hunter->GetActorLocation().ToString());
                return Fail(TEXT("power passenger lost before dispatch"));
            }
            if(ProbePhase==6 && Power.Open() && Since()>3.) {
                if(!Reach(TEXT("Road"),Me) || !Power.Finished)return Fail(TEXT("road switch"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared power PASS"));Phase(7);
            }
        } else {
            if(ProbePhase==2 && FVector::Dist2D(Me->GetActorLocation(),FVector(2110,2160,93))<15) {
                if(!Me->Lit())return Fail(TEXT("carried torch on arrival"));
                Press(Binding(TEXT("Switch")));Phase(51);
            }
            if(ProbePhase>=51 && ProbePhase<=53) {
                SetControlRotation((FVector(1712,2160,52)-Me->Eye->GetComponentLocation()).Rotation());
                const bool NeedOn=ProbePhase!=52;
                if(Me->Lit()!=NeedOn && Since()>(NeedOn?.21:.36)) {
                    Press(Binding(TEXT("Switch")));Phase(ProbePhase+1);
                }
            }
            if(ProbePhase==54 && Me->Lit() && TryAt(Tagged(TEXT("Diesel"))))Phase(3);
            if(ProbePhase==3 && Power.Primed && !Power.Isolated() && TryAt(Tagged(Leads[Power.Fault])))Phase(31);
            if(ProbePhase==31 && Power.Isolated() && CutAngle[Power.Fault]<-42) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck branch matched PASS"));Phase(Overhead?61:4);
            }
            if(ProbePhase==61 && TryAt(Tagged(TEXT("CraneWest"))))Phase(62);
            if(ProbePhase==62 && Power.Direction==1 && Power.Crab>.1f && Power.Crab<.88f &&
               CraneSpan.IsValid() && CraneSpan->GetActorLocation().X>1590)Phase(63);
            if(ProbePhase==63 && AtCraneEnd() && Power.Matched && BoxCover.IsValid() && BoxCover->GetActorRotation().Yaw>106) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck travelling crane PASS"));Phase(5);
            }
            if(ProbePhase==4 && Power.Source==DAPower::Feed::Fan && Power.Bleeding && Power.Weighted &&
               Power.Valve>.36f && Power.Steam>.94f && ExhaustSignal==3 && TreadDepth>2.8f &&
               Vapour[0].IsValid() && Vapour[0]->IsVisible()) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared steam PASS"));Phase(42);
            }
            if(ProbePhase==42 && Power.Ready() && !Power.Weighted && Power.Steam>.65f && ExhaustSignal==4) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck latched pedal PASS"));Phase(5);
            }
            if(ProbePhase==5 && Power.Open() && Panel->GetActorLocation().Z>ClosedPosition.Z+360) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared power PASS"));Phase(6);
            }
        }
        return;
    }
    if(!InBay) {
        if(!Guest) {
            if(ProbePhase==2 && Since()>.24) {
                auto* Drink=FixedKit[DABag::Water].Get();
                Me->SetActorLocation(FVector(245,3078,92));
                if(!Drink || !Click(Drink,(Drink->GetActorLocation()+FVector(0,0,12)-Me->Eye->GetComponentLocation()).Rotation()) ||
                    Satchel.Held()!=DABag::Water)return Fail(TEXT("host canteen pickup"));
                Phase(3);
            }
            if(ProbePhase==3 && Other->Wear==9 && Other->GetActorLocation().Y<3074.) {
                if(Partner->Satchel.Held()!=DABag::Lamp || Supplies.Contains(FixedKit[DABag::Water]))return Fail(TEXT("item split"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck replicated movement PASS speed=%.2f"),Other->GetVelocity().Size2D());
                Phase(4);
            }
            if(ProbePhase==4 && Other->bIsCrouched && Other->Joints.Duck>.8f) {
                const double Boots=Other->Suit->GetComponentLocation().Z;
                if(FMath::Abs(Boots)>6.)return Fail(TEXT("replicated feet below floor"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck crouch PASS boots=%.2f"),Boots);
                Phase(40);
            }
            if(ProbePhase==40 && !Other->bIsCrouched && Since()>.65) {
                if(!Reach(TEXT("Call"),Other))return Fail(TEXT("call stand"));
                Phase(5);
            }
            if(ProbePhase==5 && Line.Answered) {
                if(!Reach(TEXT("Breaker"),Me) || !Line.Quiet)return Fail(TEXT("switch down"));
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.65) {
                Line.East=true;
                if(!Reach(TEXT("Recorder"),Me) || !Line.Heard)return Fail(TEXT("playback"));
                Phase(7);
            }
            if(ProbePhase==7 && Since()>1.6) {
                if(Chimes.Code!=DAPatch::RingCode::Pair || Chimes.Count!=2)return Fail(TEXT("host paired rings"));
                if(!Reach(TEXT("Breaker"),Me) || Line.Quiet)return Fail(TEXT("switch up"));
                if(!Line.CanCallBack() || !Reach(TEXT("Recorder"),Other))return Fail(TEXT("return switch"));
                Phase(71);
            }
            if(ProbePhase==71 && Line.CalledBack) {
                if(Chimes.Code!=DAPatch::RingCode::ReturnCall || Line.CanCallBack())return Fail(TEXT("guest return call"));
                Phase(72);
            }
            if(ProbePhase==72 && Since()>2.9) {
                if(Chimes.Count!=3)return Fail(TEXT("host return rings"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck paired rings and guest callback PASS"));
                Phase(8);
            }
            if(ProbePhase==8 && Since()>.35) {
                if(!Reach(Line.East?TEXT("East"):TEXT("West"),Me) || !Line.Patched)return Fail(TEXT("connect call"));
                Phase(9);
            }
            if(ProbePhase==9 && Since()>.35) {
                if(!Reach(TEXT("Seam"),Me) || !Line.Open)return Fail(TEXT("open seam"));
                Phase(10);
            }
            if(ProbePhase==10 && Progress>=1 && Since()>2.1) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hall PASS"));
                if(!Reach(TEXT("Gate"),Me) || !Line.Done)return Fail(TEXT("warehouse travel"));
                Phase(11);
            }
        } else {
            if(ProbePhase==2 && Since()>.22) {
                if(!TryAt(Tagged(TEXT("Torch"))))return Fail(TEXT("client torch ray"));
                Phase(3);
            }
            if(ProbePhase==3 && Satchel.Held()==DABag::Lamp) {
                Press(Binding(TEXT("Pack")));
                if(Screen!=Page::Pack || UGameplayStatics::IsGamePaused(this))return Fail(TEXT("bag did not leave world running"));
                PackFocus=0;Press(EKeys::Enter);PackFocus=4;Press(EKeys::Enter);Phase(4);
            }
            if(ProbePhase==4 && Satchel.Item[4]==DABag::Lamp) {
                Press(EKeys::SpaceBar);Press(EKeys::Escape);Phase(5);
            }
            if(ProbePhase==5 && Satchel.Held()==DABag::Lamp && (Other->Wear&7)==DABag::Water) {
                Press(Binding(TEXT("Switch")));
                SetControlRotation(FRotator(0,-90,0));
                MoveKey(Binding(TEXT("Run")),IE_Pressed);MoveKey(Binding(TEXT("Forward")),IE_Pressed);
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.43) {
                MoveKey(Binding(TEXT("Run")),IE_Released);MoveKey(Binding(TEXT("Forward")),IE_Released);
                if(!Me->Lit() || !FixedKit[DABag::Water]->IsHidden() || !FixedKit[DABag::Lamp]->IsHidden() ||
                    Me->GetActorLocation().Y>=3074.)return Fail(TEXT("client movement and collected props"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck client kit PASS"));
                MoveKey(Binding(TEXT("Duck")),IE_Pressed);
                Phase(70);
            }
            if(ProbePhase==70 && Me->bIsCrouched && Since()>.55) {
                MoveKey(Binding(TEXT("Duck")),IE_Released);
                Phase(7);
            }
            if(ProbePhase==7 && TryAt(Tagged(TEXT("Call"))))Phase(8);
            auto BankMatches=[&](float Expected) {
                for(TActorIterator<AActor> It(GetWorld());It;++It) {
                    if(!It->ActorHasTag(TEXT("ExchangeBank")))continue;
                    auto* Fixture=It->FindComponentByClass<UStaticMeshComponent>();
                    const auto* Glass=Fixture?Fixture->GetMaterial(1):nullptr;
                    float TubePower=-1.f;
                    return Glass && Glass->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Mains")),TubePower)
                        && TubePower==Expected;
                }
                return false;
            };
            if(ProbePhase==8 && Line.Answered && Line.Quiet) {
                int Lamps=0;
                for(TActorIterator<ALight> It(GetWorld());It;++It)if(It->ActorHasTag(TEXT("Bank"))) {
                    if(It->GetLightComponent()->IsVisible())return Fail(TEXT("lit bank on guest"));
                    ++Lamps;
                }
                if(Lamps!=4 || !BankMatches(0.f))return Fail(TEXT("recorder tubes still lit"));
                Phase(9);
            }
            if(ProbePhase==9 && Line.CanCallBack() && Chimes.Code==DAPatch::RingCode::Pair && Chimes.Count==2 &&
               TryAt(Tagged(TEXT("Recorder"))))Phase(91);
            if(ProbePhase==91 && Line.CalledBack && Chimes.Code==DAPatch::RingCode::ReturnCall && Chimes.Count==3) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck paired rings and guest callback PASS"));
                Phase(92);
            }
            if(ProbePhase==92 && Line.Open && Line.Patched && Line.Heard && !Line.Quiet && Progress>=1. &&
                Panel && Panel->GetActorLocation().Z-ClosedPosition.Z>350.) {
                if(!BankMatches(1.f) || Chimes.Count)return Fail(TEXT("recorder tubes or cue did not reset"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck shared hall PASS"));Phase(10);
            }
        }
        return;
    }
    if(ProbePhase==2) {
        if(Satchel.Held()!=(Guest?DABag::Lamp:DABag::Water) || Me->Lit()!=Guest)return Fail(TEXT("per-player arrival kit"));
        UE_LOG(LogTemp,Display,TEXT("CrewCheck %s PASS"),Lost?TEXT("team restore"):TEXT("server travel"));
        Phase(Lost?20:3);
    }
    if(!Lost) {
        if(!Guest) {
            if(ProbePhase==3 && Since()>1.) {
                // Spawn a test encounter at the patrol's actual floor mark,
                // then allow normal sight, pursuit and collision to resolve.
                const auto Spot=FVector(2380,2040,93);
                Other->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
                Partner->ClientSetLocation(Spot,FRotator::ZeroRotator);
                Hunter->Portrait(FVector(2560,2040,0),FRotator(0,180,0));Phase(4);
            }
            if(ProbePhase==4 && Other->Fallen) {
                if(Partner->Satchel.Find(DABag::Lamp)!=-1 || Me->Fallen)return Fail(TEXT("isolated death"));
                Phase(5);
            }
            // The guest needs to finish the capture and see the drop before the host takes it.
            if(ProbePhase==5 && Since()>DAFinal::Cut+1.3f) {
                AActor* Lamp=nullptr;
                for(const auto& Pair:Supplies)if(Pair.Value==DABag::Lamp)Lamp=Pair.Key.Get();
                if(!Lamp)return Fail(TEXT("missing dropped lamp"));
                Me->SetActorLocation(Lamp->GetActorLocation()+FVector(-79,0,92));
                if(!Click(Lamp,(Lamp->GetActorLocation()+FVector(0,0,5)-Me->Eye->GetComponentLocation()).Rotation()) ||
                   Satchel.Find(DABag::Lamp)<0)return Fail(TEXT("pick up teammate lamp"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck recovered loot PASS"));
                Phase(6);
            }
            if(ProbePhase==6 && Since()>.7) {
                Hunter->Portrait(FVector(2560,2040,0),FRotator(0,180,0));Phase(7);
            }
            if(ProbePhase==7 && Me->Fallen) {Lost=true;Phase(8);}
        } else {
            if(ProbePhase==3 && Me->Fallen && Observing.Get()==Other && ViewRig && GetViewTarget()==ViewRig) {
                int Loot=0;for(const auto& Pair:Supplies)if(Pair.Value==DABag::Lamp)++Loot;
                if(Loot==1 && Satchel.Find(DABag::Lamp)<0 && Me->Remains.Num()==6 && Me->Drops.Num()==61) {
                    Press(Binding(TEXT("Use")));Press(Binding(TEXT("Pack")));
                    if(Screen!=Page::Play)return Fail(TEXT("dead player equipped gear"));
                    UE_LOG(LogTemp,Display,TEXT("CrewCheck spectate PASS"));Phase(4);
                }
            }
            if(ProbePhase==4 && Other->Fallen) {Lost=true;Phase(8);}
        }
        return;
    }
    if(ProbePhase<20)return;
    const bool Isolate=FParse::Param(FCommandLine::Get(),TEXT("DACrewCutout"));
    if(Isolate && ProbePhase<25) {
        if(!Guest) {
            if(ProbePhase==20 && Since()>.45) {
                if(!Reach(TEXT("Starter"),Me) || !Bay.Powered)return Fail(TEXT("direct generator"));
                Phase(21);
            }
            if(ProbePhase==21 && Since()>.3) {
                if(!Reach(TEXT("Dispatch"),Me) || !Bay.Dispatched)return Fail(TEXT("direct track"));
                for(int I=0;I<150 && !Bay.Fault;++I)TickBay(.1f);
                if(!Bay.Fault || Bay.Dark() || Bay.Spur || !Reach(TEXT("Repair"),Other))
                    return Fail(TEXT("maintenance stand"));
                Phase(22);
            }
            if(ProbePhase==22 && Since()>.9) {
                if(!Reach(TEXT("Diverter"),Me) || !Bay.Dark() || !Bay.Fault)return Fail(TEXT("isolate"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck isolated feeder PASS"));
                Phase(23);
            }
            if(ProbePhase==23 && Bay.Repaired && !Bay.Dark()) {
                for(int I=0;I<300 && !Bay.Aligned();++I)TickBay(.05f);
                if(!Bay.Aligned() || Bay.Hook || Bay.Latched || !Reach(TEXT("Brake"),Me) || !Bay.Docked)
                    return Fail(TEXT("manual capture"));
                UE_LOG(LogTemp,Display,TEXT("CrewCheck matched marks PASS"));
                Phase(25);
            }
        } else {
            if(ProbePhase==20 && Bay.Fault && !Bay.Dark())Phase(21);
            if(ProbePhase==21 && Bay.Fault && Bay.Dark() && LightsOut && TryAt(Tagged(TEXT("Repair"))))Phase(23);
            if(ProbePhase==23 && Bay.Repaired && !Bay.Fault) {
                UE_LOG(LogTemp,Display,TEXT("CrewCheck isolated repair PASS"));
                Phase(25);
            }
        }
        return;
    }
    if(!Guest) {
        if(ProbePhase==20 && Since()>.45) {
            if(!Reach(TEXT("Catcher"),Other))return Fail(TEXT("catcher stand"));
            Phase(21);
        }
        if(ProbePhase==21 && Bay.Hook) {
            const FVector Safe(436,2120,93);
            Other->SetActorLocation(Safe);Partner->ClientSetLocation(Safe,FRotator::ZeroRotator);
            if(!Reach(TEXT("Starter"),Me) || !Bay.Powered)return Fail(TEXT("start"));
            Phase(22);
        }
        if(ProbePhase==22 && Since()>.25) {
            if(!Reach(TEXT("Diverter"),Me) || !Bay.Spur)return Fail(TEXT("spur"));
            Phase(23);
        }
        if(ProbePhase==23 && Since()>.25) {
            if(!Reach(TEXT("Dispatch"),Me) || !Bay.Dispatched)return Fail(TEXT("dispatch"));
            Phase(24);
        }
        if(ProbePhase==24 && Since()>.75) {
            // Neither reader is under the carriage. The guest has the
            // only lamp and must acquire the receiver over the network.
            for(int I=0;I<100 && !Bay.HeardCall;++I)TickBay(.1f);
            if(!Bay.HeardCall || Bay.Work!=DABay::Lamp::Calling ||
               Bay.TravelCm!=DABay::State::Fork)return Fail(TEXT("spur ran unattended"));
            Phase(27);
        }
        if(ProbePhase==27 && Since()>.62) {
            const FVector Stand(850,2400,93);
            const auto Angle=(FVector(1950,2100,284)-Stand-FVector(0,0,70)).Rotation();
            Other->SetActorLocation(Stand);
            Partner->ClientSetLocation(Stand,Angle);
            Phase(28);
        }
        if(ProbePhase==28 && Bay.Work==DABay::Lamp::Lit && Bay.TravelCm>DABay::State::Fork+121) {
            if(!InAmber(Other->GetActorLocation(),Other) ||
               UnderCarriage(Other->GetActorLocation(),Other))return Fail(TEXT("guest beam range"));
            const auto Point=DABay::Track(Bay.TravelCm+101.f,true);
            Me->SetActorLocation({Point.X,Point.Y,93.});
            Phase(29);
        }
        if(ProbePhase==29 && Since()>.54) {
            if(Bay.Work!=DABay::Lamp::Under)return Fail(TEXT("host handoff"));
            for(int I=0;I<1000 && !Bay.Docked;++I) {
                // Stay with the amber light after the pawl catches. Waiting
                // back at the now unlit bend leaves the host in the patrol.
                const auto Point=EscortFloor(FMath::Min(Bay.Dock(),Bay.TravelCm+110.f));
                FHitResult Sweep;
                Me->SetActorLocation({Point.X,Point.Y,93.},true,&Sweep);
                if(Sweep.bBlockingHit || !UnderCarriage(Me->GetActorLocation(),Me)) {
                    UE_LOG(LogTemp,Error,TEXT("GantryCheck obstruction %.1f cm at %s heading to %.1f %.1f hit %s"),
                        Bay.TravelCm,*Me->GetActorLocation().ToString(),Point.X,Point.Y,*GetNameSafe(Sweep.GetActor()));
                    return Fail(TEXT("blocked on escort to shutter"));
                }
                TickBay(.1f);
            }
            if(!Bay.Docked || !Bay.Latched || !UnderCarriage(Me->GetActorLocation(),Me))return Fail(TEXT("bay stop"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck guest beam to host escort PASS"));
            Phase(25);
        }
        if(ProbePhase==25 && Since()>2.6) {
            if(Other->Fallen || Partner->Satchel.Held()!=DABag::Lamp)return Fail(TEXT("guest lost at bay"));
            if(!Reach(TEXT("Exit"),Me) || !Bay.Finished)return Fail(TEXT("exit"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bay PASS"));Phase(26);
        }
    } else {
        if(ProbePhase==20 && TryAt(Tagged(TEXT("Catcher"))))Phase(21);
        if(ProbePhase==21 && Bay.Hook && Bay.Spur && Bay.Dispatched && Bay.TravelCm>30)Phase(22);
        if(!Isolate && ProbePhase==22 && Bay.Work==DABay::Lamp::Calling)Phase(27);
        if(!Isolate && ProbePhase==27 && Bay.Work==DABay::Lamp::Lit && Me->Lit() && LastBallast>1.4f)Phase(28);
        if(!Isolate && ProbePhase==28 && Bay.Work==DABay::Lamp::Under && LastBallast<1.3f) {
            UE_LOG(LogTemp,Display,TEXT("CrewCheck moving lamp handoff PASS"));Phase(29);
        }
        if(ProbePhase==(Isolate?25:29) && Bay.Docked && Progress>=1.f && Panel->GetActorLocation().Z>ClosedPosition.Z+350 &&
            FMath::Abs(Bay.TravelCm-Shared.Travel*.1f)<.12f) {
            // Manual brakes hold the true stop position. Only a latched
            // load should be exactly centred in the receiving frame.
            if(FMath::Abs(Bay.TravelCm-Bay.Dock())>(Isolate?DABay::State::HalfWindow+.12f:.12f))
                return Fail(TEXT("gantry stopping position"));
            if(Bay.Latched==Isolate || Bay.Spur==Isolate || !BayCurtain.IsValid() ||
               BayCurtain->GetActorLocation().Z<360. || BaySignalState!=2)return Fail(TEXT("gantry appearance"));
            if(!Isolate && (!BayPawl.IsValid() || !BayPawl->GetActorLocation().Equals(FVector(1200,1100,0),2.1)))
                return Fail(TEXT("pawl position"));
            UE_LOG(LogTemp,Display,TEXT("CrewCheck shared bay PASS"));Phase(26);
        }
    }
}
#if defined(_MSC_VER) && !defined(__clang__)
UE_ENABLE_OPTIMIZATION_SHIP
#endif
#endif

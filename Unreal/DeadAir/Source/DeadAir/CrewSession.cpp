#include "DAStation.h"
#include "Highway.h"
#include "DAPursuer.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Engine/Light.h"
#include "Engine/NetConnection.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerState.h"
#include "Kismet/GameplayStatics.h"
#include "Net/UnrealNetwork.h"
#include "Sound/SoundBase.h"

namespace {
template<class Action>void CrewList(UWorld* World,Action Visit) {
    for(FConstPlayerControllerIterator I=World->GetPlayerControllerIterator();I;++I)
        if(auto* Reader=Cast<ADADesk>(I->Get()))Visit(Reader);
}
}
void ADADesk::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const {
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(ADADesk,Shared);
}
ADADesk* ADADesk::FloorDesk()const {
    return Cast<ADADesk>(GetWorld()->GetFirstPlayerController());
}
bool ADADesk::Fallen()const {
    const auto* Person=Cast<ADAOperator>(GetPawn());
    return Person && Person->Fallen;
}
void ADADesk::OnPossess(APawn* Possessed) {
    Super::OnPossess(Possessed);
    if(InCrew() && Briefed)SendBag();
}
void ADADesk::OnRep_Pawn() {
    Super::OnRep_Pawn();
    if(InCrew() && GetPawn() && GearModels.Num())SyncPack(false);
}

void ADADesk::CrewBegin() {
    if(auto* Shift=GetGameInstance<UDANightShift>()) {
        Shift->Calling=false;Shift->Closing=false;Shift->Moving=false;
        Shift->Message.Reset();
    }
    if(HasAuthority())PhoneList=UDANightShift::Addresses();
    SetNetUpdateFrequency(40.f);
    FixedKit.SetNum(6);
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(It->ActorHasTag(TEXT("Torch")))FixedKit[DABag::Lamp]=*It;
    }
    for(const auto& Pair:Supplies)if(!Cast<ADALooseKit>(Pair.Key.Get()))FixedKit[int(Pair.Value)]=Pair.Key;
    for(TActorIterator<ADALooseKit> It(GetWorld());It;++It)It->Dress();
    if(HasAuthority()) {
        Briefed=true;
        RestoreBag();
        SendBag();
    }
}

// PlayerController and Pawn can arrive in either order, especially over a VPN.
// Do not allow the first use or a snapshot until possession is acknowledged.
void ADADesk::ServerPresent_Implementation() {
    auto* Lead=FloorDesk();
    if(!Lead || !GetPawn() || IsLocalController() || Briefed)return;
    Briefed=true;
    GearModels=Lead->GearModels;
    GearAudio=Lead->GearAudio;
    Bell=Lead->Bell;
    Hunter=Lead->Hunter;
    InBay=Lead->InBay;InPark=Lead->InPark;InPower=Lead->InPower;InStreet=Lead->InStreet;OnRoad=Lead->OnRoad;
    InFarm=Lead->InFarm;InTown=Lead->InTown;
    InStage=Lead->InStage;InHotel=Lead->InHotel;
    InTide=Lead->InTide;InWard=Lead->InWard;
    InCity=Lead->InCity;InDrain=Lead->InDrain;
    InUtility=Lead->InUtility;InOffice=Lead->InOffice;
    InAirport=Lead->InAirport;InDesert=Lead->InDesert;
    InSummit=Lead->InSummit;InAerie=Lead->InAerie;
    InCourt=Lead->InCourt;InStrand=Lead->InStrand;InBeacon=Lead->InBeacon;
    InDive=Lead->InDive;InKarst=Lead->InKarst;InGrove=Lead->InGrove;InSpring=Lead->InSpring;
    InBath=Lead->InBath;InArchive=Lead->InArchive;InEcho=Lead->InEcho;
    if(InEcho)Booth.Join(Lead->Booth);
    if(InArchive)Lead->Vault.Read(Records);
    if(InBath)Lead->Basin.Read(Pool);
    if(InSpring)Lead->JoinRill(this);
    if(InGrove){Grove.ReadRiver(Lead->Grove);Protection=Grove.Time+4.5;}
    if(InKarst)Lead->JoinKarst(this);
    if(InDive)DiverSpawn();
    if(InStrand && Lead->Strand.Pilot())Lead->BoardSkiff(this);
    if(InAerie)SafePlank=GetPawn()->GetActorLocation();
    if(InDesert && Lead->Erg.At!=DAErg::Step::Camp)Erg.Water=3;
    if(InCity)Lead->JoinShuttle(this);
    if(InCity || InDrain)PreviousFeet=GetPawn()->GetActorLocation();
    // Anyone connecting after dispatch starts at the safe lower landing.
    // Never transport a player already walking around the upper floor.
    if(InHotel && Lead->Hotel.Phase>=DAHotel::Lift::Moving && GetPawn()->GetActorLocation().Z> -220.) {
        const FVector Landing(6040,0,-527);
        GetPawn()->SetActorLocation(Landing,false,nullptr,ETeleportType::TeleportPhysics);
        ClientSetLocation(Landing,FRotator::ZeroRotator);
    }
    if(Lead->Motorway) {
        uint8 Occupied=1;
        CrewList(GetWorld(),[&](ADADesk* Peer){
            if(Peer!=this && Peer->Briefed)Occupied|=1<<Peer->RoadSeat;
        });
        for(uint8 I=1;I<4;++I)if(!(Occupied&(1<<I))){RoadSeat=I;break;}
        Lead->Motorway->Board(this);
    }
    SendBag();
    Lead->Publish(this);
    Lead->Announce(TEXT("队友已接入。"),2);
    UE_LOG(LogTemp,Display,TEXT("Crew arrival %s players=%d"),*UGameplayStatics::GetCurrentLevelName(this),
        GetWorld()->GetNumPlayerControllers());
}

void ADADesk::ClientInfo_Implementation(const FString& Text,float Duration) {
    Say(Text,Duration);
}
void ADADesk::Announce(const FString& Text,float Duration) {
    CrewList(GetWorld(),[&](ADADesk* Reader){if(Reader->Briefed)Reader->ClientInfo(Text,Duration);});
}
void ADADesk::ClientPulse_Implementation(uint8 Source,uint8 Action) {
    if(HasAuthority())return;
    if(Motorway){Motorway->Event(DAMotor::Event(Action));return;}
    if(InPark) {
        if(DAPark::Event(Action)!=DAPark::Event::Complete)ParkEvent(DAPark::Event(Action));
        return;
    }
    if(InPower) {
        if(Action && Action<=6)for(TActorIterator<AActor> It(GetWorld());It;++It)
            if(PowerDevice(*It)==DAPower::Device(Action)) {
                BaySound(Action==4 || Action==2?TEXT("BleedHiss"):Action==5?TEXT("Chain"):TEXT("Catch"),It->GetActorLocation());
                break;
            }
        return;
    }
    if(InBay) {
        const auto Result=DABay::Result(Action);
        if(Result==DABay::Result::Complete)return;
        if(Source && Relay)UGameplayStatics::PlaySound2D(this,Relay,.48f);
        BayEvent(Result);
        return;
    }
    if(Source==8) {
        if(Rewind) {
            TArray<AActor*> Items;
            UGameplayStatics::GetAllActorsWithTag(this,TEXT("ShiftPlayer"),Items);
            if(Items.Num())UGameplayStatics::PlaySoundAtLocation(this,Rewind,Items[0]->GetActorLocation(),.87f);
        }
        return;
    }
    if(Relay)UGameplayStatics::PlaySound2D(this,Relay,.48f);
    if(Source==3 && Action>1)Ring(Action==3?TEXT("East"):TEXT("West"));
}
void ADADesk::Publish(ADADesk* Reader) {
    auto& Frame=Reader->Shared;
    Frame.Flags=1|(Hunter && Hunter->Pursuing()?2:0)|(AtTrialEnd?4:0);
    Frame.Removed=Claimed;
    Frame.Door=FMath::Clamp(FMath::RoundToInt(Progress*255),0,255);
    if(Hunter && !InCity) {
        Frame.Threat=Hunter->GetActorLocation();
        Frame.Facing=FRotator::CompressAxisToByte(Hunter->GetActorRotation().Yaw);
        if(InTide || InWard) Frame.Incline=Hunter->Incline();
    }
    if(Motorway){Motorway->SaveRide(Frame.Road,Reader->RoadSeat);return;}
    if(InStage){SaveStage(Frame);return;}
    if(InHotel){SaveHotel(Frame);return;}
    if(InTide){SaveTide(Frame);return;}
    if(InWard){SaveWard(Frame);return;}
    if(InAirport){SaveFlight(Frame,Reader);return;}
    if(InDesert){SaveErg(Frame,Reader);return;}
    if(InSummit){SaveSummit(Frame,Reader);return;}
    if(InAerie){SaveAerie(Frame,Reader);return;}
    if(InCourt){SaveCourt(Frame,Reader);return;}
    if(InEcho){SaveEcho(Frame,Reader);return;}
    if(InArchive){SaveArchive(Frame,Reader);return;}
    if(InBath){SavePool(Frame,Reader);return;}
    if(InSpring){SaveRill(Frame,Reader);return;}
    if(InGrove){SaveGrove(Frame,Reader);return;}
    if(InKarst){SaveKarst(Frame,Reader);return;}
    if(InDive){SaveDive(Frame,Reader);return;}
    if(InBeacon){SaveBeacon(Frame,Reader);return;}
    if(InStrand){SaveStrand(Frame,Reader);return;}
    if(InUtility){SaveUtility(Frame);return;}
    if(InOffice){SaveOffice(Frame);return;}
    if(InCity){SaveCity(Frame);return;}
    if(InDrain){SaveDrain(Frame);return;}
    if(InFarm){SaveFarm(Frame);return;}
    if(InTown){SaveTown(Frame,Reader);return;}
    if(InStreet){SaveStreet(Frame);return;}
    if(InPark){SavePark(Frame);return;}
    if(InPower) {
        Frame.Panel=uint16(Power.Source) | Power.Matched<<2 | Power.Bleeding<<3 | Power.Connected<<4 | Power.Finished<<5;
        Frame.PowerTime=FMath::RoundToInt(Power.Phase*1000);
        Frame.Travel=FMath::RoundToInt(Power.Valve*1000);
        Frame.Door=FMath::RoundToInt(Power.Lift*255);
        return;
    }
    if(InBay) {
        Frame.Panel=Bay.Powered | Bay.Spur<<1 | Bay.Dispatched<<2 | Bay.Fault<<3 | Bay.Repaired<<4 |
            Bay.Hook<<5 | Bay.Docked<<6 | Bay.Finished<<7 | (Bay.Direction<0)<<8;
        Frame.PowerTime=FMath::RoundToInt(Bay.Clock*1000);
        Frame.Travel=FMath::RoundToInt(Bay.TravelCm*10);
    } else {
        Frame.Panel=Line.Answered | Line.Quiet<<1 | Line.Heard<<2 | Line.Patched<<3 | Line.Open<<4 |
            Line.Done<<5 | Line.East<<6;
    }
}

void ADADesk::ApplyPanel(float Dt) {
    if(Line.Open && Panel && Progress<1.f) {
        Progress=FMath::Min(1.f,Progress+Dt*.88f);
        Panel->SetActorLocation(ClosedPosition+FVector(0,0,360*FMath::SmoothStep(0.f,1.f,Progress)));
    }
    if(GetWorld()->GetTimeSeconds()>=NextRing && (!IsValid(Signal) || !Signal->IsPlaying()) &&
        (!Line.Answered || (Line.Patched && !Line.Open)))Ring(Line.Patched?TEXT("Seam"):TEXT("Call"));
}

void ADADesk::UpdateGuest(float Dt) {
    if(!GetPawn())return;
    if(!(Shared.Flags&1)) {
        if(!Introduced || GetWorld()->GetTimeSeconds()>=NextReport) {
            ServerPresent();
            Introduced=true;
            NextReport=GetWorld()->GetTimeSeconds()+1.f;
        }
        return;
    }
    if(!Hunter && !InSummit && !InAerie && !InCourt && !InStrand && !InBeacon && !InDive && !InKarst && !InGrove && !InSpring && !InBath && !InArchive && !InEcho && !InAirport && !InDesert && !InPark && !OnRoad && !InFarm && !InTown && !InHotel)Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if(Hunter && !InCity && !InSummit && !InGrove) {
        const auto Role=InUtility?ECastRole::Passenger:InOffice?ECastRole::Duller:
            InWard?ECastRole::Clump:InTide?ECastRole::StairHound:
            InStage?ECastRole::Understudy:InBay?ECastRole::Keeper:
            (InPower || InStreet || InDrain)?ECastRole::Hound:ECastRole::Wire;
        Hunter->Mirror(GetPawn(),Role,Shared.Threat,FRotator::DecompressAxisFromByte(Shared.Facing),
            Shared.Flags&2,Dt,Shared.Incline,Shared.Ward.Arm);
    }
    if(Claimed!=Shared.Removed) {
        Claimed=Shared.Removed;
        for(int I=0;I<FixedKit.Num();++I)if(Claimed&(1<<I))
            if(auto* Kit=FixedKit[I].Get()) {
                Kit->SetActorHiddenInGame(true);
                Kit->SetActorEnableCollision(false);
                Supplies.Remove(Kit);
            }
    }
    const int Bits=Shared.Panel;
    const float Opened=Shared.Door/255.f;
    if(Progress<Opened-.12f || !HasFrame)Progress=FMath::Min(Opened,.999f);
    if(Motorway)Motorway->Follow(Shared.Road,Dt);
    else if(InStage)ReceiveStage();
    else if(InHotel)ReceiveHotel(Dt);
    else if(InTide)ReceiveTide();
    else if(InWard)ReceiveWard();
    else if(InAirport)ReceiveFlight(Dt);
    else if(InDesert)ReceiveErg(Dt);
    else if(InSummit)ReceiveSummit(Dt);
    else if(InAerie)ReceiveAerie(Dt);
    else if(InCourt)ReceiveCourt(Dt);
    else if(InStrand)ReceiveStrand(Dt);
    else if(InBeacon)ReceiveBeacon(Dt);
    else if(InDive)ReceiveDive(Dt);
    else if(InKarst)ReceiveKarst(Dt);
    else if(InGrove)ReceiveGrove(Dt);
    else if(InSpring)ReceiveRill(Dt);
    else if(InBath)ReceivePool(Dt);
    else if(InArchive)ReceiveArchive(Dt);
    else if(InEcho)ReceiveEcho(Dt);
    else if(InUtility)ReceiveUtility(Dt);
    else if(InOffice)ReceiveOffice(Dt);
    else if(InCity)ReceiveCity(Dt);
    else if(InDrain)ReceiveDrain(Dt);
    else if(InFarm)ReceiveFarm(Dt);
    else if(InTown)ReceiveTown(Dt);
    else if(InStreet)ReceiveStreet(Dt);
    else if(InPark)ReceivePark(Dt);
    else if(InPower) {
        const float PriorLift=Power.Lift,PriorValve=Power.Valve;
        Power.Source=DAPower::Feed(Bits&3);
        Power.Matched=Bits&4;Power.Bleeding=Bits&8;Power.Connected=Bits&16;Power.Finished=Bits&32;
        Power.Phase=.001f*Shared.PowerTime;Power.Valve=.001f*Shared.Travel;Power.Lift=Opened;
        RenderPower(PriorLift,PriorValve);
        UpdatePowerLights();
    } else if(InBay) {
        Bay.Powered=Bits&1;Bay.Spur=Bits&2;Bay.Dispatched=Bits&4;Bay.Fault=Bits&8;Bay.Repaired=Bits&16;
        Bay.Hook=Bits&32;Bay.Docked=Bits&64;Bay.Finished=Bits&128;
        Bay.Direction=Bits&256?-1:1;
        Bay.Clock=Shared.PowerTime*.001f;
        const float Before=Bay.TravelCm;
        Bay.TravelCm=HasFrame?FMath::FInterpTo(Before,Shared.Travel*.1f,Dt,20):Shared.Travel*.1f;
        RenderBay(Dt,!HasFrame || Before!=Bay.TravelCm);
        if(APawn* Person=GetPawn()) {
            const float Previous=FollowExposure;
            const bool Unsafe=Bay.Dark() && !InAmber(Person->GetActorLocation());
            FollowExposure=FMath::Max(0.f,FollowExposure+(Unsafe?Dt:-2*Dt));
            if(Previous<.5f && FollowExposure>=.5f)Say(TEXT("快进黄光里！"),2);
        }
    } else {
        const auto Before=Line;
        Line.Answered=Bits&1;Line.Quiet=Bits&2;Line.Heard=Bits&4;Line.Patched=Bits&8;Line.Open=Bits&16;
        Line.Done=Bits&32;Line.East=Bits&64;
        if(!HasFrame || Before.Quiet!=Line.Quiet)for(TActorIterator<ALight> It(GetWorld());It;++It)
            if(It->ActorHasTag(TEXT("Bank")))It->GetLightComponent()->SetVisibility(!Line.Quiet);
        if((Line.Answered && !Before.Answered) || (Line.Open && !Before.Open))Ring(NAME_None);
        if(Line.Patched && !Before.Patched && !Line.Open)Ring(TEXT("Seam"));
        ApplyPanel(Dt);
    }
    HasFrame=true;
    AtTrialEnd=Shared.Flags&4;
}
void ADADesk::UpdateHost(float Dt) {
    if(GetGameInstance<UDANightShift>()->Moving)return;
    if(!AtTrialEnd) {
        if(Motorway) {
            if(Caught()) {
                if(GetWorld()->GetTimeSeconds()>=RetryAt)Motorway->Restore();
            } else Motorway->TickDrive(Dt);
        } else if(InStage)TickStage(Dt);
        else if(InHotel)TickHotel(Dt);
        else if(InTide)TickTide(Dt);
        else if(InWard)TickWard(Dt);
        else if(InAirport)TickAirport(Dt);
        else if(InDesert)TickDesert(Dt);
        else if(InSummit)TickSummit(Dt);
        else if(InAerie)TickAerie(Dt);
        else if(InCourt)TickCourt(Dt);
        else if(InStrand)TickSkiff(Dt);
        else if(InBeacon)TickCapeCrew(Dt);
        else if(InDive)TickDiveCrew(Dt);
        else if(InKarst)TickKarstCrew(Dt);
        else if(InGrove)TickGroveCrew(Dt);
        else if(InSpring)TickRillCrew(Dt);
        else if(InBath)TickPoolCrew(Dt);
        else if(InArchive)TickArchiveCrew(Dt);
        else if(InEcho)TickEchoCrew(Dt);
        else if(InUtility)TickUtility(Dt);
        else if(InOffice)TickOffice(Dt);
        else if(InCity)TickCity(Dt);
        else if(InDrain)TickDrain(Dt);
        else if(InFarm)TickFarm(Dt);
        else if(InTown)TickTown(Dt);
        else if(InStreet)TickStreet(Dt);
        else if(InPark)TickPark(Dt);
        else if(InPower)ShiftPower(Dt);
        else if(InBay)TickBay(Dt);
        else ApplyPanel(Dt);
        // Allow the host to read or copy the address before anyone moves.
        // Opening an inventory or pausing later never stops a hunt.
        if(!Introduced) {
            Introduced=ChapterIndex>0 || GetWorld()->GetNumPlayerControllers()>1 || RecentStation>0 ||
                GetPawn()->GetVelocity().SizeSquared2D()>100.;
        }
        if(InFarm || InTown || InStage || InHotel || InTide || InWard || InCity || InDrain || InUtility || InOffice || InAirport || InDesert || InSummit || InAerie || InCourt || InStrand || InBeacon || InDive || InKarst || InGrove || InSpring || InBath || InArchive || InEcho)GroupWipe(!LivingReaders().IsEmpty());
        else if(Introduced)HuntCrew(Dt);
    }
    CrewList(GetWorld(),[&](ADADesk* Reader) {
        if(Reader==this || !Reader->Briefed)return;
        Reader->TickGear(Dt);
        if(auto* Who=Cast<ADAOperator>(Reader->GetPawn());Who && !Who->Fallen) {
            auto* M=CastChecked<UDAStride>(Who->GetCharacterMovement());
            const bool Charge=M->Sprint && M->IsMovingOnGround() && Who->GetVelocity().Size2D()>320;
            Who->Stamina=Reader->Hunted() || Reader->Fed>0?1.f:FMath::Clamp(Who->Stamina+Dt*(Charge?-.06f:.16f),0.f,1.f);
        }
        Publish(Reader);
    });
}

void ADADesk::CrewTick(float Dt) {
    if(!Feedback.IsEmpty() && GetWorld()->GetTimeSeconds()>=Until)Feedback.Reset();
    if(!GetPawn())return;
    if(OnRoad && !Motorway) {
        Motorway=GetWorld()->SpawnActor<ADAHighway>();
        Motorway->BeginDrive(this);
    }
    if(InKarst && !Fallen())KarstInput();
    if(InGrove && !Fallen())GroveInput();
    if(InSpring && !Fallen())RillInput();
    if(InBath && !Fallen())PoolInput();
    if(InArchive && !Fallen())ArchiveInput();
    TickGear(Dt);
    if(HasAuthority())UpdateHost(Dt);
    else UpdateGuest(Dt);
    if(Fallen())WatchThrough(Dt);
    if(AtTrialEnd && !Settled) {
        Settled=true;
        Show(Page::End);
        Feedback=Booth.Choice==DAEcho::End::Wipe?TEXT("磁带转到了头，耳机里只剩海浪。"):
            Booth.Source<0?TEXT("左声道接通了。总机那头传来一声关门响。"):TEXT("右声道接通了。总机那头传来一声关门响。");
        Until=GetWorld()->GetTimeSeconds()+3600;
    }
}

void ADADesk::HuntCrew(float Dt) {
    if(!InPark && (!Hunter || !Hunter->Ready()))return;
    bool GroupEyes=false,Flash=false;
    ADAOperator* Chosen=nullptr;
    double Best=DBL_MAX;
    FPrey Candidate{};
    int Alive=0;
    CrewList(GetWorld(),[&](ADADesk* Reader) {
        auto* Who=Cast<ADAOperator>(Reader->GetPawn());
        if(!Who || !Reader->Briefed || Who->Fallen)return;
        ++Alive;
        if(InPark)return;
        const auto Here=Who->GetActorLocation();
        const auto Feet=Here-FVector(0,0,Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const auto Eyes=Reader==this?Who->Eye->GetComponentLocation():Here+FVector(0,0,Who->bIsCrouched?47:70);
        const bool JustLit=GetWorld()->GetTimeSeconds()-Reader->FlashTime<.18;
        const bool Lit=bool(Who->Wear&8);
        FPrey Query{Feet,Eyes,InAmber(Here),InStreet?StreetDark(Here):InBay && Bay.Dark(),JustLit?Reader->LampDirection:Who->GetBaseAimRotation().Vector(),Lit};
        if(InPower || InStreet || InTide || InDrain) {
            const bool Facing=Hunter->CanFlash(Query);
            GroupEyes|=Facing;
            Flash|=Facing && Lit && !Reader->LastFlash && JustLit;
            Reader->LastFlash=Lit;
            // Keep the real light in the visibility calculation. Only the
            // per-operator edges can dazzle a hound when targets change.
        }
        // Never choose a hidden nearer player over a visible one. Keep
        // tracking the last sighting when the entire team breaks sight.
        const bool Visible=Hunter->Sees(Query);
        const double Range=FVector::Distance(Feet,Hunter->GetActorLocation());
        double Rating=Range+(Visible?0.:100000.)+(Quarry.Get()==Who?(Visible?-180.:-30000.):0.);
        if(InWard && Hunter->Striking()) {
            // A committed sweep cannot rotate to follow the original victim.
            // Resolve the nearest body still in the corridor at contact.
            Rating=(Hunter->InStrike(Query)?0.:100000.)+Range;
        } else if(InWard && Visible) {
            if(Range<148.)Rating-=8000.;
            else if(Hunter->LitClump(Query))Rating-=4000.;
        }
        if(Rating<Best) {Best=Rating;Chosen=Who;Candidate=Query;}
    });
    GroupWipe(Alive>0);
    if(!Alive || InPark)return;
    if(Best<50000.)Quarry=Chosen;
    const bool Fled=Hunter->Repelled(),Stared=Hunter->Hesitates();
    Hunter->AssistFlash(GroupEyes,Flash);
    if(Chosen && Hunter->Advance(Dt,Candidate))DieHere(Chosen);
    if(!Fled && Hunter->Repelled())Announce(TEXT("它躲开了。快走。"),1.7f);
    else if((InTide || InDrain) && !Stared && Hunter->Hesitates())Announce(TEXT("它停了。拿灯晃它的眼睛。"),1.7f);
}
void ADADesk::GroupWipe(bool Alive) {
    if(!Alive) {
        if(WipeAt<=0)WipeAt=GetWorld()->GetTimeSeconds()+2.8f;
        if(GetWorld()->GetTimeSeconds()>=WipeAt)ShiftTo(GetWorld()->GetOutermost()->GetName(),true);
        return;
    }
    WipeAt=0;
}

void ADADesk::DieHere(ADAOperator* Who) {
    if(!HasAuthority() || !Who || Who->Fallen)return;
    auto* Victim=Cast<ADADesk>(Who->GetController());
    if(!Victim)return;
    Who->Fallen=true;
    Victim->Erg.Viewing=Victim->Air.Viewing=false;
    Spill(Victim,Who);
    Who->FallDown();
    // Publish the impact and the recovery frames even if the first hit is
    // lethal. Breaking off here reset the arm before any peer could see it.
    if(InUtility && SecondQuarry.Get()==Who) {
        if(SecondSmile)SecondSmile->BreakOff();
        SecondQuarry.Reset();
    }
    if(!InCity && !InSummit && !InGrove && ((!InDrain && !InUtility && !InOffice) || Quarry.Get()==Who)) {
        if(Hunter && !(InWard && Hunter->Striking()))Hunter->BreakOff();
        Quarry.Reset();
    }
    Announce(TEXT("队友失联。东西落在他身边了。"),3);
}
void ADADesk::WatchThrough(float Dt) {
    if(Screen==Page::Pack)Show(Page::Play);
    TArray<ADAOperator*> Available;
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)if(!It->Fallen)Available.Add(*It);
    if(!Available.Num()) {Observing.Reset();return;}
    Available.Sort([](const ADAOperator& A,const ADAOperator& B){return A.GetUniqueID()<B.GetUniqueID();});
    const int Old=Available.IndexOfByKey(Observing.Get());
    Observing=Available[Old<0?0:(Old+SwapView+Available.Num())%Available.Num()];
    SwapView=0;
    if(!ViewRig) {
        ViewRig=GetWorld()->SpawnActor<ACameraActor>();
        ViewRig->GetCameraComponent()->bConstrainAspectRatio=false;
        ViewRig->GetCameraComponent()->SetFieldOfView(79);
    }
    const auto Look=InDive?Observing->DiverLook().Rotator():FRotator(-12,Observing->GetActorRotation().Yaw,0);
    const FVector Eyes=Observing->GetActorLocation()+(InDive?FVector::ZeroVector:FVector(0,0,Observing->bIsCrouched?38:61));
    const auto Offset=Look.RotateVector(FVector(-212,34,12));
    FHitResult Hit;
    const bool Block=GetWorld()->SweepSingleByChannel(Hit,Eyes,Eyes+Offset,FQuat::Identity,
        ECC_Visibility,FCollisionShape::MakeSphere(13),FCollisionQueryParams(NAME_None,false,Observing.Get()));
    ViewRig->SetActorLocationAndRotation(Eyes+Offset*(Block?FMath::Max(0.f,Hit.Time-.02f):1.f),Look);
    if(GetViewTarget()!=ViewRig)SetViewTarget(ViewRig);
}
void ADADesk::ShiftTo(const FString& Level,bool Retry) {
    auto* Shift=GetGameInstance<UDANightShift>();
    if(!Shift || !HasAuthority() || Shift->Moving)return;
    if(InArchive && !Retry && Level.EndsWith(TEXT("L006")))Shift->MasterTrack=int8(Records.Original);
    if(!Retry) {
        Shift->SurveyPost=0;
        Shift->Checkpoint.Reset();
        CrewList(GetWorld(),[&](ADADesk* Reader){
            if(Reader->Briefed)Shift->Checkpoint.Add(Reader->CrewTicket,FDAEntry{Reader->Satchel,Reader->RoomLamp});
        });
    }
    Shift->Moving=true;
    if(!GetWorld()->ServerTravel(Level+TEXT("?listen"),true)) {
        Shift->Moving=false;
        Announce(TEXT("没能切换关卡，请再试一次。"));
        return;
    }
    // A slow exit frame can consume the entire travel grace period before
    // the next network tick. Send the reliable travel RPCs now, and start
    // the grace period after this frame rather than before its hitch.
    GetWorld()->NextSwitchCountdown+=float(FApp::GetDeltaTime());
    CrewList(GetWorld(),[](ADADesk* Reader){
        if(UNetConnection* Conn=Reader->GetNetConnection())Conn->FlushNet();
    });
}

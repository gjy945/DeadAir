#include "DAStation.h"
#include "Highway.h"
#include "TimerManager.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Net/UnrealNetwork.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

ADALooseKit::ADALooseKit() {
    bReplicates=true;
    bAlwaysRelevant=true;
    SetReplicateMovement(true);
    SetNetUpdateFrequency(28);
    Model=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Item"));
    RootComponent=Model;
    Model->SetMobility(EComponentMobility::Movable);
    Model->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Model->SetGenerateOverlapEvents(false);
}
void ADALooseKit::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const {
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(ADALooseKit,Item);
    DOREPLIFETIME(ADALooseKit,Resting);
}
void ADALooseKit::BeginPlay() {Super::BeginPlay();Dress();}
void ADALooseKit::EndPlay(const EEndPlayReason::Type Why) {
    if(GetWorld() && !GetWorld()->bIsTearingDown)
        if(auto* Lead=Cast<ADADesk>(GetWorld()->GetFirstPlayerController()))Lead->Supplies.Remove(this);
    Super::EndPlay(Why);
}
void ADALooseKit::Configure(DABag::Kind Type,bool Loose) {
    Item=uint8(Type)|(Loose?0x80:0);
    Dress();
}
void ADALooseKit::Impact() {
    Resting=true;
    ForceNetUpdate();
    Dress();
}
void ADALooseKit::Dress() {
    auto* Lead=GetWorld()?Cast<ADADesk>(GetWorld()->GetFirstPlayerController()):nullptr;
    const int Kind=Item&7;
    if(!Lead || !Kind || !Lead->GearModels.IsValidIndex(Kind))return;
    Model->SetStaticMesh(Lead->GearModels[Kind]);
    if(Item&0x80)Lead->Supplies.Add(this,DABag::Kind(Kind));
    else if(!HasAuthority() && Resting && Kind==DABag::Signal && !Glow && !Lead->InEcho) {
        Glow=NewObject<UPointLightComponent>(this);
        Glow->SetupAttachment(Model);
        Glow->SetRelativeLocation(FVector(0,0,16));
        Glow->SetMobility(EComponentMobility::Movable);
        Glow->SetIntensityUnits(ELightUnits::Lumens);
        Glow->SetIntensity(398);Glow->SetLightColor(FLinearColor(1,.32f,.085f));
        Glow->SetSourceRadius(2);Glow->SetAttenuationRadius(816);
        Glow->SetVolumetricScatteringIntensity(.39f);
        Glow->SetCastShadows(true);Glow->RegisterComponent();
    }
}
void ADALooseKit::Echo_Implementation() {
    if(HasAuthority())return;
    if(auto* Lead=Cast<ADADesk>(GetWorld()->GetFirstPlayerController());Lead && Lead->Bell) {
        auto* Field=NewObject<USoundAttenuation>(this);
        Field->Attenuation.bSpatialize=true;
        Field->Attenuation.AttenuationShapeExtents.X=114;
        Field->Attenuation.FalloffDistance=4650;
        Field->Attenuation.bEnableOcclusion=true;
        UGameplayStatics::PlaySoundAtLocation(this,Lead->Bell,GetActorLocation(),FRotator::ZeroRotator,.79f,1.28f,0,Field);
    }
}

void ADADesk::RestoreBag() {
    if(auto* Shift=GetGameInstance<UDANightShift>()) {
        const auto& Entry=Shift->Checkpoint.FindOrAdd(CrewTicket);
        Satchel=Entry.Pack;
        RoomLamp=Entry.Lamp;
    }
}

void ADADesk::SendBag(uint8 Effect) {
    if(!HasAuthority() || !GetPawn())return;
    if(auto* Who=Cast<ADAOperator>(GetPawn())) {
        Who->Wear=uint8(Satchel.Held())|((Satchel.Held()==DABag::Lamp && RoomLamp)?8:0);
        Who->ForceNetUpdate();
    }
    uint64 Bits=0;
    for(int I=0;I<DABag::PackedSize;++I)Bits|=uint64(Satchel.Byte(I))<<(3*I);
    if(IsLocalController())ClientBag_Implementation(Bits,RoomLamp,Effect);
    else ClientBag(Bits,RoomLamp,Effect);
}
void ADADesk::ClientBag_Implementation(uint64 Bits,bool On,uint8 Effect) {
    DABag::State Payload;
    for(int I=0;I<DABag::PackedSize;++I)Payload.SetByte(I,(Bits>>(3*I))&7);
    if(!Payload.Valid())return;
    Satchel=Payload;
    RoomLamp=On;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent)return;
    Agent->Switched=On;
    if(Effect>=DABag::Water && Effect<=DABag::Signal) {
        if(Effect==DABag::Apple) {Fed=25;Agent->Stamina=1;PackSound(TEXT("AppleBite"),.68f);Say(TEXT("接下来 25 秒，跑步不消耗体力。"));}
        if(Effect==DABag::Water) {Agent->Stamina=1;PackSound(TEXT("WaterSip"),.72f);Say(TEXT("体力已恢复。"));}
        Agent->Tossing=Effect==DABag::Clock || Effect==DABag::Signal;
        if(Agent->Tossing)Agent->Prop->SetVisibility(false);
        Agent->Gesture=1;
        Agent->Raise=0;
        return;
    }
    if(Effect==6) {
        Agent->PressDepth=1;
        if(Agent->Click)UGameplayStatics::PlaySound2D(this,Agent->Click,.46f);
        Agent->RefreshGrip();return;
    }
    SyncPack(Effect!=0);
    if(Effect)PackSound(TEXT("Crank"),.28f);
    if(Effect>=10 && Effect<10+DABag::Slots) {
        const int I=Effect-10;
        Say(FString(ItemName(Satchel.Item[I]))+(I<3?TEXT("    已放入快捷位 ")+FString::FromInt(I+1):FString(TEXT("    已放进背包"))),1.7f);
    }
}

void ADADesk::RoomPress(uint8 Action,int A,int B) {
    if(!GetPawn() || Fallen() || A<0 || A>=DABag::Slots || B<0 || B>=DABag::Slots)return;
    ServerKit(Action,A,B,GetControlRotation().Vector());
}

void ADADesk::ServerKit_Implementation(uint8 Action,uint8 A,uint8 B,FVector_NetQuantizeNormal Direction) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(GetGameInstance<UDANightShift>()->Moving || !Agent || Agent->InCar || Agent->Fallen || !Briefed || A>=DABag::Slots || B>=DABag::Slots)return;
    if(Bridging() || Tethered())return;
    if(Action==0 && Satchel.Select(A))SendBag(1);
    if(Action==1 && Satchel.Move(A,B))SendBag(1);
    if(Action==2 && (Satchel.Hand==A && A<3?Satchel.Select(A):Satchel.Equip(A)))SendBag(1);
    const auto Type=Satchel.Held();
    if(Action!=3 || Type==DABag::Empty)return;
    if(Type==DABag::Lamp) {
        if(Direction.ContainsNaN() || !FMath::IsNearlyEqual(Direction.SizeSquared(),1.,.02))return;
        RoomLamp=!RoomLamp;
        if(RoomLamp){FlashTime=GetWorld()->GetTimeSeconds();LampDirection=Direction;}
        else LastFlash=false;
        SendBag(6);return;
    }
    if(Type==DABag::Apple && Fed>0) {ClientInfo(TEXT("留着等会儿吃。"),2);return;}
    if(Type==DABag::Clock || Type==DABag::Signal) {
        if(Direction.ContainsNaN() || !FMath::IsNearlyEqual(Direction.SizeSquared(),1.,.02))return;
        if(!IsLocalController()) {
            Agent->Eye->SetWorldRotation(Direction.Rotation());
            Agent->Eye->SetWorldLocation(Agent->GetActorLocation()+FVector(0,0,Agent->bIsCrouched?47:70));
        }
        if(!Toss(Type)) {
            if(!IsLocalController())ClientInfo(Feedback,2);
            return;
        }
    }
    if(Type==DABag::Water && InSummit)Rescue.Hypoxia=FMath::Max(0.,Rescue.Hypoxia-.72);
    if(Type==DABag::Apple)Fed=25;
    if(Type==DABag::Apple || Type==DABag::Water)Agent->Stamina=1;
    Satchel.Spend();
    SendBag(Type);
}

void ADADesk::ServerReach_Implementation(FVector_NetQuantizeNormal Direction,int8 Lean) {
    TouchInRoom(Direction,Lean);
}
void ADADesk::TouchInRoom(FVector Direction,int8 Lean) {
    auto* Host=FloorDesk();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Host || !HasAuthority() || Host->Driving() || GetGameInstance<UDANightShift>()->Moving || !Agent || Agent->Fallen || !Briefed || Direction.ContainsNaN() ||
        !FMath::IsNearlyEqual(Direction.SizeSquared(),1.,.02) || Lean<-100 || Lean>100)return;
    if(Host->InDive) {Host->DiveReach(this,Direction);return;}
    const float Now=GetWorld()->GetTimeSeconds();
    // Resolve the key-down ray using authoritative capsule position. The
    // direction was sampled before a possible mouse turn, never at RPC arrival.
    auto EyeAt=Agent->LeanEye(float(Lean)*.01f);
    FHitResult Wall;
    FCollisionQueryParams Query(NAME_None,true,Agent);
    if(Host->InCity && Host->City.Inside()) {
        // The cord runs along the ceiling. It can be pulled while facing a
        // water tower, but only by a passenger anchored to this vehicle.
        if(Agent->OnShuttle)Host->UseCity(nullptr,this);
        return;
    }
    if(Host->InStage && Host->StageRay(EyeAt,Direction)) {
        Host->UseStage(Host->Prop(TEXT("ShowLight")),this);
        return;
    }
    // An armed shutter points at the distant castle, outside hand reach.
    // The server still checks the operator is standing at the tripod.
    if(Host->InTown && Aiming && Host->TripodShot(this,EyeAt,Direction))return;
    GetWorld()->LineTraceSingleByChannel(Wall,EyeAt,EyeAt+Direction*246.,ECC_Visibility,Query);
    auto* Target=Host->NearbyGear(EyeAt,Direction,Wall);
    if(!Target)Target=Wall.GetActor();
    // A scope or splash can reach past the hand trace. Keep the ray sampled
    // on key-down and resolve it against the server's own scene.
    if((Host->InAirport || Host->InDesert || Host->InSummit || Host->InAerie || Host->InCourt || Host->InStrand || Host->InBeacon || Host->InKarst || Host->InGrove || Host->InSpring || Host->InBath || Host->InArchive || Host->InEcho) && (!Target ||
       (!Target->ActorHasTag(TEXT("Torch")) && !Host->Supplies.Contains(Target)) ||
       Air.Viewing || Erg.Viewing || Bridging() || Host->Hauler.Get()==this || Host->DishHand.Get()==this)) {
        if(Target && Target==RecentUse.Get() && Now-RecentStation<.065f)return;
        RecentUse=Target;RecentStation=Now;
        Host->JourneyRay(this,Target,EyeAt,Direction);
        return;
    }
    if(!Target)return;
    // The rungs are part of the well mesh. Only its dedicated, invisible
    // hit volume below the rim is actionable, after the physical lid clears.
    const bool Rungs=Host->InCity && Host->City.Cover>=1. && Target==Host->StopPart(TEXT("CityLadder"));
    if(Target->IsHidden() && !Rungs)return;
    // A nearby second switch is a new intent, even in the same net update.
    if(Target==RecentUse.Get() && Now-RecentStation<.065f)return;
    RecentUse=Target;
    RecentStation=Now;
    Host->CrewUse(this,Target);
}
void ADADesk::CrewUse(ADADesk* Caller,AActor* Target) {
    if(!Caller || !Target || !Caller->GetPawn())return;
    const bool Lamp=Target->ActorHasTag(TEXT("Torch"));
    if(Lamp || Supplies.Contains(Target)) {
        const auto Kind=Lamp?DABag::Lamp:Supplies.FindRef(Target);
        if(Kind==DABag::Lamp && Caller->Satchel.Find(Kind)>=0) {Caller->ClientInfo(TEXT("已经有一支巡检灯了。"),1.7f);return;}
        const int I=Caller->Satchel.Put(Kind);
        if(I==INDEX_NONE) {Caller->ClientInfo(TEXT("包里装不下了。"),1.8f);return;}
        if(I<DABag::Quick && (Kind==DABag::Lamp || Caller->Satchel.Held()==DABag::Empty))Caller->Satchel.Equip(I);
        Supplies.Remove(Target);
        if(auto* Loose=Cast<ADALooseKit>(Target))Loose->Destroy();
        else {
            Target->SetActorHiddenInGame(true);
            Target->SetActorEnableCollision(false);
            const int Slot=FixedKit.IndexOfByKey(Target);
            if(Slot>=0 && Slot<16)Claimed|=1<<Slot;
        }
        Caller->SendBag(10+I);
        return;
    }
    if(Motorway) {
        if(Motorway->IsExit(Target))Use(Target);
        return;
    }
    if(InStage){UseStage(Target,Caller);return;}
    if(InHotel){UseHotel(Target,Caller);return;}
    if(InTide){UseTide(Target);return;}
    if(InWard){UseWard(Target);return;}
    if(InUtility){UseUtility(Target,Caller);return;}
    if(InOffice){UseOffice(Target,Caller);return;}
    if(InCity){UseCity(Target,Caller);return;}
    if(InDrain){UseDrain(Target,Caller);return;}
    if(InFarm){UseFarm(Target);return;}
    if(InTown){UseTown(Target,Caller);return;}
    if(InStreet) {
        if(IsStreetDoor(Target) || StreetDevice(Target)!=DASuburb::Device::None)UseStreet(Target,Caller->GetPawn());
        return;
    }
    const bool Deck=Target->ActorHasTag(TEXT("ShiftPlayer"));
    static const FName Hall[]={TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("West"),TEXT("East"),TEXT("Seam"),TEXT("Gate")};
    static const FName Store[]={TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch"),TEXT("Repair"),TEXT("Catcher"),TEXT("Brake"),TEXT("Exit")};
    uint8 Device=0;
    for(int I=0;I<7;++I)if(Target->ActorHasTag(InBay?Store[I]:Hall[I]))Device=I+1;
    if(InPark)Device=uint8(ParkDevice(Target));
    if(InPower)Device=uint8(PowerDevice(Target));
    if(!Deck && !Device)return;
    if(Deck && GetWorld()->GetTimeSeconds()<TapeReady)return;
    auto From=Caller->GetPawn()->GetActorLocation();
    if(Hunter && !InAmber(From,Caller->GetPawn()))Hunter->Hear(From-FVector(0,0,90),InBay?950:1150);
    Feedback.Reset();
    uint8 LastCue=0;
    if(InPark) {
        const auto Change=UsePark(DAPark::Device(Device));
        if(Change==DAPark::Event::Battery) {
            Target->SetActorHiddenInGame(true);
            Target->SetActorEnableCollision(false);
        }
        ParkEvent(Change);LastCue=uint8(Change);
    } else if(InPower) {
        LastCue=uint8(UsePower(Target));
    } else if(InBay) {
        const auto Result=Bay.Use(DABay::Device(Device));
        if(Relay)UGameplayStatics::PlaySound2D(this,Relay,.48f);
        BayEvent(Result);
        LastCue=uint8(Result);
    } else {
        // Only broadcast a stroke accepted by the server. A repeated press
        // during playback must not start a second pattern on a delayed guest.
        const auto Previous=Chimes;
        Use(Target);
        if(Device==uint8(DAPatch::Device::Recorder) &&
            (Chimes.Code!=Previous.Code || Chimes.StrokeAt!=Previous.StrokeAt))
            LastCue=uint8(Chimes.Code);
    }
    const auto Local=Feedback;
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed) {
            Publish(Peer);
            Peer->ClientPulse(Deck?8:Device,LastCue);
            if(!Local.IsEmpty())Peer->ClientInfo(Local,FMath::Max(.5f,Until-GetWorld()->GetTimeSeconds()));
        }
}
void ADADesk::Spill(ADADesk* Person,ADAOperator* Who) {
    const FVector Here=Who->GetActorLocation();
    int N=0;
    for(const auto Type:Person->Satchel.Item)if(Type!=DABag::Empty) {
        FVector Place=Here;
        FHitResult Hit;
        FCollisionQueryParams Query(NAME_None,false,Who);
        for(int Try=0;Try<12;++Try) {
            const FVector Near=Here+FRotator(0,(N*137+Try*31)%360,0).Vector()*(39+N*4);
            if(GetWorld()->LineTraceTestByChannel(Here,Near,ECC_Visibility,Query))continue;
            if(GetWorld()->LineTraceSingleByChannel(Hit,Near,Near-FVector(0,0,148),ECC_Visibility,Query) && Hit.Normal.Z>.65) {
                Place=Hit.ImpactPoint;break;
            }
        }
        if(Place==Here)Place.Z-=Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        // Empty the inventory atomically on contact. The floor items appear
        // on the same beat as the tear, even if the victim has disconnected.
        auto Drop=[World=GetWorld(),Place,Type,N]() {
            if(auto* Prop=World->SpawnActor<ADALooseKit>(Place,FRotator(0,N*137,0)))Prop->Configure(Type,true);
        };
        if(Who->Capture.Style && Who->TakeAge()<DAFinal::Tear) {
            FTimerHandle Ticket;
            GetWorldTimerManager().SetTimer(Ticket,FTimerDelegate::CreateWeakLambda(GetWorld(),Drop),
                FMath::Max(.001f,DAFinal::Tear-Who->TakeAge()),false);
        } else Drop();
        ++N;
    }
    Person->Satchel={};
    Person->RoomLamp=false;
    Who->Wear=0;
    Person->SendBag();
}

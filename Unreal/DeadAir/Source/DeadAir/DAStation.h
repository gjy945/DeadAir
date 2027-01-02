#pragma once

#include "CoreMinimal.h"
#include "HAL/PlatformProcess.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/PlayerController.h"
#include "Exchange.h"
#include "FieldTuning.h"
#include "FinalTake.h"
#include "BayRoute.h"
#include "ParkRoute.h"
#include "PowerRoute.h"
#include "SuburbRoute.h"
#include "StreetFlight.h"
#include "HarvestRoute.h"
#include "TownRoute.h"
#include "StageRoute.h"
#include "HotelRoute.h"
#include "TideRoute.h"
#include "WardRoute.h"
#include "CityRoute.h"
#include "CulvertRoute.h"
#include "UtilityRoute.h"
#include "OfficeRoute.h"
#include "AirportRoute.h"
#include "DesertRoute.h"
#include "SummitRoute.h"
#include "AerieRoute.h"
#include "CourtRoute.h"
#include "StrandRoute.h"
#include "BeaconRoute.h"
#include "DiveRoute.h"
#include "KarstRoute.h"
#include "CanopyRoute.h"
#include "ThermalRoute.h"
#include "BathRoute.h"
#include "ArchiveRoute.h"
#include "EchoRoute.h"
#include "HuntRoute.h"
#include "TapeIndex.h"
#include "DAWatch.h"
#include "RoomLink.h"
#include "PictureDesk.h"
#include "DAStation.generated.h"

class ADAPursuer;
class USkeletalMeshComponent;
class ADAHighway;
class UCameraComponent;
class UAudioComponent;
class USpotLightComponent;
class UPointLightComponent;
class ULocalFogVolumeComponent;
class USoundBase;
class USoundAttenuation;
class ULightComponent;
class UMaterialInstanceDynamic;

struct FExchangeLamp {
    TWeakObjectPtr<ULightComponent> Direct,Spill;
    TWeakObjectPtr<UMaterialInstanceDynamic> Glass;
    float DirectLumens=0,SpillLumens=0;
    void SetPower(float Fraction) const;
};

struct FStreetDoor {
    TWeakObjectPtr<AActor> Body;
    FRotator Shut;
    float Angle=0,Goal=0;
    void Swing(float Dt,const FVector& Player,const FVector& Hound,TConstArrayView<FVector> Others={});
};

struct FTownPatrol {
    FHuntRoute Graph;
    TWeakObjectPtr<APawn> Tracked;
    TArray<FVector> Points,Loop;
    FVector Feet=FVector::ZeroVector,Last=FVector::ZeroVector;
    int32 Stop=0,Next=0;
    double Angle=180,Remember=0,Survey=0,Repath=0,Distance=0,NextFoot=0;
    bool Ready=false,Chase=false,Guard=false;
};

struct FTransitPiece {
    TWeakObjectPtr<AActor> Actor;
    FVector StartingPoint;
    double Slide=0;
    bool Shuttle=false;
};

struct FDeckVehicle {
    DAPark::Car Motion;
    TWeakObjectPtr<AActor> Body;
    float AxleLow=0.f,AxleHigh=0.f;
    TWeakObjectPtr<USpotLightComponent> Lamps[2];
    TWeakObjectPtr<UMaterialInstanceDynamic> FrontGlass,RearGlass;
    bool Headlights=false;
    void Lights(bool On);
};

// Replicate the event, not dozens of physics bodies or a per-frame camera.
USTRUCT()
struct FDAContact {
    GENERATED_BODY()
    UPROPERTY() FVector_NetQuantize10 Feet=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Source=FVector::ZeroVector;
    UPROPERTY() float At=0;
    UPROPERTY() uint8 Style=0;
    UPROPERTY() bool Skeletal=false;
};
struct FDARemain {
    TWeakObjectPtr<UPoseableMeshComponent> Skin;
    FVector Pivot,From,To;
    FQuat Start,Rest;
    float Span=0,Arc=0,Spin=0;
};
struct FDASpatter {
    FVector From,To,Scale;
    FQuat Rest;
    float Span=0,Arc=0;
};

UCLASS()
class ADAOperator : public ACharacter {
    GENERATED_BODY()
public:
    explicit ADAOperator(const FObjectInitializer& Init);
    virtual void BeginPlay() override;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const override;
    UPROPERTY(Replicated) uint8 Wear=0;
    // The capsule stays upright. This describes a body in the sideways
    // flat, suspended from its line or floating freely at depth.
    UPROPERTY(Replicated) uint32 DivePose=0;
    UPROPERTY(Replicated) int8 RopeSide=0;
    FQuat DiverLook()const;
    double RoomTilt()const;
    bool InSea()const {return (DivePose&(1u<<24))!=0;}
    bool Underwater()const {return (DivePose&(1u<<25))!=0;}
    UPROPERTY(ReplicatedUsing=FallDown) bool Fallen=false;
    UPROPERTY() TObjectPtr<UPoseableMeshComponent> Suit;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Tool;
    UFUNCTION() void FallDown();
    UPROPERTY(ReplicatedUsing=ReceiveContact) FDAContact Capture;
    UFUNCTION() void ReceiveContact();
    float TakeAge() const;
    bool OnFilm()const {return Capture.Style && TakeAge()<DAFinal::Cut;}
    void ResetContact();
    void TakeFrame(float Dt);
    void TakeCamera(FMinimalViewInfo& OutResult) const;
    void Scatter();
    FQuat FacingSource() const;
    TWeakObjectPtr<ADAPursuer> Attacker;
    TArray<FDARemain> Remains;
    TArray<FDASpatter> Drops;
    UPROPERTY() TObjectPtr<class UInstancedStaticMeshComponent> Stains;
    UPROPERTY() TObjectPtr<USoundBase> FabricBreak;
    UPROPERTY() TObjectPtr<USoundBase> WetImpact;
    bool SplitSuit=false,TakeStarted=false,TakeRested=false;
    FVector TakeAxis=FVector::ZeroVector;
    void ShowCrew(float Dt);
    void StandIn();
    void Ride(bool Seated);
    bool InCar=false;
    // Fixed position in the aisle, measured once at the departure bell.
    UPROPERTY(Replicated) FVector_NetQuantize10 Aisle=FVector::ZeroVector;
    bool OnShuttle=false,OnSkiff=false;
    void MoveWithDeck(double Y,bool Moving);
    FDASuit Joints;
    bool Dashing()const;
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    virtual void Tick(float DeltaTime) override;
    virtual void Landed(const FHitResult& Hit) override;
    virtual void OnJumped_Implementation() override;
    virtual void CalcCamera(float DeltaTime,FMinimalViewInfo& OutResult) override;
    AActor* Aim() const;
    void HoldCrouch(bool Down);
    UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Eye;
    float Stamina=1.f;
    float Peek=0;
    UPROPERTY(Replicated) int8 LeanIntent=0;
    UFUNCTION(Server,Reliable) void ServerLean(int8 Side);
    FVector LeanEye(float Amount,float* Applied=nullptr) const;
    void UpdateLean(float Dt);
    void CollectTorch(bool Lit=false);
    void ToggleTorch();
    void Holster();
    bool Carrying() const {return OwnsLamp;}
    bool Equipped() const {return Wearing;}
    bool Lit() const;
    void AbsorbLight(bool Suppress);
    bool LampSwitchOn() const {return Switched;}
    bool KitReady() const;
private:
    friend class ADADesk;
    friend struct FDASuit;
    void Carry(float Dt);
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Prop;
    float Gesture=0.f;
    bool Tossing=false;
    void RefreshGrip();
    UPROPERTY() TObjectPtr<USceneComponent> Grip;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Hand;
    UPROPERTY() TObjectPtr<UStaticMeshComponent> Lamp;
    UPROPERTY() TObjectPtr<USpotLightComponent> Beam;
    UPROPERTY() TObjectPtr<USpotLightComponent> Penumbra;
    UPROPERTY() TObjectPtr<UPointLightComponent> GlassSpill;
    UPROPERTY() TObjectPtr<USoundBase> Click;
    FRotator PrevAim=FRotator::ZeroRotator;
    FVector Sway=FVector::ZeroVector;
    float Raise=0,PressDepth=0;
    bool OwnsLamp=false,Wearing=false,Switched=false,UnlitZone=false;
    void Turn(float Axis);
    void Look(float Axis);
    UPROPERTY() TObjectPtr<USoundBase> Footfall;
    UPROPERTY() TObjectPtr<USoundBase> TreadLeft;
    UPROPERTY() TObjectPtr<USoundBase> TreadRight;
    UPROPERTY() TObjectPtr<USoundBase> Heel;
    TWeakObjectPtr<UAudioComponent> SoleAudio;
    bool RightFoot=false;
    void PlaySole(USoundBase* Wave,float Volume,float Pitch);
    void StopSole();
    float StepDistance=0;
    FVector LastStep=FVector::ZeroVector;
};

UCLASS()
class ADADesk : public APlayerController {
    GENERATED_BODY()
public:
    virtual void BeginPlay() override;
    virtual void SetupInputComponent() override;
    virtual void PlayerTick(float DeltaTime) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;
    TArray<FName> Actions;
    TArray<FKey> Keys;
    TArray<FString> Names;
    TArray<FString> Lines() const;
    enum class Page : uint8 { Play, Title, Options, Controls, View, Reels, Leave, Quit, End, Pack, Room, Library, NewFile, File, DeleteFile };
    Page Screen=Page::Title;
    int32 Row=0;
    DAField::Settings FieldPrefs;
    void FieldConfig(bool Write);
    bool Capturing=false;
    FString Feedback;
    float Until=0.f;
    DAPatch::State Line;
    void Press(FKey Key);
    bool Held(FName Action) const;
    FKey Binding(FName Action) const;
    bool Hunted() const;
    bool Caught() const { return RetryAt>0 || Fallen(); }
    bool Fallen()const;
    bool InCrew() const {return GetNetMode()!=NM_Standalone;}
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const override;
    virtual void OnPossess(APawn* Possessed)override;
    virtual void OnRep_Pawn()override;
    virtual void PreClientTravel(const FString& PendingURL,ETravelType TravelType,bool Seamless)override;
    virtual void PawnLeavingGame()override;
    FGuid CrewTicket;
    UPROPERTY(Replicated) uint8 Difficulty=1;
    bool InRoom() const {return Screen==Page::Room;}
    FString RoomAddress,PhoneList;
    bool Editing=false,AutoRoom=false;
    int32 RoomLink=DARoomLink::None;
    void ReadRoomLink(int32 Slot,bool Refresh);
    void CallRoom();
    bool PhoneKey(FKey Key);
    void HangUp();
    ADADesk* FloorDesk()const;
    void Footstep(bool Running,bool Landing=false);
    bool Driving() const;
    UPROPERTY() TObjectPtr<ADAHighway> Motorway;
    bool RidingBus() const {return InCity && (City.Inside() || (InCrew() && !IsLocalController() && GetPawn() && CastChecked<ADAOperator>(GetPawn())->OnShuttle));}
#if WITH_EDITOR
    void QueueRideSample(int32 Count,bool Done);
    void QueueStepSample(int32 Count,bool Done);
    void QueueCoastSample(int32 Count,bool Done);
    void QueueCartSample(int32 Count,bool Done);
#endif
    const TCHAR* EchoPrompt(const AActor* Target) const;
    FString ReelTitle() const;
    const TCHAR* ArchivePrompt(const AActor* Target) const;
    const TCHAR* BathPrompt(const AActor* Target) const;
    const TCHAR* SpringPrompt(const AActor* Target) const;
    const TCHAR* GrovePrompt(const AActor* Target) const;
    const TCHAR* KarstPrompt(const AActor* Target) const;
    bool Diving() const {return InDive;}
    void PlaceDiveEye();
    const TCHAR* DivePrompt(const AActor* Target) const;
    FString DiveDial() const;
    bool HasSurfaceSteps() const {return InSummit || InAerie || InDive || InDesert || InStrand || InBeacon || InKarst || InGrove || InSpring || InBath || InArchive || InEcho;}
    const TCHAR* BeaconPrompt(const AActor* Target) const;
    bool Sighted() const {return InStrand && Strand.Aiming();}
    FVector StrandLens() const {return FVector(-8181.,-750.,273.);}
    float CoastPace() const {return InKarst?float(1.-.52*Karst.Tar):(InStrand || InBath)?WadeSpeed:1.f;}
    const TCHAR* StrandPrompt(const AActor* Target) const;
    FVector CourtOptics() const;
    bool ViewingCourt() const {return InCourt && Yard.Mode!=DACourt::View::Walk;}
    bool Bridging() const {return (InArchive && Records.Hands()) || (InBath && Pool.Busy()) || (InSpring && Spring.Busy()) || (InGrove && Grove.Heavy()) || (InKarst && Karst.Busy()) || (InBeacon && CapeHeld()) || (InStrand && (Strand.Pilot() || Strand.Aiming())) || ViewingCourt() || (InAerie && CloudRide!=DAAerie::Ride::Free);}
    bool Binoculars() const {return (InAirport && Air.Viewing) || (InDesert && Erg.Viewing) || Sighted() || (InAerie && CloudRide==DAAerie::Ride::Glass) || (InCourt && Yard.Mode==DACourt::View::Clock);}
    float ViewDrop() const {return SeatDrop;}
    const TCHAR* CourtPrompt(const AActor* Target) const;
    UTexture* CourtPrint() const;
    const TCHAR* AeriePrompt(const AActor* Target) const;
    bool Tethered() const {return InSummit && Rescue.Arrest>0.;}
    bool ThinAir() const {return InSummit && Rescue.ShortBreath && Rescue.Hypoxia>.85;}
    const TCHAR* SummitPrompt(const AActor* Focus) const;
    FString SummitDial() const;
    const TCHAR* DesertPrompt(const AActor* Focus) const;
    const TCHAR* AirportPrompt(const AActor* Focus) const;
    const TCHAR* OfficePrompt(const AActor* Focus) const;
    const TCHAR* UtilityPrompt(const AActor* Focus) const;
    const TCHAR* DrainPrompt(const AActor* Focus) const;
    const TCHAR* CityPrompt(const AActor* Focus) const;
    const TCHAR* WardPrompt(const AActor* Focus) const;
    static DAWard::Device WardDevice(const AActor* Target);
    static DATide::Device TideDevice(const AActor* Target);
    static DAHotel::Device HotelDevice(const AActor* Target);
    static DAStage::Device StageDevice(const AActor* Target);
    static DATown::Device TownDevice(const AActor* Target);
    bool AtFollowSpot() const;
    bool TakingPicture() const {return InTown && Aiming;}
    static DAHarvest::Device FarmDevice(const AActor* Target);
    static DASuburb::Device StreetDevice(const AActor* Target);
    bool IsStreetDoor(const AActor* Target) const;
    static DAPower::Device PowerDevice(const AActor* Target);
    const TCHAR* PowerVerb(const AActor* Target) const;
    static DAPark::Device ParkDevice(const AActor* Target);
    void Say(const FString& Message,float Duration=4.f);
private:
    FString UpdateEntry;
    FProcHandle UpdateWindow;
    bool CanCheckUpdates() const;
    void OpenUpdateWindow();
    bool PollUpdateWindow();
#if WITH_EDITOR
    void CheckStation();
    void CheckField(float Dt);
    void CheckDesk();
    void PoseDesk(const FString& Shot);
    bool CheckRoad();
    bool CheckStreet(bool Transfer);
    bool CheckFarm(bool Transfer);
    bool CheckTown(bool Transfer);
    bool CheckStage(bool Transfer);
    bool CheckHotel(bool Transfer);
    bool CheckTide(bool Transfer);
    bool CheckWard(bool Transfer);
    bool CheckCity(bool Transfer);
    bool CheckAirport(bool Transfer);
    bool CheckDesert(bool Transfer);
    bool CheckSummit(bool Transfer);
    bool CheckAerie(bool Transfer);
    bool CheckCourt(bool Transfer);
    bool CheckStrand(bool Transfer);
    bool CheckBeacon(bool Transfer);
    bool CheckArchive(bool Transfer);
    bool CheckEcho(bool Transfer);
    bool CheckBath(bool Transfer);
    bool CheckThermal(bool Transfer);
    bool CheckGrove(bool Transfer);
    bool CheckKarst(bool Transfer);
    bool CheckDive(bool Transfer);
    bool CheckOffice(bool Transfer);
    bool CheckUtility(bool Transfer);
    bool CheckDrain(bool Transfer);
    void FollowTrolley();
    TWeakObjectPtr<AActor> Dolly;
    float RideSampleStep=0.f;
    int32 RideSamples=0;
    int32 CoastTick=0,CoastLeg=0;
    void SailSample(int32 Count);
    void QueueBathSample(int32 Count,bool Done);
    void WalkBathSample(int32 Count);
    void CheckTransfer();
#endif
    friend class ADAHighway;
    friend class ADAStationMode;
    friend class ADALooseKit;
    friend class UDAStride;
    friend struct FDASuit;
    UPROPERTY(Replicated) FDAWatchFrame Shared;
    UPROPERTY() TObjectPtr<ACameraActor> ViewRig;
    TWeakObjectPtr<ADAOperator> Observing,Quarry,SecondQuarry;
    TArray<TWeakObjectPtr<AActor>> FixedKit;
    int32 SwapView=0;
    void StartLocalChapter();
    TSharedPtr<struct FDAPlayMeter> PlayMeter;
    // The local desk owns its input widget and microphone. No remote RPC can start capture.
    TSharedPtr<struct FDAIntercom> Radio;
    int32 RadioMode=0;
    bool Writing=false;
    bool VoicePressed=false;
    uint8 RadioSeat=0;
    double NextLetter=0.,VoiceAt=0.,VoiceBudget=6.;
    uint64 FinishWritingFrame=~uint64(0);
    void OpenLetter();
    void FinishLetter(const FString& Text,bool Restore=true);
    void SendLetter(const FString& Text);
    void PressTalk();
    void RadioTick();
    void RadioStop(bool End=false);
    void RadioPaint(UCanvas* Surface);
    uint8 RadioNumber();
    UFUNCTION(Server,Reliable) void ServerLetter(const FString& Text);
    UFUNCTION(Client,Reliable) void ClientLetter(uint8 Sender,const FString& Text);
    UFUNCTION(Server,Unreliable) void ServerSpeech(uint16 Serial,const TArray<uint8>& Packet);
    UFUNCTION(Client,Unreliable) void ClientSpeech(uint8 Sender,uint16 Serial,const TArray<uint8>& Packet);
#if WITH_EDITOR
    void TestIntercom();
    void ProbeIntercom(bool Guest);
#endif
    bool ChapterReady=false;
    bool Briefed=false,Introduced=false,HasFrame=false,Settled=false,RoomLamp=false;
    bool Departing=false,LastFlash=false;
    double FlashTime=-20.;
    FVector LampDirection=FVector::ZeroVector;
    bool AtTrialEnd=false;
    TWeakObjectPtr<AActor> RecentUse;
    float RecentStation=-20.f,NextReport=0,WipeAt=0,FollowExposure=0;
    uint16 Claimed=0;
    void CrewBegin();
    void CrewTick(float Dt);
    void UpdateHost(float Dt);
    void UpdateGuest(float Dt);
    bool OnRoad=false;
    uint8 RoadSeat=0;
    void SettleRoad();
    UFUNCTION(Server,Reliable) void ServerCabin(uint8 Request);
    void RelayRoad(uint8 Action);
    using FReaders=TArray<ADADesk*,TInlineAllocator<4>>;
    FReaders LivingReaders()const;
    bool CanHoldEquipment()const;
    void OrderDoors();
    void SwingDoors(float Dt,const FReaders& Players,FVector Predator);
    void SaveDoors(TArray<uint16>& Parts,int Base)const;
    void ReceiveDoors(const TArray<uint16>& Parts,int Base);
    void SceneCue(uint8 Device,uint8 Event,const FVector& Where);
    UFUNCTION(Client,Reliable) void ClientScene(uint8 Device,uint8 Event,FVector_NetQuantize Where);
    void SaveStreet(FDAWatchFrame& Frame);
    void ReceiveStreet(float Dt);
    void PresentStreet(const DASuburb::Route& Before);
    UFUNCTION(Client,Reliable) void ClientStreet(uint8 Action,FVector_NetQuantize Where);
    UFUNCTION(Client,Unreliable) void ClientSplash(FVector_NetQuantize Where,bool Running);
    void SavePark(FDAWatchFrame& Frame);
    void ReceivePark(float Dt);
    void ShiftPower(float Dt);
    void RenderPower(float PreviousLift,float PreviousTurn);
    void RenderGarage(bool Rolling,DAPark::Event Notice);
    void StrikeCars(FVector From,FVector To,FVector Box);
    void GroupWipe(bool Alive);
    void WatchThrough(float Dt);
    void HuntCrew(float Dt);
    void DieHere(ADAOperator* Who);
    void Snatch(ADAOperator* Who,ADAPursuer* Foe);
    void SnatchAt(ADAOperator* Who,FVector From,uint8 Style,ADAPursuer* Foe=nullptr);
    void Spill(ADADesk* Person,ADAOperator* Who);
    void ShiftTo(const FString& Level,bool Retry=false);
    void Publish(ADADesk* Reader);
    void Announce(const FString& Text,float Duration=3.f);
    void ApplyExchangePower();
    void ApplyPanel(float Dt);
    void TouchInRoom(FVector Direction,int8 Lean);
    void CrewUse(ADADesk* Caller,AActor* Target);
    void RestoreBag();
    void SendBag(uint8 Effect=0);
    void RoomPress(uint8 Action,int A=0,int B=0);
    UFUNCTION(Server,Reliable) void ServerReach(FVector_NetQuantizeNormal Direction,int8 Lean);
    UFUNCTION(Server,Reliable) void ServerKit(uint8 Action,uint8 A,uint8 B,FVector_NetQuantizeNormal Direction);
    UFUNCTION(Client,Reliable) void ClientBag(uint64 Bits,bool On,uint8 Effect);
    UFUNCTION(Client,Reliable) void ClientInfo(const FString& Text,float Duration);
    UFUNCTION(Client,Reliable) void ClientPulse(uint8 Source,uint8 Action);
    UFUNCTION(Server,Reliable) void ServerPresent();
#if WITH_EDITOR
    void CrewProbe(float Dt);
    int32 ProbePhase=0;
    double ProbeAt=0;
#endif
    friend class ADAScope;
    friend class ADAOperator;
    DABag::State Satchel;
    int PackFocus=0,PackFrom=-1;
    bool DraggingPack=false;
    float Fed=0;
    UPROPERTY() TArray<TObjectPtr<UStaticMesh>> GearModels;
    UPROPERTY() TArray<TObjectPtr<UTexture2D>> GearPhotos;
    UPROPERTY() TMap<FName,TObjectPtr<USoundBase>> GearAudio;
    TMap<TWeakObjectPtr<AActor>,DABag::Kind> Supplies;
    struct FThrownGear {
        TWeakObjectPtr<AActor> Body;
        TWeakObjectPtr<UPointLightComponent> Light;
        FVector Velocity=FVector::ZeroVector;
        float Remaining=0,NextRing=0;
        bool Landed=false;
    };
    FThrownGear Ringer,BeaconLight;
    void PopulatePack();
    void SyncPack(bool Animate=true);
    bool PickUp(AActor* Target);
    AActor* NearbyGear(FVector Start,FVector Direction,const FHitResult& Wall)const;
    void ActivateGear();
    void TickGear(float Dt);
    bool Toss(DABag::Kind Kind);
    void PackSound(FName Cue,float Gain=.45f);
    void PackKey(FKey Key);
    void PackRelease();
    int FindPocket()const;
    FVector LightBait()const;
    static const TCHAR* ItemName(DABag::Kind Kind);
    TWeakObjectPtr<AActor> NightLens;
    TSharedPtr<struct FDANightSet> NightSet;
    void StartNight();
    void TickNight(float Dt);
    TArray<DACampaign::Record> Files;
    FString LibraryRoot,NewName;
    int32 FileRow=0;
    uint8 NewDifficulty=1;
    bool HostFile=false;
    bool IsLibrary()const {return Screen==Page::Library || Screen==Page::File || Screen==Page::NewFile || Screen==Page::DeleteFile;}
    TSharedPtr<class SWidget> NameOverlay;
    void EditName();
#if WITH_EDITOR
    bool ProbeName();
#endif
    void CloseName();
    void BrowseFiles(bool Host);
    bool FileAction(int32 Step);
    void OpenFile(const DACampaign::Record& File,int32 Chapter);
    void FrontDoor();
    DATape::Index Arrivals;
    FString SlotPrefix=TEXT("DeadAir-Arrival-");
    int32 ChapterIndex=INDEX_NONE;
    int32 FirstRow=0,ParentRow=0;
    FVector2D LastPointer=FVector2D(-1,-1);
    bool Story=false,RecordingError=false;
    bool NoSave=false;
    bool AtEnd=false;
    float TapeReady=0;
    UPROPERTY() TObjectPtr<USoundBase> Rewind;
    void ReadDesk(const FString& Map);
    void WriteDesk();
    void LoadReel(int32 Index);
    void MenuKey(FKey Key);
    void MenuBack();
    void SelectRow(int32 Index);
    bool PointMenu(float X,float Y,float Width,float Height,bool Click);
    void ActivateRow(int32 Step);
    void PlayNote(AActor* Deck);
    void Show(Page Next);
    FPictureDesk Picture;
    void ConfirmPicture();
    void Assign(int32 Index, FKey Key);
    void Use(AActor* Target);
    void Ring(FName Tag);
    void StartExchangeCue(DAPatch::RingCode Code);
    void TickExchangeCue();
    void StopExchangeCue();
    void StrikeExchangeCue();
    void CacheExchange();
    void CacheHallTubes(class UInstancedStaticMeshComponent* Run);
    int32 FindCornerLamp(FVector Listener,FVector Threat) const;
    void TickCornerLight(float Dt);
    void ClearCornerLight();
    void TickBay(float Dt);
    void RenderBay(float Dt,bool Moved);
    void TravelTo(const TCHAR* Path);
    void StartUtility();
    void PoseUtility();
    void TickUtility(float Dt);
    void ResetUtility();
    void UseUtility(AActor* Target,ADADesk* Caller=nullptr);
    void UtilityCue(uint8 Device,DAUtility::Result Result,FVector At);
    void UtilityAmbience(const DAUtility::Route& Old);
    void SaveUtility(FDAWatchFrame& Frame)const;
    void ReceiveUtility(float Dt);
    void HuntShift(float Dt,ADAPursuer* Patrol,TWeakObjectPtr<ADAOperator>& Target);
    DAUtility::Key UtilityAction(const AActor* Target) const;
    AActor* PlantPiece(FName Id) const {return UtilityParts.FindRef(Id).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> UtilityParts;
    struct FMovingPart {TWeakObjectPtr<AActor> Actor; FTransform Rest;};
    TArray<FMovingPart> Trolley,Span,Barrier,Carrier,OfficePanel[2];
    UPROPERTY() TObjectPtr<ADAPursuer> SecondSmile;
    DAUtility::Route Utility;
    double NextDeskCall=0.,NextAxle=0.,NextCable=0.;
    bool InUtility=false,WarnedStare=false;
    void StartArchive();
    void ArchiveOperate(ADADesk* Reader,AActor* Target);
    void SaveArchive(FDAWatchFrame& F,const ADADesk* Reader)const;
    void ReceiveArchive(float Dt);
    void TickArchiveCrew(float Dt);
    void ArchiveInput();
    void ArchiveGrip(DAArchive::Control Mode);
    void PlayArchiveCues(double Old,bool WasAmber,bool LitArc);
    UFUNCTION(Server,Unreliable) void ServerArchiveDrive(int8 Direction);
    DAArchive::SharedStore Vault;
    DAArchive::Control FileBusy=DAArchive::Control::Free;
    FString FileInstructions;
    int8 FileDrive=0;
    double NextFileInput=0.,FileUntil=0.,NextFileWait=0.;
    void StartEcho();
    void EchoOperate(ADADesk* Reader,AActor* Target);
    void SaveEcho(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveEcho(float Dt);
    void TickEchoCrew(float Dt);
    void LocalEcho(double Previous);
    UFUNCTION(Server,Reliable) void ServerEchoToggle();
    UFUNCTION(Client,Reliable) void ClientEchoCue(uint8 EventId);
    DAEcho::End EchoVote=DAEcho::End::Undecided;
    int32 CallLights=0,LastCallLights=-1;
    void FitEchoSockets();
    void DisplayEchoSockets();
    double LastEchoToggle=-1.,NextEchoWait=0.;
    void UseEcho(AActor* Target);
    void EchoEvent(DAEcho::Cue Cue);
    void TickEcho(float Dt);
    void PoseEcho();
    void EchoStep(bool Running,bool Landing);
    void EchoImpact(ADAOperator* Source);
    void UseArchive(AActor* Target);
    void TickArchive(float Dt);
    void StepArchive(double Dt,double Along,double Across);
    void FileEvent(DAArchive::Cue State);
    void PoseArchive();
    void ResetArchive();
    DAEcho::Booth Booth;
    bool InEcho=false,EchoReminder=false;
    double NextSurf=0.;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> EchoGlass;
    DAArchive::Store Records;
    TArray<FMovingPart> FileBays;
    bool InArchive=false;
    int32 FileBeat=-1;
    double LastSlide=1000.,FileNoise=0.;
    void StartBath();
    void PoolOperate(ADADesk* Reader,AActor* Target);
    void SavePool(FDAWatchFrame& F,const ADADesk* Reader)const;
    void ReceivePool(float Dt);
    void TickPoolCrew(float Dt);
    void PoolInput();
    void PoolGrip(bool Grab);
    bool PoolTravel(bool Raft,bool Sweep);
    UFUNCTION(Server,Unreliable) void ServerPoolDrive(int8 Direction);
    TArray<TWeakObjectPtr<UStaticMeshComponent>> PoolStays;
    DABath::SharedPool Basin;
    int8 PoolDrive=0;
    uint8 PoolSeat=0,PoolLanded=0;
    double NextPoolInput=0.,PoolUntil=0.,PoolCall=0.,NextPoolWait=0.;
    FVector PoolLanding=FVector::ZeroVector;
    void ResetBath();
    void UseBath(AActor* Target);
    void TickBath(float Dt);
    void StepBath(double Dt,double Along,double Across);
    void BathEvent(DABath::Cue State);
    void PoseBath();
    void ConnectBathWater(UMaterialInstanceDynamic* Material);
    void DisturbBath(const ADAOperator* Walker,bool Running,bool Landing,int Foot=0);
    void RefreshBathWater();
    TSharedPtr<struct FDABathWater> WaterSurface;
    UPROPERTY(Transient) TObjectPtr<UMaterialInstanceDynamic> BathSheet;
    UPROPERTY(Transient) TObjectPtr<UTexture2D> WakeTexture;
    DABath::Basin Pool;
    bool InBath=false,PumpLanding=false;
    double NextLap=0.;
    UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> Glazes;
    void StartThermal();
    void SaveRill(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveRill(float Dt);
    void TickRillCrew(float Dt);
    void RillInput();
    void RillOperate(ADADesk* Reader,AActor* Target);
    void RillGrip(bool Grab);
    bool RillTravel(bool Short,bool Sweep);
    void JoinRill(ADADesk* Reader);
    UFUNCTION(Server,Unreliable) void ServerRillDrive(int8 Direction);
    TWeakObjectPtr<ADADesk> RillHandle;
    bool RillClaimed=false;
    int8 RillDrive=0;
    uint8 RillLanded=0;
    double NextRillInput=0.,RillUntil=0.,RillCoverTime=0.,RillTileTime=0.,NextRillWait=0.,RillCall=0.;
    FVector RillLanding=FVector::ZeroVector;
    void ResetThermal();
    void UseThermal(AActor* Target);
    void TickThermal(float Dt);
    void StepThermal(double Dt,double Along,double Across);
    void SpringEvent(DAThermal::Cue State);
    void PoseThermal();
    DAThermal::Spring Spring;
    bool InSpring=false,AboveFeed=false;
    double SpringFlash=0.,NextFlow=0.,NextHiss=0.,NextGrip=0.;
    void StartGrove();
    void SaveGrove(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveGrove(float Dt);
    void TickGroveCrew(float Dt);
    void GroveOperate(ADADesk* Reader,AActor* Target);
    void GroveInput();
    void HoldGrove(bool Engage);
    void SeatGarden(ADADesk* Caller);
    bool MoveGroveRider(bool Chute,bool Landing,bool Sweep);
    void GardenThreat(double Dt,const FReaders& People);
    void GuideGardenHound(double Dt,bool Afraid,bool Lured,bool Spotted,bool Running);
    UFUNCTION(Server,Unreliable) void ServerTurnGlass(int8 Along,int8 Across);
    TWeakObjectPtr<ADADesk> GlassHand,JarHand,GroveTarget;
    double NextGlassInput=0.,GlassUntil=0.;
    int8 GlassPitch=0,GlassSide=0;
    uint8 GroveLanded=0;
    FVector GroveLanding=FVector::ZeroVector;
    bool GroveFear=false,JarOut=false,GlassBusy=false;
    int8 BasketSlot=0;
    void ResetGrove();
    void UseGrove(AActor* Target);
    void GroveEvent(DACanopy::Call Action);
    void TickGrove(float Dt);
    void StepGrove(double Dt,double Along,double Across);
    void PoseGrove();
    void GroveHunt(double Dt,FVector Here);
    DACanopy::Water Grove;
    bool InGrove=false,HighCamp=false;
    double NextWhisper=0.,NextPail=0.,Protection=0.,LastHeat=0.;
    int32 GroveShelter=0,RoamIndex=0;
    FVector RideOffset=FVector::ZeroVector;
    void StartKarst();
    void SaveKarst(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveKarst(float Dt);
    void TickKarstCrew(float Dt);
    void JoinKarst(ADADesk* Reader);
    void KarstOperate(ADADesk* Reader,AActor* Target);
    void KarstInput();
    UFUNCTION(Server,Unreliable) void ServerKarstGrip(int8 Down,int8 Side);
    void CaveHarness(bool Active);
    bool PlaceClimber(bool Lift,bool Sweep);
    void PoseCaveLines();
    void KarstHunt(double Dt,const FReaders& Players);
    void FlyToMark(double Dt,const AActor* Ignore);
    void KarstOutcome(ADADesk* Reader,DAKarst::Event Signal);
    void SaveSurvey(uint8 Post);
    TWeakObjectPtr<ADADesk> WingTarget;
    TWeakObjectPtr<UStaticMeshComponent> SpareTail;
    FVector CaveSafe=FVector::ZeroVector;
    double NextRopeInput=0.,GripTimeout=0.,ValveAt=-1.;
    int8 DownRope=0,AcrossRope=0;
    uint8 CaveLanding=0,Survey=0,UsedPins=0;
    bool WingFocus=false,AtRoots=false,LastAir=false;
    void UseKarst(AActor* Target);
    void ResetKarst();
    void TickKarst(float Dt);
    void StepKarst(double Dt,double Down,double Side);
    void PoseKarst();
    void FlyKarst(double Dt,FVector Here,bool Fast);
    void KarstEvent(DAKarst::Event Event);
    DAKarst::Passage Karst;
    bool InKarst=false;
    FVector RopeFrom=FVector::ZeroVector,MothPerch=FVector(92.,6.8,-59.2),MothHere=MothPerch,MothLast=MothPerch;
    double MothYaw=178.,Flutter=0.,Drip=0.,Clack=0.,DustUntil=0.;
    void StartDive();
    void DiverSpawn();
    void DiveControls(float Dt);
    void DivePhysics(double Dt,FVector Input,bool Boost,bool Duck);
    int DiveCord(FVector Forward) const;
    void DiveTravel(double Dt,FVector Input,bool Fast,bool Duck);
    void DiveSlide();
    void DiveHint(FVector Here);
    void DiveFootage(double Travel,FVector Here);
    void TickDiveCrew(float Dt);
    void SaveDive(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveDive(float Dt);
    void DiveReach(ADADesk* Reader,FVector Sight);
    ADAOperator* LowPartner(FVector Sight)const;
    void SeaPose(ADAOperator* Person);
    bool FinFocus=false,JawFocus=false,HasHarpoon=false,AtAirPocket=false,AimOccupied=false;
    double LastStroke=-1.,LastBoost=-1.,SightTimeout=0.;
    TWeakObjectPtr<ADADesk> PilotLamp,Harpoon,FinTarget,JawTarget;
    FVector LureSight=FVector::ForwardVector;
    void UseDive(AActor* Target);
    void ResetDive();
    void TickDive(float Dt);
    void Swim(double Dt,FVector Input,bool Boost);
    void PoseDive();
    void HuntDive(double Dt,FVector Here,bool Fast,bool Stroke);
    void DiveEvent(DADive::Result Value,ADADesk* Reader=nullptr);
    void StartBeacon();
    DADive::Descent Dive;
    bool InDive=false;
    FVector DiveFrom=FVector::ZeroVector,GlowEnd=FVector::ZeroVector;
    FVector DiverFish=FVector(23,11,-4),DiverLast=FVector::ZeroVector,DarkFish=FVector(-10,9,-54),DarkLast=FVector::ZeroVector;
    FRotator DiverFace=FRotator(0,-165,0),DarkFace=FRotator(0,38,0);
    TWeakObjectPtr<USkeletalMeshComponent> SpearBody,DarkBody;
    double SeaStep=0.,LastDepth=100.,DiveCall=0.,NextFin=0.;
    bool DiveAdvice=false,DeepAdvice=false,BellAdvice=false;

    void TickBeacon(float Dt);
    void UseBeacon(AActor* Target,ADADesk* Reader=nullptr);
    void SaveBeacon(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveBeacon(float Dt);
    void CapeLocal(float Delta);
    void ReleaseGrip();
    const TCHAR* CapeObject(const AActor* Target)const;
    void TickCapeCrew(float Delta);
    bool CapeHeld()const {return InCrew()?PinnedAtCape:Watch.Held();}
    TWeakObjectPtr<ADADesk> Captive,TapeReader;
    bool PinnedAtCape=false,ChasedAtCape=false;
    double CapeExposure=0.,CapeGrace=0.,BellTail=0.;
    UPROPERTY() TObjectPtr<UAudioComponent> WatchBell;
    void PoseBeacon();
    void BeaconEvent(DABeacon::Event Event,FVector At);
    void ResetBeacon();
    bool BeaconLit(FVector At,const AActor* Subject=nullptr) const;
    void MoveCastaways(double Dt);
    void PoseCastaways();
    DABeacon::Night Watch;
    bool InBeacon=false,LightAlarm=false,OnDeck=true;
    FVector DeckStart=FVector::ZeroVector;
    double NextKnock=0.,NextLeak=0.,WarningAt=0.,QuietSea=0.;
    int LastKnock=-1;
    void StartStrand();
    void UseStrand(AActor* Target);
    void TickStrand(float Dt);
    void AdvanceStrand(float Dt,double Drive,double Rudder);
    void PoseStrand();
    void ShoreView(bool Active);
    void StrandEvent(DAStrand::Result What,ADADesk* Reader=nullptr);
    void ShoreOperate(AActor* Target,ADADesk* Reader,FVector Sight);
    void SaveStrand(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveStrand(float Dt);
    void TickSkiff(float Dt);
    void BoardSkiff(ADADesk* Reader);
    void SeatCrew();
    void SkiffView(float Dt);
    void ShoreLocal(float Dt);
    void HelmNotice();
    void ShoreWade(ADADesk* Reader);
    UFUNCTION(Server,Unreliable) void ServerHelm(int8 Throttle,int8 Turn);
    TWeakObjectPtr<ADADesk> Skipper;
    int8 PowerOrder=0,TurnOrder=0;
    bool AtHelm=false;
    double CastOff=-1.;
    double OrderTime=-1.,LastHeading=0.;
    DAStrand::Passage Strand;
    bool InStrand=false,SightReady=false,FlowWarning=false,DockNotice=false,NetNotice=false;
    bool BarNotice=false,EngineNotice=false,BridgeNotice=false;
    double WashAt=0.,WaterStep=0.,SteerView=0.,Cockpit=0.,BoatFoot=0.;
    float WadeSpeed=1.f;
    FRotator LandAim=FRotator::ZeroRotator;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> OceanSkin;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> SandSkin;
    void StartCourt();
    void UseCourt(AActor* Target);
    void TickCourt(float Dt);
    void PoseCourt(float Dt);
    void CaptureCourt();
    void CourtEvent(DACourt::Event Event,ADADesk* Reader=nullptr);
    void CourtOperate(AActor* Target,ADADesk* Reader,FVector Eye,FVector Sight);
    void CourtLocal(float Dt);
    void SaveCourt(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveCourt(float Dt);
    bool CourtExposure(const AActor* Agent,FVector Eye,FVector Sight)const;
    UFUNCTION(Server,Reliable) void ServerLowerLens();
    double VisitorFace=0.,VisitorArm=0.,LookAtTime=-1.;
    FVector GuestLook=FVector::ForwardVector;
    UFUNCTION(Server,Unreliable) void ServerCourtGaze(FVector_NetQuantizeNormal Sight);
    void CourtView(DACourt::View Next);
    bool CourtFrame() const;
    int CourtPane() const;
    int CourtHour() const;
    DACourt::Passage Yard;
    DACourt::Visitor PaneVisitor;
    bool InCourt=false,ClockNotice=false,ScreenNotice=false,CompareNotice=false;
    double CourtRing=0.,NextSqueak=0.,StepBeat=0.;
    FRotator CourtReturnAim=FRotator::ZeroRotator;
    bool CourtMoveReady=false;
    UPROPERTY() TObjectPtr<ADAPursuer> BehindGlass;
    UPROPERTY() TObjectPtr<ADAPursuer> Witness;
    void StartAerie();
    void TickAerie(float Dt);
    void PoseAerie();
    void UseAerie(AActor* Target,ADADesk* Reader=nullptr);
    void AerieFeedback(DAAerie::Event What,ADADesk* Reader=nullptr);
    void AerieAmbience();
    void Traverse(float Dt);
    void RememberPlank(FVector Here);
    void AerieHints(DAAerie::Point Feet);
    void AerieLamps();
    void SaveAerie(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveAerie(float Dt);
    UFUNCTION(Server,Unreliable) void ServerSkyLook(uint16 Yaw,uint16 Pitch);
    UFUNCTION(Server,Reliable) void ServerRise();
    TWeakObjectPtr<ADADesk> Hauler;
    FVector KnotPosition=FVector::ZeroVector;
    FRotator SkyLook=FRotator::ZeroRotator;
    double NextLook=0.;
    uint8 LandingSerial=0;
    bool MyLine=false,RiseSent=false;
    void StopTraverse();
    DAAerie::Journey Crossing;
    bool GustWasVisible=true;
    DAAerie::Ride CloudRide=DAAerie::Ride::Free;
    bool InAerie=false,Returning=false,WindNotice=false,ScopeNotice=false,HoistNotice=false,LandingNotice=false;
    FVector RideStart=FVector::ZeroVector;
    FVector SafePlank=FVector::ZeroVector;
    double SeatAge=0.,NextRustle=0.,NextWater=0.,LastDock=-2.;
    float SeatDrop=0.f;
    TArray<FMovingPart> Turntable;
    UPROPERTY() TObjectPtr<UAudioComponent> AirStream;
    void StartSummit();
    void TickSummit(float Dt);
    void PoseSummit();
    void ResetSummit();
    void UseSummit(AActor* Focus,ADADesk* Reader=nullptr);
    void SummitNotice(DASummit::Event What,ADADesk* Reader=nullptr);
    DASummit::Use SummitAction(const AActor* Focus,const ADADesk* Reader=nullptr) const;
    DASummit::Walker Climber(const ADADesk* Reader=nullptr) const;
    void SummitAmbience();
    void SaveSummit(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveSummit(float Dt);
    bool HoldingDish()const;
    TWeakObjectPtr<ADADesk> DishHand;
    bool Belaying=false;
    void SnowHound(float Dt);
    DASummit::Rescue Rescue;
    bool InSummit=false;
    TMap<FName,DASummit::Use> SnowInputs;
    double NextPulse=0.,LastMist=-1.,DialStart=0.,BeamUntil=-1.,RetreatUntil=-1.;
    bool PreviousBeam=false;
    void StartDesert();
    void ResetDesert();
    void TickDesert(float Dt);
    void PoseDesert();
    void UseDesert(AActor* Target);
    void DesertOperate(DAErg::Use Act,ADADesk* Reader,FVector At);
    DAErg::Use SandRay(const AActor* Target,ADAOperator* Who,bool Viewing,FVector Eye,FVector Sight)const;
    void SaveErg(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveErg(float Dt);
    void DesertAmbience(float Dt);
    void SandSpray(FVector Where);
    void JourneySound(FName Sound,FVector At,float Volume,bool Step=false);
    UFUNCTION(Client,Unreliable) void ClientJourneySound(FName Sound,FVector_NetQuantize At,float Volume,bool Step);
    void DesertNotice(DAErg::Reply Result,FVector Where,ADADesk* Reader=nullptr);
    DAErg::Use DesertAction(const AActor* Focus) const;
    DAErg::Point DesertPosition() const;
    AActor* Landmark(FName Tag) const {return ErgParts.FindRef(Tag).Actor.Get();}
    TMap<FName,FMovingPart> ErgParts;
    TMap<FName,DAErg::Use> ErgInputs;
    TWeakObjectPtr<class UStaticMeshComponent> SandBed;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> WetSand;
    DAErg::Survey Erg;
    bool InDesert=false;
    UPROPERTY() TObjectPtr<UAudioComponent> DesertWind;
    int32 FootOnSand=0;
    double NextGust=0.,NextShadow=0.,LastDusk=-1.,SprayUntil=-1.;
    bool Shaded=false;
    struct FSpirit {
        TWeakObjectPtr<USkeletalMeshComponent> Body;
        FVector Home=FVector::ZeroVector,Feet=FVector::ZeroVector,Last=FVector::ZeroVector;
        TArray<FVector> Trail;
        double Rise=0.,Angle=0.,Stride=0.,Foot=0.,Search=0.,NextPath=0.,NextCry=0.;
        bool Pursuit=false,Seen=false,Wet=false,MirroredWalk=false;
        TWeakObjectPtr<ADAOperator> Quarry;
    };
    struct FCastaway : FSpirit {
        double Stunned=0.,Memory=0.,Listen=0.;
        bool Bait=false,LongStun=false;
    };
    TArray<FCastaway> Ghouls;
    TArray<FSpirit> Spirits;
    FSpirit SnowDog;
    bool DuneHeight(FVector& Position) const;
    bool SandEdge(FVector From,FVector To) const;
    bool TraceWadi(FVector From,FVector To,TArray<FVector>& Waypoints) const;
    void MoveSpirits(double Dt);
    void PoseSpirit(FSpirit& Spirit);
    void StartAirport();
    void PoseAirport();
    void TickAirport(float Dt);
    void UseAirport(AActor* Target);
    void AirportOperate(DAAir::Action Act,ADADesk* Reader,FVector At);
    DAAir::Action TerminalRay(const AActor* Target,ADAOperator* Who,bool Viewing,FVector Eye,FVector Sight)const;
    void SaveFlight(FDAWatchFrame& Frame,const ADADesk* Reader)const;
    void ReceiveFlight(float Dt);
    void AirportAmbience(float Dt);
    void FlightSigns();
    void JourneyRay(ADADesk* Reader,AActor* Target,FVector Eye,FVector Sight);
    void AirportNotice(DAAir::Result Event,FVector At,ADADesk* Reader=nullptr);
    DAAir::Action AirportAction(const AActor* Target) const;
    DAAir::Place AirportPosition() const;
    AActor* AirPart(FName Name) const {return AirParts.FindRef(Name).Actor.Get();}
    TMap<FName,FMovingPart> AirParts;
    TMap<FName,DAAir::Action> AirInputs;
    TWeakObjectPtr<class UTextRenderComponent> WingSign,BoardSign,StampSign,DirectorySign,StubSign,DeskSigns[3];
    TArray<TWeakObjectPtr<AActor>> Treads,WalkTiles;
    DAAir::Route Air;
    bool InAirport=false,AirBoardFlipped=false;
    int LastAirTime=-1;
    double NextRoller=0.;
    void StartOffice();
    void PoseOffice();
    void ExposeOffice();
    void PrintOfficeDesk();
    void RingOffice(int32 Extension, bool Crossed);
    void TickOffice(float Dt);
    void ResetOffice();
    void UseOffice(AActor* Target,ADADesk* Caller=nullptr);
    void OfficeCue(uint8 Device,DAOffice::Event Result,FVector At);
    void SaveOffice(FDAWatchFrame& Frame)const;
    void ReceiveOffice(float Dt);
    void WatchPane(ADADesk* Reader,const DAOffice::Operator& P,float Dt);
    DAOffice::Action LabAction(const AActor* Target) const;
    DAOffice::Operator LabPosition() const;
    AActor* LabPart(FName Name) const {return LabPieces.FindRef(Name).Actor.Get();}
    TMap<FName,FMovingPart> LabPieces;
    TMap<FName,DAOffice::Action> LabInputs;
    DAOffice::Route Lab;
    bool InOffice=false;
    int BeamPane=-1;
    double BeamTime=0.,NextPhone=0.;
    UPROPERTY() TObjectPtr<class USceneCaptureComponent2D> PlateCamera;
    UPROPERTY() TObjectPtr<class UTextureRenderTarget2D> Negative;
    UPROPERTY() TObjectPtr<class UTextureRenderTarget2D> DeskPrint;
    void StartDrain();
    void TickDrain(float Dt);
    void ResetDrain();
    void PoseDrain(float Dt=0.f);
    void UseDrain(AActor* Target,ADADesk* Caller=nullptr);
    void SaveDrain(FDAWatchFrame& Frame)const;
    void ReceiveDrain(float Dt);
    void DrainCue(DACulvert::Action Action,FVector Here);
    void DrainAmbience(const DACulvert::Route& Old);
    void DrainLoss(DACulvert::Wave Hit,FVector Here);
    void DrainStep(ADAOperator* Agent,bool Running,bool Landing);
    DACulvert::Action DrainAction(const AActor* Target) const;
    AActor* Sewer(FName Key) const {return CulvertParts.FindRef(Key).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> CulvertParts;
    TArray<TWeakObjectPtr<USkeletalMeshComponent>> Vermin;
    TWeakObjectPtr<USkeletalMeshComponent> Lurker;
    DACulvert::Route Drain;
    bool InDrain=false,LowWarning=false,WarnedJet=false;
    float NextSkitter=0.f;
    void StartCity();
    void TickCity(float Dt);
    void ResetCity();
    void UseCity(AActor* Target,ADADesk* Caller=nullptr);
    bool OnShuttleDeck(const ADAOperator* Person)const;
    void JoinShuttle(ADADesk* Reader);
    void SaveCity(FDAWatchFrame& Frame)const;
    void ReceiveCity(float Dt);
    void CityCue(DACity::Result Event,FVector Here,uint8 Details);
    void CityAmbience(const DACity::Route& Old);
    void CarryRiders();
    bool TrafficHit(FVector Start,FVector End,double Feet,double Prior,double Dt)const;
    void PoseCity(double Before,bool Force=false);
    DACity::Device CityDevice(const AActor* Target) const;
    AActor* StopPart(FName Id) const {return CityParts.FindRef(Id).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> CityParts;
    TArray<FTransitPiece> TransitPieces;
    FVector PreviousFeet=FVector::ZeroVector;
    FVector BusSeat=FVector::ZeroVector;
    DACity::Route City;
    bool InCity=false;
    void SaveWard(FDAWatchFrame& Frame)const;
    void ReceiveWard();
    void WardCue(DAWard::Event Event,FVector Where,uint8 Detail);
    void WardAmbience();
    void StartWard();
    void UseWard(AActor* Target);
    void PoseWard(bool Mechanisms);
    void TickWard(float Dt);
    void ResetWard();
    bool WardObstructed(int Index) const;
    AActor* Clinic(FName Tag) const {return WardParts.FindRef(Tag).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> WardParts;
    TMap<FName,FVector> WardOrigin;
    DAWard::Route Ward;
    bool InWard=false;
    double NextScrape=2.,NextTone=1.;
    void SaveTide(FDAWatchFrame& Frame)const;
    void ReceiveTide(float Dt);
    double SwimClock=0.;
    bool SawMooring=false;
    void TideCue(DATide::Result Result,FVector At,uint8 Detail);
    void TideAmbience(const DATide::State& Before);
    void LowerFootstep(ADAOperator* Agent,bool Running,bool Landing);
    void StartTide();
    void UseTide(AActor* Target);
    void TickTide(float Dt);
    void PoseTide(double VisualTime=-1.);
    void ResetTide();
    AActor* Tidal(FName Name) const {return TidePieces.FindRef(Name).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> TidePieces;
    TMap<FName,FVector> TideOrigins;
    TArray<FName> BridgeParts;
    DATide::State Tide;
    bool InTide=false;
    void StartHotel();
    void TickHotel(float Dt);
    void UseHotel(AActor* Target,ADADesk* Caller=nullptr);
    void SaveHotel(FDAWatchFrame& Frame)const;
    void ReceiveHotel(float Dt);
    void HotelSound(DAHotel::Result Event,FVector At);
    void HotelAmbience(const DAHotel::State& Before,DAHotel::Flight Prior);
    int Boarding(const FReaders& Readers)const;
    void PoseHotel();
    void FlyHotel(double Dt);
    void ResetHotel();
    void FailHotel(bool Steam);
    bool InsideCar(int Car,const APawn* Rider=nullptr) const;
    AActor* Inn(FName Name) const {return HotelPieces.FindRef(Name).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> HotelPieces;
    UPROPERTY() TArray<TObjectPtr<ULocalFogVolumeComponent>> Plumes;
    DAHotel::State Hotel;
    DAHotel::Nest Brood;
    FTownPatrol Matron;
    bool InHotel=false;
    double NextFlutter=0.,NextSteam=0.,NextChirp=0.,Heat=0.,LostPath=0.,FootAlarm=0.;
    void StartStage();
    void TickStage(float Dt);
    void PoseStage();
    void UseStage(AActor* Target,ADADesk* Caller=nullptr);
    bool StageRay(FVector Eye,FVector Aim)const;
    void SaveStage(FDAWatchFrame& Frame)const;
    void ReceiveStage();
    void StageCue(DAStage::Event Event,FVector At);
    bool StageCovered() const;
    void SeatPlayers();
    void ResetShow();
    AActor* Prop(FName Tag) const {return Theatre.FindRef(Tag).Get();}
    TMap<FName,TWeakObjectPtr<AActor>> Theatre;
    TArray<TWeakObjectPtr<USkeletalMeshComponent>> Ballet,Clappers;
    UPROPERTY() TObjectPtr<AActor> Company;
    UPROPERTY() TObjectPtr<UAudioComponent> Audience;
    DAStage::Route Stage;
    DAStage::Audience QuietSeat;
    void AttendStage(ADADesk* Reader,float Dt);
    bool InStage=false;
    void StartTown();
    void TickTown(float Dt);
    void UseTown(AActor* Target,ADADesk* Caller=nullptr);
    bool TripodShot(ADADesk* Caller,FVector From,FVector Direction);
    void SaveTown(FDAWatchFrame& Frame,ADADesk* Reader)const;
    void ReceiveTown(float Dt);
    void TownBeat();
    void PoseTown();
    void PoseFigures();
    void TownEvent(DATown::Event Event,FVector Position);
    AActor* Toy(FName Tag) const {return TownPieces.FindRef(Tag).Get();}
    bool TownSight(const FTownPatrol& Figure,const ADADesk* Reader=nullptr) const;
    void March(FTownPatrol& Figure,double Dt);
    void AlarmTown(FVector Goal);
    void TownFall(bool Castle);
    void ResumeTown();
    bool InTown=false,Aiming=false,Concealed=false,BridgeShown=false;
    DATown::Route Town;
    FTownPatrol Doll,Guard;
    double PreviousSun=-1;
    int32 LastBeat=-1;
    TMap<FName,TWeakObjectPtr<AActor>> TownPieces;
    TArray<TWeakObjectPtr<AActor>> GlassTrim;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> SkyTime;
    UPROPERTY() TObjectPtr<UAudioComponent> MusicBox;
    void StartFarm();
    void UseFarm(AActor* Target);
    void TickFarm(float Dt);
    void PoseFarm();
    bool OnSoil(const ADAOperator* Agent=nullptr) const;
    bool AtShed(const FVector& Here,float Dt)const;
    void SaveFarm(FDAWatchFrame& Frame)const;
    void ReceiveFarm(float Dt);
    void FarmEvent(DAHarvest::Event Result,DAHarvest::Device Device,FVector Where);
    void PresentFarm(DAHarvest::Threat Before,float Dt);
    bool InFarm=false;
    DAHarvest::Route Farm;
    DAHarvest::Furrow Burrow;
    TMap<FName,TWeakObjectPtr<AActor>> FarmPieces;
    TMap<FName,FTransform> FarmRest;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Grain;
    UPROPERTY() TObjectPtr<UAudioComponent> FurrowAudio;
    UPROPERTY() TObjectPtr<UAudioComponent> PreviewAudio;
    UPROPERTY() TObjectPtr<UAudioComponent> VentAudio;
    int32 HeardRecorder=-1;
    float NextTurn=0,NextPreview=0;
    void PreviewFarmSound(const FVector& Here);
    double HeadYaw=0;
    void StartStreet();
    void UseStreet(AActor* Target,APawn* Caller=nullptr);
    void TickStreet(float Dt);
    void StreetEvent(DASuburb::Event Result,FVector Where);
    void UpdateStreetLights();
    bool StreetDark(FVector Here) const;
    bool StreetSplash(FVector Here,bool Running);
    bool InStreet=false;
    DASuburb::Route Street;
    void FindStreetWing(AActor* Part,FName Tag);
    void TickStreetFlight(float Dt);
    void PoseStreetFlight();
    void ReadStreetFlight(const TArray<uint16>& Words,float Dt);
    void WriteStreetFlight(TArray<uint16>& Words) const;
    static constexpr int StreetWords=7;
    DASuburb::Flock StreetFlock;
    TWeakObjectPtr<AActor> StreetWings[3][5];
    TWeakObjectPtr<ULightComponent> CallLamps[2];
    DASuburb::Flight HeardFlight=DASuburb::Flight::Roost;
    double LastFlap=-4;
    bool ExplainedWings=false;
    TArray<FStreetDoor> StreetDoors;
    TArray<FBox> Puddles;
    TWeakObjectPtr<UMaterialInstanceDynamic> Diffusers[2];
    bool BulbOn[2]={true,true};
    TMap<FName,TWeakObjectPtr<ULightComponent>> StreetLights;
    TWeakObjectPtr<AActor> StreetShutter,StreetGate;
    FQuat GarageClosed=FQuat::Identity;
    FVector FenceClosed=FVector::ZeroVector,RecorderAt=FVector::ZeroVector,RadioAt=FVector::ZeroVector;
    FBox PressurePad=FBox(ForceInit);
    UPROPERTY() TObjectPtr<UAudioComponent> DialAudio;
    UPROPERTY() TObjectPtr<UAudioComponent> TapeAudio;
    FVector BellAt=FVector::ZeroVector;
    float StreetNoise=0;
    void StartPower();
    DAPower::Event UsePower(AActor* Target);
    void PlayPower(DAPower::Device D,DAPower::Event Event);
    void MoveSwitchgear(float Dt);
    void SavePower(FDAWatchFrame& Frame) const;
    void ReceivePower(float Dt);
    void TickPower(float Dt);
    void UpdatePowerLights();
    void InstallTread();
    void ShowExhaust(float Dt);
    void RestoreMistDistance();
    static bool WeighsOnTread(const ADAOperator* Agent);
    DAPower::Route Power;
    TWeakObjectPtr<UInstancedStaticMeshComponent> ExhaustGrates,ExhaustLenses,RollingSteel,DoorGasket;
    TWeakObjectPtr<UPointLightComponent> ExhaustLight;
    TWeakObjectPtr<ULocalFogVolumeComponent> Vapour[8];
    float PreviousMistDistance=-1,ExhaustBeat=0,TreadDepth=0;
    int ExhaustSignal=-1;
    TWeakObjectPtr<AActor> Valve,BoxCover,Manometer,CraneSpan;
    TWeakObjectPtr<AActor> Cutout[3],FaultGlow[3],HotJacket[3],BankPilot[3],SyncLens[2];
    float CutAngle[3]={},CraneBeat=0,CraneVisual=0;
    int32 ArcStep=-1;
    bool CraneRunning=false;
    TArray<TWeakObjectPtr<AActor>> BridgeLights,WaterLights,TunnelLights;
    TWeakObjectPtr<AActor> LeftPulse,RightPulse;
    float NextArc=0;
    bool InPower=false;
    UPROPERTY() TObjectPtr<USoundBase> RoomTone;
    UPROPERTY() TObjectPtr<USoundAttenuation> Machinery;
    void StartPark();
    void TickPark(float Dt);
    void ParkEvent(DAPark::Event Event);
    void TickTraffic(float Dt);
    DAPark::Event UsePark(DAPark::Device Device);
    bool CallTraffic(FVector At);
    void UpdateCall(float Dt);
    void InstallAxleStrip();
    void UpdateAxleStrip();
    void BroadcastPark(DAPark::Event Change);
    TWeakObjectPtr<UStaticMeshComponent> StripGlass;
    TWeakObjectPtr<ULightComponent> RoadLight;
    TArray<TWeakObjectPtr<ULightComponent>> BellLights;
    int32 LastStrip=INDEX_NONE;
    int32 LastBellGlow=INDEX_NONE;
    float RoadLumens=0;
    FLinearColor RoadTint;
    TArray<TWeakObjectPtr<AActor>> PullHandles;
    TWeakObjectPtr<UStaticMeshComponent> CallLens,LoopLens,CircuitLens,BlueLens,AmberLens;
    int32 LastCall=-1,LastCircuit=-1;
    float PullAngle=0.f;
    void Impact();
    DAPark::Route Parking;
    TArray<FDeckVehicle> Traffic;
    TWeakObjectPtr<AActor> Roller,EntryArm,ExitArm;
    TWeakObjectPtr<ULightComponent> LoopLight,CircuitLight,BlueLight,AmberLight;
    void UpdateParkLamps();
    TArray<TWeakObjectPtr<AActor>> Vacant;
    bool Filled=false;
    void TickHunt(float Dt);
    bool InAmber(FVector Here,const APawn* Visitor=nullptr) const;
    bool UnderCarriage(FVector Here,const APawn* Visitor) const;
    DABay::Guide GuideCarriage() const;
    void ShowWorkLamp();
    UPROPERTY() TObjectPtr<ADAPursuer> Hunter;
#if WITH_EDITOR
    bool Portrait=false;
#endif
    void BayEvent(DABay::Result Event);
    void BaySound(FName Cue, FVector At, float Volume=1.f);
    DABay::State Bay;
    bool InBay=false,InPark=false;
    TArray<FVector> Refuges;
    TArray<TWeakObjectPtr<AActor>> Mains;
    TArray<TWeakObjectPtr<AActor>> Carriage;
    TWeakObjectPtr<AActor> BayCurtain,BayPawl,BaySignal;
    TWeakObjectPtr<UPointLightComponent> BayBulb;
    TWeakObjectPtr<UStaticMeshComponent> WorkGlass;
    float WorkLumens=0,WorkWarmth=0,LastBallast=-1;
    float PawlLift=46.f;
    int8 BaySignalState=-1;
    TArray<FVector> Offsets;
    UPROPERTY() TMap<FName,TObjectPtr<USoundBase>> BayClips;
    float NextClank=0;
    float RetryAt=0;
    bool LightsOut=false;
    UPROPERTY() TObjectPtr<UAudioComponent> Signal;
    UPROPERTY() TObjectPtr<UAudioComponent> RecorderSignal;
    UPROPERTY() TObjectPtr<USoundAttenuation> ReceiverRange;
    UPROPERTY() TObjectPtr<USoundAttenuation> SpeakerRange;
    UPROPERTY() TObjectPtr<UPointLightComponent> DeckMeter;
    UPROPERTY() TObjectPtr<UPointLightComponent> LineMeter;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> BankGlass;
    TMap<FName,TWeakObjectPtr<AActor>> ExchangeStations;
    TArray<TWeakObjectPtr<ULightComponent>> BankLights;
    TArray<FExchangeLamp> HallLamps;
    int32 DippingLamp=INDEX_NONE;
    float DipTime=0.f,NextLampCheck=0.f;
    bool DipArmed=true;
    DAPatch::Cadence Chimes;
    UPROPERTY() TObjectPtr<USoundBase> Bell;
    UPROPERTY() TObjectPtr<USoundBase> Relay;
    UPROPERTY() TObjectPtr<AActor> Panel;
    FVector ClosedPosition=FVector::ZeroVector;
    float Progress=0.f;
    float NextRing=0.f;
    bool Started=false;
};

UCLASS()
class ADAScope : public AHUD {
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
private:
    UPROPERTY(Transient) TObjectPtr<UFont> Ink;
    void PaintDesk(ADADesk* Desk);
    void PaintPack(ADADesk* Desk);
};

UCLASS()
class ADAStationMode : public AGameModeBase {
    GENERATED_BODY()
public:
    ADAStationMode();
    virtual void PreLogin(const FString& Options,const FString& Address,const FUniqueNetIdRepl& Id,FString& Error) override;
    virtual FString InitNewPlayer(APlayerController* NewPlayer,const FUniqueNetIdRepl& Id,const FString& Options,const FString& Portal) override;
    virtual void Logout(AController* Exiting)override;
    virtual void RestartPlayer(AController* Player)override;
};

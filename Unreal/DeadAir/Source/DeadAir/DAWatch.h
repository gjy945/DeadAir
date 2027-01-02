#pragma once

#include "CoreMinimal.h"
#include "Engine/GameInstance.h"
#include "Engine/LocalPlayer.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "PackRoute.h"
#include "Campaign.h"
#include "DAWatch.generated.h"

// Road coordinates fit in centimetres at the end of the 6.5 km motorway.
// A passenger only presents these samples. Collision, driving and the
// choice of tunnel stay on the listen server.
USTRUCT()
struct FDARoadFrame {
    GENERATED_BODY()
    UPROPERTY() int32 Cm=0;
    UPROPERTY() int32 Figure=0;
    UPROPERTY() int32 Tunnel=-1;
    UPROPERTY() int16 Offset=0;
    UPROPERTY() int16 Mouth=0;
    UPROPERTY() int16 Slip=0;
    UPROPERTY() int16 Shadow=0;
    UPROPERTY() uint16 MeetingMs=0;
    UPROPERTY() int16 MeetingX=0;
    UPROPERTY() int16 MeetingDrift=0;
    UPROPERTY() uint16 Speed=0;
    UPROPERTY() uint16 Flags=0;
    UPROPERTY() uint8 Wheel=127;
    UPROPERTY() uint8 Glass=0;
    UPROPERTY() uint8 Wiper=0;
    UPROPERTY() uint8 Stride=0;
    UPROPERTY() uint8 Next=0;
    UPROPERTY() uint8 Check=0;
    UPROPERTY() uint8 Crash=0;
};

// The farm and town each run one clock on the host. Local sound and
// animation use these samples, never an independently randomised puzzle.
USTRUCT()
struct FDAFieldFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Rotor=0;
    UPROPERTY() uint16 Head=0;
    UPROPERTY() uint16 Timer=0;
    UPROPERTY() uint8 Settings=0;
    UPROPERTY() uint8 Shed=0;
    UPROPERTY() uint8 Barn=0;
    UPROPERTY() uint8 Drain=0;
    UPROPERTY() uint8 Pressure=0;
    UPROPERTY() uint8 Screen=0;
    UPROPERTY() uint8 Warning=0;
    UPROPERTY() uint8 Cooldown=0;
};

USTRUCT()
struct FDAFigureFrame {
    GENERATED_BODY()
    UPROPERTY() FVector_NetQuantize10 Feet=FVector::ZeroVector;
    UPROPERTY() uint16 Walk=0;
    UPROPERTY() uint8 Angle=0;
    UPROPERTY() bool Chasing=false;
};

USTRUCT()
struct FDATownFrame {
    GENERATED_BODY()
    UPROPERTY() FDAFigureFrame Doll;
    UPROPERTY() FDAFigureFrame Guard;
    UPROPERTY() float Time=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Clock=0;
    UPROPERTY() uint16 Ride=0;
    UPROPERTY() uint16 Scale=0;
    UPROPERTY() uint8 Decoy=0;
    UPROPERTY() uint8 Gate=0;
    UPROPERTY() uint8 Curtain=0;
    UPROPERTY() uint8 Bearing=0;
};

// Only the host advances the audience, trolley, lifts and boiler timers.
// Lift and hatch fractions carry sub-centimetre precision for riding pawns.
USTRUCT()
struct FDAStageFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() float Show=0;
    UPROPERTY() float Sweep=0;
    UPROPERTY() uint16 Travel=0;
    UPROPERTY() uint16 Hatch=0;
    UPROPERTY() uint8 State=0;
    UPROPERTY() uint8 Freeze=0;
    UPROPERTY() uint8 Alarm=0;
};

USTRUCT()
struct FDAHotelFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() float Drive=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Cabins=0;
    UPROPERTY() uint16 Depth=0;
    UPROPERTY() uint8 Doors=0;
    UPROPERTY() uint8 Rear=0;
    UPROPERTY() uint8 Signal=0;
    UPROPERTY() uint8 Slide=0;
    UPROPERTY() uint8 Latch=0;
    UPROPERTY() uint8 Lure=0;
    UPROPERTY() uint8 Pressure=0;
    UPROPERTY() uint8 Shutter=0;
    UPROPERTY() uint8 Scare=0;
    UPROPERTY() uint8 Alarm=0;
    UPROPERTY() uint8 Flight=0;
};

// These fields cross the network only on the owning controller. The server
// resolves all interactions against its own scene and sends the resulting state.
// A shared clock drives the pendulum and the four infusion lamps. These
// samples contain puzzle state only. Clients never decide when a latch trips.
USTRUCT()
struct FDATideFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() float CatchStart=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Bridge=0;
    UPROPERTY() uint16 Water=0;
    UPROPERTY() uint16 Gate=0;
    UPROPERTY() uint8 Sash=0;
    UPROPERTY() uint8 Chain=0;
};

USTRUCT()
struct FDAWardFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Cart=0;
    UPROPERTY() uint16 Gate=0;
    UPROPERTY() uint16 Shutter=0;
    UPROPERTY() uint8 Arm=0;
};

// Moving traffic and the deck use one clock on each machine. Only the
// server confirms impacts, stop requests and the pressure interlock.
USTRUCT()
struct FDATransitFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Ride=0;
    UPROPERTY() int16 Guide=0;
    UPROPERTY() uint16 Level=0;
    UPROPERTY() uint8 Entrance=0;
    UPROPERTY() uint8 Door=0;
    UPROPERTY() uint8 Cover=0;
};

USTRUCT()
struct FDAChannelFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 FloatTime=0;
    // One edge per release, even for late joiners. Motion uses the channel clock.
    UPROPERTY() float CanStart=-1.f;
    UPROPERTY() uint8 Gate=0;
    UPROPERTY() uint8 Shift=0;
    UPROPERTY() uint8 Bypass=0;
    UPROPERTY() int16 Nest=0;
    UPROPERTY() float Stride=0;
    UPROPERTY() uint16 Along=0;
    UPROPERTY() float Travel=0;
};

USTRUCT()
struct FDAUtilityFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() uint16 Cart=0;
    UPROPERTY() uint16 Beacon=0;
    UPROPERTY() int16 FeedMs=0;
    UPROPERTY() uint8 Tread=0;
    UPROPERTY() uint16 Speed=0;
    UPROPERTY() uint8 Bridge=0;
    UPROPERTY() uint8 Beam=0;
    UPROPERTY() uint8 Bleed=0;
    UPROPERTY() uint8 Rattle=0;
    UPROPERTY() uint8 Panel[2]={};
    UPROPERTY() FVector_NetQuantize10 Second=FVector::ZeroVector;
    UPROPERTY() uint8 Yaw=0;
};

USTRUCT()
struct FDALabFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Reel=0;
    UPROPERTY() uint16 Broadcast=0;
    UPROPERTY() uint16 Phone=0;
    UPROPERTY() uint8 Slat=0;
    UPROPERTY() uint8 Cover=0;
    UPROPERTY() uint8 Gate=0;
    UPROPERTY() uint8 Panel[4]={};
};

USTRUCT()
struct FDAFlightFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Belt=0;
    UPROPERTY() uint16 Arm=0;
    UPROPERTY() uint16 Boarding=0;
    UPROPERTY() uint16 CargoMm=0;
    UPROPERTY() uint16 CoverMs=0;
    UPROPERTY() uint8 Gate=0;
    UPROPERTY() uint8 Seal=0;
    UPROPERTY() uint8 Alarm=0;
};

USTRUCT()
struct FDASpiritFrame {
    GENERATED_BODY()
    UPROPERTY() FVector_NetQuantize10 Feet=FVector::ZeroVector;
    UPROPERTY() uint8 Yaw=0;
    UPROPERTY() uint8 Emergence=0;
    UPROPERTY() uint8 Stride=0;
    UPROPERTY() uint8 Motion=0;
};

USTRUCT()
struct FDAWetSand {
    GENERATED_BODY()
    UPROPERTY() int16 X=0;
    UPROPERTY() int16 Y=0;
    UPROPERTY() uint8 Ticks=0;
};

USTRUCT()
struct FDAErgFrame {
    GENERATED_BODY()
    UPROPERTY() float Clock=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Gust=0;
    UPROPERTY() uint8 Heat=0;
    UPROPERTY() uint8 Bolt=0;
    UPROPERTY() uint8 Float=0;
    UPROPERTY() uint8 Flag=0;
    UPROPERTY() uint8 Rock=0;
    UPROPERTY() FDASpiritFrame Spirits[4];
    UPROPERTY() FDAWetSand Pools[3];
};

USTRUCT()
struct FDAAlpineFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Slide=0;
    UPROPERTY() uint16 Bearing=0;
    UPROPERTY() uint8 DogAge=0;
    UPROPERTY() uint8 Arrest=0;
    UPROPERTY() uint8 Air=0;
};

USTRUCT()
struct FDAAerieFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Travel=0;
    UPROPERTY() uint16 Elapsed=0;
    UPROPERTY() uint8 Pull=0;
    UPROPERTY() uint8 Landing=0;
    UPROPERTY() FVector_NetQuantize10 Grip=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Origin=FVector::ZeroVector;
};

USTRUCT()
struct FDACourtFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint8 Dark=0;
    UPROPERTY() uint8 Reveal=0;
    UPROPERTY() uint16 Bed=0;
    UPROPERTY() uint8 Leaf0=0;
    UPROPERTY() uint8 Leaf1=0;
    UPROPERTY() int16 Visitor=0;
    UPROPERTY() int16 Face=0;
    UPROPERTY() uint8 Reach=0;
};

USTRUCT()
struct FDACapeFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 State=0;
    UPROPERTY() uint16 Heading=0;
    UPROPERTY() uint16 Tilt=0;
    UPROPERTY() uint16 Fuse=0;
    UPROPERTY() uint8 Fog=0;
    UPROPERTY() FDASpiritFrame Scouts[5];
};

USTRUCT()
struct FDAStrandFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() float Offset=0;
    UPROPERTY() float ContactTime=0;
    UPROPERTY() float FreedAt=0;
    UPROPERTY() uint16 State=0;
    UPROPERTY() int8 Mark=0;
    UPROPERTY() uint8 Raise=0;
    UPROPERTY() uint8 Slip=0;
    UPROPERTY() uint8 Flash=0;
    UPROPERTY() uint16 Tension=0;
    UPROPERTY() FVector_NetQuantize10 Boat=FVector::ZeroVector;
    UPROPERTY() uint16 Heading=0;
    UPROPERTY() int16 Speed=0;
    UPROPERTY() int8 Rudder=0;
};

USTRUCT()
struct FDADiveFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 Bits=0;
    UPROPERTY() uint16 Tank=0;
    UPROPERTY() uint8 Slide=0;
    UPROPERTY() uint8 Tip=0;
    UPROPERTY() uint8 Tar=0;
    UPROPERTY() uint8 Lure=0;
    UPROPERTY() uint8 Echo=0;
    UPROPERTY() uint8 Rest=0;
    UPROPERTY() FVector_NetQuantize10 Start=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Light=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Fin=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Jaw=FVector::ZeroVector;
    UPROPERTY() uint16 Tail=0;
    UPROPERTY() uint16 Gills=0;
};

USTRUCT()
struct FDAEchoFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint16 Phase=0;
    UPROPERTY() uint16 Flags=0;
    UPROPERTY() uint16 Pings=0;
    UPROPERTY() uint8 Heel=0;
    UPROPERTY() uint8 Contact=0;
    UPROPERTY() uint16 Door=0;
    UPROPERTY() uint8 Noise=0;
    UPROPERTY() uint8 Outage=0;
    UPROPERTY() uint8 Quiet=0;
    UPROPERTY() uint8 Tail=0;
};

USTRUCT()
struct FDAArchiveFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() int16 Rail=0;
    UPROPERTY() uint16 Tape=0;
    UPROPERTY() uint16 Drum=0;
    UPROPERTY() uint16 SupplyDrum=0;
    UPROPERTY() uint16 Speed=0;
    UPROPERTY() uint16 Flags=0;
    UPROPERTY() uint8 Heat=0;
    UPROPERTY() uint8 Fault=0;
    UPROPERTY() uint8 Leaf=0;
};

USTRUCT()
struct FDAPoolFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() float Ball=-1;
    UPROPERTY() float Paper=-1;
    UPROPERTY() float Water=0;
    UPROPERTY() int16 Valve=0;
    UPROPERTY() int16 Side=0;
    UPROPERTY() int16 Speed=0;
    UPROPERTY() uint16 Bits=0;
    UPROPERTY() uint16 Ride=0;
    UPROPERTY() uint16 Hand=0;
    UPROPERTY() uint8 Lift=0;
    UPROPERTY() uint8 Risk=0;
    UPROPERTY() uint8 Seat=0;
    UPROPERTY() uint8 Landed=0;
    UPROPERTY() int8 Direction=0;
    UPROPERTY() FVector_NetQuantize10 Offset=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Landing=FVector::ZeroVector;
};

USTRUCT()
struct FDARillFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() float Phase=0;
    UPROPERTY() uint16 Bits=0;
    UPROPERTY() uint16 Grip=0;
    UPROPERTY() uint16 Valve=0;
    UPROPERTY() uint16 Target=0;
    UPROPERTY() uint8 Steam=0;
    UPROPERTY() uint8 Landed=0;
    UPROPERTY() int8 Direction=0;
    UPROPERTY() FVector_NetQuantize10 Offset=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Landing=FVector::ZeroVector;
};

USTRUCT()
struct FDACanopyFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 Flags=0;
    UPROPERTY() uint16 Cable=0;
    UPROPERTY() uint16 Stream=0;
    UPROPERTY() int16 AimY=0;
    UPROPERTY() int16 AimZ=0;
    UPROPERTY() uint8 Heat=0;
    UPROPERTY() uint8 Pressure=0;
    UPROPERTY() uint8 Drip=0;
    UPROPERTY() uint8 Lure=0;
    UPROPERTY() uint8 Chorus=0;
    UPROPERTY() int8 Slot=0;
    UPROPERTY() uint8 Landed=0;
    UPROPERTY() FVector_NetQuantize10 Offset=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Landing=FVector::ZeroVector;
};

USTRUCT()
struct FDAKarstFrame {
    GENERATED_BODY()
    UPROPERTY() float Time=0;
    UPROPERTY() uint32 Bits=0;
    UPROPERTY() uint16 Height=0;
    UPROPERTY() uint16 Depth=0;
    UPROPERTY() int16 Across=0;
    UPROPERTY() uint8 Slide=0;
    UPROPERTY() uint8 Echo=0;
    UPROPERTY() uint8 Tar=0;
    UPROPERTY() uint8 Wash=0;
    UPROPERTY() uint8 Beacon=0;
    UPROPERTY() uint8 Dust=0;
    UPROPERTY() uint8 Split=0;
    UPROPERTY() uint8 Landing=0;
    UPROPERTY() uint16 Yaw=0;
    UPROPERTY() FVector_NetQuantize10 Moth=FVector::ZeroVector;
    UPROPERTY() FVector_NetQuantize10 Origin=FVector::ZeroVector;
};

USTRUCT()
struct FDAWatchFrame {
    GENERATED_BODY()
    UPROPERTY() FDARoadFrame Road;
    UPROPERTY() FDAFieldFrame Field;
    UPROPERTY() FDATownFrame Town;
    UPROPERTY() FDAStageFrame Stage;
    UPROPERTY() FDAHotelFrame Hotel;
    UPROPERTY() FDATideFrame Tide;
    UPROPERTY() FDAWardFrame Ward;
    UPROPERTY() FDATransitFrame Transit;
    UPROPERTY() FDAChannelFrame Channel;
    UPROPERTY() FDAUtilityFrame Utility;
    UPROPERTY() FDALabFrame Lab;
    UPROPERTY() FDAFlightFrame Flight;
    UPROPERTY() FDAErgFrame Erg;
    UPROPERTY() FDAAlpineFrame Alpine;
    UPROPERTY() FDAAerieFrame Aerie;
    UPROPERTY() FDACourtFrame Court;
    UPROPERTY() FDAStrandFrame Strand;
    UPROPERTY() FDACapeFrame Cape;
    UPROPERTY() FDADiveFrame Sea;
    UPROPERTY() FDAKarstFrame Cave;
    UPROPERTY() FDACanopyFrame Garden;
    UPROPERTY() FDARillFrame Bathhouse;
    UPROPERTY() FDAPoolFrame Pool;
    UPROPERTY() FDAArchiveFrame Files;
    UPROPERTY() FDAEchoFrame Echo;
    UPROPERTY() int8 Incline=0;
    UPROPERTY() uint8 Windup=0;
    UPROPERTY() uint16 Panel=0;
    UPROPERTY() uint16 Removed=0;
    UPROPERTY() uint16 Travel=0;
    UPROPERTY() uint16 PowerTime=0;
    UPROPERTY() uint16 Space=0;
    UPROPERTY() TArray<uint16> Convoy;
    UPROPERTY() uint8 Door=0;
    UPROPERTY() uint8 Facing=0;
    UPROPERTY() uint8 Flags=0;
    UPROPERTY() FVector_NetQuantize10 Threat=FVector::ZeroVector;
};

struct FDAEntry {
    DABag::State Pack;
    bool Lamp=false;
};

UCLASS()
class UDALineUser : public ULocalPlayer {
    GENERATED_BODY()
public:
    // Stable for the lifetime of this client, including server travel. Never
    // put a bag, an actor reference or a file path in the connection URL.
    virtual FString GetGameLoginOptions() const override;
    FGuid CrewTicket=FGuid::NewGuid();
};

UCLASS()
class UDANightShift : public UGameInstance {
    GENERATED_BODY()
public:
    virtual void Init() override;
    virtual void Shutdown() override;
    virtual void PreloadContentForURL(FURL InURL) override;
    DACampaign::Record Campaign;
    TOptional<FDAEntry> HostArrival;
    void Failure(UWorld* World, UNetDriver* Driver, ENetworkFailure::Type Code, const FString& Message);
    FString Message,LastAddress;
    TMap<FGuid,FDAEntry> Checkpoint;
    uint8 SurveyPost=0;
    int8 MasterTrack=1;
    bool Calling=false;
    bool Closing=false;
    bool Moving=false;
    void ClearRoom();
    static bool Endpoint(const FString& Text,FString& Host);
    static FString Addresses(int32 Slot);
};

UCLASS()
class UDAStride : public UCharacterMovementComponent {
    GENERATED_BODY()
public:
    virtual FNetworkPredictionData_Client* GetPredictionData_Client()const override;
    virtual void UpdateFromCompressedFlags(uint8 Flags)override;
    virtual void PhysWalking(float DeltaTime,int32 Iterations)override;
    virtual void PhysCustom(float DeltaTime,int32 Iterations)override;
    bool Sprint=false;
};

class UPoseableMeshComponent;
class USoundBase;

// Pose in mesh space. Sleeves and boots on the source rig have separate IK
// roots, so we solve them with the same contact points as the forearm and shin.
struct FDASuit {
    TArray<FTransform> Bind,Work;
    TArray<int32> Parents;
    int32 Root=0;
    uint8 Previous=255;
    FVector Last=FVector::ZeroVector;
    float Phase=0,Weight=0,Duck=0,Air=0,Reach=0,Fall=0,Time=0;
    FQuat SwimFacing=FQuat::Identity;
    bool SwimStarted=false;
    bool BindTo(UPoseableMeshComponent* Body);
    void Draw(class ADAOperator* Person,float Dt);
};

UCLASS()
class ADALooseKit : public AActor {
    GENERATED_BODY()
public:
    ADALooseKit();
    virtual void BeginPlay()override;
    virtual void EndPlay(const EEndPlayReason::Type Why)override;
    virtual void GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const override;
    UPROPERTY(ReplicatedUsing=Dress) uint8 Item=0;
    UPROPERTY(ReplicatedUsing=Dress) bool Resting=false;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UStaticMeshComponent> Model;
    UPROPERTY() TObjectPtr<class UPointLightComponent> Glow;
    UFUNCTION() void Dress();
    void Configure(DABag::Kind Type,bool Loose);
    void Impact();
    UFUNCTION(NetMulticast,Unreliable) void Echo();
};

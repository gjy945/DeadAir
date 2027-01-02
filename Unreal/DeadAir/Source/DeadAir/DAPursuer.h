#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HuntRoute.h"
#include "ExchangeContact.h"
#include "WardRoute.h"
#include "UtilityRoute.h"
#include "DAPursuer.generated.h"

class UPoseableMeshComponent;
class UAnimSequence;
class USoundBase;
class USoundAttenuation;

enum class ETrack : uint8 { Patrol, Listen, Chase, Search, Retreat };

enum class ECastRole : uint8 { Wire, Keeper, Hound, Understudy, StairHound, Clump, Passenger, Duller };

struct FPrey {
    FVector Feet;
    FVector Eyes;
    bool InAmber=false;
    bool Dark=false;
    FVector Look=FVector::ZeroVector;
    bool Lamp=false;
    double TravelSpeed=0.;
    FVector Relay=FVector::ZeroVector;
    FVector Portable=FVector::ZeroVector;
    bool Seated=false;
};

UCLASS()
class ADAPursuer : public AActor {
    GENERATED_BODY()
public:
    ADAPursuer();
    bool Prepare(APawn* Player,bool Warehouse,bool Power,bool Street,bool Theatre=false,bool Stair=false,int32 Dispatch=-1);
    bool StartCulvert(APawn* Player);
    bool StartOffice(APawn* Player);
    bool StartReflection(APawn* Player,FVector At,FRotator Facing);
    void InGlass(FVector At,FRotator Facing,float Dt);
    bool StartUtility(APawn* Player,bool RelayHall);
    bool CanFlash(const FPrey& Visitor)const;
    void AssistFlash(bool Direct,bool Pulse){TeamEyes=Direct;TeamFlash=Pulse;}
    bool TeamEyes=false,TeamFlash=false;
    bool CanSeeBait(FVector At)const {return Visible(GetActorLocation()+FVector(0,0,186),At);}
    void ChangeObserver(){Regard={};LastFeet=FVector::ZeroVector;}
    bool HoldingGaze() const {return Regard.Quiet>0.;}
    bool StartGuide(APawn* Player,FVector At);
    void ClimbTo(FVector At,FRotator Slope,float Dt);
    void GuideTo(FVector At,float Dt,bool Waiting,bool Sniffing);
    void Reconsider() {bDirty=true;}
    void Changing(const FBox& Area) {Route.Changing(Area);}
    bool Striking() const {return Reach.Active;}
    bool Wakeful() const {return Roused>0;}
    void Provoke(FVector Sound,float Radius);
    bool Advance(float Dt,const FPrey& Visitor,APawn* TargetPawn=nullptr);
    uint8 Anticipation()const {return uint8(FMath::RoundToInt(Approach*255.f));}
    uint8 ArmFrame()const;
    int8 Incline()const {return int8(FMath::RoundToInt(BankPitch*4.f));}
    bool InStrike(const FPrey& Visitor)const;
    bool LitClump(const FPrey& Visitor)const;
    bool Mirror(APawn* Agent,ECastRole HunterRole,FVector At,double Heading,bool Chase,float Dt,int8 Slope,uint8 Strike,uint8 Windup=0);
    void Hear(FVector Position,float Range);
    void BreakOff();
    uint8 AttackForm() const;
    void HoldTarget(FVector At,float Elapsed);
    bool Executing()const;
    void ReleaseTarget();
    bool Pursuing() const {return Mode==ETrack::Chase;}
    bool Sees(const FPrey& Visitor) const;
    void SetSteam(float Density) {SteamScreen=Density;}
    bool Repelled() const {return Flight>0;}
    bool Hesitates() const {return Hold>0;}
    bool Ready() const {return bReady;}
#if WITH_EDITOR
    bool Exercise();
    void TestPlant(FVector At,bool Running) {SetActorLocation(At);Plant(Running,true);}
    bool CheckWardHunt(TFunctionRef<void(int,bool)> Door);
    void StrikeFrame(FVector At,double Yaw,double Time);
    bool Investigating() const {return Mode==ETrack::Listen;}
    void Portrait(FVector At,FRotator Facing);
#endif
private:
    UPROPERTY() TObjectPtr<UPoseableMeshComponent> Body;
    UPROPERTY() TObjectPtr<UAnimSequence> Motion;
    UPROPERTY() TObjectPtr<USoundBase> Scream;
    UPROPERTY() TObjectPtr<USoundBase> Growl;
    UPROPERTY() TObjectPtr<USoundBase> Foot;
    UPROPERTY() TObjectPtr<USoundBase> Weight;
    TWeakObjectPtr<APawn> Subject;
    float SteamScreen=0;
    TArray<FTransform> Keys;
    TArray<FVector> Circuit;
    TArray<FVector> Waypoints;
    FHuntRoute Route;
    FVector Goal=FVector::ZeroVector;
    FVector LastPlan=FVector::ZeroVector;
    ETrack Mode=ETrack::Patrol;
    int32 Stop=0,Next=0;
    float TimeLeft=0,Replan=0,RoarDelay=0,VoiceDelay=0,YawAtLoss=0;
    float Phase=0,Breath=0,Speed=0,MoveWeight=0,RunWeight=0;
    float CollisionRadius=0;
    bool LoadCast(APawn* Player);
    bool StartCircuit(APawn* Player,int32 Dispatch);
    bool bDuller=false,BackTurned=false;
    float HoldUntil=-1;
    FVector BodyOrigin=FVector::ZeroVector;
    FQuat BodyFacing=FQuat::Identity;
    void PlaceArms(FVector At,float Age);
    bool GuideOnly=false,bCulvert=false,bUtility=false,bGallery=false;
    DAUtility::Regard Regard;
    FVector LastFeet=FVector::ZeroVector;
    bool FaceOrDistract(float Dt,const FPrey& Visitor,bool& Seen);
    bool bClump=false;
    float Roused=0;
    DAWard::Snatch Reach;
    float ArmTake=0;
    bool AdvanceClump(float Dt,const FPrey& Visitor);
    bool bTheatre=false;
    bool bStair=false;
    bool bExchange=false,bBracing=false;
    float Approach=0;
    TMap<TWeakObjectPtr<APawn>,DAExchange::Warning> Warnings;
    void RaiseHands(float Fraction);
    float BankPitch=0;
    bool bKeeper=false,bHound=false,bStreet=false,bReady=false,bDirty=true;
    float Hold=0,Resolve=0,FlashWindow=0,Flight=0;
    bool PreviousLight=false;
    bool HoundResponse(float Dt,const FPrey& Visitor,bool Seen);
    void BeginSearch();
    void Depart();
    void GoTo(ETrack State,FVector Destination);
    UPROPERTY(Transient) TObjectPtr<USoundAttenuation> CryRange;
    UPROPERTY(Transient) TObjectPtr<USoundAttenuation> WalkRange;
    UPROPERTY(Transient) TObjectPtr<USoundAttenuation> RunRange;
    USoundAttenuation* Range(TObjectPtr<USoundAttenuation>& Slot,float Distance);
    void Plant(bool Running,bool Right);
    void Voice(USoundBase* Sound,float Height,float Volume,float Pitch=1.f);
    void Animate(float Dt,float Distance);
    bool Visible(FVector From,FVector To) const;
    bool Walk(float Dt,const FPrey* Contact=nullptr);
};

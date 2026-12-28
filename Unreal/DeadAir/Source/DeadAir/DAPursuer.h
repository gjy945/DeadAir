#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "HuntRoute.h"
#include "DAPursuer.generated.h"

class UPoseableMeshComponent;
class UAnimSequence;
class USoundBase;

enum class ETrack : uint8 { Patrol, Listen, Chase, Search, Retreat };

struct FPrey {
    FVector Feet;
    FVector Eyes;
    bool InAmber=false;
    bool Dark=false;
    FVector Look=FVector::ZeroVector;
    bool Lamp=false;
};

UCLASS()
class ADAPursuer : public AActor {
    GENERATED_BODY()
public:
    ADAPursuer();
    bool Prepare(APawn* Player,bool Warehouse,bool Power,bool Street,bool Theatre=false,bool Stair=false);
    bool Advance(float Dt,const FPrey& Visitor);
    void Hear(FVector Position,float Range);
    void BreakOff();
    bool Pursuing() const {return Mode==ETrack::Chase;}
    bool Sees(const FPrey& Visitor) const;
    bool Repelled() const {return Flight>0;}
    bool Hesitates() const {return Hold>0;}
    bool Ready() const {return bReady;}
#if WITH_EDITOR
    bool Exercise();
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
    bool bTheatre=false;
    bool bStair=false;
    float BankPitch=0;
    bool bKeeper=false,bHound=false,bStreet=false,bReady=false,bDirty=true;
    float Hold=0,Resolve=0,FlashWindow=0,Flight=0;
    bool PreviousLight=false;
    bool HoundResponse(float Dt,const FPrey& Visitor,bool Seen);
    void BeginSearch();
    void Depart();
    void GoTo(ETrack State,FVector Destination);
    void Voice(USoundBase* Sound,float Height,float Volume,float Pitch=1.f);
    void Animate(float Dt,float Distance);
    bool Visible(FVector From,FVector To) const;
    bool Walk(float Dt);
};

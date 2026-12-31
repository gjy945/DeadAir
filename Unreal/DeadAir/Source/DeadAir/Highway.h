#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "MotorRoute.h"
#include "Highway.generated.h"

struct FDARoadFrame;
class ADADesk;
class ADAOperator;
class UAudioComponent;
class UExponentialHeightFogComponent;
class USoundBase;
class USpotLightComponent;
class UPointLightComponent;
class UTextRenderComponent;
class UInstancedStaticMeshComponent;
class UMaterialInstanceDynamic;
class USkeletalMeshComponent;

// The car, instrument display and pursuing passenger use the same undelayed
// transform. No second rendered scene or streaming road restart is needed.
UCLASS()
class ADAHighway : public AActor {
    GENERATED_BODY()
public:
    ADAHighway();
    void BeginDrive(ADADesk* Driver);
    void Input(FKey Key);
    void SaveRide(FDARoadFrame& Sample,uint8 Place)const;
    void Follow(const FDARoadFrame& Sample,float Dt);
    void Board(ADADesk* Rider);
    void Restore();
    void Roadside();
    void Change(DAMotor::Event Action);
    void TickDrive(float Dt);
    void Look(double Yaw,double Pitch);
    void UpdatePose();
    void Event(DAMotor::Event Trigger);
    bool Ready() const;
    bool IsExit(AActor* Target) const;
    DAMotor::Drive Car;
    TWeakObjectPtr<AActor> Phones[3],TailDoors[3];
#if WITH_EDITOR
    bool CheckMeeting() const;
    bool Exercise();
    void SampleRain(int32 Index,int32 Samples);
    void QueueRain(int32 Samples,bool Done);
    uint8 RainSeen=0;
#endif
private:
    UPROPERTY() TObjectPtr<ADADesk> Desk;
    UPROPERTY() TObjectPtr<ADAOperator> Agent;
    UPROPERTY() TObjectPtr<UAudioComponent> Motor;
    UPROPERTY() TObjectPtr<UMaterialInstanceDynamic> Glass;
    UPROPERTY() TObjectPtr<UExponentialHeightFogComponent> Mist;
    UPROPERTY() TObjectPtr<USkeletalMeshComponent> Witness;
    UPROPERTY() TObjectPtr<UTextRenderComponent> Digits;
    UPROPERTY() TMap<FName,TObjectPtr<USoundBase>> Clips;
    TWeakObjectPtr<AActor> Coach,Screen,Wheel,Wiper;
    TArray<USpotLightComponent*> Lamps;
    TArray<UPointLightComponent*> Bounce;
    FRotator Glance=FRotator::ZeroRotator;
    double Time=0;
    int LastSpeed=-1,LastCode=-1;
    double Age=0;
    int32 PriorCm=-1,PriorTunnel=-1;
    uint8 Crash=0,SeatView=0;
    bool FirstFrame=true;
    uint8 StashedHand=3;
    bool LowWarning=false,RadioOn=false;
    // One body and two pairs of wheels per car, using the existing map
    // instances. Keep offsets in the chassis frame across save restores.
    struct FCounterflow {
        TWeakObjectPtr<UInstancedStaticMeshComponent> Mesh[3];
        FTransform Hub[3][2];
        bool AtRest=true;
    };
    FCounterflow Vehicles[3];
    bool Mapped=false;
    bool MapTraffic();
    void PoseTraffic();
    void LightRig();
    void Illuminate(const FVector& Base,FRotator Turn);
    void Sound(FName Key,float Volume=1.f);
    void Leave();
};

#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "MotorRoute.h"
#include "Highway.generated.h"

class ADADesk;
class ADAOperator;
class UAudioComponent;
class UExponentialHeightFogComponent;
class USoundBase;
class USpotLightComponent;
class UPointLightComponent;
class UTextRenderComponent;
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
    void TickDrive(float Dt);
    void Look(double Yaw,double Pitch);
    void UpdatePose();
    void Event(DAMotor::Event Trigger);
    bool Ready() const;
    bool IsExit(AActor* Target) const;
    DAMotor::Drive Car;
    TWeakObjectPtr<AActor> Phones[3],TailDoors[3];
#if WITH_EDITOR
    bool Exercise();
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
    uint8 StashedHand=3;
    bool LowWarning=false,RadioOn=false;
    void LightRig();
    void Illuminate(const FVector& Base,FRotator Turn);
    void Sound(FName Key,float Volume=1.f);
    void Leave();
};

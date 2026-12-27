#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "GameFramework/PlayerController.h"
#include "Exchange.h"
#include "BayRoute.h"
#include "DAStation.generated.h"

class ADAPursuer;
class UCameraComponent;
class UAudioComponent;
class USpotLightComponent;
class UPointLightComponent;
class USoundBase;

UCLASS()
class ADAOperator : public ACharacter {
    GENERATED_BODY()
public:
    ADAOperator();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    virtual void Tick(float DeltaTime) override;
    AActor* Aim() const;
    UPROPERTY(VisibleAnywhere) TObjectPtr<UCameraComponent> Eye;
    float Stamina=1.f;
    void CollectTorch(bool Lit=false);
    void ToggleTorch();
    void Holster();
    bool Carrying() const {return OwnsLamp;}
    bool Equipped() const {return Wearing;}
    bool Lit() const;
    bool KitReady() const;
private:
    void Carry(float Dt);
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
    bool OwnsLamp=false,Wearing=false,Switched=false;
    void Turn(float Axis);
    void Look(float Axis);
    UPROPERTY() TObjectPtr<USoundBase> Footfall;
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
    TArray<FName> Actions;
    TArray<FKey> Keys;
    TArray<FString> Names;
    TArray<FString> Lines() const;
    enum class Page : uint8 { Play, Title, Options, Controls, End };
    Page Screen=Page::Title;
    int32 Row=0;
    bool Capturing=false;
    FString Feedback;
    float Until=0.f;
    DAPatch::State Line;
    void Press(FKey Key);
    bool Held(FName Action) const;
    FKey Binding(FName Action) const;
    bool Hunted() const;
    bool Caught() const { return RetryAt>0; }
    void Footstep(bool Running);
    void Say(const FString& Message,float Duration=4.f);
private:
#if WITH_EDITOR
    void CheckStation();
#endif
    void Show(Page Next);
    void ChangeSetting(int32 Direction);
    void Assign(int32 Index, FKey Key);
    void Use(AActor* Target);
    void Ring(FName Tag);
    void TickBay(float Dt);
    void TickHunt(float Dt);
    bool InAmber(FVector Here) const;
    UPROPERTY() TObjectPtr<ADAPursuer> Hunter;
#if WITH_EDITOR
    bool Portrait=false;
#endif
    void BayEvent(DABay::Result Event);
    void BaySound(FName Cue, FVector At, float Volume=1.f);
    DABay::State Bay;
    bool InBay=false;
    TArray<FVector> Refuges;
    TArray<TWeakObjectPtr<AActor>> Mains;
    TArray<TWeakObjectPtr<AActor>> Carriage;
    TArray<FVector> Offsets;
    UPROPERTY() TMap<FName,TObjectPtr<USoundBase>> BayClips;
    float NextClank=0;
    float RetryAt=0;
    bool LightsOut=false;
    UPROPERTY() TObjectPtr<UAudioComponent> Signal;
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
};

UCLASS()
class ADAStationMode : public AGameModeBase {
    GENERATED_BODY()
public:
    ADAStationMode();
};

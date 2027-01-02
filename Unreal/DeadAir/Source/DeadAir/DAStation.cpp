#include "DAStation.h"
#include "ExchangeBays.h"
#include "HAL/IConsoleManager.h"
#include "DAKeyCaption.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "PlayMeter.h"
#include "TapeStore.h"
#include "DAPursuer.h"
#include "Highway.h"
#include "Camera/CameraComponent.h"
#include "Camera/CameraActor.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Components/LightComponent.h"
#include "Engine/Canvas.h"
#include "CanvasItem.h"
#include "Engine/Font.h"
#include "Engine/Engine.h"
#include "Engine/Light.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "TimerManager.h"
#if WITH_EDITOR
#include "AssetCompilingManager.h"
#include "Components/PoseableMeshComponent.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/TextureCube.h"
#include "FilmMeasure.h"
#include "GameDelegates.h"
#include "TheatreWardrobe.h"
#include "UnrealClient.h"
#endif
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/GameUserSettings.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/ConfigCacheIni.h"
#include "Misc/Paths.h"
#include "HAL/FileManager.h"
#include "Modules/ModuleManager.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

class FDeadAirModule final : public FDefaultGameModuleImpl {
#if WITH_EDITOR
    FDelegateHandle CookHandle;
#endif
public:
    void StartupModule() override {
        FDefaultGameModuleImpl::StartupModule();
#if WITH_EDITOR
        CookHandle=FGameDelegates::Get().GetModifyCookDelegate().AddLambda(
            [](TConstArrayView<const ITargetPlatform*>,TArray<FName>& Include,TArray<FName>&) {
                for(const TCHAR* Package:DAWardrobe::Packages)Include.AddUnique(FName(Package));
            });
#else
        // Binary-only upgrades keep the previous cooked DefaultEngine.ini.
        // Apply the same defaults before the first world creates its FX scene,
        // without overwriting driver profiles, runtime or user overrides.
        auto Default=[](const TCHAR* Name,int32 Value) {
            auto* CVar=IConsoleManager::Get().FindConsoleVariable(Name);
            if(CVar && (CVar->GetFlags()&ECVF_SetByMask)==ECVF_SetByConstructor)
                CVar->Set(Value,ECVF_SetByProjectSetting);
        };
        Default(TEXT("fx.Cascade.GpuSpriteDynamicAllocations"),1);
        Default(TEXT("r.PhysicsField.BuildClipmap"),0);
#endif
    }
#if WITH_EDITOR
    void ShutdownModule() override {
        FGameDelegates::Get().GetModifyCookDelegate().Remove(CookHandle);
        FDefaultGameModuleImpl::ShutdownModule();
    }
#endif
};
IMPLEMENT_PRIMARY_GAME_MODULE(FDeadAirModule, DeadAir, "DeadAir");

namespace {
using DAPatch::Device;
Device Identify(const AActor* Actor) {
    if (!Actor) return Device::None;
    static const FName Ids[]={TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("West"),
                               TEXT("East"),TEXT("Seam"),TEXT("Gate")};
    for (int32 I=0;I<UE_ARRAY_COUNT(Ids);++I)
        if (Actor->ActorHasTag(Ids[I])) return static_cast<Device>(I+1);
    return Device::None;
}
DABay::Device BayDevice(const AActor* Actor) {
    if (!Actor) return DABay::Device::None;
    static const FName Ids[]={TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch"),TEXT("Repair"),
                             TEXT("Catcher"),TEXT("Brake"),TEXT("Exit")};
    for (int32 I=0;I<UE_ARRAY_COUNT(Ids);++I)
        if (Actor->ActorHasTag(Ids[I])) return static_cast<DABay::Device>(I+1);
    return DABay::Device::None;
}
// Preview the same transition on a copy. A live feeder and a jammed
// feeder share one lever, so a fixed "switch tracks" prompt is misleading.
const TCHAR* BayAction(DABay::Device Input,DABay::State Preview) {
    using R=DABay::Result;
    switch(Preview.Use(Input)) {
    case R::Started: return TEXT("启动发电机");
    case R::Spur: return TEXT("切到北线");
    case R::Direct: return TEXT("切回直轨");
    case R::Isolated: return TEXT("拉闸断电");
    case R::Moving: return TEXT("发车");
    case R::ReturnPower: return TEXT("检查触点");
    case R::Repaired: return TEXT("更换接触靴");
    case R::Hooked: return TEXT("放下接钩");
    case R::Recall: return TEXT("倒车接钩");
    case R::Behind: case R::Ahead: case R::TooFar: case R::Docked: return TEXT("刹车");
    case R::Complete: return TEXT("走下卸货坡");
    case R::NoPower: return TEXT("检查电源");
    default: return nullptr;
    }
}
struct DAKey { FName Action; FKey Key; const TCHAR* Title; };
const TArray<DAKey>& Defaults() {
    static const TArray<DAKey> List={
        {TEXT("Forward"),EKeys::W,TEXT("前进")}, {TEXT("Back"),EKeys::S,TEXT("后退")},
        {TEXT("Left"),EKeys::A,TEXT("左移")}, {TEXT("Right"),EKeys::D,TEXT("右移")},
        {TEXT("Run"),EKeys::LeftShift,TEXT("奔跑")}, {TEXT("Duck"),EKeys::LeftControl,TEXT("蹲下")},
        {TEXT("Jump"),EKeys::SpaceBar,TEXT("跳跃")}, {TEXT("Use"),EKeys::F,TEXT("交互")},
        {TEXT("LeanLeft"),EKeys::Q,TEXT("左探头")}, {TEXT("LeanRight"),EKeys::E,TEXT("右探头")},
        {TEXT("Equip"),EKeys::One,TEXT("快捷位 1")},{TEXT("Switch"),EKeys::RightMouseButton,TEXT("使用物品或车灯")},
        {TEXT("Wipe"),EKeys::G,TEXT("雨刷")}, {TEXT("Echo"),EKeys::T,TEXT("回声测距")},
        {TEXT("Second"),EKeys::Two,TEXT("快捷位 2")},{TEXT("Third"),EKeys::Three,TEXT("快捷位 3")},
        {TEXT("Pack"),EKeys::B,TEXT("背包")},
        {TEXT("Message"),EKeys::Enter,TEXT("文字聊天")},{TEXT("Transmit"),EKeys::V,TEXT("麦克风")}
    };
    return List;
}
const TCHAR* Section=TEXT("DeadAir.Bindings");
}
ADAStationMode::ADAStationMode() {
    DefaultPawnClass=ADAOperator::StaticClass();
    PlayerControllerClass=ADADesk::StaticClass();
    HUDClass=ADAScope::StaticClass();
}
ADAOperator::ADAOperator(const FObjectInitializer& Init)
    :Super(Init.SetDefaultSubobjectClass<UDAStride>(ACharacter::CharacterMovementComponentName)) {
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(33.f,90.f);
    Eye=CreateDefaultSubobject<UCameraComponent>(TEXT("Eye"));
    Eye->SetupAttachment(GetCapsuleComponent());
    Eye->SetRelativeLocation(FVector(0,0,70));
    Eye->bUsePawnControlRotation=true;
    Eye->SetFieldOfView(83);
    Eye->SetEnableFirstPersonScale(true);
    Eye->SetFirstPersonScale(.60f);
    Grip=CreateDefaultSubobject<USceneComponent>(TEXT("Grip"));
    Grip->SetupAttachment(Eye);
    Hand=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Sleeve"));
    Lamp=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("Inspection"));
    Prop=CreateDefaultSubobject<UStaticMeshComponent>(TEXT("CarriedProp"));
    for (auto* ViewPart:{Hand.Get(),Lamp.Get(),Prop.Get()}) {
        ViewPart->SetupAttachment(Grip);
        ViewPart->SetFirstPersonPrimitiveType(EFirstPersonPrimitiveType::FirstPerson);
        ViewPart->SetOnlyOwnerSee(true);
        ViewPart->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        ViewPart->SetGenerateOverlapEvents(false);
        ViewPart->SetVisibility(false);
    }
    Hand->SetRelativeRotation(FRotator(0,90,0));
    Lamp->SetRelativeLocationAndRotation(FVector(3.6,0,-10.4),FRotator(0,-90,0));
    Beam=CreateDefaultSubobject<USpotLightComponent>(TEXT("Bulb"));
    Beam->SetupAttachment(Eye);
    Beam->SetMobility(EComponentMobility::Movable);
    Beam->SetIntensityUnits(ELightUnits::Lumens);
    Beam->SetIntensity(386);
    Beam->SetInnerConeAngle(8.3f);
    Beam->SetOuterConeAngle(25.5f);
    Beam->SetSourceRadius(1.6f);
    Beam->SetAttenuationRadius(1760);
    Beam->SetTemperature(4210);
    Beam->SetUseTemperature(true);
    Beam->SetCastShadows(true);
    Beam->SetCastVolumetricShadow(true);
    Beam->SetVolumetricScatteringIntensity(.82f);
    Beam->SetVisibility(false);
    // Faint spill outside the reflector's central spot. Share the lamp socket
    // and shadow caster so the beam cannot light a room through a wall.
    Penumbra=CreateDefaultSubobject<USpotLightComponent>(TEXT("ReflectorSpill"));
    Penumbra->SetupAttachment(Beam);
    Penumbra->SetMobility(EComponentMobility::Movable);
    Penumbra->SetIntensityUnits(ELightUnits::Lumens);
    Penumbra->SetIntensity(44.f);
    Penumbra->SetInnerConeAngle(24.f);
    Penumbra->SetOuterConeAngle(78.f);
    Penumbra->SetAttenuationRadius(1080);
    Penumbra->SetSourceRadius(3.f);
    Penumbra->SetTemperature(4080);
    Penumbra->SetUseTemperature(true);
    Penumbra->SetVolumetricScatteringIntensity(.23f);
    Penumbra->SetCastShadows(true);
    Penumbra->SetVisibility(false);
    // A small amount of light returns off the inside of the glass and the
    // cuff. Keep it below arm's length, including on non-Lumen hardware.
    GlassSpill=CreateDefaultSubobject<UPointLightComponent>(TEXT("LensReturn"));
    GlassSpill->SetupAttachment(Grip);
    GlassSpill->SetRelativeLocation(FVector(-12,-14,8));
    GlassSpill->SetMobility(EComponentMobility::Movable);
    GlassSpill->SetIntensityUnits(ELightUnits::Lumens);
    GlassSpill->SetIntensity(.36f);
    GlassSpill->SetAttenuationRadius(57);
    GlassSpill->SetUseTemperature(true);
    GlassSpill->SetTemperature(4650);
    GlassSpill->SetSourceRadius(5);
    GlassSpill->SetCastShadows(false);
    GlassSpill->SetVolumetricScatteringIntensity(0);
    GlassSpill->SetVisibility(false);
    // Each map owns one unbound grade. Camera overrides are only for focusing.
    bUseControllerRotationYaw=true;
    UCharacterMovementComponent* Move=GetCharacterMovement();
    Move->GetNavAgentPropertiesRef().bCanCrouch=true;
    Move->GravityScale=DAField::Gravity;
    Move->JumpZVelocity=DAField::Launch;
    Move->AirControl=.52f;
    Move->MaxWalkSpeedCrouched=158;
    Move->BrakingDecelerationWalking=2200;
}
void ADAOperator::SetupPlayerInputComponent(UInputComponent* Input) {
    Super::SetupPlayerInputComponent(Input);
    // At arm's length in the low brick arches, a full throw washes out wet fur.
    if (UGameplayStatics::GetCurrentLevelName(this)==TEXT("L034")) {
        Beam->SetIntensity(196.f);
        Penumbra->SetIntensity(28.f);
        GlassSpill->SetIntensity(.20f);
    }
    Hand->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Imported/Kit/Glove/Glove/StaticMeshes/Glove.Glove")));
    Lamp->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Imported/Kit/Inspection/Inspection/StaticMeshes/Inspection.Inspection")));
    Click=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Snap.Snap"));
    // A replicated suit can already have loaded Boots. The local surface
    // choice must still be made here, including after a room change.
    const FString Surface=UGameplayStatics::GetCurrentLevelName(this);
    const bool Soft=Surface==TEXT("L000") || Surface==TEXT("L004") || Surface==TEXT("L005");
    if(Soft) {
        TreadLeft=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/SandStep1.SandStep1"));
        TreadRight=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/SandStep2.SandStep2"));
        Heel=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/SandStep3.SandStep3"));
    } else {
        Footfall=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Boots.Boots"));
        TreadLeft=Footfall;
        TreadRight=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/OakStep2.OakStep2"));
        Heel=Footfall;
    }
    Input->BindAxis(TEXT("LookX"),this,&ADAOperator::Turn);
    Input->BindAxis(TEXT("LookY"),this,&ADAOperator::Look);
}
bool ADADesk::Driving() const {return Motorway && Motorway->Car.Seated();}
void ADAOperator::CalcCamera(float DeltaTime,FMinimalViewInfo& OutResult) {
    Super::CalcCamera(DeltaTime,OutResult);
    if(Capture.Style && TakeStarted) {TakeCamera(OutResult);return;}
    if(const auto* Desk=Cast<ADADesk>(Controller);Desk && !InCar && !Fallen) {
        OutResult.FOV=Desk->FieldPrefs.Lens(OutResult.FOV);
        OutResult.Rotation.Roll+=Peek*Desk->FieldPrefs.Roll;
    }
}
void ADAOperator::Turn(float Axis) {
    const auto* P=Cast<ADADesk>(Controller);
    if(!P || P->Writing || P->Screen!=ADADesk::Page::Play || !Axis)return;
    const float Rate=Axis*P->FieldPrefs.Rate(false,P->Driving(),P->Binoculars());
    if(P->Driving())P->Motorway->Look(Rate,0);
    else AddControllerYawInput(Rate);
}
void ADAOperator::Look(float Axis) {
    const auto* P=Cast<ADADesk>(Controller);
    if(!P || P->Writing || P->Screen!=ADADesk::Page::Play || !Axis)return;
    const float Rate=Axis*P->FieldPrefs.Rate(true,P->Driving(),P->Binoculars());
    if(P->Driving())P->Motorway->Look(0,Rate);
    else AddControllerPitchInput(Rate);
}
void ADAOperator::StopSole() {
    // Don't hard-cut a waveform mid-cycle when the next contact arrives.
    if(auto* Audio=SoleAudio.Get())Audio->FadeOut(.022f,0.f);
    SoleAudio.Reset();
}
void ADAOperator::PlaySole(USoundBase* Wave,float Volume,float Pitch) {
    StopSole();
#if WITH_EDITOR
    if(FParse::Param(FCommandLine::Get(),TEXT("DAFieldCheck")))
        UE_LOG(LogTemp,Display,TEXT("FieldCheck sole %s pitch=%.3f at %.3f"),*GetNameSafe(Wave),Pitch,GetWorld()->GetTimeSeconds());
#endif
    if(!Wave || !IsLocallyControlled() || !GetWorld()->AllowAudioPlayback())return;
    auto* Audio=UGameplayStatics::CreateSound2D(this,Wave,Volume,Pitch);
    if(!Audio)return;
    Audio->SetLowPassFilterEnabled(true);
    Audio->SetLowPassFilterFrequency(Heel==Footfall?4800.f:2100.f);
    Audio->FadeIn(.008f,1.f);
    SoleAudio=Audio;
}
void ADAOperator::OnJumped_Implementation() {
    Super::OnJumped_Implementation();
    StepDistance=0;
    if(const auto* P=Cast<ADADesk>(Controller);P && IsLocallyControlled() && !P->HasSurfaceSteps())
        PlaySole(RightFoot?TreadLeft.Get():TreadRight.Get(),.21f,.90f);
}
void ADAOperator::ServerLean_Implementation(int8 Side) {
    if(!Fallen && Side>=-1 && Side<=1)LeanIntent=Side;
}
FVector ADAOperator::LeanEye(float Amount,float* Applied) const {
    const FVector Center=GetActorLocation()+FVector(0,0,bIsCrouched?47:70);
    const FVector Offset=GetActorRightVector()*(36.*Amount)-FVector(0,0,7.*Amount*Amount);
    FHitResult Hit;
    const bool Block=Amount!=0 && GetWorld()->SweepSingleByChannel(Hit,Center,Center+Offset,FQuat::Identity,
        ECC_Visibility,FCollisionShape::MakeSphere(12),FCollisionQueryParams(NAME_None,false,this));
    const float Fraction=Block?Hit.Time:1.f;
    if(Applied)*Applied=Amount*Fraction;
    return Center+Offset*Fraction;
}
void ADAOperator::UpdateLean(float Dt) {
    if(IsLocallyControlled()) {
        const auto* P=Cast<ADADesk>(Controller);
        const bool Allowed=P && !Fallen && !InCar && P->Screen==ADADesk::Page::Play && !P->Caught() &&
            !P->Diving() && !P->RidingBus() && !P->Bridging() && !P->Binoculars() && !P->Tethered();
        const int8 Side=Allowed?int8(P->Held(TEXT("LeanRight")))-int8(P->Held(TEXT("LeanLeft"))):0;
        if(Side!=LeanIntent) {
            LeanIntent=Side;
            if(!HasAuthority())ServerLean(Side);
        }
    }
    if(InCar || Fallen || InSea()) {Peek=0;return;}
    LeanEye(DAField::LeanToward(Peek,LeanIntent,Dt),&Peek);
}
void ADAOperator::Tick(float Dt) {
    Super::Tick(Dt);
    if(Capture.Style) {TakeFrame(Dt);return;}
    UpdateLean(Dt);
    if(InCar)return;
    if(Suit)ShowCrew(Dt);
    if(GetNetMode()!=NM_Standalone && (!IsLocallyControlled() || Fallen))return;
    ADADesk* P=Cast<ADADesk>(Controller);
    if (!P || P->Screen!=ADADesk::Page::Play || P->Caught() || P->Driving()) return;
    auto* Movement=GetCharacterMovement();
    if (P->Diving()) {if(P->InCrew())P->DiveControls(Dt);P->PlaceDiveEye();Carry(Dt);return;}
    if (P->RidingBus() || P->Bridging()) {
        // Preserve free look and equipment when carried by a bus, ladder or handrail.
        StepDistance=0;
        LastStep=GetActorLocation();
        Eye->SetWorldLocation(P->Sighted()?P->StrandLens():P->ViewingCourt()?P->CourtOptics():
            LastStep+FVector(0,0,(bIsCrouched?47:70)-P->ViewDrop()));
        Carry(Dt);
        return;
    }
    const float Front=float(P->Held(TEXT("Forward")))-float(P->Held(TEXT("Back")));
    const float Side=float(P->Held(TEXT("Right")))-float(P->Held(TEXT("Left")));
    if (!P->Held(TEXT("Jump"))) StopJumping();
    HoldCrouch(P->Held(TEXT("Duck")));
    const bool Run=P->Held(TEXT("Run")) && (Front||Side) && !bIsCrouched && (P->Hunted() || (Stamina>0 && !P->ThinAir()));
    CastChecked<UDAStride>(Movement)->Sprint=Run;
    Movement->MaxWalkSpeed=P->Tethered()?85:(Run?537:298)*P->CoastPace();
    Movement->MaxWalkSpeedCrouched=P->Tethered()?85:158*P->CoastPace();
    AddMovementInput(GetActorForwardVector(),Front);
    AddMovementInput(GetActorRightVector(),Side);
    const bool Ground=Movement->IsMovingOnGround();
    Stamina=(P->Hunted() || P->Fed>0)?1.f:FMath::Clamp(Stamina+Dt*(Run&&Ground&&GetVelocity().Size2D()>320 ? -DACampaign::Drain(P->Difficulty) : .16f),0.f,1.f);
    // Intentional lean only. Neither velocity, breathing nor stamina changes the camera.
    Eye->SetWorldLocation(LeanEye(Peek));
    Carry(Dt);
    const FVector Here=GetActorLocation();
    const float Travel=FVector::Dist2D(LastStep,Here);
    LastStep=Here;
    if (!Ground || (!Front && !Side) || !DAField::ValidTravel(Travel,Dt,Movement->MaxWalkSpeed)) {
        if(StepDistance>0 && Ground)StopSole();
        StepDistance=0;
        return;
    }
    StepDistance+=Travel;
    const float Span=Run?138.f:104.f;
    if (StepDistance>=Span) {
        StepDistance=FMath::Fmod(StepDistance,Span);
        P->Footstep(Run);
        RightFoot=!RightFoot;
        if (!P->HasSurfaceSteps())
            PlaySole(RightFoot?TreadRight.Get():TreadLeft.Get(),bIsCrouched?.09f:Run?.39f:.24f,
                     (Run?1.00f:.91f)*(RightFoot?1.024f:.976f));
    }
}
bool ADAOperator::KitReady() const {
    return Hand->GetStaticMesh() && Lamp->GetStaticMesh() && Click && Beam->CastShadows && Penumbra->CastShadows;
}
bool ADAOperator::Lit() const {return Beam->IsVisible();}
void ADAOperator::AbsorbLight(bool Suppress) {
    if(UnlitZone==Suppress)return;
    UnlitZone=Suppress;
    RefreshGrip();
}
void ADAOperator::RefreshGrip() {
    Hand->SetVisibility(Wearing || Prop->IsVisible());
    Lamp->SetVisibility(Wearing);
    Beam->SetVisibility(Wearing && Switched && !UnlitZone);
    Penumbra->SetVisibility(Wearing && Switched && !UnlitZone);
    GlassSpill->SetVisibility(Wearing && Switched && !UnlitZone);
}
void ADAOperator::CollectTorch(bool On) {
    if (auto* P=Cast<ADADesk>(Controller)) {
        int I=P->Satchel.Find(DABag::Lamp);
        if(I<0)I=P->Satchel.Put(DABag::Lamp);
        if(I<0)return;
        P->Satchel.Equip(I);
    }
    Gesture=0;
    Prop->SetVisibility(false);
    OwnsLamp=Wearing=true;
    Switched=On;
    Raise=1;
    PrevAim=GetControlRotation();
    RefreshGrip();
    Carry(0);
}
void ADAOperator::ToggleTorch() {
    if (!Wearing) return;
    Switched=!Switched;
    PressDepth=1.f;
    RefreshGrip();
    if (Click) UGameplayStatics::PlaySound2D(this,Click,.42f,Switched?1.08f:.93f);
}
void ADAOperator::Holster() {
    if (!OwnsLamp) return;
    if (auto* P=Cast<ADADesk>(Controller)) {
        if(Wearing)P->Satchel.Hand=DABag::Quick;
        else P->Satchel.Equip(P->Satchel.Find(DABag::Lamp));
        P->SyncPack();
        return;
    }
    Wearing=!Wearing;
    Raise=1;
    PrevAim=GetControlRotation();
    RefreshGrip();
}
void ADAOperator::Carry(float Dt) {
    if (!Wearing && !Prop->IsVisible() && Gesture<=0)return;
    if(Gesture>0) {
        Gesture=FMath::Max(0.f,Gesture-Dt*(Tossing?2.8f:1.45f));
        if(Gesture==0) {
            if(auto* P=Cast<ADADesk>(Controller))P->SyncPack(false);
            return;
        }
    }
    const FRotator Current=GetControlRotation();
    const FRotator Change=(Current-PrevAim).GetNormalized();
    PrevAim=Current;
    Raise=FMath::Max(0.f,Raise-Dt*3.7f);
    PressDepth=FMath::Max(0.f,PressDepth-Dt*5);
    Sway*=FMath::Exp(-Dt*13.f);
    Sway.Y=FMath::Clamp(Sway.Y-.09*Change.Yaw,-1.45,1.45);
    Sway.Z=FMath::Clamp(Sway.Z-.074*Change.Pitch,-1.04,1.04);
    Sway.X=FMath::FInterpTo(Sway.X,-GetVelocity().Size2D()*.0028,Dt,9);
    const float Drop=FMath::SmoothStep(0.f,1.f,Raise);
    const float Press=FMath::Sin(PressDepth*PI);
    const float Lift=FMath::Square(FMath::Sin(Gesture*PI));
    const FVector Arc=Tossing?FVector(17,-4,10):FVector(-15,-9,9);
    const FVector Local=FVector(44.5-2.*FMath::Abs(Peek),21.8-6.5*Peek,-14.2-25*Drop-Press-1.8*FMath::Abs(Peek))+Sway+Lift*Arc;
    Grip->SetRelativeLocationAndRotation(Local,FRotator(2+Sway.Z-18*Drop+Lift*(Tossing?17:-33),
        -17+Sway.Y*1.25-9*Lift+3.5*Peek,4+5*Press+7.*Peek+Lift*(Tossing?13:22)));
    if(!Wearing)return;
    // Place the actual emitter on the camera side of nearby walls. The ray
    // starts at the eye so the cone cannot light the room behind a partition.
    const FVector Socket=Grip->GetRelativeTransform().TransformPosition({18,0,.2})*.60;
    const FVector Start=Eye->GetComponentLocation();
    const FVector End=Eye->GetComponentTransform().TransformPosition(Socket);
    FHitResult Hit;
    const bool Near=GetWorld()->SweepSingleByChannel(Hit,Start,End,FQuat::Identity,ECC_Visibility,
        FCollisionShape::MakeSphere(3.f),FCollisionQueryParams(NAME_None,false,this));
    const FVector Bulb=Socket*(Near?FMath::Max(0.f,Hit.Time-.05f):1.f);
    Beam->SetRelativeLocationAndRotation(Bulb,(FVector(445,Sway.Y*3,3+Sway.Z*3-190*Drop)-Bulb).Rotation());
}

AActor* ADAOperator::Aim() const {
    FHitResult Hit;
    const FVector From=Eye->GetComponentLocation();
    GetWorld()->LineTraceSingleByChannel(Hit,From,From+Eye->GetForwardVector()*246.f,
        ECC_Visibility,FCollisionQueryParams(NAME_None,true,this));
    if (const auto* P=Cast<ADADesk>(Controller))
        if (AActor* Gear=P->NearbyGear(From,Eye->GetForwardVector(),Hit))return Gear;
    return Hit.GetActor();
}
void ADADesk::SetupInputComponent() {
    Super::SetupInputComponent();
    InputComponent->BindKey(EKeys::LeftMouseButton,IE_Released,this,&ADADesk::PackRelease).bExecuteWhenPaused=true;
    InputComponent->BindKey(EKeys::AnyKey,IE_Pressed,this,&ADADesk::Press).bExecuteWhenPaused=true;
}
void ADADesk::BeginPlay() {
    Super::BeginPlay();
    if(InCrew() && !IsLocalController())return;
    // The guest controller can enter play before its pawn has replicated.
    // Start the entire local chapter together, including the pack and audio.
    if(GetNetMode()!=NM_Client)StartLocalChapter();
}
void ADADesk::StartLocalChapter() {
    if(ChapterReady)return;
    ChapterReady=true;
    const FString Map=UGameplayStatics::GetCurrentLevelName(this);
    if(Map==TEXT("L000"))DAExchange::OpenBays(GetWorld());
    PlayMeter=FDAPlayMeter::Begin(Map);
    ReadDesk(Map);
#if PLATFORM_WINDOWS && !WITH_EDITOR
    if ((Map==TEXT("NightShift") || ChapterIndex==0) && !InCrew() && !NoSave) {
        const FString Folder=FPaths::ConvertRelativePathToFull(FPlatformProcess::BaseDir(),TEXT("../../.."));
        const FString Entry=Folder/TEXT("检查更新.exe");
        if (IFileManager::Get().FileExists(*Entry) && IFileManager::Get().FileExists(*(Folder/TEXT("DeadAir.update"))))
            UpdateEntry=Entry;
    }
#endif
    bool Corrupt=false;
    for (const auto& D: Defaults()) {
        FString Saved;
        GConfig->GetString(Section,*D.Action.ToString(),Saved,GGameUserSettingsIni);
        FKey Key=Saved.IsEmpty()? D.Key : FKey(FName(*Saved));
        // Migrate new actions without discarding custom keys from older profiles.
        if(Saved.IsEmpty() && Keys.Contains(Key)) {
            for(const auto& Candidate:Defaults())if(!Keys.Contains(Candidate.Key)) {
                Key=Candidate.Key;
                break;
            }
        }
        Corrupt|=!Key.IsValid() || Key==EKeys::Escape || Keys.Contains(Key);
        Actions.Add(D.Action); Keys.Add(Key); Names.Add(D.Title);
    }
    if (Corrupt) for (int I=0;I<Keys.Num();++I) Keys[I]=Defaults()[I].Key;
    Bell=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Bell.Bell"));
    Relay=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Relay.Relay"));
#if WITH_EDITOR
    // An uncooked HDR can still be a placeholder on the first frame of
    // -game. UE 5.7's ambient pass requires a live sampler even before
    // other streaming textures are ready. Wait only for the map's cube.
    if (FApp::CanEverRender()) {
        for (TActorIterator<APostProcessVolume> It(GetWorld());It;++It)
            if (UTextureCube* Sky=It->Settings.AmbientCubemap) Sky->BlockOnAnyAsyncBuild();
    }
    FFilmMeasure::Configure();
    if (FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck")))
        GetWorldTimerManager().SetTimerForNextTick(this,&ADADesk::CheckStation);
    else if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck")))
        GetWorldTimerManager().SetTimerForNextTick(this,&ADADesk::CheckTransfer);
    else if (FParse::Param(FCommandLine::Get(),TEXT("DADeskCheck")))
        GetWorldTimerManager().SetTimerForNextTick(this,&ADADesk::CheckDesk);
#endif
#if WITH_EDITOR
    if (Map.StartsWith(TEXT("Review"))) {
        Portrait=true;
        Show(Page::Play);
        if (Map==TEXT("ReviewCave")) {
            if (auto* Operator=Cast<ADAOperator>(GetPawn())) Operator->CollectTorch(true);
            SetControlRotation(FRotator(-5,1,0));
        } else if (Map==TEXT("ReviewBath")) SetControlRotation(FRotator(-8,8,0));
        return;
    }
#endif
    if(Map==TEXT("NightShift")) {
        StartNight();
        Show(Page::Title);
#if WITH_EDITOR
        FString Pose;
        if(FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Pose))PoseDesk(Pose);
#endif
        if(auto* Shift=GetGameInstance<UDANightShift>()) {
            Shift->ClearRoom();
            Shift->Closing=false;
            if(!Shift->Message.IsEmpty()) {Show(Page::Room);Feedback=Shift->Message;Shift->Message.Reset();}
        }
        return;
    }
    InBay=Map==TEXT("L001");
    InPark=Map==TEXT("L035");
    InPower=Map==TEXT("L003");
    InStreet=Map==TEXT("L009");
    InFarm=Map==TEXT("L010");
    InTown=Map==TEXT("L094");
    InStage=Map==TEXT("L074");
    InHotel=Map==TEXT("L005");
    InTide=Map==TEXT("L054");
    InWard=Map==TEXT("L109");
    InCity=Map==TEXT("L011");
    InDrain=Map==TEXT("L034");
    InUtility=Map==TEXT("L002");
    InOffice=Map==TEXT("L004");
    InAirport=Map==TEXT("L036");
    InDesert=Map==TEXT("L046");
    InSummit=Map==TEXT("L093");
    InCourt=Map==TEXT("L188");
    InStrand=Map==TEXT("L048");
    InBeacon=Map==TEXT("L097");
    InDive=Map==TEXT("L007");
    InKarst=Map==TEXT("L008");
    InGrove=Map==TEXT("L023");
    InSpring=Map==TEXT("L027");
    InBath=Map==TEXT("L037");
    InArchive=Map==TEXT("L115");
    InEcho=Map==TEXT("L006");
    InAerie=Map==TEXT("L063");
    const FString Track=TEXT("Room")+Map.Mid(1);
    RoomTone=LoadObject<USoundBase>(nullptr,*FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),*Track,*Track));
    if (RoomTone) MusicBox=UGameplayStatics::SpawnSound2D(this,RoomTone,.38f);
    const AGameModeBase* Session=GetWorld()->GetAuthGameMode();
    OnRoad=Map==TEXT("L069");
    if (!InCrew() && Session && Satchel.Find(DABag::Lamp)>=0) {
        if (auto* Agent=Cast<ADAOperator>(GetPawn()))
            Agent->Switched=UGameplayStatics::HasOption(Session->OptionsString,TEXT("Lit"));
        for (TActorIterator<AActor> It(GetWorld());It;++It)
            if (It->ActorHasTag(TEXT("Torch"))) {It->SetActorHiddenInGame(true);It->SetActorEnableCollision(false);}
    }
    PopulatePack();
    if(InCrew())CrewBegin();
    if (InEcho) {Show(Page::Play);StartEcho();return;}
    if (InArchive) {Show(Page::Play);StartArchive();return;}
    if (InBath) {Show(Page::Play);StartBath();return;}
    if (InSpring) {Show(Page::Play);StartThermal();return;}
    if (InGrove) {Show(Page::Play);StartGrove();return;}
    if (InKarst) {Show(Page::Play);StartKarst();return;}
    if (InDive) {Show(Page::Play);StartDive();return;}
    if (InBeacon) {Show(Page::Play);StartBeacon();return;}
    if (InStrand) {Show(Page::Play);StartStrand();return;}
    if (InCourt) {Show(Page::Play);StartCourt();return;}
    if (InAerie) {Show(Page::Play);StartAerie();return;}
    if (InSummit) {Show(Page::Play);StartSummit();return;}
    if (InDesert) {Show(Page::Play);StartDesert();return;}
    if (InAirport) {Show(Page::Play);StartAirport();return;}
    if (InOffice) {Show(Page::Play);StartOffice();return;}
    if (InUtility) {Show(Page::Play);StartUtility();return;}
    if (InDrain) {Show(Page::Play);StartDrain();return;}
    if (InCity) {Show(Page::Play);StartCity();return;}
    if (InWard) {Show(Page::Play);StartWard();return;}
    if (InTide) {Show(Page::Play);StartTide();return;}
    if (InHotel) {Show(Page::Play);StartHotel();return;}
    if (InStage) {Show(Page::Play);StartStage();return;}
    if (InTown) {Show(Page::Play);StartTown();return;}
    if (InFarm) {Show(Page::Play);StartFarm();return;}
    if (OnRoad) {
        Show(Page::Play);
#if WITH_EDITOR
        FString Still;
        Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Still);
#endif
        if(GetPawn()) {
            Motorway=GetWorld()->SpawnActor<ADAHighway>();
            Motorway->BeginDrive(this);
        }
        return;
    }
    if (InPark) {
        Show(Page::Play);
        StartPark();
#if WITH_EDITOR
        FString Still;
        Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Still);
        if (Still==TEXT("Deck")) {
            GetPawn()->SetActorLocation(FVector(-1450,890,697));
            SetControlRotation(FRotator(-6,-11,0));
        } else if (Still==TEXT("Charge")) {
            GetPawn()->SetActorLocation(FVector(105,615,696));
            SetControlRotation(FRotator(-5,4,0));
            for (FDeckVehicle& V:Traffic)
                if (FMath::Abs(V.Body->GetActorLocation().Z-600)<10) {V.Motion.Sign=-1;V.Lights(true);}
        } else if (Still==TEXT("Roof")) SetControlRotation(FRotator(-7,-9,0));
        // Fixed eye heights on the fourth-storey approach, third-storey
        // winch, second-storey changeover and the ground-floor receipt lane.
        auto Landing=[&](double X,double Y,double Floor,double Yaw,double Pitch) {
            GetPawn()->SetActorLocation(FVector(X,Y,Floor+92.),false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        if(Still==TEXT("ParkRamp"))Landing(1748,138,900,-122,-9);
        if(Still==TEXT("WinchBay"))Landing(-1120,132,600,-142,-9);
        if(Still==TEXT("Changeover"))Landing(968,105,300,24,-7);
        if(Still==TEXT("BellReady") || Still==TEXT("BellPull") || Still==TEXT("BellClear")) {
            Landing(1182,562,5,-80,-15);
            if(Still!=TEXT("BellReady")) {
                UsePark(DAPark::Device::GroundCall);
                const int Steps=Still==TEXT("BellPull")?6:95;
                for(int I=0;I<Steps;++I) {
                    TickTraffic(.05f);
                    UpdateCall(.05f);
                }
            }
        }
        if(Still==TEXT("AxleWait") || Still==TEXT("AxlePass") || Still==TEXT("AxleGreen")) {
            Landing(590,885,5,-16,-9);
            Parking.Powered=true;
            Parking.Travel=DAPark::Route::Run;
            RenderGarage(true,DAPark::Event::None);
            UsePark(DAPark::Device::Pay);
            for(int I=0;I<30;++I)TickPark(1.f/30.f);
            if(Still!=TEXT("AxleWait")) {
                UsePark(DAPark::Device::GroundCall);
                for(int I=0;I<(Still==TEXT("AxlePass")?105:165);++I)TickPark(1.f/30.f);
            }
            Feedback.Reset();
        }
        if(Still==TEXT("PayGate") || Still==TEXT("GateDark")) {
            Landing(765,518,5,38,-6);
            Parking.Powered=true;
            Parking.Travel=DAPark::Route::Run;
            Parking.EntryTicket=Parking.EntryCircuit=true;
            if(Still==TEXT("GateDark"))Parking.Authorized=true;
            RenderGarage(true,DAPark::Event::None);
            UpdateParkLamps();
        }
#endif
        return;
    }
    if(HasAuthority())Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (HasAuthority() && (!Hunter || !Hunter->Prepare(GetPawn(),InBay,InPower,InStreet))) {
        UE_LOG(LogTemp,Error,TEXT("Missing pursuer, rig or navigation surface"));
    }
#if WITH_EDITOR
    FString Label;
    // Keep reference compositions identical while shaders finish. The live hunt
    // and collision probes never have DAStill set.
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Label);
    auto Energize=[&](){
        Power.Use(DAPower::Device::Diesel);
        Power.Use(DAPower::Branch(Power.Fault));
        Power.Tick(1.f,false);
    };
    if (Label==TEXT("Power")) {
        GetPawn()->SetActorLocation(FVector(1100,1880,94));
        SetControlRotation(FRotator(7,20,0));
    } else if (Label==TEXT("Gallery")) {
        GetPawn()->SetActorLocation(FVector(2329,678,404));
        SetControlRotation(FRotator(-4,12,0));
        Energize();
    } else if (Label==TEXT("Contacts") || Label==TEXT("OpenContacts")) {
        GetPawn()->SetActorLocation(FVector(3000,733,404));
        SetControlRotation(FRotator(-12,-73,0));
        Energize();
        if(Label==TEXT("OpenContacts")) {
            Power.Use(DAPower::Device::PhaseDial);
            Power.Tick(.58f,false);
        }
    } else if (Label==TEXT("TripBoard")) {
        GetPawn()->SetActorLocation(FVector(1330,1090,94));
        SetControlRotation(FRotator(-3,179,0));
        Power.Use(DAPower::Device::Diesel);
    } else if (Label==TEXT("ShortCircuit")) {
        GetPawn()->SetActorLocation(FVector(2230,3084,94));
        SetControlRotation(FRotator(11,0,0));
        Power.Use(DAPower::Device::Diesel);
    } else if (Label==TEXT("RunCrane")) {
        GetPawn()->SetActorLocation(FVector(1730,600,245));
        SetControlRotation(FRotator(14,19,0));
        Energize();
        Power.Use(DAPower::Device::CraneWest);
        Power.Tick(3.2f,false);
    } else if (Label==TEXT("Duct")) {
        GetPawn()->SetActorLocation(FVector(1965,3114,94));
        SetControlRotation(FRotator(-4,-6,0));
    } else if (Label==TEXT("Valve")) {
        GetPawn()->SetActorLocation(FVector(3030,3053,94));
        SetControlRotation(FRotator(-3,23,0));
    } else if(Label==TEXT("VentCold") || Label==TEXT("VentOpen") || Label==TEXT("VentLatch") ||
              Label==TEXT("OnTread") || Label==TEXT("VentRoad")) {
        GetPawn()->SetActorLocation(FVector(3044,2906,94));
        SetControlRotation(FRotator(-8,-12,0));
        Energize();
        Power.Use(DAPower::Device::Selector);
        Power.Use(DAPower::Device::Purge);
        Power.Tick(1.35f,false);
        if(Label!=TEXT("VentCold"))Power.Tick(Label==TEXT("VentOpen")?.79f:2.f,false,true);
        if(Label==TEXT("VentLatch"))Power.Tick(3.f,false);
        if(Label==TEXT("OnTread")) {
            GetPawn()->SetActorLocation(FVector(DAPower::TreadX,DAPower::TreadY,94));
            SetControlRotation(FRotator(-9,-33,0));
        }
        if(Label==TEXT("VentRoad")) {
            Power.Use(DAPower::Device::Tie);
            Power.Tick(2.8f,false);
        }
    } else if (Label==TEXT("Starter")) {
        SetControlRotation(FRotator(-7,4,0));
    } else if (Label==TEXT("Hound") && Hunter && Hunter->Ready()) {
        GetPawn()->SetActorLocation(FVector(1200,2200,93));
        SetControlRotation(FRotator(-13,-1,0));
        Hunter->Portrait(FVector(1640,2170,0),FRotator(0,166,0));
    }
    if (Label==TEXT("Torch")) {
        if (auto* Operator=Cast<ADAOperator>(GetPawn())) Operator->CollectTorch(true);
        SetControlRotation(FRotator(-6,0,0));
    }
    if ((Label==TEXT("Wire") || Label==TEXT("Keeper")) && Hunter && Hunter->Ready()) {
        const FVector Spot=InBay?FVector(2850,2040,0):FVector(1360,2620,0);
        const FVector View=InBay?FVector(2425,1940,92):FVector(892,2630,92);
        GetPawn()->SetActorLocation(View);
        SetControlRotation((Spot+FVector(0,0,115)-View-FVector(0,0,70)).Rotation());
        Hunter->Portrait(Spot,(View-Spot).GetSafeNormal2D().Rotation());
    }
#endif
    if (InStreet) {Show(Page::Play); StartStreet();return;}
    if (InPower) {
        Show(Page::Play);
        StartPower();
#if WITH_EDITOR
        if(Portrait)RenderPower(0,0);
#endif
        return;
    }
    if (InBay) {
        for (const TCHAR* Cue:{TEXT("Chain"),TEXT("Lift"),TEXT("Alarm"),TEXT("Stalker"),TEXT("Catch")}) {
            const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
            BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
        }
        for (TActorIterator<AActor> It(GetWorld());It;++It) {
            if (It->ActorHasTag(TEXT("Refuge"))) Refuges.Add(It->GetActorLocation());
            if (It->ActorHasTag(TEXT("Mains")) || It->ActorHasTag(TEXT("Tube")) || It->ActorHasTag(TEXT("Return"))) Mains.Add(*It);
            if (It->ActorHasTag(TEXT("BayCurtain"))) BayCurtain=*It;
            if (It->ActorHasTag(TEXT("BayPawl"))) BayPawl=*It;
            if (It->ActorHasTag(TEXT("BaySignal"))) BaySignal=*It;
            if (It->ActorHasTag(TEXT("Load")) || It->ActorHasTag(TEXT("BayCargo"))) {
                Carriage.Add(*It);
                Offsets.Add(It->GetActorLocation()-FVector(850,2100,0));
                if (auto* Light=It->FindComponentByClass<UPointLightComponent>()) {
                    BayBulb=Light;
                    WorkLumens=Light->Intensity;
                    WorkWarmth=Light->Temperature;
                } else if (auto* Shade=It->FindComponentByClass<UStaticMeshComponent>()) {
                    float Value;
                    if (auto* Mat=Shade->GetMaterial(0); Mat &&
                        Mat->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Ballast")),Value)) WorkGlass=Shade;
                }
            }
            if (It->ActorHasTag(TEXT("BayDoor"))) { Panel=*It; ClosedPosition=Panel->GetActorLocation(); }
        }
        RenderBay(0.f,false);
#if WITH_EDITOR
        // Reproducible eye heights. The ramp rises 20 cm for every metre east.
        auto Walkway=[&](FVector At,float Pitch,float Yaw) {
            GetPawn()->SetActorLocation(At,false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        if(Label==TEXT("BaySwitch"))Walkway({1182,2073,92},7,-29);
        if(Label==TEXT("BaySpur"))Walkway({2419,882,92},5,2);
        if(Label==TEXT("BayCalling") || Label==TEXT("BayBeam")) {
            Walkway({1950,2690,93},11.6,-90);
            Bay.Powered=Bay.Dispatched=Bay.Spur=true;
            Bay.TravelCm=DABay::State::Fork;
            Bay.Clock=10.f;
            const bool Beam=Label==TEXT("BayBeam");
            if(auto* Operator=Cast<ADAOperator>(GetPawn()))Operator->CollectTorch(Beam);
            Bay.Work=Beam?DABay::Lamp::Lit:DABay::Lamp::Calling;
            RenderBay(.01f,true);
        }
        if(Label==TEXT("BayFailure")) {
            Walkway({2120,2280,92},6,-4);
            Bay.Powered=Bay.Dispatched=Bay.Fault=true;
            Bay.TravelCm=DABay::State::FaultAt;
            Bay.Clock=DABay::State::DarkAt+1;
            RenderBay(.01f,true);
        }
        if(Label==TEXT("BayBrake")) {
            Walkway({4580,2805,332},-7,-88);
            Bay.Powered=Bay.Dispatched=Bay.Repaired=true;
            Bay.TravelCm=Bay.Dock()-24;
            RenderBay(.01f,true);
        }
        if(Label==TEXT("BayDock"))Walkway({4098,2226,92},3,-4);
#endif
        Show(Page::Play);
        Say(TEXT("Level 1   宜居区    /    卷闸没电。黄灯旁有台发电机。"),6.f);
        return;
    }
    Line.East=HasAuthority() && FMath::RandBool();
    Rewind=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/DeckTape.DeckTape"));
    CacheExchange();
    Show(Page::Play);
#if WITH_EDITOR
    FString Shot;
    if (NoSave && (FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck")) || FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck")))) Show(Page::Play);
    else if (FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot)) PoseDesk(Shot);
#endif
}
void ADADesk::Assign(int32 Index,FKey Key) {
    Keys[Index]=Key;
    GConfig->SetString(Section,*Actions[Index].ToString(),*Key.GetFName().ToString(),GGameUserSettingsIni);
}
FKey ADADesk::Binding(FName Action) const {
    int32 I=Actions.IndexOfByKey(Action);
    return Keys.IsValidIndex(I)?Keys[I]:EKeys::Invalid;
}
bool ADADesk::Held(FName Action) const { return !Writing && IsInputKeyDown(Binding(Action)); }
void ADADesk::Say(const FString& Message,float Duration) {
    Feedback=Message;
    Until=GetWorld()->GetTimeSeconds()+Duration;
}
void ADADesk::Use(AActor* Target) {
    if (Caught() && !InCrew()) return;
    if (!InCrew() && Target && PickUp(Target))return;
    if (Target && Target->ActorHasTag(TEXT("ShiftPlayer"))) {PlayNote(Target);return;}
    if (InBeacon && CapeHeld()) {UseBeacon(nullptr);return;}
    if (Motorway) {
        if (Motorway->IsExit(Target) &&
            Motorway->Car.Finish(Motorway->Car.Station)==DAMotor::Event::Done) TravelTo(TEXT("/Game/Generated/L009"));
        return;
    }
    if (InEcho) {UseEcho(Target);return;}
    if (InArchive) {UseArchive(Target);return;}
    if (InBath) {UseBath(Target);return;}
    if (InSpring) {UseThermal(Target);return;}
    if (InGrove) {UseGrove(Target);return;}
    if (InKarst) {UseKarst(Target);return;}
    if (InDive) {UseDive(Target);return;}
    if (InBeacon) {UseBeacon(Target);return;}
    if (InStrand) {UseStrand(Target);return;}
    if (InCourt) {UseCourt(Target);return;}
    if (InAerie) {UseAerie(Target);return;}
    if (InSummit) {UseSummit(Target);return;}
    if (InDesert) {UseDesert(Target);return;}
    if (InAirport) {UseAirport(Target);return;}
    if (InOffice) {UseOffice(Target);return;}
    if (InUtility) {UseUtility(Target);return;}
    if (InDrain) {UseDrain(Target);return;}
    if (InCity) {UseCity(Target);return;}
    if (InWard) {UseWard(Target);return;}
    if (InTide) {UseTide(Target);return;}
    if (InHotel) {UseHotel(Target);return;}
    if (InStage) {UseStage(Target);return;}
    if (InTown) {UseTown(Target);return;}
    if (InFarm) {UseFarm(Target);return;}
    if (InStreet) {UseStreet(Target);return;}
    if (InPower) {UsePower(Target); return;}
    if (InPark) {
        const auto D=ParkDevice(Target);
        if (D==DAPark::Device::None) return;
        const auto Event=UsePark(D);
        if (Event==DAPark::Event::Battery) {
            Target->SetActorEnableCollision(false);
            Target->SetActorHiddenInGame(true);
        }
        if (Event!=DAPark::Event::None && Relay) UGameplayStatics::PlaySound2D(this,Relay,.41f);
        ParkEvent(Event);
        return;
    }
    if (InBay) {
        const auto D=BayDevice(Target);
        if (D!=DABay::Device::None) {
            if (Relay) UGameplayStatics::PlaySound2D(this,Relay,.48f);
            BayEvent(Bay.Use(D));
            if (!InCrew() && Hunter && !InAmber(GetPawn()->GetActorLocation())) Hunter->Hear(GetPawn()->GetActorLocation()-FVector(0,0,90),950);
        }
        return;
    }
    using DAPatch::Event;
    const Device D=Identify(Target);
    if (D==Device::None) return;
    if (Relay) UGameplayStatics::PlaySound2D(this,Relay,.55f);
    if (!InCrew() && Hunter) Hunter->Hear(GetPawn()->GetActorLocation()-FVector(0,0,90),1150);
    const auto Result=Line.Use(D);
    switch (Result) {
    case Event::PickUp:
        Ring(NAME_None); Say(TEXT("“别挂。先把录音机旁边那排灯关了。”")); break;
    case Event::Busy:
        if(D==Device::Recorder)Say(TEXT("带子转到头了。"));
        else Say(!Line.Heard?(Line.Quiet?TEXT("“灯灭了。听听录音机里有什么。”"):TEXT("“先关掉录音机旁边那排灯。”")):
            Line.Quiet?TEXT("“还记得响了几声吗？先把闸合上。”"):TEXT("“分机上面的灯，跟刚才的铃声一样多。”"),5.f);
        break;
    case Event::MainsOn:
    case Event::MainsOff:
        ApplyExchangePower();
        Say(Line.Quiet ? TEXT("灯灭了。录音机还在转。") :
            Line.CanCallBack()?TEXT("分机通了。录音机还能回拨入口那部电话。"):TEXT("分机通电了。")); break;
    case Event::MotorMasked: Say(TEXT("镇流器太响了。听不清。")); break;
    case Event::PlayBack:
        Say(TEXT("“数一下铃声。分机头顶有几盏灯，就响几声。”"),4.f);
        StartExchangeCue(Line.Sound(Result));break;
    case Event::CallBack:
        StartExchangeCue(Line.Sound(Result));
        Say(TEXT("入口的电话响了。别出声，听它往哪边走。"),3.6f);break;
    case Event::Spent: Say(TEXT("回拨键卡住了。"));break;
    case Event::WrongNumber: Say(TEXT("空号。"));break;
    case Event::Connected:
        if(Line.Open)Say(TEXT("墙纸掀开了，冷风从里面吹出来。"));
        else {Say(TEXT("“听见了吗？墙后面也有一部。”"),4.f);Ring(TEXT("Seam"));}
        break;
    case Event::Reveal: Say(TEXT("墙纸后面透进了冷风。")); Ring(NAME_None);break;
    case Event::OpenLine:
        Say(!Line.Answered?TEXT("远处的电话还在响。"): Line.Heard && Line.Quiet?
            TEXT("分机没电，回去合闸。"):TEXT("没接通。")); break;
    case Event::Complete: TravelTo(TEXT("/Game/Generated/L001"));break;
    default:break;
    }
}
void ADADesk::TravelTo(const TCHAR* Path) {
    if(InCrew()){if(HasAuthority())ShiftTo(Path);return;}
    FString Options;
    if (const auto* Agent=Cast<ADAOperator>(GetPawn());Agent && Agent->Carrying()) {
        Options=TEXT("Torch");
        if (Agent->LampSwitchOn()) Options+=TEXT("?Lit");
        if (!Agent->Equipped()) Options+=TEXT("?Packed");
    }
    if(InArchive && Records.Copied) {
        if(!Options.IsEmpty())Options+=TEXT("?");
        Options+=Records.Original<0?TEXT("MasterLeft"):TEXT("MasterRight");
    }
    if(!Options.IsEmpty())Options+=TEXT("?");
    Options+=DATape::PackOption(Satchel);
    if (Story) Options=Options.IsEmpty()?FString(TEXT("OnTape")):TEXT("OnTape?")+Options;
    UGameplayStatics::OpenLevel(this,Path,true,Options);
}
void ADADesk::EndPlay(const EEndPlayReason::Type Reason) {
    RestoreMistDistance();
    ClearCornerLight();
    CloseName();
    if (UpdateWindow.IsValid())FPlatformProcess::CloseProc(UpdateWindow);
    if(!ExchangeStations.IsEmpty())StopExchangeCue();
    if(Screen==Page::Options)Picture.Close(false);
    RadioStop(true);
    if(PlayMeter) {
        PlayMeter->Cut(Reason==EEndPlayReason::LevelTransition?TEXT("travel"):TEXT("exit"));
        PlayMeter.Reset();
    }
    Super::EndPlay(Reason);
}
void ADADesk::PlayerTick(float Dt) {
    Super::PlayerTick(Dt);
    if(!IsLocalController() || Departing)return;
    if(UpdateWindow.IsValid() && PollUpdateWindow())return;
    // UE allows PlayerController ticks before BeginPlay. On a late join the
    // pawn and even a reply can precede the map's cast, levers and pack.
    // Keep engine input/network ticks, but never interpret that reply as L000.
    if(!HasActorBegunPlay()) {
#if WITH_EDITOR
        if(GetPawn() && !Introduced && FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe")))
            UE_LOG(LogTemp,Display,TEXT("CrewCheck waiting for chapter setup before handshake"));
#endif
        return;
    }
    if(!ChapterReady) {
        // Let Super handle ClientRestart and possession while we wait. Both
        // can precede or follow BeginPlay. No handshake until setup is done.
        if(!IsValid(Cast<ADAOperator>(GetPawn())))return;
        StartLocalChapter();
#if WITH_EDITOR
        if(FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe")))
            UE_LOG(LogTemp,Display,TEXT("CrewCheck operator ready %s PASS"),*UGameplayStatics::GetCurrentLevelName(this));
#endif
    }
#if WITH_EDITOR
    if(FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe")))CrewProbe(Dt);
    if(ChapterIndex==0 && !InCrew() && (FParse::Param(FCommandLine::Get(),TEXT("DAFieldCheck")) || FParse::Param(FCommandLine::Get(),TEXT("DACatchCheck")))) {
        CheckField(Dt);
        return;
    }
#endif
    RadioTick();
    if(!HallLamps.IsEmpty())TickCornerLight(Dt);
    if(PlayMeter)PlayMeter->Tick(*this);
    if(InCrew()) {CrewTick(Dt);return;}
    // A pending driver may fail one tick before UE browses back to L000.
    // Leave the message for that new controller to consume on BeginPlay.
    if(auto* Shift=GetGameInstance<UDANightShift>(); Shift && !Shift->Message.IsEmpty() && !InRoom()) {
        Show(Page::Room);Feedback=Shift->Message;
    }
    if(NightSet)TickNight(Dt);
    if (Screen!=Page::Play) return;
    TickGear(Dt);
    // Every chapter returns independently below. Expire short field notes first.
    if (!Feedback.IsEmpty() && GetWorld()->GetTimeSeconds()>=Until) Feedback.Reset();
    if (Caught()) {
        if (GetWorld()->GetTimeSeconds()>=RetryAt) {
            if(auto* Victim=Cast<ADAOperator>(GetPawn()))Victim->ResetContact();
            if (Motorway) {
                Motorway->Restore();
            } else if (InFarm) TravelTo(TEXT("/Game/Generated/L010"));
            else if (InArchive) ResetArchive();
            else if (InBath) ResetBath();
            else if (InSpring) ResetThermal();
            else if (InGrove) ResetGrove();
            else if (InKarst) ResetKarst();
            else if (InDive) ResetDive();
            else if (InBeacon) ResetBeacon();
            else if (InTown) ResumeTown();
            else if (InStage) ResetShow();
            else if (InHotel) ResetHotel();
            else if (InTide) ResetTide();
            else if (InWard) ResetWard();
            else if (InCity) ResetCity();
            else if (InSummit) ResetSummit();
            else if (InDesert) ResetDesert();
            else if (InOffice) ResetOffice();
            else if (InUtility) ResetUtility();
            else if (InDrain) ResetDrain();
            else if(Story && Arrivals.Known(ChapterIndex))LoadReel(ChapterIndex);
            else UGameplayStatics::OpenLevel(this,FName(*UGameplayStatics::GetCurrentLevelName(this)),true,TEXT("Retry"));
        }
        return;
    }
#if WITH_EDITOR
    if (Portrait) {
        if (RideSampleStep>0.f) {
            if (Motorway) {
                Motorway->SampleRain(RideSamples,FFilmMeasure::Count());
            } else if (InStrand) {
                SailSample(FFilmMeasure::Count());
            } else if (InBath) {
                WalkBathSample(FFilmMeasure::Count());
            } else if (InAirport) {
                TickAirport(RideSampleStep);
            } else if (InUtility) {
                TickUtility(RideSampleStep);
                FollowTrolley();
            } else {
                if (City.BesideLight() && !City.Requested) Press(Binding(TEXT("Use")));
                TickCity(RideSampleStep);
            }
            RideSampleStep=0.f;
            ++RideSamples;
        }
        Feedback.Reset();
        return;
    }
#endif
    if (InEcho) {TickEcho(Dt);return;}
    if (InArchive) {TickArchive(Dt);return;}
    if (InBath) {TickBath(Dt);return;}
    if (InSpring) {TickThermal(Dt);return;}
    if (InGrove) {TickGrove(Dt);return;}
    if (InKarst) {TickKarst(Dt);return;}
    if (InDive) {TickDive(Dt);return;}
    if (InBeacon) {TickBeacon(Dt);return;}
    if (InStrand) {TickStrand(Dt);return;}
    if (InCourt) {TickCourt(Dt);return;}
    if (InAerie) {TickAerie(Dt);return;}
    if (InSummit) {TickSummit(Dt);return;}
    if (InDesert) {TickDesert(Dt);return;}
    if (InAirport) {TickAirport(Dt);return;}
    if (InOffice) {TickOffice(Dt);return;}
    if (InUtility) {TickUtility(Dt);return;}
    if (InDrain) {TickDrain(Dt);return;}
    if (InCity) {TickCity(Dt);return;}
    if (InWard) {TickWard(Dt);return;}
    if (InTide) {TickTide(Dt);return;}
    if (InHotel) {TickHotel(Dt);return;}
    if (InStage) {TickStage(Dt);return;}
    if (InTown) {TickTown(Dt);return;}
    if (InFarm) {TickFarm(Dt);return;}
    if (InStreet) {TickStreet(Dt);if (Screen==Page::Play) TickHunt(Dt);return;}
    if (Motorway) {Motorway->TickDrive(Dt); return;}
    if (InPark) {TickPark(Dt);return;}
    if (InPower) {TickPower(Dt);TickHunt(Dt);return;}
    if (InBay) TickBay(Dt);
    TickHunt(Dt);
    if (InBay || Caught()) return;
    ApplyPanel(Dt);
}

bool ADADesk::Hunted() const {
    if(InDive)return InCrew()?(FinFocus || JawFocus):(Dive.Track>0. || Dive.Gleam>0.);
    if(InCourt)return PaneVisitor.Alarm;
    if(InBeacon && InCrew())return ChasedAtCape;
    if(InCrew() && !IsLocalController()) {
        auto* Host=FloorDesk();
        return Host && Host!=this && Host->Hunted();
    }
    if (InGrove) return InCrew()?GroveFear:SnowDog.Pursuit;
    if (InKarst) return InCrew()?WingFocus:Karst.Hunting();
    if (InBeacon) return Ghouls.ContainsByPredicate([](const FCastaway& S){return S.Pursuit && !S.Bait;});
    if (InUtility && SecondSmile && SecondSmile->Pursuing()) return true;
    if (InDrain && Drain.Teeth.Warning()) return true;
    if (InSummit) return Rescue.HoundAwake() && SnowDog.Pursuit;
    if (InDesert) return Spirits.ContainsByPredicate([](const FSpirit& S){return S.Pursuit;});
    if (InHotel) return Brood.Hunting();
    if (InTown) return Doll.Chase || Guard.Chase;
    if (InFarm) return Burrow.Mode==DAHarvest::Threat::Following || Burrow.Mode==DAHarvest::Threat::Strike;
    if (InPark) return Traffic.ContainsByPredicate([](const FDeckVehicle& V) {return V.Motion.Active();});
    return Hunter && Hunter->Pursuing();
}
bool ADADesk::InAmber(FVector Here,const APawn* Visitor) const {
    if (!InBay) return false;
    if(!Visitor)Visitor=GetPawn();
    auto Reaches=[&](FVector Light, float Range) {
        return FVector::DistSquared2D(Here,Light)<=Range*Range && FMath::Abs(Here.Z-Light.Z)<245 &&
            !GetWorld()->LineTraceTestByChannel(Here,Light,ECC_Visibility,FCollisionQueryParams(NAME_None,false,Visitor));
    };
    for (const FVector& Lamp:Refuges) {
        // End below the solid fixture, not inside the bulb.
        if (Reaches(Lamp,205)) return true;
    }
    return UnderCarriage(Here,Visitor);
}
void ADAOperator::HoldCrouch(bool Down) {
    // After a failed stand-up under a low ceiling the capsule is still
    // crouched, but ACharacter::Crouch() ignores a second press in that pose.
    if(!Down)UnCrouch();
    else if(bIsCrouched)GetCharacterMovement()->bWantsToCrouch=true;
    else Crouch();
}
void ADAOperator::Landed(const FHitResult& Hit) {
    Super::Landed(Hit);
    LastStep=GetActorLocation();
    StepDistance=0;
    if (auto* Desk=Cast<ADADesk>(Controller);Desk && GetVelocity().Z<-345.) {
        Desk->Footstep(false,true);
        if(IsLocallyControlled() && !Desk->HasSurfaceSteps() && !Desk->Caught() && !Fallen)
            PlaySole(Heel,FMath::Clamp(float(-GetVelocity().Z/1150.),.32f,.68f),.77f);
    }
}
void ADADesk::LowerFootstep(ADAOperator* Agent,bool Running,bool Landing) {
    if(!Hunter)return;
    if (InWard) {
        if (Landing || Running) Hunter->Provoke(Agent->GetActorLocation()-FVector(0,0,90),Landing?2240.f:1390.f);
        return;
    }
    if (InTide) {
        if (!Tide.Docked() || (Agent->bIsCrouched && !Landing)) return;
        const FVector Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const bool Pier=Feet.X>200 && Feet.X<1000 && FMath::Abs(Feet.Y-Feet.X)<144 &&
            FMath::Abs(Feet.Z+960+(Feet.X+Feet.Y-400)*.3)<52;
        Hunter->Hear(Feet,Landing?3330.f:Pier?(Running?3940.f:1480.f):Running?2070.f:320.f);
        return;
    }
}
void ADADesk::Footstep(bool Running,bool Landing) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    // The remote pawn's landing reaches the server before the local audio
    // filter below. Do not trust a client-supplied step or play it twice.
    if(InCrew() && InEcho && Agent && Landing && HasAuthority() && !Agent->Fallen)
        if(auto* Lead=FloorDesk())Lead->EchoImpact(Agent);
    if(InCrew() && (InSummit || InAerie || InCourt || InStrand || InBeacon || InKarst || InGrove || InSpring || InBath || InArchive || InEcho) && (!Agent || !Agent->IsLocallyControlled()))return;
    if(InCrew() && !InSummit && !InAerie && !InCourt && !InStrand && !InBeacon && !InKarst && !InGrove && !InSpring && !InBath && !InArchive && !InEcho) {
        auto* Lead=FloorDesk();
        if(Lead && Lead->InDesert && Agent && !Agent->Fallen) {
            if(Agent->IsLocallyControlled() || Landing) {
                const FName Tread[]={TEXT("SandStep1"),TEXT("SandStep2"),TEXT("SandStep3")};
                Lead->BaySound(Tread[Landing?2:FootOnSand],Agent->GetActorLocation()-FVector(0,0,85),Landing?.78f:Running?.51f:.32f);
                if(!Landing)FootOnSand=1-FootOnSand;
            }
            return;
        }
        if(!HasAuthority() || !Lead || !Agent || Agent->Fallen)return;
        if(Lead->InCity)return;
        if(Lead->InUtility || Lead->InOffice) {
            if(Running || Landing) {
                const auto Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
                if(Lead->InOffice) {
                    if(Lead->Hunter)Lead->Hunter->Hear(Feet,Landing?2010.f:1370.f);
                } else for(auto* Smile:{Lead->Hunter.Get(),Lead->SecondSmile.Get()})
                    if(Smile)Smile->Hear(Feet,Landing?1870.f:1310.f);
            }
            return;
        }
        if(Lead->InDrain){Lead->DrainStep(Agent,Running,Landing);return;}
        if(Lead->InWard || Lead->InTide) {
            Lead->LowerFootstep(Agent,Running,Landing);
            return;
        }
        if(Lead->InStage) {
            if(Lead->Hunter && Lead->Stage.Heard(Running,false,Landing))
                Lead->Hunter->Hear(Agent->GetActorLocation()-FVector(0,0,89),Landing?2330.f:2100.f);
            return;
        }
        if(Lead->InHotel) {
            if(Lead->Hotel.Down() && (Running || Landing) && Agent->GetActorLocation().X>6360)
                FootAlarm=FMath::Max(FootAlarm,Landing?2.3:1.2);
            return;
        }
        if(!Agent->bIsCrouched && Lead->Hunter) {
            const auto Here=Agent->GetActorLocation();
            if(Lead->InStreet && Lead->StreetSplash(Here,Running || Landing))return;
            if(!Lead->InAmber(Here,Agent))Lead->Hunter->Hear(Here-FVector(0,0,90),
                Landing?1340.f:Running?(Lead->InBay?1320.f:1830.f):(Lead->InBay?245.f:365.f));
        }
        return;
    }
    if (InEcho && Agent) {EchoStep(Running,Landing);return;}
    if (InArchive && Agent && !Caught()) {
        if(!Bridging())BaySound(TEXT("Boots"),Agent->GetActorLocation()-FVector(0,0,74),Landing?.71f:Running?.39f:.22f);
        return;
    }
    if (InBath && Agent && !Caught()) {
        if(Bridging())return;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const float Gain=float(DABath::Hush(Feet.X*.01,Feet.Y*.01));
        const bool Wet=Pool.Depth(Feet.X*.01,Feet.Z*.01)>.018;
        if(Wet)DisturbBath(Agent,Running,Landing);
        BaySound(Wet?TEXT("Puddle"):TEXT("Boots"),Feet,Gain*(Landing?.76f:Running?.49f:.24f));
        return;
    }
    if (InSpring && Agent && !Caught()) {
        if(Bridging())return;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,Agent->bIsCrouched?40:90);
        BaySound(Feet.Z<568.?TEXT("Puddle"):TEXT("Boots"),Feet,Landing?.71f:Running?.5f:.28f);
        return;
    }
    if (InGrove && Agent && !Caught()) {
        if(Bridging())return;
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,89);
        const auto Cue=Feet.Z< -32.?TEXT("Puddle"):FMath::Abs(Feet.Y)>2200 && Feet.X<5300?
            (FootOnSand?TEXT("OakStep1"):TEXT("OakStep2")):Feet.Z>1750.?TEXT("Boots"):(FootOnSand?TEXT("Frond1"):TEXT("Frond3"));
        FootOnSand=!FootOnSand;
        BaySound(Cue,Feet,Landing?.63f:Running?.48f:.27f);
        return;
    }
    if (InKarst && Agent && !Caught() && !Bridging()) {
        const FVector P=Agent->GetActorLocation();
        const bool Boards=Karst.OnBoards(P.X*.01,P.Y*.01);
        const FName Clip=Boards?(FootOnSand?TEXT("OakStep1"):TEXT("OakStep2")):
            Karst.Tar>0.?TEXT("Puddle"):(FootOnSand?TEXT("Dirt"):TEXT("Boots"));
        FootOnSand=!FootOnSand;
        BaySound(Clip,P-FVector(0,0,85),Landing?.68f:Running?.49f:.28f);
        if (Boards && (Running || Landing))Clack=Karst.Time+.72;
        return;
    }
    if ((InStrand || InBeacon) && Agent && !Caught()) {
        if(Bridging())return;
        const auto Here=Agent->GetActorLocation();
        const FVector Feet=Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const bool Wood=InBeacon?Feet.X<-6260.:(FMath::Abs(Feet.X)<900 && FMath::Abs(Feet.Y+2400)<150 && Feet.Z>730) ||
            (FMath::Abs(Feet.X-7900)<280 && Feet.Y>-565 && Feet.Y<550) ||
            (FMath::Abs(Feet.X+9200)<745 && FMath::Abs(Feet.Y+3000)<580) ||
            (FMath::Abs(Feet.X-6800)<745 && FMath::Abs(Feet.Y+2700)<580);
        const bool Soaked=!Wood && Feet.Z<(InBeacon?12.:Strand.Level()*100.+9.);
        const auto Cue=Soaked?TEXT("Puddle"):Wood?(FootOnSand?TEXT("OakStep1"):TEXT("OakStep2")):
            Landing?TEXT("SandStep3"):FootOnSand?TEXT("SandStep1"):TEXT("SandStep2");
        FootOnSand=1-FootOnSand;
        BaySound(Cue,Feet,(Landing?.79f:Running?.55f:.33f)*(Soaked?.61f:1.f));
        return;
    }
    if (InCourt && Agent && !Caught()) {
        const FVector Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        // Runoff gathers along the four grates. Only a planted step or
        // landing near a grate gets a splash, never an airborne loop.
        if (Feet.Z<18 && FMath::Abs(FMath::Abs(Feet.Y)-1920.)<55. && FMath::Abs(Feet.X)<1965.)
            BaySound(TEXT("Puddle"),Feet,Landing?.51f:Running?.31f:.16f);
        return;
    }
    if (InAerie && Agent && !Caught()) {
        if (Bridging())return;
        BaySound(FootOnSand?TEXT("OakStep2"):TEXT("OakStep1"),Agent->GetActorLocation()-FVector(0,0,80),
                 Landing?.79f:Agent->bIsCrouched?.14f:Running?.54f:.33f);
        FootOnSand=1-FootOnSand;
        return;
    }
    if (InSummit && Agent && !Caught()) {
        const auto Here=Climber();
        const bool Boards=DASummit::OnBridge(Here.Feet) || Here.Feet.X>222.;
        const bool Ice=DASummit::InIce(Here.Feet);
        const FName Snow[]={TEXT("SnowStep1"),TEXT("SnowStep2"),TEXT("SnowStep3")};
        const FName Glass[]={TEXT("IceStep1"),TEXT("IceStep2"),TEXT("IceStep3")};
        const int32 Index=Landing?2:FootOnSand;
        BaySound(Boards?FName(TEXT("Boots")):Ice?Glass[Index]:Snow[Index],Agent->GetActorLocation()-FVector(0,0,82),
                 Landing?.68f:Running?.50f:.32f);
        if (!Landing)FootOnSand=1-FootOnSand;
        return;
    }
    if (InDesert && Agent && !Caught()) {
        const FName Tread[]={TEXT("SandStep1"),TEXT("SandStep2"),TEXT("SandStep3")};
        const auto Feet=Agent->GetActorLocation()-FVector(0,0,85);
        const FName Id=Tread[Landing?2:FootOnSand];
        if (!Landing)FootOnSand=1-FootOnSand;
        BaySound(Id,Feet,Landing?.78f:Running?.51f:.32f);
        return;
    }
    if (InHotel && Agent && !Caught() && Hotel.Down() && (Running || Landing) && Agent->GetActorLocation().X>6360) {
        Hotel.Alarm=FMath::Max(Hotel.Alarm,Landing?2.3:1.2);
        return;
    }
    if (InOffice && Agent && !Caught()) {
        if (Hunter && (Running || Landing))
            Hunter->Hear(Agent->GetActorLocation()-FVector(0,0,90),Landing?2010.f:1370.f);
        return;
    }
    if (InUtility && Agent && !Caught()) {
        const FVector Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        if (Running || Landing) for (auto* Smile:{Hunter.Get(),SecondSmile.Get()})
            if (Smile) Smile->Hear(Feet,Landing?1870.f:1310.f);
        return;
    }
    if (InDrain && Agent && !Caught()) {
        DrainStep(Agent,Running,Landing);
        return;
    }
    if (InCity || !Agent || !Hunter || Caught()) return;
    if (InWard || InTide) {LowerFootstep(Agent,Running,Landing);return;}
    if (InStage) {
        if (Stage.Heard(Running,false,Landing))
            Hunter->Hear(Agent->GetActorLocation()-FVector(0,0,89),Landing?2330.f:2100.f);
        return;
    }
    if (Landing || Agent->bIsCrouched) return;
    const FVector Here=Agent->GetActorLocation();
    if (InAmber(Here) || (InStreet && StreetSplash(Here,Running))) return;
    Hunter->Hear(Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()),
        Running ? (InBay?1320.f:1830.f) : (InBay?245.f:365.f));
}
void ADADesk::TickHunt(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Hunter || !Agent || Caught()) return;
    const FVector Here=Agent->GetActorLocation();
    const FVector Feet=Here-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    FPrey Visitor{Feet,Agent->Eye->GetComponentLocation(),InAmber(Here),InStreet?StreetDark(Here):InBay && Bay.Dark(),
                        Agent->Eye->GetForwardVector(),Agent->Lit()};
    Visitor.Seated=InStage && QuietSeat.Joined;
    const bool Fled=Hunter->Repelled(),Stared=Hunter->Hesitates();
    if (!Hunter->Advance(Dt,Visitor)) {
        if ((InPower || InStreet || InTide || InDrain) && !Fled && Hunter->Repelled()) Say(TEXT("它躲开了。快走。"),1.7f);
        else if ((InPower || InStreet || InTide || InDrain) && !Stared && Hunter->Hesitates()) Say(TEXT("它停了。拿灯晃它的眼睛。"),1.8f);
        return;
    }
    if(!ExchangeStations.IsEmpty())StopExchangeCue();
    else if (IsValid(Signal))Signal->Stop();
    Snatch(Agent,Hunter);
}

void ADADesk::BaySound(FName Cue,FVector At,float Volume) {
    if (auto* Clip=BayClips.FindRef(Cue).Get()) {
        UGameplayStatics::PlaySoundAtLocation(this,Clip,At,Volume,1.f,0.f,Machinery);
    }
}
void ADADesk::BayEvent(DABay::Result Event) {
    using R=DABay::Result;
    const auto P=Bay.Load();
    const FVector Cage(P.X,P.Y,300);
    switch (Event) {
    case R::Started:
        BaySound(TEXT("Lift"),{680,2390,65});
        Say(TEXT("发电机接上了。工具车能发车，砖墙边的道岔箱能换轨。"),6);break;
    case R::NoPower: Say(TEXT("没电。先找发电机。"));break;
    case R::Spur: Say(TEXT("北线要人带路。跟着篮底的黄灯走，过弯有个接钩。"),5);break;
    case R::Direct: Say(TEXT("拨回直轨了。高台上能刹车。"));break;
    case R::Moving:
        BaySound(TEXT("Chain"),Cage);
        Say(Bay.Spur?TEXT("到岔口接车。走在黄光前沿，或者拿手电照篮底。"):TEXT("直轨发车。上高台能看清停车位。"),5);break;
    case R::Waiting:
        Say(TEXT("吊篮停了。跟着闪灯走，或用手电照住它。"),4);break;
    case R::Following:
        BaySound(TEXT("Lift"),Cage,.65f);
        Say(TEXT("动了。保持住，带它过弯。"),2.5f);break;
    case R::Knocking:
        BaySound(TEXT("Catch"),Cage,.93f);
        if (HasAuthority() && Hunter) Hunter->Hear(FVector(P.X,P.Y,0),2280.f);
        break;
    case R::Hooked: BaySound(TEXT("Catch"),{3550,735,106}); Say(TEXT("北边的钩子放下来了。"));break;
    case R::Recall: BaySound(TEXT("Chain"),Cage);Say(TEXT("吊篮开过头了，正在倒回去接钩。"));break;
    case R::Captured: BaySound(TEXT("Catch"),{3550,1000,445});Say(TEXT("钩住了。到卷闸那边等它靠站。"));break;
    case R::Isolated: BaySound(TEXT("Catch"),{1570,1650,110});Say(TEXT("闸拉下来了，趁现在去工具箱换接触靴。"),4);break;
    case R::Obstruction: BaySound(TEXT("Catch"),Cage);Say(TEXT("吊篮卡住了。道岔箱能拉闸，等停电也行。"),6);break;
    case R::ReturnPower: Say(TEXT("还有电。先去道岔箱拉闸。"));break;
    case R::Repaired: BaySound(TEXT("Catch"),Cage);Say(TEXT("换好了。上高台，黄线对上再刹车。"));break;
    case R::NoFault: Say(TEXT("接触靴完好。"));break;
    case R::TooFar: case R::Behind: Say(TEXT("还差一点。等黄线进两个挡块中间。"),1.6f);break;
    case R::Ahead: Say(TEXT("过头了，等它退回来。"),1.6f);break;
    case R::NotDocked: Say(TEXT("吊篮还没停稳。"));break;
    case R::Warning: BaySound(TEXT("Chain"),Cage,.6f);Say(TEXT("要跳闸了。去黄灯下，或跟着吊篮。"),3);break;
    case R::Blackout: BaySound(TEXT("Catch"),Cage,.6f);break;
    case R::Danger: Say(TEXT("快进黄光里！"),2);break;
    case R::Restored: BaySound(TEXT("Lift"),Cage,.5f);break;
    case R::Docked:
        BaySound(TEXT("Lift"),ClosedPosition); Say(TEXT("卷闸升起来了。车灯那边能出去。"));break;
    case R::Complete: TravelTo(TEXT("/Game/Generated/L035"));break;
    default:break;
    }
}
void ADADesk::TickBay(float Dt) {
    if (!GetPawn()) return;
    const FVector Here=GetPawn()->GetActorLocation();
    const float Before=Bay.TravelCm;
    const auto PhaseEvent=Bay.Advance(Dt,InAmber(Here),GuideCarriage());
    BayEvent(PhaseEvent);
    if(InCrew() && PhaseEvent!=DABay::Result::None && PhaseEvent!=DABay::Result::Danger) {
        for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
            if(auto* Reader=Cast<ADADesk>(It->Get()); Reader && Reader!=this && Reader->Briefed)
                Reader->ClientPulse(0,uint8(PhaseEvent));
    }
    RenderBay(Dt,Before!=Bay.TravelCm);
}
void ADADesk::RenderBay(float Dt,bool Moved) {
    const float Now=GetWorld()->GetTimeSeconds();
    ShowWorkLamp();
    if (Moved) {
        const auto P=Bay.Load();
        const FVector Anchor(P.X,P.Y,0);
        for (int32 I=0;I<Carriage.Num();++I)
            if (auto* A=Carriage[I].Get()) A->SetActorLocation(Anchor+Offsets[I]);
        if (Now>NextClank) { BaySound(TEXT("Chain"),Anchor+FVector(0,0,310),.32f);NextClank=Now+2.8f; }
    }
    const bool Out=Bay.Dark() || (Bay.Warning() && FMath::Fmod(Bay.Clock,1.5f)<.13f);
    if (LightsOut!=Out) {
        LightsOut=Out;
        for (auto& Weak:Mains) if (auto* A=Weak.Get()) {
            if (auto* Lamp=Cast<ALight>(A)) Lamp->GetLightComponent()->SetVisibility(!Out);
            else if(A->ActorHasTag(TEXT("GuardLight"))) {
                // Extinguish the filament, never the opaque guard or its chain.
                if(auto* Fitting=A->FindComponentByClass<UStaticMeshComponent>())
                    Fitting->SetScalarParameterValueOnMaterials(TEXT("Ballast"),Out?0.f:1.f);
            } else A->SetActorHiddenInGame(Out);
        }
    }
    // The fixed guides stay put. Keep the visible slats welded to the
    // collision panel, including a client that first sees an open shutter.
    if (Bay.Docked && Panel && Progress<1.f)
        Progress=FMath::Min(1.f,Progress+Dt*.58f);
    if (Bay.Docked && Panel) {
        const double Rise=365.*FMath::SmoothStep(0.f,1.f,Progress);
        if(!FMath::IsNearlyEqual(Panel->GetActorLocation().Z,ClosedPosition.Z+Rise,.01)) {
            Panel->SetActorLocation(ClosedPosition+FVector(0,0,Rise));
            if(auto* Curtain=BayCurtain.Get())Curtain->SetActorLocation({5187.,2150.,Rise});
        }
    }
    if(auto* Pawl=BayPawl.Get()) {
        PawlLift=FMath::FInterpConstantTo(PawlLift,Bay.Hook?0.f:46.f,Dt,122.f);
        // The clamp only leaves its stand after physical contact at the bend.
        const auto At=DABay::Track(Bay.Latched?FMath::Max(Bay.TravelCm,DABay::State::CatchAt):DABay::State::CatchAt,true);
        const FVector Location(At.X-3550.,At.Y-1000.,PawlLift);
        if(!Pawl->GetActorLocation().Equals(Location,.01))Pawl->SetActorLocation(Location);
    }
    const int8 Current=Bay.Docked?2:(!Out && Bay.Aligned()?1:0);
    if(Current!=BaySignalState) {
        if(auto* Marker=BaySignal.Get())
            if(auto* Lens=Marker->FindComponentByClass<UStaticMeshComponent>())
                Lens->SetScalarParameterValueOnMaterials(TEXT("Tolerance"),float(Current));
        BaySignalState=Current;
    }
}

#include "NightMenu.inl"
void ADADesk::Press(FKey Key) {
    if(Departing || !ChapterReady)return;
    if(Writing || NameOverlay || GFrameCounter==FinishWritingFrame)return;
    if(Screen==Page::Pack) {PackKey(Key);return;}
    if (Screen==Page::Play) {
        if(Key==Binding(TEXT("Message"))) {OpenLetter();return;}
        if(Key==Binding(TEXT("Transmit"))) {PressTalk();return;}
        if (Key==EKeys::Escape && (InCrew() || !Caught())) { Show(Page::Title); return; }
        if(Fallen()) {
            if(Key==EKeys::LeftMouseButton || Key==EKeys::Right || Key==EKeys::Left)SwapView=Key==EKeys::Left?-1:1;
            return;
        }
        if (Caught()) return;
        if (Driving()) {Motorway->Input(Key);return;}
        if (OnRoad && !Motorway)return;
        if (Key==Binding(TEXT("Pack"))) {
            PackFrom=-1;DraggingPack=false;
            PackFocus=Satchel.Hand<DABag::Quick?Satchel.Hand:0;
            Show(Page::Pack);
            return;
        }
        if (auto* Operator=Cast<ADAOperator>(GetPawn())) {
            if (!InDive && !RidingBus() && !Bridging() && !Tethered() && Key==Binding(TEXT("Jump"))) Operator->Jump();
            if (Key==Binding(TEXT("Use"))) {
                if(InCrew()) {
                    const FVector LookAt=GetControlRotation().Vector();
                    const int8 Side=int8(FMath::RoundToInt(Operator->Peek*100.f));
                    if(HasAuthority())TouchInRoom(LookAt,Side);
                    else ServerReach(LookAt,Side);
                } else Use(Bridging()?nullptr:Operator->Aim());
            }
            if (InEcho && Key==Binding(TEXT("Echo"))) {
                if(InCrew())ServerEchoToggle();else EchoEvent(Booth.Toggle());
            }
            if (Key==Binding(TEXT("Switch"))) {
                if(InCrew())RoomPress(3);
                else ActivateGear();
            }
            const int Pick=Key==Binding(TEXT("Equip"))?0:Key==Binding(TEXT("Second"))?1:Key==Binding(TEXT("Third"))?2:-1;
            if(Pick>=0 && InCrew())RoomPress(0,Pick);
            else if (Pick>=0 && Satchel.Select(Pick)) {SyncPack(); PackSound(TEXT("Crank"),.28f);}
        }
        return;
    }
    MenuKey(Key);
}
#if WITH_EDITOR
// A path test cannot tell whether the creature was on screen in a review take.
// Check the animated head, not just the actor origin at ground level.
static void CheckHoundFrame(ADADesk* Player,const FString& Label,int32 Width,int32 Height) {
    UWorld* World=Player->GetWorld();
    for (TActorIterator<ADAPursuer> It(World);It;++It) {
        auto* Mesh=It->FindComponentByClass<UPoseableMeshComponent>();
        if (!Mesh || !It->Ready()) continue;
        for (int32 I=0;I<Mesh->GetNumBones();++I) {
            const FName Name=Mesh->GetBoneName(I);
            if (!Name.ToString().EndsWith(TEXT("Head_11"))) continue;
            const FVector Head=Mesh->GetBoneLocation(Name);
            const FVector Eye=Player->PlayerCameraManager->GetCameraLocation();
            FVector2D Pixel=FVector2D::ZeroVector;
            const bool Framed=Player->ProjectWorldLocationToScreen(Head,Pixel) &&
                Pixel.X>0 && Pixel.X<Width && Pixel.Y>0 && Pixel.Y<Height;
            FHitResult Block;
            const bool Clear=!World->LineTraceSingleByChannel(Block,Eye,Head,ECC_Visibility,
                FCollisionQueryParams(NAME_None,false,Player->GetPawn()));
            const float Age=World->GetTimeSeconds()-Mesh->GetLastRenderTimeOnScreen();
            UE_LOG(LogTemp,Display,TEXT("HoundFrame %s feet=(%s) head=(%s) camera=(%s) screen=(%s) obstruction=%s age=%.3f %s"),
                *Label,*It->GetActorLocation().ToString(),*Head.ToString(),*Eye.ToString(),*Pixel.ToString(),
                *GetNameSafe(Block.GetActor()),Age,Framed && Clear && Age<1.f?TEXT("PASS"):TEXT("FAIL"));
            return;
        }
    }
    UE_LOG(LogTemp,Error,TEXT("HoundFrame %s missing animated head"),*Label);
}
#endif
void ADAScope::DrawHUD() {
    Super::DrawHUD();
    auto* P=Cast<ADADesk>(GetOwningPlayerController());
    if (!P || !Canvas || !P->ChapterReady) return;
#if WITH_EDITOR
    // Capture from the actual game viewport, after streaming and material compilation.
    static const FString Still=[]() {
        FString Label;
        FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Label);
        return FPaths::MakeValidFileName(Label);
    }();
    if (!Still.IsEmpty()) {
        static int32 Stable=0;
        static bool Requested=false;
        if (Requested && !FScreenshotRequest::IsScreenshotRequested()) {
            FFilmMeasure::EndCapture();
        } else if (!Requested) {
            if (Stable<48 && FAssetCompilingManager::Get().GetNumRemainingAssets()>0) Stable=0;
            else if (++Stable>=48) {
                const FVector Camera=P->PlayerCameraManager->GetCameraLocation();
                const bool Cart=Still==TEXT("CartRun");
                const bool Stair=Still==TEXT("StepRide");
                const bool Road=Still==TEXT("RoadRun");
                const bool Bath=Still==TEXT("WakeRun");
                const bool Done=FFilmMeasure::Finished(Still,Canvas->SizeX,Canvas->SizeY,Cart||Stair||Road||Bath?Camera.X:Camera.Y);
                if (Bath) P->QueueBathSample(FFilmMeasure::Count(),Done);
                if (Road && P->Motorway) P->Motorway->QueueRain(FFilmMeasure::Count(),Done);
                if (Still==TEXT("CoastRun")) P->QueueCoastSample(FFilmMeasure::Count(),Done);
                if (Stair) P->QueueStepSample(FFilmMeasure::Count(),Done);
                if (Cart) P->QueueCartSample(FFilmMeasure::Count(),Done);
                if (Still==TEXT("CityRide")) P->QueueRideSample(FFilmMeasure::Count(),Done);
                if (Done && (Still==TEXT("Below") || Still==TEXT("Sounding") || Still==TEXT("Guide") || Still==TEXT("Cistern")))
                    CheckHoundFrame(P,Still,Canvas->SizeX,Canvas->SizeY);
                if (Done) {
                    FScreenshotRequest::RequestScreenshot(Still+TEXT(".png"),false,false);
                    Requested=true;
                }
            }
        }
    }
#endif
    const float W=Canvas->SizeX,H=Canvas->SizeY,K=FMath::Min(W/1600.f,H/900.f);
    const FLinearColor Paper(.96f,.87f,.68f),Soft(.68f,.64f,.55f);
    using Page=ADADesk::Page;
    auto Label=[&](const FString& Caption,float X,float Y,float Points,FLinearColor Color,bool Heavy=false) {
        const FSlateFontInfo Font(GEngine->GetMediumFont(),FMath::Max(8.f,Points*K),Heavy?TEXT("Bold"):TEXT("Regular"));
        FCanvasTextItem Item(FVector2D(FMath::RoundToFloat(X),FMath::RoundToFloat(Y)),
                             FText::FromString(Caption),Font,Color);
        Item.EnableShadow(FLinearColor(0,0,0,.75f),FVector2D(1,1));
        Canvas->DrawItem(Item);
    };
    if(P->Screen==Page::Play)P->RadioPaint(Canvas);
    if (P->Screen!=Page::Play) {
        if(P->Screen==Page::Pack)PaintPack(P);
        else PaintDesk(P);
    } else if (auto* Operator=Cast<ADAOperator>(P->GetPawn())) {
        if(Operator->OnFilm() || (Operator->Capture.Style && !P->InCrew()))return;
        if(P->Fallen()) {
            Label(P->Observing.IsValid()?TEXT("观战    /    点击切换队友"):TEXT("全员失联    /    正在返回本关起点"),W*.38f,H*.89f,16,Paper);
            return;
        }
        if(!P->Driving() && !P->Caught() && P->FieldPrefs.Reticle>0.f) {
            const float Size=FMath::Max(1.f,FMath::RoundToFloat(3.f*K*P->FieldPrefs.Reticle));
            const float X=FMath::RoundToFloat((W-Size)*.5f),Y=FMath::RoundToFloat((H-Size)*.5f);
            DrawRect(FLinearColor(0,0,0,.48f),X-1,Y-1,Size+2,Size+2);
            DrawRect(Paper,X,Y,Size,Size);
        }
        AActor* Focus=P->Driving()?nullptr:Operator->Aim();
        const auto Frequency=P->SummitDial();
        if (!Frequency.IsEmpty())Label(Frequency,W*.078f,H*.785f,13,Paper);
        if (auto* Print=P->CourtPrint()) {
            const float PW=FMath::Min(W*.29f,355.f*K);
            DrawRect(Paper,W*.058f-4*K,H*.085f-4*K,PW+8*K,PW*.40f+8*K);
            DrawTexture(Print,W*.058f,H*.085f,PW,PW*.4f,0.f,.18f,1.f,.64f,FLinearColor(1.26,1.21,1.06,1.));
        }
        if (P->Diving()) {
            const FString Dial=P->DiveDial();
            if (!Dial.IsEmpty())Label(Dial,W*.063f,H*.862f,14.f,Paper);
        }
        if (P->AtFollowSpot())
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  定住追光"),Paper,W*.5f-47*K,H*.56f,nullptr,1.3f*K);
        else if (Focus && P->Supplies.Contains(Focus))
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  拿起")+P->ItemName(P->Supplies.FindChecked(Focus)),W*.5f-52*K,H*.56f,14.f,Paper);
        else if (Focus && Focus->ActorHasTag(TEXT("ShiftPlayer")))
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  试听交接带"),W*.5f-57*K,H*.56f,14.f,Paper);
        else if (const TCHAR* EchoVerb=P->EchoPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+EchoVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* FileVerb=P->ArchivePrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+FileVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* BathVerb=P->BathPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+BathVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* WarmVerb=P->SpringPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+WarmVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* GroveVerb=P->GrovePrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+GroveVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* CaveVerb=P->KarstPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+CaveVerb,Paper,W*.5f-48*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* DiveVerb=P->DivePrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+DiveVerb,Paper,W*.5f-46*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* CapeVerb=P->BeaconPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+CapeVerb,Paper,W*.5f-46*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* ShoreVerb=P->StrandPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+ShoreVerb,Paper,W*.5f-46*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* CourtVerb=P->CourtPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+CourtVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* OakVerb=P->AeriePrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+OakVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* SnowVerb=P->SummitPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+SnowVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* SandVerb=P->DesertPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+SandVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* AirVerb=P->AirportPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+AirVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* OfficeVerb=P->OfficePrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+OfficeVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* UtilityVerb=P->UtilityPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+UtilityVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* DrainVerb=P->DrainPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+DrainVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* CityVerb=P->CityPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+CityVerb,Paper,W*.5f-45*K,H*.56f,nullptr,1.3f*K);
        else if (const TCHAR* Verb=P->WardPrompt(Focus))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+Verb,Paper,W*.5f-42*K,H*.56f,nullptr,1.3f*K);
        else if (P->InPark && ADADesk::ParkDevice(Focus)!=DAPark::Device::None) {
            static const TCHAR* Verbs[]={TEXT(""),TEXT("取停车票"),TEXT("拿搭电宝"),TEXT("松手刹"),
                TEXT("收紧绞盘"),TEXT("切换闸机供电"),TEXT("刷票"),TEXT("接通电网"),
                TEXT("拉铃引车"),TEXT("拉响一楼警铃")};
            const auto Device=ADADesk::ParkDevice(Focus);
            const TCHAR* GarageVerb=Verbs[int(Device)];
            if(Device==DAPark::Device::Pay)
                GarageVerb=P->Parking.NeedsCar()?TEXT("查看压线开关"):P->Parking.Ticket?TEXT("刷票"):TEXT("按无票键");
            if(Device==DAPark::Device::Donor && P->Parking.Ticket)GarageVerb=TEXT("再看一眼票面");
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+GarageVerb,
                  W*.5f-51*K,H*.56f,14.f,Paper);
        }
        else if (P->InBay && Focus && Focus->ActorHasTag(TEXT("Torch")))
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  拿起巡检灯"),W*.5f-48*K,H*.56f,14.f,Paper);
        else if (P->InBay && Focus) {
            if(const TCHAR* BayVerb=BayAction(BayDevice(Focus),P->Bay))
                Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+BayVerb,W*.5f-48*K,H*.56f,14.f,Paper);
        } else if (P->InPower && P->PowerVerb(Focus)) {
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+P->PowerVerb(Focus),W*.5f-54*K,H*.56f,14.f,Paper);
        } else if(P->ChapterIndex==0 && Identify(Focus)==Device::Call) {
            Label(KeyCaption(P->Binding(TEXT("Use")))+(P->Line.Answered?TEXT("  再听一遍"):TEXT("  接电话")),W*.5f-43*K,H*.56f,14.f,Paper);
        } else if (P->ChapterIndex==0 && Identify(Focus)==Device::Recorder) {
            const auto& Circuit=P->Line;
            const TCHAR* Action=Circuit.CanCallBack()?TEXT("回拨入口电话"):
                Circuit.Patched?TEXT("检查磁带"):Circuit.Heard && Circuit.Quiet?TEXT("再听一次"):TEXT("播放录音");
            Label(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  ")+Action,W*.5f-64*K,H*.56f,14.f,Paper);
        } else if (Identify(Focus)!=Device::None || BayDevice(Focus)!=DABay::Device::None ||
            ADADesk::FarmDevice(Focus)!=DAHarvest::Device::None ||
            ADADesk::TideDevice(Focus)!=DATide::Device::None ||
            ADADesk::HotelDevice(Focus)!=DAHotel::Device::None ||
            ADADesk::StageDevice(Focus)!=DAStage::Device::None ||
            ADADesk::TownDevice(Focus)!=DATown::Device::None || P->TakingPicture() ||
            P->IsStreetDoor(Focus) || ADADesk::StreetDevice(Focus)!=DASuburb::Device::None ||
            (P->Motorway && P->Motorway->IsExit(Focus)) || (Focus && Focus->ActorHasTag(TEXT("Torch"))))
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  交互"),Paper,W*.5f-34*K,H*.56f,nullptr,1.3f*K);
        if (!P->Feedback.IsEmpty()) {
            float X,Y;
            GetTextSize(P->Feedback,X,Y,nullptr,1.5f*K);
            DrawRect(FLinearColor(0,0,0,.67f),(W-X)*.5f-14*K,H*.8f-6*K,X+28*K,Y+12*K);
            DrawText(P->Feedback,Paper,(W-X)*.5f,H*.8f,nullptr,1.5f*K);
        }
    }
}

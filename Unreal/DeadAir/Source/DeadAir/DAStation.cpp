#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Components/LightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Light.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/GameUserSettings.h"
#include "Kismet/GameplayStatics.h"
#include "Kismet/KismetSystemLibrary.h"
#include "Misc/ConfigCacheIni.h"
#include "Modules/ModuleManager.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, DeadAir, "DeadAir");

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
struct DAKey { FName Action; FKey Key; const TCHAR* Title; };
const TArray<DAKey>& Defaults() {
    static const TArray<DAKey> List={
        {TEXT("Forward"),EKeys::W,TEXT("前进")}, {TEXT("Back"),EKeys::S,TEXT("后退")},
        {TEXT("Left"),EKeys::A,TEXT("左移")}, {TEXT("Right"),EKeys::D,TEXT("右移")},
        {TEXT("Run"),EKeys::LeftShift,TEXT("奔跑")}, {TEXT("Duck"),EKeys::LeftControl,TEXT("蹲下")},
        {TEXT("Jump"),EKeys::SpaceBar,TEXT("跳跃")}, {TEXT("Use"),EKeys::F,TEXT("交互")},
        {TEXT("LeanLeft"),EKeys::Q,TEXT("左探头")}, {TEXT("LeanRight"),EKeys::E,TEXT("右探头")}
    };
    return List;
}
const TCHAR* Section=TEXT("DeadAir.Bindings");
FString KeyCaption(FKey Key) { return Key.GetDisplayName().ToString(); }
}
ADAStationMode::ADAStationMode() {
    DefaultPawnClass=ADAOperator::StaticClass();
    PlayerControllerClass=ADADesk::StaticClass();
    HUDClass=ADAScope::StaticClass();
}
ADAOperator::ADAOperator() {
    PrimaryActorTick.bCanEverTick=true;
    GetCapsuleComponent()->InitCapsuleSize(33.f,90.f);
    Eye=CreateDefaultSubobject<UCameraComponent>(TEXT("Eye"));
    Eye->SetupAttachment(GetCapsuleComponent());
    Eye->SetRelativeLocation(FVector(0,0,70));
    Eye->bUsePawnControlRotation=true;
    Eye->SetFieldOfView(83);
    bUseControllerRotationYaw=true;
    UCharacterMovementComponent* Move=GetCharacterMovement();
    Move->GetNavAgentPropertiesRef().bCanCrouch=true;
    Move->GravityScale=1.85f;
    Move->JumpZVelocity=564;
    Move->AirControl=.52f;
    Move->MaxWalkSpeedCrouched=158;
    Move->BrakingDecelerationWalking=2200;
}
void ADAOperator::SetupPlayerInputComponent(UInputComponent* Input) {
    Super::SetupPlayerInputComponent(Input);
    Footfall=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Boots.Boots"));
    Input->BindAxis(TEXT("LookX"),this,&ADAOperator::Turn);
    Input->BindAxis(TEXT("LookY"),this,&ADAOperator::Look);
}
void ADAOperator::Turn(float Axis) {
    const auto* P=Cast<ADADesk>(Controller);
    if (P && P->Screen==ADADesk::Page::Play) AddControllerYawInput(Axis*.16f);
}
void ADAOperator::Look(float Axis) {
    const auto* P=Cast<ADADesk>(Controller);
    if (P && P->Screen==ADADesk::Page::Play) AddControllerPitchInput(Axis*.16f);
}
void ADAOperator::Tick(float Dt) {
    Super::Tick(Dt);
    ADADesk* P=Cast<ADADesk>(Controller);
    if (!P || P->Screen!=ADADesk::Page::Play) return;
    auto* Movement=GetCharacterMovement();
    const float Front=float(P->Held(TEXT("Forward")))-float(P->Held(TEXT("Back")));
    const float Side=float(P->Held(TEXT("Right")))-float(P->Held(TEXT("Left")));
    if (!P->Held(TEXT("Jump"))) StopJumping();
    if (P->Held(TEXT("Duck"))) Crouch(); else UnCrouch();
    const bool Run=P->Held(TEXT("Run")) && (Front||Side) && !bIsCrouched && Stamina>0;
    Movement->MaxWalkSpeed=Run ? 537 : 298;
    AddMovementInput(GetActorForwardVector(),Front);
    AddMovementInput(GetActorRightVector(),Side);
    const bool Ground=Movement->IsMovingOnGround();
    Stamina=FMath::Clamp(Stamina+Dt*(Run&&Ground&&GetVelocity().Size2D()>320 ? -.06f : .16f),0.f,1.f);
    // Intentional lean only. Neither velocity, breathing nor stamina changes the camera.
    const FVector Center=GetActorLocation()+FVector(0,0,bIsCrouched?47:70);
    const float Lean=float(P->Held(TEXT("LeanRight")))-float(P->Held(TEXT("LeanLeft")));
    const FVector Offset=GetActorRightVector()*36*Lean;
    FHitResult Hit;
    const bool Block=Lean!=0 && GetWorld()->SweepSingleByChannel(Hit,Center,Center+Offset,FQuat::Identity,
        ECC_Visibility,FCollisionShape::MakeSphere(12),FCollisionQueryParams(NAME_None,false,this));
    Eye->SetWorldLocation(Center+Offset*(Block ? Hit.Time : 1.f));
    const FVector Here=GetActorLocation();
    const float Travel=FVector::Dist2D(LastStep,Here);
    LastStep=Here;
    if (!Ground || Travel>100 || Travel<.02f) { StepDistance=0; return; }
    StepDistance+=Travel;
    if (StepDistance>(Run ? 138.f : 104.f)) {
        StepDistance=0;
        if (Footfall)
            UGameplayStatics::PlaySoundAtLocation(this,Footfall,Here,Run?.46f:.26f,Run?1.08f:.94f);
    }
}
AActor* ADAOperator::Aim() const {
    FHitResult Hit;
    const FVector From=Eye->GetComponentLocation();
    GetWorld()->LineTraceSingleByChannel(Hit,From,From+Eye->GetForwardVector()*246.f,
        ECC_Visibility,FCollisionQueryParams(NAME_None,true,this));
    return Hit.GetActor();
}
void ADADesk::SetupInputComponent() {
    Super::SetupInputComponent();
    InputComponent->BindKey(EKeys::AnyKey,IE_Pressed,this,&ADADesk::Press).bExecuteWhenPaused=true;
}
void ADADesk::BeginPlay() {
    Super::BeginPlay();
    bool Corrupt=false;
    for (const auto& D: Defaults()) {
        FString Saved;
        GConfig->GetString(Section,*D.Action.ToString(),Saved,GGameUserSettingsIni);
        FKey Key=Saved.IsEmpty()? D.Key : FKey(FName(*Saved));
        Corrupt|=!Key.IsValid() || Key==EKeys::Escape || Keys.Contains(Key);
        Actions.Add(D.Action); Keys.Add(Key); Names.Add(D.Title);
    }
    if (Corrupt) for (int I=0;I<Keys.Num();++I) Keys[I]=Defaults()[I].Key;
    Bell=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Bell.Bell"));
    Relay=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Relay.Relay"));
    Line.East=FMath::RandBool();
    for (TActorIterator<AActor> It(GetWorld());It;++It)
        if (It->ActorHasTag(TEXT("Seam"))) {Panel=*It; ClosedPosition=Panel->GetActorLocation();break;}
    Show(Page::Title);
}
void ADADesk::Show(Page Next) {
    Row=0;
    Capturing=false;
    Screen=Next;
    if (Next==Page::Play) Started=true;
    Feedback.Reset();
    SetInputMode(FInputModeGameOnly());
    bShowMouseCursor=false;
    SetPause(Next!=Page::Play);
}
void ADADesk::Assign(int32 Index,FKey Key) {
    Keys[Index]=Key;
    GConfig->SetString(Section,*Actions[Index].ToString(),*Key.GetFName().ToString(),GGameUserSettingsIni);
}
FKey ADADesk::Binding(FName Action) const {
    int32 I=Actions.IndexOfByKey(Action);
    return Keys.IsValidIndex(I)?Keys[I]:EKeys::Invalid;
}
bool ADADesk::Held(FName Action) const { return IsInputKeyDown(Binding(Action)); }
void ADADesk::Say(const FString& Message,float Duration) {
    Feedback=Message;
    Until=GetWorld()->GetTimeSeconds()+Duration;
}
void ADADesk::Ring(FName Tag) {
    if (IsValid(Signal)) Signal->Stop();
    if (Tag.IsNone() || !Bell) return;
    NextRing=GetWorld()->GetTimeSeconds()+2.7f;
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (!It->ActorHasTag(Tag)) continue;
        Signal=UGameplayStatics::SpawnSoundAtLocation(this,Bell,It->GetActorLocation());
        if (Signal) {
            Signal->bAllowSpatialization=true;
            FSoundAttenuationSettings Falloff;
            Falloff.bSpatialize=true;
            Falloff.AttenuationShapeExtents.X=190;
            Falloff.FalloffDistance=3400;
            Signal->AdjustAttenuation(Falloff);
        }
        break;
    }
}
void ADADesk::Use(AActor* Target) {
    using DAPatch::Event;
    const Device D=Identify(Target);
    if (D==Device::None) return;
    if (Relay) UGameplayStatics::PlaySound2D(this,Relay,.55f);
    switch (Line.Use(D)) {
    case Event::PickUp:
        Ring(NAME_None); Say(TEXT("“别挂。先把录音机旁边那排灯关了。”")); break;
    case Event::Busy: Say(TEXT("听筒里只剩电流声。")); break;
    case Event::MainsOn:
    case Event::MainsOff:
        for(TActorIterator<ALight> It(GetWorld());It;++It)
            if(It->ActorHasTag(TEXT("Bank"))) It->GetLightComponent()->SetVisibility(!Line.Quiet);
        Say(Line.Quiet ? TEXT("灯灭了。录音机还在转。") : TEXT("分机通电了。")); break;
    case Event::MotorMasked: Say(TEXT("镇流器太响了。听不清。")); break;
    case Event::PlayBack:
        Say(Line.East?TEXT("“两声响，接双灯底下的分机。”"):TEXT("“只响了一声。找那盏单灯。”"));
        Ring(Line.East?TEXT("East"):TEXT("West"));break;
    case Event::WrongNumber: Say(TEXT("空号。"));break;
    case Event::Connected: Say(TEXT("“听见了吗？墙后面也有一部。”")); Ring(TEXT("Seam"));break;
    case Event::Reveal: Say(TEXT("墙纸后面透进了冷风。")); Ring(NAME_None);break;
    case Event::OpenLine:
        Say(!Line.Answered?TEXT("远处的电话还在响。"): Line.Heard && Line.Quiet?
            TEXT("分机没电，回去合闸。"):TEXT("没接通。")); break;
    case Event::Complete: Show(Page::End);break;
    default:break;
    }
}
void ADADesk::PlayerTick(float Dt) {
    Super::PlayerTick(Dt);
    if (Screen!=Page::Play) return;
    if(Line.Open && Panel && Progress<1.f) {
        Progress=FMath::Min(1.f,Progress+Dt*.88f);
        Panel->SetActorLocation(ClosedPosition+FVector(0,0,360*FMath::SmoothStep(0.f,1.f,Progress)));
    }
    if (GetWorld()->GetTimeSeconds()>=NextRing && (!IsValid(Signal) || !Signal->IsPlaying()) && (!Line.Answered || (Line.Patched && !Line.Open))) {
        static const FName First(TEXT("Call")), Last(TEXT("Seam"));
        Ring(Line.Patched?Last:First);
    }
    if (GetWorld()->GetTimeSeconds()>Until) Feedback.Reset();
}

TArray<FString> ADADesk::Lines() const {
    if (Screen==Page::End) return {TEXT("重新播放"),TEXT("退出游戏")};
    if (Screen==Page::Title) return {Started ? TEXT("继续游戏") : TEXT("进入黄厅"),TEXT("画面设置"),TEXT("按键设置"),TEXT("退出游戏")};
    TArray<FString> Menu;
    if (Screen==Page::Controls) {
        for (int I=0;I<Names.Num();++I)
            Menu.Add(Names[I]+TEXT("     ")+(Capturing && I==Row?FString(TEXT("…")):KeyCaption(Keys[I])));
        Menu.Add(TEXT("恢复默认"));
    } else if (Screen==Page::Options) {
        UGameUserSettings* S=GEngine->GetGameUserSettings();
        auto Tier=[](int Q) {
            static const TCHAR* Levels[]={TEXT("低"),TEXT("中"),TEXT("高"),TEXT("极高"),TEXT("电影")};
            return FString(Levels[FMath::Clamp(Q,0,4)]);
        };
        Menu.Add(TEXT("纹理      ")+Tier(S->GetTextureQuality()));
        Menu.Add(TEXT("阴影      ")+Tier(S->GetShadowQuality()));
        Menu.Add(TEXT("反射      ")+Tier(S->GetReflectionQuality()));
        Menu.Add(TEXT("全局光照      ")+Tier(S->GetGlobalIlluminationQuality()));
        float Normalized,Current,Min,Max;
        S->GetResolutionScaleInformationEx(Normalized,Current,Min,Max);
        Menu.Add(FString::Printf(TEXT("渲染比例      %.0f%%"),Current));
        const int Limit=FMath::RoundToInt(S->GetFrameRateLimit());
        Menu.Add(FString(TEXT("帧率上限      "))+(Limit>0 ? FString::FromInt(Limit):FString(TEXT("不限"))));
        Menu.Add(FString(TEXT("垂直同步      "))+(S->IsVSyncEnabled()?TEXT("开"):TEXT("关")));
    }
    Menu.Add(TEXT("返回"));
    return Menu;
}
void ADADesk::ChangeSetting(int32 Direction) {
    UGameUserSettings* S=GEngine->GetGameUserSettings();
    auto Next=[Direction](int V){return FMath::Clamp(V+Direction,0,4);};
    switch (Row) {
    case 0: S->SetTextureQuality(Next(S->GetTextureQuality())); break;
    case 1: S->SetShadowQuality(Next(S->GetShadowQuality())); break;
    case 2: S->SetReflectionQuality(Next(S->GetReflectionQuality())); break;
    case 3: S->SetGlobalIlluminationQuality(Next(S->GetGlobalIlluminationQuality())); break;
    case 4: {
        float Normalized,Current,Min,Max;
        S->GetResolutionScaleInformationEx(Normalized,Current,Min,Max);
        S->SetResolutionScaleValueEx(FMath::Clamp(Current+Direction*5.f,Min,Max));
        break;
    }
    case 5: {
        static const TArray<int> Caps={0,30,45,60,75,90,120,144,165};
        int Index=FMath::Max(0,Caps.IndexOfByKey(FMath::RoundToInt(S->GetFrameRateLimit())));
        S->SetFrameRateLimit(float(Caps[(Index+Direction+Caps.Num())%Caps.Num()]));
        break;
    }
    case 6: S->SetVSyncEnabled(!S->IsVSyncEnabled()); break;
    default: return;
    }
    S->ApplyNonResolutionSettings();
    S->SaveSettings();
}
void ADADesk::Press(FKey Key) {
    if (Screen==Page::Play) {
        if (Key==EKeys::Escape) { Show(Page::Title); return; }
        if (auto* Operator=Cast<ADAOperator>(GetPawn())) {
            if (Key==Binding(TEXT("Jump"))) Operator->Jump();
            if (Key==Binding(TEXT("Use"))) Use(Operator->Aim());
        }
        return;
    }
    if (Capturing) {
        if (Key!=EKeys::Escape) {
            if (Key.IsGamepadKey() || Key.IsAxis1D() || !Key.IsValid()) return;
            const int Existing=Keys.IndexOfByKey(Key);
            if (Existing!=INDEX_NONE && Existing!=Row) {
                Say(TEXT("此键已用于")+Names[Existing]+TEXT("，请换一个键")); return;
            }
            Assign(Row,Key);
            GConfig->Flush(false,GGameUserSettingsIni);
        }
        Capturing=false;
        Feedback.Reset();
        return;
    }
    const int Count=Lines().Num();
    if (Key==EKeys::Down) Row=(Row+1)%Count;
    if (Key==EKeys::Up) Row=(Row+Count-1)%Count;
    if (Key==EKeys::Escape && Screen!=Page::End) {Show(Screen==Page::Title ? Page::Play : Page::Title);return;}
    if (Screen==Page::Options && (Key==EKeys::Left||Key==EKeys::Right))
        ChangeSetting(Key==EKeys::Right ? 1:-1);
    if (Key!=EKeys::Enter) return;
    if (Screen==Page::Title || Screen==Page::End) {
        if (Row==Count-1) UKismetSystemLibrary::QuitGame(this,this,EQuitPreference::Quit,false);
        else if (Screen==Page::End) UGameplayStatics::OpenLevel(this,TEXT("/Game/Generated/L000"));
        else Show(Row==0 ? Page::Play : Row==1 ? Page::Options : Page::Controls);
    } else if (Row==Count-1) Show(Page::Title);
    else if (Screen==Page::Options) ChangeSetting(1);
    else if (Row==Keys.Num()) {
        for (int I=0;I<Keys.Num();++I) Assign(I,Defaults()[I].Key);
        GConfig->Flush(false,GGameUserSettingsIni);
    } else Capturing=true;
}
void ADAScope::DrawHUD() {
    Super::DrawHUD();
    auto* P=Cast<ADADesk>(GetOwningPlayerController());
    if (!P || !Canvas) return;
    const float W=Canvas->SizeX,H=Canvas->SizeY,K=FMath::Min(W/1600.f,H/900.f);
    const FLinearColor Paper(.96f,.87f,.68f),Soft(.68f,.64f,.55f),Red(.97f,.16f,.07f);
    using Page=ADADesk::Page;
    if (P->Screen!=Page::Play) {
        DrawRect(FLinearColor(.009f,.007f,.004f,.78f),0,0,FMath::Max(.36f*W,550*K),H);
        DrawText(TEXT("REC     00:17:00      /      1998.10.17"),Red,W*.066f,H*.08f,nullptr,1.3f*K);
        const TCHAR* Heading=P->Screen==Page::Title?TEXT("失 频   DEAD AIR"):
            P->Screen==Page::End?TEXT("黄厅   /   信号接通"):P->Screen==Page::Controls?TEXT("按键设置"):TEXT("画面设置");
        DrawText(Heading,Paper,W*.066f,H*.15f,nullptr,3.1f*K);
        const auto Rows=P->Lines();
        const float Pitch=FMath::Min(56.f*K,H*.55f/Rows.Num());
        for (int I=0;I<Rows.Num();++I) {
            float Y=.265f*H+I*Pitch;
            if (P->Row==I) DrawRect(Red,.066f*W,Y+4*K,4*K,21*K);
            DrawText(Rows[I],I==P->Row?Paper:Soft,.066f*W+22*K,Y,nullptr,1.55f*K);
        }
        DrawText(P->Feedback.IsEmpty()?TEXT("↑ ↓ 选择    ← → 调节    Enter 确认    Esc 返回"):P->Feedback,
            Soft,.066f*W,H*.88f,nullptr,1.18f*K);
    } else if (auto* Operator=Cast<ADAOperator>(P->GetPawn())) {
        DrawRect(Paper,W*.5f-1,H*.5f-1,2,2);
        if (Identify(Operator->Aim())!=Device::None)
            DrawText(KeyCaption(P->Binding(TEXT("Use")))+TEXT("  交互"),Paper,W*.5f-34*K,H*.56f,nullptr,1.3f*K);
        if (!P->Feedback.IsEmpty()) {
            float X,Y;
            GetTextSize(P->Feedback,X,Y,nullptr,1.5f*K);
            DrawRect(FLinearColor(0,0,0,.67f),(W-X)*.5f-14*K,H*.8f-6*K,X+28*K,Y+12*K);
            DrawText(P->Feedback,Paper,(W-X)*.5f,H*.8f,nullptr,1.5f*K);
        }
    }
}

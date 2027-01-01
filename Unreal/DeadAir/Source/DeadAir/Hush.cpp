#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/BoxComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/PostProcessVolume.h"
#include "Engine/StaticMesh.h"
#include "Components/PointLightComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/GameModeBase.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using ECue=DAEcho::Cue;
using EReel=DAEcho::End;
FName HushTag(const AActor* A) {return A && !A->Tags.IsEmpty()?A->Tags[0]:NAME_None;}
}

#include "EchoSockets.inl"

void ADADesk::StartEcho() {
    const auto* Game=GetWorld()->GetAuthGameMode();
    Booth.Source=Game && UGameplayStatics::HasOption(Game->OptionsString,TEXT("MasterLeft"))?-1:1;
    if(InCrew() && HasAuthority())if(auto* Shift=GetGameInstance<UDANightShift>())Booth.Source=Shift->MasterTrack;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;Att.AttenuationShapeExtents.X=135.f;Att.FalloffDistance=1350.f;
    Att.bEnableOcclusion=true;Att.OcclusionLowPassFilterFrequency=1150.f;Att.OcclusionVolumeAttenuation=.36f;
    for(const auto* Clip:{TEXT("Relay"),TEXT("Surf"),TEXT("Boots"),TEXT("OpenLatch"),TEXT("ShutLatch"),
        TEXT("Static"),TEXT("Snap"),TEXT("Drape"),TEXT("DullerBreath"),TEXT("DeckTape"),TEXT("Pages"),
        TEXT("Rattle"),TEXT("SwitchArc"),TEXT("Discard"),TEXT("Crank")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Clip,Clip);
        BayClips.Add(FName(Clip),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<APostProcessVolume> It(GetWorld());It;++It) {
        auto& Lenses=It->Settings.WeightedBlendables.Array;
        if(Lenses.Num()==1)if(auto* Material=Cast<UMaterialInterface>(Lenses[0].Object)) {
            EchoGlass=UMaterialInstanceDynamic::Create(Material,this);
            if(EchoGlass)Lenses[0].Object=EchoGlass;
        }
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        const FName Id=HushTag(*It);
        if(Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Echo")))continue;
        ErgParts.Add(Id,FMovingPart{*It,It->GetActorTransform()});
        auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
        if(!Mesh || Id==TEXT("EchoSteel") || Id==TEXT("Torch"))continue;
        auto* Hit=NewObject<UBoxComponent>(*It);
        Hit->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
        Hit->SetCollisionResponseToAllChannels(ECR_Ignore);
        Hit->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
        Hit->SetGenerateOverlapEvents(false);
        Hit->SetupAttachment(Mesh);
        const auto Bounds=Mesh->CalcBounds(FTransform::Identity);
        Hit->SetBoxExtent(Bounds.BoxExtent+FVector(6.)/Mesh->GetComponentScale().GetAbs());
        Hit->SetRelativeLocation(Bounds.Origin);
        Hit->RegisterComponent();
    }
    FitEchoSockets();
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if(Portrait) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector A,FVector B) {
            Agent->SetActorLocation(A*100.-FVector(0,0,70));
            SetControlRotation((B-A).Rotation());
        };
        if(Shot==TEXT("ThresholdRoom"))View({-7.12,.36,1.61},{-3.47,-.21,1.48});
        else if(Shot==TEXT("Headset"))View({-4.17,-.37,1.46},{-3.83,-1.74,1.01});
        else {
            Booth.Phones();Booth.Phase=.644;
            if(Shot==TEXT("HeelPrint") || Shot==TEXT("LowReturn")) {
                Booth.Scanning=false;Booth.Impact(Shot==TEXT("HeelPrint")?0.:1.32);
                Booth.Heel=Shot==TEXT("HeelPrint")?.68:.56;
                View({16.34,-.6,1.64},{19.61,.22,.15});
            }
            if(Shot==TEXT("ReturnWave"))View({.21,-.41,1.59},{4.55,-.09,1.38});
            if(Shot==TEXT("BorrowedSteps")) {
                Booth.Noise=.94;Booth.Follow=true;
                View({3.89,-1.82,1.58},{4.41,-8.37,1.18});
            }
            if(Shot==TEXT("QuietSwitch"))View({8.13,2.86,1.54},{8.66,4.48,1.3});
            if(Shot==TEXT("BlankLanding")) {Booth.Scanning=false;View({16.34,-.6,1.64},{19.61,.22,.96});}
            if(Shot==TEXT("PitStairs"))View({17.22,-.38,1.46},{21.72,.11,-.64});
            if(Shot==TEXT("SilenceDoor"))View({24.22,.66,-.63},{27.26,.01,-.98});
            if(Shot==TEXT("Wavefront")) {
                Booth.Unlocked=true;Booth.Open=1.;View({26.18,-.33,-.69},{32.16,.36,-.88});
            }
            if(Shot==TEXT("SplitCall")) {
                Booth.Unlocked=true;Booth.Open=1.;CallLights=1|(2<<3);
                View({35.87,-.27,-.75},{35.94,-1.28,-1.26});
            }
            if(Shot==TEXT("LastTrack")) {
                Booth.Unlocked=true;Booth.Open=1.;View({35.33,.61,-.64},{36.14,-1.19,-1.07});
            }
        }
    }
#endif
    PoseEcho();
}

const TCHAR* ADADesk::EchoPrompt(const AActor* Target) const {
    if(!InEcho || Booth.Done())return nullptr;
    const auto Id=HushTag(Target);
    if(Id==TEXT("EchoPhones") && !Booth.Wearing)return TEXT("戴上测距耳机");
    if(Id==TEXT("EchoWall") && Booth.Outage<=0.)return TEXT("开灯");
    if(Id==TEXT("EchoTrap") && Booth.Wearing && !Booth.CatchSet && !Booth.Unlocked)return TEXT("把回放接到空房间");
    if((Id==TEXT("EchoSteel") || Id==TEXT("EchoWheel")) && !Booth.Unlocked)return TEXT("转动隔音门");
    if(Booth.Open>.96 && Id==TEXT("EchoSpool"))return TEXT("拨回总机，送出母带");
    if(Booth.Open>.96 && Id==TEXT("EchoErase"))return TEXT("抹掉母带");
    return nullptr;
}

void ADADesk::UseEcho(AActor* Target) {
    if(!EchoPrompt(Target))return;
    const auto Id=HushTag(Target);
    if(Id==TEXT("EchoPhones"))EchoEvent(Booth.Phones());
    else if(Id==TEXT("EchoWall"))EchoEvent(Booth.Switch());
    else if(Id==TEXT("EchoTrap"))EchoEvent(Booth.Bypass());
    else if(Id==TEXT("EchoSteel") || Id==TEXT("EchoWheel")) {
        if(!Booth.Wearing)Say(TEXT("门边有耳机插口。耳机还在入口的桌上。"));
        else EchoEvent(Booth.Handle());
    } else EchoEvent(Booth.Print(Id==TEXT("EchoSpool")?EReel::Air:EReel::Wipe));
    PoseEcho();
}

void ADADesk::EchoEvent(ECue Cue) {
    if(Cue==ECue::None)return;
    const auto At=GetPawn()->GetActorLocation();
    const auto Action=Binding(TEXT("Echo")).GetDisplayName().ToString();
    auto Playback=[&](FName Key,float Gain) {
        if(auto* Clip=BayClips.FindRef(Key).Get())UGameplayStatics::PlaySound2D(this,Clip,Gain);
    };
    switch(Cue) {
    case ECue::Connected:
        Playback(TEXT("Drape"),.76f);
        Say(Action+TEXT("  开关测距。关掉再跳一下，落地声能照出脚边的路。"),5.27f);break;
    case ECue::Pulse:Playback(TEXT("Relay"),.16f);break;
    case ECue::Silent:Playback(TEXT("Snap"),.31f);break;
    case ECue::Lost:
        BaySound(TEXT("SwitchArc"),FVector(937,433,115),.91f);
        Say(TEXT("灯没亮。耳机里全是杂音。"),2.91f);break;
    case ECue::Restored:Playback(TEXT("Snap"),.42f);break;
    case ECue::Mimic:
        BaySound(TEXT("Pages"),At+FVector(-246,Booth.Source*338.,0),.81f);break;
    case ECue::Close:
        BaySound(TEXT("DullerBreath"),At+FVector(-114.,Booth.Source*103.,34.),.58f);break;
    case ECue::Calm:Playback(TEXT("Drape"),.23f);break;
    case ECue::Free:
        BaySound(TEXT("DeckTape"),FVector(812,-1324,105),.82f);
        Say(TEXT("那阵喘气声留在了空房间里。"));break;
    case ECue::Rattle:
        BaySound(TEXT("Rattle"),FVector(2707,0,-110),.72f);
        Say(Action+TEXT("  关掉测距，站住听。另一串脚步停下后再转。"),4.75f);break;
    case ECue::Set:
        BaySound(TEXT("Crank"),FVector(2707,0,-110),.69f);
        Say(TEXT("门往外开。往后退一步。"),3.4f);break;
    case ECue::Broadcast:
        Playback(TEXT("OpenLatch"),.62f);
        BaySound(TEXT("DeckTape"),FVector(3548,-111,-94),.86f);
        Say(Booth.Source<0?TEXT("左声道接通了。有人在总机那头关上了门。"):TEXT("右声道接通了。有人在总机那头关上了门。"),4.1f);break;
    case ECue::Erased:
        Playback(TEXT("Discard"),.67f);Say(TEXT("磁带转到了头。这一次，耳机里只有海浪。"),4.1f);break;
    default:break;
    }
}

void ADADesk::EchoStep(bool Running,bool Landing) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    if(Booth.Done())return;
    const auto Feet=Agent->GetActorLocation()-FVector(0.,0.,78.);
    if(Feet.X>0. && !(InCrew() && HasAuthority() && Landing)) {
        Booth.Foot(Landing?.44:Running?.28:Agent->bIsCrouched?.033:.09);
        if(Landing)Booth.Impact(0.);
    }
    BaySound(TEXT("Boots"),Feet,Landing?.62f:Running?.43f:Agent->bIsCrouched?.07f:.21f);
    if(Booth.Follow && !Booth.CatchSet && !Booth.Unlocked)
        BaySound(TEXT("Boots"),Feet+FVector(-198.,Booth.Source*256.,11.),.29f);
}

void ADADesk::TickEcho(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto At=Agent->GetActorLocation();
    const bool Moving=Agent->GetVelocity().SizeSquared2D()>100.;
    const double Before=Booth.Tail;
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.f));
    const double Radius=Agent->GetCapsuleComponent()->GetScaledCapsuleRadius()*.01;
    for(int I=0;I<Steps;++I) {
        const double Previous=Booth.Open;
        EchoEvent(Booth.Tick(double(Dt)/Steps,At.X>120.,Moving));
        if(!Booth.Resist(At.X*.01,At.Y*.01,Radius,Previous) && Previous<1. && Booth.Open==1.)
            Say(TEXT("按住 ")+Binding(TEXT("Duck")).GetDisplayName().ToString()+
                TEXT(" 蹲着过，别磕到门框。"),5.6f);
    }
    LocalEcho(Before);
}

void ADADesk::LocalEcho(double Before) {
    const auto At=GetPawn()->GetActorLocation();
    if(At.X> -200 && !EchoReminder && !Booth.Wearing) {
        EchoReminder=true;Say(TEXT("巡检灯照不进来。回去拿桌上的耳机。"));
    }
    PoseEcho();
    if(!Booth.Done() && At.X>1590 && Booth.Time>=NextSurf) {
        NextSurf=Booth.Time+7.7;
        BaySound(TEXT("Surf"),FVector(2850.,18.,-129.),.55f);
    }
    if(Booth.Done() && Before<2.05 && Booth.Tail>=2.05) {
        if(Booth.Choice==EReel::Air)BaySound(TEXT("ShutLatch"),FVector(3632.,Booth.Source*91.,-90.),.84f);
        else BaySound(TEXT("Surf"),FVector(3599.,0.,-91.),.73f);
    }
    if(!InCrew() && Booth.Done() && Booth.Tail>=4.)Show(Page::End);
}

void ADADesk::PoseEcho() {
    DisplayEchoSockets();
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const double X=Agent->GetActorLocation().X;
    Agent->AbsorbLight(X> -205.);
    if(EchoGlass) {
        EchoGlass->SetScalarParameterValue(TEXT("Dark"),FMath::SmoothStep(-290.,-56.,X));
        EchoGlass->SetScalarParameterValue(TEXT("Sweep"),Booth.Phase/Booth.Sweep);
        EchoGlass->SetScalarParameterValue(TEXT("Listen"),Booth.Audible()?1.f:0.f);
        EchoGlass->SetScalarParameterValue(TEXT("Gain"),Booth.Noise);
        EchoGlass->SetScalarParameterValue(TEXT("Heel"),Booth.Ringing()?float(Booth.Heel/Booth.Decay):0.f);
        EchoGlass->SetScalarParameterValue(TEXT("Contact"),float(Booth.Contact));
    }
    // In a room, leave the pickup at the desk for the next listener.
    if(auto* Phones=Landmark(TEXT("EchoPhones"));!InCrew() && Phones && Phones->IsHidden()!=Booth.Wearing) {
        Phones->SetActorHiddenInGame(Booth.Wearing);
        Phones->SetActorEnableCollision(!Booth.Wearing);
    }
    const FVector Pivot(2733.5,-115.5,-110.);
    const FQuat Swing(FVector::ZAxisVector,Booth.Swing(Booth.Open));
    const FQuat Twist(FVector::XAxisVector,2.*PI*FMath::SmoothStep(0.,.44,Booth.Open));
    for(FName Id:{FName(TEXT("EchoSteel")),FName(TEXT("EchoWheel"))}) {
        if(const auto* Part=ErgParts.Find(Id))if(auto* Leaf=Part->Actor.Get()) {
            const auto Rest=Part->Rest;
            Leaf->SetActorLocationAndRotation(Pivot+Swing.RotateVector(Rest.GetLocation()-Pivot),
                Swing*(Id==TEXT("EchoWheel")?Twist*Rest.GetRotation():Rest.GetRotation()));
        }
    }
    if(Booth.Done() && Agent->GetCharacterMovement()->MovementMode!=MOVE_None)
        Agent->GetCharacterMovement()->DisableMovement();
}

FString ADADesk::ReelTitle() const {
    return Booth.Choice==EReel::Wipe?TEXT("Level 6   /   空白母带"):TEXT("Level 6   /   送回总机");
}

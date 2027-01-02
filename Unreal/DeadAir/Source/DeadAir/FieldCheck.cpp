#include "DAStation.h"
#if WITH_EDITOR
#include "DAPursuer.h"
#include "InputKeyEventArgs.h"
#include "Components/AudioComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

// Run in an isolated L000 editor game. Exercise real character movement first,
// then leave the listener still for four spatially separated mixer samples.
void ADADesk::CheckField(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent || !Hunter || !Hunter->Ready() || !Agent->TreadLeft || !Agent->TreadRight || !Agent->Heel) {
        UE_LOG(LogTemp,Error,TEXT("FieldCheck missing player, pursuer or foot recordings"));
        FPlatformMisc::RequestExitWithStatus(false,1);return;
    }
    static int ProbeStage=0;
    static double Age=0,Base=0,Peak=0,Off=0,Hang=0;
    static float Low=1.f,Recovery=0.f;
    Age+=Dt;
    auto Key=[&](const TCHAR* Action,EInputEvent Event) {
        InputKey(FInputKeyEventArgs(nullptr,FInputDeviceId::CreateFromInternalId(0),Binding(Action),
            Event,Event==IE_Pressed?1.f:0.f,false,FPlatformTime::Cycles64()));
    };
    // -DAFieldCheck -DACornerView, fixed at 30 Hz. Keep the same pose through
    // exposure settling, the real cue, and recovery. No exposure overrides.
    if(FParse::Param(FCommandLine::Get(),TEXT("DACornerView"))) {
        if(ProbeStage==0) {
            Agent->SetActorLocation({1200.,2640.,92.},false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator(9.,174.,0.));
            Hunter->Portrait({720.,2940.,0.},FRotator::ZeroRotator);
            ProbeStage=1;
        }
        if(Age>=2.) {
            TickCornerLight(Dt);
            if(DippingLamp!=INDEX_NONE)ProbeStage=2;
        }
        if(Age>3.7) {
            const bool Passed=ProbeStage==2 && DippingLamp==INDEX_NONE && !DipArmed;
            UE_LOG(LogTemp,Display,TEXT("CornerView hidden approach and recovery %s"),Passed?TEXT("PASS"):TEXT("FAIL"));
            FPlatformMisc::RequestExitWithStatus(false,Passed?0:1);
        }
        return;
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("DACatchCheck"))) {
        if(ProbeStage==0) {
            Agent->SetActorLocation({892.,2630.,92.},false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator(-4.,0.,0.));
            Hunter->Portrait(FVector(1088.,2630.,0.),FRotator(0,180,0));
            Agent->CollectTorch(true);
            ProbeStage=1;
        }
        if(ProbeStage==1 && Age>.63) {
            TickHunt(Dt);
            if(Agent->Capture.Style)ProbeStage=2;
        } else if(ProbeStage==2 && Agent->TakeAge()>DAFinal::Cut) {
            const bool Ok=Agent->Remains.Num()==6 && Agent->Drops.Num()==61 && !Agent->Suit->IsVisible() &&
                !Hunter->Executing() && Agent->Capture.Style==DAFinal::Hands;
            Agent->ResetContact();
            if(Ok && Agent->Remains.IsEmpty() && Agent->Suit->IsVisible() && !Agent->Capture.Style) {
                UE_LOG(LogTemp,Display,TEXT("CaptureCheck real contact, burst, release and reset PASS"));
                FPlatformMisc::RequestExitWithStatus(false,0);
            } else {
                UE_LOG(LogTemp,Error,TEXT("CaptureCheck bad release"));
                FPlatformMisc::RequestExitWithStatus(false,1);
            }
            return;
        }
        if(Age>8.) {
            UE_LOG(LogTemp,Error,TEXT("CaptureCheck no contact"));
            FPlatformMisc::RequestExitWithStatus(false,1);
        }
        return;
    }
    if(ProbeStage==0) {
        if(MusicBox)MusicBox->Stop();
        Agent->SetActorLocation({699.,2637.,92.},false,nullptr,ETeleportType::TeleportPhysics);
        SetControlRotation(FRotator(0,0,0));
        ProbeStage=1;
    } else if(ProbeStage==1 && Age>.8) {
        Agent->Stamina=.64f; // avoid saturating recovery at 100%
        Key(TEXT("Forward"),IE_Pressed);Key(TEXT("Run"),IE_Pressed);ProbeStage=2;
    } else if(ProbeStage==2 && Age>1.54) {
        Base=Agent->GetActorLocation().Z;
        Key(TEXT("Jump"),IE_Pressed);
        Low=Agent->Stamina;ProbeStage=3;
    } else if(ProbeStage==3 && Agent->GetCharacterMovement()->IsFalling()) {
        Off=Age-Dt;
        Key(TEXT("Jump"),IE_Released);ProbeStage=4;
    } else if(ProbeStage==4) {
        Peak=FMath::Max(Peak,Agent->GetActorLocation().Z-Base);
        if(Agent->GetCharacterMovement()->IsMovingOnGround()) {
            Hang=Age-Off;Recovery=Agent->Stamina-Low;ProbeStage=5;
        }
    } else if(ProbeStage==5 && Age>2.75) {
        Key(TEXT("Run"),IE_Released);Key(TEXT("Forward"),IE_Released);ProbeStage=6;
        UE_LOG(LogTemp,Display,TEXT("FieldCheck stopped at %.3f, apex=%.2f cm air=%.3f s stamina=%.3f recovery=%.3f"),
            GetWorld()->GetTimeSeconds(),Peak,Hang,Low,Recovery);
    } else if(ProbeStage>=6 && ProbeStage<=10 && Age>4.+(ProbeStage-6)*1.25) {
        const int I=ProbeStage-6;
        const FVector Source=Agent->GetActorLocation()+FVector(I%2==0?1140.:235.,0.,-90.);
        FieldPrefs.FootVolume=I==4?0.f:1.f;
        Hunter->TestPlant(Source,I>=2);
        UE_LOG(LogTemp,Display,TEXT("FieldCheck step %d at %.3f mixer=%d"),I,GetWorld()->GetTimeSeconds(),GetWorld()->AllowAudioPlayback());
        ++ProbeStage;
    }
    static float Left=0,Right=0,Level=0;
    if(Age>3. && Age<4. && ProbeStage==6) {
        if(Age<3.23)Key(TEXT("LeanLeft"),IE_Pressed);
        else if(Age<3.58){Key(TEXT("LeanLeft"),IE_Released);Key(TEXT("LeanRight"),IE_Pressed);}
        else Key(TEXT("LeanRight"),IE_Released);
        FMinimalViewInfo POV;
        Agent->CalcCamera(Dt,POV);
        Left=FMath::Min(Left,float(POV.Rotation.Roll));
        Right=FMath::Max(Right,float(POV.Rotation.Roll));
        Level=POV.Rotation.Roll;
    }
    if(Age>10.6) {
        UE_LOG(LogTemp,Display,TEXT("FieldCheck lean %.2f / %.2f / rest %.2f"),Left,Right,Level);
        const bool Ok=ProbeStage==11 && Peak>83. && Peak<90. && Hang>.47 && Hang<.56 && Low<.99f && Recovery>.04f && Left<-7.f && Right>7.f && FMath::Abs(Level)<.4f;
        if(Ok) {UE_LOG(LogTemp,Display,TEXT("FieldCheck sprint, jump, recovery and stop PASS"));}
        else {UE_LOG(LogTemp,Error,TEXT("FieldCheck invalid movement stage %d"),ProbeStage);}
        FPlatformMisc::RequestExitWithStatus(false,Ok?0:1);
    }
}
#endif

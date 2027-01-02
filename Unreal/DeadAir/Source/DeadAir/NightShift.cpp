#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraActor.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundBase.h"

// NightShift is a separate hotel set. Nothing here can query a puzzle,
// acquire a player or survive travel. Absolute times keep the lamps, footsteps
// and the moving silhouette together even on a slow first frame.
struct FDANightSet {
    float Time=0;
    TWeakObjectPtr<ADAPursuer> Visitor;
    TWeakObjectPtr<UStaticMeshComponent> Pendant;
    TWeakObjectPtr<UPointLightComponent> Lamps[4],Desk,Spill;
    TWeakObjectPtr<USpotLightComponent> Shaft;
    TWeakObjectPtr<USoundBase> Switch,Phone,Creak;
};
void ADADesk::StartNight() {
    auto* World=GetWorld();
    if(auto* Person=Cast<ADAOperator>(GetPawn())) {
        Person->GetCharacterMovement()->DisableMovement();
        Person->SetActorHiddenInGame(true);
        Person->SetActorEnableCollision(false);
    }
    NightSet=MakeShared<FDANightSet>();
    auto& Set=*NightSet;
    auto* Camera=World->SpawnActor<ACameraActor>();
    NightLens=Camera;
    bAutoManageActiveCameraTarget=false;
    auto* Lens=Camera->GetCameraComponent();
    Lens->bConstrainAspectRatio=false;
    Lens->SetFieldOfView(69.f);
    auto& Post=Lens->PostProcessSettings;
#define NIGHT_SETTING(Field,Value) Post.bOverride_##Field=true;Post.Field=Value
    NIGHT_SETTING(AutoExposureMinBrightness,3.33f);
    NIGHT_SETTING(AutoExposureMaxBrightness,3.58f);
    NIGHT_SETTING(AutoExposureBias,-.59f);
    NIGHT_SETTING(IndirectLightingIntensity,.49f);
    NIGHT_SETTING(ColorSaturation,FVector4(1.,1.,1.,.89));
    NIGHT_SETTING(ColorContrast,FVector4(1.,1.,1.,1.12));
    NIGHT_SETTING(ColorGammaShadows,FVector4(1.,1.,1.,1.05));
    NIGHT_SETTING(WhiteTemp,5900.f);
    NIGHT_SETTING(FilmGrainIntensity,.16f);
    NIGHT_SETTING(BloomIntensity,.32f);
    NIGHT_SETTING(BloomThreshold,1.15f);
    NIGHT_SETTING(VignetteIntensity,0.f);
    NIGHT_SETTING(LensFlareIntensity,0.f);
    NIGHT_SETTING(MotionBlurAmount,0.f);
    NIGHT_SETTING(DepthOfFieldFstop,6.8f);
    NIGHT_SETTING(DepthOfFieldFocalDistance,520.f);
    NIGHT_SETTING(AmbientOcclusionIntensity,.89f);
#undef NIGHT_SETTING
    auto* Mist=World->SpawnActor<AExponentialHeightFog>()->GetComponent();
    Mist->SetFogDensity(.094f);
    Mist->SetFogInscatteringColor(FLinearColor(.043,.093,.105));
    Mist->SetStartDistance(290.f);
    Mist->SetVolumetricFog(true);
    Mist->SetVolumetricFogExtinctionScale(2.71f);
    Mist->SetVolumetricFogScatteringDistribution(.38f);
    Mist->SetVolumetricFogDistance(3500.f);
    Mist->SetVolumetricFogAlbedo(FColor(203,205,212));
    auto* SetPiece=World->SpawnActor<AActor>();
    auto Mesh=[&](UStaticMesh* Source,FVector Position,double Yaw,FVector Scale) {
        auto* Object=NewObject<UStaticMeshComponent>(SetPiece);
        Object->SetMobility(EComponentMobility::Movable);
        Object->SetGenerateOverlapEvents(false);
        Object->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Object->SetStaticMesh(Source);
        Object->SetWorldTransform(FTransform(FRotator(0,Yaw,0),Position,Scale));
        Object->RegisterComponent();
        return Object;
    };
    auto Prop=[&](const TCHAR* Group,const TCHAR* Key,FVector Position,double Yaw=0.,FVector Scale=FVector(1.)) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/%s/%s/%s/StaticMeshes/%s.%s"),Group,Key,Key,Key,Key);
        return Mesh(LoadObject<UStaticMesh>(nullptr,*Path),Position,Yaw,Scale);
    };
    auto* Cube=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube"));
    auto Wall=[&](const TCHAR* Name,FVector At,FVector Size) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Surfaces/M_%s.M_%s"),Name,Name);
        Mesh(Cube,At,0,Size*.01)->SetMaterial(0,LoadObject<UMaterialInterface>(nullptr,*Path));
    };
    auto Light=[&](FVector Where,FLinearColor Tint,float Luminance,float Radius,bool Shadows=false) {
        auto* L=NewObject<UPointLightComponent>(SetPiece);
        L->SetMobility(EComponentMobility::Movable);
        L->SetWorldLocation(Where);
        L->SetIntensityUnits(ELightUnits::Lumens);
        L->SetLightColor(Tint);
        L->SetIntensity(Luminance);
        L->SetAttenuationRadius(Radius);
        L->SetSourceRadius(7);
        L->SetCastShadows(Shadows);
        L->SetCastVolumetricShadow(Shadows);
        L->SetVolumetricScatteringIntensity(.69f);
        L->RegisterComponent();
        return L;
    };
    const FLinearColor Gold(1.f,.325f,.098f),Moon(.23f,.54f,.69f);
    for(int I=0;I<7;++I) {
        const double X=I*400.;
        for(int Side:{-1,1}) {
            const double Y=Side*200.;
            Prop(TEXT("Hotel"),TEXT("Inlay"),{X,Y,-2.9});
            Prop(TEXT("Hotel"),TEXT("Coffer"),{X,Y,597.});
            const double Facing=Side>0?180.:0.;
            const bool Window=Side<0 && (I==1 || I==3 || I==5);
            Prop(TEXT("Hotel"),Window?TEXT("CornicedBay"):TEXT("Marble"),{X,Y*2.,0.},Facing);
            if(Window) {
                Prop(TEXT("Suburb"),TEXT("Drapes"),{X,-365.,38.},0.,{1.46,1.,1.84});
                Light({X,-344.,297.},Moon,I==1?1360:2730,734,true);
            } else if(Side>0 && I%2) {
                Prop(TEXT("Hotel"),TEXT("Tulip"),{X,377.,199.},180.);
                Light({X,338.,226.},Gold,310,416);
            }
        }
        if(I<6)Prop(TEXT("Hotel"),TEXT("Crimson"),{X,0.,.45},90.,{1.02,1.,1.});
        if(I>0 && I<6)for(int S:{-1,1})
            Prop(TEXT("Hotel"),TEXT("Flute"),{X-110,269.*S,0.});
    }
    Wall(TEXT("WakeOak"),{1200,0,648},{2810,867,12});
    for(int S:{-1,1}) {
        Wall(TEXT("Brocade"),{1200,430.*S,290},{2840,18,620});
        Wall(TEXT("Brocade"),{2140,274.*S,179},{46,323,364});
        Prop(TEXT("Hotel"),TEXT("Marble"),{2140,312.*S,0},90.);
    }
    Wall(TEXT("Brocade"),{2140,0,472},{52,814,318});
    Wall(TEXT("Brocade"),{2780,0,300},{22,842,624});
    Prop(TEXT("Hotel"),TEXT("Inlay"),{2600,0,-2.9});
    Prop(TEXT("Hotel"),TEXT("LiftHall"),{2666,0,0},90.);
    for(int S:{-1,1}) {
        Prop(TEXT("Hotel"),TEXT("Flute"),{2097,139.*S,0.},0.,FVector(.83));
        Prop(TEXT("Hotel"),TEXT("Tulip"),{2090,197.*S,202.},90.);
        Light({2060,197.*S,214.},Gold,218,346);
    }
    Wall(TEXT("WakeOak"),{2110,0,320},{18,813,23});
    Light({2330,0,165},FLinearColor(.23f,.68f,.75f),3360,720,true);
    for(int I=0;I<4;++I) {
        const double X=414.+I*513.;
        Wall(TEXT("Rail"),{X,0,507},{3.5,3.5,220});
        auto* Fixture=Prop(TEXT("Farm"),TEXT("Pendant"),{X,0,313},11.,FVector(1.25));
        if(I==0)Set.Pendant=Fixture;
        Set.Lamps[I]=Light({X,0,304},Gold,1200,804,true);
    }
    Prop(TEXT("Home"),TEXT("Lounge"),{640,173,0},138.);
    Prop(TEXT("Props"),TEXT("Suitcase"),{544,151,0},-24.);
    Prop(TEXT("Home"),TEXT("Planter"),{1040,322,0},0.,FVector(1.84));
    Prop(TEXT("Props"),TEXT("Trolley"),{1460,-130,0},-38.);
    Prop(TEXT("Hotel"),TEXT("Linen"),{1535,-205,0},22.);
    Prop(TEXT("Home"),TEXT("Books"),{442,-284,0},-18.);
    Prop(TEXT("Home"),TEXT("Lounge"),{860,-228,0},31.);
    // The receiver, book and desk lamp live in the near focal plane.
    Prop(TEXT("Props"),TEXT("Desk"),{159,102,0},180.);
    Prop(TEXT("Props"),TEXT("Phone"),{123,81,78.9},111.,FVector(.58));
    Prop(TEXT("Dispatch"),TEXT("ShiftBook"),{98,65,78.9},153.);
    Prop(TEXT("Hotel"),TEXT("Taper"),{193,93,78.9},-18.,FVector(.98));
    Prop(TEXT("Dispatch"),TEXT("DeskClock"),{166,74,78.9},126.);
    Set.Desk=Light({183,96,143},Gold,264,278,true);
    Light({86,49,117},FLinearColor(.71f,.68f,.53f),39,136);
    // Angled moonlight grazes the column and picks up the moving figure's
    // outline. The cone is a real shadow-casting light, including in DX11.
    auto* Shaft=NewObject<USpotLightComponent>(SetPiece);
    Shaft->SetMobility(EComponentMobility::Movable);
    Shaft->SetWorldLocationAndRotation({520,-318,372},FRotator(-33,98,0));
    Shaft->SetIntensityUnits(ELightUnits::Lumens);
    Shaft->SetInnerConeAngle(8.f);
    Shaft->SetOuterConeAngle(26.f);
    Shaft->SetLightColor(Moon);
    Shaft->SetAttenuationRadius(1100);
    Shaft->SetSourceRadius(11);
    Shaft->SetIntensity(1730.f);
    Shaft->SetCastShadows(true);
    Shaft->SetCastVolumetricShadow(true);
    Shaft->SetVolumetricScatteringIntensity(3.6f);
    Shaft->RegisterComponent();
    Set.Shaft=Shaft;
    Set.Spill=Light({474,-122,465},Moon,360,627);
    Light({50,-194,262},Moon,118,471);
    // Place a cool backlight low behind the bend, out of view from the lens.
    auto* Back=Light({827,61,109},Moon,614,709,true);
    Back->SetVolumetricScatteringIntensity(2.3f);
    Set.Visitor=World->SpawnActor<ADAPursuer>();
    if(Set.Visitor.IsValid() && !Set.Visitor->Mirror(GetPawn(),ECastRole::Wire,{1360,-336,1},125.,false,.033f,0,0))
        Set.Visitor->Destroy();
    // Use only the recordings already licensed and cooked with the game.
    RoomTone=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Room005.Room005"));
    if(RoomTone)MusicBox=UGameplayStatics::SpawnSound2D(this,RoomTone,.37f);
    Set.Switch=Relay;
    Set.Phone=Bell;
    Rewind=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/OakCreak.OakCreak"));
    Set.Creak=Rewind;
    TickNight(0.f);
    SetViewTarget(Camera);
}

void ADADesk::TickNight(float Dt) {
    if(!NightSet || !NightLens.IsValid())return;
    auto& Set=*NightSet;
    Set.Time+=FMath::Min(.15f,Dt);
    const float T=Set.Time;
    const float Cycle=FMath::Fmod(T,26.f);
    const float Old=Cycle-FMath::Min(.15f,Dt);
    const float Rail=FMath::Sin(.212f*T-.84f);
    const float Slide=FMath::Sin(.314f*T+.7f);
    NightLens->SetActorLocationAndRotation({-26.+19*Rail,36.+12*Slide,123.+3.*Rail},
        FRotator(-4.6+.85*Rail,-11.1-1.46*Slide,0.));
    const float Arc=FMath::Sin(T*1.74f)*(.079f+.043f*FMath::Sin(.53f*T));
    if(Set.Pendant.IsValid())
        Set.Pendant->SetWorldLocationAndRotation({414,214.*FMath::Sin(Arc),527.-214.*FMath::Cos(Arc)},FRotator(0,11,FMath::RadiansToDegrees(Arc)));
    auto Cue=[&](float When,TWeakObjectPtr<USoundBase> Sound,float Gain,float Pitch) {
        if(Old<When && Cycle>=When && Sound.IsValid())UGameplayStatics::PlaySound2D(this,Sound.Get(),Gain,Pitch);
    };
    Cue(1.4f,Set.Creak,.29f,.82f);
    Cue(3.4f,Set.Phone,.21f,.89f);
    Cue(8.55f,Set.Switch,.23f,.72f);
    Cue(12.3f,Set.Switch,.33f,.8f);
    Cue(18.6f,Set.Creak,.34f,.76f);
    Cue(22.9f,Set.Phone,.18f,.83f);
    for(int I=0;I<4;++I) {
        if(!Set.Lamps[I].IsValid())continue;
        const float Trip=5.85f-I*.97f;
        const float Restore=12.3f+I*.76f;
        Cue(Trip,Set.Switch,.28f-.042f*I,.91f+I*.06f);
        float Luminance=1.f+.035f*FMath::Sin(2.73f*T+I);
        if(Cycle>Trip && Cycle<Restore)Luminance=(Cycle<Trip+.38f && Cycle>Trip+.21f)?.55f:.023f;
        Set.Lamps[I]->SetIntensity((I==0?770.f:856.f)*Luminance);
        if(I==0)Set.Lamps[I]->SetWorldLocation({414,222.*FMath::Sin(Arc),304});
    }
    if(Set.Desk.IsValid())Set.Desk->SetIntensity(Cycle>8.55f && Cycle<11.2f?12.f:213.f+6*FMath::Sin(T*2.4f));
    if(Set.Spill.IsValid())Set.Spill->SetIntensity(320.f+185.f*FMath::Sin(.59f*T));
    if(Set.Shaft.IsValid())Set.Shaft->SetIntensity(1750.f+410.f*FMath::Sin(.42f*T));
    if(Set.Visitor.IsValid()) {
        // Approach along the runner, stop to listen, slip behind the right
        // colonnade. Return out of shot, then cross the rear arch on foot.
        const float Walk=FMath::Clamp((Cycle-.15f)/7.5f,0.f,1.f);
        const float Leave=FMath::SmoothStep(9.1f,11.7f,Cycle);
        const float Cross=FMath::SmoothStep(17.f,21.7f,Cycle);
        const bool Rear=Cycle>=14.f;
        const FVector Feet=Rear?FVector(1730.,334.-668.*Cross,1.):
            FVector(1360.-975.*Walk+11.*Leave,-336.+339.*FMath::SmoothStep(0.f,.31f,Walk)+338.*Leave,1.);
        const double Yaw=Rear?-90.:125.+55.*FMath::SmoothStep(.1f,.33f,Walk)-108.*FMath::SmoothStep(8.7f,9.8f,Cycle);
        const bool Hidden=(Cycle>11.5f && Cycle<17.f) || Cycle>21.5f;
        Set.Visitor->SetActorHiddenInGame(Hidden);
        if(Hidden)Set.Visitor->SetActorLocation(Feet);
        else Set.Visitor->Mirror(GetPawn(),ECastRole::Wire,Feet,Yaw,false,Dt,0,0);
    }
}

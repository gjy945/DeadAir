#include "DAStation.h"
#include "DAPursuer.h"
#include "Components/AudioComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/RectLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/Light.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
UPointLightComponent* MakePilot(AActor* Owner) {
    if(!Owner)return nullptr;
    auto* Pilot=NewObject<UPointLightComponent>(Owner);
    Pilot->SetMobility(EComponentMobility::Movable);
    Pilot->SetCastShadows(false);
    Pilot->SetIntensityUnits(ELightUnits::Lumens);
    Pilot->SetIntensity(0.f);
    Pilot->SetSourceRadius(2.f);
    Pilot->SetAttenuationRadius(52.f);
    Pilot->SetLightColor(FLinearColor(1.f,.31f,.063f));
    Pilot->SetVolumetricScatteringIntensity(0.f);
    Pilot->SetVisibility(false);
    Pilot->RegisterComponent();
    return Pilot;
}
void SetPilot(UPointLightComponent* Pilot,float Power) {
    if(!IsValid(Pilot))return;
    Pilot->SetIntensity(Power);
    Pilot->SetVisibility(Power>0.f);
}
}

void ADADesk::CacheExchange() {
    // Keep references to the real fittings. Never scan the hall or allocate
    // another material on each breaker pull or ring.
    static const FName Lines[]={TEXT("Call"),TEXT("Recorder"),TEXT("West"),TEXT("East"),TEXT("Seam")};
    UInstancedStaticMeshComponent* Run=nullptr;
    TArray<ULightComponent*> Spills;
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(It->ActorHasTag(TEXT("Bank"))) {
            if(auto* Fixture=Cast<ALight>(*It))BankLights.Add(Fixture->GetLightComponent());
        } else if(It->ActorHasTag(TEXT("ExchangeBank"))) {
            if(auto* Fixture=It->FindComponentByClass<UStaticMeshComponent>())
                BankGlass=Fixture->CreateDynamicMaterialInstance(1);
        } else if(It->ActorHasTag(TEXT("ExchangeRun"))) {
            Run=It->FindComponentByClass<UInstancedStaticMeshComponent>();
        } else if(auto* Fixture=Cast<ALight>(*It)) {
            auto* Light=Fixture->GetLightComponent();
            if(It->ActorHasTag(TEXT("Spill")))Spills.Add(Light);
            else if(Light->IsA<URectLightComponent>() && FMath::Abs(Light->GetComponentLocation().Z-319.)<4.) {
                auto& Lamp=HallLamps.AddDefaulted_GetRef();
                Lamp.Direct=Light;
                Lamp.DirectLumens=Light->Intensity;
            }
        } else for(const FName Tag:Lines) {
            if(!It->ActorHasTag(Tag))continue;
            ExchangeStations.Add(Tag,*It);
            if(Tag==TEXT("Seam")) {Panel=*It;ClosedPosition=Panel->GetActorLocation();}
            break;
        }
    }
    for(auto& Lamp:HallLamps)for(auto* Fill:Spills) {
        if(FVector::Dist2D(Fill->GetComponentLocation(),Lamp.Direct->GetComponentLocation())>1.)continue;
        Lamp.Spill=Fill;
        Lamp.SpillLumens=Fill->Intensity;
        break;
    }
    CacheHallTubes(Run);
    // Apply falloff before the first sample. The desk speaker is audible
    // nearby while a teammate at the other end hears the physical phone.
    auto Range=[this](float Inner,float Falloff) {
        auto* Asset=NewObject<USoundAttenuation>(this);
        auto& Shape=Asset->Attenuation;
        Shape.bSpatialize=true;
        Shape.bAttenuate=true;
        Shape.AttenuationShapeExtents.X=Inner;
        Shape.FalloffDistance=Falloff;
        return Asset;
    };
    ReceiverRange=Range(190.f,3400.f);
    SpeakerRange=Range(118.f,810.f);
    auto* Deck=ExchangeStations.FindRef(TEXT("Recorder")).Get();
    DeckMeter=MakePilot(Deck);
    if(DeckMeter)DeckMeter->SetWorldLocation(Deck->GetActorLocation()+FVector(-12.,-9.,19.));
    LineMeter=MakePilot(ExchangeStations.FindRef(TEXT("Call")).Get());
}

void ADADesk::ApplyExchangePower() {
    for(const auto& Lamp:BankLights)if(Lamp.IsValid())Lamp->SetVisibility(!Line.Quiet);
    if(BankGlass)BankGlass->SetScalarParameterValue(TEXT("Mains"),Line.Quiet?0.f:1.f);
}

void ADADesk::StopExchangeCue() {
    Chimes={};
    if(IsValid(Signal))Signal->Stop();
    if(IsValid(RecorderSignal))RecorderSignal->Stop();
    SetPilot(DeckMeter,0.f);
    SetPilot(LineMeter,0.f);
}

void ADADesk::Ring(FName Tag) {
    StopExchangeCue();
    if(Tag.IsNone())return;
    NextRing=GetWorld()->GetTimeSeconds()+2.7f;
    AActor* Phone=ExchangeStations.FindRef(Tag).Get();
    if(Phone && Bell)
        Signal=UGameplayStatics::SpawnSoundAtLocation(this,Bell,Phone->GetActorLocation(),
            FRotator::ZeroRotator,1.f,1.f,0.f,ReceiverRange);
}

void ADADesk::StartExchangeCue(DAPatch::RingCode Code) {
    if(Line.Patched || Line.Open || !Chimes.Start(Code,GetWorld()->GetTimeSeconds()))return;
    StrikeExchangeCue();
}
void ADADesk::StrikeExchangeCue() {
    using DAPatch::RingCode;
    const bool Return=Chimes.Code==RingCode::ReturnCall;
    const FName Tag=Return?TEXT("Call"):Chimes.Code==RingCode::Pair?TEXT("East"):TEXT("West");
    auto* Phone=ExchangeStations.FindRef(Tag).Get();
    auto* Deck=ExchangeStations.FindRef(TEXT("Recorder")).Get();
    if(!Phone || !Deck)return;
    const FVector Place=Phone->GetActorLocation();
    if(LineMeter)LineMeter->SetWorldLocation(Place+Phone->GetActorRightVector()*13.+FVector(0.,0.,18.));
    SetPilot(LineMeter,9.f);
    SetPilot(DeckMeter,Return?1.5f:6.f);
    if(IsValid(Signal))Signal->Stop();
    if(IsValid(RecorderSignal))RecorderSignal->Stop();
    if(Bell) {
        Signal=UGameplayStatics::SpawnSoundAtLocation(this,Bell,Place,FRotator::ZeroRotator,
            1.f,1.f,0.f,ReceiverRange);
        if(!Return)RecorderSignal=UGameplayStatics::SpawnSoundAtLocation(this,Bell,Deck->GetActorLocation(),
            FRotator::ZeroRotator,.78f,1.f,0.f,SpeakerRange);
    }
    // Only the host can redirect an investigation. Hear() preserves a
    // confirmed pursuit and walks the normal collision-tested route.
    if(HasAuthority() && Hunter) {
        FVector Destination=Place+Phone->GetActorRightVector()*75.;
        Destination.Z=0.;
        Hunter->Hear(Destination,7900.f);
    }
}
void ADADesk::TickExchangeCue() {
    if(!Chimes.Count)return;
    const double Now=GetWorld()->GetTimeSeconds();
    if(Chimes.Advance(Now)) {StrikeExchangeCue();return;}
    if(!DeckMeter || !DeckMeter->IsVisible())return;
    const float Strength=Chimes.Glow(Now);
    SetPilot(DeckMeter,Strength*(Chimes.Code==DAPatch::RingCode::ReturnCall?1.5f:6.f));
    SetPilot(LineMeter,Strength*9.f);
}

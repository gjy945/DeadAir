#include "DAStation.h"
#include "DAPursuer.h"
#include "Components/CapsuleComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "HAL/IConsoleManager.h"

namespace {
constexpr double TreadX=DAPower::TreadX, TreadY=DAPower::TreadY;
constexpr float MistNear=30.f;
IConsoleVariable* MistDistance() {
    static auto* CVar=IConsoleManager::Get().FindConsoleVariable(TEXT("r.LocalFogVolume.GlobalStartDistance"));
    return CVar;
}
}

bool ADADesk::WeighsOnTread(const ADAOperator* Agent) {
    if(!Agent || Agent->OnFilm())return false;
    const auto Here=Agent->GetActorLocation();
    return DAPower::OnTread(Here.X,Here.Y,Here.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight(),
        Agent->GetCharacterMovement()->IsMovingOnGround(),!Agent->Fallen);
}

// The platform is recessed in the floor. The slab carries the collision, so
// even a late snapshot of the 3 cm spring travel cannot move a player's feet.
void ADADesk::InstallTread() {
    const auto ValveActor=Valve.Get();
    if(!ValveActor || !SyncLens[0].IsValid())return;
    TMap<FName,UStaticMeshComponent*> Parts;
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(!It->ActorHasTag(TEXT("SwitchroomDetail")))continue;
        if(auto* Part=It->FindComponentByClass<UStaticMeshComponent>())
            for(FName Tag:It->Tags)Parts.Add(Tag,Part);
    }
    auto Batch=[&](FName From,bool Moving=false) {
        const auto* Source=Parts.FindRef(From);
        if(!Source || !Source->GetStaticMesh())return static_cast<UInstancedStaticMeshComponent*>(nullptr);
        auto* Run=NewObject<UInstancedStaticMeshComponent>(ValveActor);
        Run->SetMobility(Moving?EComponentMobility::Movable:EComponentMobility::Static);
        Run->SetStaticMesh(Source->GetStaticMesh());
        for(int I=0;I<Source->GetNumMaterials();++I)Run->SetMaterial(I,Source->GetMaterial(I));
        Run->SetCanEverAffectNavigation(false);
        Run->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Run->SetGenerateOverlapEvents(false);
        Run->SetCastShadow(From!=TEXT("SyncLens0"));
        return Run;
    };
    auto* Metal=Batch(TEXT("Runners"));
    auto* Paint=Batch(TEXT("EndStops"));
    auto* Bolts=Batch(TEXT("RunnerBolts"));
    auto* Grid=Batch(TEXT("EndGrilles"),true);
    auto* Ribs=Batch(TEXT("Runners"),true);
    auto* Seal=Batch(TEXT("Graduations"),true);
    auto* Glass=Batch(TEXT("SyncLens0"),true);
    auto* Pipe=Batch(TEXT("Risers"));
    auto* Bypass=Batch(TEXT("ValveBodies"));
    auto* Rubber=Batch(TEXT("Graduations"));
    if(!Metal || !Paint || !Bolts || !Grid || !Glass || !Pipe || !Bypass || !Rubber || !Ribs || !Seal) {
        UE_LOG(LogTemp,Error,TEXT("Missing service parts for the exhaust pedal"));
        return;
    }
    auto Add=[](auto* Group,double X,double Y,double Z,double W,double L,double H,FRotator Rot=FRotator::ZeroRotator) {
        Group->AddInstance(FTransform(Rot,FVector(X,Y,Z),FVector(W,L,H)*.01));
    };
    // Grilles use their original power-house UVs. Face the slats up and
    // leave a narrow reveal where the sprung centre retracts into the curb.
    Add(Rubber,TreadX,TreadY,.31,203,157,.59);
    for(int I=-1;I<=1;++I)for(int J=-1;J<=1;++J)
        Add(Grid,TreadX+I*60,TreadY+J*46,1.3,107.5,63.,107.,FRotator(0,0,-90));
    for(double S:{-1.,1.}) {
        Add(Metal,TreadX+S*96,TreadY,1.72,11,160,3.4);
        Add(Metal,TreadX,TreadY+S*74.5,1.72,182,10,3.4);
        for(int I=-4;I<=4;++I) {
            Add(Paint,TreadX+I*19,TreadY+S*74.5,3.51,10,9,.28,FRotator(0,24,0));
            Add(Bolts,TreadX+S*96,TreadY+I*17.,3.6,2.9,2.9,.83);
        }
        for(int I=-1;I<=1;++I)Add(Glass,TreadX+S*96,TreadY+I*51.+8.,3.65,5,9,.84);
    }
    // Short steam manifold, three relief mouths, piping back to the vessel.
    for(int I=-1;I<=1;++I) {
        Add(Pipe,TreadX+59*I,TreadY-92,-6,72,72,18);
        Add(Rubber,TreadX+59*I,TreadY-92,11.63,9,9,.49);
    }
    Add(Pipe,TreadX,TreadY-92,2,51,51,103,FRotator(-90,0,0));
    for(int I=0;I<2;++I)Add(Pipe,TreadX+13,TreadY+174+I*192,1.75,39,39,99,FRotator(0,0,90));
    Add(Pipe,3533,3212,1.75,39,39,65,FRotator(0,0,90));
    Add(Pipe,3533,3273,32,63,63,36);
    Add(Metal,3533,3273,9,27,25,18);
    Add(Pipe,3490,3201,46,68,68,49);
    Add(Bypass,3490,3201,106,70,70,70,FRotator(0,140,0));
    Add(Pipe,3490,3201,196,68,68,79);
    for(int H:{57,134,206})Add(Metal,3490,3215,H,17,36,4);
    for(int I=0;I<5;++I)Add(Metal,TreadX+13,TreadY+139+I*76,5.65,15,4,1.1);
    // Retain the original manometer face. Add minor divisions and a pair
    // of brass stops at the back-pressure point. The moving arm sits above.
    for(int I=1;I<55;++I)if(I%5) {
        const FRotator Turn(-53.+286.*I/55.,-90,0);
        const auto Tip=FVector(3417.43,3299,186)+Turn.Vector()*19.9;
        Add(Rubber,Tip.X,Tip.Y,Tip.Z,1.62,.86,.38,Turn);
    }
    for(double Sign:{-1.,1.}) {
        const FRotator Turn(-53.+286.*DAPower::BackPressure+Sign*3.8,-90,0);
        const auto Tip=FVector(3417.16,3299,186)+Turn.Vector()*17.5;
        Add(Paint,Tip.X,Tip.Y,Tip.Z,6.6,.64,1.33,Turn);
        for(double Side:{-1.,1.})Add(Bolts,3418.,3299+Sign*17.1,186+Side*17.1,2.7,2.7,4.2,FRotator(90,0,0));
    }
    // The west face of the existing moving collision slab is at x=4996.
    // Ribs ride with it. Guides, countershaft and their fastenings stay put.
    for(int I=0;I<22;++I) {
        const double Z=11.+I*15.65;
        Add(Ribs,4994.,2132,Z,4.8,751,3.2,FRotator(-19,0,0));
        Add(Seal,4995.,2132,Z-2.2,2.4,752,1.3);
    }
    Add(Seal,4991,2132,5,14,755,8);
    for(int S:{-1,1}) {
        const double Side=2132+S*384;
        Add(Metal,4986,Side,185,24,24,370);
        Add(Metal,4974,Side,185,9,34,370);
        Add(Metal,4967,Side,365,46,42,78);
        for(int H=0;H<8;++H) {
            Add(Bolts,4969,Side,24+42*H,5.3,5.3,5.,FRotator(90,0,0));
            if(H<4)Add(Paint,4968,Side,38+31*H,2.,28,12,FRotator(0,0,29));
        }
        for(int H=0;H<3;++H)Add(Ribs,4991,2132+S*306,57+112*H,6.,13,12);
    }
    Add(Metal,4975,2132,396,69,834,47);
    for(int J=-1;J<=1;++J)Add(Pipe,4955,2132+J*242,365,119,119,126,FRotator(0,0,90));
    for(int J=0;J<6;++J)Add(Metal,4938,1802+J*127,396,6,9,51);
    for(auto* Run:{Metal,Paint,Bolts,Grid,Glass,Pipe,Rubber,Ribs,Seal})Run->RegisterComponent();
    RollingSteel=Ribs;
    DoorGasket=Seal;
    ExhaustGrates=Grid;
    ExhaustLenses=Glass;
    auto* Light=NewObject<UPointLightComponent>(ValveActor);
    Light->SetMobility(EComponentMobility::Movable);
    Light->SetWorldLocation(FVector(TreadX+38,TreadY-72,43));
    Light->SetIntensityUnits(ELightUnits::Lumens);
    Light->SetAttenuationRadius(319.f);
    Light->SetSourceRadius(17.f);
    Light->SetIntensity(0);
    Light->SetCastShadows(false);
    Light->RegisterComponent();
    ExhaustLight=Light;
    for(int I=0;I<UE_ARRAY_COUNT(Vapour);++I) {
        const bool Core=I>=5;
        auto* Mist=NewObject<ULocalFogVolumeComponent>(ValveActor);
        Mist->SetMobility(EComponentMobility::Movable);
        Mist->SetWorldLocation(FVector(TreadX,DAPower::JetY,16.));
        Mist->SetWorldScale3D(FVector(.06));
        // This renderer multiplies the radial and height coverages.
        // Zero height extinction would make even an opaque jet invisible.
        Mist->SetHeightFogExtinction(Core?1.91f:1.47f);
        Mist->SetHeightFogFalloff(.83f);
        Mist->SetRadialFogExtinction(Core?2.f:1.65f);
        Mist->SetFogAlbedo(FLinearColor(.82,.88,.93));
        Mist->SetFogEmissive(Core?FLinearColor(.77,.81,.86):FLinearColor(.26,.31,.35));
        Mist->SetVisibility(false);
        Mist->RegisterComponent();
        Vapour[I]=Mist;
    }
}

void ADADesk::RestoreMistDistance() {
    if(PreviousMistDistance<0)return;
    if(auto* Distance=MistDistance();Distance && Distance->GetFloat()==MistNear)
        Distance->SetWithCurrentPriority(PreviousMistDistance);
    PreviousMistDistance=-1;
}

void ADADesk::ShowExhaust(float Dt) {
    const float Density=Power.Steam;
    if(HasAuthority() && Hunter)Hunter->SetSteam(Density);
    const bool Down=Power.Weighted || Power.Valve>=1;
    const float Rest=Down?2.97f:0.f;
    const float Depth=Dt>0?FMath::FInterpConstantTo(TreadDepth,Rest,Dt,22.f):Rest;
    if(Depth!=TreadDepth && ExhaustGrates.IsValid()) {
        ExhaustGrates->SetWorldLocation(FVector(0,0,-Depth));
        TreadDepth=Depth;
    }
    const int Step=Power.Valve>=1?4:Power.Bleeding?(Down?3:2):Power.Source==DAPower::Feed::Fan?1:0;
    if(ExhaustSignal!=Step && ExhaustLenses.IsValid() && ExhaustLight.IsValid()) {
        if(FParse::Param(FCommandLine::Get(),TEXT("DAFieldCheck")))
            UE_LOG(LogTemp,Display,TEXT("ExhaustCheck state=%d held=%d valve=%.3f steam=%.3f"),Step,int(Power.Weighted),Power.Valve,Power.Steam);
        constexpr float Lumens[]={0,79,235,273,116};
        const FLinearColor Hue[]={FLinearColor::Black,{1,.5,.12},{1,.34,.065},{1,.75,.37},{.18,1,.53}};
        const auto Colour=Hue[Step];
        ExhaustLenses->SetVectorParameterValueOnMaterials(TEXT("Glow"),FVector(Colour.R,Colour.G,Colour.B)*4.2);
        ExhaustLight->SetLightColor(Colour);
        ExhaustLight->SetIntensity(Lumens[Step]);
        if(ExhaustSignal>=0 && (Step==3 || Step==4)) {
            BaySound(TEXT("Catch"),{TreadX,TreadY,8},Step==4?1.2f:.67f);
            ExhaustBeat=0;
        }
        ExhaustSignal=Step;
    }
    if(Density<=0) {
        if(Vapour[0].IsValid() && Vapour[0]->IsVisible())for(auto& Jet:Vapour)if(Jet.IsValid())Jet->SetVisibility(false);
        RestoreMistDistance();
        return;
    }
    // The engine default clips local fog within ten metres. Scope the near
    // distance to this discharge and respect changes made in the console.
    if(PreviousMistDistance<0)if(auto* Distance=MistDistance();Distance && Distance->GetFloat()>MistNear) {
        PreviousMistDistance=Distance->GetFloat();
        Distance->SetWithCurrentPriority(MistNear);
    }
    ExhaustBeat-=Dt;
    if(ExhaustBeat<=0 && Step!=4) {
        BaySound(TEXT("BleedHiss"),{TreadX,DAPower::JetY,19},Step==3?.83f:.38f);
        ExhaustBeat=Step==3?1.86f:4.2f;
    }
    const double Clock=GetWorld()->GetTimeSeconds();
    for(int I=0;I<UE_ARRAY_COUNT(Vapour);++I)if(auto* Jet=Vapour[I].Get()) {
        const double Sway=FMath::Sin(Clock*2.62+I*1.96),Puff=FMath::Sin(Clock*4.19-I*1.33);
        const bool Core=I>=5;
        const double X=Core?59.*(I-6):I<3?59.*(I-1):I==3?-36.:45.;
        const double Height=Core?22.+Puff*8.:I<3?64.+Puff*19.:151.+Puff*28.;
        const double Spread=Core && Power.Bleeding && !Power.Ready()?FMath::Sqrt(double(Density)):Density;
        const double Radius=(Core?34.:I<3?89.:132.)*(1.+Sway*.115)*Spread;
        const FVector Centre(TreadX+X+Spread*Sway*(Core?5.:21.),TreadY-92.-Spread*(I<3||Core?0.:24.),
            14.+Spread*Height);
        Jet->SetWorldTransform(FTransform(FQuat::Identity,Centre,FVector(Radius/ULocalFogVolumeComponent::GetBaseVolumeSize())));
        if(!Jet->IsVisible())Jet->SetVisibility(true);
    }
}

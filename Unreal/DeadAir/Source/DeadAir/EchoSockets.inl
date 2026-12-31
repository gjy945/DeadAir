// A bank of pilot lights along each console lip. The two mechanical controls
// remain the only objects with a visibility trace or gameplay collision.
void ADADesk::FitEchoSockets() {
    auto* Body=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube"));
    auto* Rim=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    auto* Lens=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    auto* Nickel=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_SilverRail.M_SilverRail"));
    auto* Dark=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_SilverBlack.M_SilverBlack"));
    auto* Warm=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Ward_Apricot.M_Ward_Apricot"));
    auto* Milk=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Ward_Opal.M_Ward_Opal"));
    auto* Recess=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Ward_Black.M_Ward_Black"));
    if(!Recess || !Rim || !Lens || !Body || !Nickel || !Dark || !Warm || !Milk)return;
    for(int Side=0;Side<2;++Side) {
        const double X=Side?3643.:3552.;
        auto* Desk=Landmark(Side?TEXT("EchoErase"):TEXT("EchoSpool"));
        if(!Desk)continue;
        auto Detail=[&](UStaticMesh* Asset,FVector P,FVector Size,UMaterialInterface* Mat,FRotator Angle=FRotator::ZeroRotator) {
            auto* Part=NewObject<UStaticMeshComponent>(Desk);
            Part->SetMobility(EComponentMobility::Movable);
            Part->SetStaticMesh(Asset);
            if(Mat)Part->SetMaterial(0,Mat);
            Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Part->SetCanEverAffectNavigation(false);Part->SetGenerateOverlapEvents(false);
            Part->SetupAttachment(Desk->GetRootComponent());
            Part->SetAbsolute(true,true,true);Part->RegisterComponent();
            Part->SetWorldTransform(FTransform(Angle,P,Size*.01));
            return Part;
        };
        Detail(Body,{X,-101.5,-135.9},{27.,6.,2.48},Dark);
        Detail(Body,{X,-101.5,-134.55},{26.8,5.9,.31},Nickel);
        for(int End:{-1,1})Detail(Rim,{X+End*12.1,-101.5,-134.27},{.96,.96,.37},Dark);
        for(int Pin=0;Pin<4;++Pin) {
            const double Slot=X+(Pin-1.5)*5.72;
            // A closed socket stays recessed. A live vote exposes the light
            // column, so a sweep reads its height even without the colour.
            Detail(Rim,{Slot,-101.5,-134.18},{4.39,4.39,.58},Nickel);
            auto* Contact=Detail(Rim,{Slot,-101.5,-133.87},{3.8,3.8,.17},Recess);
            Contact->ComponentTags.Add(TEXT("CallContact"));
            auto* Stem=Detail(Rim,{Slot,-101.5,-131.53},{3.28,3.28,4.6},Side?Milk:Warm);
            auto* Collar=Detail(Rim,{Slot,-101.5,-129.31},{3.53,3.53,.47},Dark);
            auto* Tip=Detail(Lens,{Slot,-101.5,-129.04},{3.26,3.26,1.95},Side?Milk:Warm);
            for(auto* Part:{Stem,Collar,Tip}) {
                Part->ComponentTags.Add(FName(*FString::Printf(TEXT("CallLamp%d"),Pin)));
                Part->SetVisibility(false);
            }
        }
        auto* Spill=NewObject<UPointLightComponent>(Desk);
        Spill->SetMobility(EComponentMobility::Movable);Spill->SetAbsolute(true,true,true);
        Spill->SetupAttachment(Desk->GetRootComponent());Spill->SetIntensityUnits(ELightUnits::Lumens);
        Spill->SetIntensity(0.f);Spill->SetAttenuationRadius(51.f);Spill->SetSourceRadius(5.f);
        Spill->SetUseTemperature(true);Spill->SetTemperature(Side?6640.f:2410.f);
        Spill->SetCastShadows(false);Spill->SetVolumetricScatteringIntensity(.05f);
        Spill->ComponentTags.Add(TEXT("CallSpill"));Spill->RegisterComponent();
        Spill->SetWorldLocation({X,-103.,-130.8});
        if(!Side) {
            auto* Master=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Imported/Dispatch/PocketTape/PocketTape/StaticMeshes/PocketTape.PocketTape"));
            if(Master)Detail(Master,{3595.,-125.,-131.91},{114.,114.,114.},nullptr,FRotator(0,12,90));
        }
    }
}

void ADADesk::DisplayEchoSockets() {
    const int32 Lights=Booth.Done() && !InCrew()?(Booth.Choice==DAEcho::End::Air?1:8):CallLights;
    if(LastCallLights==Lights)return;
    LastCallLights=Lights;
    for(int Side=0;Side<2;++Side) {
        auto* Desk=Landmark(Side?TEXT("EchoErase"):TEXT("EchoSpool"));
        if(!Desk)continue;
        const int32 Count=(Lights>>(Side*3))&7;
        for(int Pin=0;Pin<4;++Pin) {
            const FName Id(*FString::Printf(TEXT("CallLamp%d"),Pin));
            for(auto* Lamp:Desk->GetComponentsByTag(UStaticMeshComponent::StaticClass(),Id))
                CastChecked<UStaticMeshComponent>(Lamp)->SetVisibility(Pin<Count);
        }
        if(auto* Spill=Desk->FindComponentByTag<UPointLightComponent>(TEXT("CallSpill")))
            Spill->SetIntensity(1.65f*Count);
    }
}

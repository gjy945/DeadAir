// All dimensions are cm. Keep the original query-only pickup volume on the
// recorder. In particular the test leads and meter must never intercept F.
namespace DAReelBench {
UStaticMeshComponent* Place(AActor* Anchor,UStaticMesh* Mesh,FVector At,FQuat Rot,FVector Scale,
                            UMaterialInterface* Surface=nullptr) {
    if(!Mesh || !Anchor)return nullptr;
    auto* Part=NewObject<UStaticMeshComponent>(Anchor);
    Part->SetMobility(EComponentMobility::Movable);
    Part->SetStaticMesh(Mesh);
    if(Surface)Part->SetMaterial(0,Surface);
    Part->SetCanEverAffectNavigation(false);
    Part->SetGenerateOverlapEvents(false);
    Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Part->SetupAttachment(Anchor->GetRootComponent());
    Part->SetAbsolute(true,true,true);
    Part->RegisterComponent();
    Part->SetWorldTransform(FTransform(Rot,At,Scale));
    return Part;
}
void Dress(AActor* Desk,AActor* Phone,AActor* Left,AActor* Right) {
    if(!Desk || !Left || !Right || !Phone)return;
    const auto Prop=[](const TCHAR* Group,const TCHAR* Name) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/%s/%s/%s/StaticMeshes/%s.%s"),Group,Name,Name,Name,Name);
        return LoadObject<UStaticMesh>(nullptr,*Path);
    };
    const auto Facing=[](double Yaw){return FRotator(0,Yaw,0).Quaternion();};
    auto* Pad=Prop(TEXT("Dispatch"),TEXT("ShiftBook"));
    auto* Cassette=Prop(TEXT("Dispatch"),TEXT("PocketTape"));
    auto* Mug=Prop(TEXT("HotSpring"),TEXT("TinMug"));
    auto* Headset=Prop(TEXT("Echo"),TEXT("HushPhones"));
    auto* Clock=Prop(TEXT("Dispatch"),TEXT("DeskClock"));
    auto* Lamp=Prop(TEXT("Props"),TEXT("Lamp"));
    Place(Phone,Lamp,{364.,243.,79.26},Facing(24.),FVector(.72));
    Place(Phone,Pad,{378.,201.,79.26},Facing(-12.),FVector(.93));
    Place(Phone,Mug,{397.,229.,79.3},Facing(73.),FVector(1.07));
    Place(Phone,Clock,{319.,222.,79.23},Facing(126.),FVector(.92));
    Place(Phone,Cassette,{373.,202.,81.63},FRotator(0.,27.,90.).Quaternion(),FVector(1.1));
    Place(Desk,Pad,{3409.,-42.,96.49},Facing(91.),FVector(.87));
    Place(Desk,Cassette,{3408.,-34.,98.76},FRotator(0.,-22.,90.).Quaternion(),FVector(1.12));
    Place(Desk,Cassette,{3408.,-48.,98.76},FRotator(0.,12.,90.).Quaternion(),FVector(1.12));
    if(auto* Cups=Place(Desk,Headset,{3411.2,48.,96.49},Facing(-6.),FVector(.86)))
        Cups->ComponentTags.Add(TEXT("MonitorHeadphones"));
    auto* Strip=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cube.Cube"));
    auto* Rod=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    auto* Alloy=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_SilverRail.M_SilverRail"));
    auto* Ferric=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Oxide.M_Oxide"));
    auto* Ink=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_SilverBlack.M_SilverBlack"));
    if(!Strip || !Rod || !Alloy || !Ferric || !Ink)return;
    auto Segment=[&](FVector From,FVector To,double Width,UMaterialInterface* Surface) {
        return Place(Desk,Rod,(From+To)*.5,FQuat::FindBetweenNormals(FVector::UpVector,(To-From).GetSafeNormal()),
                     FVector(Width,Width,FVector::Distance(From,To))*.01,Surface);
    };
    // Meter scale and corner fasteners. Preserve the two original amber stops.
    for(int K=-8;K<=8;++K) {
        const double A=FMath::DegreesToRadians(K*6.5);
        const FVector Pivot(3417.7,0.,143.);
        const FVector Radial(0.,FMath::Sin(A),FMath::Cos(A));
        Segment(Pivot+Radial*(K%4==0?12.8:14.3),Pivot+Radial*15.86,K%4==0?.41:.23,Alloy);
    }
    for(double Side:{-1.,1.}) {
        const double Y=33.7*Side;
        for(double Height:{132.65,160.67})
            Segment({3417.,14.15*Side,Height},{3419.,14.15*Side,Height},.84,Alloy);
        // Add the exposed pack in front of the dark reel core. Each cylinder
        // is independent of the rotating flange. Their combined area is fixed.
        auto* Flange=Side<0.?Left:Right;
        auto* Winding=Place(Flange,Rod,{3426.93,Y,146.7},
                           FQuat(FVector::YAxisVector,UE_HALF_PI),FVector(.319,.319,.006),Ink);
        Winding->ComponentTags.Add(TEXT("TapePack"));
        // The nickel spokes bolt to the moving flange. Their rest poses are
        // specified about the hub, while the scanned reel pivots at its foot.
        for(int Blade=0;Blade<3;++Blade) {
            const FQuat Spin(FVector::XAxisVector,Blade*(2.*UE_DOUBLE_PI/3.)+.24*Side);
            const auto Out=Spin.RotateVector(FVector::UpVector);
            const auto Hub=FVector(3426.,Y,146.7);
            auto Attach=[&](UStaticMesh* Mesh,FVector Where,FQuat Rotation,FVector Scale,UMaterialInterface* Mat) {
                auto* Fitting=Place(Flange,Mesh,Where,Rotation,Scale,Mat);
                Fitting->SetAbsolute(false,false,true);
                Fitting->SetWorldTransform(FTransform(Rotation,Where,Scale));
            };
            Attach(Strip,Hub+Out*12.45,Spin,{.009,.033,.19},Alloy);
            Attach(Rod,Hub+Out*20.3-FVector(.5,0.,0.),FQuat(FVector::YAxisVector,UE_HALF_PI),{.013,.013,.008},Ferric);
        }
        Segment({3422.35,Y,146.7},{3423.52,Y,146.7},5.3,Alloy);
        Segment({3421.8,Y,146.7},{3422.4,Y,146.7},1.74,Ink);
        Segment({3423.,Side*26.98,118.},{3423.6,Side*26.98,118.},6.4,Alloy);
        Segment({3422.,Side*26.98,118.},{3423.2,Side*26.98,118.},3.76,Ink);
        // Thin nickel edges and a shadow under the meter hood.
        Segment({3434.7,Side*61.4,98.},{3434.7,Side*61.4,170.},1.28,Alloy);
    }
    Segment({3416.,-16.6,163.8},{3416.,16.6,163.8},1.28,Alloy);
    // Headphone lead lying on the table before turning up to the output jack.
    const FVector Path[]={{3410.,27.,97.16},{3404.,22.,96.86},{3403.,15.,96.86},
                          {3408.,12.,96.86},{3416.,13.,97.04},{3420.,16.,101.6},{3436.,16.,106.3}};
    for(int I=1;I<UE_ARRAY_COUNT(Path);++I)Segment(Path[I-1],Path[I],.54,Ink);
    Segment({3431.,16.,106.3},{3437.,16.,106.3},1.91,Alloy);
    // The work lamp above the meter spills onto the pad, not the whole room.
    auto Practical=[](AActor* Anchor,FVector Where,float Lm,float Radius,float Temp,float Size) {
        auto* Light=NewObject<UPointLightComponent>(Anchor);
        Light->SetMobility(EComponentMobility::Movable);
        Light->SetupAttachment(Anchor->GetRootComponent());
        Light->SetAbsolute(true,true,true);
        Light->SetIntensityUnits(ELightUnits::Lumens);
        Light->SetIntensity(Lm);Light->SetAttenuationRadius(Radius);
        Light->SetUseTemperature(true);Light->SetTemperature(Temp);Light->SetSourceRadius(Size);
        Light->SetCastShadows(true);Light->SetVolumetricScatteringIntensity(.14f);
        Light->RegisterComponent();Light->SetWorldLocation(Where);
    };
    Practical(Desk,{3387.,-47.,186.},79.f,155.f,3130.f,11.f);
    if(Lamp)Practical(Phone,{366.3,219.2,129.3},98.f,127.f,2840.f,3.4f);
}
void Wind(AActor* Wheel,double D) {
    auto* Layers=Wheel->FindComponentByTag<UStaticMeshComponent>(TEXT("TapePack"));
    if(!Layers)return;
    if(!FMath::IsNearlyEqual(Layers->GetComponentScale().X,D,1.e-5))
        Layers->SetWorldScale3D(FVector(D,D,.006));
}
}

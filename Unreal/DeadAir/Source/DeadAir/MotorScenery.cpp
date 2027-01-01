#include "MapAuthor.h"

#if WITH_EDITOR
#include "MotorRoute.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "GameFramework/Actor.h"
#endif

int32 UDAMapAuthor::BuildMotorway(UWorld* World,const TMap<FString,UStaticMesh*>& Parts,UMaterialInterface* Water,const TArray<FVector>& Hubs) {
#if WITH_EDITOR
    using namespace DAMotor;
    if (!World || World->WorldType!=EWorldType::Editor || !Water || Hubs.Num()!=4) return 0;
    // One static cluster per asset and per short section of road. Bounds
    // stay local, the entire route exists before the engine starts.
    struct Group { UStaticMesh* Shape=nullptr; bool Solid=false,Spill=false; TArray<FTransform> Transforms; };
    TMap<FString,Group> Groups;
    int32 Placed=0;
    auto Place=[&](const FString& Id,Frame P,double Z,double Yaw=0,FVector Scale=FVector::OneVector,bool Solid=false) {
        const FVector Location(P.X*100,P.Y*100,Z*100);
        const FString Name=FString::Printf(TEXT("%s_%d_%d_%d"),*Id,FMath::FloorToInt32(P.X/204),FMath::FloorToInt32(P.Y/204),int(Solid));
        auto& G=Groups.FindOrAdd(Name);
        G.Shape=Parts.FindRef(Id);
        G.Solid=Solid;G.Spill=Id==TEXT("Leak");
        G.Transforms.Emplace(FRotator(0,Yaw+FMath::RadiansToDegrees(P.Yaw),0),Location,Scale);
        ++Placed;
    };
    for (int D=-216;D<=Last;D+=12) {
        const double Factor=std::hypot(1.,Slope(D));
        Place(TEXT("RoadBed"),Road(D),-.004,90,{1.,Factor*1.022,1.});
        for (int Side:{-1,1}) {
            const int Facing=Side<0?0:180;
            for (int J=-1;J<=1;++J) {
                const double X=D+4*J;
                if (Gap(X,Side)<0) {
                    Place(TEXT("WBeam"),Road(X,Side*7.28),-.15,Facing,{Factor,1,1});
                    if (J==0) Place(TEXT("RoadPin"),Road(X,Side*6.73),.004,90);
                }
            }
            if (Gap(D,Side)>=0) continue;
            Place(TEXT("Palisade"),Road(D,Side*8.55),-.08,Facing,{2*Factor*1.018,1.,2.05});
            if ((D+Side*24)%60==0) Place(TEXT("Cutting"),Road(D,Side*14.75),-.77,Facing,{2.04,1,1.53});
        }
        if (D%84==0 && D<5760) {
            const int Side=((D/84)%2)?1:-1;
            Place(TEXT("MotorLamp"),Road(D,Side*7.79),-.12,90,{1.,1.,.8});
        }
    }
    for (const int D:{88,594,884,1370,1830,2470,2818,3318,3996,4050,4540,5130,5555,5820})
        // Put the lane between two supports. The original centre pier
        // and the first abutment are 15 m apart before scaling.
        Place(TEXT("Overpass"),Road(D,D%3?9.8:-9.8),-.4,90,{1.31,1,1});
    for (int I=0;I<DAMotor::Count;++I) {
        const auto& E=Beats[I];
        if (E.Type==Risk::Debris) {
            for (int J=-4;J<=4;++J) {
                const double Y=J*1.78;
                if (std::abs(Y-E.Lane*4)<3.24) continue;
                Place(TEXT("Divider"),Road(E.At,Y),0,90+((J*43+I*13)%11)-5);
            }
            for (int K=0;K<3;++K) Place(TEXT("RoadPin"),Road(E.At-19+K*6,E.Lane*4),.012,90,{1.65,1.65,1.65});
        } else if (E.Type==Risk::Flood) {
            Place(TEXT("Leak"),Road(E.At,4*E.Lane),-.006,0,{19.,6.3,.04});
            Place(TEXT("EndCap"),Road(E.At,6.84*(E.Lane<0?-1:1)),-.39,7);
        } else if (E.Type!=Risk::Stalker) {
            const Frame P=Road(E.At,E.Lane*4);
            if (E.Type==Risk::Glare) {
                Place(TEXT("Parked"),P,.002,90);
                const FRotator Yaw(0,90+FMath::RadiansToDegrees(P.Yaw),0);
                for (const FVector& Hub:Hubs) {
                    const auto Offset=Yaw.RotateVector(Hub)*.01;
                    Place(Hub.X>0?TEXT("RimLeft"):TEXT("RimRight"),
                        {P.X+Offset.X,P.Y+Offset.Y,P.Yaw},.002+Offset.Z,90);
                }
            } else Place(TEXT("Burnt"),P,.002,(I%2)?-79:108);
        }
    }
    for (int Index=0;Index<3;++Index) {
        const auto& B=Gates[Index];
        Place(TEXT("Portal"),Tunnel(Index,14),0,90);
        for (int D=14;D<=934;D+=10)
            Place(TEXT("Liner"),Tunnel(Index,D),0,90,FVector::OneVector,D>=755);
        for (int Offset:{-15,15}) Place(TEXT("EndCap"),Road(B.At+Offset,B.Side*7.25),-.38,Offset>0?0:180);
        const auto SignAt=Road(B.At-33,B.Side*6.92);
        AActor* Sign=PlacePiece(World,AActor::StaticClass(),FVector(SignAt.X*100,SignAt.Y*100,275),FRotator(0,180,0));
        auto* Number=NewObject<UTextRenderComponent>(Sign,NAME_None,RF_Transactional);
        Sign->SetRootComponent(Number);
        Sign->AddInstanceComponent(Number);
        Number->SetHorizontalAlignment(EHTA_Center);
        Number->SetText(FText::FromString(B.Side>0?FString::Printf(TEXT("%d  >"),B.Station):FString::Printf(TEXT("<  %d"),B.Station)));
        Number->SetTextRenderColor(FColor(224,229,203));
        Number->SetWorldSize(72);
        Number->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Number->RegisterComponent();
        Number->SetWorldLocationAndRotation(FVector(SignAt.X*100,SignAt.Y*100,275),FRotator(0,180,0));
        Sign->Tags.Add(TEXT("Carrier"));
        Sign->MarkPackageDirty();
    }
    for (auto& Pair:Groups) {
        auto& G=Pair.Value;
        if (!G.Shape) {UE_LOG(LogTemp,Error,TEXT("Missing road part %s"),*Pair.Key);return 0;}
        const FVector Base=G.Transforms[0].GetLocation();
        auto* Holder=PlacePiece(World,AActor::StaticClass(),Base,FRotator::ZeroRotator);
        auto* Mesh=NewObject<UInstancedStaticMeshComponent>(Holder,NAME_None,RF_Transactional);
        Holder->AddInstanceComponent(Mesh);
        Holder->SetRootComponent(Mesh);
        Mesh->SetMobility(EComponentMobility::Static);
        Mesh->SetStaticMesh(G.Shape);
        Mesh->SetWorldLocation(Base);
        if (G.Spill) Mesh->SetMaterial(0,Water);
        Mesh->SetCollisionProfileName(G.Solid?TEXT("BlockAll"):TEXT("NoCollision"));
        Mesh->SetGenerateOverlapEvents(false);
        for (auto& Transform:G.Transforms) Transform.AddToTranslation(-Base);
        Mesh->AddInstances(G.Transforms,false,false,false);
        Mesh->RegisterComponent();
        Holder->SetActorLabel(Pair.Key);
        Holder->Tags.Add(TEXT("HighwaySection"));
        Holder->MarkPackageDirty();
    }
    return Placed;
#else
    return 0;
#endif
}

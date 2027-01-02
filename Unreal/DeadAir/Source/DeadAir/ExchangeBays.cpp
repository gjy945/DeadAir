#include "ExchangeBays.h"
#include "Components/HierarchicalInstancedStaticMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Materials/MaterialInterface.h"

// Expand the cooked 2.4 m modular hall on both peers before building the
// collision graph. Keep the imported materials, collision profiles and world
// texture scale. The other chapters and saved spawn coordinates are untouched.
void DAExchange::OpenBays(UWorld* World) {
    using Batch=UInstancedStaticMeshComponent;
    struct FEdit {TArray<int32> Remove; TArray<FTransform> Add;};
    TMap<Batch*,FEdit> Batches;
    TArray<UStaticMeshComponent*> Solos;
    TMap<FName,Batch*> Templates;
    TSet<FIntPoint> Original,Opened;
    const FName Floor(TEXT("M_ExchangePile")),Lid(TEXT("M_ExchangeTile")),Wall(TEXT("M_ExchangePaper")),
        Trim(TEXT("M_Trim")),Base(TEXT("ExchangeBase")),Grid(TEXT("ExchangeChannels"));
    for(const auto B:Recesses)Opened.Add({B.X,B.Y});
    auto Origin=[](FIntPoint P){return FVector(P.X*240.,P.Y*240.,0.);};
    auto Index=[](FVector P){return FIntPoint(FMath::RoundToInt(P.X/240.),FMath::RoundToInt(P.Y/240.));};
    for(TActorIterator<AActor> It(World);It;++It) {
        auto* C=Cast<UStaticMeshComponent>(It->GetRootComponent());
        if(!C || !C->GetMaterial(0))continue;
        const FName Kind=It->ActorHasTag(Base)?Base:It->ActorHasTag(Grid)?Grid:C->GetMaterial(0)->GetFName();
        if(Kind!=Floor && Kind!=Lid && Kind!=Wall && Kind!=Trim && Kind!=Base && Kind!=Grid)continue;
        auto* Group=Cast<Batch>(C);
        if(Group)Templates.Add(Kind,Group);
        if(Kind==Lid || Kind==Grid)continue;
        for(int32 I=(Group?Group->GetInstanceCount():1)-1;I>=0;--I) {
            FTransform T=C->GetComponentTransform();
            if(Group && !Group->GetInstanceTransform(I,T,true))continue;
            const FVector P=T.GetLocation();
            if(Kind==Floor) {Original.Add(Index(P));continue;}
            if(Kind==Trim && !FMath::IsNearlyEqual(P.Z,5.,.2))continue;
            // Partition centres sit 10 cm inside the blocked cell, skirting
            // sits just outside it. Match only the four face centres.
            for(const auto B:Recesses) {
                const FVector Delta=(P-Origin({B.X,B.Y})).GetAbs();
                if(FMath::Min(Delta.X,Delta.Y)>.25 || FMath::Abs(FMath::Max(Delta.X,Delta.Y)-120.)>11.)continue;
                if(Group)Batches.FindOrAdd(Group).Remove.Add(I);
                else Solos.Add(C);
                break;
            }
        }
    }
    for(auto Name:{Floor,Lid,Wall,Trim,Base,Grid})if(!Templates.Contains(Name)) {
        UE_LOG(LogTemp,Error,TEXT("Exchange missing modular group %s"),*Name.ToString());return;
    }
    // Preflight the edit as one unit. A second local controller or an already
    // expanded cooked map must not duplicate any panels, trim or collision.
    for(const auto P:Opened)if(Original.Contains(P))return;
    auto Add=[&](FName Key,FVector P,FVector Size,bool Across=false) {
        Batches.FindOrAdd(Templates[Key]).Add.Emplace(FRotator(0,Across?90.:0.,0),P,Size/100.);
    };
    const FIntPoint Dirs[]={{1,0},{-1,0},{0,1},{0,-1}};
    for(const auto B:Recesses) {
        const FIntPoint Cell(B.X,B.Y);
        const auto P=Origin(Cell);
        Add(Floor,P+FVector(0,0,-10),{240,240,20});
        Add(Lid,P+FVector(0,0,346),{240,240,20});
        for(auto D:Dirs) {
            if(Original.Contains(Cell+D) || Opened.Contains(Cell+D))continue;
            const FVector Out(D.X,D.Y,0);
            Add(Wall,P+Out*130.+FVector(0,0,168),{241,20,336},D.X!=0);
            Add(Trim,P+Out*119.+FVector(0,0,5),{240,2,10},D.X!=0);
            for(const FVector& Profile:{FVector(5.1,2.45,10.2),FVector(9.2,2.88,1.02),FVector(1.05,3.04,2.1)})
                Add(Base,P+Out*(120.-Profile.Y*.5)+FVector(0,0,Profile.X),{240,Profile.Y,Profile.Z},D.X!=0);
        }
        for(int Axis=0;Axis<2;++Axis)for(int I=-2;I<=2;++I) {
            const FIntPoint Cross(Axis,1-Axis);
            const auto Adj=Cell+Cross*(I<0?-1:1);
            if(FMath::Abs(I)==2 && (Original.Contains(Adj) || (I<0 && Opened.Contains(Adj))))continue;
            Add(Grid,P+Origin(Cross)*(I*.25)+FVector(0,0,335.81-.08*Axis),{240,1.13,.52},Axis!=0);
        }
    }
    for(auto* C:Solos) {C->SetVisibility(false);C->SetCollisionEnabled(ECollisionEnabled::NoCollision);}
    for(auto& Item:Batches) {
        // Apply both halves of this edit before the first rendered frame.
        // An async HISM rebuild between removals and additions can expose
        // vacated skirting slots to the distance-field pass during load.
        auto* Tree=Cast<UHierarchicalInstancedStaticMeshComponent>(Item.Key);
        const bool AutoRebuild=Tree && Tree->bAutoRebuildTreeOnInstanceChanges;
        if(Tree)Tree->bAutoRebuildTreeOnInstanceChanges=false;
        if(Item.Value.Remove.Num())Item.Key->RemoveInstances(Item.Value.Remove,true);
        if(Item.Value.Add.Num())Item.Key->AddInstances(Item.Value.Add,false,true,false);
        if(Tree) {
            Tree->bAutoRebuildTreeOnInstanceChanges=AutoRebuild;
            Tree->BuildTreeIfOutdated(/*Async=*/false,/*ForceUpdate=*/true);
        }
    }
    UE_LOG(LogTemp,Display,TEXT("Exchange bays %d + %d, %d batches"),Original.Num(),Opened.Num(),Batches.Num());
}

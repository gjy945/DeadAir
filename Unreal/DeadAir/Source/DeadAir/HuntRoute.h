#pragma once

#include "CoreMinimal.h"

// A single floor graph per loaded room, derived from the same collision the
// character uses. The upper catwalk and the space below it are separate nodes.
class FHuntRoute {
public:
    bool Build(UWorld* InWorld, APawn* Player, FVector Start, double Radius,double HalfHeight=106);
    bool Free(const FVector& A,const FVector& B) const;
    bool Floor(FVector& At) const;
    bool Path(const FVector& From,const FVector& To,TArray<FVector>& Points) const;
    // Cache only the small bounds where scenery can invalidate an edge.
    void Changing(const FBox& Bounds) {Dynamic.Add(Bounds);}
    int32 Size() const { return Cells.Num(); }
private:
    struct FCell { FVector Feet; TArray<int32,TInlineAllocator<8>> Adjacent; };
    TArray<FCell> Cells;
    TArray<FBox> Dynamic;
    TWeakObjectPtr<UWorld> World;
    TWeakObjectPtr<APawn> Ignore;
    double Width=0,Height=106;
    bool Swept(const FVector& A,const FVector& B) const;
    int32 Nearest(const FVector& Query) const;
};

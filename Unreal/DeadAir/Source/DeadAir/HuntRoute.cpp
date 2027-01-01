#include "HuntRoute.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"

namespace {
constexpr double HuntGrid=40.;
FIntVector KeyFor(const FVector& Feet) {
    return {FMath::RoundToInt32(Feet.X/HuntGrid),FMath::RoundToInt32(Feet.Y/HuntGrid),FMath::RoundToInt32(Feet.Z/50.)};
}
}

bool FHuntRoute::Floor(FVector& At) const {
    FHitResult Hit;
    if (!World->LineTraceSingleByChannel(Hit,At+FVector(0,0,22),At-FVector(0,0,24),
            ECC_Visibility,FCollisionQueryParams(NAME_None,false,Ignore.Get())) ||
        Hit.ImpactNormal.Z<.78 || FMath::Abs(Hit.ImpactPoint.Z-At.Z)>19.) return false;
    At.Z=Hit.ImpactPoint.Z;
    return true;
}

bool FHuntRoute::Swept(const FVector& A,const FVector& B) const {
    // At a 0.424 grade a 58 cm radius touches the slope 5.005 cm
    // above its lowest point. Keep the crown at its existing height.
    const double Inset=FMath::Max(0.,Width*.10-5.)*.5;
    const FVector Lift(0,0,Height+5.+Inset);
    return !World->SweepTestByChannel(A+Lift,B+Lift,FQuat::Identity,ECC_Pawn,
        FCollisionShape::MakeCapsule(Width,FMath::Max(Width,Height-Inset)),FCollisionQueryParams(NAME_None,false,Ignore.Get()));
}

bool FHuntRoute::Free(const FVector& A,const FVector& B) const {
    if (!Swept(A,B)) return false;
    // A clear capsule in mid-air is not a shortcut between levels.
    const int32 Samples=FMath::Max(1,FMath::CeilToInt(FVector::Dist(A,B)/HuntGrid));
    for (int32 I=1;I<=Samples;++I) {
        FVector P=FMath::Lerp(A,B,double(I)/Samples);
        const double Expected=P.Z;
        if (!Floor(P) || FMath::Abs(P.Z-Expected)>8.) return false;
    }
    return true;
}

bool FHuntRoute::Build(UWorld* InWorld, APawn* Player, FVector Start, double Radius,double HalfHeight) {
    World=InWorld;
    Width=Radius;
    Height=HalfHeight;
    Ignore=Player;
    Cells.Reset();
    Dynamic.Reset();
    if (!Floor(Start) || !Swept(Start,Start)) return false;
    TMap<FIntVector,int32> Lookup;
    Cells.Add({Start,{}});
    Lookup.Add(KeyFor(Start),0);
    for (int32 I=0;I<Cells.Num();++I) {
        if (Cells.Num()>60000) return false;
        const FVector Base=Cells[I].Feet;
        for (int32 X=-1;X<=1;++X) for (int32 Y=-1;Y<=1;++Y) {
            if (!X && !Y) continue;
            FVector Dest=Base+FVector(X*HuntGrid,Y*HuntGrid,0);
            if (!Floor(Dest)) continue;
            const FIntVector Key=KeyFor(Dest);
            int32* Found=Lookup.Find(Key);
            if (Found && *Found<I) continue;
            if (!Swept(Base,Dest)) continue;
            int32 J;
            if (Found) J=*Found;
            else {
                J=Cells.Add({Dest,{}});
                Lookup.Add(Key,J);
            }
            Cells[I].Adjacent.Add(J);
            Cells[J].Adjacent.Add(I);
        }
    }
    return Cells.Num()>1;
}

int32 FHuntRoute::Nearest(const FVector& Query) const {
    int32 Index=INDEX_NONE;
    double Best=MAX_dbl;
    for(int32 I=0;I<Cells.Num();++I) {
        const FVector Delta=Cells[I].Feet-Query;
        const double D=Delta.SizeSquared()+Delta.Z*Delta.Z*3;
        if (D<Best) { Index=I; Best=D; }
    }
    return Index;
}

bool FHuntRoute::Path(const FVector& From,const FVector& To,TArray<FVector>& Points) const {
    Points.Reset();
    if (Cells.IsEmpty()) return false;
    if (Free(From,To)) { Points.Add(To); return true; }
    int32 First=Nearest(From);
    const int32 Last=Nearest(To);
    if (!Free(From,Cells[First].Feet)) {
        // The closest point can be across a rail. Only enter the graph via
        // a physically traversable edge, never snap to a projected position.
        double Best=HuntGrid*HuntGrid*6;
        First=INDEX_NONE;
        for(int32 I=0;I<Cells.Num();++I) {
            const double D=FVector::DistSquared(From,Cells[I].Feet);
            if (D<Best && Free(From,Cells[I].Feet)) {First=I; Best=D;}
        }
        if (First==INDEX_NONE) return false;
    }
    struct FEntry { int32 Index; double Cost, Priority; };
    auto Before=[](const FEntry& A,const FEntry& B){ return A.Priority<B.Priority; };
    TArray<FEntry> Open;
    TArray<double> Cost;
    TArray<int32> Parent;
    Cost.Init(MAX_dbl,Cells.Num());
    Parent.Init(INDEX_NONE,Cells.Num());
    Cost[First]=0;
    Open.HeapPush(FEntry{First,0,0},Before);
    while (!Open.IsEmpty()) {
        FEntry E;
        Open.HeapPop(E,Before,EAllowShrinking::No);
        if (E.Cost>Cost[E.Index]) continue;
        if (E.Index==Last) break;
        const auto& Cell=Cells[E.Index];
        for (int32 J:Cell.Adjacent) {
            const double Next=E.Cost+FVector::Dist(Cell.Feet,Cells[J].Feet);
            if (Next>=Cost[J]) continue;
            if (!Dynamic.IsEmpty() && Dynamic.ContainsByPredicate([&](const FBox& Box){return Box.IsInsideOrOn(Cell.Feet);})
                    && !Swept(Cell.Feet,Cells[J].Feet)) continue;
            Parent[J]=E.Index;
            Cost[J]=Next;
            Open.HeapPush(FEntry{J,Next,Next+FVector::Dist(Cells[J].Feet,Cells[Last].Feet)},Before);
        }
    }
    if (Cost[Last]==MAX_dbl) return false;
    // Collapse the path only along sweep-tested spans. Linear look-ahead
    // prevents an entire long corridor being resampled for each bend.
    TArray<int32> Reverse;
    for (int32 J=Last;J!=INDEX_NONE;J=Parent[J]) Reverse.Add(J);
    FVector Base=From;
    for (int32 I=Reverse.Num()-1;I>=0;) {
        int32 End=I;
        if (!Free(Base,Cells[Reverse[End]].Feet)) return false;
        while (End>0 && Free(Base,Cells[Reverse[End-1]].Feet)) --End;
        Base=Cells[Reverse[End]].Feet;
        Points.Add(Base);
        I=End-1;
    }
    if (Free(Base,To)) Points.Add(To);
    return true;
}

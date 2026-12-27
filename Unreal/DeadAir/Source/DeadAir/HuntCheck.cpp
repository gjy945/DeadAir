#include "DAPursuer.h"

#if WITH_EDITOR
#include "Components/PoseableMeshComponent.h"

// Fixtures use the real generated maps. Only the test starts are placed by
// hand. Pursuit, turning, hearing and all subsequent movement use game code.
bool ADAPursuer::Exercise() {
    if (!Ready()) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* What) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("HuntCheck failure: %s"),What);
        Valid&=Pass;
    };
    auto At=[](FVector Feet){return FPrey{Feet,Feet+FVector(0,0,160)};};
    const FPrey Hidden=At(FVector(10000,10000,0));
    const FVector Start=bKeeper ? FVector(1760,2060,0) : FVector(930,2640,0);
    auto Reset=[&](FVector Position, double Yaw=0) {
        SetActorLocationAndRotation(Position,FRotator(0,Yaw,0));
        Speed=TimeLeft=Replan=0;
        RoarDelay=VoiceDelay=1000;
        Mode=ETrack::Patrol;
        Goal=Circuit[1];
        Stop=1;
        bDirty=true;
    };
    Reset(Start);
    const FPrey Front=At(Start+FVector(450,0,0));
    Require(Sees(Front),TEXT("forward sight"));
    Require(!Sees(At(Start-FVector(290,0,0))),TEXT("rear blind spot"));
    if (bKeeper) {
        Reset({2630,2050,0},90);
        Require(Sees(At({2630,2530,0})),TEXT("head above workbench"));
        Reset({1510,1410,0},90);
        Require(!Sees(At({1510,1740,0})),TEXT("masonry blocks sight"));
    } else {
        Reset({960,2640,0},-90);
        Require(!Sees(At({960,2160,0})),TEXT("partition blocks sight"));
    }
    int32 Excursions=0;
    for (int32 I=0;I<Circuit.Num();++I) {
        const FVector To=Circuit[(I+1)%Circuit.Num()];
        TArray<FVector> Plan;
        FVector From=Circuit[I];
        bool Pass=Route.Path(From,To,Plan) && !Plan.IsEmpty();
        for(const FVector& Step:Plan) {
            Pass&=Route.Free(From,Step);
            From=Step;
        }
        Pass&=FVector::Dist(From,To)<90;
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("RouteCheck leg %d ends at %s, target %s"),I,*From.ToString(),*To.ToString());
        Require(Pass,TEXT("patrol circuit including ramp"));
        if (Plan.Num()>1) ++Excursions;
    }
    Require(Excursions>0,TEXT("obstacle detour"));
    for (const float Dt:{1.f/30,1.f/60,1.f/144}) {
        Reset(Start);
        Require(!Advance(Dt,Front) && Pursuing(),TEXT("first frame detection"));
        bool Hit=false;
        double Distance=0;
        for (int32 I=0;I<3/Dt && !Hit;++I) {
            const FVector Before=GetActorLocation();
            Hit=Advance(Dt,Front);
            const double Step=FVector::Dist(Before,GetActorLocation());
            Require(Step<510*Dt+.01,TEXT("speed bound"));
            Distance+=Step;
        }
        Require(Hit && Distance>325,TEXT("contact only after physical approach"));
        Reset(Start);
        Advance(Dt,Front);
        const FVector Last=Goal;
        for (int32 I=0;I<3/Dt && Pursuing();++I) Advance(Dt,Hidden);
        Require(Mode==ETrack::Search && Goal.Equals(Last,1.) &&
                FVector::Dist(Last,GetActorLocation())<8,TEXT("reach last sighting"));
        float Seconds=0;
        while (Mode==ETrack::Search && Seconds<6) { Advance(Dt,Hidden); Seconds+=Dt; }
        Require(Seconds>=3 && Seconds<=5 && Mode==ETrack::Retreat,TEXT("search duration"));
        for (int I=0;I<2/Dt;++I) Advance(Dt,Hidden);
        Require(FVector::Dist2D(GetActorLocation(),Last)>140,TEXT("leave hiding spot"));
        Reset(Start);
        Hear(Start-FVector(280,0,0),100);
        Require(Mode==ETrack::Patrol,TEXT("out of hearing range"));
        Hear(Start-FVector(280,0,0),680);
        Require(Mode==ETrack::Listen,TEXT("turn toward audible source"));
        if (bKeeper) {
            Reset(Start);
            Advance(Dt,Front);
            FPrey Safe=At(Start+FVector(68,0,0));
            Safe.InAmber=Safe.Dark=true;
            Require(!Advance(Dt,Safe) && Mode==ETrack::Retreat,TEXT("break contact under work light"));
        }
    }
    // Verify actual translating animation tracks, not only the imported duration.
    const int32 Ankle=Body->GetBoneIndex(bKeeper?TEXT("L_ankle_04"):TEXT("CATRigLLegAnkle_04"));
    Require(Ankle!=INDEX_NONE,TEXT("ankle joint"));
    if (Ankle!=INDEX_NONE) {
        auto Joint=[&](int32 Frame) {
            const auto& Ref=Body->GetSkinnedAsset()->GetRefSkeleton();
            FTransform WorldPose=FTransform::Identity;
            for(int32 J=Ankle;J!=INDEX_NONE;J=Ref.GetParentIndex(J))
                WorldPose*=Keys[Frame*Ref.GetNum()+J];
            return WorldPose.GetTranslation();
        };
        Require(FVector::Dist(Joint(93),Joint(108))>40,TEXT("walking stride"));
        Require(FVector::Dist(Joint(126),Joint(138))>40,TEXT("chasing stride"));
        Require(FVector::Dist(Joint(93),Joint(123))<1,TEXT("walking loop"));
        Require(FVector::Dist(Joint(126),Joint(156))<1,TEXT("chasing loop"));
    }
    UE_LOG(LogTemp,Display,TEXT("HuntCheck %s patrol=%d detours=%d rates=30/60/144 %s"),
        bKeeper?TEXT("Keeper"):TEXT("Wire"),Circuit.Num(),Excursions,Valid?TEXT("PASS"):TEXT("FAIL"));
    return Valid;
}
#endif

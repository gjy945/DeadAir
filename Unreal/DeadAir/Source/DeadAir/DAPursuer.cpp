#include "DAPursuer.h"
#include "Animation/AnimSequence.h"
#include "Animation/Skeleton.h"
#include "Components/AudioComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/World.h"
#include "GameFramework/Pawn.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

ADAPursuer::ADAPursuer() {
    RootComponent=CreateDefaultSubobject<USceneComponent>(TEXT("Sole"));
    Body=CreateDefaultSubobject<UPoseableMeshComponent>(TEXT("Performance"));
    Body->SetupAttachment(RootComponent);
    Body->SetRelativeRotation(FRotator(0,-90,0)); // glTF forward is imported along Y.
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Body->SetGenerateOverlapEvents(false);
    Body->SetCastShadow(true);
    Body->SetBoundsScale(1.45f);
}

bool ADAPursuer::Prepare(APawn* Player,bool Warehouse) {
    Subject=Player;
    bKeeper=Warehouse;
    CollisionRadius=bKeeper?65:53;
    const FString Id=bKeeper?TEXT("Keeper"):TEXT("Wire");
    const FString Base=FString::Printf(TEXT("/Game/Imported/Creatures/%s/%s/SkeletalMeshes/%s"),*Id,*Id,*Id);
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".")+Id));
    Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.")+Id+TEXT("_Anim")));
    auto Sound=[](const TCHAR* Cue) {
        return LoadObject<USoundBase>(nullptr,*FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue));
    };
    Scream=Sound(bKeeper?TEXT("Alarm"):TEXT("Shriek"));
    Growl=Sound(bKeeper?TEXT("Stalker"):TEXT("Rattle"));
    Weight=Sound(TEXT("Stride"));
    Foot=Sound(bKeeper?TEXT("Stride"):TEXT("Crack"));
    if (!Skin || !Motion || Motion->GetSkeleton()!=Skin->GetSkeleton() ||
        !Scream || !Growl || !Weight || !Foot || !Player) return false;
    Body->SetSkinnedAssetAndUpdate(Skin);
    // Decode once, then use local-space pose interpolation. This avoids an
    // animation restart or a discontinuity when crossing the sprint threshold.
    const auto& Skeleton=Motion->GetSkeleton()->GetReferenceSkeleton();
    const auto& Ref=Skin->GetRefSkeleton();
    if (Ref.GetNum()<69 || Body->BoneSpaceTransforms.Num()!=Ref.GetNum()) return false;
    Keys.SetNum(157*Ref.GetNum());
    for(int32 I=0;I<Ref.GetNum();++I) {
        const int32 Index=Skeleton.FindBoneIndex(Ref.GetBoneName(I));
        if (Index==INDEX_NONE) return false;
        for(int32 F=0;F<=156;++F) {
            FTransform& Pose=Keys[F*Ref.GetNum()+I];
            Motion->GetBoneTransform(Pose,FSkeletonPoseBoneIndex(Index),FAnimExtractContext(double(F)/30.),false);
            if (Pose.ContainsNaN()) return false;
        }
    }
    Circuit=bKeeper?
        TArray<FVector>{{4280,2070,0},{3100,810,0},{1900,2320,0},{1000,1790,0},{2910,3170,0},{4600,2780,240}}:
        TArray<FVector>{{1680,1680,0},{1680,2640,0},{480,2640,0},{720,1200,0},{1940,720,0},
                        {2630,1680,0},{3600,2160,0},{4560,1200,0},{2630,1680,0}};
    SetActorLocationAndRotation(Circuit[0],(Circuit[1]-Circuit[0]).Rotation());
    if (!Route.Build(GetWorld(),Player,Circuit[0],CollisionRadius)) return false;
    UE_LOG(LogTemp,Display,TEXT("Hunt %s: %d bones, %d connected floor samples"),*Id,Ref.GetNum(),Route.Size());
    Stop=1;
    GoTo(ETrack::Patrol,Circuit[Stop]);
    bReady=true;
    Animate(0,0);
    return true;
}

void ADAPursuer::Voice(USoundBase* Sound,float Height,float Volume,float Pitch) {
    if (!GetWorld()->AllowAudioPlayback()) return;
    auto* Cue=UGameplayStatics::SpawnSoundAttached(Sound,RootComponent,NAME_None,FVector(0,0,Height),
        EAttachLocation::KeepRelativeOffset,true,Volume,Pitch);
    if (!Cue) return;
    FSoundAttenuationSettings Falloff;
    Falloff.bSpatialize=true;
    Falloff.bAttenuate=true;
    Falloff.AttenuationShapeExtents.X=105;
    Falloff.FalloffDistance=Height>60 ? 2420 : (Pursuing()?1780:1030);
    Cue->bAllowSpatialization=true;
    Cue->AdjustAttenuation(Falloff);
}

void ADAPursuer::Animate(float Dt,float Distance) {
    Breath=FMath::Fmod(Breath+Dt/3.f,1.f);
    const float Previous=Phase;
    const float Pace=bKeeper?167.f:154.f;
    const float Rush=bKeeper?297.f:268.f;
    const float Amount=Dt>0 ? Distance/Dt : 0;
    MoveWeight=FMath::FInterpTo(MoveWeight,Amount>3?1.f:0.f,Dt,14);
    RunWeight=FMath::FInterpTo(RunWeight,FMath::SmoothStep(195.f,395.f,Amount),Dt,10);
    Phase=FMath::Fmod(Phase+Distance/FMath::Lerp(Pace,Rush,RunWeight),1.f);
    if (Distance>0 && (Phase<Previous || (Previous<.5f && Phase>=.5f))) {
        Voice(Foot,10,Pursuing()?.98f:.57f,(Phase>.5f?.94f:1.03f)*(Pursuing()?1.05f:.92f));
        if (Pursuing() && !bKeeper) Voice(Weight,14,.44f,1.22f);
    }
    TArray<FTransform>& Bones=Body->BoneSpaceTransforms;
    const int32 Count=Bones.Num();
    auto Read=[&](int32 Bone,float Frame) {
        const int32 I=FMath::FloorToInt(Frame);
        FTransform Out;
        Out.Blend(Keys[I*Count+Bone],Keys[FMath::Min(I+1,156)*Count+Bone],Frame-I);
        return Out;
    };
    for(int32 I=0;I<Count;++I) {
        FTransform Stride;
        Stride.Blend(Read(I,93+30*Phase),Read(I,126+30*Phase),RunWeight);
        Bones[I].Blend(Read(I,90*Breath),Stride,MoveWeight);
    }
    Body->MarkRefreshTransformDirty();
}

bool ADAPursuer::Visible(FVector From,FVector To) const {
    return !GetWorld()->LineTraceTestByChannel(From,To,ECC_Visibility,
        FCollisionQueryParams(NAME_None,false,Subject.Get()));
}

bool ADAPursuer::Sees(const FPrey& Visitor) const {
    if (bKeeper && Visitor.InAmber) return false;
    const FVector Here=GetActorLocation();
    const FVector Offset=Visitor.Feet-Here;
    const double Range=bKeeper ? (Visitor.Dark?2580:1320) : 1710;
    if (Offset.SizeSquared()>Range*Range ||
        FVector::DotProduct(Offset.GetSafeNormal2D(),GetActorForwardVector())<(bKeeper?.54:.44)) return false;
    const FVector Eye=Here+FVector(0,0,bKeeper?177:186);
    return Visible(Eye,Visitor.Eyes) || Visible(Eye,FMath::Lerp(Visitor.Feet,Visitor.Eyes,.69));
}

void ADAPursuer::GoTo(ETrack State,FVector Destination) {
    if (State!=Mode) bDirty=true;
    Mode=State;
    Goal=Destination;
}

void ADAPursuer::Hear(FVector Position,float Range) {
    if (!bReady || Pursuing() || (Mode==ETrack::Retreat && TimeLeft>0)) return;
    if (!Visible(GetActorLocation()+FVector(0,0,156),Position+FVector(0,0,100))) Range*=.56f;
    if (FVector::DistSquared(Position,GetActorLocation())>Range*Range) return;
    GoTo(ETrack::Listen,Position);
}

void ADAPursuer::BeginSearch() {
    Mode=ETrack::Search;
    TimeLeft=bKeeper?3.6f:4.4f;
    YawAtLoss=GetActorRotation().Yaw;
}

void ADAPursuer::Depart() {
    do {Stop=(Stop+1)%Circuit.Num();}
    while (FVector::Dist2D(GetActorLocation(),Circuit[Stop])<790);
    TimeLeft=2.8f;
    GoTo(ETrack::Retreat,Circuit[Stop]);
}

bool ADAPursuer::Walk(float Dt) {
    Replan-=Dt;
    FVector Here=GetActorLocation();
    if (bDirty || (Replan<=0 && FVector::DistSquared(LastPlan,Goal)>38*38)) {
        bDirty=false;
        Next=0;
        LastPlan=Goal;
        Replan=.13f;
        if (!Route.Path(Here,Goal,Waypoints)) {Waypoints.Reset();return true;}
    }
    const float Target=Pursuing()?(bKeeper?498.f:478.f):Mode==ETrack::Listen?262.f:148.f;
    Speed=FMath::FInterpConstantTo(Speed,Target,Dt,1330.f);
    double Left=Speed*Dt;
    while (Left>.001 && Waypoints.IsValidIndex(Next)) {
        const FVector Delta=Waypoints[Next]-Here;
        const double Length=Delta.Size();
        if (Length<1.) { ++Next; continue; }
        const double Step=FMath::Min(Length,Left);
        FVector Dest=Here+Delta*(Step/Length);
        if (!Route.Floor(Dest) || !Route.Free(Here,Dest)) {bDirty=true; return false;}
        const FRotator Aim(0,Delta.Rotation().Yaw,0);
        const FRotator Turn=FMath::RInterpConstantTo(GetActorRotation(),Aim,Step/Speed,510.f);
        SetActorLocationAndRotation(Dest,Turn);
        Here=Dest;
        Left-=Step;
        if (Length-Step<1.) ++Next;
    }
    return !Waypoints.IsValidIndex(Next);
}

bool ADAPursuer::Advance(float Dt,const FPrey& Visitor) {
    if (!bReady || !(Dt>0)) return false;
    RoarDelay-=Dt;
    VoiceDelay-=Dt;
    TimeLeft-=Dt;
    const FVector Before=GetActorLocation();
    const bool Protected=bKeeper && Visitor.InAmber;
    const bool Seen=Sees(Visitor);
    if (Protected && (Pursuing() || Mode==ETrack::Listen || Mode==ETrack::Search ||
        (Mode==ETrack::Patrol && FVector::Dist2D(Before,Visitor.Feet)<340))) Depart();
    if (Seen) {
        if (!Pursuing() && RoarDelay<=0) {
            Voice(Scream,166,1.22f);
            RoarDelay=3.f;
            VoiceDelay=1.3f;
        }
        GoTo(ETrack::Chase,Visitor.Feet);
    }
    if (Pursuing() && VoiceDelay<=0) {
        Voice(Growl,156,.77f,bKeeper?.86f:1.f);
        VoiceDelay=bKeeper?1.7f:2.85f;
    }
    if (Mode==ETrack::Search) {
        Speed=0;
        if (TimeLeft<=0) Depart();
        else SetActorRotation(FRotator(0,YawAtLoss+71*FMath::Sin(TimeLeft*2.2f)*
            FMath::Min(1.f,((bKeeper?3.6f:4.4f)-TimeLeft)*3.f),0));
    } else {
        if (Mode==ETrack::Retreat && TimeLeft<=0) Mode=ETrack::Patrol;
        if (Walk(Dt)) {
            if (Mode==ETrack::Listen || (Pursuing() && !Seen)) BeginSearch();
            else if (!Pursuing()) {
                Stop=(Stop+1)%Circuit.Num();
                GoTo(ETrack::Patrol,Circuit[Stop]);
                bDirty=true;
            }
        }
    }
    const FVector Here=GetActorLocation();
    Animate(Dt,FVector::Dist(Before,Here));
    // Contact requires a visible body and a clear strike, even with a thin
    // partition, the player on the platform above or a lamp near the target.
    return Pursuing() && !Protected && FVector::Dist2D(Here,Visitor.Feet)<CollisionRadius+38 &&
        FMath::Abs(Here.Z-Visitor.Feet.Z)<103 &&
        Visible(Here+FVector(0,0,135),FMath::Lerp(Visitor.Feet,Visitor.Eyes,.74));
}

#if WITH_EDITOR
void ADAPursuer::Portrait(FVector At,FRotator Facing) {
    SetActorLocationAndRotation(At,Facing);
    Animate(.55f,0);
}
#endif

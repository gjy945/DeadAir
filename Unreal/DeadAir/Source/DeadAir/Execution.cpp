#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/CameraTypes.h"
#include "Components/CapsuleComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/GameStateBase.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundBase.h"

namespace {
float FilmClock(UWorld* W) {
    const auto* State=W->GetGameState();
    return State?float(State->GetServerWorldTimeSeconds()):W->GetTimeSeconds();
}
FVector ProtectedMove(const AActor* Victim,FVector Start,FVector Offset,float Radius) {
    FHitResult Hit;
    if(Victim->GetWorld()->SweepSingleByChannel(Hit,Start,Start+Offset,FQuat::Identity,
        ECC_Visibility,FCollisionShape::MakeSphere(Radius),FCollisionQueryParams(NAME_None,false,Victim)))
        return Start+Offset*FMath::Max(0.f,Hit.Time-.024f);
    return Start+Offset;
}
}

float ADAOperator::TakeAge()const {return FMath::Max(0.f,FilmClock(GetWorld())-Capture.At);}
FQuat ADAOperator::FacingSource() const {
    const auto Forward=(Capture.Source-Capture.Feet).GetSafeNormal2D();
    return (Forward.IsNearlyZero()?GetActorForwardVector():Forward).Rotation().Quaternion();
}
void ADADesk::Snatch(ADAOperator* Who,ADAPursuer* Foe) {
    if(Foe)SnatchAt(Who,Foe->GetActorLocation(),Foe->AttackForm(),Foe);
}
void ADADesk::SnatchAt(ADAOperator* Who,FVector From,uint8 Style,ADAPursuer* Foe) {
    if(!HasAuthority() || !Who || Who->Fallen || Who->Capture.Style || !Style)return;
    Who->Capture.Feet=Who->GetActorLocation()-FVector(0,0,Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    Who->Capture.Source=From;
    Who->Capture.Style=Style;
    Who->Capture.Skeletal=Foe!=nullptr;
    Who->Capture.At=FilmClock(GetWorld());
    Who->Attacker=Foe;
    Who->ReceiveContact();
    if(InCrew())DieHere(Who);
    else RetryAt=GetWorld()->GetTimeSeconds()+DAFinal::Retry;
}
void ADAOperator::ReceiveContact() {
    if(!Capture.Style || TakeStarted)return;
    TakeStarted=true;
    StopSole();
    GetCharacterMovement()->StopMovementImmediately();
    GetCharacterMovement()->DisableMovement();
    if(IsLocallyControlled()) {
        if(auto* P=Cast<ADADesk>(Controller);P && P->Screen==ADADesk::Page::Pack)P->Show(ADADesk::Page::Play);
    }
    StandIn();
    Suit->SetOwnerNoSee(false);
    Suit->SetVisibility(true);
    Hand->SetVisibility(false);Lamp->SetVisibility(false);Prop->SetVisibility(false);
    Tool->SetVisibility(false);
    Beam->SetVisibility(false);Penumbra->SetVisibility(false);GlassSpill->SetVisibility(false);
    if(Capture.Skeletal && !Attacker.IsValid()) {
        double Best=360.*360.;
        for(TActorIterator<ADAPursuer> It(GetWorld());It;++It) {
            const double D=FVector::DistSquared(It->GetActorLocation(),Capture.Source);
            if(It->Ready() && It->AttackForm()==Capture.Style && D<Best) {Best=D;Attacker=*It;}
        }
    }
    // Choose a side once. Slide the camera inward against walls instead of
    // flipping the shot when the victim's shoulders move.
    const auto Face=FacingSource();
    const auto Aim=Capture.Feet+Face.RotateVector(FVector(20,0,105));
    double Top=-1.;
    for(double Angle:{-112.,112.,-72.,72.,180.,0.}) {
        const auto Option=Face.RotateVector(FRotator(0,Angle,0).Vector()*248.+FVector(0,0,40));
        const auto Clear=ProtectedMove(this,Aim,Option,11.f)-Aim;
        const double Score=Clear.Size()-(FMath::Abs(Angle)==112.?0.:FMath::Abs(Angle)==72.?24.:54.);
        if(Score>Top) {Top=Score;TakeAxis=Clear;}
    }
    if(auto* Foe=Attacker.Get();Foe && TakeAge()<DAFinal::Release)Foe->HoldTarget(Capture.Feet,TakeAge());
}
void ADAOperator::ResetContact() {
    if(!Capture.Style)return;
    if(auto* Foe=Attacker.Get())Foe->ReleaseTarget();
    Attacker.Reset();
    for(const auto& Part:Remains)if(auto* FragmentMesh=Part.Skin.Get())FragmentMesh->DestroyComponent();
    if(Stains)Stains->DestroyComponent();
    Stains=nullptr;
    Remains.Reset();Drops.Reset();
    SplitSuit=TakeStarted=TakeRested=false;
    Capture={};
    Joints.Fall=0;
    Suit->SetOwnerNoSee(true);
    Suit->SetVisibility(true);Suit->SetCastShadow(true);
    GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    RefreshGrip();
    if(auto* P=Cast<ADADesk>(Controller))P->SyncPack(false);
}
void ADAOperator::TakeCamera(FMinimalViewInfo& View)const {
    const float T=TakeAge();
    const auto Face=FacingSource();
    const float Impact=DAFinal::Ease(T,1.04f,1.16f)*(1.f-DAFinal::Ease(T,1.16f,1.39f));
    const float Down=DAFinal::Ease(T,1.07f,1.81f);
    const float Length=1.f-.28f*DAFinal::Ease(T,0,.78f)+.30f*DAFinal::Ease(T,.91f,1.46f);
    const auto Center=Capture.Feet+Face.RotateVector(FVector(22,0,113.-68.*Down+
        .68*DAFinal::Rise(T,Capture.Style)+3.*DAFinal::Shudder(T)));
    const auto At=ProtectedMove(this,Center,TakeAxis*Length+FVector(0,0,88.*Down+6.*Impact),9.f);
    View.Location=At;
    View.Rotation=(Center-At).Rotation();
    View.Rotation.Roll=1.9*DAFinal::Shudder(T)-5.*Impact+4.*Down;
    View.FOV=68.f+11.f*Down+6.f*Impact;
}

void ADAOperator::TakeFrame(float Dt) {
    if(!TakeStarted)ReceiveContact();
    if(TakeRested)return;
    const float T=TakeAge();
    if(auto* Foe=Attacker.Get()) {
        if(T<DAFinal::Release)Foe->HoldTarget(Capture.Feet,T);
        else {Foe->ReleaseTarget();Attacker.Reset();}
    }
    if(!SplitSuit) {
        Joints.Draw(this,Dt);
        const double Lift=DAFinal::Rise(T,Capture.Style);
        const float Tension=DAFinal::Grip(T);
        const FQuat Facing=FacingSource();
        const FVector Center=Capture.Feet+Facing.RotateVector(FVector(13.*Tension,3.*DAFinal::Shudder(T),Lift));
        const FQuat Bent=FRotator(Capture.Style==DAFinal::Jaws?-18*Tension:11*Tension,
            9.*DAFinal::Shudder(T),-12.*DAFinal::Pull(T)).Quaternion();
        Suit->SetWorldLocationAndRotation(Center,Facing*Bent*FRotator(0,-90,0).Quaternion());
        if(T<DAFinal::Tear)return;
        SplitSuit=true;
        Scatter();
        if(T<DAFinal::Tear+.28f && GetWorld()->AllowAudioPlayback()) {
            if(FabricBreak)UGameplayStatics::PlaySoundAtLocation(this,FabricBreak,Center+FVector(0,0,118),.81f,.68f);
            if(WetImpact)UGameplayStatics::PlaySoundAtLocation(this,WetImpact,Center+FVector(0,0,90),.84f,.82f);
        }
    }
    const float Age=T-DAFinal::Tear;
    for(auto& Part:Remains)if(auto* FragmentMesh=Part.Skin.Get()) {
        const double U=FMath::Clamp(double(Age/Part.Span),0.,1.);
        auto Here=FMath::Lerp(Part.From,Part.To,U);
        Here.Z+=4.*Part.Arc*U*(1.-U);
        const float Bounce=DAFinal::Ease(Age,Part.Span,Part.Span+.16f);
        Here.Z+=3.5*FMath::Sin(PI*Bounce);
        const FQuat Turn=FQuat(FVector::UpVector,Part.Spin*FMath::Sin(PI*U))*
            FQuat::Slerp(Part.Start,Part.Rest,U).GetNormalized();
        FragmentMesh->SetWorldLocationAndRotation(Here-Turn.RotateVector(Part.Pivot),Turn);
    }
    if(Stains) {
        for(int I=0;I<Drops.Num();++I) {
            const auto& Drop=Drops[I];
            const double U=FMath::Clamp(double(Age/Drop.Span),0.,1.);
            auto Here=FMath::Lerp(Drop.From,Drop.To,U);
            Here.Z+=4.*Drop.Arc*U*(1.-U);
            const auto Spread=DAFinal::Ease(Age,Drop.Span,Drop.Span+.31f);
            const auto Scale=FMath::Lerp(FVector(.023,.021,.036),Drop.Scale,double(Spread));
            Stains->UpdateInstanceTransform(I,FTransform(Drop.Rest,Here,Scale),true,I+1==Drops.Num(),true);
        }
    }
    if(T>=DAFinal::Cut)TakeRested=true;
}

void ADAOperator::Scatter() {
    if(!Suit || Joints.Bind.IsEmpty() || !Suit->GetSkinnedAsset())return;
    // Split the licensed suit in its current articulated pose. Each copy keeps
    // one group of bones. Collapse the remaining skin to that joint instead
    // of stretching triangles between six independently moving pieces.
    const auto& Bones=Joints.Work;
    const int Root=Joints.Root;
    const auto SuitPose=Suit->GetComponentTransform();
    auto Joint=[&](int I){return Bones[Root+I].GetTranslation();};
    FRandomStream Rng(int32(FMath::RoundToInt(Capture.Feet.X)*31+FMath::RoundToInt(Capture.Feet.Y)));
    const FVector Base=Capture.Feet;
    const FVector Up=FVector::UpVector;
    const FQuat Facing=FacingSource();
    auto Ground=[&](FVector Offset,double Half,FVector& Normal) {
        const FVector Start=Base+FVector(0,0,53);
        const FVector High=ProtectedMove(this,Start,Offset,float(FMath::Max(1.,Half)));
        FHitResult Hit;
        if(GetWorld()->LineTraceSingleByChannel(Hit,High,High-Up*180.,ECC_Visibility,
           FCollisionQueryParams(NAME_None,false,this)) && Hit.ImpactNormal.Z>.55) {
            Normal=Hit.ImpactNormal;
            return Hit.ImpactPoint+Half*Normal;
        }
        Normal=Up;
        return Base+Half*Up;
    };
    const double Yaw[]={152,-118,-68,61,-167,118};
    const double Radius[]={44,117,103,143,123,85};
    const double Clearance[]={16,13,7,7,10,10};
    for(int I=0;I<6;++I) {
        auto* FragmentMesh=NewObject<UPoseableMeshComponent>(this);
        FragmentMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        FragmentMesh->SetGenerateOverlapEvents(false);
        FragmentMesh->SetCastShadow(true);
        FragmentMesh->SetBoundsScale(2.1f);
        FragmentMesh->SetSkinnedAssetAndUpdate(Suit->GetSkinnedAsset());
        FragmentMesh->RegisterComponent();
        if(FragmentMesh->BoneSpaceTransforms.Num()!=Bones.Num()) {FragmentMesh->DestroyComponent();continue;}
        auto Pose=Bones;
        for(int J=0;J<Pose.Num();++J) {
            const int Region=DAFinal::Part(J-Root);
            if(Region==I)continue;
            // Keep a nonzero reciprocal for the local-space conversion when a
            // visible limb descends from an invisible parent.
            Pose[J]=FTransform(FQuat::Identity,Joint(DAFinal::Joint[I?I:Region]),FVector(.0005));
        }
        for(int J=0;J<Pose.Num();++J) {
            const int K=Joints.Parents[J];
            FragmentMesh->BoneSpaceTransforms[J]=K<0?Pose[J]:Pose[J].GetRelativeTransform(Pose[K]);
            FragmentMesh->BoneSpaceTransforms[J].NormalizeRotation();
        }
        FragmentMesh->MarkRefreshTransformDirty();
        auto& Part=Remains.AddDefaulted_GetRef();
        Part.Skin=FragmentMesh;
        const auto A=Joint(DAFinal::Joint[I]),B=Joint(DAFinal::End[I]);
        Part.Pivot=FMath::Lerp(A,B,I==1?.43:.52);
        Part.From=SuitPose.TransformPosition(Part.Pivot);
        Part.Start=SuitPose.GetRotation();
        FVector Normal;
        auto Out=Facing.RotateVector(FRotator(0,Yaw[I]+Rng.FRandRange(-12.f,12.f),0).Vector());
        Part.To=Ground(Out*Radius[I],Clearance[I],Normal);
        auto Axis=FVector::VectorPlaneProject(Out,Normal).GetSafeNormal();
        const auto Along=Part.Start.RotateVector((B-A).GetSafeNormal());
        Part.Rest=(FQuat(Axis,Rng.FRandRange(-.95f,.95f))*FQuat::FindBetweenNormals(Along,Axis)*Part.Start).GetNormalized();
        Part.Span=Rng.FRandRange(.43f,.69f);
        Part.Arc=122.5f*Part.Span*Part.Span;
        Part.Spin=Rng.FRandRange(1.4f,3.3f)*(I%2?-1.f:1.f);
    }
    if(Remains.Num()) {Suit->SetVisibility(false);Suit->SetCastShadow(false);}
    auto* Ball=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    if(!Ball)return;
    Stains=NewObject<UInstancedStaticMeshComponent>(this);
    Stains->SetStaticMesh(Ball);
    Stains->SetMobility(EComponentMobility::Movable);
    Stains->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Stains->SetGenerateOverlapEvents(false);
    Stains->SetCastShadow(false);
    Stains->RegisterComponent();
    auto* Surface=LoadObject<UMaterialInterface>(nullptr,TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    auto* Red=Surface?Stains->CreateDynamicMaterialInstance(0,Surface):nullptr;
    if(!Red)return;
    Red->SetVectorParameterValue(TEXT("Color"),FLinearColor(.235f,.0028f,.0037f));
    Red->SetScalarParameterValue(TEXT("Roughness"),.23f);
    const FVector Pool=Remains.Num()?Remains[0].To-Base:FVector::ZeroVector;
    for(int I=0;I<61;++I) {
        auto& D=Drops.AddDefaulted_GetRef();
        const auto Ray=FRotator(0,Rng.FRandRange(-180.f,180.f),0).Vector();
        const bool Main=I<11;
        const auto Offset=Main?FVector(Pool.X,Pool.Y,0)+Ray*Rng.FRandRange(3.f,24.f):Ray*Rng.FRandRange(35.f,158.f);
        D.From=Base+Up*Rng.FRandRange(70.f,139.f)+Ray*9.;
        FVector Normal;
        D.To=Ground(Offset,.26+I*.003,Normal);
        D.Rest=FRotationMatrix::MakeFromZX(Normal,Ray).ToQuat();
        const double Width=Main?Rng.FRandRange(.29f,.61f):Rng.FRandRange(.012f,.082f);
        D.Scale=FVector(Width,Width*Rng.FRandRange(.36f,.88f),Main?.0045:.003);
        D.Span=Rng.FRandRange(.29f,.69f);D.Arc=122.5f*D.Span*D.Span;
        Stains->AddInstance(FTransform(D.Rest,D.From,FVector(.02)),true);
    }
#if WITH_EDITOR
    if(FParse::Param(FCommandLine::Get(),TEXT("DACatchCheck")) || FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe")))
        UE_LOG(LogTemp,Display,TEXT("CaptureCheck scattered %d suit pieces, %d stains at %.3f"),Remains.Num(),Drops.Num(),TakeAge());
#endif
}

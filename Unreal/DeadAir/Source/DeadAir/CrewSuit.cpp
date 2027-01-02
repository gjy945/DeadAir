#include "DAStation.h"
#include "Highway.h"
#include "Camera/CameraComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInterface.h"
#include "Engine/World.h"
#include "Kismet/GameplayStatics.h"
#include "Net/UnrealNetwork.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

void ADAOperator::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps)const {
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(ADAOperator,Wear);
    DOREPLIFETIME_CONDITION(ADAOperator,LeanIntent,COND_SkipOwner);
    DOREPLIFETIME(ADAOperator,DivePose);
    DOREPLIFETIME(ADAOperator,RopeSide);
    DOREPLIFETIME(ADAOperator,Capture);
    DOREPLIFETIME(ADAOperator,Fallen);
    DOREPLIFETIME(ADAOperator,Aisle);
}
bool ADAOperator::Dashing()const {
    auto* Desk=Cast<ADADesk>(GetController());
    return !Fallen && (Stamina>0 || (Desk && (Desk->Hunted() || Desk->Fed>0)));
}
void ADAOperator::BeginPlay() {
    Super::BeginPlay();
    if(UGameplayStatics::GetCurrentLevelName(this)!=TEXT("NightShift")) {
        FabricBreak=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Crack.Crack"));
        WetImpact=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/ClumpHit.ClumpHit"));
    }
    if(GetNetMode()==NM_Standalone)return;
    // Other players cannot pin someone in a doorway, obstruct a pickup or
    // invalidate a pursuit graph built before the late joiner arrived.
    GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
    GetCapsuleComponent()->SetCollisionResponseToChannel(ECC_Visibility,ECR_Ignore);
    if(UGameplayStatics::GetCurrentLevelName(this)==TEXT("L007")) {
        GetCapsuleComponent()->SetCapsuleSize(32,34);
        bUseControllerRotationYaw=false;
        Eye->bUsePawnControlRotation=false;
        Eye->SetRelativeLocation(FVector::ZeroVector);
        auto* M=GetCharacterMovement();
        M->GravityScale=0;
        M->SetMovementMode(MOVE_Custom,7);
    }
    SetNetUpdateFrequency(50);
    bAlwaysRelevant=true;
    StandIn();
    if(UGameplayStatics::GetCurrentLevelName(this)==TEXT("L069")) {
        auto* Lead=Cast<ADADesk>(GetWorld()->GetFirstPlayerController());
        if(!Lead || !Lead->Motorway || !Lead->Motorway->Car.Walking)Ride(true);
    }
}
void ADAOperator::Ride(bool Seated) {
    if(InCar==Seated)return;
    InCar=Seated;
    auto* Move=GetCharacterMovement();
    Move->StopMovementImmediately();
    if(Seated) Move->DisableMovement();
    Move->SetComponentTickEnabled(!Seated);
    if(HasAuthority())SetReplicateMovement(!Seated);
    SetActorEnableCollision(!Seated);
    if(Suit) {
        Suit->SetVisibility(!Seated);
        Suit->SetCastShadow(!Seated);
    }
    if(Seated) {
        Tool->SetVisibility(false);
        Hand->SetVisibility(false);
        Lamp->SetVisibility(false);
        Prop->SetVisibility(false);
        Beam->SetVisibility(false);Penumbra->SetVisibility(false);GlassSpill->SetVisibility(false);
    } else {
        Move->SetMovementMode(MOVE_Walking);
        Joints.Last=LastStep=GetActorLocation();
        StepDistance=0;
    }
}
void ADAOperator::StandIn() {
    if(Suit)return;
    Suit=NewObject<UPoseableMeshComponent>(this);
    Suit->SetupAttachment(GetCapsuleComponent());
    Suit->SetRelativeRotation(FRotator(0,-90,0));
    Suit->SetRelativeLocation(FVector(0,0,-90));
    Suit->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Suit->SetGenerateOverlapEvents(false);
    Suit->SetOwnerNoSee(true);
    Suit->SetCastHiddenShadow(true);
    Suit->SetCastShadow(true);
    Suit->SetBoundsScale(1.65f);
    Suit->RegisterComponent();
    Tool=NewObject<UStaticMeshComponent>(this);
    Tool->SetupAttachment(Suit);
    Tool->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Tool->SetGenerateOverlapEvents(false);
    Tool->SetOwnerNoSee(true);
    Tool->RegisterComponent();
    if(!Joints.BindTo(Suit)) {
        UE_LOG(LogTemp,Error,TEXT("Crew rig missing or mismatched"));
        Suit->SetVisibility(false);
        return;
    }
    Joints.Last=GetActorLocation();
    Joints.Draw(this,.016f);
    if(!Footfall)Footfall=LoadObject<USoundBase>(nullptr,TEXT("/Game/Imported/Audio/Boots.Boots"));
}
void ADAOperator::FallDown() {
    GetCharacterMovement()->StopMovementImmediately();
    GetCharacterMovement()->DisableMovement();
    GetCapsuleComponent()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    if(Suit)Suit->SetOwnerNoSee(false);
    if(Tool)Tool->SetVisibility(false);
    Switched=Wearing=false;
    Prop->SetVisibility(false);
    RefreshGrip();
    ForceNetUpdate();
}
void ADAOperator::ShowCrew(float Dt) {
    if(Joints.Bind.IsEmpty())return;
    const bool Me=IsLocallyControlled();
    Joints.Draw(this,Dt);
    if(!Me && !Fallen) {
        const auto* Lead=Cast<ADADesk>(GetWorld()->GetFirstPlayerController());
        const bool On=(Wear&8) && !(Lead && Lead->InEcho && GetActorLocation().X> -205.);
        Beam->SetVisibility(On);Penumbra->SetVisibility(On);GlassSpill->SetVisibility(On);
        const float Pitch=FRotator::NormalizeAxis(GetBaseAimRotation().Pitch);
        if(InSea())Eye->SetWorldLocationAndRotation(GetActorLocation(),DiverLook());
        else Eye->SetWorldLocationAndRotation(LeanEye(Peek),FRotator(Pitch,GetActorRotation().Yaw,13.*Peek));
        if(On) {
            // The imported reflector is 15 cm ahead of the handle pivot.
            // Move the emitter past the glass, then pull it back at walls.
            const FVector Start=Eye->GetComponentLocation();
            const FVector Lens=Tool->GetComponentTransform().TransformPosition(FVector(0,17.,10.6));
            FHitResult Hit;
            const bool Blocked=GetWorld()->SweepSingleByChannel(Hit,Start,Lens,FQuat::Identity,ECC_Visibility,
                FCollisionShape::MakeSphere(4),FCollisionQueryParams(NAME_None,false,this));
            const FVector End=Blocked?FMath::Lerp(Start,Lens,FMath::Max(0.f,Hit.Time-.08f)):Lens;
            Beam->SetWorldLocationAndRotation(End,(Start+Eye->GetForwardVector()*600.-End).Rotation());
            GlassSpill->SetWorldLocation(End);
            GlassSpill->SetIntensity(.74f);
            GlassSpill->SetAttenuationRadius(21);
        }
    }
}

bool FDASuit::BindTo(UPoseableMeshComponent* Body) {
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,TEXT("/Game/Imported/Creatures/Spectator/Spectator/SkeletalMeshes/Spectator.Spectator"));
    if(!Skin)return false;
    Body->SetSkinnedAssetAndUpdate(Skin);
    const auto& Ref=Skin->GetRefSkeleton();
    Root=Ref.FindBoneIndex(TEXT("Bone_026"))-35;
    if(Root<0 || Root+90>Ref.GetNum() || Body->BoneSpaceTransforms.Num()!=Ref.GetNum())return false;
    Bind=Ref.GetRefBonePose();
    for(int I=0;I<Bind.Num();++I) {
        const int Parent=Ref.GetParentIndex(I);
        Parents.Add(Parent);
        if(Parent!=INDEX_NONE)Bind[I]*=Bind[Parent];
    }
    Work=Bind;
    return true;
}

// Two-link solver with a pole vector. Clamp the reach just before extension
// so knees do not flip when a client receives an unusually long movement.
static FVector CrewBend(FVector A,FVector& End,double Upper,double Lower,FVector Pole) {
    FVector V=End-A;
    const double D=FMath::Clamp(V.Size(),FMath::Abs(Upper-Lower)+.1,Upper+Lower-.02);
    V.Normalize();
    End=A+V*D;
    const double Along=(Upper*Upper-Lower*Lower+D*D)/(2.*D);
    FVector Knee=(Pole-V*(Pole|V)).GetSafeNormal();
    return A+V*Along+Knee*FMath::Sqrt(FMath::Max(0.,Upper*Upper-Along*Along));
}

void FDASuit::Draw(ADAOperator* P,float Dt) {
    const auto Here=P->GetActorLocation();
    const bool Sea=P->InSea(),Wet=P->Underwater(),Rope=!P->Fallen && (P->RopeSide!=0 || (Sea && (P->DivePose&(1u<<27))));
    const auto Yaw=FRotator::DecompressAxisFromByte(P->DivePose&255);
    const auto Gravity=FRotator(-90.*P->RoomTilt(),0,0).Quaternion();
    const auto Bearing=Gravity*FRotator(0,Yaw,0).Quaternion();
    const auto Velocity=(Sea?Bearing:P->GetActorQuat()).UnrotateVector(P->GetVelocity());
    const float Speed=Rope?0.:Sea?Velocity.Size():Velocity.Size2D();
    const bool Walk=Speed>7 && !P->OnSkiff && !P->Fallen && !P->GetCharacterMovement()->IsFalling();
    const float Run=FMath::SmoothStep(304.f,505.f,Speed);
    const float D=FMath::Min(float(Sea?FVector::Dist(Here,Last):FVector::Dist2D(Here,Last)),FMath::Max(0.f,Dt*625.f));
    Last=Here;
    Time+=Dt;
    Duck=FMath::FInterpTo(Duck,(P->bIsCrouched || P->OnSkiff)?1.f:0.f,Dt,16);
    Weight=FMath::FInterpTo(Weight,Walk?1.f:0.f,Dt,12);
    Air=FMath::FInterpTo(Air,P->GetCharacterMovement()->IsFalling()?1.f:0.f,Dt,15);
    const float Old=Phase;
    const double Stride=FMath::Lerp(152.,247.,Run)*(1.-.33*Duck);
    if(Walk)Phase=FMath::Fmod(Phase+float(D/Stride),1.f);
    if(!Sea && Walk && D>.02f && (Phase<Old || (Old<.5f && Phase>=.5f)) && !P->IsLocallyControlled()) {
        if(auto* Lead=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Lead && Lead->HasAuthority())
            if(auto* Q=Cast<ADADesk>(P->GetController()))Q->Footstep(Run>.5f);
        if(auto* Garden=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Garden && Garden->InGrove) {
            const auto Feet=Here-FVector(0,0,89);
            const FName Cue=Feet.Z< -32.?TEXT("Puddle"):FMath::Abs(Feet.Y)>2200 && Feet.X<5300?
                (Phase<.5f?TEXT("OakStep1"):TEXT("OakStep2")):Feet.Z>1750.?TEXT("Boots"):(Phase<.5f?TEXT("Frond1"):TEXT("Frond3"));
            Garden->BaySound(Cue,Feet,P->bIsCrouched?.08f:Run>.5f?.48f:.26f);
        } else if(auto* BoothDesk=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());BoothDesk && BoothDesk->InEcho) {
            const FVector Feet=Here-FVector(0,0,78.);
            BoothDesk->BaySound(TEXT("Boots"),Feet,P->bIsCrouched?.07f:Run>.5f?.43f:.21f);
            if(BoothDesk->HasAuthority() && Feet.X>0.)if(auto* Walker=Cast<ADADesk>(P->GetController()))
                Walker->Booth.Foot(P->bIsCrouched?.033:Run>.5f?.28:.09);
        } else if(auto* Files=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Files && Files->InArchive) {
            Files->BaySound(TEXT("Boots"),Here-FVector(0,0,74),P->bIsCrouched?.08f:Run>.5f?.39f:.22f);
        } else if(auto* Bath=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Bath && Bath->InBath) {
            const FVector Feet=Here-FVector(0,0,P->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
            const double X=Feet.X*.01,Y=Feet.Y*.01;
            const bool InWater=Bath->Pool.Depth(X,Feet.Z*.01)>.018;
            if(InWater)Bath->DisturbBath(P,Run>.5f,false,Phase<.5f?1:-1);
            Bath->BaySound(InWater?TEXT("Puddle"):TEXT("Boots"),Feet,
                           (P->bIsCrouched?.08f:Run>.5f?.45f:.26f)*float(DABath::Hush(X,Y)));
        } else if(auto* Bathhouse=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Bathhouse && Bathhouse->InSpring) {
            const FVector Feet=Here-FVector(0,0,P->bIsCrouched?40:90);
            Bathhouse->BaySound(Feet.Z<568.?TEXT("Puddle"):TEXT("Boots"),Feet,P->bIsCrouched?.08f:Run>.5f?.45f:.26f);
        } else if(auto* Cave=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Cave && Cave->InKarst) {
            const double X=Here.X*.01,Y=Here.Y*.01;
            const bool WetFeet=X>73. && X<103. && Y<0 && FMath::Abs(Y-DAKarst::Spine(X))>1.72;
            const FName Cue=Cave->Karst.OnBoards(X,Y)?(Phase<.5f?TEXT("OakStep1"):TEXT("OakStep2")):
                WetFeet?TEXT("Puddle"):(Phase<.5f?TEXT("Dirt"):TEXT("Boots"));
            Cave->BaySound(Cue,Here-FVector(0,0,85),P->bIsCrouched?.08f:Run>.5f?.49f:.28f);
        } else if(auto* Desert=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Desert && (Desert->InDesert || Desert->InSummit || Desert->InAerie || Desert->InStrand || Desert->InBeacon)) {
            const DASummit::Point Feet{Here.X*.01,Here.Y*.01};
            const bool Board=DASummit::OnBridge(Feet) || Feet.X>222.;
            const bool Dock=(Desert->InBeacon && Here.X< -6260.) || (Desert->InStrand && ((FMath::Abs(Here.X)<900 && FMath::Abs(Here.Y+2400)<150 && Here.Z>815) ||
                (FMath::Abs(Here.X-7900)<280 && Here.Y>-565 && Here.Y<550) ||
                (FMath::Abs(Here.X+9200)<745 && FMath::Abs(Here.Y+3000)<580) ||
                (FMath::Abs(Here.X-6800)<745 && FMath::Abs(Here.Y+2700)<580)));
            const FName Sound=Dock?(Phase<.5f?TEXT("OakStep1"):TEXT("OakStep2")):
                Desert->InStrand && Here.Z<Desert->Strand.Level()*100.+97.?TEXT("Puddle"):
                Desert->InBeacon && Here.Z<100.?TEXT("Puddle"):
                (Desert->InDesert || Desert->InStrand || Desert->InBeacon)?(Phase<.5f?TEXT("SandStep1"):TEXT("SandStep2")):
                Desert->InAerie?(Phase<.5f?TEXT("OakStep1"):TEXT("OakStep2")):
                Board?TEXT("Boots"):DASummit::InIce(Feet)?(Phase<.5f?TEXT("IceStep1"):TEXT("IceStep2")):
                (Phase<.5f?TEXT("SnowStep1"):TEXT("SnowStep2"));
            Desert->BaySound(Sound,Here-FVector(0,0,85),
                P->bIsCrouched?.08f:Run>.5f?.48f:.29f);
        } else if(P->Footfall) {
            auto* Att=NewObject<USoundAttenuation>(P);
            auto& A=Att->Attenuation;
            A.bSpatialize=true;A.bEnableOcclusion=true;A.OcclusionVolumeAttenuation=.32f;
            A.AttenuationShapeExtents.X=100;A.FalloffDistance=Run>.5f?1710:1010;
            UGameplayStatics::PlaySoundAtLocation(P,P->Footfall,Here-FVector(0,0,65),FRotator::ZeroRotator,
                P->bIsCrouched?.08f:Run>.5f?.43f:.23f,Run>.5f?1.08f:.94f,0,Att);
        }
    }
    const float Beat=P->Capture.Style?P->TakeAge():0.f;
    const float Struggle=DAFinal::Grip(Beat),Wrench=DAFinal::Shudder(Beat);
    if(P->Fallen && !P->Capture.Style)Fall=FMath::Min(1.f,Fall+Dt*1.8f);
    const int Held=P->Fallen || P->Capture.Style?0:P->Wear&7;
    Reach=FMath::FInterpTo(Reach,Held?1.f:0.f,Dt,13);
    const float Gait=2*PI*Phase;
    const double Breath=FMath::Sin(Time*2.18);
    const double Feed=P->RopeSide?FMath::Sin(Here.Z*.039):0.;
    const double Pitch=FMath::Clamp(double(FRotator::NormalizeAxis(Sea?FRotator::DecompressAxisFromByte((P->DivePose>>8)&255):P->GetBaseAimRotation().Pitch)),-62.,55.);
    const auto Shift=FVector(2.*Weight*FMath::Sin(Gait),-Duck*12.,
        -30.*Duck-Weight*(5.+2.*Run+2.3*FMath::Cos(2*Gait))+.43*Breath);
    const FQuat Spine=FQuat(FVector::RightVector,-.39*P->Peek)*FQuat(FVector::ForwardVector,-.04-.39*Duck-.18*Run*Weight+.004*Pitch+.008*Breath)*
        FQuat(FVector::UpVector,.10*Weight*FMath::Cos(Gait));
    auto Rest=[&](int I){return Bind[Root+I].GetTranslation();};
    auto Place=[&](int I,FVector At,FQuat Spin){
        auto& Bone=Work[Root+I];
        Bone.SetTranslation(At);
        Bone.SetRotation((Spin*Bind[Root+I].GetRotation()).GetNormalized());
    };
    const auto Hip=Rest(35);
    for(int I=35;I<=49;++I)Place(I,Hip+Shift+Spine.RotateVector(Rest(I)-Hip),Spine);
    const auto Head=Work[Root+40].GetTranslation();
    const auto Tilt=FQuat(FVector::RightVector,.15*P->Peek+.22*Wrench)*FQuat(FVector::ForwardVector,.43*Struggle)*FQuat(FVector::ForwardVector,.012*Pitch+.14*Duck+.07*Run+(Wet?.46+.22*Weight:0.))*Spine;
    Place(40,Head,Tilt);Place(41,Head+Tilt.RotateVector(Rest(41)-Rest(40)),Tilt);
    const FVector Direction=FVector(-Velocity.Y,Velocity.X,0).GetSafeNormal();
    auto Limb=[&](int Start,FVector Anchor,FVector Goal,FVector Pole){
        auto First=Rest(Start+1)-Rest(Start),Second=Rest(Start+2)-Rest(Start+1);
        auto Joint=CrewBend(Anchor,Goal,First.Size(),Second.Size(),Pole);
        Place(Start,Anchor,FQuat::FindBetweenNormals(First.GetSafeNormal(),(Joint-Anchor).GetSafeNormal()));
        Place(Start+1,Joint,FQuat::FindBetweenNormals(Second.GetSafeNormal(),(Goal-Joint).GetSafeNormal()));
        Place(Start+2,Goal,FQuat::Identity);
        return Goal;
    };
    for(int Side=0;Side<2;++Side) {
        const double Sign=Side?-1.:1.;
        const int Leg=Side?53:50,Boot=Side?87:32,Arm=Side?47:43,Hand=Side?61:6;
        double T=FMath::Fmod(Phase+.5*Side,1.);
        const double Support=.49-.13*Run;
        const double Fly=FMath::Clamp((T-Support)/(1.-Support),0.,1.);
        const double Slide=Weight*Stride*(T<Support?.5*Support-T:Support*(FMath::SmoothStep(0.,1.,Fly)-.5));
        const double Lift=FMath::Square(FMath::Sin(Fly*PI))*Weight*(12.+19.*Run);
        auto Shoe=FVector(Sign*(13.+3.*Duck),(P->OnSkiff?21.:-3.)+Sign*(3.+9.*Air),5.5+Lift+Air*(17.+Sign*6.))+Direction*Slide;
        // A trailing foot folds at the knee before the downward kick.
        const double Kick=Sign*FMath::Sin(Gait+.45);
        if(Wet)Shoe={Sign*(14.+2.*Breath),-9.+Kick*(5.+22.*Weight),10.+(1.-Kick)*(4.+Weight*6.)};
        if(Rope)Shoe={Sign*15.,18.-Sign*(11.+4.*Feed),15.+Sign*(9.+5.*Feed)};
        Shoe.Y+=Struggle*(7.+Sign*12.*Wrench);
        Shoe.Z+=Struggle*(12.+Sign*9.*Wrench);
        const auto Foot=Limb(Leg,Rest(Leg)+Shift,Shoe,{.18*Sign,1.,.1});
        auto Rock=FQuat(FVector::ForwardVector,Wet?-.8+.25*Kick:-Lift*.026);
        for(int I=Boot;I<=Boot+2;++I)Place(I,Foot+Rock.RotateVector(Rest(I)-Rest(Boot)),Rock);
        const auto Shoulder=Work[Root+Arm].GetTranslation();
        const double Swing=Weight*Sign*FMath::Cos(Gait+.22);
        auto Grip=Shoulder+FVector(Sign*10.,2.-Swing*(17.+6.*Run),-51.+15.*Run*Weight+9.*Duck+8.*Swing*Swing);
        if(Side)Grip=FMath::Lerp(Grip,Shoulder+FVector(-3.,39.-Pitch*Pitch*.003,-15.+Pitch*.54),double(Reach));
        if(Wet) {
            const double Pull=(1.-Sign*FMath::Cos(Gait))*.5*Weight;
            Grip=Shoulder+FVector(Sign*(18.+18.*Pull),39.-13.*Pull,17.-56.*Pull);
            if(Side && Held)Grip=Shoulder+FVector(-7.,33.,23.+Pitch*.37);
        }
        if(Rope)Grip=Shoulder+FVector(-Sign*12.,31.,8.+Sign*19.);
        if(P->RopeSide && Rope)Grip=Shoulder+FVector(-Sign*16.,42.,-13.+Sign*(19.+Feed*11.));
        Grip=FMath::Lerp(Grip,Shoulder+FVector(Sign*3.,31.+8.*Wrench,Sign*11.+15.*Wrench),double(Struggle));
        const auto Wrist=Limb(Arm,Shoulder,Grip,{.45*Sign,-1.,-.75});
        const FQuat WristSpin=FQuat(FVector::ForwardVector,Side?Reach*1.16:.1);
        for(int I=Hand;I<Hand+25;++I)Place(I,Wrist+WristSpin.RotateVector(Rest(I)-Rest(Hand)),WristSpin);
        if(Side && Held)P->Tool->SetRelativeLocationAndRotation(Wrist+FVector(1,7,Held==DABag::Lamp?-10.:-3.),FRotator(0,0,-Pitch*.64).Quaternion());
    }
    auto& Bones=P->Suit->BoneSpaceTransforms;
    for(int I=0;I<Bones.Num();++I) {
        Bones[I]=Parents[I]==INDEX_NONE?Work[I]:Work[I].GetRelativeTransform(Work[Parents[I]]);
        Bones[I].NormalizeRotation();
    }
    P->Suit->MarkRefreshTransformDirty();
    const float Sink=FMath::SmoothStep(0.f,1.f,Fall);
    // Crouch shortens the capsule and UE also offsets its native mesh.
    // The suit follows the actual capsule floor. Keep horizontal network
    // interpolation but never apply the built-in vertical offset twice.
    const FVector Smooth=P->GetMesh()->GetRelativeLocation();
    const double Feet=-P->GetCapsuleComponent()->GetUnscaledCapsuleHalfHeight();
    const auto Roll=FQuat(FVector::ForwardVector,-Sink*1.57);
    if(Sea) {
        // The capsule stays upright for prediction. The suit pivots about
        // the eyes, including the change of gravity on the line.
        const auto Desired=Bearing*FRotator(Wet?-36.-36.*Weight+.50*Pitch:0.,0,0).Quaternion();
        SwimFacing=SwimStarted?FQuat::Slerp(SwimFacing,Desired,1.-FMath::Exp(-12.*Dt)).GetNormalized():Desired;
        SwimStarted=true;
        const auto Center=Here+P->GetActorQuat().RotateVector(Smooth);
        P->Suit->SetWorldLocationAndRotation(Center-SwimFacing.RotateVector(FVector(0,0,154.-90.*Sink)),
            SwimFacing*FRotator(0,-90,0).Quaternion()*Roll);
    } else if(P->RopeSide && Rope) {
        // The belt stays fixed to the line while the camera turns.
        P->Suit->SetWorldLocationAndRotation(Here+P->GetActorQuat().RotateVector(Smooth)+FVector(0,0,Feet),
            FRotator(0,-90,0).Quaternion());
    } else P->Suit->SetRelativeLocationAndRotation(FVector(Smooth.X-53.*Sink,Smooth.Y,Feet+Sink*19.),FRotator(0,-90,0).Quaternion()*Roll);
    const uint8 Look=P->Fallen || P->Capture.Style?0:P->Wear;
    if(Previous!=Look || (Held && !P->Tool->GetStaticMesh())) {
        Previous=Look;
        UStaticMesh* Mesh=nullptr;
        if(auto* Desk=Cast<ADADesk>(P->GetWorld()->GetFirstPlayerController());Desk && Held && Desk->GearModels.IsValidIndex(Held))
            Mesh=Desk->GearModels[Held];
        P->Tool->EmptyOverrideMaterials();
        P->Tool->SetStaticMesh(Mesh);
        if(Mesh && Held==DABag::Lamp && (Look&8)) {
            // Keep the worn housing. Only the glass on the Poly Haven
            // reflector receives the warm Fresnel material while switched on.
            for(int Slot=0;Slot<Mesh->GetStaticMaterials().Num();++Slot) {
                auto* Face=Mesh->GetMaterial(Slot);
                if(!Face || !Face->GetName().Contains(TEXT("glass")))continue;
                if(auto* Lit=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Ward_OldTube.M_Ward_OldTube")))
                    P->Tool->SetMaterial(Slot,Lit);
            }
        }
        P->Tool->SetVisibility(Mesh!=nullptr);
    }
}

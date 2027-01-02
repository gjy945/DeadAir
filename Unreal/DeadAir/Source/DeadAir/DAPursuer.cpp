#include "DAPursuer.h"
#include "DAWatch.h"
#include "DAStation.h"
#include "OfficeRoute.h"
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

bool ADAPursuer::Prepare(APawn* Player,bool Warehouse,bool Power,bool Street,bool Theatre,bool Stair,int32 Dispatch) {
    bExchange=UGameplayStatics::GetCurrentLevelName(this)==TEXT("L000");
    bClump=Dispatch>=0;
    // This source faces Blender +Y. Interchange imports the animated
    // creature facing -Y, opposite to our other cast members.
    if (bClump) Body->SetRelativeRotation(FRotator(0,90,0));
    bStair=Stair;
    bTheatre=Theatre;
    Subject=Player;
    bKeeper=Warehouse;
    bStreet=Street;
    bHound=Power || Street || Stair;
    CollisionRadius=bClump?57:bTheatre?31:bHound?58:bKeeper?65:53;
    if (!LoadCast(Player)) return false;
    return StartCircuit(Player,Dispatch);
}

bool ADAPursuer::LoadCast(APawn* Player) {
    const FString Id=bDuller?TEXT("Duller"):bUtility?TEXT("Passenger"):bClump?TEXT("Clump"):bTheatre?TEXT("Understudy"):bHound?TEXT("Hound"):bKeeper?TEXT("Keeper"):TEXT("Wire");
    const FString Base=FString::Printf(TEXT("/Game/Imported/Creatures/%s/%s/SkeletalMeshes/%s"),*Id,*Id,*Id);
    auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".")+Id));
    Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.")+Id+TEXT("_Anim")));
    auto Sound=[](const TCHAR* Cue) {
        return LoadObject<USoundBase>(nullptr,*FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue));
    };
    Scream=Sound(bDuller?TEXT("DullerCry"):bUtility?TEXT("PassengerCry"):bClump?TEXT("ClumpCry"):bTheatre?TEXT("Call"):bHound?TEXT("HoundBark"):bKeeper?TEXT("Alarm"):TEXT("Shriek"));
    Growl=Sound(bDuller?TEXT("DullerBreath"):bUtility?TEXT("PassengerClose"):bClump?TEXT("ClumpThroat"):bTheatre?TEXT("Lament"):bHound?TEXT("HoundSnarl"):bKeeper?TEXT("Stalker"):TEXT("Rattle"));
    Weight=Sound(bClump?TEXT("ClumpHit"):TEXT("Stride"));
    Foot=Sound((bDuller || bUtility)?TEXT("Boots"):bClump?TEXT("ClumpPalm"):bTheatre?TEXT("Boots"):bHound?TEXT("Paws"):bKeeper?TEXT("Stride"):TEXT("OakStep2"));
    if (!Skin || !Motion || Motion->GetSkeleton()!=Skin->GetSkeleton() ||
        !Scream || !Growl || !Weight || !Foot || !Player) return false;
#if WITH_EDITOR
    // On a cold DDC the first editor frame may still be compressing this
    // clip. Sampling only once would keep a partial pose for the whole map.
    Motion->WaitOnExistingCompression();
#endif
    Body->SetSkinnedAssetAndUpdate(Skin);
    // Decode once, then use local-space pose interpolation. This avoids an
    // animation restart or a discontinuity when crossing the sprint threshold.
    const auto& Skeleton=Motion->GetSkeleton()->GetReferenceSkeleton();
    const auto& Ref=Skin->GetRefSkeleton();
    if (Ref.GetNum()<(bClump?100:(bTheatre || bUtility)?66:bHound?67:69) || Body->BoneSpaceTransforms.Num()!=Ref.GetNum()) return false;
    const int32 Frames=bClump?190:157;
    if (bClump && Motion->GetPlayLength()<6.29) return false;
    Keys.SetNum(Frames*Ref.GetNum());
    for(int32 I=0;I<Ref.GetNum();++I) {
        const int32 Index=Skeleton.FindBoneIndex(Ref.GetBoneName(I));
        if (Index==INDEX_NONE) return false;
        for(int32 F=0;F<Frames;++F) {
            FTransform& Pose=Keys[F*Ref.GetNum()+I];
            Pose=Ref.GetRefBonePose()[I]; // A compressed clip may omit unanimated joints.
            Motion->GetBoneTransform(Pose,FSkeletonPoseBoneIndex(Index),FAnimExtractContext(double(F)/30.),false);
            if (Pose.ContainsNaN()) return false;
        }
    }
    return true;
}

// Entity 2 stays behind the glass. Reuse the licensed figure and pose
// library without spawning an office patrol or letting it enter the ward.
bool ADAPursuer::StartReflection(APawn* Player,FVector At,FRotator Facing) {
    Subject=Player;
    bDuller=true;
    if(!LoadCast(Player))return false;
    // The existing foot-plant phase drives one sound per actual step.
    // Give it a distinct, muffled recording instead of the player's boots.
    Foot=Weight;
    SetActorLocationAndRotation(At,Facing);
    Animate(.19f,0.f);
    Body->RefreshBoneTransforms();
    bReady=true;
    return true;
}
void ADAPursuer::InGlass(FVector At,FRotator Facing,float Dt) {
    const float Step=FVector::Distance(GetActorLocation(),At);
    SetActorLocationAndRotation(At,Facing);
    Animate(Dt,Dt>0.f?FMath::Min(Step,Dt*440.f):0.f);
}

bool ADAPursuer::StartOffice(APawn* Player) {
    Subject=Player;
    bDuller=true;
    CollisionRadius=43.f;
    if (!LoadCast(Player) || !StartCircuit(Player,-1))return false;
    for (int I=0;I<4;++I) {
        const FVector At(DAOffice::PortX(I)+105.,DAOffice::PortY(I),140);
        Route.Changing(FBox(At-FVector(260,90,165),At+FVector(260,90,165)));
    }
    Route.Changing(FBox(FVector(3740,-2010,-23),FVector(3900,-1110,339)));
    Route.Changing(FBox(FVector(4900,-361,-31),FVector(5060,361,355)));
    return true;
}

bool ADAPursuer::StartUtility(APawn* Player,bool RelayHall) {
    Subject=Player;
    bUtility=true;
    bGallery=RelayHall;
    CollisionRadius=46.f;
    Body->SetRelativeScale3D(FVector(.9));
    if (!LoadCast(Player) || !StartCircuit(Player,-1)) return false;
    Route.Changing(FBox(FVector(1830,-111,-60),FVector(7030,177,526)));
    Route.Changing(FBox(FVector(7260,-333,-391),FVector(7960,45,502)));
    for (int I=0;I<2;++I) {
        const FVector Door(DAUtility::Portal(I)+91.,2000+DAUtility::Sign(I)*227.,116.);
        Route.Changing(FBox(Door-FVector(225,48,160),Door+FVector(225,48,160)));
    }
    return true;
}

bool ADAPursuer::StartCulvert(APawn* Player) {
    bCulvert=bHound=true;
    Subject=Player;
    CollisionRadius=52.f;
    return LoadCast(Player) && StartCircuit(Player,-1);
}

bool ADAPursuer::StartGuide(APawn* Player,FVector At) {
    GuideOnly=bHound=true;
    Subject=Player;
    if (!LoadCast(Player)) return false;
    SetActorLocationAndRotation(At,FRotator::ZeroRotator);
    bReady=true;
    Animate(0,0);
    Body->RefreshBoneTransforms();
    return true;
}

void ADAPursuer::ClimbTo(FVector At,FRotator Slope,float Dt) {
    if(Executing())return;
    if(HoldUntil>=0)ReleaseTarget();
    if (!GuideOnly || !bReady)return;
    const auto Before=GetActorLocation();
    SetActorLocationAndRotation(At,Slope);
    Animate(Dt,FVector::Dist2D(Before,At));
}

void ADAPursuer::GuideTo(FVector At,float Dt,bool Waiting,bool Sniffing) {
    if(Executing())return;
    if(HoldUntil>=0)ReleaseTarget();
    if (!GuideOnly || !bReady) return;
    const auto Before=GetActorLocation();
    const double Yaw=Waiting?FMath::Sin(Breath*2.*PI)*47.:Sniffing?-11.+12.*FMath::Sin(Breath*4.*PI):0.;
    const double Tilt=Sniffing?(-8.+2.5*FMath::Sin(Breath*6.*PI)):0.;
    // Tip from the shoulder, not from the end of the nose.
    Body->SetRelativeLocation(FVector(0,0,-Tilt*.84));
    SetActorLocationAndRotation(At,FMath::RInterpTo(GetActorRotation(),FRotator(Tilt,Yaw,0),Dt,8.f));
    Animate(Dt,FVector::Dist2D(Before,At));
}

bool ADAPursuer::StartCircuit(APawn* Player,int32 Dispatch) {
    const auto& Ref=Body->GetSkinnedAsset()->GetRefSkeleton();
    const double Side=Dispatch==1?1.:-1.;
    Circuit=bDuller?
        TArray<FVector>{{3720,0,0},{2940,0,0},{2960,275,0},{2200,939,0},{1360,1515,0},
                        {219,1351,0},{315,-1150,0},{1252,-1510,0},{2230,-937,0},
                        {2820,-277,0},{4080,0,0},{4550,277,0}}:
        bUtility?
        (bGallery?TArray<FVector>{{11600,2000,0},{9870,2000,0},{14540,2010,0},{12510,1950,0}}:
         TArray<FVector>{{3990,440,DAUtility::Height(3990)},{2760,417,DAUtility::Height(2760)},
                        {5590,440,0},{6640,435,0},{3450,452,DAUtility::Height(3450)}}):
        bCulvert?
        TArray<FVector>{{2296,6472,0},{2300,5704,0},{477,5704,0},{506,7100,0},
                        {2290,7096,0},{2290,6110,0}}:
        bClump?
        TArray<FVector>{{2820,1130*Side,0},{2800,561*Side,0},{1160,513*Side,0},{1160,-525*Side,0},
                       {2920,-517*Side,0},{3170,39,0},{2820,575*Side,0},{3090,1255*Side,0}}:
        bStair?
        TArray<FVector>{{1200,1200,-1440},{1200,0,-1200},{0,0,-960},{1200,1200,-1440},
                       {0,1200,-1680},{0,0,-1920},{0,1200,-1680}}:
        bTheatre?
        TArray<FVector>{{1500,-900,0},{940,-904,0},{940,894,0},{2080,892,0},{3000,915,140},
                        {3110,-575,140},{2930,-896,140},{1500,-901,0},{1500,920,0},{360,925,0},{360,-894,0}}:
        bStreet?
        TArray<FVector>{{5600,0,0},{2900,-208,0},{1330,-686,3},{1280,-2430,3},
                        {3020,-2360,3},{3830,-1800,3},{3770,-195,0},{5390,128,0},
                        {5650,1040,3},{5510,2450,3},{2470,2380,3},{2310,781,3}}:
        bHound?
        TArray<FVector>{{4370,2440,0},{4540,2680,0},{4500,1060,0},{4700,631,50},
                        {3670,631,310},{2200,631,282},{1160,690,0},{1230,2040,0},
                        {2210,2910,0},{3100,3050,0},{4520,2980,0}}:
        bKeeper?
        TArray<FVector>{{4280,2070,0},{3100,810,0},{1900,2320,0},{1000,1790,0},{2910,3170,0},{4600,2780,240}}:
        // Follow the two extensions, not the answering desk. A runner, a
        // sighting or the recorder's return call can still draw it there.
        TArray<FVector>{{1680,1680,0},{720,1200,0},{480,720,0},{960,240,0},{1940,720,0},
                        {2630,1680,0},{3600,2160,0},{4560,1200,0},{3360,1200,0},{2630,1680,0}};
    SetActorLocationAndRotation(Circuit[0],(Circuit[1]-Circuit[0]).Rotation());
    if (!Route.Build(GetWorld(),Player,Circuit[0],CollisionRadius,bClump?64:bTheatre?96:bHound?61:106)) return false;
    if (bStair) Route.Changing(FBox(FVector(-400,-211,-1960),FVector(-60,211,-1620)));
    if (bTheatre) {
        for (int I=0;I<4;++I) for (int S:{-1,1}) {
            const FVector Centre(350+580*I,S*1060,0),Extent(228,215,165);
            Route.Changing(FBox(Centre-Extent,Centre+Extent));
        }
        Route.Changing(FBox(FVector(3200,-171,0),FVector(3470,886,360)));
    }
    UE_LOG(LogTemp,Display,TEXT("Hunt %s: %d bones, %d connected floor samples"),*Body->GetSkinnedAsset()->GetName(),Ref.GetNum(),Route.Size());
    Stop=1;
    GoTo(ETrack::Patrol,Circuit[Stop]);
    bReady=true;
    Animate(0,0);
    // Publish the initial pose and bounds at the spawn point before the
    // first visibility query. Movement will drive subsequent pose updates.
    Body->RefreshBoneTransforms();
    return true;
}

USoundAttenuation* ADAPursuer::Range(TObjectPtr<USoundAttenuation>& Slot,float Distance) {
    if(!Slot) {
        Slot=NewObject<USoundAttenuation>(this);
        auto& Profile=Slot->Attenuation;
        Profile.bSpatialize=true;
        Profile.bAttenuate=true;
        Profile.AttenuationShapeExtents.X=105.f;
        Profile.FalloffDistance=Distance;
        Profile.DistanceAlgorithm=EAttenuationDistanceModel::Linear;
        Profile.bEnableOcclusion=true;
        Profile.OcclusionLowPassFilterFrequency=1850.f;
        Profile.OcclusionVolumeAttenuation=.62f;
        Profile.OcclusionInterpolationTime=.12f;
    }
    return Slot.Get();
}
void ADAPursuer::Voice(USoundBase* Sound,float Height,float Volume,float Pitch) {
    if (!GetWorld()->AllowAudioPlayback()) return;
    // Mouth sounds follow the head. Set attenuation BEFORE Play, even for a short bark.
    UGameplayStatics::SpawnSoundAttached(Sound,RootComponent,NAME_None,FVector(0,0,Height),
        EAttachLocation::KeepRelativeOffset,true,Volume,Pitch,0.f,Range(CryRange,2600.f));
}
void ADAPursuer::Plant(bool Running,bool Right) {
    if(!GetWorld()->AllowAudioPlayback())return;
    const auto* Desk=Cast<ADADesk>(GetWorld()->GetFirstPlayerController());
    const float Level=Desk?Desk->FieldPrefs.FootVolume:1.f;
    if(Level<=0.f)return;
    // Leave the impact at the planted foot, even if the body has already moved on.
    auto* Profile=Running?Range(RunRange,2350.f):Range(WalkRange,1500.f);
    const FVector Sole=GetActorLocation()+FVector(0,0,12)+GetActorRightVector()*(Right?11.:-11.);
    const float Pitch=(Right?.965f:1.035f)*(Running?1.06f:.91f);
    auto AtFoot=[&](USoundBase* Wave,float Gain,float Rate) {
        UGameplayStatics::PlaySoundAtLocation(this,Wave,Sole,FRotator::ZeroRotator,
            Level*Gain,Rate,0.f,Profile,nullptr,this);
    };
    // Paw pads, palms and shoes retain their own attack. A keeper already
    // uses the heavy strike as its primary sound, so never double that wave.
    AtFoot(Foot,Running?1.06f:.78f,Pitch);
    if(Foot!=Weight) {
        const float Mass=bHound?.23f:bClump?.63f:(bDuller || bUtility || bTheatre)?.40f:.61f;
        AtFoot(Weight,Mass*(Running?1.f:.74f),Pitch*(bHound?1.38f:1.f));
    }
}

void ADAPursuer::Animate(float Dt,float Distance) {
    Breath=FMath::Fmod(Breath+Dt/3.f,1.f);
    const float Previous=Phase;
    const float Pace=bDuller?170.f:bClump?108.f:bHound?98.f:bKeeper?167.f:154.f;
    const float Rush=bDuller?356.f:bClump?188.f:bHound?175.f:bKeeper?297.f:268.f;
    const float Amount=Dt>0 ? Distance/Dt : 0;
    MoveWeight=FMath::FInterpTo(MoveWeight,Amount>3?1.f:0.f,Dt,14);
    RunWeight=FMath::FInterpTo(RunWeight,FMath::SmoothStep(195.f,395.f,Amount),Dt,10);
    const float NextPhase=Previous+Distance/FMath::Lerp(Pace,Rush,RunWeight);
    Phase=FMath::Fmod(NextPhase,1.f);
    // A long frame can cross the opposite foot and wrap. Never replay a backlog.
    if (Dt>0 && Distance>0 && DAField::CrossedStep(Previous,NextPhase))
        Plant(Pursuing() || (GuideOnly && Amount>320.f),Phase>=.5f);
    TArray<FTransform>& Bones=Body->BoneSpaceTransforms;
    const int32 Count=Bones.Num();
    auto Read=[&](int32 Bone,float Frame) {
        const int32 I=FMath::FloorToInt(Frame);
        FTransform Out;
        Out.Blend(Keys[I*Count+Bone],Keys[FMath::Min(I+1,bClump?189:156)*Count+Bone],Frame-I);
        return Out;
    };
    for(int32 I=0;I<Count;++I) {
        FTransform Stride;
        Stride.Blend(Read(I,93+30*Phase),Read(I,126+30*Phase),RunWeight);
        Bones[I].Blend(Read(I,90*Breath),Stride,MoveWeight);
        if (bClump && Reach.Active) {
            const FTransform Base=Bones[I];
            const float Blend=FMath::Clamp(FMath::Min(ArmTake,1.f-ArmTake)*8.f,0.f,1.f);
            Bones[I].Blend(Base,Read(I,159+ArmTake*30),Blend);
        }
    }
    Body->MarkRefreshTransformDirty();
}

uint8 ADAPursuer::ArmFrame()const {
    // Zero means idle. A blocked arm folds early, so send the pose from
    // collision, not a local timer that would extend through a closed door.
    if(!bClump || !Reach.Active)return 0;
    return uint8(1+FMath::RoundToInt(FMath::Clamp(ArmTake,0.f,1.f)*126.f)) |
        (Reach.HitTested?128:0);
}

bool ADAPursuer::InStrike(const FPrey& Visitor) const {
    const auto Delta=Visitor.Feet-GetActorLocation();
    return Reach.Active && FMath::Abs(Delta.Z)<98 && Reach.Contains(Delta.X,Delta.Y);
}

bool ADAPursuer::LitClump(const FPrey& Visitor) const {
    return bClump && Visitor.Lamp && FVector::DotProduct(
        (GetActorLocation()+FVector(0,0,91)-Visitor.Eyes).GetSafeNormal(),Visitor.Look)>.973;
}

// Only the listen server plans a path, sees players or resolves contact.
// A client interpolates between received poses and drives audio from real travel.
bool ADAPursuer::Mirror(APawn* Agent,ECastRole HunterRole,FVector At,double Heading,bool Chase,float Dt,int8 Slope,uint8 Strike,uint8 Windup) {
    if(Executing())return true;
    if(HoldUntil>=0)ReleaseTarget();
    if(!bReady) {
        bTheatre=HunterRole==ECastRole::Understudy;
        bKeeper=HunterRole==ECastRole::Keeper;
        bStair=HunterRole==ECastRole::StairHound;
        bHound=HunterRole==ECastRole::Hound || bStair;
        bClump=HunterRole==ECastRole::Clump;
        bDuller=HunterRole==ECastRole::Duller;
        bUtility=HunterRole==ECastRole::Passenger;
        if(bUtility)Body->SetRelativeScale3D(FVector(.9));
        Subject=Agent;
        if(!LoadCast(Agent))return false;
        SetActorLocationAndRotation(At,FRotator(0,Heading,0));
        bReady=true;
    }
    VoiceDelay-=Dt;
    if(Chase && !Pursuing()) {
        Voice(Scream,bClump?81:bHound?73:166,1.22f);
        VoiceDelay=1.3f;
    } else if(Chase && VoiceDelay<=0) {
        Voice(Growl,bClump?71:bHound?70:156,.77f,bKeeper?.86f:1.f);
        VoiceDelay=bClump?2.15f:bHound?1.32f:bKeeper?1.7f:2.85f;
    }
    if(bClump) {
        if(Strike && !Reach.Active)Voice(Growl,74,.91f,1.18f);
        if((Strike&128) && !Reach.HitTested)Voice(Weight,75,.94f);
        Reach.Active=Strike!=0;
        Reach.HitTested=(Strike&128)!=0;
        ArmTake=Strike?float((Strike&127)-1)/126.f:0.f;
    }
    if(bStair || bClump) {
        BankPitch=FMath::FInterpTo(BankPitch,Slope*.25f,Dt,24.f);
        Body->SetRelativeRotation(FRotator(BankPitch,0,0).Quaternion()*FRotator(0,bClump?90:-90,0).Quaternion());
    }
    Mode=Chase?ETrack::Chase:ETrack::Patrol;
    const auto Before=GetActorLocation();
    const auto Smooth=FMath::VInterpTo(Before,At,Dt,22);
    SetActorLocationAndRotation(Smooth,Reach.Active?FRotator(0,Heading,0):FMath::RInterpTo(GetActorRotation(),FRotator(0,Heading,0),Dt,24));
    Animate(Dt,FVector::Distance(Before,Smooth));
    if(HunterRole==ECastRole::Wire)RaiseHands(Windup/255.f);
    return true;
}

bool ADAPursuer::Visible(FVector From,FVector To) const {
    return !GetWorld()->LineTraceTestByChannel(From,To,ECC_Visibility,
        FCollisionQueryParams(NAME_None,false,Subject.Get()));
}

bool ADAPursuer::Sees(const FPrey& Visitor) const {
    if (GuideOnly || (bKeeper && Visitor.InAmber)) return false;
    const FVector Here=GetActorLocation();
    const FVector Offset=Visitor.Feet-Here;
    // Never clear a pursuit here. At arm's reach a seated impostor is
    // recognisable, and hearing / last-seen tracking continue independently.
    if (bTheatre && Visitor.Seated && !Visitor.Lamp && Offset.SizeSquared2D()>230.*230.) return false;
    const double Range=bDuller?(Visitor.Lamp?2350.:1090.):bUtility?(Visitor.Lamp?2980.:1670.):bClump?(Visitor.Lamp?2110.:1500.):bTheatre ? (Visitor.Lamp?2150:853) : bStreet ? (Visitor.Dark && !Visitor.Lamp?920:2670) : bHound ? 2050 : bKeeper ? (Visitor.Dark?2580:1320) : 1710;
    if (Offset.SizeSquared()>Range*Range ||
        FVector::DotProduct(Offset.GetSafeNormal2D(),GetActorForwardVector())<(bKeeper?.54:.44)) return false;
    const FVector Eye=Here+FVector(0,0,bClump?94:bHound?52:bDuller?165:bTheatre?167:bKeeper?177:186);
    const auto Clear=[&](const FVector& End) {
        return !(SteamScreen>0 && DAPower::Screened(Eye.X,Eye.Y,Eye.Z,End.X,End.Y,End.Z,SteamScreen))
            && Visible(Eye,End);
    };
    return Clear(Visitor.Eyes) || Clear(FMath::Lerp(Visitor.Feet,Visitor.Eyes,.69));
}

void ADAPursuer::GoTo(ETrack State,FVector Destination) {
    if (State!=Mode) bDirty=true;
    Mode=State;
    Goal=Destination;
}

void ADAPursuer::Hear(FVector Position,float Range) {
    if (GuideOnly || !bReady || Flight>0 || Pursuing() || (Mode==ETrack::Retreat && TimeLeft>0)) return;
    if (!Visible(GetActorLocation()+FVector(0,0,bHound?52:156),Position+FVector(0,0,100))) Range*=.56f;
    if (FVector::DistSquared(Position,GetActorLocation())>Range*Range) return;
    GoTo(ETrack::Listen,Position);
}

void ADAPursuer::BreakOff() {
    if (!bReady) return;
    Speed=0;
    Warnings.Reset();Approach=0;bBracing=false;
    if (bClump) {Reach={}; Roused=0;ArmTake=0;}
    if (bUtility) {Regard={}; LastFeet=FVector::ZeroVector; Flight=2.8f;}
    Depart();
}

void ADAPursuer::BeginSearch() {
    Mode=ETrack::Search;
    TimeLeft=bKeeper?3.6f:4.4f;
    YawAtLoss=GetActorRotation().Yaw;
}

void ADAPursuer::Depart() {
    // The remote puppet has no patrol graph. A short circuit can also
    // have every waypoint inside the usual retreat distance.
    if(Circuit.IsEmpty())return;
    for(int32 I=0;I<Circuit.Num();++I) {
        Stop=(Stop+1)%Circuit.Num();
        if(FVector::Dist2D(GetActorLocation(),Circuit[Stop])>=790.)break;
    }
    TimeLeft=2.8f;
    GoTo(ETrack::Retreat,Circuit[Stop]);
}

bool ADAPursuer::Walk(float Dt,const FPrey* Contact) {
    Replan-=Dt;
    FVector Here=GetActorLocation();
    if (bDirty || (Replan<=0 && FVector::DistSquared(LastPlan,Goal)>38*38)) {
        bDirty=false;
        Next=0;
        LastPlan=Goal;
        Replan=.13f;
        if (!Route.Path(Here,Goal,Waypoints)) {Waypoints.Reset();return true;}
    }
    const float Target=Flight>0?382.f:Pursuing()?(bDuller?(BackTurned?568.f:226.f):bClump?492.f:bTheatre?395.f:bHound?506.f:bKeeper?498.f:478.f):Mode==ETrack::Listen?262.f:148.f;
    const auto* Shift=GetGameInstance<UDANightShift>();
    const float Pace=Pursuing() && Shift ? DACampaign::Pursuit(Shift->Campaign.Difficulty) : 1.f;
    Speed=FMath::FInterpConstantTo(Speed,Target*Pace,Dt,1330.f);
    // Keep walking during the close reveal, but leave space to sidestep.
    if(bBracing)Speed=FMath::Min(Speed,135.f);
    double Left=Speed*Dt;
    // A long frame must not take the last step through a visible target.
    // Use the same chest trace and height as the strike below, not just XY.
    if(Contact && FMath::Abs(Here.Z-Contact->Feet.Z)<103.) {
        const double Gap=FVector::Dist2D(Here,Contact->Feet)-CollisionRadius-34.;
        if(Gap<Left && Visible(Here+FVector(0,0,bHound?71:135),FMath::Lerp(Contact->Feet,Contact->Eyes,.74)))
            Left=FMath::Max(0.,Gap);
    }
    while (Left>.001 && Waypoints.IsValidIndex(Next)) {
        const FVector Delta=Waypoints[Next]-Here;
        const double Length=Delta.Size();
        if (Length<1.) { ++Next; continue; }
        const double Step=FMath::Min(Length,Left);
        FVector Dest=Here+Delta*(Step/Length);
        if (!Route.Floor(Dest)) {bDirty=true;return false;}
        // A long path segment can straddle a landing and an incline.
        // Spending the step along that chord and then snapping to the
        // slope gives a frame-rate-dependent burst of extra travel.
        const double GroundStep=FVector::Dist(Here,Dest);
        if (GroundStep>Step+.001 && GroundStep<Step/.78) {
            Dest=FMath::Lerp(Here,Dest,Step/GroundStep);
            if (!Route.Floor(Dest)) {bDirty=true;return false;}
        }
        if (!Route.Free(Here,Dest)) {bDirty=true;return false;}
        const FRotator Aim(0,Delta.Rotation().Yaw,0);
        const FRotator Turn=FMath::RInterpConstantTo(GetActorRotation(),Aim,Step/Speed,510.f);
        if (bStair || bClump) {
            const float Pitch=FMath::Clamp(float((Dest-Here).Rotation().Pitch),-24.f,24.f);
            BankPitch=FMath::FInterpTo(BankPitch,Pitch,Step/Speed,13.f);
            // Tilt the filmed body only. Yaw and the swept capsule remain upright.
            Body->SetRelativeRotation(FRotator(BankPitch,0,0).Quaternion()*FRotator(0,bClump?90:-90,0).Quaternion());
        }
        SetActorLocationAndRotation(Dest,Turn);
        Here=Dest;
        Left-=Step;
        if (Length-Step<1.) ++Next;
    }
    return !Waypoints.IsValidIndex(Next);
}

// Meeting the eyes interrupts one lunge. A sustained beam is a single
// exposure. Both flashes have to hit the visible head, from the front.
bool ADAPursuer::CanFlash(const FPrey& Visitor) const {
    if(!bHound || Flight>0 || !Sees(Visitor))return false;
    const auto Eye=GetActorLocation()+FVector(0,0,52)+GetActorForwardVector()*52;
    const auto Ray=Eye-Visitor.Eyes;
    return Ray.SizeSquared()<1350.*1350. && (Ray.GetSafeNormal()|Visitor.Look)>.963 && Visible(Visitor.Eyes,Eye);
}
bool ADAPursuer::HoundResponse(float Dt,const FPrey& Visitor,bool Seen) {
    const bool Flash=GetNetMode()==NM_Standalone && Visitor.Lamp && !PreviousLight;
    PreviousLight=Visitor.Lamp;
    FlashWindow-=Dt;
    Resolve-=Dt;
    Hold-=Dt;
    Flight-=Dt;
    const FVector Before=GetActorLocation();
    const FVector Eye=Before+FVector(0,0,52)+GetActorForwardVector()*52;
    const FVector Aim=Eye-Visitor.Eyes;
    const bool Facing=Flight<=0 && Seen && Aim.SizeSquared()<1350.*1350. &&
        FVector::DotProduct(Aim.GetSafeNormal(),Visitor.Look)>.963 && Visible(Visitor.Eyes,Eye);
    if ((Facing && Flash) || TeamFlash) {
        if (FlashWindow>0) {
            Hold=FlashWindow=0;
            Flight=4.f;
            Resolve=7.f;
            // Pick a reachable exit away from the player. Follow the same
            // swept route as the chase, including when on the catwalk.
            double Best=-MAX_dbl;
            for (int I=0;I<Circuit.Num();++I) {
                const FVector Delta=Circuit[I]-Before;
                const double Score=FVector::DotProduct(Delta.GetSafeNormal2D(),Aim.GetSafeNormal2D())
                    - FMath::Abs(Delta.Size()-1700.)/2300.;
                if (Delta.Size2D()>840 && Score>Best) {Stop=I;Best=Score;}
            }
            GoTo(ETrack::Retreat,Circuit[Stop]);
            TimeLeft=Flight;
            Voice(Growl,69,.65f,1.14f);
        } else FlashWindow=4.5f;
    }
    if (Flight>0) {
        Walk(Dt);
        Animate(Dt,FVector::Dist(Before,GetActorLocation()));
        return true;
    }
    if ((Facing || TeamEyes) && Resolve<=0) {Hold=1.85f; Resolve=8.f;}
    if (!Facing && !TeamEyes) Hold=0;
    if (Hold<=0) return false;
    Speed=0;
    SetActorRotation(FMath::RInterpConstantTo(GetActorRotation(),(Visitor.Feet-Before).GetSafeNormal2D().Rotation(),Dt,360.f));
    Animate(Dt,0);
    return true;
}

// Both patrols can follow a portable light. Only the gallery patrol reacts to
// the overhead rail. Do not give away a turn through an opaque partition.
bool ADAPursuer::FaceOrDistract(float Dt,const FPrey& Visitor,bool& Seen) {
    const FVector Here=GetActorLocation(),Eye=Here+FVector(0,0,186);
    const double Range=FVector::Dist2D(Here,Visitor.Feet);
    const double Back=LastFeet.IsZero()?0.:Range-FVector::Dist2D(Here,LastFeet);
    LastFeet=Visitor.Feet;
    Flight=FMath::Max(0.f,Flight-Dt);
    const auto SeesLight=[&](FVector At) {
        return !At.IsZero() && FVector::Dist2D(Here,At)<3240. && Visible(Eye,At);
    };
    const bool Portable=SeesLight(Visitor.Portable);
    const bool Drawn=(Portable || (bGallery && SeesLight(Visitor.Relay))) &&
        (!Seen || (!Visitor.Lamp && Visitor.TravelSpeed<323. && Range>154.));
    if (Drawn || Flight>0) {
        Regard={};
        Seen=false;
        if (Drawn && Flight<=0)GoTo(ETrack::Listen,Portable?
            Visitor.Portable-FVector(0,0,14):FVector(Visitor.Relay.X,Visitor.Relay.Y,0));
        return false;
    }
    const double Facing=FVector::DotProduct(Visitor.Look,(Eye-Visitor.Eyes).GetSafeNormal());
    if (!Regard.Calm(Dt,Seen && Range>116.,Visitor.Lamp,Facing,Visitor.TravelSpeed,
                     FMath::Min(Back,323.*Dt))) return false;
    if (Regard.Released()) {
        Regard={};
        Flight=3.65f;
        Depart();
        Seen=false;
        return false;
    }
    Speed=0;
    SetActorRotation(FMath::RInterpConstantTo(GetActorRotation(),
        (Visitor.Eyes-Eye).GetSafeNormal2D().Rotation(),Dt,148.f));
    Animate(Dt,0);
    return true;
}

void ADAPursuer::RaiseHands(float Fraction) {
    if(Fraction<=0.f)return;
    const float Draw=DAFinal::Ease(Fraction,0.f,.34f)*(1.f-DAFinal::Ease(Fraction,.71f,1.f));
    PlaceArms(GetActorLocation()+GetActorForwardVector()*(49.+39.*Fraction)+FVector(0,0,31.*Draw),.03f+.28f*Draw);
    Body->MarkRefreshTransformDirty();
}

bool ADAPursuer::Advance(float Dt,const FPrey& Visitor,APawn* TargetPawn) {
    if(Executing())return false;
    if(HoldUntil>=0)ReleaseTarget();
    if (GuideOnly || !bReady || !(Dt>0)) return false;
    if (bClump) return AdvanceClump(Dt,Visitor);
    RoarDelay-=Dt;
    VoiceDelay-=Dt;
    TimeLeft-=Dt;
    const FVector Before=GetActorLocation();
    const bool Protected=bKeeper && Visitor.InAmber;
    bool Seen=Sees(Visitor);
    bool CanGrab=true;
    if(bExchange) {
        // The host times each person independently. A newly selected partner
        // cannot inherit the previous runner's completed grab.
        TWeakObjectPtr<APawn> Key=TargetPawn?TargetPawn:Subject.Get();
        for(auto It=Warnings.CreateIterator();It;++It) {
            if(!It.Key().IsValid())It.RemoveCurrent();
            else if(It.Key()!=Key)It.Value().Observe(false,0,Dt);
        }
        auto& Signal=Warnings.FindOrAdd(Key);
        const bool Startled=Signal.Observe(Seen,FVector::Dist2D(Before,Visitor.Feet),Dt);
        CanGrab=Signal.CanCatch();
        bBracing=Signal.Bracing();
        Approach=Signal.Lead();
        if(Startled && (Pursuing() || RoarDelay>0.f)) {
            Voice(Growl,153,1.f,.89f);
            VoiceDelay=1.3f;
        }
    }
    // A duller can charge only while it still sees an unguarded back.
    // Once screened by a wall it walks to the last sighting at stalking speed.
    if (bDuller) BackTurned=DAOffice::Unwatched(
        FVector::DotProduct(Visitor.Look.GetSafeNormal2D(),(Before-Visitor.Feet).GetSafeNormal2D()),Seen);
    if (bUtility && FaceOrDistract(Dt,Visitor,Seen)) return false;
    if (Protected && (Pursuing() || Mode==ETrack::Listen || Mode==ETrack::Search ||
        (Mode==ETrack::Patrol && FVector::Dist2D(Before,Visitor.Feet)<340))) Depart();
    if (Seen && Flight<=0) {
        if (!Pursuing() && RoarDelay<=0) {
            Voice(Scream,bHound?73:166,1.22f);
            RoarDelay=3.f;
            VoiceDelay=1.3f;
        }
        GoTo(ETrack::Chase,Visitor.Feet);
    }
    if (bHound && HoundResponse(Dt,Visitor,Seen)) return false;
    if (Pursuing() && VoiceDelay<=0) {
        Voice(Growl,bHound?70:156,.77f,bKeeper?.86f:1.f);
        VoiceDelay=bHound?1.32f:bKeeper?1.7f:2.85f;
    }
    if (Mode==ETrack::Search) {
        Speed=0;
        if (TimeLeft<=0) Depart();
        else SetActorRotation(FRotator(0,YawAtLoss+71*FMath::Sin(TimeLeft*2.2f)*
            FMath::Min(1.f,((bKeeper?3.6f:4.4f)-TimeLeft)*3.f),0));
    } else {
        if (Mode==ETrack::Retreat && TimeLeft<=0) Mode=ETrack::Patrol;
        if (Walk(Dt,Pursuing() && Seen && !Protected?&Visitor:nullptr)) {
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
    RaiseHands(Approach);
    // Contact requires a visible body and a clear strike, even with a thin
    // partition, the player on the platform above or a lamp near the target.
    return CanGrab && Pursuing() && !Protected && (!bExchange || Sees(Visitor)) &&
        FVector::Dist2D(Here,Visitor.Feet)<CollisionRadius+38 &&
        FMath::Abs(Here.Z-Visitor.Feet.Z)<103 &&
        Visible(Here+FVector(0,0,bHound?71:135),FMath::Lerp(Visitor.Feet,Visitor.Eyes,.74));
}

#if WITH_EDITOR
void ADAPursuer::Portrait(FVector At,FRotator Facing) {
    if (bUtility) {LastFeet=FVector::ZeroVector;Regard={};}
    SetActorLocationAndRotation(At,Facing);
    if (bTheatre || bDuller) Animate(.135f,49);
    else Animate(.55f,0);
    // Frozen review cameras do not tick the patrol after placing the actor.
    Body->RefreshBoneTransforms();
}
#endif

void ADAPursuer::Provoke(FVector Sound,float Radius) {
    if (!bReady || !bClump || Reach.Active) return;
    const FVector Here=GetActorLocation();
    if (!Visible(Here+FVector(0,0,91),Sound+FVector(0,0,85))) Radius*=.45f;
    if (FVector::DistSquared(Here,Sound)>Radius*Radius) return;
    Roused=FMath::Max(Roused,11.f);
    if (!Pursuing()) {GoTo(ETrack::Listen,Sound);bDirty=true;}
}

bool ADAPursuer::AdvanceClump(float Dt,const FPrey& Visitor) {
    const FVector From=GetActorLocation();
    const FVector Delta=Visitor.Feet-From;
    Roused=FMath::Max(0.f,Roused-Dt);
    RoarDelay-=Dt;VoiceDelay-=Dt;TimeLeft-=Dt;
    const bool Seen=Sees(Visitor);
    const bool Dazzled=LitClump(Visitor);
    if (Seen && (Dazzled || Delta.Size2D()<148 || Pursuing())) Roused=10;
    if (!Reach.Active && Roused>0 && Seen) {
        if (!Pursuing() && RoarDelay<=0) {
            Voice(Scream,81,1.13f);RoarDelay=3.f;VoiceDelay=1.6f;
        }
        GoTo(ETrack::Chase,Visitor.Feet);
        if (FMath::Abs(Delta.Z)<98 && Delta.Size2D()<=DAWard::Snatch::Reach &&
            Visible(From+FVector(0,0,87),Visitor.Feet+FVector(0,0,87)) && Reach.Commit(Delta.X,Delta.Y)) {
            Speed=0;
            SetActorRotation(Delta.GetSafeNormal2D().Rotation());
            Voice(Growl,74,.91f,1.18f);
        }
    }
    if (Reach.Active) {
        // Don't let a late door shut on invisible fingers. The arm folds
        // against the first solid surface, and damage uses that same reach.
        const FVector Root=From+FVector(0,0,87);
        const FVector Line(Reach.X,Reach.Y,0);
        FHitResult Hit;
        const bool Blocked=GetWorld()->SweepSingleByChannel(Hit,Root,Root+Line*DAWard::Snatch::Reach,
            FQuat::Identity,ECC_Visibility,FCollisionShape::MakeSphere(7),
            FCollisionQueryParams(NAME_None,false,Subject.Get()));
        // Fold the fingers before the wrist reaches an obstruction.
        const double Cap=Blocked?FMath::Clamp((double(Hit.Distance)-26.)/DAWard::Snatch::Reach,0.,1.):1.;
        const bool Clear=FMath::Abs(Delta.Z)<98 && (!Blocked || Delta.Size2D()<Hit.Distance) &&
            Visible(Root,FMath::Lerp(Visitor.Feet,Visitor.Eyes,.55));
        const bool Before=Reach.HitTested;
        const bool Caught=Reach.Tick(Dt,Delta.X,Delta.Y,Clear);
        if (!Before && Reach.HitTested) Voice(Weight,75,.94f,Blocked?.84f:1.f);
        ArmTake=Reach.Pose();
        if (Blocked && ArmTake>.42f) {
            const double MaxStrike=.42+.18*(2./PI)*FMath::Asin(FMath::Sqrt(Cap));
            ArmTake=FMath::Min(ArmTake,float(MaxStrike));
            if (Reach.Time>.6) ArmTake*=FMath::Clamp(float((1.-Reach.Time)/.4),0.f,1.f);
        }
        if (!Reach.Active) {bDirty=true;Replan=0;}
        Animate(Dt,0);
        return Caught;
    }
    Reach.Tick(Dt,0,0,false);
    if (Pursuing() && VoiceDelay<=0) {Voice(Growl,71,.83f);VoiceDelay=2.15f;}
    if (Mode==ETrack::Search) {
        Speed=0;
        SetActorRotation(FRotator(0,YawAtLoss+65*FMath::Sin(TimeLeft*2.25f)*
            FMath::Min(1.f,(4.4f-TimeLeft)*2.1f),0));
        if (TimeLeft<=0) Depart();
    } else if (Mode==ETrack::Patrol && Roused<=0) {
        // A quiet person may cross the room without attracting its attention.
        Speed=0;
    } else if (TimeLeft<=0 || Mode==ETrack::Chase || Mode==ETrack::Listen || Mode==ETrack::Retreat) {
        if (Walk(Dt)) {
            if (Mode==ETrack::Listen || (Pursuing() && !Seen)) BeginSearch();
            else {
                Stop=(Stop+1)%Circuit.Num();
                if (Pursuing()) BeginSearch();
                else {
                    GoTo(ETrack::Patrol,Circuit[Stop]);
                    bDirty=true;
                    TimeLeft=.55f;
                }
            }
        }
    }
    Animate(Dt,FVector::Dist(From,GetActorLocation()));
    return false;
}
#if WITH_EDITOR
void ADAPursuer::StrikeFrame(FVector At,double Yaw,double Time) {
    Portrait(At,FRotator(0,Yaw,0));
    Reach={};Reach.Active=true;Reach.Time=Time;
    ArmTake=Time;
    Animate(.043f,0);
    Body->RefreshBoneTransforms();
}
#endif

uint8 ADAPursuer::AttackForm()const {
    return bClump?DAFinal::Sweep:bHound?DAFinal::Jaws:DAFinal::Hands;
}
bool ADAPursuer::Executing()const {
    return HoldUntil>=0 && GetWorld()->GetTimeSeconds()<HoldUntil;
}
void ADAPursuer::ReleaseTarget() {
    if(HoldUntil<0)return;
    HoldUntil=-1;
    Body->SetRelativeLocationAndRotation(BodyOrigin,BodyFacing);
    Animate(0,0);
}
void ADAPursuer::HoldTarget(FVector At,float Elapsed) {
    if(!bReady || Elapsed>=DAFinal::Release)return;
    if(HoldUntil<0) {
        BodyOrigin=Body->GetRelativeLocation();
        BodyFacing=Body->GetRelativeRotation().Quaternion();
        if(Elapsed<.48f)Voice(Growl,bHound?68:137,.95f,bHound?.91f:.80f);
    }
    HoldUntil=GetWorld()->GetTimeSeconds()+DAFinal::Release-Elapsed;
    const float Grip=DAFinal::Grip(Elapsed),Shake=DAFinal::Shudder(Elapsed);
    const auto Heading=(At-GetActorLocation()).GetSafeNormal2D();
    if(!Heading.IsNearlyZero())SetActorRotation(Heading.Rotation());
    const float Lunge=Grip*(bHound?19.f:12.f);
    const float Bend=Grip*(bHound?15.f:-7.f)-DAFinal::Lift(Elapsed)*6.f;
    Body->SetRelativeLocationAndRotation(BodyOrigin+FVector(Lunge,2.*Shake,bHound?Grip*12.f:0.f),
        FRotator(Bend,bHound?Shake*11.f:Shake*3.f,Shake*4.f).Quaternion()*BodyFacing);
    Animate(0,0);
    if(bClump) {
        auto& Pose=Body->BoneSpaceTransforms;
        const int Frame=159+FMath::RoundToInt(30.f*(.23f+.53f*Grip));
        for(int I=0;I<Pose.Num();++I) {
            const auto Base=Pose[I];
            Pose[I].Blend(Base,Keys[Frame*Pose.Num()+I],Grip);
        }
    } else if(!bHound)PlaceArms(At,Elapsed);
    Body->MarkRefreshTransformDirty();
}

// Rotate the shoulder and elbow in component space, preserving lengths,
// wrist orientation, the original skin and the character's individual proportions.
void ADAPursuer::PlaceArms(FVector At,float Age) {
    auto& Local=Body->BoneSpaceTransforms;
    const auto& Ref=Body->GetSkinnedAsset()->GetRefSkeleton();
    TArray<FTransform,TInlineAllocator<96>> Pose;
    Pose.Append(Local.GetData(),Local.Num());
    for(int I=0;I<Pose.Num();++I) {
        const int Parent=Ref.GetParentIndex(I);
        if(Parent!=INDEX_NONE)Pose[I]*=Pose[Parent];
    }
    const auto Mesh=Body->GetComponentTransform();
    for(int Side=0;Side<2;++Side) {
        const double Sign=Side?1.:-1.;
        const TCHAR* Name=bDuller || bKeeper?(Side?TEXT("R_wrist_040"):TEXT("L_wrist_017")):
            bUtility || bTheatre?(Side?TEXT("mixamorig_RightHand_035"):TEXT("mixamorig_LeftHand_011")):
            Side?TEXT("CATRigRArmPalm_051"):TEXT("CATRigLArmPalm_032");
        int Hand=Ref.FindBoneIndex(Name);
        if(Hand==INDEX_NONE && bUtility)Hand=Ref.FindBoneIndex(Side?TEXT("mixamorig:RightHand_035"):TEXT("mixamorig:LeftHand_011"));
        if(Hand==INDEX_NONE)continue;
        const int Elbow=Ref.GetParentIndex(Hand);
        if(Elbow<=0)continue;
        const int Shoulder=Ref.GetParentIndex(Elbow);
        if(Shoulder<=0)continue;
        const auto A=Pose[Shoulder].GetLocation(),B=Pose[Elbow].GetLocation(),C=Pose[Hand].GetLocation();
        const double Upper=(A-B).Size(),Lower=(B-C).Size();
        if(Upper<.1 || Lower<.1)continue;
        const auto GripPoint=At-GetActorForwardVector()*17.+GetActorRightVector()*Sign*(17.+32.*DAFinal::Pull(Age))+
            FVector(0,0,(Side?131.:108.)+DAFinal::Rise(Age,DAFinal::Hands));
        const auto Target=Mesh.InverseTransformPosition(GripPoint);
        const auto Towards=FMath::Lerp(C,Target,double(DAFinal::Grip(Age)))-A;
        const auto Axis=Towards.GetSafeNormal();
        const double D=FMath::Clamp(Towards.Size(),FMath::Abs(Upper-Lower)+.01,Upper+Lower-.01);
        const auto Pole=Mesh.InverseTransformVectorNoScale(GetActorRightVector()*Sign-FVector::UpVector*.6);
        const auto Out=FVector::VectorPlaneProject(Pole,Axis).GetSafeNormal();
        const double Along=(Upper*Upper-Lower*Lower+D*D)/(2.*D);
        const auto Joint=A+Along*Axis+FMath::Sqrt(FMath::Max(0.,Upper*Upper-Along*Along))*Out;
        const auto Arm=FQuat::FindBetweenVectors(B-A,Joint-A)*Pose[Shoulder].GetRotation();
        const auto Fore=FQuat::FindBetweenVectors(C-B,A+Axis*D-Joint)*Pose[Elbow].GetRotation();
        Local[Shoulder].SetRotation((Pose[Ref.GetParentIndex(Shoulder)].GetRotation().Inverse()*Arm).GetNormalized());
        Local[Elbow].SetRotation((Arm.Inverse()*Fore).GetNormalized());
    }
}

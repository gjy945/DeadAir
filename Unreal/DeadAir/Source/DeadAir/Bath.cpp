#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/BoxComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "Engine/StaticMesh.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using BCue=DABath::Cue;
using BTask=DABath::Task;
FName BathTag(const AActor* Item) {return Item && !Item->Tags.IsEmpty()?Item->Tags[0]:NAME_None;}
FVector BathPose(DABath::Point A,double Half=0.) {return FVector(A.X*100.,A.Y*100.,A.Z*100.+Half);}
bool OnRung(FName Id) {return Id.ToString().StartsWith(TEXT("WashRung"));}

// The loaded workshop pallet is 158 x 128 cm. Reuse the scanned drum and
// coiled line, keeping the actual input bounds and collision of the pallet.
// Positions below refer to the wet deck origin at the surface of the water.
void FitPoolRaft(AActor* Deck,UStaticMeshComponent* Floor,TArray<TWeakObjectPtr<UStaticMeshComponent>>& Stays) {
    auto* Drum=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Imported/Diving/GasFloat/GasFloat/StaticMeshes/GasFloat.GasFloat"));
    auto* Coil=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Imported/Tide/BoatLine/BoatLine/StaticMeshes/BoatLine.BoatLine"));
    auto* Tube=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    auto* Metal=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_SilverRail.M_SilverRail"));
    auto* Rust=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Oxide.M_Oxide"));
    auto* Boarding=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_BasketWood.M_BasketWood"));
    if(!Deck || !Floor || !Tube || !Metal || !Rust || !Boarding || !Drum || !Coil)return;
    Floor->SetMaterial(0,Boarding);
    auto Fitting=[&](UStaticMesh* Mesh,FVector Pos,FQuat Rot,FVector Scale,UMaterialInterface* Finish=nullptr) {
        auto* Part=NewObject<UStaticMeshComponent>(Deck);
        Part->SetMobility(EComponentMobility::Movable);
        Part->SetStaticMesh(Mesh);
        if(Finish)Part->SetMaterial(0,Finish);
        Part->SetCanEverAffectNavigation(false);
        Part->SetGenerateOverlapEvents(false);Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetupAttachment(Deck->GetRootComponent());
        Part->SetAbsolute(false,false,true);
        Part->RegisterComponent();
        Part->SetWorldTransform(FTransform(Rot,Deck->GetActorLocation()+Pos,Scale));
        return Part;
    };
    auto Rod=[&](FVector A,FVector B,double Width,UMaterialInterface* Finish) {
        return Fitting(Tube,(A+B)*.5,FQuat::FindBetweenNormals(FVector::UpVector,(B-A).GetSafeNormal()),
                       FVector(Width,Width,FVector::Distance(A,B))*.01,Finish);
    };
    for(double Side:{-1.,1.}) {
        // Two sealed drums per side. Their top seams meet the cross-pieces
        // below the deck. Hand rails leave both ends clear for disembarking.
        for(double End:{-1.,1.}) {
            auto* Float=Fitting(Drum,{-38.+End*39.5,Side*68.,-7.},FQuat(FVector::RightVector,UE_DOUBLE_HALF_PI),
                             {.797,.797,76./88.});
            Float->ComponentTags.Add(TEXT("SealedDrum"));
            const FVector Foot(End*65.,Side*63.,12.);
            Rod(Foot,Foot+FVector(0,0,85.),3.4,Metal);
            Rod(Foot+FVector(0,0,8.),Foot+FVector(0,0,17.5),7.2,Rust);
            Rod(Foot+FVector(0,0,78.),Foot+FVector(0,0,85.5),4.6,Rust);
            Rod(Foot+FVector(-End*18.,0.,13.),Foot+FVector(0,0,35.),2.25,Metal);
            Rod({End*61.,Side*39.,17.},{End*61.,Side*88.,17.},5.2,Rust);
        }
        Rod({-65.,Side*63.,95.},{65.,Side*63.,95.},3.6,Metal);
        Rod({-65.,Side*63.,50.},{65.,Side*63.,50.},2.5,Rust);
    }
    Fitting(Coil,{-56.,-41.,25.},FQuat(FVector::UpVector,-.73),FVector(.78));
    for(int I=0;I<4;++I) {
        auto* Line=Fitting(Tube,FVector::ZeroVector,FQuat::Identity,FVector(.01),Rust);
        Line->SetAbsolute(true,true,true);Stays.Add(Line);
    }
}

void TowPoolRaft(AActor* Raft,const TArray<TWeakObjectPtr<UStaticMeshComponent>>& Stays,double Travel) {
    if(!Raft || Stays.Num()!=4)return;
    for(int End=0;End<2;++End) {
        const FVector Hook=Raft->GetActorLocation()+Raft->GetActorQuat().RotateVector({End?65.:-65.,-63.,50.});
        const FVector Pier=End?FVector(4068.,-624.,328.):FVector(2504.,-582.,321.);
        const double Sag=(.045+.021*FMath::Sin(UE_DOUBLE_PI*Travel))*FVector::Dist2D(Hook,Pier);
        const FVector Mid=(Hook+Pier)*.5-FVector(0.,0.,Sag);
        for(int Half=0;Half<2;++Half)if(auto* Line=Stays[End*2+Half].Get()) {
            const FVector A=Half?Mid:Hook,B=Half?Pier:Mid;
            const auto Aim=FQuat::FindBetweenNormals(FVector::UpVector,(B-A).GetSafeNormal());
            Line->SetWorldTransform(FTransform(Aim,(A+B)*.5,FVector(1.74,1.74,FVector::Distance(A,B)+.7)*.01));
        }
    }
}
}

void ADADesk::StartBath() {
    Pool.Clear=FMath::RandBool()?1:-1;
    Pool.Mirror=FMath::RandBool()?1:-1;
    if(InCrew() && HasAuthority())Basin.Water=Pool;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;Att.AttenuationShapeExtents.X=135.f;Att.FalloffDistance=1680.f;
    Att.bEnableOcclusion=true;Att.OcclusionLowPassFilterFrequency=1920.f;Att.OcclusionVolumeAttenuation=.47f;
    for(const auto* Cue:{TEXT("Puddle"),TEXT("Boots"),TEXT("Crank"),TEXT("Runoff"),TEXT("Sluice"),
            TEXT("Snap"),TEXT("Pages"),TEXT("Drape"),TEXT("OakCreak"),TEXT("Chain"),TEXT("Relay"),TEXT("OpenLatch")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    // Four shared instances for all of the stonework and all three sheets.
    // In particular, never allocate a material per tile or per frame.
    TMap<UMaterialInterface*,UMaterialInstanceDynamic*> ByParent;
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
        if(Mesh && Mesh->GetMaterial(0)) {
            auto* Parent=Mesh->GetMaterial(0);
            const auto Name=Parent->GetName();
            if(Name.StartsWith(TEXT("M_Bath_")) || Name==TEXT("M_BathBackwash")) {
                auto*& M=ByParent.FindOrAdd(Parent);
                if(!M) {
                    M=UMaterialInstanceDynamic::Create(Parent,this);
                    Glazes.Add(M);
                    if(Name==TEXT("M_BathBackwash"))ConnectBathWater(M);
                }
                Mesh->SetMaterial(0,M);
            }
        }
        const FName Id=BathTag(*It);
        if(Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Wash")))continue;
        ErgParts.Add(Id,FMovingPart{*It,It->GetActorTransform()});
        if(!Mesh || !(Id==TEXT("WashFloat") || Id==TEXT("WashDial") || Id==TEXT("WashRaft") ||
            Id==TEXT("WashWinch") || Id==TEXT("WashJet") || Id==TEXT("WashRadio") || OnRung(Id)))continue;
        // Aiming at a spoke or through the gaps in the pallet also catches it.
        // The wider trace must never add an invisible collision to the water.
        // The rope is lying on the tiles. Its convex hull used to push a
        // nearby capsule up during a grab and change the host's eye ray.
        if(Id==TEXT("WashFloat") || Id==TEXT("WashRaft") || Id==TEXT("WashWinch") || OnRung(Id))
            Mesh->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
        if(Id==TEXT("WashRaft"))FitPoolRaft(*It,Mesh,PoolStays);
        const auto Box=Mesh->CalcBounds(FTransform::Identity);
        auto* Sense=NewObject<UBoxComponent>(*It);
        Sense->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
        Sense->SetGenerateOverlapEvents(false);
        Sense->SetCollisionResponseToAllChannels(ECR_Ignore);
        Sense->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
        Sense->SetBoxExtent(Box.BoxExtent+FVector(OnRung(Id)?12.:5.)/Mesh->GetComponentScale().GetAbs());
        Sense->SetupAttachment(Mesh);
        Sense->SetRelativeLocation(Box.Origin);
        Sense->RegisterComponent();
    }
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if(Portrait) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        Pool.Clear=-1;Pool.Mirror=1;Pool.Time=1.75;
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector A,FVector B) {
            Agent->SetActorLocation(A*100.-FVector(0,0,70));
            SetControlRotation((B-A).Rotation());
        };
        if(Shot==TEXT("Afterimage"))View({-4.01,.04,1.58},{6.1,.71,1.8});
        if(Shot==TEXT("KickOff"))View({-.13,-.7,1.22},{10.36,.97,2.01});
        if(Shot==TEXT("BallStop") || Shot==TEXT("BallLift")) {
            Pool.Bend=3;Pool.Ball=Shot==TEXT("BallStop")?12.26:21.46;
            View({11.71,5.36,1.31},{13.82,6.03,.28});
        }
        if(Shot==TEXT("DriftBall")) {Pool.Ball=5.75;View({4.29,-2.17,1.36},{11.05,-6.45,1.62});}
        if(Shot==TEXT("StillPool") || Shot==TEXT("FootPool"))
            View({4.2,-2.4,1.62},{4.86,-2.4,.37});
        if(Shot==TEXT("WakeRun")) {
            Pool.Time=0.;Pool.Launch();
            View({.35,-2.65,1.62},{3.11,-3.57,.52});
        }
        if(Shot==TEXT("SunSteps"))View({13.21,-2.93,1.38},{19.72,.24,2.61});
        if(Shot==TEXT("WetDial"))View({23.12,-.11,4.34},{25.36,1.1,3.62});
        if(Shot==TEXT("Siphon")) {Pool.Offset=-.91;View({30.1,5.28,.49},{33.82,4.39,-.05});}
        if(Shot==TEXT("Fairlead")) {Pool.Offset=2.05;View({24.39,-3.26,4.02},{26.6,-4.54,2.8});}
        if(Shot==TEXT("Pontoon")) {Pool.Offset=2.05;Pool.Ride=.32;View({24.19,-5.35,4.22},{32.7,-3.27,3.15});}
        if(Shot==TEXT("ReadingPool")) {Pool.Offset=-.91;Pool.PaperTime=2.46;View({42.64,.91,4.14},{49.89,-.25,3.43});}
        if(Shot==TEXT("Backwash")) {Pool.Offset=-.91;Pool.PaperTime=12.14;View({52.76,-2.05,3.89},{57.45,.63,3.58});}
        if(Shot==TEXT("ArchiveSill")) {Pool.Lift=1.;Pool.Ledger=true;View({58.62,.21,4.24},{64.31,-.62,4.04});}
    }
#endif
    PoseBath();
}

const TCHAR* ADADesk::BathPrompt(const AActor* Target) const {
    if(!InBath || Caught() || Pool.Complete)return nullptr;
    if(Pool.Mode==BTask::Dial)return TEXT("松开阀轮");
    if(Pool.Mode==BTask::Stream)return TEXT("收回纸页");
    if(Pool.Busy() || !Target || Target->IsHidden())return nullptr;
    const FName Id=BathTag(Target);
    if(Id==TEXT("WashFloat") && Pool.CanTip())return TEXT("把球拨向另一边");
    if(Id==TEXT("WashFloat") && Pool.Ball<0.)return TEXT("把球推进水里");
    if(Id==TEXT("WashDial") && !Pool.Arrived)return TEXT("握住水闸阀轮");
    if(Id==TEXT("WashRaft") || Id==TEXT("WashWinch"))
        return Pool.Arrived?nullptr:Pool.High()?TEXT("抓绳上浮台"):TEXT("试着拉绳");
    if(OnRung(Id) && GetPawn() && GetPawn()->GetActorLocation().X>2580.)return TEXT("爬回池边");
    if(Id==TEXT("WashJet") && Pool.Arrived && !Pool.Ledger)return TEXT("把纸页放进回水槽");
    if(Id==TEXT("WashRadio") && Pool.Ledger)return TEXT("接听库房来电");
    return nullptr;
}

void ADADesk::UseBath(AActor* Target) {
    if(!BathPrompt(Target))return;
    const FName Id=BathTag(Target);
    if(Pool.Mode==BTask::Dial || Id==TEXT("WashDial"))BathEvent(Pool.Turn());
    else if(Pool.Mode==BTask::Stream || Id==TEXT("WashJet"))BathEvent(Pool.Stamp());
    else if(Id==TEXT("WashFloat"))BathEvent(Pool.Launch());
    else if(Id==TEXT("WashWinch") || Id==TEXT("WashRaft")) {
        if(Pool.High())BathEvent(Pool.Take());
        else Say(TEXT("绳子松到底了。浮台还在下面。"),2.7f);
    } else if(OnRung(Id))BathEvent(Pool.Climb());
    else if(Id==TEXT("WashRadio"))BathEvent(Pool.End());
    PoseBath();
}

void ADADesk::BathEvent(BCue State) {
    if(State==BCue::None)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    const auto Here=Agent->GetActorLocation();
    const double Half=Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    auto Key=[this](FName Name){return Binding(Name).GetDisplayName().ToString();};
    switch(State) {
    case BCue::Toss:BaySound(TEXT("Puddle"),BathPose(Pool.Buoy()),.81f);break;
    case BCue::Caught:
        BaySound(TEXT("Puddle"),BathPose(Pool.Buoy()),.91f);Say(TEXT("球卡住了，水停了。"),2.2f);break;
    case BCue::Freed:
        BaySound(TEXT("Sluice"),BathPose(Pool.Buoy()),.91f);Say(TEXT("球弹出来了，小心脚下！"),2.2f);break;
    case BCue::Drift:BaySound(TEXT("Puddle"),BathPose(Pool.Buoy()),.66f);break;
    case BCue::Warning:case BCue::Submerged:
        BaySound(TEXT("Runoff"),Here,.68f);
        Say(State==BCue::Submerged?TEXT("顶下全是水，得先排出去。"):TEXT("脚下打滑，水在往下拽。"),2.74f);break;
    case BCue::Back:Feedback.Reset();break;
    case BCue::Swept:
        if(Caught())break;
        Move->StopMovementImmediately();
        RetryAt=GetWorld()->GetTimeSeconds()+1.64f;
        BaySound(TEXT("Sluice"),Here);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.56f,FLinearColor::Black,true,true);
        break;
    case BCue::Crank:
        Move->StopMovementImmediately();BaySound(TEXT("Crank"),Here,.68f);
        Say(Key(TEXT("Left"))+TEXT(" 排水    ")+Key(TEXT("Right"))+TEXT(" 注水    ")+Key(TEXT("Use"))+TEXT(" 松手"),5.2f);break;
    case BCue::Shut:case BCue::Released:Feedback.Reset();BaySound(TEXT("Snap"),Here,.46f);break;
    case BCue::Drain:case BCue::Fill:
        BaySound(TEXT("OpenLatch"),Here,.65f);
        Say(State==BCue::Drain?TEXT("水位在降。右边露出台阶了。"):TEXT("水位在涨。左边的绳子绷紧了。"),3.36f);break;
    case BCue::Low:
        BaySound(TEXT("Runoff"),FVector(2930,454,44),.9f);
        Say(TEXT("水退到横梁以下了。按住 ")+Key(TEXT("Duck"))+TEXT(" 可以钻过去。"),3.95f);break;
    case BCue::High:
        BaySound(TEXT("OakCreak"),BathPose(Pool.Pontoon()),.68f);
        Say(TEXT("浮台碰到岸边了。"),2.55f);break;
    case BCue::Rungs:case BCue::Clutch:
        Move->StopMovementImmediately();Move->DisableMovement();
        RideOffset=Here-BathPose(State==BCue::Rungs?Pool.Rung():Pool.Pontoon(),Half);
        NextGrip=Pool.Time+.65;
        BaySound(TEXT("Chain"),Here,.49f);
        if(State==BCue::Clutch)
            Say(Key(TEXT("Forward"))+TEXT(" 收绳    ")+Key(TEXT("Back"))+TEXT(" 退回岸边"),4.45f);
        break;
    case BCue::Out:case BCue::Bank:case BCue::Retreat:
        Move->SetMovementMode(MOVE_Walking);BaySound(TEXT("Boots"),Here,.53f);Feedback.Reset();break;
    case BCue::Step:
        BaySound(TEXT("Pages"),FVector(4512,38,361),1.f);break;
    case BCue::Paper:
        Move->StopMovementImmediately();BaySound(TEXT("Pages"),Here,.83f);
        Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 调水流，让纸漂到亮灯的槽口。"),5.8f);break;
    case BCue::Wake:BaySound(TEXT("Sluice"),BathPose(Pool.Leaf()),.51f);break;
    case BCue::Lost:BaySound(TEXT("Pages"),Here,.66f);Say(TEXT("纸又漂回来了。"),2.68f);break;
    case BCue::Found:
        BaySound(TEXT("Chain"),FVector(6142,0,365),.97f);
        BaySound(TEXT("OpenLatch"),Here,.38f);
        Say(TEXT("回水槽尽头的铁栅升起来了。"),3.49f);break;
    case BCue::Archive:BaySound(TEXT("Relay"),Here,.54f);TravelTo(TEXT("/Game/Generated/L115"));break;
    default:break;
    }
}

void ADADesk::ResetBath() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    RetryAt=0.;Pool.Rescue();
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    const FVector Spot=Pool.Arrived?FVector(4230,0,369):PumpLanding?FVector(2382,-14,368):FVector(129,-18,99);
    Agent->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
    PoseBath();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.51f,FLinearColor::Black,true,false);
    Say(Pool.Arrived?TEXT("扶着回水槽爬上了岸。"):PumpLanding?TEXT("又被冲回水闸旁。"):TEXT("水把我冲回了壁画前。"));
}

void ADADesk::TickBath(float Dt) {
    const double Along=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Across=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.f));
    for(int32 I=0;I<Steps && !Caught() && Screen==Page::Play;++I)StepBath(Dt/Steps,Along,Across);
    if(IsValid(MusicBox) && GetPawn()) {
        const auto Pos=GetPawn()->GetActorLocation()*.01;
        MusicBox->SetVolumeMultiplier(.38f*float(DABath::Hush(Pos.X,Pos.Y)));
    }
    PoseBath();
}

void ADADesk::StepBath(double Dt,double Along,double Across) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto Last=Pool.Mode;
    const auto Change=Pool.Tick(Dt,Along,Across);
    const double Half=Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    if(Last==BTask::Raft || Last==BTask::Ladder) {
        const bool Raft=Last==BTask::Raft;
        const DABath::Point Shift{RideOffset.X*.01,RideOffset.Y*.01,RideOffset.Z*.01};
        const FVector Goal=Raft?BathPose(Pool.Rider(Shift,{},1.54),Half):
            BathPose(Pool.Rung(),Half)+RideOffset*(1.-DABath::Ease(Pool.Hand/.28));
        FHitResult Hit;
        Agent->SetActorLocation(Goal,true,&Hit);
        if(Hit.bBlockingHit && FVector::Dist(Agent->GetActorLocation(),Goal)>28.) {
            BathEvent(BCue::Swept);return;
        }
        if((!Raft || Along!=0.) && Pool.Time>NextGrip) {
            NextGrip=Pool.Time+.86;
            BaySound(Raft?TEXT("OakCreak"):TEXT("Chain"),Goal,.36f);
        }
    }
    BathEvent(Change);
    const auto Here=Agent->GetActorLocation();
    const FVector Feet=(Here-FVector(0,0,Half))*.01;
    const bool Pull=Pool.Draw(Feet.X,Feet.Y);
    const double Depth=Pool.Depth(Feet.X,Feet.Z);
    WadeSpeed=float(1.-FMath::Clamp(Depth*.38,0.,.55));
    if(!Pool.Busy()) {
        if(Feet.X>22.65 && Feet.X<25.49 && Feet.Z>2.59) {
            PumpLanding=true;
            if(Pool.Arrived) {
                Pool.Arrived=Pool.Over=false;Pool.Ride=0.;
            }
        }
        BathEvent(Pool.Shore({Feet.X,Feet.Y,Feet.Z}));
        BathEvent(Pool.Exposure(Dt,{Feet.X,Feet.Y,Feet.Z},Depth>(Agent->bIsCrouched?.83:1.48)));
        if(Caught())return;
        if(Pull && Pool.Risk>.056) {
            // Push into the side eddy while leaving a direct retreat to the
            // entrance. Do not rotate the view or drag through the grating.
            Agent->AddActorWorldOffset(FVector(0.,-Pool.Clear*Dt*137.,0.),true);
            WadeSpeed*=.67f;
        }
        if(Feet.Z< -2.5) {BathEvent(BCue::Swept);return;}
        if(Pool.Ledger && Feet.X>63.65 && FMath::Abs(Feet.Y)<1.36)BathEvent(Pool.End());
    }
    if(Pool.Time>NextLap) {
        NextLap=Pool.Time+(Pull?1.42:4.37);
        if(FMath::Abs(Pool.Offset-Pool.Throw)>.001)
            BaySound(TEXT("Sluice"),FVector(2620,87,282),.59f);
        else if(Feet.X<16.3 && !Pool.Plugged())
            BaySound(TEXT("Runoff"),FVector(1355,-599.*Pool.Clear,35),Pull?.8f:.42f);
        else if(Pool.Mode==BTask::Stream)BaySound(TEXT("Puddle"),BathPose(Pool.Leaf()),.46f);
        else if(Depth>.24)BaySound(TEXT("Puddle"),Here,.16f*float(DABath::Hush(Feet.X,Feet.Y)));
    }
}

void ADADesk::PoseBath() {
    RefreshBathWater();
    const auto FloatAt=Pool.Buoy();
    const float Seal=Pool.Bend?float(DABath::Ease((Pool.Ball-7.61)/.39)*(1.-DABath::Ease((Pool.Ball-21.)/.4))):0.f;
    for(const auto& M:Glazes) {
        M->SetScalarParameterValue(TEXT("BathClock"),float(Pool.Time));
        if(M!=BathSheet) {
            M->SetScalarParameterValue(TEXT("Lift"),float(Pool.Offset));
            continue;
        }
        M->SetScalarParameterValue(TEXT("Clear"),float(Pool.Clear));
        M->SetScalarParameterValue(TEXT("Sealed"),Seal);
        M->SetScalarParameterValue(TEXT("FloatX"),float(FloatAt.X));
        M->SetScalarParameterValue(TEXT("FloatY"),float(FloatAt.Y));
    }
    auto Light=[this](FName Id,float Intensity) {
        if(auto* Lamp=Landmark(Id))
            if(auto* C=Lamp->FindComponentByClass<UPointLightComponent>())C->SetIntensity(Intensity);
    };
    auto Shift=[this](FName Id,double Z) {
        if(auto* Mesh=Landmark(Id))
            Mesh->SetActorLocation(ErgParts.FindChecked(Id).Rest.GetLocation()+FVector(0,0,Z));
    };
    Shift(TEXT("WashLift"),Pool.Offset*100.);
    Shift(TEXT("WashSpill"),(Pool.Header()-3.12)*100.);
    Light(TEXT("WashArchA"),Pool.Clear<0?510.f:21.f+368.f*Seal);
    Light(TEXT("WashArchB"),Pool.Clear>0?510.f:21.f+368.f*Seal);
    if(auto* Ball=Landmark(TEXT("WashFloat"))) {
        const double Spin=Pool.Ball-(Pool.Bend?FMath::Clamp(Pool.Ball-8.,0.,13.):0.);
        const FRotator Rotation(-23.*Spin,32.+38.*Spin,(7.-6.*Seal)*FMath::Sin(Pool.Time));
        // This beach ball was imported with its origin at the foot. Roll
        // about the mesh centre so it cannot dip through the drain basket.
        if(const auto* Shell=Ball->FindComponentByClass<UStaticMeshComponent>();Shell && Shell->GetStaticMesh()) {
            const auto Pivot=Shell->GetStaticMesh()->GetBoundingBox().GetCenter()*Shell->GetComponentScale();
            Ball->SetActorLocationAndRotation(BathPose(FloatAt)-Rotation.RotateVector(Pivot),Rotation);
        }
    }
    if(auto* Raft=Landmark(TEXT("WashRaft"))) {
        Raft->SetActorLocation(BathPose(Pool.Pontoon(),-25.));
        Raft->SetActorRotation(FRotator(.79*FMath::Sin(1.17*Pool.Time),0.,1.5*FMath::Cos(1.27*Pool.Time)));
        TowPoolRaft(Raft,PoolStays,Pool.Ride);
    }
    if(auto* Dial=Landmark(TEXT("WashDial")))
        Dial->SetActorRotation(FRotator(0.,0.,Pool.Valve*212.));
    if(auto* Jet=Landmark(TEXT("WashJet")))
        Jet->SetActorRotation(FRotator(0.,90.,Pool.PaperTime>=0. && !Pool.Ledger?11.*Pool.Speed:0.));
    if(auto* PageMesh=Landmark(TEXT("WashSlip"))) {
        PageMesh->SetActorHiddenInGame(Pool.PaperTime<0. || Pool.Ledger);
        if(Pool.PaperTime>=0.) {
            PageMesh->SetActorLocation(BathPose(Pool.Leaf()));
            PageMesh->SetActorRotation(FRotator(0.,76.+Pool.Speed*17.,90.+2.4*FMath::Sin(2.*Pool.Time)));
        }
    }
    for(const int Side:{-1,1}) {
        const bool On=Side*Pool.Outlet()>0. && !Pool.Ledger;
        if(auto* Eye=Landmark(Side<0?TEXT("WashEyeA"):TEXT("WashEyeB")))Eye->SetActorHiddenInGame(!On);
        Light(Side<0?TEXT("WashFlagA"):TEXT("WashFlagB"),On?157.f:0.f);
    }
    Shift(TEXT("WashCross"),Pool.Lift*297.);
    for(int I=0;I<8;++I)Shift(FName(*FString::Printf(TEXT("WashBar%d"),I)),Pool.Lift*297.);
}

#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/BoxComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Materials/MaterialInterface.h"
#include "Engine/StaticMesh.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using KEvent=DAKarst::Event;
using KRide=DAKarst::Ride;
using KWing=DAKarst::Moth;
FName CaveId(const AActor* Target) {return Target && !Target->Tags.IsEmpty()?Target->Tags[0]:NAME_None;}
FVector FlyingLamp(double Beam) {
    const double T=DAKarst::Ease(FMath::Min((23.-Beam)/7.3,Beam/5.));
    return FVector(65.+34.5*T,5.4+2.1*T,-62.82+3.85*T-.55*FMath::Sin(T*PI));
}

// The deck is a scaled, moving mesh. Fasten the salvage to it in world
// units so a 22 cm spanner stays that length throughout the lift stroke.
void FitSumpDeck(AActor* Raft) {
    if(!Raft)return;
    auto* Deck=Raft->FindComponentByClass<UStaticMeshComponent>();
    auto* Oak=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Shore/M_CaissonOak.M_CaissonOak"));
    if(Deck && Oak)Deck->SetMaterial(0,Oak);
    // One instanced batch for all of the packing strips, square-headed
    // fasteners and the flange under the valve. No new player collision.
    auto* Iron=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/M_Rail.M_Rail"));
    if(Deck && Deck->GetStaticMesh() && Iron) {
        auto* Straps=NewObject<UInstancedStaticMeshComponent>(Raft);
        Straps->SetMobility(EComponentMobility::Movable);
        Straps->SetStaticMesh(Deck->GetStaticMesh());
        Straps->SetMaterial(0,Iron);
        Straps->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Straps->SetCanEverAffectNavigation(false);
        Straps->SetGenerateOverlapEvents(false);
        Straps->SetupAttachment(Deck);
        Straps->SetAbsolute(false,false,true);
        Straps->RegisterComponent();
        const auto Base=Deck->GetComponentLocation();
        const double Surface=Deck->Bounds.GetBox().Max.Z;
        auto Clamp=[&](double X,double Y,double Z,FVector Size,double Angle=0.) {
            Straps->AddInstance(FTransform(FRotator(0.,Angle,0.),FVector(Base.X+X,Base.Y+Y,Surface+Z),Size*.01),true);
        };
        for(double Side:{-1.,1.}) {
            Clamp(0.,Side*252.,.36,{813.,9.,1.12});
            for(int I=-6;I<=6;++I)Clamp(63.*I,Side*252.,1.32,{3.5,3.5,1.13},I*7.);
            Clamp(Side*391.,0.,.36,{7.,489.,1.12});
            for(int I=-5;I<=5;++I)Clamp(Side*391.,45.*I,1.32,{3.5,3.5,1.13},I*11.);
        }
        Clamp(122.,112.,1.1,{45.,46.,2.6});
        Clamp(122.,112.,4.5,{28.,31.,6.});
        for(double X:{105.,139.})for(double Y:{95.,129.})Clamp(X,Y,3.3,{4.1,4.1,2.1},24.);
    }
    auto Lash=[&](const TCHAR* Folder,const TCHAR* Key,FVector Spot,double Heading,double Size) {
        const FString File=FString::Printf(TEXT("/Game/Imported/%s/%s/%s/StaticMeshes/%s.%s"),Folder,Key,Key,Key,Key);
        auto* Model=LoadObject<UStaticMesh>(nullptr,*File);
        if(!Model)return;
        auto* Part=NewObject<UStaticMeshComponent>(Raft);
        Part->SetMobility(EComponentMobility::Movable);
        Part->SetStaticMesh(Model);
        Part->SetGenerateOverlapEvents(false);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetupAttachment(Raft->GetRootComponent());
        Part->SetAbsolute(false,false,true);
        Part->RegisterComponent();
        const auto Base=Model->GetBoundingBox().Min.Z;
        Part->SetWorldTransform(FTransform(FRotator(0.,Heading,0.),Spot-FVector(0,0,Base*Size),FVector(Size)));
    };
    Lash(TEXT("Tide"),TEXT("BoatLine"),{12891.,-200.,-6399.},-16.,1.75);
    Lash(TEXT("Tide"),TEXT("BoatLine"),{12893.,-202.,-6391.},28.,1.51);
    Lash(TEXT("Props"),TEXT("Toolbox"),{12794.,186.,-6399.},-9.,1.04);
    Lash(TEXT("Culvert"),TEXT("Spanner"),{12736.,161.,-6399.},34.,1.24);
    Lash(TEXT("Summit"),TEXT("StormLight"),{12850.,218.,-6399.},76.,1.02);
}

}

void ADADesk::StartKarst() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    SetControlRotation(FRotator(-4.,1.,0.));
    Karst.Pocket=FMath::RandBool()?1:-1;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;
    Att.AttenuationShapeExtents.X=213.f;
    Att.FalloffDistance=3420.f;
    Att.bEnableOcclusion=true;
    Att.OcclusionLowPassFilterFrequency=1430.f;
    Att.OcclusionVolumeAttenuation=.46f;
    for (const auto* Cue:{TEXT("Relay"),TEXT("Crank"),TEXT("Chain"),TEXT("Lift"),TEXT("Boots"),TEXT("Crack"),
            TEXT("Wings"),TEXT("Runoff"),TEXT("Dirt"),TEXT("OakCreak"),TEXT("OakStep1"),TEXT("OakStep2"),
            TEXT("Puddle"),TEXT("ClumpPalm"),TEXT("ClumpHit"),TEXT("Snap"),TEXT("Rattle"),TEXT("Sluice"),
            TEXT("Rasp"),TEXT("Drape"),TEXT("OpenLatch")}) {
        const auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        FName Id=CaveId(*It);
        if (Id==TEXT("Torch") || Id.ToString().StartsWith(TEXT("Pit")))
            ErgParts.Add(Id,{*It,It->GetActorTransform()});
        if(Id==TEXT("PitLadder")) {
            const auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
            const FBox Bound=Mesh->Bounds.GetBox();
            It->GetRootComponent()->SetMobility(EComponentMobility::Movable);
            It->SetActorEnableCollision(true);
            It->FindComponentByClass<UStaticMeshComponent>()->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            auto* Rails=NewObject<UBoxComponent>(*It);
            Rails->SetGenerateOverlapEvents(false);
            Rails->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Rails->SetCollisionResponseToAllChannels(ECR_Ignore);
            Rails->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Rails->SetBoxExtent(Bound.GetExtent());
            Rails->SetWorldLocation(Bound.GetCenter());
            Rails->RegisterComponent();
            Rails->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
        }
        // Close the gaps between the wheel spokes and inside the coiled
        // line for interaction traces only. Never enlarge the physical prop.
        if (Id==TEXT("PitValve") || Id==TEXT("PitCoilL") || Id==TEXT("PitCoilR") ||
            Id==TEXT("PitPinL") || Id==TEXT("PitPinR") || Id==TEXT("PitChime")) {
            FVector Mid,Half;
            It->GetActorBounds(false,Mid,Half);
            auto* Handle=NewObject<UBoxComponent>(*It);
            Handle->SetGenerateOverlapEvents(false);
            Handle->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Handle->SetCollisionResponseToAllChannels(ECR_Ignore);
            Handle->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Handle->SetBoxExtent(Half+FVector(4.,4.,4.));
            Handle->SetWorldLocation(Mid);
            Handle->RegisterComponent();
            Handle->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
        }
    }
    FitSumpDeck(Landmark(TEXT("PitRaft")));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait) {
        Karst.Pocket=-1;
        Karst.Time=9.2;
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector From,FVector To) {
            Agent->SetActorLocation(From*100.-FVector(0,0,70));
            SetControlRotation((To-From).Rotation());
        };
        if (Shot==TEXT("RailGap") || Shot==TEXT("RailWalk")) {
            Karst.Broken=Karst.Camp=true;Karst.Pitch=3.14;
            Karst.Ladder=Shot==TEXT("RailGap")?0.:1.;
            if(Karst.Placed())View({85.19,4.32,-62.33},{88.1,4.79,-64.28});
            else View({81.61,5.58,-62.36},{85.1,4.84,-63.79});
        }
        if (Shot==TEXT("Watermark"))View({3.81,-1.28,1.61},{11.,.61,1.33});
        if (Shot==TEXT("ForkEcho"))View({11.7,.13,1.61},{19.,-1.,1.65});
        if (Shot==TEXT("AnchorLip"))View({40.8,-1.28,1.62},{46.6,.21,-.58});
        if (Shot==TEXT("DescentLine")) {
            Karst.Pin=-1;Karst.Mode=KRide::Descent;Karst.Depth=19.;Karst.Offset=1.68;
            View({48.37,1.68,-17.4},{51.,-.68,-25.});
        }
        if (Shot==TEXT("Belay")) {
            View({47.3,-1.49,-15.37},{49.,1.37,-17.5});
            if(auto* Buddy=GetWorld()->SpawnActor<ADAOperator>(FVector(4892,136,-1754),FRotator::ZeroRotator)) {
                Buddy->GetCharacterMovement()->DisableMovement();
                Buddy->SetActorEnableCollision(false);Buddy->RopeSide=1;
                Buddy->StandIn();UsedPins=2;
            }
        }
        if (Shot==TEXT("BrakeHouse"))View({123.03,-1.18,-62.39},{128.,.91,-63.17});
        if (Shot==TEXT("SurveyCamp"))View({52.,1.37,-62.38},{64.,1.4,-62.03});
        if (Shot==TEXT("SlateSpan"))View({69.5,4.2,-62.38},{87.,5.9,-60.6});
        if (Shot==TEXT("TarShelf")) {Karst.Tar=.57;View({77.,-4.32,-62.4},{83.,-5.28,-62.3});}
        if (Shot==TEXT("MothNest")) {
            MothHere={90.35,5.74,-61.88};MothYaw=-157.;Karst.Wing=KWing::Dive;
            View({86.8,5.12,-62.4},MothHere);
        }
        if (Shot==TEXT("SumpLift"))View({116.75,-1.1,-62.4},{128.,.6,-60.76});
        if (Shot==TEXT("RootWindow")) {Karst.Height=7.6;View({135.3,.72,-54.82},{148.,-1.3,-54.04});}
    }
#endif
    if(InCrew() && HasAuthority())JoinKarst(this);
    PoseKarst();
}

const TCHAR* ADADesk::KarstPrompt(const AActor* Target) const {
    if (!InKarst || Karst.Done || Caught())return nullptr;
    if (Karst.Mode==KRide::Lifting && Karst.Pump>0.)return TEXT("压下棘爪");
    if (Karst.Busy())return nullptr;
    const FName Id=CaveId(Target);
    if (Id==TEXT("PitCase") && !Karst.Clip)return TEXT("取安全扣");
    if (Id==TEXT("PitChime") && !Karst.Coil)return TEXT("敲一下钢钎");
    if ((Id==TEXT("PitCoilL") || Id==TEXT("PitCoilR")) && !Karst.Coil)return TEXT("拿走静力绳");
    if (!Karst.Camp && (Id==TEXT("PitPinL") || Id==TEXT("PitPinR")))
        return (UsedPins&(Id==TEXT("PitPinL")?1:2))?TEXT("队友在这根绳上"):TEXT("挂绳下井");
    if (Id==TEXT("PitLadder") && Karst.Camp && Karst.Broken && !Karst.Ladder)return TEXT("推梯子搭桥");
    if (Id==TEXT("PitSend") && !Karst.Across && Karst.Beacon<=0.)return TEXT("把灯滑过去");
    if (Id==TEXT("PitValve") && !Karst.Moored)return TEXT("开进水阀");
    return nullptr;
}

void ADADesk::UseKarst(AActor* Target) {
    if (!KarstPrompt(Target))return;
    const FName Id=CaveId(Target);
    const FVector Here=GetPawn()->GetActorLocation()*.01;
    if (Karst.Mode==KRide::Lifting)KarstEvent(Karst.Wheel());
    else if (Id==TEXT("PitCase")) {
        Karst.Clip=true;BaySound(TEXT("OpenLatch"),Here*100.);
        Say(TEXT("扣子还在。绳子被人背走了。"));
    } else if (Id==TEXT("PitChime"))KarstEvent(Karst.Strike());
    else if (Id==TEXT("PitCoilL") || Id==TEXT("PitCoilR")) {
        Karst.Coil=true;BaySound(TEXT("Drape"),Here*100.);
        Say(Karst.Clip?TEXT("绳头有两道蓝漆。"):TEXT("还差个安全扣。岸上有只敞开的箱子。"));
    } else if (Id==TEXT("PitPinL") || Id==TEXT("PitPinR")) {
        RopeFrom=Here;KarstEvent(Karst.Attach(Id==TEXT("PitPinL")?-1:1));
    } else if (Id==TEXT("PitSend"))KarstEvent(Karst.Send());
    else if (Id==TEXT("PitLadder") && Karst.PushLadder()) {
        Clack=Karst.Time+.65;
        BaySound(TEXT("Rattle"),FVector(8450,476,-6390));
    } else if (Id==TEXT("PitValve")) {
        if (Here.X<122.48 || Here.X>129.48 || FMath::Abs(Here.Y)>2.68) {
            Say(TEXT("先站上浮台。"));return;
        }
        RopeFrom=Here;KarstEvent(Karst.Wheel());
    }
    PoseKarst();
}

void ADADesk::KarstEvent(KEvent E) {
    if (E==KEvent::None)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    auto Hear=[&](FName Sound,float Level=1.f){BaySound(Sound,Agent->GetActorLocation(),Level);};
    switch (E) {
    case KEvent::Click:Hear(TEXT("Crack"),.65f);break;
    case KEvent::Long:
        BaySound(TEXT("Rattle"),FVector(1810,Karst.Pocket*581,162),1.f);
        DustUntil=Karst.Time+3.9;
        Say(Karst.Pocket<0?TEXT("左边还有回声。"):TEXT("右边还有回声。"),2.1f);break;
    case KEvent::Short:Say(!Karst.Clip?TEXT("没带安全扣。岸边的箱子还开着。"):TEXT("只有挂片，绳子还在岔洞里。"));break;
    case KEvent::Tie:
        Move->StopMovementImmediately();Move->DisableMovement();Hear(TEXT("Chain"));
        Say(Binding(TEXT("Forward")).GetDisplayName().ToString()+TEXT(" 放绳    ")+
            Binding(TEXT("Back")).GetDisplayName().ToString()+TEXT(" 收绳    ")+
            Binding(TEXT("Left")).GetDisplayName().ToString()+TEXT(" / ")+
            Binding(TEXT("Right")).GetDisplayName().ToString()+TEXT(" 横移"),6.f);break;
    case KEvent::Grip:Hear(TEXT("Runoff"));Say(TEXT("绳子打滑，往干的那边荡！"),2.4f);break;
    case KEvent::Dry:Hear(TEXT("Drape"),.4f);break;
    case KEvent::Foot:case KEvent::Lip:
        Move->SetMovementMode(MOVE_Walking);Hear(TEXT("Boots"),.56f);
        if (E==KEvent::Foot)Say(TEXT("井底还有盏灯在滑索上。"));
        break;
    case KEvent::Line:Hear(TEXT("Crank"));Say(TEXT("灯动了。桥上的翅膀也跟着动了。"));break;
    case KEvent::Crack:Hear(TEXT("OakCreak"));Say(TEXT("木板在裂，慢点！"),1.5f);break;
    case KEvent::Break:BaySound(TEXT("Snap"),FVector(8860,540,-6400));Say(TEXT("桥断了。旁边有梯子，下面还有条石脊。"));break;
    case KEvent::Sink:Hear(TEXT("ClumpPalm"));Say(TEXT("脚下有东西！踩回浅色石头上。"),2.4f);break;
    case KEvent::Loose:Hear(TEXT("Puddle"),.63f);break;
    case KEvent::Draw:
        Move->StopMovementImmediately();Move->DisableMovement();Hear(TEXT("Sluice"));
        Say(TEXT("浮台开始升了。等两道黄线对齐。"),5.f);break;
    case KEvent::Lock:Hear(TEXT("Relay"));break;
    case KEvent::Braked:Hear(TEXT("Chain"));Move->SetMovementMode(MOVE_Walking);Say(TEXT("卡住了。能上岸了。"));break;
    case KEvent::Overflow:Hear(TEXT("Runoff"));Say(TEXT("棘爪没咬住，水在往回流。"));break;
    case KEvent::Alarm:BaySound(TEXT("Rasp"),MothHere*100.,1.22f);break;
    case KEvent::Taken:case KEvent::Sting:case KEvent::Fall:
        if (Caught())break;
        RetryAt=GetWorld()->GetTimeSeconds()+1.67f;
        Hear(E==KEvent::Taken?TEXT("ClumpHit"):E==KEvent::Sting?TEXT("Rasp"):TEXT("Sluice"));
        PlayerCameraManager->StartCameraFade(0.f,1.f,.5f,FLinearColor::Black,true,true);break;
    case KEvent::End:Hear(TEXT("Runoff"),.5f);TravelTo(TEXT("/Game/Generated/L023"));break;
    default:break;
    }
}

void ADADesk::ResetKarst() {
    Karst.Reset();RetryAt=0.;MothHere=MothLast=MothPerch;MothYaw=178.;Clack=DustUntil=0.;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    const FVector Safe=Karst.Across?FVector(111.,0.,-62.92):Karst.Camp?FVector(57.,0.,-62.92):
                       Karst.Coil?FVector(39.,0.,1.07):FVector(4.,0.,1.07);
    Agent->SetActorLocation(Safe*100.,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-6.,0.,0.));
    PoseKarst();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.5f,FLinearColor::Black,true,false);
    Say(Karst.Across?TEXT("回到岸边的手摇泵旁。"):Karst.Camp?TEXT("回到井底测绘站。"):TEXT("鞋底还有水。"),2.45f);
}

void ADADesk::TickKarst(float Dt) {
    const double Down=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Side=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    const int N=FMath::Max(1,FMath::CeilToInt(Dt*60.));
    for (int I=0;I<N && !Caught() && Screen==Page::Play;++I)StepKarst(Dt/N,Down,Side);
    PoseKarst();
}

void ADADesk::StepKarst(double Dt,double Down,double Side) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const KRide Was=Karst.Mode;
    const double Before=Karst.Height;
    const auto Action=Karst.Move(Dt,Down,Side);
    if (Was!=KRide::Free) {
        if (Was==KRide::Lifting && Before<7.05 && Karst.Band()) {
            BaySound(TEXT("Relay"),Agent->GetActorLocation());Say(TEXT("两道线齐了！"),1.24f);
        }
        if (Was==KRide::Descent && Karst.Time>=Drip && Down!=0.) {
            Drip=Karst.Time+.81;
            BaySound(Karst.Wash()?TEXT("Runoff"):TEXT("Drape"),Agent->GetActorLocation(),Karst.Wash()?.64f:.27f);
        }
        if (!PlaceClimber(Was==KRide::Lifting,true)) {KarstEvent(KEvent::Fall);return;}
    }
    KarstEvent(Action);
    if (Caught())return;
    const FVector Here=Agent->GetActorLocation()*.01;
    const bool Fast=Agent->GetVelocity().Size2D()>371.;
    KarstEvent(Karst.Ground(Dt,Here.X,Here.Y,Here.Z,Fast,Agent->GetCharacterMovement()->IsFalling()));
    if (Caught() || Karst.Done)return;
    if (Karst.Camp && Here.X<119.)FlyKarst(Dt,Here,Fast);
}

void ADADesk::FlyKarst(double Dt,FVector Here,bool Fast) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector Ray=Here-MothHere;
    const double Range=Ray.Size();
    const FVector Ahead=FRotator(0,MothYaw,0).Vector();
    const bool OnBridge=Karst.OnBoards(Here.X,Here.Y);
    const bool Noise=(OnBridge && Fast) || Karst.Time<Clack;
    const bool Glare=Agent->Lit() && FVector::DotProduct(GetControlRotation().Vector(),-Ray.GetSafeNormal())>.88;
    const bool Front=FVector::DotProduct(Ahead,Ray.GetSafeNormal2D())>-.08;
    const bool Sees=Range<19.5 && (Front || Glare) &&
        !GetWorld()->LineTraceTestByChannel(MothHere*100.,Here*100.+FVector(0,0,31),ECC_Visibility,
                                            FCollisionQueryParams(NAME_None,true,Agent));
    const KWing Previous=Karst.Wing;
    KarstEvent(Karst.Track(Dt,Sees,Noise,Glare,Range,FVector::Dist(MothLast,MothHere),FVector::Dist(MothPerch,MothHere)));
    if (Sees && Karst.Hunting())MothLast=Here+FVector(0,0,.32);
    if (!Sees && Noise && Previous!=Karst.Wing && Karst.Wing==KWing::Search)
        MothLast=FVector(Here.X,5.4,-62.8);
    FlyToMark(Dt,Agent);
}
void ADADesk::FlyToMark(double Dt,const AActor* Ignore) {
    FVector Aim=MothPerch;
    if (Karst.Wing==KWing::Drawn)Aim=FlyingLamp(Karst.Beacon)+FVector(.62,.61,.46);
    else if (Karst.Hunting()) {
        Aim=MothLast;
        if (Karst.Wing==KWing::Search && FVector::Dist(Aim,MothHere)<2.1)
            Aim+=FVector(.95*FMath::Sin(Karst.Time*2.51),.72*FMath::Cos(Karst.Time*2.51),.48);
    }
    if (Karst.Wing!=KWing::Rest) {
        const FVector Delta=Aim-MothHere;
        const double Speed=Karst.Wing==KWing::Dive?5.62:Karst.Wing==KWing::Drawn?6.1:3.12;
        if (Delta.Size2D()>.14)MothYaw=FMath::FixedTurn(MothYaw,Delta.Rotation().Yaw,Dt*232.);
        const auto Travel=Delta.GetClampedToMaxSize(Speed*Dt)*100.;
        auto Sweep=[&](FVector Advance) {
            FHitResult Hit;
            const auto From=MothHere*100.;
            GetWorld()->SweepSingleByChannel(Hit,From,From+Advance,FQuat::Identity,ECC_Visibility,
                FCollisionShape::MakeSphere(37.),FCollisionQueryParams(NAME_None,true,Ignore));
            MothHere+=Advance*.01*(Hit.bBlockingHit?Hit.Time:1.);
            return Hit;
        };
        const auto Hit=Sweep(Travel);
        if (Hit.IsValidBlockingHit())Sweep(FVector::VectorPlaneProject(Travel,Hit.Normal)*(1.-Hit.Time));
        if (Flutter<Karst.Time) {
            Flutter=Karst.Time+(Karst.Hunting()?.51:1.23);
            JourneySound(TEXT("Wings"),MothHere*100.,Karst.Hunting()?.87f:.53f);
        }
    } else MothYaw=FMath::FixedTurn(MothYaw,178.,Dt*68.);
}

void ADADesk::PoseKarst() {
    auto Toggle=[&](FName Id,bool Active,bool Block) {
        if (auto* A=Landmark(Id)) {
            if (A->IsHidden()==Active)A->SetActorHiddenInGame(!Active);
            if (A->GetActorEnableCollision()!=(Active && Block))A->SetActorEnableCollision(Active && Block);
        }
    };
    auto Place=[&](FName Id,FVector Shift) {
        if (auto* Item=ErgParts.Find(Id))if (auto* Actor=Item->Actor.Get())
            Actor->SetActorLocation(Item->Rest.GetLocation()+Shift*100.);
    };
    const double T=Karst.Time;
    const bool Left=Karst.Pocket<0;
    Toggle(TEXT("PitClip"),!Karst.Clip,false);
    Toggle(TEXT("PitCoilL"),Left && !Karst.Coil,true);
    Toggle(TEXT("PitCoilR"),!Left && !Karst.Coil,true);
    if(InCrew() || UsedPins)PoseCaveLines();
    else {
        Toggle(TEXT("PitLineL"),Karst.Pin<0,false);
        Toggle(TEXT("PitLineR"),Karst.Pin>0,false);
        // Each free section pivots about the actual descender on the harness.
        if (Karst.Pin!=0) {
            auto HangSection=[&](FName Id,FVector A,FVector B) {
                if (auto* Piece=Landmark(Id)) {
                    const FVector Axis=B-A;
                    Piece->SetActorScale3D(FVector(.043,.043,Axis.Size()));
                    Piece->SetActorLocationAndRotation((A+B)*50.,FQuat::FindBetweenNormals(FVector::UpVector,Axis.GetSafeNormal()));
                }
            };
            const double Y=Karst.Pin*1.72;
            FVector Clip(48.89,Y,-63.82);
            if (Karst.Mode==KRide::Descent)Clip=FVector(48.89,Karst.Offset,FMath::Min(1.24,1.43-Karst.Depth));
            HangSection(Karst.Pin<0?TEXT("PitLineL"):TEXT("PitLineR"),FVector(48.89,Y,1.3),Clip);
            HangSection(TEXT("PitTail"),Clip,FVector(48.89,Y,-63.98));
        }
        Toggle(TEXT("PitTail"),Karst.Pin!=0,false);
    }
    if (auto* Tap=Landmark(TEXT("PitChime")))Tap->SetActorRotation(FRotator(0,0,12.*FMath::Sin(Karst.Echo*37.)*Karst.Echo));
    for (int I=0;I<14;++I) {
        const FName Key(*FString::Printf(TEXT("PitDust%d"),I));
        Toggle(Key,DustUntil>T,false);
        if (DustUntil>T)Place(Key,{.31*FMath::Cos(T+I),Karst.Pocket*4.56,
                                  -FMath::Fmod(2.51*T+.71*I,3.1)});
    }
    const FVector Lamp=FlyingLamp(Karst.Beacon>0.?Karst.Beacon:23.);
    for (const FName Id:{FName(TEXT("PitLantern")),FName(TEXT("PitAmber")),FName(TEXT("PitFilament"))})
        Place(Id,Lamp-FlyingLamp(23.));
    if (auto* Arm=Landmark(TEXT("PitSend")))Arm->SetActorRotation(FRotator(Karst.Beacon>0.?-43.:8.,0.,0.));
    const double FlutterTime=T*(Karst.Hunting()?32.:Karst.Wing==KWing::Rest?3.4:18.);
    const FQuat Face=FRotator(-8.,MothYaw+90.,5.*FMath::Sin(FlutterTime*.28)).Quaternion();
    const FName Parts[]={TEXT("PitImago"),TEXT("PitForeL"),TEXT("PitForeR"),TEXT("PitHindL"),TEXT("PitHindR")};
    for (int K=0;K<5;++K)if (auto* Part=Landmark(Parts[K])) {
        const double Sweep=K?(K%2==1?1.:-1.)*((K>2?.43:.71)*FMath::Sin(FlutterTime-(K>2?.49:0.))*
                           (Karst.Wing==KWing::Rest?.14:1.)+.19):0.;
        Part->SetActorLocationAndRotation((MothHere+FVector(0,0,.09*FMath::Sin(FlutterTime*.46)))*100.,
                                          Face*FQuat(FVector::RightVector,Sweep));
    }
    Toggle(TEXT("PitLoose"),!Karst.Broken,true);
    if(auto* Rack=ErgParts.Find(TEXT("PitLadder")))if(auto* Actor=Rack->Actor.Get()) {
        const double A=DAKarst::Ease(Karst.Ladder);
        const FVector To=Rack->Rest.GetLocation()+FVector(354.*A,0.,8.*FMath::Sin(UE_PI*A));
        if(!Actor->GetActorLocation().Equals(To,.001))Actor->SetActorLocation(To);
        if(auto* Rails=Actor->FindComponentByClass<UBoxComponent>()) {
            const auto Response=Karst.Placed()?ECR_Block:ECR_Ignore;
            if(Rails->GetCollisionResponseToChannel(ECC_Pawn)!=Response)Rails->SetCollisionResponseToChannel(ECC_Pawn,Response);
        }
    }
    if (Karst.Broken && !Karst.Pitch)Karst.Pitch=T;
    for (int I=0;I<9;++I) {
        const FName Id(*FString::Printf(TEXT("PitPlank%d"),I));
        if (auto* Pair=ErgParts.Find(Id))if (auto* A=Pair->Actor.Get()) {
            const double D=Karst.Broken?FMath::Clamp(T-Karst.Pitch-.04*I,0.,1.):0.;
            A->SetActorLocationAndRotation(Pair->Rest.GetLocation()+FVector(5*I*D,9*D*I,-318*D*D),
                                          FRotator((I%2?-1.:1.)*73.*D,0,9.*D));
        }
    }
    // Visible from either bank and in spectator view. React to the
    // nearest living body, even when it belongs to a remote player.
    TArray<FVector,TInlineAllocator<4>> Feet;
    if(InCrew()) {
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
            if(!It->Fallen)Feet.Add(It->GetActorLocation()*.01);
    } else Feet.Add(GetPawn()->GetActorLocation()*.01);
    for (int I=0;I<10;++I) {
        const FName Key(*FString::Printf(TEXT("PitHand%d"),I));
        if (auto* Item=ErgParts.Find(Key)) {
            double Height=0.;
            for(const auto& Foot:Feet) {
                const double Dist=FVector::Dist2D(Foot,Item->Rest.GetLocation()*.01);
                const double Reach=DAKarst::Ease((5.1-Dist)*.28);
                const double Sink=InCrew()?DAKarst::Ease((FMath::Abs(Foot.Y-DAKarst::Spine(Foot.X))-1.68)*1.8):Karst.Tar;
                Height=FMath::Max(Height,Reach*(.81+.13*FMath::Sin(3.*T+I)+Sink*.33));
            }
            Place(Key,FVector(0,0,Height));
        }
    }
    for (const FName Id:{FName(TEXT("PitRaft")),FName(TEXT("PitSill")),FName(TEXT("PitValve")),FName(TEXT("PitSpindle")),
                          FName(TEXT("PitFloat")),FName(TEXT("PitFoam")),FName(TEXT("PitRail")),FName(TEXT("PitPaint"))})
        Place(Id,FVector(0,0,Karst.Height));
    Toggle(TEXT("PitRaft"),true,!Karst.RunningLift());
    if (auto* Wheel=Landmark(TEXT("PitValve")))Wheel->SetActorRotation(FRotator(0,0,Karst.Height*278.));
}

#include "DAStation.h"
#include "TheatreWardrobe.h"
#include "DAPursuer.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/SkeletalMesh.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInterface.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using SD=DAStage::Device;
using SE=DAStage::Event;
const FVector WorkLight(2780,380,730);
const FVector FloorMark(3620,0,144);
FVector Dancer(int Lane) {return {3100.,370.*(Lane-1),142.};}
double TruckY(double Travel) {return 676.-545.*FMath::SmoothStep(0.,1.,Travel);}
}

DAStage::Device ADADesk::StageDevice(const AActor* Target) {
    if (!Target) return SD::None;
    if (Target->ActorHasTag(TEXT("ShowBook"))) return SD::Program;
    if (Target->ActorHasTag(TEXT("ShowReel"))) return SD::Light;
    if (Target->ActorHasTag(TEXT("ShowCart"))) return SD::Truck;
    static const FName Tags[]={TEXT("ShowProgram"),TEXT("ShowHouse"),TEXT("ShowLight"),
        TEXT("ShowBrake"),TEXT("ShowTrap"),TEXT("ShowLanding")};
    static_assert(UE_ARRAY_COUNT(Tags)==int(SD::Landing));
    for (int I=0;I<UE_ARRAY_COUNT(Tags);++I)
        if (Target->ActorHasTag(Tags[I])) return SD(I+1);
    return SD::None;
}

void ADADesk::SeatPlayers() {
    Company=GetWorld()->SpawnActor<AActor>();
    if (!Company) return;
    auto* Root=NewObject<USceneComponent>(Company);
    Company->SetRootComponent(Root);
    Root->RegisterComponent();
    // Three clocks for the entire audience. Each attending spectator keeps
    // its own skinned geometry and shadows but shares a leader's bone buffer.
    for (bool Seated:{true,false}) {
        const FString Id=Seated?TEXT("Spectator"):TEXT("Understudy");
        const FString Base=FString::Printf(TEXT("/Game/Imported/Creatures/%s/%s/SkeletalMeshes/%s"),*Id,*Id,*Id);
        auto* Skin=LoadObject<USkeletalMesh>(nullptr,*(Base+TEXT(".")+Id));
        auto* Motion=LoadObject<UAnimSequence>(nullptr,*(Base+TEXT("_Anim.")+Id+TEXT("_Anim")));
        if (!Skin || !Motion || Skin->GetSkeleton()!=Motion->GetSkeleton()) {
            UE_LOG(LogTemp,Error,TEXT("Theatre cast not installed: %s"),*Id);
            return;
        }
        // Use the skinned coat and head only. Attachments (tanks, hoses,
        // filter canisters, webbing and radio) are separate source sections.
        TArray<int32> Hardware;
        int32 Cloth=INDEX_NONE,Head=INDEX_NONE;
        UMaterialInterface* Wardrobe[UE_ARRAY_COUNT(DAWardrobe::Packages)]={};
        if (Seated) {
            const auto& Slots=Skin->GetMaterials();
            for (int32 Slot=0;Slot<Slots.Num();++Slot) {
                const auto Name=Slots[Slot].MaterialSlotName;
                if (Name==TEXT("kostum")) Cloth=Slot;
                else if (Name==TEXT("gasmask")) Head=Slot;
                else if (Name==TEXT("komptuter") || Name==TEXT("mag_holder") ||
                         Name==TEXT("filtr") || Name==TEXT("details")) Hardware.Add(Slot);
            }
            for (int32 I=0;I<UE_ARRAY_COUNT(Wardrobe);++I) {
                const FString Package=DAWardrobe::Packages[I];
                const FString Path=Package+TEXT(".")+FPaths::GetCleanFilename(Package);
                Wardrobe[I]=LoadObject<UMaterialInterface>(nullptr,*Path);
                if(!Wardrobe[I])UE_LOG(LogTemp,Error,TEXT("Missing theatre material %s"),*Path);
            }
        }
        auto Place=[&](FVector At,double Yaw,float Scale,int Group) {
            auto* Part=NewObject<USkeletalMeshComponent>(Company);
            Part->SetupAttachment(Root);
            Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
            Part->SetGenerateOverlapEvents(false);
            Part->SetSkeletalMesh(Skin);
            if (Seated) {
                const int32 Dye=FMath::Abs(FMath::RoundToInt(At.X*.13+At.Y*.09))%DAWardrobe::Head;
                if (Cloth>=0 && Wardrobe[Dye]) Part->SetMaterial(Cloth,Wardrobe[Dye]);
                if (Head>=0 && Wardrobe[DAWardrobe::Head]) Part->SetMaterial(Head,Wardrobe[DAWardrobe::Head]);
                for (int32 Slot:Hardware) for (int32 Lod=0;Lod<Skin->GetLODNum();++Lod)
                    Part->ShowMaterialSection(Slot,Slot,false,Lod);
            }
            Part->SetRelativeLocationAndRotation(At,FRotator(0,Yaw-90.,0));
            Part->SetRelativeScale3D(FVector(Scale));
            Part->SetBoundsScale(1.3f);
            Part->RegisterComponent();
            if (Seated && Clappers.IsValidIndex(Group)) {
                Part->SetLeaderPoseComponent(Clappers[Group].Get());
                return;
            }
            Part->PlayAnimation(Motion,false);
            Part->SetPlayRate(0);
            Part->SetPosition(0.f,false);
            Part->VisibilityBasedAnimTickOption=EVisibilityBasedAnimTickOption::AlwaysTickPoseAndRefreshBones;
            (Seated?Clappers:Ballet).Add(Part);
        };
        if (Seated) {
            FRandomStream Rng(7401);
            int32 Index=0;
            for (int R=0;R<20;++R) for (int S:{-1,1}) for (int K=0;K<10;++K) {
                if (Rng.FRand()>.185f || (R==0 && K==0)) continue;
                Place({460.+94*R+110*(R/5)-7.,(136.+68*K)*S,6.},Rng.FRandRange(-9,9),Rng.FRandRange(.905f,.967f),Index++%3);
            }
        } else for (int I=0;I<3;++I) Place(Dancer(I),180.,1.f,I);
    }
}

void ADADesk::StartStage() {
    Stage.Mark=FMath::RandRange(0,2);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Settings=Machinery->Attenuation;
    Settings.bSpatialize=true;
    Settings.AttenuationShapeExtents.X=183;
    Settings.FalloffDistance=2630;
    Settings.bEnableOcclusion=true;
    Settings.OcclusionVolumeAttenuation=.4f;
    Settings.OcclusionLowPassFilterFrequency=1650;
    for (auto* Cue:{TEXT("Ovation"),TEXT("Drape"),TEXT("Snap"),TEXT("Lift"),TEXT("Chain"),TEXT("Catch"),
                    TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Pages"),TEXT("Lament"),TEXT("Call")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Name=It->Tags[0];
        const FString Id=Name.ToString();
        if (!Id.StartsWith(TEXT("Show"))) continue;
        Theatre.Add(Name,*It);
        if (Id.StartsWith(TEXT("ShowMantle"))) {
            if (auto* Glass=It->FindComponentByClass<UStaticMeshComponent>())
                Glass->CreateDynamicMaterialInstance(1);
        }
        if(auto* Beam=It->FindComponentByClass<USpotLightComponent>()) {
            if(Name==TEXT("ShowBeam")) {
                Beam->SetSourceRadius(8.f);
                Beam->SetSoftSourceRadius(15.f);
                Beam->SetVolumetricScatteringIntensity(1.16f);
                Beam->SetTemperature(4670.f);
            } else if(Id.StartsWith(TEXT("ShowHouseLight"))) {
                Beam->SetSourceRadius(14.f);
                Beam->SetSoftSourceRadius(27.f);
                Beam->SetVolumetricScatteringIntensity(.58f);
            }
        }
        if (Id.StartsWith(TEXT("ShowLeaf"))) StreetDoors.Add(FStreetDoor{*It,It->GetActorRotation()});
    }
    OrderDoors();
    // Build all potentially passable edges once. A* and the final sweep
    // check the live leaves and scenery truck before accepting a shortcut.
    for (auto& Door:StreetDoors) Door.Body->SetActorEnableCollision(false);
    if (auto* Flat=Prop(TEXT("ShowFlat"))) Flat->SetActorEnableCollision(false);
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (!Hunter || (HasAuthority() && !Hunter->Prepare(GetPawn(),false,false,false,true)))
        UE_LOG(LogTemp,Error,TEXT("Theatre hunter could not reach the pit"));
    for (auto& Door:StreetDoors) Door.Body->SetActorEnableCollision(true);
    if (auto* Flat=Prop(TEXT("ShowFlat"))) Flat->SetActorEnableCollision(true);
    SeatPlayers();
    Say(TEXT("Level 74    舞台惊魂    /    琴上压着一张节目单。"),5.f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait) {
        auto Frame=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            GetPawn()->FindComponentByClass<UCharacterMovementComponent>()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Stage.Playing=Stage.Read=true;
        Stage.Mark=2;Stage.Show=10.51;Stage.LightTime=4.74;
        if (Shot==TEXT("GhostLight")) Frame({875,-857,151},-5.,-21.);
        if (Shot==TEXT("DressCircle")) Frame({1528,926,147},7.,-147.);
        if (Shot==TEXT("SideGallery")) Frame({1746,-1162,167},-7.,-171.);
        if (Shot==TEXT("Stalls")) Frame({328,-50,176},4.,-1.);
        if (Shot==TEXT("Aisle")) Frame({360,-1214,161},-2.,-4.);
        if (Shot==TEXT("Applause")) Frame({2070,72,156},-8.,-137.);
        if (Shot==TEXT("Bow")) Frame({2461,-167,164},7.,14.);
        if (Shot==TEXT("Flies")) {
            Stage.Held=Stage.Released=true;Stage.Travel=1.;
            Frame({3125,-892,302},1.,48.);
        }
        if (Shot==TEXT("Mask") && Hunter && Hunter->Ready()) {
            Hunter->Portrait({1510,-894,0},FRotator(0,173,0));
            Frame({1083,-831,164},-5.,-9.);
        }
        if (Shot==TEXT("Understage") || Shot==TEXT("Landing")) {
            Stage.Held=Stage.Released=Stage.Open=true;
            Stage.Travel=Stage.Hatch=1.;
            if (Shot==TEXT("Understage")) Frame({3162,-423,-47},4.,25.);
            else Frame({3730,14,-47},-4.,0.);
        }
    }
#endif
    PoseStage();
}

bool ADADesk::StageCovered() const {
    FHitResult Hit;
    return GetWorld()->LineTraceSingleByChannel(Hit,WorkLight,FloorMark,ECC_Visibility,
        FCollisionQueryParams(NAME_None,false,GetPawn())) && Hit.GetActor()==Prop(TEXT("ShowFlat"));
}

void ADADesk::PoseStage() {
    // Both aisles share the stage clock, including late joiners.
    const double Warm=Stage.Open?0.:Stage.Clapping()?.82+.18*FMath::Sin(10.*Stage.Show):.12;
    for (const auto Tag:{TEXT("ShowGhostL"),TEXT("ShowGhostR")}) {
        auto* Stand=Prop(Tag);
        auto* Lamp=Stand?Stand->FindComponentByClass<UPointLightComponent>():nullptr;
        if (Lamp) Lamp->SetIntensity(float(11.+Warm*87.));
    }
    for (const auto Tag:{TEXT("ShowMantleL"),TEXT("ShowMantleR")}) {
        auto* Stand=Prop(Tag);
        auto* Glass=Stand?Stand->FindComponentByClass<UStaticMeshComponent>():nullptr;
        if (auto* Bulb=Glass?Cast<UMaterialInstanceDynamic>(Glass->GetMaterial(1)):nullptr)
            Bulb->SetScalarParameterValue(TEXT("FootCandle"),float(.67+Warm*3.31));
    }
    const double Rise=Stage.Playing?FMath::SmoothStep(8.,10.,Stage.Show):0.;
    auto Move=[&](FName Tag,double Y,double Z) {
        if (AActor* Part=Prop(Tag)) {
            FVector P=Part->GetActorLocation();
            if (P.Y!=Y || P.Z!=Z) Part->SetActorLocation({P.X,Y,Z});
        }
    };
    Move(TEXT("ShowFrontL"),-498.,139.+685.*Rise);
    Move(TEXT("ShowFrontR"),498.,139.+685.*Rise);
    Move(TEXT("ShowTrap"),0.,130.-350.*FMath::SmoothStep(0.,1.,Stage.Hatch));
    if (auto* Brake=Prop(TEXT("ShowBrake"))) Brake->SetActorRotation(FRotator(0,180,Stage.Travel*405.));
    const double Y=TruckY(Stage.Travel);
    Move(TEXT("ShowFlat"),Y,300.);
    Move(TEXT("ShowCloth"),Y,191.);
    Move(TEXT("ShowTruck"),Y,140.);
    auto Intensity=[&](FName Id,float Value) {
        if (AActor* Fixture=Prop(Id)) if (auto* Source=Fixture->FindComponentByClass<ULightComponent>()) Source->SetIntensity(Value);
    };
    static const FName Rows[]={TEXT("ShowHouseLight0"),TEXT("ShowHouseLight1"),TEXT("ShowHouseLight2"),TEXT("ShowHouseLight3")};
    // The aisle is a sequence of overlapping light pools. Keep the
    // front row dark enough to read the three bows against the drape.
    static constexpr float Output[]={.68f,1.07f,.52f,.84f};
    for(int I=0;I<4;++I)Intensity(Rows[I],Output[I]*(Stage.Open?188:Stage.Playing?1055:3220));
    Intensity(TEXT("ShowPilot"),Stage.Playing?28:208);
    Intensity(TEXT("ShowConsole"),Stage.Playing && !Stage.Held?285:88);
    Intensity(TEXT("ShowBeam"),Stage.Open || !Stage.Playing?0:Stage.Held?332:206);
    Intensity(TEXT("ShowWork"),Stage.Held?3550:0);
    if (AActor* Spot=Prop(TEXT("ShowBeam"))) {
        const FVector Aim=Dancer(Stage.Beam())+FVector(0,0,97);
        Spot->SetActorRotation((Aim-Spot->GetActorLocation()).Rotation());
    }
    if (Company) Company->SetActorHiddenInGame(Stage.Open);
    if (Hunter) Hunter->SetActorHiddenInGame(!Stage.Playing || Stage.Open);
    for (int I=0;I<Ballet.Num();++I) if (Ballet[I].IsValid())
        Ballet[I]->SetPosition(Stage.Bow(I),false);
    for (int I=0;I<Clappers.Num();++I) if (Clappers[I].IsValid()) {
        const double Phase=Stage.Clapping()?3.1+FMath::Fmod(Stage.Show*(2.43+.093*I),1.):FMath::Fmod(Stage.Time+.51*I,3.);
        Clappers[I]->SetPosition(Phase,false);
    }
}

void ADADesk::StageCue(DAStage::Event Event,FVector At) {
    if(Event!=SE::None && Event!=SE::Finish)SceneCue(0,uint8(Event),At);
    switch (Event) {
    case SE::Read:
        BaySound(TEXT("Pages"),At);
        Say(TEXT("节目单背面写着「左廊开场。谢幕时，有个人总慢一拍。」"),6.f); break;
    case SE::Applause:
        if (GetWorld()->AllowAudioPlayback()) Audience=UGameplayStatics::SpawnSound2D(this,BayClips.FindRef(TEXT("Ovation")),.76f);
        if (!Stage.Playing || Stage.Show<=8.5) {
            BaySound(TEXT("Drape"),{2902,0,334});
            Say(TEXT("幕开了。趁掌声还在，跑到池座中间的追光台。"),4.f);
        }
        break;
    case SE::Silence:
        if(IsValid(Audience))Audience->Stop();
        break;
    case SE::WrongLight:
        BaySound(TEXT("Snap"),At);
        if (HasAuthority() && Hunter) Hunter->Hear(At,6000);
        Say(TEXT("这个人跟上了。再看他们鞠躬。"),2.1f); break;
    case SE::LightHeld:
        BaySound(TEXT("Catch"),At);
        Say(TEXT("追光停住了。台左的换景车松了锁。"));break;
    case SE::Rolling:
        BaySound(TEXT("Chain"),At);Say(TEXT("布景动了。盯着台板上的光。"));break;
    case SE::Cleared:
        BaySound(TEXT("Catch"),{3330,131,210});break;
    case SE::NeedsCover:
        BaySound(TEXT("Lament"),At);
        if (HasAuthority() && Hunter) Hunter->Hear(At,6000);
        Say(TEXT("升降台还在灯下。"));break;
    case SE::Drop:
        if (IsValid(MusicBox)) MusicBox->FadeOut(.32f,0.f);
        if (IsValid(Audience)) Audience->Stop();
        if (HasAuthority() && Hunter) Hunter->BreakOff();
        BaySound(TEXT("Lift"),At);
        Say(TEXT("台板下沉了。底下有电话铃声。"));
        UGameplayStatics::PlaySoundAtLocation(this,Bell,{4751,0,-97},1.f,1.f,0.f,Machinery);break;
    case SE::Finish: TravelTo(TEXT("/Game/Generated/L005"));break;
    default:break;
    }
}

bool ADADesk::AtFollowSpot() const {
    const auto* Agent=Cast<ADAOperator>(GetPawn());
    return InStage && !Caught() && Agent && StageRay(Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

bool ADADesk::StageRay(FVector Eye,FVector Aim) const {
    if(!Stage.Playing || Stage.Held)return false;
    if (Eye.X<1980 || Eye.X>2190 || FMath::Abs(Eye.Y)>101. || Aim.X<.65) return false;
    const FVector Mark=Eye+Aim*((3100.-Eye.X)/Aim.X);
    return FMath::Abs(Mark.Y)<600 && Mark.Z>=90 && Mark.Z<549;
}

void ADADesk::UseStage(AActor* Target,ADADesk* Caller) {
    if(!Caller)Caller=this;
    // Keep the actors in frame. One press behind the desk latches the beam
    // on this frame, even when the player immediately turns away.
    if (!InCrew() && AtFollowSpot()) Target=Prop(TEXT("ShowLight"));
    if (!Target) return;
    if (IsStreetDoor(Target)) {UseStreet(Target,Caller->GetPawn());return;}
    const SD Device=StageDevice(Target);
    const auto Result=Stage.Use(Device,Device==SD::Trap && StageCovered());
    if (Result==SE::Locked) {
        auto Tell=[&](const TCHAR* Message) {
            if(Caller==this)Say(Message);
            else Caller->ClientInfo(Message,4.f);
        };
        if (!Stage.Read) Tell(TEXT("琴上那张节目单还没看。"));
        else if (!Stage.Playing) Tell(TEXT("先去左边侧廊开场。"));
        else if (!Stage.Held) Tell(TEXT("追光还在扫。台下的控制台能把它停住。"));
        else Tell(TEXT("台左有个刹车。"));
    } else StageCue(Result,Target->GetActorLocation());
    PoseStage();
}

void ADADesk::ResetShow() {
    for (auto* Reader:LivingReaders()) Reader->QuietSeat={};
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    const bool NearBack=Hunter && Hunter->GetActorLocation().X<1200.;
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(NearBack?FVector(2560,0,93):FVector(0,0,93),false,nullptr,ETeleportType::TeleportPhysics);
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    SetControlRotation(FRotator::ZeroRotator);
    if (HasAuthority() && Hunter) Hunter->BreakOff();
    RetryAt=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.38f,FLinearColor::Black,true,false);
    Say(Stage.Held?TEXT("追光还停在原处。"):TEXT("幕还开着。先听掌声。"));
}

void ADADesk::AttendStage(ADADesk* Reader,float Dt) {
    auto* Who=Cast<ADAOperator>(Reader->GetPawn());
    auto& Place=Reader->QuietSeat;
    if (!Who || Who->Fallen || Stage.Open || !Stage.Playing) {Place={};return;}
    const FVector Pos=Who->GetActorLocation();
    const bool Beside=DAStage::Audience::Beside(Pos.X,Pos.Y,Pos.Z);
    const bool Was=Place.Joined;
    const bool Lit=InCrew()?bool(Who->Wear&8):Who->Lit();
    Place.Tick(Stage,Dt,Beside,Who->bIsCrouched,Who->GetCharacterMovement()->IsMovingOnGround(),
               Who->GetVelocity().Size2D(),Who->GetBaseAimRotation().Vector().X,Lit);
    auto Tell=[&](const TCHAR* Text,float Duration) {
        if (Reader==this) Say(Text,Duration);
        else Reader->ClientInfo(Text,Duration);
    };
    if (Was!=Place.Joined) {
        if (Place.Joined) Tell(TEXT("它把我当观众了。别动。"),2.f);
        else if (Place.Spent) Tell(TEXT("又在鼓掌。该走了。"),1.6f);
    } else if (!Place.Hinted && Beside && !Place.Joined) {
        Place.Hinted=true;
        Tell(TEXT("灯边空着。等掌声响，熄灯蹲下，看着台上。"),3.4f);
    }
}

void ADADesk::TickStage(float Dt) {
    if ((!InCrew() && Caught()) || !Hunter || !Hunter->Ready()) return;
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    const FVector Here=Players[0]->GetPawn()->GetActorLocation(),Other=Hunter->GetActorLocation();
    SwingDoors(Dt,Players,Other);
    // Never carry a player (or a hunter) sideways into the moving flat.
    const double Current=TruckY(Stage.Travel),Next=TruckY(FMath::Min(1.,Stage.Travel+Dt*.139));
    auto Blocks=[&](const FVector& P) {
        return P.Z>=100 && P.Z<490 && FMath::Abs(P.X-3330)<68 && P.Y<=Current && P.Y>Next-161;
    };
    const bool Blocked=Blocks(Other) || Players.ContainsByPredicate([&](ADADesk* Person) {
        return Blocks(Person->GetPawn()->GetActorLocation());
    });
    const auto Update=Stage.Tick(Dt,Blocked);
    StageCue(Update.Sound,Here);
    if (Update.Stopped) StageCue(SE::Cleared,Here);
    for (auto* Reader:Players) AttendStage(Reader,Dt);
    PoseStage();
    if (!Stage.Playing || Stage.Open) return;
    // The locked beam arrests the understudy only while its body is inside
    // the lit mark. The rest of the stage and the dark aisles remain unsafe.
    if (Stage.Catches(Stage.Beam()) && FVector::Dist(Other,Dancer(Stage.Beam()))<147.) return;
    if(InCrew())HuntCrew(Dt);
    else TickHunt(Dt);
}

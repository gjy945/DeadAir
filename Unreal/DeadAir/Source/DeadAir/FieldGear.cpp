#include "DAStation.h"
#include "DAKeyCaption.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/Texture2D.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"
#include "Sound/SoundAttenuation.h"

namespace {
using K=DABag::Kind;
struct FKitPart { const TCHAR* Model; const TCHAR* Photo; const TCHAR* Name; };
const FKitPart GearParts[]={
    {TEXT(""),TEXT(""),TEXT("")},
    {TEXT("Kit/Inspection"),TEXT("Lamp"),TEXT("巡检灯")},
    {TEXT("Desert/Bottle"),TEXT("Bottle"),TEXT("杏仁水")},
    {TEXT("Kit/Orchard"),TEXT("Apple"),TEXT("红苹果")},
    {TEXT("Dispatch/DeskClock"),TEXT("Clock"),TEXT("发条闹钟")},
    {TEXT("Kit/RedSignal"),TEXT("Signal"),TEXT("信号灯")}
};

// Set the props on the actual surface next to the recorded scene anchor.
// Offsets are cm in world space. The several rotated village sets have
// their own anchor, so moving the house will not leave a floating pickup.
struct FDrop { int Level; K Item; double X,Y,Z,Yaw; const TCHAR* Anchor=TEXT("Torch"); };
constexpr FDrop SupplyStops[]={
    {0,K::Apple,194,3180,78.85,33,nullptr}, {0,K::Water,208,3214,78.85,12,nullptr},
    {1,K::Clock,21,9,0,-28},{35,K::Apple,-19,-2,0,21},{3,K::Clock,23,17,0,55},
    {69,K::Water,29,-16,0,8,TEXT("HighwayPhone0")},
    {69,K::Water,-30,14,0,171,TEXT("HighwayPhone1")},
    {69,K::Water,29,-16,0,9,TEXT("HighwayPhone2")},
    {9,K::Apple,4,46,0,-14},{10,K::Water,1407,-1171,75,46,nullptr},
    {94,K::Clock,29,9,0,116},{74,K::Signal,1327,-1368,71,23,nullptr},
    {5,K::Signal,666,-382,111,162,nullptr},{54,K::Water,-34,11,-.6,12},
    {109,K::Apple,23,2,0,67},{11,K::Water,21,21,0,143},{34,K::Clock,-26,9,0,-42},
    {2,K::Signal,-25,-23,-2,144},{4,K::Clock,-17,-11,0,37},
    {36,K::Water,4,-25,0,81},{46,K::Apple,-39,-1,-.8,54},
    {93,K::Water,5,2,61.4,22},{63,K::Apple,72,-3,0.,14},
    {188,K::Water,0,38,0,-26},{48,K::Apple,44,10,0,8},
    {97,K::Water,18,-12,0,79},{7,K::Apple,-16,21,0,-43},
    {8,K::Signal,-21,-7,0,34},{23,K::Water,-18,16,-5,183},
    {27,K::Apple,-30,7,-1,137},{37,K::Water,-52,9,0,122},
    {115,K::Clock,-21,4,0,39},{6,K::Water,127,2,-1.5,-81}
};

void SoundAtDrop(AActor* Prop,USoundBase* Cue,float Volume,float Pitch,float Radius) {
    if(!Cue)return;
    auto* Field=NewObject<USoundAttenuation>(Prop);
    auto& Settings=Field->Attenuation;
    Settings.bSpatialize=true;
    Settings.AttenuationShapeExtents.X=114;
    Settings.FalloffDistance=Radius;
    Settings.bEnableOcclusion=true;
    Settings.OcclusionLowPassFilterFrequency=1650;
    Settings.OcclusionVolumeAttenuation=.54f;
    Settings.OcclusionInterpolationTime=.17f;
    UGameplayStatics::PlaySoundAtLocation(Prop,Cue,Prop->GetActorLocation(),FRotator::ZeroRotator,
        Volume,Pitch,0,Field);
}

AStaticMeshActor* PlaceKit(UWorld* World,UStaticMesh* Mesh,FVector Where,double Yaw) {
    if(!Mesh)return nullptr;
    auto* Prop=World->SpawnActor<AStaticMeshActor>(Where,FRotator(0,Yaw,0));
    if (!Prop)return nullptr;
    auto* Body=Prop->GetStaticMeshComponent();
    Body->SetMobility(EComponentMobility::Movable);
    Body->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Body->SetGenerateOverlapEvents(false);
    Body->SetStaticMesh(Mesh);
    Body->SetCastShadow(true);
    return Prop;
}
}

const TCHAR* ADADesk::ItemName(DABag::Kind Kind) {
    return Kind<=K::Signal?GearParts[Kind].Name:TEXT("");
}
void ADADesk::PopulatePack() {
    if(ChapterIndex<0)return;
    GearModels.SetNum(UE_ARRAY_COUNT(GearParts));
    GearPhotos.SetNum(UE_ARRAY_COUNT(GearParts));
    for(int I=1;I<GearModels.Num();++I) {
        const FString Folder=GearParts[I].Model,Key=FPaths::GetCleanFilename(Folder);
        const FString Path=FString::Printf(TEXT("/Game/Imported/%s/%s/StaticMeshes/%s.%s"),*Folder,*Key,*Key,*Key);
        GearModels[I]=LoadObject<UStaticMesh>(nullptr,*Path);
        const FString Photo=TEXT("Pack")+FString(GearParts[I].Photo);
        GearPhotos[I]=LoadObject<UTexture2D>(nullptr,*(TEXT("/Game/Imported/Kit/Pictures/")+Photo+TEXT(".")+Photo));
    }
    for(const TCHAR* Key:{TEXT("Crank"),TEXT("WaterSip"),TEXT("AppleBite"),TEXT("Catch"),TEXT("Drape")}) {
        auto* Clip=LoadObject<USoundBase>(nullptr,*FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Key,Key));
        if(Clip)GearAudio.Add(Key,Clip);
    }
    SyncPack(false);
    const int Level=DATape::Order[ChapterIndex].Number;
    if(Level==0)for(TActorIterator<AStaticMeshActor> It(GetWorld());It;++It) {
        if(It->GetStaticMeshComponent()->GetStaticMesh()==GearModels[K::Clock]) {
            Supplies.Add(*It,K::Clock);
            break;
        }
    }
    for(const auto& Stop:SupplyStops) {
        if(Level!=Stop.Level)continue;
        FVector Pt(Stop.X,Stop.Y,Stop.Z);
        if(Stop.Anchor) {
            TArray<AActor*> Found;
            UGameplayStatics::GetAllActorsWithTag(this,Stop.Anchor,Found);
            if(Found.Num()!=1) {
                UE_LOG(LogTemp,Warning,TEXT("Supply anchor %s in Level %d, count %d"),Stop.Anchor,Level,Found.Num());
                continue;
            }
            if(InDive)Pt=FRotator(-90,0,0).RotateVector(Pt);
            Pt+=Found[0]->GetActorLocation();
        }
        if(auto* Prop=PlaceKit(GetWorld(),GearModels[Stop.Item],Pt,Stop.Yaw)) {
            if(InDive)Prop->SetActorRotation(FRotator(-90,0,0).Quaternion()*Prop->GetActorQuat());
            Supplies.Add(Prop,Stop.Item);
        }
    }
}

void ADADesk::SyncPack(bool Animate) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent)return;
    const K HeldItem=Agent->InCar?K::Empty:Satchel.Held();
    Agent->Gesture=0.f;
    Agent->OwnsLamp=Satchel.Find(K::Lamp)>=0;
    Agent->Wearing=HeldItem==K::Lamp;
    if(!Agent->OwnsLamp)Agent->Switched=false;
    auto* Prop=Agent->Prop.Get();
    Prop->SetVisibility(HeldItem>K::Lamp && GearModels.IsValidIndex(HeldItem) && GearModels[HeldItem]);
    if(Prop->IsVisible()) {
        Prop->SetStaticMesh(GearModels[HeldItem]);
        FVector Offset(2.,0.,-9.);
        FRotator Twist(-6.,-94.,-4.);
        if(HeldItem==K::Water) {Offset=FVector(2.9,0,-12);Twist=FRotator(10,-34,0);}
        if(HeldItem==K::Apple) {Offset=FVector(3.6,0,-2.1);Twist=FRotator(11,-12,4);}
        if(HeldItem==K::Clock) {Offset=FVector(4.1,0,-3.9);Twist=FRotator(6,103,-6);}
        if(HeldItem==K::Signal) {Offset=FVector(3.8,0,-6.5);Twist=FRotator(7,104,-5);}
        Prop->SetRelativeLocationAndRotation(Offset,Twist);
    }
    Agent->Raise=Animate?1.f:0.f;
    Agent->PrevAim=Agent->GetControlRotation();
    Agent->RefreshGrip();
    Agent->Carry(0);
}

AActor* ADADesk::NearbyGear(FVector Start,FVector Direction,const FHitResult& Wall)const {
    // The pickups never change a navigation mesh, stop a bullet/torch beam
    // or hide the player. Apply a narrow aim tolerance up to the first wall.
    AActor* Pick=nullptr;
    double Best=1.;
    for(auto& Pair:Supplies) {
        auto* Actor=Pair.Key.Get();
        if(!Actor || Actor->IsHidden())continue;
        const FVector Mid=Actor->GetActorTransform().TransformPosition(GearModels[Pair.Value]->GetBounds().Origin);
        const double D=(Mid-Start)|Direction;
        if(D<=0 || D>246. || (Wall.bBlockingHit && Wall.Distance+1.<D && Wall.GetActor()!=Actor))continue;
        const FVector Error=Actor->GetActorQuat().UnrotateVector(Start+D*Direction-Mid);
        const double Z=Pair.Value==K::Water?15.:Pair.Value==K::Apple?7.5:10.5;
        const double Miss=Error.SizeSquared2D()/67.+FMath::Square(Error.Z/Z);
        if (Miss<Best) {Best=Miss; Pick=Actor;}
    }
    // The wheel's narrow rim is smaller than the eye height correction
    // on landing. Use the same 1.6 cm tolerance for the reticle and the
    // press, never beyond the first obstruction or over a direct hit.
    if(Pick || (!InHotel && !InTide && !InDrain && !InCity))return Pick;
    if(InDrain && DrainAction(Wall.GetActor())!=DACulvert::Action::None)return nullptr;
    if(InCity && CityDevice(Wall.GetActor()).Kind!=DACity::Action::None)return nullptr;
    if(InHotel && HotelDevice(Wall.GetActor())!=DAHotel::Device::None)return nullptr;
    if(InTide && TideDevice(Wall.GetActor())!=DATide::Device::None)return nullptr;
    auto Near=[&](const AActor* Wheel) {
        return Wheel && FVector::DistSquared(Wheel->GetActorLocation(),Start)<FMath::Square(278.);
    };
    if(InCity && !Near(StopPart(TEXT("CityVent"))) && !Near(StopPart(TEXT("CityABell"))) &&
        !Near(StopPart(TEXT("CityRideBell"))))return nullptr;
    if(InDrain && !Near(Sewer(TEXT("DrainLine"))) && !Near(Sewer(TEXT("DrainJam"))) &&
        !Near(Sewer(TEXT("DrainLever"))) && !Near(Sewer(TEXT("DrainHandle"))))return nullptr;
    if(InHotel && !Near(Inn(TEXT("InnHandle"))))return nullptr;
    if(InTide && !Near(Tidal(TEXT("TideBypass"))) && !Near(Tidal(TEXT("TideFeed"))) &&
        !Near(Tidal(TEXT("TideWaste"))) && !Near(Tidal(TEXT("TideBrake"))))return nullptr;
    const double Reach=Wall.bBlockingHit?FMath::Min<double>(246.,Wall.Distance):246.;
    FHitResult Rim;
    if(GetWorld()->SweepSingleByChannel(Rim,Start,Start+Direction*Reach,FQuat::Identity,
        ECC_Visibility,FCollisionShape::MakeSphere(1.6f),FCollisionQueryParams(NAME_None,true,GetPawn())) &&
        Rim.GetActor() && FVector::DistSquared(Start,Rim.ImpactPoint)<=Reach*Reach) {
        if(InCity) {
            const auto Kind=CityDevice(Rim.GetActor()).Kind;
            if(Kind==DACity::Action::Bleed || Kind==DACity::Action::Arrival ||
                Kind==DACity::Action::Cord)return Rim.GetActor();
        }
        if(InDrain) {
            const auto Kind=DrainAction(Rim.GetActor());
            if(Kind==DACulvert::Action::Test || Kind==DACulvert::Action::Wrench ||
                Kind==DACulvert::Action::Divert || Kind==DACulvert::Action::Bypass)return Rim.GetActor();
        }
        if(InHotel && Rim.GetActor()==Inn(TEXT("InnHandle")))return Rim.GetActor();
        if(InTide) {
            const auto Kind=TideDevice(Rim.GetActor());
            if(Kind==DATide::Device::Bypass || Kind==DATide::Device::Feed ||
                Kind==DATide::Device::Waste || Kind==DATide::Device::Brake)return Rim.GetActor();
        }
    }
    return Pick;
}

void ADADesk::PackSound(FName Cue,float Gain) {
    if(auto* Clip=GearAudio.FindRef(Cue).Get())UGameplayStatics::PlaySound2D(this,Clip,Gain);
}

bool ADADesk::PickUp(AActor* Target) {
    const K* What=Supplies.Find(Target);
    const bool Torch=Target->ActorHasTag(TEXT("Torch"));
    if(!What && !Torch)return false;
    const K Kind=Torch?K::Lamp:*What;
    if(Target->IsHidden() || (Torch && Satchel.Find(K::Lamp)>=0))return true;
    const int I=Satchel.Put(Kind);
    if(I==INDEX_NONE) {Say(TEXT("包里装不下了。"),1.8f);return true;}
    Target->SetActorEnableCollision(false);
    Target->SetActorHiddenInGame(true);
    Supplies.Remove(Target);
    if(I<DABag::Quick && (Torch || Satchel.Held()==K::Empty)) {
        Satchel.Equip(I);
        SyncPack();
    } else if(Torch)SyncPack(false);
    PackSound(TEXT("Crank"),.31f);
    const FString Key=KeyCaption(Binding(I==0?TEXT("Equip"):I==1?TEXT("Second"):I==2?TEXT("Third"):TEXT("Pack")));
    Say(FString(ItemName(Kind))+(I<DABag::Quick?TEXT("    [ "):TEXT("    放进背包 [ "))+Key+TEXT(" ]"),1.65f);
    return true;
}

bool ADADesk::Toss(DABag::Kind Kind) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent || !GearModels.IsValidIndex(Kind))return false;
    if(InDive || Tethered() || RidingBus() || Bridging()) {Say(TEXT("现在腾不出手。"),1.6f);return false;}
    FThrownGear& Drop=Kind==K::Clock?Ringer:BeaconLight;
    if(Drop.Body.IsValid()) {Say(Kind==K::Clock?TEXT("上一只还在响。"):TEXT("上一盏还亮着。"));return false;}
    const FVector Eye=Agent->Eye->GetComponentLocation(),Forward=Agent->Eye->GetForwardVector();
    const FVector Start=Eye+Forward*38+FVector(0,0,-12);
    if(GetWorld()->SweepTestByChannel(Eye,Start,FQuat::Identity,ECC_Visibility,
        FCollisionShape::MakeSphere(8.f),FCollisionQueryParams(NAME_None,false,Agent))) {
        Say(TEXT("离墙太近了。"),1.4f);
        return false;
    }
    AActor* Piece=nullptr;
    if(InCrew()) {
        if(auto* Loose=GetWorld()->SpawnActor<ADALooseKit>(Start,FRotator(0,Forward.Rotation().Yaw-90.,0))) {
            Loose->Configure(Kind,false);
            Piece=Loose;
        }
    } else Piece=PlaceKit(GetWorld(),GearModels[Kind],Start,Agent->GetControlRotation().Yaw-90.);
    if(!Piece)return false;
    Drop={};
    Drop.Body=Piece;
    Drop.Velocity=Forward*1120+FVector(0,0,156)+Agent->GetVelocity()*.23;
    Drop.Remaining=4.f;
    PackSound(TEXT("Drape"),.47f);
    return true;
}

void ADADesk::ActivateGear() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent)return;
    const K Kind=Satchel.Held();
    switch(Kind) {
    case K::Empty:return;
    case K::Lamp:Agent->ToggleTorch();return;
    case K::Water:
        Agent->Stamina=1.f;
        if(InDesert)Erg.Heat=FMath::Max(0.,Erg.Heat-.53);
        if(InSummit)Rescue.Hypoxia=FMath::Max(0.,Rescue.Hypoxia-.72);
        PackSound(TEXT("WaterSip"),.72f);
        Say(InDesert?TEXT("身上的热气退了些。"):InSummit?TEXT("能喘过气了。"):TEXT("体力已恢复。"),2);
        break;
    case K::Apple:
        if(Fed>0.f) {Say(TEXT("留着等会儿吃。"),1.5f);return;}
        Fed=25.f;
        Agent->Stamina=1.f;
        PackSound(TEXT("AppleBite"),.68f);
        Say(TEXT("接下来 25 秒，跑步不消耗体力。"),2.3f);
        break;
    case K::Signal:
    case K::Clock:
        if(!Toss(Kind))return;
        break;
    }
    Satchel.Spend();
    Agent->Tossing=Kind==K::Clock || Kind==K::Signal;
    // The effect is immediate. A throw releases the object on the first
    // frame, while the hand continues the motion independently of the view.
    if(Agent->Tossing)Agent->Prop->SetVisibility(false);
    Agent->Gesture=1.f;
    Agent->Raise=0;
}

FVector ADADesk::LightBait()const {
    if(InEcho || !BeaconLight.Landed || !BeaconLight.Body.IsValid())return FVector::ZeroVector;
    return BeaconLight.Body->GetActorLocation()+FVector(0,0,14);
}

void ADADesk::TickGear(float Dt) {
    Fed=FMath::Max(0.f,Fed-Dt);
    for(auto* Current:{&Ringer,&BeaconLight}) {
        auto& Drop=*Current;
        auto* Piece=Drop.Body.Get();
        if(!Piece)continue;
        Drop.Remaining-=Dt;
        if(Drop.Remaining<=0) {
            Piece->Destroy();
            Drop={};
            continue;
        }
        const bool Lamp=Current==&BeaconLight;
        // Sweep from each previous position, even during slow frames. No
        // overlap bodies are left on the ground to catch a fleeing player.
        for(float Time=Dt;Time>KINDA_SMALL_NUMBER && !Drop.Landed;) {
            const double Step=FMath::Min(Time,1.f/80);
            Time-=Step;
            Drop.Velocity.Z+=GetWorld()->GetGravityZ()*Step;
            const FVector Centre=Piece->GetActorLocation()+FVector(0,0,6);
            FHitResult Hit;
            if(!GetWorld()->SweepSingleByChannel(Hit,Centre,Centre+Drop.Velocity*Step,
                FQuat::Identity,ECC_Visibility,FCollisionShape::MakeSphere(6.f),
                FCollisionQueryParams(NAME_None,false,GetPawn()))) {
                Piece->AddActorWorldOffset(Drop.Velocity*Step);
                Piece->AddActorLocalRotation(FRotator(0,Step*436.,0));
                continue;
            }
            const FVector Normal=Hit.ImpactNormal;
            if(Normal.Z<.65) {
                Piece->SetActorLocation(Hit.Location+Normal*1.5-FVector(0,0,6));
                Drop.Velocity=FVector::VectorPlaneProject(Drop.Velocity,Normal)*.39+Normal*78;
                continue;
            }
            Piece->SetActorLocation(Hit.ImpactPoint);
            Drop.Landed=true;
            if(auto* Loose=Cast<ADALooseKit>(Piece))Loose->Impact();
            Drop.Remaining=Lamp?13.f:8.f;
            SoundAtDrop(Piece,GearAudio.FindRef(TEXT("Catch")),.47f,1.f,1930.f);
            if(Lamp && !InEcho) {
                auto* PoolLight=NewObject<UPointLightComponent>(Piece);
                PoolLight->SetupAttachment(Piece->GetRootComponent());
                PoolLight->SetRelativeLocation(FVector(0,0,16));
                PoolLight->SetMobility(EComponentMobility::Movable);
                PoolLight->SetIntensityUnits(ELightUnits::Lumens);
                PoolLight->SetLightColor(FLinearColor(1.f,.32f,.085f));
                PoolLight->SetIntensity(393);
                PoolLight->SetSourceRadius(2);
                PoolLight->SetAttenuationRadius(816);
                PoolLight->SetVolumetricScatteringIntensity(.39f);
                PoolLight->SetCastShadows(true);
                PoolLight->RegisterComponent();
                Drop.Light=PoolLight;
            }
            if(Lamp && InEcho)Say(TEXT("灯芯亮了一下。光没照出来。"),2.f);
        }
        if(!Drop.Landed)continue;
        if(Lamp) {
            if(auto* Glow=Drop.Light.Get())Glow->SetIntensity((398.f+14.f*FMath::Sin(Drop.Remaining*16))*
                FMath::Clamp(Drop.Remaining,0.f,1.f));
        } else if((Drop.NextRing-=Dt)<=0) {
            const FVector At=Piece->GetActorLocation();
            Drop.NextRing=1.75f;
            SoundAtDrop(Piece,Bell,.79f,1.28f,4650.f);
            if(auto* Loose=Cast<ADALooseKit>(Piece))Loose->Echo();
            if(auto* Lead=InCrew()?FloorDesk():this;Lead && Lead->HasAuthority()) {
                if(Lead->InPark)Lead->CallTraffic(At);
                if(Lead->Hunter) {
                    if(Lead->InWard)Lead->Hunter->Provoke(At,4650);
                    else Lead->Hunter->Hear(At,4650);
                }
                if(Lead->SecondSmile)Lead->SecondSmile->Hear(At,4650);
            }
            if(InEcho)Booth.Foot(.5);
        }
    }
}

#include "DAStation.h"
#include "Components/BoxComponent.h"

#if WITH_EDITOR
#include <initializer_list>
#include "Footing.h"
#include "TapeStore.h"
#include "DAWatch.h"
#include "Engine/World.h"
#include "Engine/Engine.h"
#include "Highway.h"
#include "Engine/StaticMesh.h"
#include "Engine/Light.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Components/TextRenderComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Components/LightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "Materials/MaterialInterface.h"
#include "Components/SpotLightComponent.h"
#include "Components/PointLightComponent.h"
#include "DAPursuer.h"
#include "EngineUtils.h"
#include "FilmLook.h"
#include "Engine/PostProcessVolume.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/TextureCube.h"
#include "GameFramework/PlayerStart.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Camera/CameraComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"

namespace {
// Probe the actual cooked collision bodies from PlayerStart, including the
// inclined landing. Keep separate heights under and on top of the catwalk.
TArray<FVector> ReachableFloor(UWorld* World,APawn* Pawn,bool LowerOnly=false,bool Steps=false,bool Crawl=false) {
    TArray<FVector> Queue;
    if (!Pawn) return Queue;
    const FCollisionQueryParams Walk(NAME_None,false,Pawn);
    TSet<FIntVector> Visited;
    auto Offer=[&](const FVector& Base,const FVector& Previous) {
        FHitResult Floor;
        if (!World->LineTraceSingleByChannel(Floor,Base+FVector(0,0,24),Base-FVector(0,0,32),
            ECC_Visibility,Walk) || Floor.ImpactNormal.Z<.75) return;
        const FVector Feet=Floor.ImpactPoint;
        const FIntVector Key(FMath::RoundToInt(Feet.X/25),FMath::RoundToInt(Feet.Y/25),FMath::RoundToInt(Feet.Z/25));
        if (Visited.Contains(Key)) return;
        // Independently flood the low route. Exclude the ramps and only
        // crouch near the duct, then require standing room at the valve.
        if (LowerOnly && Feet.Z>18) return;
        const bool Duck=Crawl || (LowerOnly && Feet.X>2290 && Feet.X<3200 && Feet.Y>2820 && Feet.Y<3350);
        const FCollisionShape Capsule=FCollisionShape::MakeCapsule(33.f,Duck?50.f:90.f);
        const FVector Lift(0,0,Duck?53:93);
        auto Clear=[&](FVector Raise) {
            return !World->SweepTestByChannel(Previous+Raise,Feet+Raise,FQuat::Identity,ECC_Pawn,Capsule,Walk)
                && !World->OverlapBlockingTestByChannel(Feet+Raise,FQuat::Identity,ECC_Pawn,Capsule,Walk);
        };
        // One 20 cm riser can be under the front of the capsule before
        // its centre passes the tread. Keep the full head clearance test.
        if (!Clear(Lift) && !(Steps && Clear(Lift+FVector(0,0,21)))) return;
        Visited.Add(Key);
        Queue.Add(Feet);
    };
    const FVector Start=Pawn->GetActorLocation()-FVector(0,0,90);
    Offer(Start,Start);
    for (int32 I=0;I<Queue.Num() && Queue.Num()<155000;++I) {
        const FVector Base=Queue[I];
        for (const FVector& Step:{FVector(25,0,0),FVector(-25,0,0),FVector(0,25,0),FVector(0,-25,0)})
            Offer(Base+Step,Base);
    }
    return Queue;
}

bool CanReach(UWorld* World,AActor* Device,APawn* Pawn,const TArray<FVector>& Area,FVector* Stand=nullptr,FRotator* Look=nullptr) {
    FVector Centre,Extent;
    Device->GetActorBounds(true,Centre,Extent);
    const FCollisionQueryParams Trace(NAME_None,true,Pawn);
    for (const FVector& Feet:Area) {
        if (FVector::DistSquared2D(Feet,Centre)>FMath::Square(246.+Extent.Size2D())) continue;
        const FVector EyePos=Feet+FVector(0,0,163);
        const FVector Axis=(Centre-Feet).GetSafeNormal2D();
        for (double Z:{0.,-.6,.6}) for (double Width:{0.,-.5,.5}) {
            const FVector Target=Centre+FVector(-Axis.Y*Extent.X*Width,Axis.X*Extent.Y*Width,Extent.Z*Z);
            FHitResult Hit;
            if (World->LineTraceSingleByChannel(Hit,EyePos,EyePos+(Target-EyePos).GetSafeNormal()*246.,
                ECC_Visibility,Trace) && Hit.GetActor()==Device) {
                if (Stand) *Stand=Feet+FVector(0,0,93);
                if (Look) *Look=(Target-EyePos).Rotation();
                return true;
            }
        }
    }
    return false;
}

bool CheckLook(UWorld* World,DAFilm::Slot Slot,TOptional<float> Density={}) {
    const auto& Profile=DAFilm::Get(Slot);
    int32 Volumes=0,Fogs=0;
    for (TActorIterator<APostProcessVolume> It(World);It;++It) {
        const auto& S=It->Settings;
        if (It->bUnbound && It->bEnabled && S.bOverride_IndirectLightingIntensity &&
            FMath::IsNearlyEqual(S.IndirectLightingIntensity,Profile.Bounce) &&
            FMath::IsNearlyEqual(float(S.ColorContrast.W),Profile.Contrast) &&
            FMath::IsNearlyEqual(float(S.ColorSaturation.W),Profile.Saturation) &&
            FMath::IsNearlyEqual(S.BloomIntensity,Profile.Bloom) &&
            FMath::IsNearlyEqual(S.FilmGrainIntensity,Profile.Grain) &&
            FMath::IsNearlyEqual(S.SceneFringeIntensity,Profile.Fringe) &&
            S.bOverride_VignetteIntensity && S.VignetteIntensity==0.f &&
            S.AmbientCubemap && S.bOverride_AmbientCubemapIntensity &&
            FMath::IsNearlyEqual(S.AmbientCubemapIntensity,Profile.Environment) &&
            S.bOverride_AutoExposureMinBrightness && S.bOverride_AutoExposureMaxBrightness &&
            S.AutoExposureMaxBrightness-S.AutoExposureMinBrightness<.36f &&
            S.WeightedBlendables.Array.Num()==1 && S.WeightedBlendables.Array[0].Object &&
            S.bOverride_MotionBlurAmount && S.MotionBlurAmount==0.f) ++Volumes;
    }
    for(TActorIterator<AExponentialHeightFog> It(World);It;++It) {
        const auto* Fog=It->GetComponent();
        if (Fog->bEnableVolumetricFog && FMath::IsNearlyEqual(Fog->FogDensity,Density.Get(Profile.Density))) ++Fogs;
    }
    UE_LOG(LogTemp,Display,TEXT("FilmCheck slot=%d unbound=%d fog=%d"),int32(Slot),Volumes,Fogs);
    return Volumes==1 && Fogs==1;
}
}
// The separate station test traverses every connected floor from spawn.
// During a live network test sample only near the fixture. Flood-filling
// the entire garage on a single server tick would stall the net driver.
bool CrewReachPoint(AActor* Device,ADAOperator* Agent,FVector& Spot,FRotator& Gaze) {
    UWorld* World=Agent->GetWorld();
    const FCollisionQueryParams Walk(NAME_None,false,Agent);
    FVector Centre,Extent;
    Device->GetActorBounds(true,Centre,Extent);
    TArray<FVector> Area;
    for(double Radius:{135.,100.,173.,65.,205.,46.,84.}) {
        for(int N=0;N<48;++N) {
            const double T=N*PI/24.;
            const FVector Base=Centre+FVector(FMath::Cos(T)*(Radius+Extent.X),FMath::Sin(T)*(Radius+Extent.Y),0);
            FHitResult Floor;
            if(!World->LineTraceSingleByChannel(Floor,Base+FVector(0,0,25),Base-FVector(0,0,248),ECC_Visibility,Walk) ||
               Floor.ImpactNormal.Z<.75 || Floor.GetActor()==Device)continue;
            if(!World->OverlapBlockingTestByChannel(Floor.ImpactPoint+FVector(0,0,93),FQuat::Identity,ECC_Pawn,
                    FCollisionShape::MakeCapsule(33.f,90.f),Walk))Area.Add(Floor.ImpactPoint);
        }
    }
    return CanReach(World,Device,Agent,Area,&Spot,&Gaze);
}
// Walk to the right of the timber pallet at (3498, 1230). The overhead
// rail can pass over it, the player capsule cannot. Stay in the amber pool
// without cutting through the stack on the inside of the second bend.
DABay::Position EscortFloor(float Along) {
    constexpr float Elbow=DABay::State::CatchAt;
    if(Along<=Elbow || Along>=Elbow+700.f)return DABay::Track(Along,true);
    const float Arc=Along-Elbow;
    if(Arc<110.f)return {3550.f+Arc,1000.f};
    const float Offset=110.f*FMath::Clamp((700.f-Arc)/185.f,0.f,1.f);
    return {3550.f+Offset,1000.f+Arc-Offset};
}

// Run a separate game process through the real OpenLevel boundary. The
// interaction traces and capsule routes are covered in CheckStation.
void ADADesk::CheckTransfer() {
    const auto Map=UGameplayStatics::GetCurrentLevelName(this);
    // Since the desk moved to its own map, a bare L000 URL cannot create
    // a campaign. Use the real file shelf and keyboard in a disposable profile.
    static FString FileUnderTest;
    const bool VerifySave=FParse::Param(FCommandLine::Get(),TEXT("DAArrivalCheck"));
    if(VerifySave && Map==TEXT("NightShift")) {
        bool StartedHere=DATape::PrivateProfile() && !NoSave && NightLens.IsValid() &&
            Screen==Page::Title && FileUnderTest.IsEmpty();
        if(StartedHere) {
            Press(EKeys::Home);Press(EKeys::Enter);
            StartedHere=Screen==Page::Library && Files.IsEmpty();
        }
        if(StartedHere) {
            Press(EKeys::Enter);
            StartedHere=Screen==Page::NewFile && ProbeName();
        }
        if(StartedHere) {
            SelectRow(1);Press(EKeys::Right);
            Press(EKeys::Down);Press(EKeys::Enter);
            const auto* Shift=GetGameInstance<UDANightShift>();
            StartedHere=Shift && Shift->Campaign.Active() && Shift->Campaign.Prefix==SlotPrefix &&
                SlotPrefix!=LibraryRoot && Shift->Campaign.Difficulty==2 &&
                DATape::Read(SlotPrefix).Known(0);
        }
        if(!StartedHere) {
            UE_LOG(LogTemp,Error,TEXT("ArrivalCheck could not create a private campaign at the desk"));
            FPlatformMisc::RequestExitWithStatus(false,1);
            return;
        }
        FileUnderTest=SlotPrefix;
        UE_LOG(LogTemp,Display,TEXT("ArrivalCheck named campaign PASS"));
        return;
    }
    auto* Agent=Cast<ADAOperator>(GetPawn());
    bool Valid=Agent!=nullptr && RoomTone && !RoomTone->IsOneShot();
    // Check a standing capsule, the real line of sight and the same ray
    // used by F. Walkability of each chapter is covered separately below.
    bool Stocked=Supplies.Num()==(ChapterIndex==0 || Motorway?3:1);
    const FCollisionQueryParams See(NAME_None,true,Agent);
    const FCollisionQueryParams Walk(NAME_None,false,Agent);
    for(const auto& Pair:Supplies) {
        auto* Item=Pair.Key.Get();
        if(!Item || !GearModels[Pair.Value]) {Stocked=false;continue;}
        const FVector Here=Item->GetActorLocation();
        const FVector Target=Item->GetActorTransform().TransformPosition(GearModels[Pair.Value]->GetBounds().Origin);
        bool Seen=false;
        if(InDive) {
            // The apartment is turned 90 degrees. Use the actual camera
            // position visited by the swimming harness on its way to the reel.
            const FVector Eye(0,35,1028),Aim=(Target-Eye).GetSafeNormal();
            FHitResult Wall;
            GetWorld()->LineTraceSingleByChannel(Wall,Eye,Eye+Aim*246.,ECC_Visibility,See);
            Seen=NearbyGear(Eye,Aim,Wall)==Item;
        }
        for(int I=0;!InDive && I<24 && !Seen;++I)for(float D:{76.f,114.f,152.f,185.f,52.f}) {
            FVector Column=Here+D*FRotator(0,15*I,0).Vector();
            FHitResult Floor,Wall;
            if(!GetWorld()->LineTraceSingleByChannel(Floor,Column+FVector(0,0,32),Column-FVector(0,0,172),
                    ECC_Visibility,Walk) || Floor.ImpactNormal.Z<.69 || Floor.ImpactPoint.Z>Here.Z+10)continue;
            const FVector Feet=Floor.ImpactPoint;
            if(GetWorld()->OverlapBlockingTestByChannel(Feet+FVector(0,0,93),FQuat::Identity,ECC_Pawn,
                    FCollisionShape::MakeCapsule(33,90),Walk))continue;
            const FVector Eye=Feet+FVector(0,0,160),Aim=(Target-Eye).GetSafeNormal();
            GetWorld()->LineTraceSingleByChannel(Wall,Eye,Eye+Aim*246.,ECC_Visibility,See);
            if(NearbyGear(Eye,Aim,Wall)==Item) {Seen=true;break;}
        }
        if(!Seen)UE_LOG(LogTemp,Warning,TEXT("SupplyCheck unreachable %s %s"),*Map,*Here.ToCompactString());
        Stocked&=Seen;
    }
    UE_LOG(LogTemp,Display,TEXT("SupplyCheck %s %s count=%d"),*Map,Stocked?TEXT("PASS"):TEXT("FAIL"),Supplies.Num());
    Valid&=Stocked;
    auto Act=[&](FName Tag) {
        TArray<AActor*> Found;
        UGameplayStatics::GetAllActorsWithTag(this,Tag,Found);
        if (Found.Num()==1) Use(Found[0]);
        else Valid=false;
    };
    if (VerifySave) {
        const auto Saved=DATape::Read(SlotPrefix);
        const auto* Mode=GetWorld()->GetAuthGameMode();
        const bool Stored=DATape::PrivateProfile() && Story && !RecordingError && Mode &&
            !FileUnderTest.IsEmpty() && SlotPrefix==FileUnderTest && Difficulty==2 && Saved.Known(ChapterIndex) &&
            Saved.Reached==ChapterIndex+1 && Saved.Entry[ChapterIndex]==DATape::Incoming(Mode->OptionsString) &&
            Saved.Loadouts[ChapterIndex].Item==Satchel.Item &&
            (Motorway?Satchel.Hand==DABag::Quick:Saved.Loadouts[ChapterIndex].Hand==Satchel.Hand) && (ChapterIndex==0 ||
                (Saved.Loadouts[ChapterIndex].Item[1]==DABag::Water && Satchel.Item[1]==DABag::Water));
        UE_LOG(LogTemp,Display,TEXT("ArrivalCheck %s %s"),*Map,Stored?TEXT("PASS"):TEXT("FAIL"));
        Valid&=Stored;
    }
    if (Agent && Map==TEXT("L000")) {
        Show(Page::Play);
        Act(TEXT("Torch"));
        AActor* Canteen=nullptr;
        for(const auto& Pair:Supplies)if(Pair.Value==DABag::Water)Canteen=Pair.Key.Get();
        if(Canteen)Use(Canteen);
        Valid&=Satchel.Item[1]==DABag::Water;
        Agent->ToggleTorch();
        Valid&=Agent->Lit();
        Agent->Holster();
        for (const TCHAR* Tag:{TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("Breaker"),
                              Line.East?TEXT("East"):TEXT("West"),TEXT("Seam"),TEXT("Gate")}) Act(Tag);
        Valid&=Line.Done;
    } else if (Agent && InBay) {
        Valid&=Agent->Carrying() && !Agent->Equipped() && !Agent->Lit();
        Agent->Holster();
        Valid&=Agent->Lit();
        for (const TCHAR* Tag:{TEXT("Catcher"),TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch")}) Act(Tag);
        for (int I=0;I<1200 && !Bay.Docked;++I) {
            if(Bay.NeedsGuide()) {
                const auto Point=EscortFloor(Bay.TravelCm+100.f);
                Agent->SetActorLocation({Point.X,Point.Y,93.});
            }
            TickBay(.1f);
        }
        for (int I=0;I<20;++I)TickBay(.1f);
        Valid&=Bay.Latched && Bay.Docked && BayCurtain.IsValid() && BayCurtain->GetActorLocation().Z>360. &&
                BayPawl.IsValid() && BayPawl->GetActorLocation().Equals(FVector(1200,1100,0),.1);
        Act(TEXT("Exit"));
        Valid&=Bay.Finished;
    } else if (Agent && InPark) {
        Valid&=Agent->Carrying() && Agent->Equipped() && Agent->Lit() && Screen==Page::Play;
        Act(TEXT("Donor"));Act(TEXT("JumpPack")); Act(TEXT("Roller"));
        for (int I=0;I<150 && !Parking.Powered;++I) TickPark(.1f);
        if (Parking.EntryTicket) Act(TEXT("Reverser"));
        Act(TEXT("Pay"));
        for (int I=0;I<30 && !Parking.Open();++I) TickPark(.1f);
        Act(TEXT("Grid"));
        Valid&=Parking.Finished;
    } else if (Agent && InPower) {
        Valid&=Agent->Carrying() && Agent->Equipped() && Agent->Lit() && Screen==Page::Play;
        const FName Leads[]={TEXT("BranchOne"),TEXT("BranchTwo"),TEXT("BranchThree")};
        Act(TEXT("Diesel")); Act(Leads[Power.Fault]); Act(TEXT("Selector")); Act(TEXT("Purge"));
        Agent->SetActorLocation(FVector(DAPower::TreadX,DAPower::TreadY,93));
        Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        for (int I=0;I<27;++I) TickPower(.1f);
        Valid&=Power.Ready() && ExhaustSignal==4;
        Act(TEXT("Tie"));
        for (int I=0;I<26;++I) TickPower(.1f);
        Act(TEXT("Road"));
        Valid&=Power.Finished;
    } else if (Agent && Motorway) {
        Valid&=Agent->Carrying() && !Agent->Equipped() && Screen==Page::Play;
        Valid&=Motorway->Exercise() && Agent->Lit() && Agent->Equipped();
        Use(Motorway->Phones[Motorway->Car.Station].Get());
        Valid&=Motorway->Car.Finished;
    } else if (Agent && InStreet) {
        Valid&=Agent->Carrying() && Agent->Equipped() && Agent->Lit() && Screen==Page::Play;
        Valid&=CheckStreet(true);
    } else if (Agent && InFarm) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckFarm(true);
    } else if (Agent && InTown) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckTown(true);
    } else if (Agent && InStage) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckStage(true);
    } else if (Agent && InHotel) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckHotel(true);
    } else if (Agent && InTide) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckTide(true);
    } else if (Agent && InWard) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckWard(true);
    } else if (Agent && InCity) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckCity(true);
    } else if (Agent && InDrain) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckDrain(true);
    } else if (Agent && InUtility) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckUtility(true);
    } else if (Agent && InOffice) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckOffice(true);
    } else if (Agent && InAirport) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckAirport(true);
    } else if (Agent && InDesert) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckDesert(true);
    } else if (Agent && InSummit) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckSummit(true);
    } else if (Agent && InAerie) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckAerie(true);
    } else if (Agent && InCourt) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckCourt(true);
    } else if (Agent && InStrand) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckStrand(true);
    } else if (Agent && InBeacon) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckBeacon(true);
    } else if (Agent && InDive) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckDive(true);
    } else if (Agent && InKarst) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckKarst(true);
    } else if (Agent && InGrove) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckGrove(true);
    } else if (Agent && InSpring) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckThermal(true);
    } else if (Agent && InBath) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckBath(true);
    } else if (Agent && InArchive) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckArchive(true);
    } else if (Agent && InEcho) {
        Valid&=Agent->Carrying() && Agent->Equipped() && !Agent->Lit() && Screen==Page::Play;
        Valid&=CheckEcho(true);
    } else Valid=false;
    UE_LOG(LogTemp,Display,TEXT("TransferCheck %s %s"),*Map,Valid?TEXT("PASS"):TEXT("FAIL"));
    if (!Valid || InEcho) FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}

bool ADADesk::CheckRoad() {
    using namespace DAMotor;
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Motorway || !Motorway->Ready() || !Agent || !RoomTone || RoomTone->IsOneShot() ||
            !CheckLook(World,DAFilm::Slot::Night)) return false;
    // Check locations on the saved level, including every deliberate break
    // in the guardrail, independently of the number of instance clusters.
    TMap<FName,TSet<FIntPoint>> Points;
    int Signs=0;
    auto Key=[](double X,double Y) {return FIntPoint(FMath::RoundToInt(X),FMath::RoundToInt(Y));};
    for (TActorIterator<AActor> It(World);It;++It) {
        if (It->ActorHasTag(TEXT("Carrier"))) ++Signs;
        if (!It->ActorHasTag(TEXT("HighwaySection"))) continue;
        auto* Mesh=It->FindComponentByClass<UInstancedStaticMeshComponent>();
        if (!Mesh || !Mesh->GetStaticMesh()) return false;
        auto& Sites=Points.FindOrAdd(Mesh->GetStaticMesh()->GetFName());
        for (int I=0;I<Mesh->GetInstanceCount();++I) {
            FTransform T;
            if (!Mesh->GetInstanceTransform(I,T,true)) return false;
            Sites.Add(Key(T.GetLocation().X,T.GetLocation().Y));
        }
    }
    for (auto Name:{TEXT("RoadBed"),TEXT("WBeam"),TEXT("Liner"),TEXT("Portal")})
        if (!Points.Contains(Name)) return false;
    const auto& Beds=Points.FindChecked(TEXT("RoadBed"));
    const auto& Beams=Points.FindChecked(TEXT("WBeam"));
    const auto& Bores=Points.FindChecked(TEXT("Liner"));
    const auto& Entries=Points.FindChecked(TEXT("Portal"));
    auto Close=[&](const TSet<FIntPoint>& Sites,Frame P) {
        const auto K=Key(P.X*100,P.Y*100);
        for (int X=-1;X<=1;++X) for (int Y=-1;Y<=1;++Y)
            if (Sites.Contains(K+FIntPoint(X,Y))) return true;
        return false;
    };
    bool Valid=Signs==3 && Entries.Num()==3;
    int Missing=0;
    for (int D=-216;D<=Last;D+=12) {
        if (!Close(Beds,Road(D))) ++Missing;
        for (int Side:{-1,1}) for (int J:{-4,0,4})
            if (Close(Beams,Road(D+J,Side*7.28))!=(Gap(D+J,Side)<0)) ++Missing;
    }
    for (int I=0;I<3;++I) {
        if (!Close(Entries,Tunnel(I,14))) ++Missing;
        for (int D=14;D<=934;D+=10) if (!Close(Bores,Tunnel(I,D))) ++Missing;
    }
    int Sedans=0;
    for (const auto& Ob:Beats) Sedans+=Ob.Type==Risk::Glare;
    UE_LOG(LogTemp,Display,TEXT("MotorCheck beds=%d rails=%d bores=%d entries=%d signs=%d gaps=%d"),
        Beds.Num(),Beams.Num(),Bores.Num(),Entries.Num(),Signs,Missing);
    Valid&=Missing==0 && Points.FindRef(TEXT("RimLeft")).Num()==2*Sedans &&
        Points.FindRef(TEXT("RimRight")).Num()==2*Sedans;
    auto& Car=Motorway->Car;
    for (int I=0;I<3;++I) {
        Car={};Car.Station=I;
        Agent->SetActorEnableCollision(false);
        if (!Motorway->Exercise()) return false;
        auto* Chosen=Motorway->Phones[I].Get();
        const auto Area=ReachableFloor(World,Agent);
        FVector Stand;
        FRotator Aim;
        const bool Reach=CanReach(World,Chosen,Agent,Area,&Stand,&Aim);
        const bool Sealed=Motorway->TailDoors[I]->GetActorEnableCollision() &&
            !Area.ContainsByPredicate([](const FVector& P){return FMath::Abs(P.Y)<81200 || FMath::Abs(P.Y)>90700;});
        UE_LOG(LogTemp,Display,TEXT("MotorCheck exit=%d floor=%d reach=%d sealed=%d"),I,Area.Num(),int(Reach),int(Sealed));
        Valid&=Reach && Sealed && Motorway->IsExit(Chosen) && !Motorway->IsExit(Motorway->Phones[(I+1)%3].Get());
        if (!Reach) continue;
        Agent->SetActorLocation(Stand);
        Agent->Eye->SetWorldRotation(Aim);
        Valid&=Agent->Aim()==Chosen;
        if (I==2) {
            Press(Binding(TEXT("Use")));
            Valid&=Car.Finished;
        }
    }
    return Valid;
}

bool ADADesk::CheckStreet(bool Transfer) {
    using D=DASuburb::Device;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || !Hunter || !Hunter->Ready() || !RoomTone || RoomTone->IsOneShot() ||
        !StreetGate.IsValid() || !StreetShutter.IsValid() || !PressurePad.IsValid ||
        !CheckLook(World,DAFilm::Slot::Night)) return false;
    bool Valid=true;
    auto Require=[&](bool Result,const TCHAR* What) {
        if (!Result) UE_LOG(LogTemp,Error,TEXT("StreetCheck failure: %s"),What);
        Valid&=Result;
    };
    Require(Diffusers[0].IsValid() && Diffusers[1].IsValid(),TEXT("both streetlight emitters"));
    Require(StreetDoors.Num()==6 && Puddles.Num()==5,TEXT("house and water count"));
    Require(CallLamps[0].IsValid() && CallLamps[1].IsValid(),TEXT("both doorbell sconces"));
    for(const auto& Rig:StreetWings)for(const auto& Wing:Rig) {
        Require(Wing.IsValid() && !Wing->GetActorEnableCollision() &&
            Wing->GetRootComponent()->Mobility==EComponentMobility::Movable,TEXT("moving wing rig"));
    }
    for (const auto& Pair:BayClips) Require(IsValid(Pair.Value),*Pair.Key.ToString());
    for (FName Light:{TEXT("DropWest"),TEXT("DropEast"),TEXT("TunerWest"),TEXT("TunerEast"),
            TEXT("TapeGlowWest"),TEXT("TapeGlowEast"),TEXT("GarageTorch"),TEXT("GarageInside"),TEXT("ReceiverGlow")})
        Require(StreetLights.FindRef(Light).IsValid(),*Light.ToString());
    const FVector Start=Agent->GetActorLocation();
    auto Floors=[&](){
        Agent->SetActorLocation(Start);
        return ReachableFloor(World,Agent,false,true);
    };
    auto Area=Floors();
    auto Beyond=[&](){
        return Area.ContainsByPredicate([](FVector P){return P.X>7660 && FMath::Abs(P.Y)<202;});
    };
    auto OnPlate=[&](){
        return Area.ContainsByPredicate([&](FVector P){return PressurePad.IsInsideXY(P) && FMath::Abs(P.Z-PressurePad.Max.Z)<4;});
    };
    auto Inside=[&](double X,double Y,double Z){
        return Area.ContainsByPredicate([&](FVector P){return FMath::Abs(P.X-X)<450 && FMath::Abs(P.Y-Y)<304 && FMath::Abs(P.Z-Z)<10;});
    };
    auto LogFloor=[&](const TCHAR* Stage){
        FBox Box(ForceInit);
        for (auto P:Area) Box+=P;
        UE_LOG(LogTemp,Display,TEXT("StreetCheck %s floor=%d bounds=%s to %s west=%d east=%d loft=%d garage=%d field=%d"),
            Stage,Area.Num(),*Box.Min.ToString(),*Box.Max.ToString(),Inside(2080,-1640,40),Inside(5080,-1640,40),Inside(3580,1690,320),OnPlate(),Beyond());
    };
    LogFloor(TEXT("closed"));
    Require(!Area.IsEmpty() && !OnPlate() && !Beyond() && !Inside(2080,-1640,40) && !Inside(5080,-1640,40) &&
            !Inside(3580,1690,40),TEXT("closed rooms and barriers"));
    auto PressAt=[&](AActor* Target){
        FVector Stand;
        FRotator Aim;
        if (!Target || !CanReach(World,Target,Agent,Area,&Stand,&Aim)) return false;
        Agent->SetActorLocation(Stand);
        Agent->Eye->SetWorldRotation(Aim);
        if (Agent->Aim()!=Target) return false;
        Press(Binding(TEXT("Use")));
        Agent->Eye->SetWorldRotation(Aim+FRotator(0,145,0));
        return true;
    };
    for (const auto& Door:StreetDoors) {
        const bool Hit=PressAt(Door.Body.Get());
        TickStreet(.55f);
        const bool Open=Hit && FMath::Abs(Door.Angle)>95;
        if (!Open) UE_LOG(LogTemp,Warning,TEXT("StreetCheck door %s hit=%d angle=%.1f"),*Door.Body->Tags[0].ToString(),Hit,Door.Angle);
        Require(Open,TEXT("tap and turn away"));
    }
    Area=Floors();
    LogFloor(TEXT("open"));
    // The 25 cm collision flood cannot follow a 26 cm stair pitch at
    // every grid offset. Connect the two floors by actually walking up.
    const FVector FirstStep(3807,2031,133);
    const bool Approach=Area.ContainsByPredicate([&](const FVector& Feet) {
        const FVector Stand=Feet+FVector(0,0,93);
        return FVector::DistSquared(Stand,FirstStep)<30*30 &&
            !World->SweepTestByChannel(Stand,FirstStep,FQuat::Identity,ECC_Pawn,
                FCollisionShape::MakeCapsule(33,90),FCollisionQueryParams(NAME_None,false,Agent));
    });
    Require(Approach,TEXT("stair approach reachable from street"));
    if (Approach) {
        auto* Movement=Agent->GetCharacterMovement();
        Agent->SetActorLocation(FirstStep);
        Movement->StopMovementImmediately();
        Movement->SetMovementMode(MOVE_Walking);
        auto Walk=[&](double Sign,double To) {
            for (int Frame=0;Frame<165 && (To-Agent->GetActorLocation().X)*Sign>0;++Frame) {
                Agent->AddMovementInput(FVector::ForwardVector,Sign,true);
                Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
            }
            Movement->StopMovementImmediately();
            return Agent->GetActorLocation();
        };
        const FVector Landing=Walk(-1.,3310);
        Require(Landing.X<3350 && Landing.Z>408,TEXT("climb without jumping"));
        if (Landing.Z>408) Area.Append(ReachableFloor(World,Agent,false,true));
        const FVector Bottom=Walk(1.,3800);
        Require(Bottom.X>3770 && Bottom.Z<147,TEXT("walk back down"));
        UE_LOG(LogTemp,Display,TEXT("StreetCheck landing=%s return=%s"),*Landing.ToString(),*Bottom.ToString());
    }
    LogFloor(TEXT("stairs"));
    for (const auto& Door:StreetDoors) {
        const FVector Threshold=Door.Body->GetActorLocation()+Door.Shut.Vector()*45;
        const FVector Offset=Door.Shut.RotateVector(FVector::RightVector)*95;
        const FVector Chest=Threshold+FVector(0,0,95);
        Require(!World->SweepTestByChannel(Chest+Offset,Chest-Offset,FQuat::Identity,ECC_Pawn,
            FCollisionShape::MakeCapsule(33,90),FCollisionQueryParams(NAME_None,false,Agent)),*Door.Body->Tags[0].ToString());
    }
    if (StreetDoors.Num()==6) {
        auto& Door=StreetDoors[0];
        const FVector Center=Door.Body->GetActorLocation()+Door.Shut.Vector()*47;
        const FVector Forward=Door.Shut.RotateVector(FVector::RightVector);
        const FVector Away(0,0,5000);
        Door.Goal=0;
        Door.Swing(.65f,Center+FVector(0,0,90),Away);
        Require(FMath::Abs(Door.Angle)>30,TEXT("door cannot close on a player"));
        Door.Swing(.65f,Center+Forward*165,Away);
        Require(Door.Angle==0,TEXT("door closes after threshold clears"));
        Door.Goal=-98;
        Door.Swing(.65f,Center+Forward*165,Away);
        Require(Door.Angle==-98,TEXT("door can be reopened"));
    }
    Require(Inside(2080,-1640,40) && Inside(5080,-1640,40) && Inside(3580,1690,320),TEXT("stairs and both homes"));
    TMap<D,AActor*> Devices;
    int Bells=0;
    for(TActorIterator<AActor> It(World);It;++It) {
        const D Id=StreetDevice(*It);
        if (Id==D::None && (Transfer || !It->ActorHasTag(TEXT("Torch")))) continue;
        const bool Reach=CanReach(World,*It,Agent,Area);
        Require(Reach,*It->Tags[0].ToString());
        if (Id==D::Bell) ++Bells;
        if (Id!=D::None) Devices.Add(Id,*It);
    }
    Require(Devices.Num()==9 && Bells==2,TEXT("receiver, decks, bells, phone, fuse and winch"));
    if (!Transfer) {
        Require(StreetSplash({1788,84,92},true) && !StreetSplash({2300,84,92},true),TEXT("puddle footprint"));
        Require(Hunter->Exercise(),TEXT("street patrol"));
    }
    if (!Valid) return false;
    Street.First=Transfer?1:0;
    auto Operate=[&](D Id){Require(PressAt(Devices.FindRef(Id)),TEXT("use traced device"));};
    const FVector Viewpoint(3584,1381,413);
    const bool WindowSpot=Area.ContainsByPredicate([&](const FVector& Feet) {
        const FVector Stand=Feet+FVector(0,0,93);
        return FVector::DistSquared(Stand,Viewpoint)<26*26 &&
            !World->SweepTestByChannel(Stand,Viewpoint,FQuat::Identity,ECC_Pawn,
                FCollisionShape::MakeCapsule(33,90),FCollisionQueryParams(NAME_None,false,Agent));
    });
    Require(WindowSpot,TEXT("real standing room at landing window"));
    Agent->SetActorLocation(Viewpoint);
    Agent->Eye->SetWorldRotation((Devices.FindRef(D::Monitor)->GetActorLocation()-Agent->Eye->GetComponentLocation()).Rotation());
    Require(Agent->Aim()==Devices.FindRef(D::Monitor),TEXT("television in reach of observation point"));
    Press(Binding(TEXT("Use")));
    Agent->Eye->SetWorldRotation(FRotator(-2,-92.5,0));
    TickStreet(2.f);
    Require(Street.Monitor && !Street.Lit(Street.First) && Street.Lit(1-Street.First),TEXT("first power cut"));
    const auto West=StreetLights.FindRef(TEXT("DropWest"));
    const auto East=StreetLights.FindRef(TEXT("DropEast"));
    for (int I=0;I<2;++I) {
        FLinearColor Emitter;
        Require(Diffusers[I]->GetVectorParameterValue(FMaterialParameterInfo(TEXT("EmissiveFactor")),Emitter)
              && (Emitter.R>.1f)==Street.Lit(I),TEXT("diffuser follows light"));
        const FVector Beam=(I?East:West)->GetComponentLocation()-Agent->Eye->GetComponentLocation();
        Require((Beam.GetSafeNormal()|Agent->Eye->GetForwardVector())>FMath::Cos(FMath::DegreesToRadians(38.)),
                TEXT("both lamps in view"));
    }
    Require(StreetDark({2310,-191,90})==!Street.Lit(0) && StreetDark({4560,-191,90})==!Street.Lit(1),
            TEXT("hunter visibility follows alternating pools"));
    Require(West->IsVisible()==Street.Lit(0) && East->IsVisible()==Street.Lit(1),TEXT("actual lamp states"));
    if(!Transfer && Valid) {
        // Use a real lamp, pawn, and switch binding. Do not change the
        // checkpoint inventory when exercising the scene.
        using F=DASuburb::Flight;
        const auto BeforeKit=Satchel;
        const bool WasOn=Agent->LampSwitchOn();
        const auto BeforeFlight=StreetFlock;
        Agent->CollectTorch(true);
        Agent->SetActorLocation({2520.,-146.,93.});
        TickStreetFlight(.68f);
        PoseStreetFlight();
        Require(Agent->Lit() && StreetFlock.Mode==F::Focus,TEXT("moths take a lit walker"));
        const auto Centre=StreetWings[0][0]->GetActorLocation();
        const auto WingTurn=StreetWings[0][1]->GetActorQuat();
        Require(FVector::Dist(Centre,FVector(StreetFlock.X,StreetFlock.Y,StreetFlock.Z)*100.)<4.,
                TEXT("lead body tracks attack"));
        TickStreetFlight(.053f);PoseStreetFlight();
        for(int I=0;I<3;++I)for(int K=1;K<5;++K)
            Require(FVector::Dist(StreetWings[I][K]->GetActorLocation(),StreetWings[I][0]->GetActorLocation())<.1,
                    TEXT("wings stay hinged"));
        Require(!WingTurn.Equals(StreetWings[0][1]->GetActorQuat(),.005),TEXT("active wing stroke"));
        Press(Binding(TEXT("Switch")));
        TickStreetFlight(.1f);
        Require(!Agent->Lit() && StreetFlock.Mode==F::Search,TEXT("loss of torch starts a search"));
        TickStreetFlight(6.2f);
        Require(StreetFlock.Mode==F::Roost,TEXT("search expires"));
        TArray<uint16> Words;
        Words.SetNumZeroed(StreetWords);
        WriteStreetFlight(Words);
        const auto FlightBefore=StreetFlock;
        StreetFlock=DASuburb::Flock{};
        ReadStreetFlight(Words,1.);
        Require(std::hypot(FlightBefore.X-StreetFlock.X,FlightBefore.Y-StreetFlock.Y,
                           FlightBefore.Z-StreetFlock.Z)<.009 && FMath::Abs(std::remainder(
              FlightBefore.Turn-StreetFlock.Turn,2.*UE_DOUBLE_PI))<.00011,TEXT("subcentimetre moth frame"));
        StreetFlock=BeforeFlight;
        Satchel=BeforeKit;Agent->Switched=WasOn;SyncPack(false);PoseStreetFlight();
        UE_LOG(LogTemp,Display,TEXT("StreetCheck wing rig=15 lamp loss, search expiry, wing pivots and pose codec checked"));
    }
    Operate(Street.Receiver());
    for (int I=0;I<100 && Street.Strength()<.77;++I) TickStreet(.05f);
    Operate(Street.Receiver());
    Require(Street.Matched,TEXT("signal lock"));
    Operate(D::Bell);
    Operate(Street.Recorder());
    TickStreet(.1f);
    Require(!Street.Recording && !Street.Saved,TEXT("interrupted recording"));
    Require(StreetFlock.Mode==DASuburb::Flight::Drawn && CallLamps[BellAt.X<3380?0:1].IsValid() &&
            CallLamps[BellAt.X<3380?0:1]->Intensity>530.f,TEXT("bell drives lamp and flock"));
    if (Agent->Lit()) Press(Binding(TEXT("Switch")));
    TickStreet(6.f);
    Operate(Street.Recorder());
    for (int I=0;I<41;++I) TickStreet(.1f);
    Require(Street.Saved,TEXT("quiet recording"));
    if (!Transfer) Operate(D::Fuse);
    Operate(D::Winch);
    Require(Street.Released && Street.Bypassed!=Transfer,TEXT("alarm route"));
    for (int I=0;I<20;++I) TickStreet(.1f);
    Area=Floors();
    LogFloor(TEXT("winch"));
    Require(!Beyond() && OnPlate(),TEXT("shutter opens, fence still shut"));
    const FVector* Pad=Area.FindByPredicate([&](FVector P){return PressurePad.IsInsideXY(P) && FMath::Abs(P.Z-PressurePad.Max.Z)<4;});
    if (!Pad) return false;
    Agent->SetActorLocation(*Pad+FVector(0,0,140));
    TickStreet(.1f);
    Require(!Street.Driven,TEXT("jumping over pad"));
    Agent->SetActorLocation(*Pad+FVector(0,0,93));
    TickStreet(.1f);
    Require(Street.Driven,TEXT("stepping on pad"));
    for (int I=0;I<23;++I) TickStreet(.1f);
    Area=Floors();
    LogFloor(TEXT("fence"));
    const FVector* Exit=Area.FindByPredicate([](FVector P){return P.X>7660 && FMath::Abs(P.Y)<170;});
    if (!Exit) return false;
    Agent->SetActorLocation(*Exit+FVector(0,0,93));
    TickStreet(.1f);
    Require(Street.Finished,TEXT("crossing into field"));
    return Valid;
}

bool ADADesk::CheckFarm(bool Transfer) {
    using T=DAHarvest::Threat;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || Hunter || !Grain || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Night,.129f)) return false;
    bool Valid=true;
    auto Require=[&](bool Result,const TCHAR* What) {
        if (!Result) UE_LOG(LogTemp,Error,TEXT("FarmCheck failure: %s"),What);
        Valid&=Result;
    };
    for (const auto& Pair:BayClips) Require(IsValid(Pair.Value),*Pair.Key.ToString());
    auto Part=[&](FName Id){return FarmPieces.FindRef(Id).Get();};
    for (FName Id:{TEXT("FarmDoorL"),TEXT("FarmDoorR"),TEXT("FarmBelt"),TEXT("FarmVane"),TEXT("FarmBrake"),
        TEXT("FarmSpill"),TEXT("FarmPond"),TEXT("FarmMargin"),TEXT("FarmWheelWest"),TEXT("FarmWheelEast"),
        TEXT("FarmFloatWest"),TEXT("FarmFloatEast"),TEXT("FarmWest"),TEXT("FarmEast"),TEXT("FarmWake"),TEXT("FarmWheat"),
        TEXT("FarmWater"),TEXT("GrainDoorL"),TEXT("GrainDoorR"),TEXT("FarmFilm"),TEXT("FarmHead"),TEXT("FarmRotor"),
        TEXT("FarmDry"),TEXT("FarmProjector"),TEXT("FarmScreen"),TEXT("FarmVeil"),TEXT("FarmBeam"),TEXT("FarmTown"),
        TEXT("FarmTape0"),TEXT("FarmTape1"),TEXT("FarmTape2"),TEXT("FarmSpool"),TEXT("FarmTakeup"),TEXT("FarmRibbon")})
        Require(Part(Id)!=nullptr,*Id.ToString());
    if (!Valid) return false;
    Farm.Wind=Transfer?3:1;Farm.Low=Transfer?1:0;Farm.Track=Transfer?2:0;
    PoseFarm();
    auto* Crop=Part(TEXT("FarmWheat"))->FindComponentByClass<UInstancedStaticMeshComponent>();
    Require(Crop && Crop->GetInstanceCount()>400 && Crop->GetMaterial(0)==Grain,TEXT("instanced crop material"));
    Require((Part(TEXT("FarmFloatWest"))->GetActorScale3D().Z<Part(TEXT("FarmFloatEast"))->GetActorScale3D().Z)==!Transfer,
            TEXT("visible downstream channel"));
    const FVector Start=Agent->GetActorLocation();
    auto Floors=[&](){
        Agent->SetActorLocation(Start);
        return ReachableFloor(World,Agent,false,true);
    };
    auto Area=Floors();
    auto Inside=[&](FName Id){
        const FVector Where=Part(Id)->GetActorLocation();
        return Area.ContainsByPredicate([&](FVector P){return FVector::DistSquared2D(P,Where)<125*125;});
    };
    auto Log=[&](const TCHAR* Stage) {
        FBox Box(ForceInit);
        for (auto P:Area) Box+=P;
        UE_LOG(LogTemp,Display,TEXT("FarmCheck %s floor=%d min=%s max=%s shed=%d barn=%d"),
            Stage,Area.Num(),*Box.Min.ToString(),*Box.Max.ToString(),Inside(TEXT("FarmBelt")),Inside(TEXT("FarmFilm")));
    };
    auto Operate=[&](FName Id) {
        FVector Stand;
        FRotator Aim;
        auto* Target=Part(Id);
        bool Can=Target && CanReach(World,Target,Agent,Area,&Stand,&Aim);
        if (Can) {
            Agent->SetActorLocation(Stand);
            Agent->Eye->SetWorldRotation(Aim);
            Can=Agent->Aim()==Target;
            if (Can) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,155,0));
        }
        Require(Can,*Id.ToString());
    };
    Log(TEXT("closed"));
    Require(Area.Num()>60000 && Area.Num()<155000 && !Inside(TEXT("FarmFilm")) && !Inside(TEXT("FarmBelt")),
        TEXT("enclosed hedges, closed granary and store"));
    Require(!OnSoil(),TEXT("starting track is safe"));
    Agent->SetActorLocation(FVector(2510,700,93));
    Require(OnSoil(),TEXT("loose earth"));
    Burrow.At={27.,7.};Burrow.Listen({25.1,7.});
    for (int I=0;I<7;++I) TickFarm(.05f);
    Require(Burrow.Mode==T::Strike && !Part(TEXT("FarmWake"))->IsHidden() && Hunted(),TEXT("advance warning"));
    Agent->SetActorLocation(Start);
    for (int I=0;I<43;++I) TickFarm(.1f);
    Require(!Caught() && !Hunted() && Part(TEXT("FarmWake"))->IsHidden(),TEXT("side-step onto track"));
    Operate(TEXT("FarmBrake"));
    Require(!Farm.Pumping,TEXT("missing belt"));
    Operate(Transfer?TEXT("FarmDoorR"):TEXT("FarmDoorL"));
    Agent->SetActorLocation(Start);
    for(int I=0;I<9;++I) TickFarm(.1f);
    Area=Floors();Log(TEXT("shed"));
    Require(Farm.Store==1 && Inside(TEXT("FarmBelt")) && !Inside(TEXT("FarmFilm")),TEXT("opened shed"));
    const FVector Threshold=Part(TEXT("FarmDoorL"))->GetActorLocation()+FVector(-73,14,92);
    Agent->SetActorLocation(Threshold);
    Use(Part(TEXT("FarmDoorL")));
    for(int I=0;I<10;++I) TickFarm(.1f);
    Require(!Farm.Door && Farm.Store>0 && Agent->GetActorLocation().Equals(Threshold,1.),TEXT("no push while closing"));
    Agent->SetActorLocation(Start);
    for(int I=0;I<10;++I) TickFarm(.1f);
    Require(Farm.Store==0,TEXT("threshold cleared"));
    Use(Part(TEXT("FarmDoorR")));
    for(int I=0;I<10;++I) TickFarm(.1f);
    Operate(TEXT("FarmBelt"));
    Require(Farm.HasBelt && Part(TEXT("FarmBelt"))->IsHidden(),TEXT("belt collected"));
    for (int I=0;I<Farm.Wind;++I) {
        Operate(TEXT("FarmVane"));
        for (int J=0;J<6;++J) TickFarm(.1f);
    }
    const FVector Tip=Part(TEXT("FarmHead"))->GetActorQuat().RotateVector({0,-1,0});
    Require(Farm.Aligned() && Tip.X*(Transfer?-1.:1.)>.99,TEXT("vane follows wind"));
    Operate(TEXT("FarmBrake"));
    Agent->SetActorLocation(Start);
    TickFarm(.2f);
    Require(Farm.Pumping && Farm.Spin>0 && Hunted(),TEXT("pump noise and spin"));
    Operate(Transfer?TEXT("FarmWest"):TEXT("FarmEast"));
    Require(!Farm.Draining && Farm.Pressure>0,TEXT("backflow"));
    Operate(Transfer?TEXT("FarmEast"):TEXT("FarmWest"));
    Agent->SetActorLocation(Start);
    auto* Surface=Part(TEXT("FarmPond"))->FindComponentByClass<UStaticMeshComponent>();
    auto* Pond=Surface?Cast<UMaterialInstanceDynamic>(Surface->GetMaterial(0)):nullptr;
    auto Outflow=[Pond](){return Pond?Pond->K2_GetScalarParameterValue(TEXT("Outflow")):-1.f;};
    Require(Part(TEXT("FarmSpill"))->IsHidden() && !Farm.Released && Outflow()==0,TEXT("dormant outlet"));
    const FName High=Transfer?TEXT("FarmWest"):TEXT("FarmEast");
    auto* Wheel=Part(Transfer?TEXT("FarmWheelWest"):TEXT("FarmWheelEast"));
    const auto Before=Wheel->GetActorQuat();
    Operate(High);
    Agent->SetActorLocation(Start);
    for(int I=0;I<5;++I) TickFarm(.1f);
    Require(Farm.Released && !Farm.Rushing() && Part(TEXT("FarmSpill"))->IsHidden(),TEXT("pipe delay"));
    for(int I=0;I<12;++I) TickFarm(.1f);
    Require(Farm.Rushing() && !Part(TEXT("FarmSpill"))->IsHidden() && !Wheel->GetActorQuat().Equals(Before,.02)
        && Burrow.Last.Distance(Farm.Pond)<.01 && Outflow()>.3f,TEXT("pond diversion, surface wake and handwheel"));
    const double Left=Farm.Flush;
    Operate(Transfer?TEXT("FarmWheelWest"):TEXT("FarmWheelEast"));
    Require(Farm.Flush==Left,TEXT("second tap cannot refill"));
    Agent->SetActorLocation(Start);
    for(int I=0;I<126;++I) TickFarm(.1f);
    Require(!Farm.Rushing() && Farm.Released && Part(TEXT("FarmSpill"))->IsHidden() && Outflow()==0,TEXT("spent bypass"));
    UE_LOG(LogTemp,Display,TEXT("FarmCheck spill delay, high wheel, lure, spent head PASS low=%d"),Farm.Low);
    Area=Floors();Log(TEXT("barn"));
    Require(!Caught() && Inside(TEXT("FarmFilm")) && Farm.Doors==1. && Part(TEXT("FarmWater"))->GetActorLocation().Z<97,
        TEXT("drained barn reached on ramp"));
    Operate(TEXT("FarmFilm"));
    Operate(TEXT("FarmProjector"));
    Require(Farm.Carry && !Farm.Playing,TEXT("no wet film in projector"));
    for (int I=0;I<300 && Farm.Gust()<=.68;++I) TickFarm(.1f);
    Operate(TEXT("FarmDry"));
    Require(!Farm.Dry,TEXT("gust interrupts drying"));
    for (int I=0;I<300 && Farm.Gust()>.68;++I) TickFarm(.1f);
    Operate(TEXT("FarmDry"));
    Require(!Farm.Dry && Farm.Drying>0,TEXT("drying begins"));
    Operate(TEXT("FarmTape1"));
    TickFarm(.1f);
    Require(!Farm.Sync && HeardRecorder==1,TEXT("listening to wrong recording"));
    Operate(Transfer?TEXT("FarmTape0"):TEXT("FarmTape2"));
    Require(!Farm.Sync,TEXT("second wrong recording"));
    Operate(Transfer?TEXT("FarmTape2"):TEXT("FarmTape0"));
    Require(Farm.Sync && !Farm.Dry,TEXT("match sound while drying"));
    Operate(TEXT("FarmProjector"));
    Require(!Farm.Playing && Part(TEXT("FarmSpool"))->IsHidden(),TEXT("hold wet film"));
    for(int I=0;I<60;++I) TickFarm(.1f);
    Operate(TEXT("FarmProjector"));
    Require(Farm.Dry && Farm.Playing,TEXT("projection started"));
    for(int I=0;I<20;++I) TickFarm(.1f);
    const auto* Beam=Part(TEXT("FarmBeam"))->FindComponentByClass<ULightComponent>();
    Require(!Part(TEXT("FarmSpool"))->IsHidden() && Beam && Beam->Intensity>0 && Part(TEXT("FarmVeil"))->GetActorLocation().Z>580,TEXT("lit town behind veil"));
    Area=Floors();
    TArray<AActor*> Village;
    UGameplayStatics::GetAllActorsWithTag(World,TEXT("VillageFacade"),Village);
    AActor** Front=Village.FindByPredicate([&](AActor* Wall){return CanReach(World,Wall,Agent,Area);});
    Require(Front && FarmDevice(*Front)==DAHarvest::Device::Screen,TEXT("miniature town in reach"));
    if (Transfer && Front) Use(*Front); else Operate(TEXT("FarmScreen"));
    Require(Farm.Finished,TEXT("reach town"));
    return Valid;
}

bool ADADesk::CheckTown(bool Transfer) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    auto* World=GetWorld();
    if (!Agent || Hunter || !RoomTone || RoomTone->IsOneShot() || !CheckLook(World,DAFilm::Slot::Hall,.025f)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Message) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("TownCheck failure: %s"),Message);
        Valid&=Pass;
    };
    // Day and night share the hall's colour grade but have their own
    // exterior fog. A fallback to the hall grid clips the castle approach.
    const auto* MistActor=Cast<AExponentialHeightFog>(Toy(TEXT("TownFog")));
    const auto* Mist=MistActor?MistActor->GetComponent():nullptr;
    Require(Mist && FMath::IsNearlyEqual(Mist->VolumetricFogDistance,13000.f) &&
            FMath::IsNearlyEqual(Mist->StartDistance,217.f) && FMath::IsNearlyEqual(Mist->FogHeightFalloff,.344f) &&
            FMath::IsNearlyEqual(Mist->VolumetricFogExtinctionScale,.89f),TEXT("daylight fog extent"));
    const FVector Start=Agent->GetActorLocation();
    for (const auto& Pair:BayClips) Require(IsValid(Pair.Value),*Pair.Key.ToString());
    for (auto Name:{TEXT("TownPiano"),TEXT("TownPrint"),TEXT("TownTripod"),TEXT("TownLens"),TEXT("TownFlash"),TEXT("TownCrown"),
        TEXT("TownNutcracker"),TEXT("TownMandible"),TEXT("TownWoodLegL"),TEXT("TownWoodLegR"),
        TEXT("TownWoodArmL"),TEXT("TownWoodArmR"),TEXT("TownScanner"),TEXT("TownPatrol"),TEXT("TownPrism"),
        TEXT("TownModelLeft"),TEXT("TownModelRight"),TEXT("TownBell"),TEXT("TownCurtain"),TEXT("TownGlass"),
        TEXT("TownGrille"),TEXT("TownRide"),TEXT("TownHide0"),TEXT("TownHide1"),TEXT("TownBrake")})
        Require(Toy(Name)!=nullptr,Name);
    Require(StreetDoors.Num()==4 && SkyTime && GlassTrim.Num()==36,TEXT("hinges, sky and span"));
    if(!Valid) return false;
    Require(Doll.Ready && Guard.Ready,TEXT("both patrols have a floor graph"));
    Town.Right=Transfer;
    Town.Target=Transfer?3:1;
    auto Floors=[&](const TCHAR* Step) {
        Agent->SetActorLocation(Start);
        auto Result=ReachableFloor(World,Agent,false,true);
        FBox Box(ForceInit);
        for (auto P:Result) Box+=P;
        UE_LOG(LogTemp,Display,TEXT("TownCheck %s count=%d min=%s max=%s"),Step,Result.Num(),*Box.Min.ToString(),*Box.Max.ToString());
        Require(!Result.IsEmpty() && Result.Num()<155000,TEXT("walkable town boundary"));
        return Result;
    };
    auto Area=Floors(TEXT("closed"));
    auto Operate=[&](FName Id) {
        FVector Stand;
        FRotator Aim;
        AActor* Target=Toy(Id);
        bool Pass=Target && CanReach(World,Target,Agent,Area,&Stand,&Aim);
        if (Pass) {
            Agent->SetActorLocation(Stand);
            Agent->Eye->SetWorldRotation(Aim);
            Pass=Agent->Aim()==Target;
            if (Pass) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,152,0));
        }
        Require(Pass,*Id.ToString());
    };
    Require(!CanReach(World,Toy(TEXT("TownPiano")),Agent,Area) && !Toy(TEXT("TownGlass"))->GetActorEnableCollision(),
        TEXT("cannot reach piano or bridge at start"));
    Operate(TEXT("TownPrint"));
    Require(Town.Found,TEXT("image retrieved"));
    for (int I=0;I<4;++I) {
        Operate(FName(*FString::Printf(TEXT("TownLeaf%d"),I)));
        Agent->SetActorLocation(Start);
        for(int J=0;J<8;++J) TickTown(.1f);
    }
    Area=Floors(TEXT("homes"));
    for (const auto& Door:StreetDoors) Require(FMath::Abs(Door.Angle)>94,TEXT("door swung clear after turning"));
    // Drive the same movement component used by a player, including the step
    // solver, walkable slope angle, floor checks and the rounded capsule.
    auto Walk=[&](FVector From,double EndX,const TCHAR* Name) {
        Require(Area.ContainsByPredicate([&](FVector P){return FVector::Dist(P+FVector(0,0,93),From)<31.;}),Name);
        auto* Move=Agent->GetCharacterMovement();
        Move->StopMovementImmediately();
        Agent->SetActorLocation(From);
        Move->SetMovementMode(MOVE_Walking);
        Move->MaxWalkSpeed=298;
        int Frames=0;
        while (Agent->GetActorLocation().X<EndX && Frames++<1470) {
            Agent->AddMovementInput(FVector::ForwardVector,1.,true);
            Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
        }
        Move->StopMovementImmediately();
        const FVector At=Agent->GetActorLocation();
        UE_LOG(LogTemp,Display,TEXT("TownCheck walk %s ended at %s in %d frames"),Name,*At.ToString(),Frames);
        Require(At.X>=EndX && Move->IsMovingOnGround(),Name);
        return At;
    };
    const FVector Roof=Walk({1940,-714,93},4180,TEXT("roof"));
    Require(Roof.Z>369 && Roof.Z<379,TEXT("market roof height"));
    Operate(Transfer?TEXT("TownHide1"):TEXT("TownHide0"));
    Require(Concealed,TEXT("shelter"));
    Concealed=false;
    Town.Time=1.;
    Operate(TEXT("TownPiano"));
    Require(!Town.Music,TEXT("reject short beat"));
    Town.Time=2.63;
    Operate(TEXT("TownPiano"));
    Require(Town.Music,TEXT("wind on long beat"));
    Operate(TEXT("TownTripod"));
    Require(Aiming,TEXT("shutter release armed"));
    SetControlRotation(FRotator(0,155,0));
    Press(Binding(TEXT("Use")));
    Require(!Town.Exposed,TEXT("off-axis rejected"));
    const FVector Camera(2430,0,93);
    Require(Area.ContainsByPredicate([&](FVector P){return FVector::Dist(P+FVector(0,0,93),Camera)<24.;}),TEXT("camera standing room"));
    Agent->SetActorLocation(Camera);
    SetControlRotation(FRotator(17,0,0));
    Press(Binding(TEXT("Use")));
    Require(Town.Exposed && !Aiming && Town.Clock==166,TEXT("castle framed"));
    for(int I=0;I<8;++I) Town.Tick(2.);
    PoseTown();
    Require(Town.Night() && PreviousSun==0,TEXT("nightfall"));
    Require(CheckLook(World,DAFilm::Slot::Hall,.046f) && Mist &&
            FMath::IsNearlyEqual(Mist->VolumetricFogDistance,13000.f) &&
            FMath::IsNearlyEqual(Mist->VolumetricFogExtinctionScale,1.15f),TEXT("night fog extent"));
    auto* Beacon=Toy(Transfer?TEXT("TownBeaconRight"):TEXT("TownBeaconLeft"));
    Require(Beacon && Beacon->FindComponentByClass<ULightComponent>()->Intensity>0,TEXT("tower marker"));
    const FVector EndOfRoad(3000,-270,0);
    TArray<FVector> Route;
    if (Doll.Ready && Guard.Ready) {
        const auto Loose=Doll.Feet;
        // The tour opened all four doors. The camera looks through the
        // bedroom doorway here, so check this exact ray shut and open.
        auto* Bedroom=StreetDoors.FindByPredicate([&](const FStreetDoor& Door) {
            return Door.Body.Get()==Toy(TEXT("TownLeaf2"));
        });
        if (!Bedroom) return false;
        const float OpenAngle=Bedroom->Goal;
        const auto BeforeFlash=Town;
        Doll.Feet={2700.,1100.,36.};
        Bedroom->Goal=0;
        Bedroom->Swing(.67f,Camera,Doll.Feet);
        Operate(TEXT("TownTripod"));
        Require(Bedroom->Angle==0 && !Town.Fired,TEXT("flash blocked by closed door"));
        Bedroom->Goal=OpenAngle;
        Bedroom->Swing(.67f,Camera,Doll.Feet);
        Operate(TEXT("TownTripod"));
        Require(Bedroom->Angle==OpenAngle && Town.Fired,TEXT("flash through open door"));
        Town=BeforeFlash;
        PoseTown();
        Doll.Feet={4150.,0.,196.};
        Operate(TEXT("TownTripod"));
        Require(!Town.Fired,TEXT("no flash beyond bulb reach"));
        Doll.Feet=Loose;
        Require(Doll.Graph.Path(Doll.Feet,EndOfRoad,Route),TEXT("toy can leave hill"));
        Require(Guard.Graph.Path(Guard.Feet,FVector(8920,813,1180),Route),TEXT("clock distraction reachable"));
        // Exercise the same street used by the Wooden camera. The body
        // must actually follow its navigation agent, not just its jaw.
        Doll.Feet={2091,-226,0};
        Agent->SetActorLocation({1476,-89,93});
        Doll.Angle=-13;
        Require(!TownSight(Doll),TEXT("no rear vision"));
        Doll.Angle=167;
        Require(TownSight(Doll),TEXT("daylight sentry wakes at night"));
        const auto Before=Doll.Feet;
        March(Doll,.05);
        PoseFigures();
        Require(Doll.Chase && FVector::Dist2D(Before,Doll.Feet)>18. && FVector::Dist2D(Before,Doll.Feet)<21.36,
                TEXT("immediate continuous pursuit"));
        for (auto Id:{TEXT("TownNutcracker"),TEXT("TownMandible"),TEXT("TownWoodArmL"),TEXT("TownWoodArmR"),
                     TEXT("TownWoodLegL"),TEXT("TownWoodLegR")}) {
            auto* Piece=Toy(Id);
            Require(Piece->GetRootComponent()->Mobility==EComponentMobility::Movable &&
                    FVector::Dist2D(Piece->GetActorLocation(),Doll.Feet)<32.,Id);
        }
        const FVector Memory=Doll.Last;
        const FVector Held=Doll.Feet;
        const double Footfall=Doll.Distance;
        Operate(TEXT("TownTripod"));
        auto* Bulb=Toy(TEXT("TownFlash"))->FindComponentByClass<ULightComponent>();
        Require(Town.Fired && Town.Hold>4. && Bulb && Bulb->Intensity>1000.,TEXT("bulb exposed"));
        Town.Tick(.92);March(Doll,.92);PoseTown();
        Operate(TEXT("TownTripod"));
        Require(Town.Hold<3.4 && Bulb && Bulb->Intensity==0,TEXT("spent bulb and lamp decay"));
        Town.Tick(3.12);March(Doll,3.12);
        Require(Town.Hold>0 && Doll.Feet.Equals(Held) && Doll.Chase && Doll.Distance==Footfall,
                TEXT("wooden pose held without footfalls"));
        Town.Tick(.23);
        Require(Town.Fired && !Town.Hold,TEXT("magnesium flash exhausted"));
        UE_LOG(LogTemp,Display,TEXT("TownCheck bulb wall, range, pose, silence and spent plate checked"));
        Agent->SetActorLocation({2700,1100,129});
        Require(!TownSight(Doll),TEXT("cottage blocks line of sight"));
        March(Doll,.05);
        Require(Doll.Chase && Doll.Last.Equals(Memory),TEXT("search last seen location"));
        for (int I=0;I<80 && Doll.Survey<=0;++I) March(Doll,.05);
        const FVector Search=Doll.Feet;
        Require(Doll.Survey>3.9 && FVector::Dist2D(Search,Memory)<74.,TEXT("investigate on foot"));
        for (int I=0;I<70;++I) March(Doll,.05);
        Require(Doll.Survey>0 && Doll.Feet.Equals(Search),TEXT("search lasts over 3.5 seconds"));
        for (int I=0;I<20;++I) March(Doll,.05);
        Require(!Doll.Chase && Doll.Survey<=0 && FVector::Dist2D(Doll.Feet,Search)>20.,
                TEXT("return to patrol after four seconds"));
        UE_LOG(LogTemp,Display,TEXT("TownCheck patrol first step, sight, occlusion, four-second search and release checked"));
    }
    TownFall(false);
    Require(Caught(),TEXT("street failure starts retry"));
    ResumeTown();
    Require(!Caught() && !Town.Night() && Town.Exposed && Town.Music && Town.Found &&
            FVector::Dist2D(Agent->GetActorLocation(),Start)<9.,TEXT("retry keeps street discoveries"));
    for(int I=0;I<Town.Target;++I) Operate(TEXT("TownPrism"));
    Require(Town.Bridge && BridgeShown && Toy(TEXT("TownGlass"))->GetActorEnableCollision(),TEXT("glass path revealed"));
    auto* Ride=Toy(TEXT("TownRide"));
    int Enamel=0;
    if (auto* Mesh=Ride->FindComponentByClass<UStaticMeshComponent>())
        for (int I=0;I<Mesh->GetNumMaterials();++I)
            if (auto* M=Mesh->GetMaterial(I);M && M->GetName().StartsWith(TEXT("MI_Fairground_"))) ++Enamel;
    const auto StartingAngle=Ride->GetActorRotation().Yaw;
    for (int I=0;I<21;++I) Town.Tick(.1);
    PoseTown();
    Require(Enamel==6 && FMath::Abs(FMath::FindDeltaAngleDegrees(StartingAngle,Ride->GetActorRotation().Yaw)-44.1)<.01,
            TEXT("painted carousel rotates on the turntable"));
    Area=Floors(TEXT("gate"));
    Require(Town.Gate==1. && CanReach(World,Toy(TEXT("TownBell")),Agent,Area),TEXT("bridge reaches fairground"));
    const auto OnStage=[](FVector P){return P.X>11413 && P.Z>=1180 && FMath::Abs(P.Y-65.)<194.;};
    Require(!Area.ContainsByPredicate(OnStage),TEXT("curtain closes stage including wings"));
    const FVector Castle=Walk({4620,0,333},8990,TEXT("glass walk and gate"));
    Require(Castle.Z>1265 && Castle.Z<1320,TEXT("castle floor"));
    AlarmTown(Castle);
    Require(Guard.Chase,TEXT("alarm starts guard pursuit"));
    Operate(TEXT("TownBell"));
    March(Guard,.05);
    Require(Town.Decoy>0 && !Guard.Chase,TEXT("sound draws sentry off chase"));
    for(int I=0;I<61;++I) {Town.Tick(.1); March(Guard,.1);}
    Require(FVector::Dist2D(Guard.Feet,{8920,813,1180})<77,TEXT("sentry arrives at bell"));
    Operate(TEXT("TownBrake"));
    const auto StoppedAt=Ride->GetActorRotation();
    Town.Tick(.4);
    PoseTown();
    Require(Town.Stopped && StoppedAt.Equals(Ride->GetActorRotation(),.01),TEXT("carousel stopped"));
    Operate(Transfer?TEXT("TownModelRight"):TEXT("TownModelLeft"));
    Require(Town.Set,TEXT("model matches lit tower"));
    const auto BeforeRetry=Guard.Feet;
    const bool HadLight=Agent->Carrying();
    TownFall(true);
    ResumeTown();
    const auto Revived=Agent->GetActorLocation();
    double Nearest=MAX_dbl;
    for (FVector P:Area) Nearest=FMath::Min(Nearest,FVector::Dist(P+FVector(0,0,93),Revived));
    UE_LOG(LogTemp,Display,TEXT("TownCheck retry %s distance to walkable span %.2f cm"),*Revived.ToString(),Nearest);
    Require(!Caught() && Town.Stopped && Town.Set && Town.Bridge && Guard.Feet.Equals(BeforeRetry) &&
            Agent->Carrying()==HadLight,TEXT("sentry, lamp and puzzle state preserved"));
    Require(FMath::Abs(Revived.X-6990.)<.1 && Revived.Z>1100 && Nearest<30.,
            TEXT("span checkpoint on walkable glass"));
    Operate(TEXT("TownCrown"));
    Require(Town.Invited,TEXT("audience with king"));
    const FVector Face=FVector(10992,-224,1310)-Agent->GetActorLocation();
    SetControlRotation(Face.Rotation());
    for(int I=0;I<10;++I) TickTown(.1f);
    Require(Town.Scale>1.3 && !Town.Open,TEXT("gaze enlarges king"));
    SetControlRotation((-Face).Rotation());
    for(int I=0;I<80;++I) TickTown(.1f);
    Require(!Caught() && Town.Opening==1. && !Toy(TEXT("TownCurtain"))->GetActorEnableCollision(),TEXT("look away lifts curtain"));
    Area=Floors(TEXT("theatre"));
    const auto* Behind=Area.FindByPredicate(OnStage);
    Require(Behind!=nullptr,TEXT("stage walkable"));
    if (Behind) {
        Agent->SetActorLocation(*Behind+FVector(0,0,93));
        TickTown(.1f);
    }
    Require(Town.Finished && Screen==Page::Play,TEXT("entered theatre"));
    return Valid;
}

bool ADADesk::CheckStage(bool Transfer) {
    auto* World=GetWorld();
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || !RoomTone || RoomTone->IsOneShot() || !Hunter || !Hunter->Ready() ||
        !Company || !CheckLook(World,DAFilm::Slot::Works)) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* Test) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("StageCheck failure: %s"),Test);
        Valid&=Pass;
    };
    for (auto Name:{TEXT("ShowProgram"),TEXT("ShowBook"),TEXT("ShowHouse"),TEXT("ShowLight"),TEXT("ShowBrake"),
                    TEXT("ShowTrap"),TEXT("ShowFlat"),TEXT("ShowCloth"),TEXT("ShowTruck"),TEXT("ShowBeam"),
                    TEXT("ShowWork"),TEXT("ShowLanding"),TEXT("ShowFrontL"),TEXT("ShowFrontR")})
        Require(Prop(Name)!=nullptr,Name);
    for (const auto& Pair:BayClips) Require(IsValid(Pair.Value),*Pair.Key.ToString());
    int Seats=0;
    for(TActorIterator<AActor> It(World);It;++It) {
        if (auto* Instances=It->FindComponentByClass<UInstancedStaticMeshComponent>(); Instances &&
                Instances->GetStaticMesh() && Instances->GetStaticMesh()->GetName()==TEXT("Chair")) Seats+=Instances->GetInstanceCount();
    }
    TArray<USkeletalMeshComponent*> CastMembers;
    Company->GetComponents(CastMembers);
    Require(Seats==400 && StreetDoors.Num()==8,TEXT("twenty rows with eight exit doors"));
    Require(Clappers.Num()==3 && Ballet.Num()==3 && CastMembers.Num()>42,TEXT("live stage and audience"));
    if (!Valid) return false;
    const FVector Start=Agent->GetActorLocation();
    auto Floor=[&](const FVector& At) {
        Agent->SetActorLocation(At);
        auto Found=ReachableFloor(World,Agent,false,true);
        FBox Box(ForceInit);
        for (auto P:Found) Box+=P;
        UE_LOG(LogTemp,Display,TEXT("StageCheck floor count=%d min=%s max=%s"),Found.Num(),*Box.Min.ToString(),*Box.Max.ToString());
        Require(!Found.IsEmpty() && Found.Num()<26000,TEXT("theatre perimeter"));
        return Found;
    };
    auto Area=Floor(Start);
    auto Operate=[&](FName Id) {
        AActor* Target=Prop(Id);
        FVector Stand;
        FRotator Aim;
        bool Pass=Target && CanReach(World,Target,Agent,Area,&Stand,&Aim);
        if (Pass) {
            Agent->SetActorLocation(Stand);
            Agent->Eye->SetWorldRotation(Aim);
            Pass=Agent->Aim()==Target;
            if (Pass) Press(Binding(TEXT("Use")));
            Agent->Eye->SetWorldRotation(Aim+FRotator(0,162,0));
        }
        Require(Pass,*Id.ToString());
    };
    Require(!CanReach(World,Prop(TEXT("ShowHouse")),Agent,Area) &&
            !CanReach(World,Prop(TEXT("ShowLanding")),Agent,Area),TEXT("no route through solid wall or stage"));
    if (!Transfer) {
        const auto Quiet=Stage;
        Stage.Playing=true; Stage.Show=10.5; Stage.Mark=2;
        PoseStage();
        auto Height=[](USkeletalMeshComponent* Actor) {
            Actor->TickAnimation(0.f,false);
            Actor->RefreshBoneTransforms();
            return Actor->GetBoneLocation(TEXT("mixamorig_Head_06")).Z;
        };
        const double First=Height(Ballet[0].Get()),Second=Height(Ballet[1].Get()),Late=Height(Ballet[2].Get());
        UE_LOG(LogTemp,Display,TEXT("StageCheck head heights %.1f %.1f %.1f"),First,Second,Late);
        Require(FMath::Abs(First-Second)<1. && Late-First>12.,TEXT("visible late bow"));
        for (int Side:{-1,1}) {
            auto* Pole=Prop(Side<0?TEXT("ShowGhostL"):TEXT("ShowGhostR"));
            Require(Pole && FMath::Abs(Pole->GetActorLocation().X-DAStage::Audience::LampX)<1. &&
                FMath::Abs(Pole->GetActorLocation().Y-Side*DAStage::Audience::LampY)<1.,TEXT("ghost light alignment"));
            const FVector Edge(1168.,Side*889.,2.);
            FPrey Guest{Edge,Edge+FVector(0,0,98)};
            Hunter->Portrait(Edge+FVector(402,0,0),FRotator(0,180,0));
            Require(Hunter->Sees(Guest),TEXT("exposed aisle is visible"));
            Guest.Seated=true;
            Require(!Hunter->Sees(Guest),TEXT("audience hides the still visitor"));
            Guest.Lamp=true;
            Require(Hunter->Sees(Guest),TEXT("torch breaks the pose"));
            Guest.Lamp=false;
            Hunter->Portrait(Edge+FVector(183,0,0),FRotator(0,180,0));
            Require(Hunter->Sees(Guest),TEXT("understudy recognises impostor close up"));
        }
        TSet<FName> Coats;
        for (auto* Person:CastMembers) {
            if (!Person || Person->GetNumMaterials()!=6) continue;
            auto* Garment=Person->GetMaterial(4);
            if (Garment && Garment->GetName().StartsWith(TEXT("M_Footlights"))) Coats.Add(Garment->GetFName());
            auto* Mask=Person->GetMaterial(3);
            Require(Mask && Mask->GetFName()==TEXT("M_FootlightsShell"),TEXT("spectator mask finish"));
            Require(Person->IsMaterialSectionShown(4,0) && Person->IsMaterialSectionShown(3,0) &&
                    !Person->IsMaterialSectionShown(5,0) && !Person->IsMaterialSectionShown(2,0),
                    TEXT("spectator costume, face and equipment"));
        }
        Require(Coats.Num()==3,TEXT("three audience fabrics"));
        UE_LOG(LogTemp,Display,TEXT("StageCheck ghost lights both aisles, pose, torch, close sight and %d costumes checked"),Coats.Num());
        Agent->SetActorLocation({1960,-905,93});
        Footstep(true); Footstep(false,true);
        Require(!Hunter->Investigating(),TEXT("applause masks running and landing"));
        Stage.Show=12.1;
        Footstep(true);
        Require(Hunter->Investigating(),TEXT("uncovered footstep draws listener"));
        Stage=Quiet;
        PoseStage();
        Require(Hunter->Exercise(),TEXT("auditorium pursuit"));
    }
    const FVector Post(1500,-900,0);
    Hunter->Portrait(Post,FRotator(0,180,0));
    Stage.Mark=Transfer?0:2;
    Operate(TEXT("ShowProgram"));
    Require(Stage.Read && !Stage.Playing,TEXT("programme"));
    for (int I=0;I<8;++I) {
        Operate(FName(*FString::Printf(TEXT("ShowLeaf%d"),I)));
        Agent->SetActorLocation(Start);
        for (int J=0;J<7;++J) TickStage(.1f);
    }
    for (const auto& Door:StreetDoors) Require(FMath::Abs(Door.Angle)>94,TEXT("door completes with camera turned"));
    Area=Floor(Start);
    for (int S:{-1,1}) for (int I=0;I<4;++I) {
        const FVector Test(350+580*I,1240*S,0);
        Require(Area.ContainsByPredicate([&](const FVector& P){return FVector::Dist(P,Test)<36;}),TEXT("side aisle reachable"));
    }
    if (!Transfer) for (int S:{-1,1}) {
        auto* Move=Agent->GetCharacterMovement();
        Move->StopMovementImmediately();
        Agent->SetActorLocation({2370.,916.*S,93.});
        Move->SetMovementMode(MOVE_Walking);
        Move->MaxWalkSpeed=298;
        for (int J=0;J<164 && Agent->GetActorLocation().X<2950;++J) {
            Agent->AddMovementInput(FVector::ForwardVector,1.,true);
            Move->TickComponent(1.f/60,LEVELTICK_All,&Move->PrimaryComponentTick);
        }
        Move->StopMovementImmediately();
        const FVector End=Agent->GetActorLocation();
        UE_LOG(LogTemp,Display,TEXT("StageCheck stair %d ends at %s"),S,*End.ToString());
        Require(End.X>2945 && End.Z>226 && End.Z<240 && Move->IsMovingOnGround(),TEXT("climb footlights"));
    }
    Operate(TEXT("ShowHouse"));
    Require(Stage.Playing && Stage.Clapping() && !Hunter->IsHidden(),TEXT("curtain call"));
    if (!Transfer) {
        Agent->SetActorLocation({380,0,93});
        for (int J=0;J<26;++J) TickStage(.1f);
        Require(!Caught() && Prop(TEXT("ShowFrontL"))->GetActorLocation().Z>805,TEXT("curtain travels"));
        Require(Stage.Bow(0)==Stage.Bow(1) && FMath::Abs(Stage.Bow(2)-Stage.Bow(1))>.6,TEXT("late bow"));
        if (Stage.Beam()==Stage.Mark) Stage.LightTime=0.;
        Operate(TEXT("ShowLight"));
        Require(Stage.Alert>0 && !Stage.Held,TEXT("early cue calls understudy"));
    }
    for (int I=0;I<92 && (Stage.Freeze>0 || Stage.Beam()!=Stage.Mark);++I) Stage.Tick(.1);
    PoseStage();
    if (Transfer) {
        Agent->SetActorLocation({2065,0,93});
        Agent->Eye->SetWorldRotation(FRotator(5,-18,0));
        Require(AtFollowSpot(),TEXT("follow spot operator can watch the stage"));
        Press(Binding(TEXT("Use")));
        Agent->Eye->SetWorldRotation(FRotator(0,180,0));
        Require(!AtFollowSpot(),TEXT("released operator"));
    } else Operate(TEXT("ShowLight"));
    auto* Spot=Prop(TEXT("ShowBeam"));
    const FVector Focus(3100,370*(Stage.Mark-1),239);
    Require(Stage.Held && FVector::DotProduct(Spot->GetActorForwardVector(),
            (Focus-Spot->GetActorLocation()).GetSafeNormal())>.999,TEXT("lock the real follow spot"));
    if (!Transfer) {
        const FVector Freeze=Focus-FVector(0,0,99);
        Hunter->Portrait(Freeze,FRotator(0,180,0));
        Agent->SetActorLocation({3000.,Focus.Y,233.});
        for(int J=0;J<10;++J) TickStage(.05f);
        Require(!Caught() && Hunter->GetActorLocation().Equals(Freeze,.1),TEXT("frozen on mark"));
        Hunter->Portrait({1470,892,0},FRotator(0,0,0));
        Agent->SetActorLocation({1540,892,93});
        for (int I=0;I<12 && !Caught();++I) TickStage(.05f);
        Require(Caught(),TEXT("contact off mark"));
        ResetShow();
        Require(!Caught() && Stage.Held && Stage.Playing,TEXT("retry preserves cue"));
    }
    Operate(TEXT("ShowBrake"));
    Require(Stage.Released && !StageCovered(),TEXT("unshaded plate"));
    Agent->SetActorLocation({3330,521,233});
    for(int I=0;I<10;++I) TickStage(.05f);
    Require(Stage.Travel==0,TEXT("wagon waits for player"));
    Agent->SetActorLocation({3670,-763,233});
    for(int I=0;I<80 && Stage.Travel<1.;++I) TickStage(.1f);
    Require(!Caught() && Stage.Travel==1. && StageCovered(),TEXT("scenery occludes work light"));
    if (!StageCovered()) {
        FHitResult Hit;
        World->LineTraceSingleByChannel(Hit,{2780,380,730},{3620,0,144},ECC_Visibility,FCollisionQueryParams(NAME_None,false,Agent));
        UE_LOG(LogTemp,Error,TEXT("StageCheck shadow blocker %s point=%s"),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
    }
    Area=Floor(Start);
    Operate(TEXT("ShowTrap"));
    Require(Stage.Open && Company->IsHidden() && Hunter->IsHidden(),TEXT("cast vanishes"));
    if (!Stage.Open) return false;
    Agent->SetActorLocation({3620,0,233});
    auto* Movement=Agent->GetCharacterMovement();
    Movement->StopMovementImmediately();
    Movement->SetMovementMode(MOVE_Walking);
    for (int I=0;I<143;++I) {
        TickStage(1.f/60);
        Movement->TickComponent(1.f/60,LEVELTICK_All,&Movement->PrimaryComponentTick);
    }
    const FVector Low=Agent->GetActorLocation();
    Require(Stage.Hatch==1. && Low.Z<-110 && Low.Z>-132 && Movement->IsMovingOnGround(),TEXT("continuous lift descent"));
    UE_LOG(LogTemp,Display,TEXT("StageCheck lift ends at %s seats=%d performers=%d"),*Low.ToString(),Seats,CastMembers.Num());
    Area=Floor(Low);
    Require(!CanReach(World,Prop(TEXT("ShowLight")),Agent,Area),TEXT("separate service passage"));
    Operate(TEXT("ShowLanding"));
    Require(Stage.Finished && Screen==Page::Play,TEXT("hotel landing"));
    return Valid;
}

#include "HotelCheck.inl"
#include "TideCheck.inl"
#include "WardCheck.inl"
#include "CityCheck.inl"
#include "CulvertCheck.inl"
#include "UtilityCheck.inl"
#include "OfficeCheck.inl"
#include "AirportCheck.inl"
#include "DesertCheck.inl"
#include "SummitCheck.inl"
#include "AerieCheck.inl"
#include "CourtCheck.inl"
#include "StrandTrial.h"
#include "StrandCheck.inl"
#include "BeaconCheck.inl"
#include "DiveCheck.inl"
#include "KarstCheck.inl"
#include "CanopyCheck.inl"
#include "ThermalCheck.inl"
#include "BathCheck.inl"
#include "ArchiveCheck.inl"
#include "EchoCheck.inl"

void ADADesk::CheckStation() {
    UWorld* World=GetWorld();
    const FString Map=UGameplayStatics::GetCurrentLevelName(this);
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (Map.StartsWith(TEXT("Review"))) {
        using DAFilm::Slot;
        const auto SlotId=Map==TEXT("ReviewBath") ? Slot::Bath : Map==TEXT("ReviewCave") ? Slot::Cave : Slot::Night;
        auto* Start=UGameplayStatics::GetActorOfClass(World,APlayerStart::StaticClass());
        bool Valid=Agent && Start && CheckLook(World,SlotId);
        if (Valid) {
            const FVector From=Agent->Eye->GetComponentLocation();
            FHitResult Hit;
            const bool Obstructed=World->LineTraceSingleByChannel(Hit,From,From+GetControlRotation().Vector()*600.,
                ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
            Valid=FVector::Dist(Start->GetActorLocation(),Agent->GetActorLocation())<16 &&
                  !Obstructed && Agent->Lit()==(SlotId==Slot::Cave);
            UE_LOG(LogTemp,Display,TEXT("FilmCheck eye=%s start=%s blocked=%d by=%s dist=%.1f"),
                *From.ToString(),*Start->GetActorLocation().ToString(),int(Obstructed),*GetNameSafe(Hit.GetActor()),Hit.Distance);
        }
        UE_LOG(LogTemp,Display,TEXT("StationCheck %s %s"),*Map,Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InEcho) {
        const bool Valid=CheckEcho(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L006 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InArchive) {
        const bool Valid=CheckArchive(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L115 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InBath) {
        const bool Valid=CheckBath(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L037 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InSpring) {
        const bool Valid=CheckThermal(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L027 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InGrove) {
        const bool Valid=CheckGrove(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L023 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InKarst) {
        const bool Valid=CheckKarst(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L008 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InDive) {
        const bool Valid=CheckDive(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L007 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InBeacon) {
        const bool Valid=CheckBeacon(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L097 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InStrand) {
        const bool Valid=CheckStrand(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L048 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InCourt) {
        const bool Valid=CheckCourt(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L188 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InAerie) {
        const bool Valid=CheckAerie(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L063 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InSummit) {
        const bool Valid=CheckSummit(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L093 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InDesert) {
        const bool Valid=CheckDesert(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L046 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InAirport) {
        const bool Valid=CheckAirport(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L036 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InOffice) {
        const bool Valid=CheckOffice(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L004 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InUtility) {
        const bool Valid=CheckUtility(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L002 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InDrain) {
        const bool Valid=CheckDrain(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L034 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InCity) {
        const bool Valid=CheckCity(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L011 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InWard) {
        const bool Valid=CheckWard(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L109 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InTide) {
        const bool Valid=CheckTide(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L054 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InHotel) {
        const bool Valid=CheckHotel(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L005 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InStage) {
        const bool Valid=CheckStage(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L074 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InTown) {
        const bool Valid=CheckTown(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L094 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InFarm) {
        const bool Valid=CheckFarm(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L010 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InStreet) {
        const bool Valid=CheckStreet(false);
        UE_LOG(LogTemp,Display,TEXT("StationCheck L009 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (Motorway) {
        const bool Valid=CheckRoad();
        UE_LOG(LogTemp,Display,TEXT("StationCheck L069 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InPower) {
        const auto Area=ReachableFloor(World,Agent);
        bool Valid=Agent && RoomTone && CheckLook(World,DAFilm::Slot::Works) && !Area.IsEmpty() &&
            Panel && Valve.IsValid() && LeftPulse.IsValid() && RightPulse.IsValid() &&
            BridgeLights.Num()==9 && WaterLights.Num()==2 && TunnelLights.Num()==2 && BayClips.Num()==5;
        for (const auto& Pair:BayClips) Valid&=IsValid(Pair.Value);
        UE_LOG(LogTemp,Display,TEXT("PowerCheck devices=%d floor=%d bridge=%d"),int(Valid),Area.Num(),BridgeLights.Num());
        Valid=Hunter && Hunter->Exercise() && Valid;
        Valid&=BoxCover.IsValid() && Manometer.IsValid() && CraneSpan.IsValid() &&
               SyncLens[0].IsValid() && SyncLens[1].IsValid();
        Valid&=ExhaustGrates.IsValid() && ExhaustGrates->GetInstanceCount()==9 &&
               ExhaustLenses.IsValid() && ExhaustLenses->GetInstanceCount()==6 && ExhaustLight.IsValid();
        for(auto& Volume:Vapour)Valid&=Volume.IsValid() && !Volume->IsVisible();
        for(int I=0;I<3;++I)
            Valid&=Cutout[I].IsValid() && HotJacket[I].IsValid() && FaultGlow[I].IsValid() && BankPilot[I].IsValid();
        auto Duct=[&](float Half) {
            return !World->SweepTestByChannel(FVector(2380,3074,Half+3),FVector(3180,3074,Half+3),
                FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(33,Half),FCollisionQueryParams(NAME_None,false,Agent));
        };
        UE_LOG(LogTemp,Display,TEXT("PowerCheck crouch=%d standing=%d"),int(Duct(50)),int(Duct(90)));
        Valid&=Duct(50) && !Duct(90);
        TMap<FName,AActor*> Devices;
        for (const TCHAR* Tag:{TEXT("Torch"),TEXT("Diesel"),TEXT("Selector"),TEXT("PhaseDial"),TEXT("Purge"),TEXT("Tie"),TEXT("Road"),
                               TEXT("BranchOne"),TEXT("BranchTwo"),TEXT("BranchThree"),TEXT("CraneWest"),TEXT("CraneEast")}) {
            TArray<AActor*> Found;
            UGameplayStatics::GetAllActorsWithTag(World,Tag,Found);
            if (Found.Num()==1) Devices.Add(Tag,Found[0]);
            FVector Stand=FVector::ZeroVector;
            const bool Reach=Found.Num()==1 && CanReach(World,Found[0],Agent,Area,&Stand);
            UE_LOG(LogTemp,Display,TEXT("PowerCheck %s count=%d reach=%d at %s"),Tag,Found.Num(),int(Reach),*Stand.ToString());
            Valid&=Reach!=(FString(Tag)==TEXT("Road"));
            if (FString(Tag)==TEXT("PhaseDial")) Valid&=Stand.Z>390;
        }
        if (Devices.Num()==12 && Panel && Agent && Valve.IsValid() && CraneSpan.IsValid() &&
            Manometer.IsValid() && BoxCover.IsValid()) {
            const auto Low=ReachableFloor(World,Agent,true);
            const bool AtValve=CanReach(World,Valve.Get(),Agent,Low);
            const bool AtBreaker=CanReach(World,Devices.FindRef(TEXT("Tie")),Agent,Low);
            FVector LowAim=FVector::ZeroVector;
            const bool Below=CanReach(World,Devices.FindRef(TEXT("PhaseDial")),Agent,Low,&LowAim);
            const bool Pedal=Low.ContainsByPredicate([](const FVector& Site) {
                return FMath::Abs(Site.X-DAPower::TreadX)<30 && FMath::Abs(Site.Y-DAPower::TreadY)<30 && Site.Z<5;
            });
            const bool DuctRoute=AtValve && AtBreaker && Pedal && !Below;
            UE_LOG(LogTemp,Display,TEXT("PowerCheck lower path=%d samples=%d purge=%d breaker=%d reachUp=%d from %s"),
                int(DuctRoute),Low.Num(),int(AtValve),int(AtBreaker),int(Below),*LowAim.ToString());
            Valid&=DuctRoute;
            const FVector Origin=Agent->GetActorLocation();
            auto Act=[&](FName Tag) {
                auto* Fixture=Devices.FindRef(Tag);
                FVector Stand;
                FRotator Aim;
                const auto& Accessible=Power.Source==DAPower::Feed::Fan?Low:Area;
                if (!CanReach(World,Fixture,Agent,Accessible,&Stand,&Aim)) {Valid=false;return;}
                Agent->SetActorLocation(Stand);
                Agent->Eye->SetWorldRotation(Aim);
                UE_LOG(LogTemp,Display,TEXT("PowerCheck press %s aim=%d at %s %s"),*Tag.ToString(),int(Agent->Aim()==Fixture),
                       *Stand.ToString(),*Aim.ToString());
                Valid&=Agent->Aim()==Fixture;
                Press(Binding(TEXT("Use")));
                Agent->Eye->SetWorldRotation(Aim+FRotator(0,135,0));
                Agent->SetActorLocation(Origin);
            };
            const FName Leads[]={TEXT("BranchOne"),TEXT("BranchTwo"),TEXT("BranchThree")};
            for(int Hot=0;Hot<3;++Hot) {
                Power={};Power.Fault=Hot;UpdatePowerLights();
                Act(TEXT("Diesel"));
                Act(Leads[(Hot+1)%3]);
                TickPower(.35f);
                Valid&=Power.Primed && !Power.Isolated() && Power.Rejected==(Hot+1)%3 &&
                       CutAngle[(Hot+1)%3]<-40;
                Act(Leads[Hot]);Valid&=!Power.Isolated();
                TickPower(1.4f);Act(Leads[Hot]);TickPower(.4f);
                Valid&=Power.Isolated() && Power.Rejected<0 && CutAngle[Hot]<-40 &&
                       CutAngle[(Hot+1)%3]>40;
            }
            UE_LOG(LogTemp,Display,TEXT("PowerCheck three branches including wrong cut and re-arm=%d"),int(Valid));
            Act(TEXT("CraneWest"));
            TickPower(3.2f);
            Valid&=Power.Direction==1 && FMath::Abs(CraneSpan->GetActorLocation().X-2977.5)<.5;
            Act(TEXT("CraneEast"));
            Valid&=Power.Direction==1;
            TickPower(3.3f);
            Valid&=Power.Direction==0 && FMath::Abs(CraneSpan->GetActorLocation().X-4385.)<.5;
            Act(TEXT("CraneEast"));TickPower(6.5f);
            Valid&=Power.Direction==0 && FMath::Abs(CraneSpan->GetActorLocation().X-1570.)<.5;
            UE_LOG(LogTemp,Display,TEXT("PowerCheck crane round trip=%d"),int(Valid));
            Power={};Act(TEXT("Diesel"));Act(Leads[Power.Fault]);
            Act(TEXT("PhaseDial"));
            TickPower(.6f);
            Valid&=Power.Unlatched && !Power.Matched && BoxCover->GetActorRotation().Yaw>106;
            Act(TEXT("PhaseDial"));Valid&=!Power.Ready();
            TickPower(.5f);Act(TEXT("PhaseDial"));
            Valid&=Power.Matched && Power.Ready();
            UE_LOG(LogTemp,Display,TEXT("PowerCheck cover and contacts=%d"),int(Valid));
            const auto Needle=Manometer->GetActorLocation();
            const FRotator Closed=Valve->GetActorRotation();
            Power={};
            Act(TEXT("Diesel"));Act(Leads[Power.Fault]);Act(TEXT("Selector"));Act(TEXT("Purge"));
            SetControlRotation(FRotator(0,-82,0));
            TickPower(1);
            Valid&=!Power.Ready() && !Manometer->GetActorLocation().Equals(Needle,1.);
            Act(TEXT("Tie"));Valid&=!Power.Connected;
            TickPower(12.f);
            Valid&=!Power.Ready() && Power.Valve==DAPower::BackPressure && ExhaustSignal==2;
            const auto Jet=FVector(DAPower::TreadX,DAPower::JetY,0);
            const auto Tread=FVector(DAPower::TreadX,DAPower::TreadY,93);
            const FVector NearSide=Jet-FVector(302.,0.,0.);
            FPrey Across{Jet+FVector(285.,0,0),Jet+FVector(285.,0,159)};
            Across.Look=(NearSide+FVector(50,0,52)-Across.Eyes).GetSafeNormal();
            Hunter->Portrait(NearSide,FRotator::ZeroRotator);
            const bool Clear=Hunter->Sees(Across);
            Agent->SetActorLocation(Tread);
            Agent->GetCharacterMovement()->SetMovementMode(MOVE_Falling);
            TickPower(.3f);
            Valid&=!Power.Weighted && Power.Valve==DAPower::BackPressure;
            Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
            TickPower(.49f);
            const bool Masked=Power.Weighted && Power.Steam>.96f && !Hunter->Sees(Across) && !Hunter->CanFlash(Across) &&
                ExhaustSignal==3 && TreadDepth>2.9f && Vapour[0].IsValid() && Vapour[0]->IsVisible();
            const FPrey Beside{NearSide+FVector(90,0,0),NearSide+FVector(90,0,120)};
            Valid&=Clear && Masked && Hunter->Sees(Beside);
            const auto Kept=Power.Valve;
            Agent->SetActorLocation(Origin);
            TickPower(6.f);
            Valid&=!Power.Weighted && Power.Valve==Kept && Kept>DAPower::BackPressure &&
                TreadDepth==0 && Hunter->Sees(Across);
            Agent->SetActorLocation(Tread);
            TickPower(1.4f);
            Valid&=Power.Ready() && !Power.Matched && !Valve->GetActorRotation().Equals(Closed,1) &&
                ExhaustSignal==4 && Power.Steam>.85f && !Hunter->Sees(Across);
            TickPower(5.f);
            const bool ClearAgain=Hunter->Sees(Across) && Power.Steam==0 && PreviousMistDistance<0 &&
                Vapour[0].IsValid() && !Vapour[0]->IsVisible();
            Valid&=ClearAgain;
            UE_LOG(LogTemp,Display,TEXT("PowerCheck exhaust reach=%d clear=%d masked=%d resumed=%d clearAgain=%d"),
                int(Pedal),int(Clear),int(Masked),int(Power.Ready()),int(ClearAgain));
            Agent->SetActorLocation(Origin);
            UE_LOG(LogTemp,Display,TEXT("PowerCheck pressure drop and needle=%d"),int(Valid));
            Act(TEXT("Tie"));
            for (int I=0;I<30;++I) TickPower(.1f);
            const auto Open=ReachableFloor(World,Agent);
            FVector RoadStand;
            FRotator RoadLook;
            const bool Reached=CanReach(World,Devices.FindRef(TEXT("Road")),Agent,Open,&RoadStand,&RoadLook);
            if(Reached)UE_LOG(LogTemp,Display,TEXT("PowerCheck road at %s %s"),*RoadStand.ToString(),*RoadLook.ToString());
            Valid&=RollingSteel.IsValid() && DoorGasket.IsValid() &&
                FMath::Abs(RollingSteel->GetComponentLocation().Z-365)<.01 &&
                DoorGasket->GetComponentLocation().Equals(RollingSteel->GetComponentLocation(),.01);
            UE_LOG(LogTemp,Display,TEXT("PowerCheck lift=%.1f road=%d"),Panel->GetActorLocation().Z,int(Reached));
            Valid&=Open.Num()>Area.Num() && Reached && Power.Open();
            Use(Devices.FindRef(TEXT("Road")));
            Valid&=Power.Finished;
        } else Valid=false;
        UE_LOG(LogTemp,Display,TEXT("StationCheck L003 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    if (InPark) {
        auto Area=ReachableFloor(World,Agent);
        bool Valid=Agent && CheckLook(World,DAFilm::Slot::Works) && Area.Num()>0 && Area.Num()<155000;
        for (int32 Level=0;Level<6;++Level) {
            int32 Count=0;
            for (const auto& P:Area) if (FMath::Abs(P.Z-Level*300)<10) ++Count;
            UE_LOG(LogTemp,Display,TEXT("ParkCheck floor %d count=%d"),Level+1,Count);
            Valid&=Count>3000;
        }
        for (const TCHAR* Tag:{TEXT("Torch"),TEXT("Donor"),TEXT("JumpPack"),TEXT("Roller"),TEXT("Winch"),
                TEXT("Reverser"),TEXT("Pay"),TEXT("Grid"),TEXT("GroundCall"),TEXT("RelayCall")}) {
            TArray<AActor*> Found;
            UGameplayStatics::GetAllActorsWithTag(World,Tag,Found);
            const bool Reached=Found.Num()==1 && CanReach(World,Found[0],Agent,Area);
            UE_LOG(LogTemp,Display,TEXT("ParkCheck %s reach=%d"),Tag,int(Reached));
            Valid&=Reached!=(FString(Tag)==TEXT("Grid"));
        }
        Valid&=Traffic.Num()==6 && Vacant.Num()==8 && Mains.Num()==28 && BayClips.Num()==5;
        Valid&=PullHandles.Num()==2 && CallLens.IsValid() && LoopLens.IsValid() && CircuitLens.IsValid()
             && BlueLens.IsValid() && AmberLens.IsValid();
        const auto* Rail=Cast<UInstancedStaticMeshComponent>(StripGlass.Get());
        Valid&=BellLights.Num()==2 && RoadLight.IsValid() && RoadLumens>0 && Rail &&
            Rail->GetInstanceCount()==4 && Rail->GetCollisionEnabled()==ECollisionEnabled::NoCollision;
        for (auto& Pair:BayClips) Valid&=IsValid(Pair.Value);
        Valid&=BlueLight.IsValid() && AmberLight.IsValid() && CircuitLight.IsValid() && LoopLight.IsValid();
        auto Rotating=[](AActor* Car) {
            int32 Count=0;
            TInlineComponentArray<UStaticMeshComponent*> Meshes(Car);
            for (auto* Mesh:Meshes) if (Mesh->ComponentHasTag(TEXT("Hub")) &&
                Mesh->GetStaticMesh() && !Mesh->GetRelativeRotation().IsNearlyZero()) ++Count;
            return Count==4;
        };
        if (Agent && Roller.IsValid() && EntryArm.IsValid() && ExitArm.IsValid()) {
            const auto Start=Agent->GetActorLocation();
            TArray<AActor*> Terminals,Grid;
            UGameplayStatics::GetAllActorsWithTag(World,TEXT("Pay"),Terminals);
            UGameplayStatics::GetAllActorsWithTag(World,TEXT("Grid"),Grid);
            for (auto& V:Traffic) {
                const FVector Rest=V.Body->GetActorLocation();
                V.Motion.Detect(0,0,0,true,false);
                for (int I=0;I<140 && V.Motion.Active();++I) TickTraffic(.04f);
                const FVector End=V.Body->GetActorLocation();
                const bool Moves=FMath::Abs(End.X-Rest.X)>2120 && Rotating(V.Body.Get()) && !V.Headlights && V.Lamps[0].IsValid() && V.Lamps[1].IsValid();
                UE_LOG(LogTemp,Display,TEXT("ParkCheck lane %s end=%.1f clear=%d"),*Rest.ToString(),End.X,int(Moves));
                Valid&=Moves;
                V.Body->SetActorLocation(Rest);
                V.Motion={}; V.Motion.X=Rest.X;
            }
            FVector Stand;
            FRotator Aim;
            TArray<AActor*> Buttons;
            UGameplayStatics::GetAllActorsWithTag(World,TEXT("GroundCall"),Buttons);
            if(Buttons.Num()==1 && CanReach(World,Buttons[0],Agent,Area,&Stand,&Aim)) {
                Agent->SetActorLocation(Stand);
                Agent->Eye->SetWorldRotation(Aim);
                const bool Focus=Agent->Aim()==Buttons[0];
                Press(Binding(TEXT("Use")));
                Agent->Eye->SetWorldRotation(Aim+FRotator(0,140,0));
                Agent->SetActorLocation(Start);
                bool Works=Focus && LastCall==1 && UsePark(DAPark::Device::RelayCall)==DAPark::Event::Busy;
                for(int I=0;I<4;++I)TickPark(.08f);
                for(auto& Handle:PullHandles)Works&=Handle.IsValid() && Handle->GetActorRotation().Roll>40.f;
                int Drawn=0;
                for(auto& V:Traffic)if(V.Motion.Lured) {
                    ++Drawn;
                    Works&=V.Body->GetActorLocation().Z<50 && V.Headlights && V.Motion.Mode==DAPark::Phase::Warning;
                    const auto Rest=V.Body->GetActorLocation();
                    for(int I=0;I<70 && V.Motion.Active();++I)TickPark(.08f);
                    Works&=LastCall==2 && V.Motion.X>1250 && !V.Headlights && V.Motion.Time>8.9f;
                    for(int I=0;I<114;++I)TickPark(.08f);
                    Works&=LastCall==0 && !V.Motion.Lured && PullAngle==0 && CallTraffic(Rest);
                    V.Lights(false);
                    V.Body->SetActorLocation(Rest);
                    V.Motion={};V.Motion.X=Rest.X;
                    UpdateCall(0);
                }
                UE_LOG(LogTemp,Display,TEXT("ParkCheck call focus=%d cars=%d interlock=%d"),int(Focus),Drawn,int(Works));
                Valid&=Works && Drawn==1;
            } else Valid=false;
            // Aim once, then turn away before the first simulation step.
            if (CanReach(World,Roller.Get(),Agent,Area,&Stand,&Aim)) {
                Agent->SetActorLocation(Stand);
                Agent->Eye->SetWorldRotation(Aim);
                const bool Focus=Agent->Aim()==Roller.Get();
                Press(Binding(TEXT("Use")));
                Agent->Eye->SetWorldRotation(Aim+FRotator(0,135,0));
                Agent->SetActorLocation(Start);
                bool Lane=true;
                for (int I=0;I<160 && Parking.Running;++I) {
                    TickPark(.08f);
                    const FVector Center=Roller->GetActorLocation()+FVector(0,0,78);
                    const bool Solid=World->OverlapBlockingTestByChannel(Center,FQuat::Identity,ECC_Pawn,
                        FCollisionShape::MakeBox(FVector(232,98,36)),FCollisionQueryParams(NAME_None,false,Roller.Get()));
                    if (Lane && Solid) UE_LOG(LogTemp,Display,TEXT("ParkCheck ramp blocked at %s"),*Center.ToString());
                    Lane&=!Solid;
                }
                UE_LOG(LogTemp,Display,TEXT("ParkCheck single-press focus=%d powered=%d lane=%d end=%s"),int(Focus),
                    int(Parking.Powered),int(Lane),*Roller->GetActorLocation().ToString());
                Valid&=Focus && Parking.Powered && Lane && !Caught() && Rotating(Roller.Get());
            } else Valid=false;
            auto PoweredStrips=[&](float Expected) {
                int Count=0;
                for(auto& Weak:Mains)if(auto* A=Weak.Get(); A && A->ActorHasTag(TEXT("LitStrip"))) {
                    auto* Case=A->FindComponentByClass<UStaticMeshComponent>();
                    auto* Tube=Case?Case->GetMaterial(1):nullptr;
                    float Value=-1.f;
                    if(!Tube || A->IsHidden() || !Case->IsVisible() ||
                       !Tube->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Mains")),Value) || Value!=Expected)return false;
                    ++Count;
                }
                return Count==14;
            };
            if (Terminals.Num()==1 && Grid.Num()==1 && Parking.Powered) {
                Parking.Ticket=true;
                for (bool Entry:{false,true}) {
                    Parking.EntryTicket=Entry;
                    Parking.EntryCircuit=Entry;
                    Parking.Authorized=false;
                    Parking.GateTime=0;
                    EntryArm->SetActorRotation(FRotator::ZeroRotator);
                    ExitArm->SetActorRotation(FRotator::ZeroRotator);
                    Use(Terminals[0]);
                    TickPark(.1f);
                    bool Revealed=LightsOut && Filled && PoweredStrips(0);
                    for (auto& V:Vacant) Revealed&=V.IsValid() && !V->IsHidden() && V->GetActorEnableCollision();
                    for (int I=0;I<50;++I) TickPark(.05f);
                    const auto Open=ReachableFloor(World,Agent);
                    const bool Passage=CanReach(World,Grid[0],Agent,Open);
                    UE_LOG(LogTemp,Display,TEXT("ParkCheck %s reachable=%d filled=%d pitch=%.1f/%.1f"),
                           Entry?TEXT("entry"):TEXT("exit"),int(Passage),int(Revealed),
                           EntryArm->GetActorRotation().Pitch,ExitArm->GetActorRotation().Pitch);
                    Valid&=Passage && Revealed && !LightsOut && Parking.Open() && PoweredStrips(1);
                    Valid&=BlueLight.IsValid() && AmberLight.IsValid() &&
                        BlueLight->IsVisible()==Entry && AmberLight->IsVisible()!=Entry;
                }
                // No ticket on the outward run, wrong circuit on the
                // return. Use the same sedan, including the cooldown.
                for(bool East:{true,false}) {
                    Parking.Authorized=false;
                    Parking.Tripped=false;
                    Parking.GateTime=0;
                    Parking.Ticket=!East;
                    Parking.EntryTicket=true;
                    Parking.EntryCircuit=false;
                    EntryArm->SetActorRotation(FRotator::ZeroRotator);
                    ExitArm->SetActorRotation(FRotator::ZeroRotator);
                    Use(Terminals[0]);
                    for(int I=0;I<100;++I)TickPark(.1f);
                    bool Held=Parking.NeedsCar() && LastStrip==1 && LastBellGlow==3 && !LightsOut &&
                        !Parking.Open() && RoadLight.IsValid() && RoadLight->Intensity>RoadLumens &&
                        UsePark(DAPark::Device::Pay)==DAPark::Event::NeedCar;
                    const auto Pull=UsePark(East?DAPark::Device::GroundCall:DAPark::Device::RelayCall);
                    Held&=Pull==(East?DAPark::Event::CallEast:DAPark::Event::CallWest);
                    bool First=false;
                    for(int I=0;I<360 && !Parking.Open();++I) {
                        TickPark(1.f/60.f);
                        First|=LastStrip==2 && !Parking.Authorized && !Parking.Lift();
                    }
                    const bool Cleared=Parking.Open() && LastStrip==3 && Parking.EntryCircuit==East &&
                        FMath::Abs((East?EntryArm:ExitArm)->GetActorRotation().Pitch)>80. &&
                        !LightsOut && !Caught() && LastCall==2;
                    UE_LOG(LogTemp,Display,TEXT("ParkCheck axle east=%d held=%d first=%d released=%d"),
                        int(East),int(Held),int(First),int(Cleared));
                    Valid&=Held && First && Cleared;
                }
                for(const TCHAR* Role:{TEXT("Winch"),TEXT("Pay"),TEXT("GroundCall"),TEXT("Grid")}) {
                    TArray<AActor*> Choices;
                    UGameplayStatics::GetAllActorsWithTag(World,Role,Choices);
                    if(Choices.Num()==1 && CrewReachPoint(Choices[0],Agent,Stand,Aim))
                        UE_LOG(LogTemp,Display,TEXT("ParkCheck pose %s %.1f %.1f %.1f %.3f %.3f"),Role,
                            Stand.X,Stand.Y,Stand.Z,Aim.Pitch,Aim.Yaw);
                }
                Use(Grid[0]);
                Valid&=Parking.Finished;
                // Test the real sensor, lamps and a swept interception. First
                // dodge into an adjacent bay, then remain in the return lane.
                auto* Trial=Traffic.FindByPredicate([](const auto& V) {
                    return V.Body.IsValid() && FMath::Abs(V.Body->GetActorLocation().Z-1200)<10;
                });
                if (Trial && Trial->Lamps[0].IsValid()) {
                    const float Y=Trial->Body->GetActorLocation().Y;
                    Agent->SetActorLocation(FVector(0,Y,1293));
                    TickTraffic(.02f);
                    const bool Warn=Trial->Headlights && Trial->Lamps[0]->IsVisible() && Hunted();
                    Agent->SetActorLocation(FVector(0,Y+220,1293));
                    for (int I=0;I<90;++I) TickTraffic(.1f);
                    const bool Safe=!Caught() && Trial->Body->GetActorLocation().X>1000 && !Trial->Headlights;
                    Agent->SetActorLocation(FVector(0,Y,1293));
                    for (int I=0;I<16 && !Caught();++I) TickTraffic(.30f);
                    const double Bumper=Trial->Body->GetActorLocation().X;
                    UE_LOG(LogTemp,Display,TEXT("ParkCheck warn=%d dodge=%d impact=%d stop=%.1f"),
                           int(Warn),int(Safe),int(Caught()),Bumper);
                    Valid&=Warn && Safe && Caught() && Bumper>266 && Bumper<295;
                } else Valid=false;
            } else Valid=false;
        } else Valid=false;
        UE_LOG(LogTemp,Display,TEXT("StationCheck L035 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
        FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
        return;
    }
    TArray<FName> RequiredTags=InBay?
        TArray<FName>{TEXT("Starter"),TEXT("Diverter"),TEXT("Dispatch"),TEXT("Repair"),TEXT("Catcher"),TEXT("Brake"),TEXT("Exit")}:
        TArray<FName>{TEXT("Call"),TEXT("Breaker"),TEXT("Recorder"),TEXT("East"),TEXT("West"),TEXT("Seam"),TEXT("ShiftPlayer"),TEXT("Gate")};
    bool Valid=Agent && Bell && Relay && Panel && Screen==Page::Play &&
        CheckLook(World,InBay?DAFilm::Slot::Works:DAFilm::Slot::Hall);
    if (InBay) {
        Valid=Valid && Carriage.Num()==12 && Refuges.Num()==5 && Mains.Num()==36 && BayClips.Num()==5;
        Valid=Valid && BayCurtain.IsValid() && BayPawl.IsValid() && BaySignal.IsValid();
        auto CheckPower=[&](bool Dark) {
            int Tubes=0,Lamps=0;
            for(auto& Weak:Mains)if(auto* A=Weak.Get()) {
                if(auto* Bulb=Cast<ALight>(A)) {
                    if(Bulb->GetLightComponent()->IsVisible()==Dark)return false;
                    ++Lamps;
                } else if(A->ActorHasTag(TEXT("GuardLight"))) {
                    auto* Fixture=A->FindComponentByClass<UStaticMeshComponent>();
                    float Ballast=-1.f;
                    if(!Fixture || !Fixture->GetMaterial(0) || A->IsHidden() ||
                       !Fixture->GetMaterial(0)->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Ballast")),Ballast) ||
                       Ballast!=(Dark?0.f:1.f))return false;
                    ++Tubes;
                }
            }
            return Tubes==12 && Lamps==24;
        };
        Bay.Powered=true;Bay.Clock=DABay::State::DarkAt;
        RenderBay(0,false);
        Valid=Valid && CheckPower(true);
        Bay={};
        RenderBay(0,false);
        Valid=Valid && CheckPower(false);
        UE_LOG(LogTemp,Display,TEXT("GantryCheck fittings=%d carriage=%d"),int(Valid),Carriage.Num());
        for (const auto& Pair:BayClips) Valid=Valid && IsValid(Pair.Value);
        Valid=Valid && InAmber({850,2100,90}) && InAmber({1900,890,90}) && !InAmber({2150,2510,90});
    } else if(Map==TEXT("L000")) {
        AActor* Entry=ExchangeStations.FindRef(TEXT("Call")).Get();
        bool Routed=Entry && Hunter && Hunter->Ready() && BankLights.Num()==4 && BankGlass &&
            ExchangeStations.Num()==5 && DeckMeter && LineMeter && ReceiverRange && SpeakerRange;
        if(Routed && Agent) {
            // The inside wall at (4,12) hides the runner on the way to the
            // first telephone. Across (4,12) due east there is no such turn.
            const FTransform Person=Agent->GetActorTransform(),Wire=Hunter->GetActorTransform();
            const FVector Eye(1200,2640,156),Hidden(720,2940,156);
            const int32 Id=FindCornerLamp(Eye,Hidden);
            bool Corner=HallLamps.Num()==31 && HallLamps.IsValidIndex(Id) &&
                FindCornerLamp(Eye,FVector(720,2640,156))==INDEX_NONE &&
                FindCornerLamp({720,2880,156},{1200,2880,156})==INDEX_NONE &&
                FindCornerLamp(Eye,FVector(240,2940,156))==INDEX_NONE;
            for(const auto& Light:HallLamps)Corner&=Light.Direct.IsValid() && Light.Spill.IsValid() && Light.Glass.IsValid();
            if(Corner) {
                Agent->SetActorLocation({1200,2640,92},false,nullptr,ETeleportType::TeleportPhysics);
                Hunter->Portrait({720,2940,0},FRotator::ZeroRotator);
                const bool WasQuiet=Line.Quiet;
                Line.Quiet=true;
                ApplyExchangePower();
                TickCornerLight(.016f);
                TickCornerLight(.18f);
                const auto& Light=HallLamps[Id];
                float GlowFraction=0.f;
                Corner&=DippingLamp==Id && Light.Glass->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Mains")),GlowFraction) &&
                    FMath::IsNearlyEqual(GlowFraction,.28f,.001f) &&
                    FMath::IsNearlyEqual(Light.Direct->Intensity,Light.DirectLumens*GlowFraction,.01f) &&
                    FMath::IsNearlyEqual(Light.Spill->Intensity,Light.SpillLumens*GlowFraction,.01f);
                for(const auto& Other:HallLamps)if(&Other!=&Light)Corner&=Other.Direct->Intensity==Other.DirectLumens;
                for(const auto& Bank:BankLights)Corner&=Bank.IsValid() && !Bank->IsVisible();
                for(int I=0;I<65;++I)TickCornerLight(.1f);
                Corner&=!DipArmed && DippingLamp==INDEX_NONE && Light.Direct->Intensity==Light.DirectLumens &&
                    Light.Spill->Intensity==Light.SpillLumens &&
                    Light.Glass->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Mains")),GlowFraction) && GlowFraction==1.f;
                Hunter->Portrait({240,720,0},FRotator::ZeroRotator);
                TickCornerLight(.1f);
                Corner&=DipArmed;
                Line.Quiet=WasQuiet;
                ApplyExchangePower();
                ClearCornerLight();
                Agent->SetActorTransform(Person,false,nullptr,ETeleportType::TeleportPhysics);
                Hunter->Portrait(Wire.GetLocation(),Wire.Rotator());
            }
            UE_LOG(LogTemp,Display,TEXT("ExchangeCheck corner lamps=%d selected=%d %s"),HallLamps.Num(),Id,Corner?TEXT("PASS"):TEXT("FAIL"));
            Valid&=Corner;
        }
        if(Routed) {
            const FVector Start=Hunter->GetActorLocation();
            StartExchangeCue(DAPatch::RingCode::ReturnCall);
            Routed=Hunter->Investigating() && Hunter->GetActorLocation().Equals(Start) &&
                DeckMeter->IsVisible() && LineMeter->IsVisible() &&
                FVector::Dist(LineMeter->GetComponentLocation(),Entry->GetActorLocation())<28.;
            const FPrey Unseen{FVector(10000,10000,0),FVector(10000,10000,160)};
            for(int I=0;I<900 && Hunter->Investigating();++I) {
                const auto From=Hunter->GetActorLocation();
                Hunter->Advance(.02f,Unseen);
                Routed&=FVector::Dist(From,Hunter->GetActorLocation())<13.;
            }
            const double Miss=FVector::Dist2D(Hunter->GetActorLocation(),Entry->GetActorLocation());
            StopExchangeCue();
            Routed&=Miss<160. && !Chimes.Count && !DeckMeter->IsVisible() && !LineMeter->IsVisible();
            UE_LOG(LogTemp,Display,TEXT("ExchangeCheck return call walking %.0f cm, miss %.1f cm"),
                FVector::Dist2D(Start,Hunter->GetActorLocation()),Miss);
        }
        Valid=Valid && Routed;
        UE_LOG(LogTemp,Display,TEXT("ExchangeCheck lights and routed callback %s"),Routed?TEXT("PASS"):TEXT("FAIL"));
    }
    Valid=Hunter && Hunter->Exercise() && Valid;
    const TArray<FVector> Closed=ReachableFloor(World,GetPawn());
    Valid=Valid && Closed.Num()>0 && Closed.Num()<100000;
    TArray<AActor*> Drops;
    UGameplayStatics::GetAllActorsWithTag(World,TEXT("Torch"),Drops);
    bool Kit=Agent && Agent->KitReady() && !Agent->Carrying() && !Agent->Lit() && Drops.Num()==1 &&
        CanReach(World,Drops[0],Agent,Closed);
    if (Kit) {
        Press(Binding(TEXT("Switch")));
        Kit=!Agent->Lit();
        Use(Drops[0]);
        Kit=Kit && Agent->Equipped() && !Agent->Lit() && !Drops[0]->GetActorEnableCollision();
        Press(Binding(TEXT("Switch")));
        Kit=Kit && Agent->Lit();
        Press(Binding(TEXT("Equip")));
        Kit=Kit && !Agent->Lit() && !Agent->Equipped();
        Press(Binding(TEXT("Equip")));
        Kit=Kit && Agent->Lit() && Agent->Equipped();
        Press(Binding(TEXT("Switch")));
        Kit=Kit && !Agent->Lit();
    }
    UE_LOG(LogTemp,Display,TEXT("FilmCheck pickupSwitchHolster=%d"),int(Kit));
    Valid=Valid && Kit;
    if(InBay && Kit) {
        const auto Start=Agent->GetActorTransform();
        const auto Camera=Agent->Eye->GetComponentTransform();
        auto Require=[&](bool OK,const TCHAR* What) {
            if(!OK)UE_LOG(LogTemp,Error,TEXT("GantryCheck %s"),What);
            Valid&=OK;
        };
        Bay.Use(DABay::Device::Starter);
        Bay.Use(DABay::Device::Diverter);
        Bay.Use(DABay::Device::Catcher);
        Bay.Use(DABay::Device::Dispatch);
        for(int I=0;I<120;++I)TickBay(.1f);
        Require(Bay.TravelCm==DABay::State::Fork && Bay.Work==DABay::Lamp::Calling &&
            Bay.LastKnock==Bay.TravelCm && !Bay.Docked,TEXT("unattended fork"));
        auto CheckLight=[&]() {
            float Value=0.f;
            return WorkGlass.IsValid() && BayBulb.IsValid() && WorkLumens>0.f && WorkGlass->GetMaterial(0) &&
                WorkGlass->GetMaterial(0)->GetScalarParameterValue(FMaterialParameterInfo(TEXT("Ballast")),Value) &&
                FMath::IsNearlyEqual(Value,Bay.Ballast(),.001f) &&
                FMath::IsNearlyEqual(BayBulb->Intensity,WorkLumens*Value,.01f);
        };
        Require(CheckLight(),TEXT("calling lamp and glass"));
        auto AimAtLamp=[&](FVector Spot) {
            Agent->SetActorLocation(Spot);
            const FVector Eyes=Spot+FVector(0,0,70);
            Agent->Eye->SetWorldLocationAndRotation(Eyes,(FVector(1950,2100,284)-Eyes).Rotation());
        };
        AimAtLamp({1950,2690,93});
        Require(GuideCarriage()==DABay::Guide::None,TEXT("torch switched off"));
        Press(Binding(TEXT("Switch")));
        Require(GuideCarriage()==DABay::Guide::Beam,TEXT("torch lit"));
        Agent->Eye->SetWorldRotation(FRotator::ZeroRotator);
        Require(GuideCarriage()==DABay::Guide::None,TEXT("looked away"));
        AimAtLamp({1410,1260,93});
        Require(GuideCarriage()==DABay::Guide::None,TEXT("wall must block beam"));
        AimAtLamp({1950,2690,93});
        TickBay(.1f);
        Require(Bay.Work==DABay::Lamp::Lit && CheckLight() && Bay.TravelCm>DABay::State::Fork,
            TEXT("beam restart"));
        Press(Binding(TEXT("Switch")));
        Agent->SetActorLocation({1950,2030,93});
        int Steps=0;
        while(Bay.NeedsGuide() && Steps++<750) {
            // The floor path is swept rather than sampled at isolated markers.
            const auto Lead=EscortFloor(Bay.TravelCm+110.f);
            const FVector Dest(Lead.X,Lead.Y,93.);
            FHitResult Hit;
            Agent->SetActorLocation(Dest,true,&Hit);
            if(Hit.bBlockingHit || !InAmber(Agent->GetActorLocation()) ||
               GuideCarriage()==DABay::Guide::None) {
                UE_LOG(LogTemp,Error,TEXT("GantryCheck blocked at %s on %s"),
                    *Dest.ToCompactString(),*GetNameSafe(Hit.GetActor()));
                Valid=false;break;
            }
            TickBay(.025f);
        }
        Require(Bay.Latched && Bay.Work==DABay::Lamp::Free && CheckLight(),TEXT("walking to the catch"));
        // Sweep the automatic return as well. Stop before the final frame
        // so the independent exit test below still starts with a shut door.
        for(int I=0;I<850 && Bay.Latched && Bay.TravelCm<Bay.Dock()-4.f;++I) {
            const auto Lead=EscortFloor(FMath::Min(Bay.Dock(),Bay.TravelCm+110.f));
            FHitResult Hit;
            Agent->SetActorLocation({Lead.X,Lead.Y,93.},true,&Hit);
            if(Hit.bBlockingHit || !UnderCarriage(Agent->GetActorLocation(),Agent)) {
                UE_LOG(LogTemp,Error,TEXT("GantryCheck return at %.1f cm on %s heading to %.1f %.1f hit %s"),
                    Bay.TravelCm,*Agent->GetActorLocation().ToString(),Lead.X,Lead.Y,*GetNameSafe(Hit.GetActor()));
                Valid=false;break;
            }
            TickBay(.025f);
        }
        Require(Bay.TravelCm>=Bay.Dock()-4.f && !Bay.Docked,TEXT("escort along return rail"));
        UE_LOG(LogTemp,Display,TEXT("GantryCheck idle, blocked beam, pickup, relay and %d swept steps, latched=%d"),
            Steps,int(Bay.Latched));
        Agent->SetActorTransform(Start);Agent->Eye->SetWorldTransform(Camera);
        Bay={};RenderBay(1.f,true);
    }
    for (const FName Tag:RequiredTags) {
        TArray<AActor*> Found;
        UGameplayStatics::GetAllActorsWithTag(World,Tag,Found);
        FVector Stand;
        FRotator Face;
        bool Reachable=Found.Num()==1 && CanReach(World,Found[0],GetPawn(),Closed,&Stand,&Face);
        if (Tag==RequiredTags.Last() && Panel && Found.Num()==1) {
            Valid=Valid && !Reachable;
            Panel->SetActorLocation(ClosedPosition+FVector(0,0,365));
            const TArray<FVector> Opened=ReachableFloor(World,GetPawn());
            UE_LOG(LogTemp,Display,TEXT("StationCheck floor closed=%d opened=%d exitBefore=%d"),
                Closed.Num(),Opened.Num(),int(Reachable));
            Reachable=Opened.Num()>Closed.Num() && CanReach(World,Found[0],GetPawn(),Opened,&Stand,&Face);
        }
        if (InBay && Reachable)
            UE_LOG(LogTemp,Display,TEXT("GantryCheck %s floor %.2f %.2f %.2f look %.3f %.3f"),
                *Tag.ToString(),Stand.X,Stand.Y,Stand.Z,Face.Pitch,Face.Yaw);
        UE_LOG(LogTemp,Display,TEXT("StationCheck %s count=%d reach=%d"),*Tag.ToString(),Found.Num(),int(Reachable));
        Valid=Valid && Reachable;
    }
    UE_LOG(LogTemp,Display,TEXT("StationCheck %s %s"),*UGameplayStatics::GetCurrentLevelName(this),Valid?TEXT("PASS"):TEXT("FAIL"));
    FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}
#endif

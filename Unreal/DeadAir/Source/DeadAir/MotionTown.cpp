#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Engine/PostProcessVolume.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using TD=DATown::Device;
using TE=DATown::Event;
const FVector Lookout(8300,0,1900);
const FVector BellStop(8920,813,1180);

FVector FloorAt(UWorld* World,APawn* Agent,FVector At) {
    FHitResult Hit;
    if (World->LineTraceSingleByChannel(Hit,At+FVector(0,0,184),At-FVector(0,0,244),ECC_Visibility,
          FCollisionQueryParams(NAME_None,false,Agent))) return Hit.ImpactPoint;
    return At;
}
}

DATown::Device ADADesk::TownDevice(const AActor* Target) {
    if (!Target) return TD::None;
    if (Target->ActorHasTag(TEXT("TownLens"))) return TD::Tripod;
    if (Target->ActorHasTag(TEXT("TownHide0")) || Target->ActorHasTag(TEXT("TownHide1"))) return TD::Hide;
    static const FName Tags[]={TEXT("TownPrint"),TEXT("TownPiano"),TEXT("TownTripod"),TEXT("TownPrism"),TEXT("TownBell"),
        TEXT("TownBrake"),TEXT("TownModelLeft"),TEXT("TownModelRight"),TEXT("TownCrown"),TEXT("TownCurtain")};
    static_assert(UE_ARRAY_COUNT(Tags)==static_cast<int>(TD::Curtain));
    for (int I=0;I<UE_ARRAY_COUNT(Tags);++I)
        if (Target->ActorHasTag(Tags[I])) return static_cast<TD>(I+1);
    return TD::None;
}

void ADADesk::StartTown() {
    APawn* Agent=GetPawn();
    Town.Right=FMath::RandBool();
    Town.Target=FMath::RandRange(1,3);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Attenuation=Machinery->Attenuation;
    Attenuation.bSpatialize=true;
    Attenuation.AttenuationShapeExtents.X=167;
    Attenuation.FalloffDistance=2370;
    Attenuation.bEnableOcclusion=true;
    Attenuation.OcclusionVolumeAttenuation=.32f;
    Attenuation.OcclusionLowPassFilterFrequency=1530;
    for (auto* Cue:{TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Chain"),TEXT("Catch"),TEXT("Pages"),TEXT("Crank"),
                    TEXT("Snap"),TEXT("Tilt"),TEXT("Crack"),TEXT("Rattle"),TEXT("Stride"),TEXT("Static"),TEXT("SwitchArc")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    BayClips.Add(TEXT("Bell"),Bell);
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->IsA<APostProcessVolume>()) TownPieces.Add(TEXT("TownGrade"),*It);
        if (It->IsA<AExponentialHeightFog>()) TownPieces.Add(TEXT("TownFog"),*It);
        if (It->Tags.IsEmpty()) continue;
        const FName Tag=It->Tags[0];
        const FString Code=Tag.ToString();
        if (Code.StartsWith(TEXT("TownLeaf"))) StreetDoors.Add(FStreetDoor{*It,It->GetActorRotation()});
        if (Tag==TEXT("SpanDetail")) GlassTrim.Add(*It);
        if (!Code.StartsWith(TEXT("Town"))) continue;
        TownPieces.Add(Tag,*It);
        if (Tag==TEXT("TownReflector"))
            if (auto* Mount=It->FindComponentByClass<UStaticMeshComponent>()) Mount->CreateDynamicMaterialInstance(1);
        if (Tag==TEXT("TownSky"))
            if (auto* Dome=It->FindComponentByClass<UStaticMeshComponent>()) SkyTime=Dome->CreateDynamicMaterialInstance(0);
    }
    OrderDoors();
    // Initialise the two graphs while the span is still disconnected.
    // Neither pursuer can fall through the void or jump between islands.
    if (AActor* Pane=Toy(TEXT("TownGlass"))) {
        Pane->SetActorEnableCollision(false);
        Pane->SetActorHiddenInGame(true);
    }
    for (auto Part:GlassTrim) if (Part.IsValid()) {
        Part->SetActorEnableCollision(false);
        Part->SetActorHiddenInGame(true);
    }
    auto Init=[&](FTownPatrol& Figure,FName Tag,double Radius,double Half) {
        if (!Toy(Tag)) return;
        Figure.Feet=Toy(Tag)->GetActorLocation();
        // Passengers display host poses and never build a second nav graph.
        if(!HasAuthority())return;
        Figure.Feet=FloorAt(GetWorld(),Agent,Figure.Feet);
        for (auto& Where:Figure.Loop) Where=FloorAt(GetWorld(),Agent,Where);
        Figure.Ready=Figure.Graph.Build(GetWorld(),Agent,Figure.Feet,Radius,Half);
        UE_LOG(LogTemp,Display,TEXT("Town route %s at %s cells=%d ready=%d"),*Tag.ToString(),
            *Figure.Feet.ToString(),Figure.Graph.Size(),Figure.Ready);
    };
    Doll.Loop={{2200,260,0},{1150,118,0},{1150,-371,0},{2120,-290,0},{3380,-254,12},{4250,251,190},{3630,557,54}};
    Guard.Loop={{9580,615,1180},{9291,338,1180},{9510,49,1180},{10420,55,1180},{10361,744,1180}};
    Guard.Guard=true;
    Init(Doll,TEXT("TownNutcracker"),34,102);
    Init(Guard,TEXT("TownPatrol"),57,54);
    Say(TEXT("Level 94    动画镇    /    喷泉边搁着一张相片。"),6.f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait) {
        auto Frame=[&](FVector Eye,double Pitch,double Yaw) {
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Town.Right=true;
        if (Shot==TEXT("Green")) Frame({42,-144,163},5,2);
        if (Shot==TEXT("Cottage")) Frame({2556,1166,198},-15,-16);
        if (Shot==TEXT("MarketStalls")) Frame({1932,-183,162},-5,-20);
        if (Shot==TEXT("Pianola")) Frame({1663,-957,199},-9,-134);
        if (Shot==TEXT("Belfry") || Shot==TEXT("Dusk")) {
            Town.Clock=Shot==TEXT("Dusk")?181:168;Town.Exposed=true;
            Frame({2245,22,163},9,-1);
        }
        if (Shot==TEXT("Bulb")) {
            Town.Clock=197.;Town.Exposed=Town.Music=Town.Found=true;Town.Fire(true);
            Town.Hold=3.91;
            Doll.Feet={2082,-136,0};Doll.Angle=21;Doll.Distance=78;Doll.Chase=true;
            Frame({2711,-37,167},-5,179);
        }
        if (Shot==TEXT("Wooden")) {
            Town.Clock=196; Doll.Feet={2091,-226,0}; Doll.Angle=165; Doll.Distance=116; Doll.Chase=true;
            Frame({1476,-89,163},1,-12);
        }
        if (Shot==TEXT("Fair") || Shot==TEXT("Throne") || Shot==TEXT("Sentinel")) {
            Town.Exposed=Town.Bridge=true; Town.Clock=174; Town.Gate=1.;
            if (Shot==TEXT("Fair")) Frame({8980,197,1343},7,-26);
            if (Shot==TEXT("Throne")) Frame({10520,-57,1343},4,-9);
            if (Shot==TEXT("Sentinel")) { Guard.Angle=167; Frame({9189,213,1343},-8,-11); }
        }
    }
#endif
    PoseTown();
}

bool ADADesk::TripodShot(ADADesk* Caller,FVector From,FVector Direction) {
    if(!Caller->Aiming || !Toy(TEXT("TownTripod")))return false;
    const FVector Tripod=Toy(TEXT("TownTripod"))->GetActorLocation();
    if(Town.Exposed || FVector::Dist2D(From,Tripod)>=248. || FMath::Abs(From.Z-Tripod.Z)>248.) {
        Caller->Aiming=false;return false;
    }
    const auto E=Town.Use(TD::Tripod,((Lookout-From).GetSafeNormal()|Direction)>.98 && From.X<Tripod.X);
    if(E==TE::Taken)Caller->Aiming=false;
    TownEvent(E,Tripod);
    return true;
}

void ADADesk::UseTown(AActor* Target,ADADesk* Caller) {
    if(!Caller)Caller=this;
    auto* Agent=Cast<ADAOperator>(Caller->GetPawn());
    if (!Agent || Agent->Fallen) return;
    const auto D=TownDevice(Target);
    if (!InCrew() && TripodShot(this,Agent->Eye->GetComponentLocation(),GetControlRotation().Vector()))return;
    auto Tell=[&](const FString& Text,float Duration=3.f){
        if(Caller==this)Say(Text,Duration);
        else Caller->ClientInfo(Text,Duration);
    };
    if (!Target) return;
    if (IsStreetDoor(Target)) {UseStreet(Target,Agent);return;}
    const auto At=Target->GetActorLocation();
    if (D==TD::Hide) {
        if (InCrew()?bool(Agent->Wear&8):Agent->Lit()) {Tell(TEXT("衣柜旁太亮了。先关手电。"));return;}
        if (Town.Night() && TownSight(Doll,Caller)) {Tell(TEXT("它看见你了，换个地方。"));return;}
        Caller->Concealed=true;
        Tell(TEXT("贴着衣柜别动。开灯会暴露位置。"));
        BaySound(TEXT("ShutLatch"),At,.45f);
        return;
    }
    if (D==TD::Tripod && Town.Music) {
        if (Town.Exposed) {
            const TCHAR* Mark=Town.Right?TEXT("底片右边的水塔亮着。"):TEXT("底片左边的水塔亮着。");
            if (Town.Mounted() && Doll.Ready) {
                auto* Lens=Toy(TEXT("TownLens"));
                if (!Lens) return;
                const FVector Bulb=Lens->GetActorLocation()+FVector(0,0,42);
                const FVector Face=Doll.Feet+FVector(0,0,154);
                FCollisionQueryParams Trace(NAME_None,true,Lens);
                Trace.AddIgnoredActor(Toy(TEXT("TownTripod")));
                Trace.AddIgnoredActor(Agent);
                const bool Clear=FVector::DistSquared(Bulb,Face)<=FMath::Square(1420.)
                    && !GetWorld()->LineTraceTestByChannel(Bulb,Face,ECC_Visibility,Trace);
                if (Town.Fire(Clear)==TE::Still) {
                    TownEvent(TE::Still,Bulb);
                    return;
                }
                Tell(FString(Mark)+TEXT("等木偶走到街上再闪。"));
            } else Tell(Mark);
            return;
        }
        Caller->Aiming=true;
        Tell(TEXT("站在相机后，对准城楼再按一次快门。"),6.f);
        return;
    }
    // The sensor is latched to the striking clock until its bell winds down.
    const bool Inspecting=Town.Decoy>0 && FVector::Dist2D(Guard.Feet,BellStop)<132.;
    const auto E=Town.Use(D,false,!Inspecting && TownSight(Guard,Caller));
    if (E==TE::Locked) {
        if (D==TD::Piano) Tell(TEXT("谱架上只有一圈水印。喷泉那儿掉了张照片。"));
        else if (D==TD::Tripod) Tell(TEXT("快门线接到了琴房。"));
        else if (D==TD::Prism) Tell(TEXT("镜面还是黑的，坡下的相机没曝光。"));
        else if (D==TD::Curtain || D==TD::Crown) Tell(TEXT("王座旁的布景台还在响。"));
        else if (D==TD::ModelLeft || D==TD::ModelRight) Tell(TEXT("木马还在转，先去拉刹车。"));
        return;
    }
    TownEvent(E,At);
}

void ADADesk::TownEvent(TE E,FVector At) {
    if(E!=TE::None && E!=TE::Finish)SceneCue(0,uint8(E),At);
    switch(E) {
    case TE::Photo:
        if (auto* Print=Toy(TEXT("TownPrint"))) {Print->SetActorEnableCollision(false);Print->SetActorHiddenInGame(true);}
        BaySound(TEXT("Pages"),At);Say(TEXT("照片背面画着琴键。三个短拍，最后一拍拖得很长。"),6);break;
    case TE::OffBeat: BaySound(TEXT("Catch"),At);Say(TEXT("踏板弹回来了。留意琴上的灯。"));break;
    case TE::Wound: BaySound(TEXT("Crank"),At);Say(TEXT("坡下的相机响了一声。"));break;
    case TE::Cropped: BaySound(TEXT("Snap"),At);Say(TEXT("城楼没拍全。退到三脚架后面，镜头抬高一点。"));break;
    case TE::Taken:
        BaySound(TEXT("Tilt"),At);
        Say(TEXT("拍到了。一座水塔亮了，坡顶的镜子也有了反光。"),6);break;
    case TE::Still:
        BaySound(TEXT("Snap"),At,1.16f);
        Say(TEXT("木偶停住了，快过街！"),2.1f);
        break;
    case TE::Misaligned: BaySound(TEXT("Crank"),At);Say(TEXT("光还没落到桥头。"));break;
    case TE::Reflected: BaySound(TEXT("Chain"),At);Say(TEXT("光照出了玻璃桥。城门在升。"));break;
    case TE::Bait: BaySound(TEXT("Bell"),At);Guard.Repath=0;Say(TEXT("机械犬在找钟声。"));break;
    case TE::Spotted: AlarmTown(At);Say(TEXT("它看见你动手了！门边的钟还能响。"));break;
    case TE::Stop: BaySound(TEXT("Tilt"),At);Say(TEXT("木马停了。布景台松开了，看看两个水塔。"));break;
    case TE::Wrong: BaySound(TEXT("Catch"),At);AlarmTown(At);Say(TEXT("和底片上的位置对不上。"));break;
    case TE::Matched: BaySound(TEXT("Crank"),At);Say(TEXT("王座后面有人拉幕。"));break;
    case TE::Invited: BaySound(TEXT("Rattle"),At);Say(TEXT("你看得越久，它就长得越大。"),5);break;
    case TE::Rise: BaySound(TEXT("Chain"),At);Say(TEXT("幕布升起来了。"));break;
    case TE::Finish: TravelTo(TEXT("/Game/Generated/L074"));break;
    case TE::Dark: if (GetPawn() && GetPawn()->GetActorLocation().X<7000) Say(Town.Mounted()?TEXT("相机还剩一只闪光灯泡。等木偶靠近再按。"):TEXT("音乐停了。别让木偶看见手电。"));break;
    case TE::Dawn: if (GetPawn() && GetPawn()->GetActorLocation().X<7000) Say(TEXT("天亮了。木偶不动了。"));break;
    default:break;
    }
    PoseTown();
}

bool ADADesk::TownSight(const FTownPatrol& Figure,const ADADesk* Reader) const {
    if(!Reader)Reader=this;
    const auto* Agent=Cast<ADAOperator>(Reader->GetPawn());
    if (!Agent || Agent->Fallen || !Figure.Ready || (!Figure.Guard && (!Town.Night() || Reader->Concealed))) return false;
    const bool Bright=InCrew()?bool(Agent->Wear&8):Agent->Lit();
    const FVector From=Figure.Feet+FVector(0,0,Figure.Guard?88:168);
    const FVector To=Agent->GetActorLocation()+FVector(0,0,Agent->bIsCrouched?36:57);
    const FVector Ray=To-From;
    const double Limit=Figure.Guard?1630.:(Bright?3410.:Agent->bIsCrouched?812.:1950.);
    if (Ray.Size()>Limit || FMath::Abs(Ray.Z)>324.) return false;
    const FVector Forward=FRotator(0,Figure.Angle,0).Vector();
    if ((Forward|Ray.GetSafeNormal2D())<.35) return false;
    return !GetWorld()->LineTraceTestByChannel(From,To,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
}

void ADADesk::AlarmTown(FVector Goal) {
    BaySound(TEXT("SwitchArc"),Guard.Feet,1.1f);
    if(!HasAuthority())return;
    Guard.Last=FVector(Goal.X,Goal.Y,Guard.Feet.Z);
    Guard.Chase=true;Guard.Remember=8.;Guard.Survey=0.;Guard.Repath=0;
    Town.Decoy=0;
}

void ADADesk::March(FTownPatrol& Figure,double Dt) {
    const bool IsGuard=Figure.Guard;
    if (!Figure.Ready || !GetPawn()) return;
    if (!IsGuard && !Town.Night()) {
        Figure.Chase=false;Figure.Remember=Figure.Survey=0.;Figure.Repath=0;
        return;
    }
    if (!IsGuard && Town.Hold>0) return;
    const bool Bait=IsGuard && Town.Decoy>0;
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    ADAOperator* Seen=nullptr;
    double Best=DBL_MAX;
    // A decoy locks only the mechanical dog's sensor. Each figure ranks
    // visible survivors separately, favouring its current target by 1.8 m.
    if(!Bait)for(auto* Reader:Players) {
        if(!TownSight(Figure,Reader))continue;
        auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
        const double Score=FVector::Dist2D(Figure.Feet,Who->GetActorLocation())-(Figure.Tracked==Who?180.:0.);
        if(Score<Best){Best=Score;Seen=Who;}
    }
    if (Bait) {
        if (Figure.Chase) Figure.Repath=0;
        Figure.Chase=false;
        Figure.Remember=Figure.Survey=0.;
    } else if (Seen && (!IsGuard || Figure.Chase)) {
        if (!Figure.Chase) {
            BaySound(TEXT("Rattle"),Figure.Feet,1.23f);
            Figure.Repath=0;
        }
        Figure.Chase=true;
        if(Figure.Tracked!=Seen)Figure.Repath=0;
        Figure.Tracked=Seen;
        Figure.Last=Seen->GetActorLocation()-FVector(0,0,Seen->bIsCrouched?56:90);
        Figure.Survey=0.;
        Figure.Remember=9.;
    } else if (Figure.Chase) {
        Figure.Remember-=Dt;
        if (Figure.Remember<=0 || FVector::Dist2D(Figure.Feet,Figure.Last)<73.) {
            Figure.Chase=false;
            Figure.Tracked.Reset();
            Figure.Survey=4.;
        }
    }
    if (Figure.Survey>0) {
        Figure.Survey-=Dt;
        Figure.Angle+=FMath::Cos(Figure.Survey*2.35)*Dt*119.;
        Figure.Repath=0;
        return;
    }
    const FVector Goal=Bait?BellStop:Figure.Chase?Figure.Last:Figure.Loop[Figure.Stop];
    if (FVector::Dist2D(Goal,Figure.Feet)<42. && !Figure.Chase) {
        if (Bait) {Figure.Angle=FMath::FixedTurn(Figure.Angle,0.,Dt*296);return;}
        Figure.Stop=(Figure.Stop+1)%Figure.Loop.Num();
        Figure.Repath=0.;
        return;
    }
    Figure.Repath-=Dt;
    if (Figure.Repath<=0) {
        Figure.Repath=Figure.Chase?.26:1.31;
        Figure.Next=0;
        if (!Figure.Graph.Path(Figure.Feet,Goal,Figure.Points)) {
            if (!Figure.Chase && !Bait) Figure.Stop=(Figure.Stop+1)%Figure.Loop.Num();
            return;
        }
    }
    // Keep navigation continuous. Only the wooden jaw and heel lift are
    // sampled on a twelve-frame stop-motion clock.
    double Travel=Dt*(Figure.Chase?(IsGuard?444.:427.):Bait?367.:IsGuard?129.:168.);
    while (Travel>.00001 && Figure.Next<Figure.Points.Num()) {
        const auto& Next=Figure.Points[Figure.Next];
        FVector Move=Next-Figure.Feet;
        const double Remaining=Move.Size();
        if (Remaining<.2) {++Figure.Next;continue;}
        const double Step=FMath::Min3(Travel,Remaining,14.);
        Figure.Angle=FMath::FixedTurn(Figure.Angle,Move.Rotation().Yaw,Step*2.1);
        FVector Dest=Figure.Feet+Move*(Step/Remaining);
        if (!Figure.Graph.Floor(Dest) || !Figure.Graph.Free(Figure.Feet,Dest)) {
            Figure.Repath=0;
            break;
        }
        Figure.Feet=Dest;
        Figure.Distance+=Step;
        Travel-=Step;
        if (Remaining<=Step+.1) ++Figure.Next;
        if (Figure.Distance>Figure.NextFoot) {
            Figure.NextFoot=Figure.Distance+(IsGuard?78.:101.);
            BaySound(IsGuard?TEXT("Chain"):TEXT("Stride"),Figure.Feet,(Figure.Chase?.94f:.62f)*FieldPrefs.FootVolume);
        }
        if(Figure.Chase)for(auto* Reader:Players) {
            auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
            const auto Here=Who->GetActorLocation();
            if(Reader->Concealed || FVector::Dist2D(Here,Dest)>=(IsGuard?107.:84.) || FMath::Abs(Here.Z-Dest.Z)>=185.)continue;
            if(GetWorld()->LineTraceTestByChannel(Dest+FVector(0,0,102),Here,ECC_Visibility,
                FCollisionQueryParams(NAME_None,true,Who)))continue;
            SnatchAt(Who,Figure.Feet,IsGuard?DAFinal::Jaws:DAFinal::Hands);
            if(InCrew()) {
                Figure.Tracked.Reset();Figure.Chase=false;Figure.Survey=0;Figure.Repath=0;
                Figure.Points.Reset();
            }
            return;
        }
    }
}

void ADADesk::PoseFigures() {
    const FQuat Turn=FRotator(0,Doll.Angle-90.,0).Quaternion();
    const double Beat=FMath::FloorToDouble(Doll.Distance/10.)*(UE_DOUBLE_PI/7.);
    const double Swing=Town.Night()?FMath::Sin(Beat)*(Doll.Chase?.64:.43):0.;
    // Keep the wooden boots against the pavement when the hips turn.
    const double Lift=-15.81-(1.-FMath::Cos(Swing))*61.13;
    const FVector Centre=Doll.Feet+FVector(0,0,Lift);
    if (auto* Head=Toy(TEXT("TownNutcracker"))) Head->SetActorLocationAndRotation(Centre,Turn);
    for (int I=0;I<2;++I) {
        const double Side=I?1.:-1.;
        auto Place=[&](FName Id,double Offset,double Height,double Angle) {
            if (auto* Piece=Toy(Id))
                Piece->SetActorLocationAndRotation(Centre+Turn.RotateVector(FVector(Offset*Side,0,Height)*527.),
                    Turn*FQuat(FVector::ForwardVector,Angle));
        };
        Place(I?TEXT("TownWoodArmL"):TEXT("TownWoodArmR"),.036,.234,-Side*Swing*.76);
        Place(I?TEXT("TownWoodLegL"):TEXT("TownWoodLegR"),.0175,.146,Side*Swing);
    }
    if (auto* Jaw=Toy(TEXT("TownMandible"))) {
        const double Drop=Town.Night()?(Doll.Chase?23.:7.)*(1.+FMath::Sin(Beat))*.5:0.;
        Jaw->SetActorLocationAndRotation(Centre+FVector(0,0,.238*527.),Turn*FRotator(0,0,Drop).Quaternion());
    }
    const FQuat Rotation=FRotator(0,Guard.Angle-90.,0).Quaternion();
    const double Phase=Guard.Distance*UE_DOUBLE_PI/156.;
    const FVector Seat=Guard.Feet+FVector(0,0,1.45*FMath::Cos(2.*Phase)+1.6);
    if (auto* Unit=Toy(TEXT("TownPatrol"))) Unit->SetActorLocationAndRotation(Seat,Rotation);
    if (auto* Sensor=Toy(TEXT("TownScanner"))) Sensor->SetActorLocationAndRotation(Seat+Rotation.RotateVector({0,70.09,84.76}),
        Rotation*FRotator(0,Guard.Chase?0.:12.*FMath::Sin(Town.Time*2.7),-4.).Quaternion());
    static const FName Thighs[]={TEXT("TownFemurFL"),TEXT("TownFemurFR"),TEXT("TownFemurRL"),TEXT("TownFemurRR")};
    static const FName Shins[]={TEXT("TownShinFL"),TEXT("TownShinFR"),TEXT("TownShinRL"),TEXT("TownShinRR")};
    for (int I=0;I<4;++I) {
        const bool Leading=I==0 || I==3;
        const double Stroke=Phase+(Leading?0.:UE_DOUBLE_PI);
        const FVector Pivot=Seat+Rotation.RotateVector(FVector(I%2?-.207:.207,I<2?.305:-.315,.50)*163.);
        const FQuat Upper=Rotation*FQuat(FVector::ForwardVector,.55*FMath::Sin(Stroke));
        const FVector Knee=Pivot+Upper.RotateVector(FVector(0,-.088,-.217)*163.);
        if (auto* Leg=Toy(Thighs[I])) Leg->SetActorLocationAndRotation(Pivot,Upper);
        if (auto* Calf=Toy(Shins[I])) Calf->SetActorLocationAndRotation(Knee,
            Upper*FQuat(FVector::ForwardVector,.43*FMath::Max(0.,FMath::Cos(Stroke))));
    }
}

void ADADesk::PoseTown() {
    const double Sun=Town.Sun();
    auto Lamp=[&](FName Key,double Value) {
        if (auto* Part=Toy(Key))
            if (auto* Bulb=Part->FindComponentByClass<ULightComponent>()) Bulb->SetIntensity(Value);
    };
    if (PreviousSun!=Sun) {
        PreviousSun=Sun;
        if (SkyTime) SkyTime->SetScalarParameterValue(TEXT("Daylight"),Sun);
        if (auto* Light=Toy(TEXT("TownSun"))) {
            if (auto* Source=Light->FindComponentByClass<ULightComponent>()) {
                Source->SetIntensity(.68+26.82*Sun);
                Source->SetLightColor(FMath::Lerp(FLinearColor(.47,.68,1.),FLinearColor(1.,.79,.59),Sun));
            }
        }
        if (auto* Scatter=Toy(TEXT("TownScatter")))
            if (auto* Sky=Scatter->FindComponentByClass<USkyLightComponent>()) Sky->SetIntensity(.085+.397*Sun);
        if (auto* Grade=Cast<APostProcessVolume>(Toy(TEXT("TownGrade")))) {
            auto& S=Grade->Settings;
            S.AmbientCubemapTint=FLinearColor(.058,.082,.125)+FLinearColor(.23,.26,.29)*Sun;
            S.AutoExposureMinBrightness=.82+2.27*Sun;
            S.AutoExposureMaxBrightness=S.AutoExposureMinBrightness+.34;
        }
        if (auto* Fog=Cast<AExponentialHeightFog>(Toy(TEXT("TownFog")))) {
            // The street ends beyond the hall's 48 m fog grid. Keep the
            // entrance visible and let low mist pick up the street lights.
            auto* Mist=Fog->GetComponent();
            Mist->SetFogInscatteringColor(FMath::Lerp(FLinearColor(.088,.135,.23),FLinearColor(.61,.70,.78),Sun));
            Mist->SetFogDensity(.046-.021*Sun);
            Mist->SetFogHeightFalloff(.344f);
            Mist->SetFogMaxOpacity(.66f);
            Mist->SetStartDistance(217.f);
            Mist->SetVolumetricFogDistance(13000.f);
            Mist->SetVolumetricFogScatteringDistribution(.43f);
            Mist->SetVolumetricFogExtinctionScale(1.15f-.26f*Sun);
        }
        auto SetLantern=[&](const TCHAR* Prefix,int I,float Lumens,float Radius,float Glow) {
            if (auto* Part=Toy(FName(*FString::Printf(TEXT("Town%s%d"),Prefix,I))))
                if (auto* Bulb=Part->FindComponentByClass<UPointLightComponent>()) {
                    Bulb->SetSourceRadius(Radius);
                    Bulb->SetSoftSourceRadius(Radius*1.5f);
                    Bulb->SetVolumetricScatteringIntensity(Glow);
                    Bulb->SetIntensity(Lumens);
                }
        };
        constexpr float LaneLights[]={1170,514,910,1330,483,814};
        constexpr float Tower[]={1550,1034,768,1225};
        for (int I=0;I<6;++I) SetLantern(TEXT("Street"),I,LaneLights[I]*(1.-Sun),8.f,1.76f);
        for (int I=0;I<4;++I) SetLantern(TEXT("Battlement"),I,Tower[I]*(1.-Sun)+185.,24.f,.84f);
        if (IsValid(MusicBox)) {
            // Pause the recording during the black frames. At zero volume
            // a culled voice might otherwise disappear until a map reload.
            MusicBox->SetPaused(Sun<=0.);
            if (Sun>0.) MusicBox->SetVolumeMultiplier(.38*Sun);
        }
    }
    // The short flashes are followed by a longer fourth exposure.
    const double Beat=Town.Bar();
    Lamp(TEXT("TownPulse"),Town.Music?94.:Town.LongNote()?614.:Beat<2.1&&FMath::Fmod(Beat,.7)<.21?424.:12.);
    Lamp(TEXT("TownBeaconLeft"),Town.Exposed && !Town.Right?7510:0);
    Lamp(TEXT("TownBeaconRight"),Town.Exposed && Town.Right?7510:0);
    // Only the light at the camera flashes. No white overlay or view kick.
    const double Bulb=Town.Hold>0?FMath::SmoothStep(.0,.48,Town.Hold-(Town.Exposure-.48)):0.;
    Lamp(TEXT("TownFlash"),Town.Mounted()?18.:Bulb*1420.);
    if (auto* Reflector=Toy(TEXT("TownReflector"))) {
        auto* Mount=Reflector->FindComponentByClass<UStaticMeshComponent>();
        if (auto* Glass=Mount?Cast<UMaterialInstanceDynamic>(Mount->GetMaterial(1)):nullptr)
            Glass->SetScalarParameterValue(TEXT("Magnesium"),Town.Mounted()?1.25f:float(Bulb*11.));
    }
    Lamp(TEXT("TownSignal"),Town.Bridge?490:Town.Exposed?195:0);
    Lamp(TEXT("TownFootlights"),Town.Opening*1240);
    if (Town.Bridge!=BridgeShown) {
        BridgeShown=Town.Bridge;
        auto Reveal=[&](AActor* Part){
            if (!Part) return;
            Part->SetActorEnableCollision(BridgeShown);
            Part->SetActorHiddenInGame(!BridgeShown);
        };
        Reveal(Toy(TEXT("TownGlass")));
        for (auto Part:GlassTrim) Reveal(Part.Get());
        for (int I=0;I<12;I+=3) Lamp(FName(*FString::Printf(TEXT("TownBridge%d"),I)),BridgeShown?190:0);
    }
    if (auto* Gate=Toy(TEXT("TownGrille"))) Gate->SetActorLocation({8300,0,1180+607.*FMath::SmoothStep(0.,1.,Town.Gate)});
    if (auto* Prism=Toy(TEXT("TownPrism"))) Prism->SetActorRotation(FRotator(0,90.+(Town.Bearing-Town.Target)*39.,0));
    if (auto* Wheel=Toy(TEXT("TownRide"))) Wheel->SetActorRotation(FRotator(0,-23.+Town.Roundabout,0));
    if (auto* King=Toy(TEXT("TownCrown"))) King->SetActorScale3D(FVector(3.94*Town.Scale));
    if (auto* Cloth=Toy(TEXT("TownCurtain"))) {
        Cloth->SetActorLocation({11380.,65.,1553.+400.*FMath::SmoothStep(0.,1.,Town.Opening)});
        if (Town.Open) Cloth->SetActorEnableCollision(false);
    }
    PoseFigures();
}

void ADADesk::TownFall(bool Castle) {
    if (Caught()) return;
    RetryAt=GetWorld()->GetTimeSeconds()+2.18f;
    BaySound(TEXT("Crack"),GetPawn()->GetActorLocation());
    PlayerCameraManager->StartCameraFade(0.f,1.f,.49f,FLinearColor::Black,true,true);
    Say(Castle?TEXT("别在机械犬眼皮底下动布景。"):TEXT("天黑了，关灯躲进屋。"),2.f);
}

void ADADesk::ResumeTown() {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    // Once the reflection is aligned, return to the top of the span,
    // away from both patrol graphs. Never relocate a pursuer on retry.
    const bool OnSpan=Town.Bridge && Town.Gate>=1.;
    const FVector Mark=OnSpan?FVector(6990,0,1122):FVector(24,17,0);
    const FVector Spawn=FloorAt(GetWorld(),Agent,Mark)+FVector(0,0,93);
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(Spawn,false,nullptr,ETeleportType::TeleportPhysics);
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    SetControlRotation(FRotator(OnSpan?13.:0.,0.,0.));
    Aiming=Concealed=false;
    Town.Decoy=0.;
    if (!OnSpan && Town.Clock>=166) {Town.Clock=138.;Town.ReadPlate(0);}
    if (!Town.Open) {Town.Scale=1.; Town.Invited=false;}
    for (auto* Figure:{&Guard,&Doll}) {
        Figure->Repath=Figure->Survey=Figure->Remember=0.;
        Figure->Chase=false;
        Figure->Points.Reset();
    }
    RetryAt=0;
    PoseTown();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.43f,FLinearColor::Black,true,false);
    Say(OnSpan?TEXT("回到了桥头。城门还开着。"):TEXT("回到了喷泉旁。"),3.f);
}

void ADADesk::TownBeat() {
    if (!Town.Music && Town.Found) {
        const int Beat=FMath::Min(3,int(Town.Bar()/.7));
        if (Beat!=LastBeat && Toy(TEXT("TownPiano")))
            BaySound(Beat==3?TEXT("Crank"):TEXT("Snap"),Toy(TEXT("TownPiano"))->GetActorLocation(),.54f);
        LastBeat=Beat;
    }
}

void ADADesk::TickTown(float Dt) {
    const auto Players=LivingReaders();
    if(Players.IsEmpty() || (!InCrew() && Caught()))return;
    TArray<FVector,TInlineAllocator<4>> Places;
    TArray<ADAOperator*,TInlineAllocator<4>> Watching;
    bool Near=false;
    bool Across=false;
    for(auto* Reader:Players) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Here=Agent->GetActorLocation();
        if(Here.Z< -95 || (Here.X>5490 && Here.Z<266)) {
            if(InCrew()){DieHere(Agent);continue;}
            TownFall(Here.X>7600);Say(TEXT("脚下踩空了。"),2.f);return;
        }
        Places.Add(Here);
        if(Reader->Aiming && (Town.Exposed || !Toy(TEXT("TownTripod")) ||
            FVector::Dist2D(Here,Toy(TEXT("TownTripod"))->GetActorLocation())>=248.)) {
            Reader->Aiming=false;
            if(!Town.Exposed && Reader==this)Feedback.Reset();
        }
        const bool Bright=InCrew()?bool(Agent->Wear&8):Agent->Lit();
        if(Reader->Concealed && (Bright || Agent->GetVelocity().SizeSquared2D()>50. || Agent->GetCharacterMovement()->IsFalling() ||
            (Toy(TEXT("TownHide0")) && Toy(TEXT("TownHide1")) &&
             FVector::Dist2D(Here,Toy(TEXT("TownHide0"))->GetActorLocation())>335. &&
             FVector::Dist2D(Here,Toy(TEXT("TownHide1"))->GetActorLocation())>335.)))
            Reader->Concealed=false;
        const FVector Toward=FVector(10992,-224,1310)-Here;
        if(Toward.Size()<793 && Here.X>10460) {
            Near=true;
            if((Toward.GetSafeNormal()|Reader->GetControlRotation().Vector())>.79)Watching.Add(Agent);
        }
        Across|=Here.X>11413. && Here.Z>1210. && FMath::Abs(Here.Y-65.)<194.;
    }
    if(Places.IsEmpty())return;
    for(auto& Door:StreetDoors)Door.Swing(Dt,Places[0],Doll.Feet,TConstArrayView<FVector>(Places.GetData()+1,Places.Num()-1));
    const auto E=Town.Tick(Dt,Near,!Watching.IsEmpty());
    if (E!=TE::None) TownEvent(E,GetPawn()->GetActorLocation());
    TownBeat();
    if(Town.Scale>2.4 && !Watching.IsEmpty()) {
        if(InCrew()) {
            for(auto* Victim:Watching)DieHere(Victim);
            Town.Scale=1.;
            Announce(TEXT("别盯着王座。一起背过身去。"));
        } else {TownFall(true);Say(TEXT("别盯着王座。"),2.f);}
        return;
    }
    if (Town.Opening==1. && Across) {
        TownEvent(Town.Use(TD::Curtain),Places[0]);return;
    }
    March(Doll,Dt);
    March(Guard,Dt);
    PoseTown();
    if (GetWorld()->GetTimeSeconds()>Until) Feedback.Reset();
}

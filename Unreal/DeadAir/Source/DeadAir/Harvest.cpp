#include "DAStation.h"
#include "Components/CapsuleComponent.h"
#include "Components/AudioComponent.h"
#include "Components/LightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

DAHarvest::Device ADADesk::FarmDevice(const AActor* Target) {
    using D=DAHarvest::Device;
    if (!Target) return D::None;
    if (Target->ActorHasTag(TEXT("FarmDoorR"))) return D::Store;
    if (Target->ActorHasTag(TEXT("FarmWheelWest"))) return D::West;
    if (Target->ActorHasTag(TEXT("FarmWheelEast"))) return D::East;
    if (Target->ActorHasTag(TEXT("FarmVeil")) || Target->ActorHasTag(TEXT("VillageFacade"))) return D::Screen;
    static const FName Tags[]={TEXT("FarmDoorL"),TEXT("FarmBelt"),TEXT("FarmVane"),TEXT("FarmBrake"),
        TEXT("FarmWest"),TEXT("FarmEast"),TEXT("FarmFilm"),TEXT("FarmDry"),TEXT("FarmProjector"),TEXT("FarmScreen"),
        TEXT("FarmTape0"),TEXT("FarmTape1"),TEXT("FarmTape2")};
    static_assert(UE_ARRAY_COUNT(Tags)==static_cast<int>(D::TapeC));
    for (int I=0;I<UE_ARRAY_COUNT(Tags);++I) if (Target->ActorHasTag(Tags[I])) return static_cast<D>(I+1);
    return D::None;
}

void ADADesk::StartFarm() {
    Farm.Wind=FMath::RandBool()?1:3;
    Farm.Low=FMath::RandBool()?0:1;
    Farm.Track=FMath::RandRange(0,2);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Falloff=Machinery->Attenuation;
    Falloff.bSpatialize=true;
    Falloff.AttenuationShapeExtents.X=215;
    Falloff.FalloffDistance=3860;
    Falloff.bEnableOcclusion=true;
    Falloff.OcclusionLowPassFilterFrequency=1420;
    Falloff.OcclusionVolumeAttenuation=.39f;
    for (auto* Cue:{TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Wind"),TEXT("Runoff"),TEXT("Dirt"),TEXT("Pages"),
        TEXT("Lift"),TEXT("Static"),TEXT("Tilt"),TEXT("Sluice"),TEXT("Crank"),TEXT("Catch"),TEXT("Chain"),TEXT("DeckTape"),TEXT("Crack")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Tag=It->Tags[0];
        const FString Code=Tag.ToString();
        if (!Code.StartsWith(TEXT("Farm")) && !Code.StartsWith(TEXT("Grain"))) continue;
        FarmPieces.Add(Tag,*It);
        FarmRest.Add(Tag,It->GetActorTransform());
        if (Tag==TEXT("FarmWheat") || Tag==TEXT("FarmMargin")) {
            if (auto* Crop=It->FindComponentByClass<UStaticMeshComponent>()) {
                if (!Grain) Grain=Crop->CreateDynamicMaterialInstance(0);
                else Crop->SetMaterial(0,Grain);
            }
        } else if (Tag==TEXT("FarmPond")) {
            if (auto* Pond=It->FindComponentByClass<UStaticMeshComponent>())
                Pond->CreateDynamicMaterialInstance(0);
        } else if (Tag==TEXT("FarmWake")) {
            const FVector Start=It->GetActorLocation();
            Burrow.At={Start.X*.01,Start.Y*.01};
        }
    }
    Say(TEXT("Level 10    麦田    /    谷仓进水了。田里那架风泵没转。"),7.f);
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait) {
        auto Frame=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Farm.Wind=1; Farm.Low=0;
        if (Shot==TEXT("Furrow")) Frame({87,-92,166},0,-12);
        if (Shot==TEXT("Mill")) Frame({3022,294,166},9,48);
        if (Shot==TEXT("PumpHouse")) {Farm.Door=true;Farm.Store=1.; Frame({1171,-529,163},-4,-72);}
        if (Shot==TEXT("Granary") || Shot==TEXT("Opened")) {
            Frame({7140,-376,169},3,-65);
            if (Shot==TEXT("Opened")) {
                Farm.HasBelt=Farm.Pumping=Farm.Draining=true;
                Farm.Doors=Farm.Drain=1.;
            }
        }
        if (Shot==TEXT("RunoffValve")) {
            Farm.HasBelt=Farm.Pumping=Farm.Draining=true;
            Farm.Use(DAHarvest::Device::East);
            Farm.Flush=2.6;Farm.Drain=.52;Farm.Spin=74.;
            Burrow.Mode=DAHarvest::Threat::Following;Burrow.At={56.7,18.22};
            Frame({5974,1570,164},-13,124);
        }
        if (Shot==TEXT("Thresher")) Frame({3810,866,161},-9,107);
        if (Shot==TEXT("Awn")) Frame({2470,-388,135},-12,-71);
        if (Shot==TEXT("Soil")) {
            Burrow.Mode=DAHarvest::Threat::Strike;
            Burrow.Warning=.52;Burrow.At={29.25,4.12};
            Frame({2668,336,163},-20,16);
        }
        if (Shot==TEXT("Silver")) {
            Farm.Pumping=Farm.Draining=Farm.Carry=Farm.Dry=Farm.Sync=Farm.Playing=Farm.HasBelt=true;
            Farm.Drain=Farm.Doors=Farm.Screen=1.;
            Frame({7968,-2005,262},-4,-77);
        }
    }
#endif
    PoseFarm();
}

void ADADesk::UseFarm(AActor* Target) {
    using D=DAHarvest::Device;
    using E=DAHarvest::Event;
    const D Device=FarmDevice(Target);
    if (Device==D::None) return;
    const FVector Where=Target->GetActorLocation();
    const auto Event=Farm.Use(Device);
    if (Event==E::Done) {TravelTo(TEXT("/Game/Generated/L094"));return;}
    if (Event==E::None)return;
    if (Event==E::Start || Event==E::Backflow)Burrow.Listen({Where.X*.01,Where.Y*.01});
    SceneCue(uint8(Device),uint8(Event),Where);
    FarmEvent(Event,Device,Where);
}

void ADADesk::FarmEvent(DAHarvest::Event Event,DAHarvest::Device Device,FVector Where) {
    using E=DAHarvest::Event;
    using D=DAHarvest::Device;
    auto PickUp=[&]() {
        if(auto* Obj=FarmPieces.FindRef(Device==D::Belt?TEXT("FarmBelt"):TEXT("FarmFilm")).Get()) {
            Obj->SetActorEnableCollision(false);
            Obj->SetActorHiddenInGame(true);
        }
    };
    switch (Event) {
    case E::Open: case E::Close: BaySound(Event==E::Open?TEXT("OpenLatch"):TEXT("ShutLatch"),Where);break;
    case E::Belt: PickUp();BaySound(TEXT("Catch"),Where);Say(TEXT("备件箱里有一条传动带，正好能套上风泵。"));break;
    case E::NeedBelt: Say(TEXT("皮带轮是空的。去路边亮着灯的工具棚找找。"));break;
    case E::Crosswind: case E::Aligned:
        BaySound(TEXT("Crank"),Where);
        Say(Event==E::Aligned?TEXT("尾翼顺着麦浪了，松开右边的刹车。"):TEXT("看麦穗往哪边倒，把尾翼转到那一边。"));
        break;
    case E::Start:
        BaySound(TEXT("Tilt"),Where);
        Say(TEXT("泵转了。打开水位低的那条槽。脚下在动，退回车辙！"),5);break;
    case E::Backflow:
        BaySound(TEXT("Sluice"),Where);
        Say(TEXT("水倒灌了，换另一条槽。"));break;
    case E::Draining:
        BaySound(TEXT("Runoff"),Where);
        Say(TEXT("谷仓在排水。另一道闸通往水塘，放水能引开土里的东西。"),5.4f);break;
    case E::Spill:
        BaySound(TEXT("Crank"),Where,.82f);
        Say(TEXT("闸开了。等塘边响起来，再过田。"),3.2f);break;
    case E::Spent: Say(TEXT("槽空了。"));break;
    case E::Carry: PickUp();BaySound(TEXT("Pages"),Where);Say(TEXT("胶片全湿了。通风机在另一头。"));break;
    case E::Gust: Say(TEXT("胶片快被扯断了。等旁边的布垂下来。"),2.f);break;
    case E::Hang:
        Say(TEXT("胶片挂好了。三台录音机，找有放映机转动声的那台。"),7.f);break;
    case E::WrongTrack: Say(TEXT("这盘没有机声，听听另外两盘。"));break;
    case E::Synced:
        BaySound(TEXT("Catch"),Where);
        Say(Farm.Dry?TEXT("声画对上了，装片吧。"):TEXT("找到声带了。胶片还在风口。"));break;
    case E::Playing: BaySound(TEXT("DeckTape"),Where);Say(TEXT("银幕卷起来了。走近看看。"));break;
    case E::Empty: BaySound(TEXT("Chain"),Where);Say(TEXT("谷仓门开了。里面还有盏灯。"),5.f);break;
    case E::Dry: Say(Farm.Sync?TEXT("胶片干了，去放映机装片。"):TEXT("胶片干了。声带上应该有放映机转动的声音。"),5.f);break;
    case E::Locked:
        if (Device==D::West || Device==D::East) Say(TEXT("没水压。得先让风泵转起来。"));
        else if (Device==D::Screen) Say(TEXT("放映机还没出光。"));
        else if (Device==D::Dry) Say(TEXT("通风口还夹着一截胶片。"));
        else if (Device==D::Projector) Say(Farm.Dry?TEXT("还缺声带，听听桶上的录音机。"):
            Farm.Carry?TEXT("片孔还在滴水，不能装片。"):TEXT("片盘空着。"));
        else if (Device>=D::TapeA && Device<=D::TapeC) Say(TEXT("先把胶片挂到通风口。"));
        break;
    default: break;
    }
}

bool ADADesk::OnSoil(const ADAOperator* Agent) const {
    if(!Agent)Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return false;
    FHitResult Hit;
    const FVector Centre=Agent->GetActorLocation();
    const double Down=Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()+6.;
    return GetWorld()->LineTraceSingleByChannel(Hit,Centre,Centre-FVector(0,0,Down),ECC_Visibility,
        FCollisionQueryParams(NAME_None,false,Agent)) && Hit.GetActor() && Hit.GetActor()->ActorHasTag(TEXT("Tilled"));
}

void ADADesk::PoseFarm() {
    using T=DAHarvest::Threat;
    auto Piece=[&](FName Id){return FarmPieces.FindRef(Id).Get();};
    auto Slide=[&](FName Id,FVector Shift){
        if (AActor* Obj=Piece(Id)) Obj->SetActorLocation(FarmRest.FindRef(Id).GetLocation()+Shift);
    };
    auto Light=[&](FName Id,float Value){
        if (auto* Obj=Piece(Id))
            if (auto* Lamp=Obj->FindComponentByClass<ULightComponent>()) Lamp->SetIntensity(Value);
    };
    const double Gust=Farm.Gust();
    const double Wave=Burrow.Mode==T::Buried?0.:Burrow.Mode==T::Following?.49:Burrow.Mode==T::Strike?
        .79+.19*FMath::Sin(Farm.Time*24.):FMath::Clamp((Burrow.Cooldown-2.24)*1.75,0.,1.);
    const FVector Front(Burrow.At.X*100,Burrow.At.Y*100,0);
    if (Grain) {
        Grain->SetVectorParameterValue(TEXT("Wind"),FLinearColor(Farm.Wind==1?1.f:-1.f,0,Gust,1));
        Grain->SetVectorParameterValue(TEXT("Wake"),FLinearColor(Front.X,Front.Y,Wave,1));
    }
    if (AActor* Wake=Piece(TEXT("FarmWake"))) {
        Wake->SetActorHiddenInGame(Wave<=0);
        if (Wave>0) Wake->SetActorLocation(Front+FVector(0,0,-98.+Wave*94.));
    }
    if (AActor* Cloth=Piece(TEXT("FarmRibbon"))) {
        // The fabric pivots at its bottom rail. The same gust decides
        // whether the operator can safely clip the wet negative in place.
        const double Angle=Gust*Gust*(40.+5.*FMath::Sin(Farm.Time*5.));
        Cloth->SetActorRotation(FRotator(0,0,Angle));
    }
    for (FName Id:{TEXT("FarmSpool"),TEXT("FarmTakeup")}) {
        AActor* Reel=Piece(Id);
        if (!Reel) continue;
        if (Id==TEXT("FarmSpool")) Reel->SetActorHiddenInGame(!Farm.Playing);
        const FTransform Rest=FarmRest.FindRef(Id);
        const FVector Hub(0,0,12.*Rest.GetScale3D().Z);
        const double Speed=Id==TEXT("FarmSpool")?3.42:2.83;
        const auto Turn=Rest.GetRotation()*FQuat(FVector::RightVector,Farm.Playing?Speed*Farm.Time:0.);
        Reel->SetActorLocationAndRotation(Rest.GetLocation()+Hub-Turn.RotateVector(Hub),Turn);
    }
    const FQuat Frame=FRotator(0,HeadYaw,0).Quaternion();
    if (AActor* Vane=Piece(TEXT("FarmHead"))) {
        Vane->SetActorRotation(Frame);
        if (AActor* Rotor=Piece(TEXT("FarmRotor")))
            Rotor->SetActorLocationAndRotation(Vane->GetActorLocation()+Frame.RotateVector({0,66,0}),
                Frame*FQuat(FVector::RightVector,FMath::DegreesToRadians(Farm.Spin)));
    }
    if (AActor* Pointer=Piece(TEXT("FarmPointer"))) Pointer->SetActorRotation(Frame);
    if (AActor* Wheel=Piece(TEXT("FarmVane")))
        Wheel->SetActorRotation(FarmRest.FindRef(TEXT("FarmVane")).GetRotation()*
            FQuat(FVector::ForwardVector,FMath::DegreesToRadians(HeadYaw)));
    const double Turn=104.*FMath::SmoothStep(0.,1.,Farm.Store);
    if (AActor* Door=Piece(TEXT("FarmDoorL"))) Door->SetActorRotation(FRotator(0,-Turn,0));
    if (AActor* Door=Piece(TEXT("FarmDoorR"))) Door->SetActorRotation(FRotator(0,Turn,0));
    const double Gap=218.*FMath::SmoothStep(0.,1.,Farm.Doors);
    Slide(TEXT("GrainDoorL"),{-Gap,0,0});
    Slide(TEXT("GrainDoorR"),{Gap,0,0});
    Slide(TEXT("FarmWater"),{0,0,-56.*Farm.Drain});
    for (int I=0;I<2;++I) {
        const FName Tag=I?TEXT("FarmFloatEast"):TEXT("FarmFloatWest");
        const double Release=Farm.Released?FMath::SmoothStep(0.,1.3,Farm.Charge-Farm.Flush):0.;
        const double Rise=I==Farm.Low?.15+.74*Farm.Drain:1.+.12*FMath::Min(1.,Farm.Pressure)-.91*Release;
        const FName ChannelWheel=I?TEXT("FarmWheelEast"):TEXT("FarmWheelWest");
        if (auto* Handle=Piece(ChannelWheel)) {
            const double Travel=I==Farm.Low?FMath::SmoothStep(0.,.17,Farm.Drain):Release;
            Handle->SetActorRotation(FarmRest.FindRef(ChannelWheel).GetRotation()*FQuat(FVector::ForwardVector,Travel*4.38));
        }
        if (AActor* Gauge=Piece(Tag)) Gauge->SetActorScale3D(FVector(1.,1.,Rise+.024*FMath::Sin(Farm.Time*4.)));
    }
    // A sloping tongue of water reaches out from the old pipe under the bank.
    // Both the jet and its surface wake use the replicated remaining pressure.
    if(auto* Jet=Piece(TEXT("FarmSpill"))) {
        const bool Flow=Farm.Rushing();
        const bool WasOff=Jet->IsHidden();
        Jet->SetActorHiddenInGame(!Flow);
        if (Flow || !WasOff) {
            if (AActor* Pond=Piece(TEXT("FarmPond"))) {
                auto* Surface=Pond->FindComponentByClass<UStaticMeshComponent>();
                if (auto* Water=Surface?Cast<UMaterialInstanceDynamic>(Surface->GetMaterial(0)):nullptr) {
                    Water->SetScalarParameterValue(TEXT("Outflow"),Flow?Farm.Charge-Farm.Delay-Farm.Flush:0.);
                }
            }
        }
        if(Flow) {
            if(WasOff)BaySound(TEXT("Sluice"),Jet->GetActorLocation(),1.05f);
            const double Head=FMath::SmoothStep(0.,.43,Farm.Flush);
            Jet->SetActorScale3D(FarmRest.FindRef(TEXT("FarmSpill")).GetScale3D()*
                FVector(.86+.13*FMath::Sin(Farm.Time*19.),.77+.23*Head,Head));
        }
    }
    Slide(TEXT("FarmVeil"),{0,0,351.*FMath::SmoothStep(0.,1.,Farm.Screen)});
    Light(TEXT("FarmBeam"),Farm.Playing?830.f:0.f);
    Light(TEXT("FarmTown"),Farm.Screen*618.f);
}

void ADADesk::PreviewFarmSound(const FVector& Here) {
    static const FName Tapes[]={TEXT("FarmTape0"),TEXT("FarmTape1"),TEXT("FarmTape2")};
    static const FName Cues[]={TEXT("Lift"),TEXT("Wind"),TEXT("Static")};
    int32 Closest=-1;
    double Best=FMath::Square(284.);
    if (!Farm.Sync && (Farm.Drying>0 || Farm.Dry)) {
        for (int32 I=0;I<3;++I) {
            if (auto* Tape=FarmPieces.FindRef(Tapes[I]).Get()) {
                const double Range=FVector::DistSquared(Here,Tape->GetActorLocation());
                if (Range<Best) {Closest=I;Best=Range;}
            }
        }
    }
    const bool Changed=Closest!=HeardRecorder;
    if (Changed) {
        if (IsValid(PreviewAudio)) PreviewAudio->FadeOut(.12f,0.f);
        HeardRecorder=Closest;
        NextPreview=0;
    }
    if (Closest<0 || Farm.Time<NextPreview) return;
    const int32 Index=(Closest+3-Farm.Track)%3;
    if (Changed) Say(Index==0?TEXT("咔啦，咔啦。像是齿轮在转。"):Index==1?TEXT("麦田里的风声。"):TEXT("只有沙沙的杂音。"),1.6f);
    PreviewAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(Cues[Index]),
        FarmRest.FindRef(Tapes[Closest]).GetLocation(),FRotator::ZeroRotator,.62f,1.f,0.f,Machinery);
    NextPreview=Farm.Time+(Index==1?14.1:1.47);
}

bool ADADesk::AtShed(const FVector& Here,float Dt)const {
    const auto Pivot=FarmRest.FindRef(TEXT("FarmDoorL")).GetLocation();
    // Either moving leaf can reach the operator in the threshold. Pause
    // only as long as its swept arc would reduce the current clearance.
    const double Turn=104.*FMath::SmoothStep(0.,1.,Farm.Store);
    const double Goal=Farm.Door?104.:0.;
    auto Gap=[&](int Side,double Angle) {
        const FVector Hinge=Pivot+FVector(Side>0?0:-146,0,0);
        const FVector Dir=FRotator(0,-Side*Angle,0).Vector()*(-Side);
        return FVector::Dist2D(Here,Hinge+Dir*FMath::Clamp((Here-Hinge)|Dir,0.,73.));
    };
    bool Threshold=false;
    if (Turn!=Goal && FVector::DistSquared2D(Here,Pivot)<275*275) {
        const double Next=104.*FMath::SmoothStep(0.,1.,FMath::Clamp(Farm.Store+(Farm.Door?1.:-1.)*Dt*1.75,0.,1.));
        for (int Side:{1,-1}) {
            const auto Distance=Gap(Side,Turn);
            for (double Angle=Turn;Angle!=Next;) {
                Angle+=FMath::Clamp(Next-Angle,-4.,4.);
                const double Clearance=Gap(Side,Angle);
                if (Clearance<40. && Clearance<Distance) {Threshold=true;break;}
            }
        }
    }
    return Threshold;
}

void ADADesk::TickFarm(float Dt) {
    using T=DAHarvest::Threat;
    const auto Players=LivingReaders();
    if(Players.IsEmpty())return;
    const bool Threshold=Players.ContainsByPredicate([&](ADADesk* P){
        return AtShed(P->GetPawn()->GetActorLocation(),Dt);
    });
    const auto Event=Farm.Tick(Dt,Threshold);
    if (Event!=DAHarvest::Event::None) {
        const auto At=FarmRest.FindRef(Event==DAHarvest::Event::Dry?TEXT("FarmDry"):TEXT("GrainDoorL")).GetLocation();
        SceneCue(0,uint8(Event),At);
        FarmEvent(Event,DAHarvest::Device::None,At);
    }
    const T Was=Burrow.Mode;
    double Nearest=DBL_MAX;
    DAHarvest::Position Loudest;
    for(auto* P:Players) {
        const auto* Who=CastChecked<ADAOperator>(P->GetPawn());
        if(Who->GetVelocity().SizeSquared2D()<=335*335 || !OnSoil(Who))continue;
        const auto Here=Who->GetActorLocation();
        const DAHarvest::Position Step{Here.X*.01,Here.Y*.01};
        const double Distance=Burrow.At.Distance(Step);
        if(Distance<Nearest){Loudest=Step;Nearest=Distance;}
    }
    Farm.Listen(Burrow,Nearest<DBL_MAX?&Loudest:nullptr);
    if(Burrow.Advance(Dt))for(auto* P:Players) {
        auto* Who=CastChecked<ADAOperator>(P->GetPawn());
        const auto Here=Who->GetActorLocation();
        if(!Burrow.Reaches({Here.X*.01,Here.Y*.01},OnSoil(Who)))continue;
        BaySound(TEXT("Dirt"),Here);
        if(InCrew())DieHere(Who);
        else {
            RetryAt=GetWorld()->GetTimeSeconds()+2.1f;
            PlayerCameraManager->StartCameraFade(0.f,1.f,.54f,FLinearColor::Black,true,true);
            Say(TEXT("它跟着脚下的震动走。走车辙，别在松土上跑。"),2.f);
        }
    }
    PresentFarm(Was,Dt);
}

void ADADesk::PresentFarm(DAHarvest::Threat Was,float Dt) {
    using T=DAHarvest::Threat;
    if(!GetPawn())return;
    const auto Here=GetPawn()->GetActorLocation();
    if (Farm.Carry && !Farm.Dry) {
        if (!IsValid(VentAudio) || !VentAudio->IsPlaying())
            VentAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("Wind")),
                FarmRest.FindRef(TEXT("FarmDry")).GetLocation(),FRotator::ZeroRotator,.48f,1.f,0.f,Machinery);
        if (IsValid(VentAudio)) VentAudio->SetVolumeMultiplier(.09f+.41f*Farm.Gust());
    } else if (IsValid(VentAudio)) {
        VentAudio->FadeOut(.35f,0.f);
        VentAudio=nullptr;
    }
    PreviewFarmSound(Here);
    HeadYaw=FMath::FixedTurn(HeadYaw,Farm.Head*90.,Dt*232.);
    if (Farm.Pumping && Farm.Time>=NextTurn) {
        BaySound(TEXT("Crank"),FarmRest.FindRef(TEXT("FarmHead")).GetLocation(),.31f);
        NextTurn=Farm.Time+1.2/(.6+Farm.Gust());
    }
    const FVector Noise(Burrow.At.X*100,Burrow.At.Y*100,12);
    if (Hunted()) {
        if (!IsValid(FurrowAudio) || !FurrowAudio->IsPlaying())
            FurrowAudio=UGameplayStatics::SpawnSoundAtLocation(this,BayClips.FindRef(TEXT("Dirt")),
                Noise,FRotator::ZeroRotator,.83f,1.f,0.f,Machinery);
        if (IsValid(FurrowAudio)) FurrowAudio->SetWorldLocation(Noise);
    } else if (IsValid(FurrowAudio)) {
        FurrowAudio->FadeOut(.14f,0.f);
        FurrowAudio=nullptr;
    }
    if (Burrow.Mode==T::Strike && Was!=T::Strike) BaySound(TEXT("Crack"),Noise,1.1f);
    PoseFarm();
    if (GetWorld()->GetTimeSeconds()>Until) Feedback.Reset();
}

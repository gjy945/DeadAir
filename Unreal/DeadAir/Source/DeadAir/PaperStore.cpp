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
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

#include "ReelBench.inl"

namespace {
using FCue115=DAArchive::Cue;
using FGrip115=DAArchive::Control;
FName FileTag(const AActor* A) {return A && !A->Tags.IsEmpty()?A->Tags[0]:NAME_None;}
FName ChannelPart(int Side) {return Side<0?TEXT("FileTakeL"):TEXT("FileTakeR");}
FName Track115(DAArchive::Sound Part) {
    switch(Part) {
    case DAArchive::Sound::Bolt:return TEXT("Relay");
    case DAArchive::Sound::Heel:return TEXT("Boots");
    case DAArchive::Sound::Paper:return TEXT("Pages");
    default:return TEXT("ShutLatch");
    }
}
}

void ADADesk::StartArchive() {
    Records.Original=FMath::RandBool()?1:-1;
    if(InCrew() && HasAuthority())Vault.Master=Records;
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;Att.AttenuationShapeExtents.X=247.f;Att.FalloffDistance=1510.f;
    Att.bEnableOcclusion=true;Att.OcclusionLowPassFilterFrequency=1980.f;Att.OcclusionVolumeAttenuation=.52f;
    for(const auto* Clip:{TEXT("Relay"),TEXT("Pages"),TEXT("Boots"),TEXT("ShutLatch"),TEXT("OpenLatch"),
            TEXT("Rattle"),TEXT("Alarm"),TEXT("Static"),TEXT("Crank"),TEXT("Snap"),TEXT("Drape"),TEXT("DeckTape")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),*FString(Clip),*FString(Clip));
        BayClips.Add(FName(Clip),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        const FName Id=FileTag(*It);
        if(Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("File")))continue;
        const FMovingPart Part{*It,It->GetActorTransform()};
        ErgParts.Add(Id,Part);
        if(Id==TEXT("FileTruck") || Id.ToString().StartsWith(TEXT("FileParcel")))FileBays.Add(Part);
        auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>();
        if(!Mesh || !(Id==TEXT("FileWheel") || Id==TEXT("FilePhone") || Id==TEXT("FileSwitch") ||
           Id==ChannelPart(-1) || Id==ChannelPart(1) || Id==TEXT("FileDeck")))continue;
        const auto Box=Mesh->CalcBounds(FTransform::Identity);
        auto* Sensor=NewObject<UBoxComponent>(*It);
        Sensor->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
        Sensor->SetCollisionResponseToAllChannels(ECR_Ignore);
        Sensor->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
        Sensor->SetGenerateOverlapEvents(false);
        Sensor->SetupAttachment(Mesh);
        Sensor->SetBoxExtent(Box.BoxExtent+FVector(6.)/Mesh->GetComponentScale().GetAbs());
        Sensor->SetRelativeLocation(Box.Origin);
        if(Id==TEXT("FileDeck")) {
            // The whole face including both spindles accepts a tap, not just the cassette.
            const auto ToLocal=Mesh->GetComponentTransform().Inverse();
            Sensor->SetBoxExtent(FVector(63.,16.,39.)/Mesh->GetComponentScale().GetAbs());
            Sensor->SetRelativeLocation(ToLocal.TransformPosition(FVector(3421.,0.,134.)));
        }
        Sensor->RegisterComponent();
    }
    DAReelBench::Dress(Landmark(TEXT("FileDeck")),Landmark(TEXT("FilePhone")),
                       Landmark(TEXT("FileReelL")),Landmark(TEXT("FileReelR")));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if(Portrait) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector A,FVector B) {
            Agent->SetActorLocation(A*100.-FVector(0,0,70));
            SetControlRotation((B-A).Rotation());
        };
        Records.Original=1;Records.Carriage=-.9;Records.Listening=true;Records.Time=1.23;
        if(Shot==TEXT("DryShelf"))View({-4.72,.13,1.58},{4.79,.56,1.55});
        if(Shot==TEXT("IndexHall"))View({.87,-.6,1.52},{7.92,.41,1.76});
        if(Shot==TEXT("NightCall"))View({2.39,1.11,1.47},{3.84,2.08,.84});
        if(Shot==TEXT("FileTrack"))View({6.63,1.35,1.51},{14.82,.41,1.63});
        if(Shot==TEXT("CopyDesk"))View({15.94,-.76,1.59},{16.99,1.68,1.27});
        if(Shot==TEXT("Cutout")) {Records.Time=3.4;View({17.32,3.75,1.66},{19.73,5.09,1.49});}
        if(Shot==TEXT("BurntBay")) {Records.Time=4.16;View({20.95,2.26,1.55},{26.,-.55,1.29});}
        if(Shot==TEXT("FuseOut")) {Records.Dead=true;View({24.34,3.83,1.54},{28.49,1.34,1.63});}
        if(Shot==TEXT("SpliceRoom"))View({30.93,-1.52,1.7},{35.83,.32,1.78});
        if(Shot==TEXT("Capstan")) {
            Records.Tape=7.;Records.Speed=Records.Target();View({32.86,-.32,1.54},{34.47,.07,1.33});
        }
        if(Shot==TEXT("Leader")) {
            Records.Leader=Records.Spool=true;Records.Tape=3.5;Records.Speed=1.31;
            View({33.14,-.83,1.43},{34.31,-.33,1.19});
        }
        if(Shot==TEXT("Overwind")) {
            Records.Joined=Records.Leader=Records.Spool=true;Records.Speed=1.81;Records.Tape=7.;Records.Fault=.75;
            View({33.41,.31,1.55},{34.21,.06,1.37});
        }
        if(Shot==TEXT("FireExit")) {
            Records.Copied=Records.Open=true;Records.Opening=.85;View({37.35,1.23,1.54},{40.62,-.17,1.52});
        }
    }
#endif
    PoseArchive();
}

const TCHAR* ADADesk::ArchivePrompt(const AActor* Target) const {
    if(!InArchive || Caught() || Records.Done)return nullptr;
    if(Records.Mode==FGrip115::Shelves)return TEXT("松开摇柄");
    if(Records.Mode==FGrip115::Reels)return TEXT("停下收带");
    if(!Target || Target->IsHidden())return nullptr;
    const FName Id=FileTag(Target);
    if(Id==TEXT("FilePhone") && !Records.Spool)return TEXT("接通试听线路");
    if(Id==TEXT("FileWheel") && !(InCrew() && Records.Spool))
        return FileBusy==FGrip115::Shelves?TEXT("队友在移架"):TEXT("握住摇柄");
    if((Id==ChannelPart(-1) || Id==ChannelPart(1)) && !Records.Spool)return TEXT("取出磁带");
    if(Id==TEXT("FileSwitch") && !Records.Copied)return Records.Dead?TEXT("合闸"):TEXT("切断库区电源");
    if(Id==TEXT("FileDeck") && FileBusy==FGrip115::Reels)
        return Records.Runaway()?TEXT("帮队友压住放带轮"):TEXT("队友正在收带");
    if(Id==TEXT("FileDeck") && !Records.Copied)return Records.Spool?TEXT("穿带"):TEXT("检查转录机");
    if(Id==TEXT("FileLeaf") && !Records.Open)return TEXT("压下推杆");
    return nullptr;
}

void ADADesk::UseArchive(AActor* Target) {
    if(!ArchivePrompt(Target))return;
    const FName Id=FileTag(Target);
    if(Records.Mode==FGrip115::Shelves || Id==TEXT("FileWheel"))FileEvent(Records.Crank());
    else if(Records.Mode==FGrip115::Reels || Id==TEXT("FileDeck")) {
        if(!Records.Spool)Say(TEXT("卷盘是空的。母带还在前面的架子上。"),3.6f);
        else FileEvent(Records.Thread());
    } else if(Id==TEXT("FilePhone"))FileEvent(Records.Listen());
    else if(Id==TEXT("FileSwitch"))FileEvent(Records.Disconnect());
    else if(Id==ChannelPart(-1) || Id==ChannelPart(1))FileEvent(Records.Eject(Id==ChannelPart(-1)?-1:1));
    else if(Id==TEXT("FileLeaf")) {
        if(!Records.Copied)Say(TEXT("推杆锁住了。插销接着转录机。"),3.1f);
        else FileEvent(Records.Latch());
    }
    PoseArchive();
}

void ADADesk::FileEvent(FCue115 State) {
    if(State==FCue115::None)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    const auto Here=Agent->GetActorLocation();
    auto Key=[this](FName Name){return Binding(Name).GetDisplayName().ToString();};
    if(Records.Mode!=FGrip115::Reels && IsValid(Signal)) {
        Signal->FadeOut(.11f,0.f);
        Signal=nullptr;
    }
    switch(State) {
    case FCue115::Listen:
        BaySound(TEXT("OpenLatch"),Here,.52f);FileBeat=-1;
        Say(TEXT("听筒上贴着纸条。母带里，门只关了一次。"),5.65f);break;
    case FCue115::Grip:
        Move->StopMovementImmediately();FileBeat=-1;BaySound(TEXT("Crank"),Here,.42f);
        Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 移架    ")+Key(TEXT("Use"))+
            TEXT(" 松手。听哪边只关了一次门。"),5.41f);break;
    case FCue115::Release:Feedback.Reset();BaySound(TEXT("Snap"),Here,.54f);break;
    case FCue115::Blocked:BaySound(TEXT("Snap"),Here);Say(TEXT("架子卡住了。退开一点。"));break;
    case FCue115::Latched:Say(TEXT("卡扣还没弹开。把这条过道摇到最宽。"),3.3f);break;
    case FCue115::Copy:
        BaySound(TEXT("ShutLatch"),Here,.86f);Say(TEXT("两声关门，拿错了。留段带头备用，去另一排。"),3.61f);break;
    case FCue115::Master:
        BaySound(TEXT("Snap"),Here,.65f);
        if(auto* Reel=Landmark(ChannelPart(Records.Original))) {
            Reel->SetActorHiddenInGame(true);Reel->SetActorEnableCollision(false);
        }
        Say(Records.Dead?TEXT("取出了母带。转录机没电，得用手摇。"):TEXT("取出了母带。隔壁的转录机还通着电。"),3.73f);break;
    case FCue115::Isolate:
        BaySound(TEXT("Relay"),Here);Say(TEXT("火花停了。转录机也得用手摇了。"),3.1f);break;
    case FCue115::Online:BaySound(TEXT("Alarm"),Here,.57f);Say(TEXT("配电柜重新送电了。"));break;
    case FCue115::Repair:
        Move->StopMovementImmediately();BaySound(TEXT("Crank"),Here);
        if(auto* Sound=BayClips.FindRef(TEXT("DeckTape")).Get())
            Signal=UGameplayStatics::SpawnSoundAtLocation(this,Sound,FVector(3421,0,143),FRotator::ZeroRotator,
                    .59f,1.f,float(Records.Tape),Machinery);
        Say(Key(TEXT("Forward"))+TEXT(" 收紧    ")+Key(TEXT("Back"))+TEXT(" 放松。让指针留在两根铜柱中间。"),6.1f);break;
    case FCue115::Splice:
        BaySound(TEXT("Snap"),Here,.81f);Say(TEXT("带子断了。备用的带头接上了，接着卷。"),3.1f);break;
    case FCue115::Slip:BaySound(TEXT("Snap"),Here);Say(TEXT("打滑了。接着上一段卷。"),2.73f);break;
    case FCue115::Recorded:
        BaySound(TEXT("Relay"),FVector(4000,0,122));Say(TEXT("录好了。防火门的锁开了。"),3.8f);break;
    case FCue115::Warn:
        BaySound(TEXT("Static"),Here);Say(TEXT("脚底发烫，快离开电缆。"),2.7f);break;
    case FCue115::Clear:Feedback.Reset();break;
    case FCue115::Failure:
        if(Caught())break;
        Move->StopMovementImmediately();RetryAt=GetWorld()->GetTimeSeconds()+1.53f;
        BaySound(TEXT("Static"),Here,.88f);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.54f,FLinearColor::Black,true,true);break;
    case FCue115::Door:BaySound(TEXT("OpenLatch"),Here);break;
    case FCue115::Exit:BaySound(TEXT("Drape"),Here);TravelTo(TEXT("/Game/Generated/L006"));break;
    default:break;
    }
}

void ADADesk::ResetArchive() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    RetryAt=0.;Records.Back();
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(FVector(1814,23,97),false,nullptr,ETeleportType::TeleportPhysics);
    PlayerCameraManager->StartCameraFade(1.f,0.f,.51f,FLinearColor::Black,true,false);
    Say(TEXT("琥珀灯亮过才会放电。右边墙上有闸。"),3.93f);
    PoseArchive();
}

void ADADesk::TickArchive(float Dt) {
    const double Along=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Across=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.f));
    for(int32 I=0;I<Steps && !Caught() && Screen==Page::Play;++I)StepArchive(Dt/Steps,Along,Across);
    PoseArchive();
}

void ADADesk::StepArchive(double Dt,double Along,double Across) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto Here=Agent->GetActorLocation()*.01;
    const auto* Capsule=Agent->GetCapsuleComponent();
    const double Ground=Here.Z-Capsule->GetScaledCapsuleHalfHeight()*.01;
    const bool Blocked=Records.Obstructed(Here.X,Here.Y,Dt,Across,Capsule->GetScaledCapsuleRadius()*.01);
    const bool LitArc=Records.Arc(),WasAmber=Records.Amber();
    const double Old=Records.Carriage;
    FileEvent(Records.Tick(Dt,Along,Across,Blocked));
    PlayArchiveCues(Old,WasAmber,LitArc);
    if(!Records.Hands())FileEvent(Records.Exposure(Dt,Here.X,Here.Y,Ground));
    if(!Caught() && Here.X>41.7 && FMath::Abs(Here.Y)<.98)FileEvent(Records.Leave());
}

void ADADesk::PlayArchiveCues(double Old,bool WasAmber,bool LitArc) {
    if(Old!=Records.Carriage && Records.Time>=FileNoise) {
        BaySound(TEXT("Rattle"),FVector(826,100.*Records.Carriage,35),.18f);
        FileNoise=Records.Time+1.53;
    }
    if(Records.Listening && FileBeat!=Records.Pulse()) {
        FileBeat=Records.Pulse();
        if(FileBeat<4)for(int Side:{-1,1}) {
            BaySound(Track115(Records.Sample(Side,FileBeat)),FVector(750,Side*203.,166),
                     float(Records.Gain(Side)*1.11));
        }
    }
    if(!WasAmber && Records.Amber())BaySound(TEXT("Relay"),FVector(1960,448,141),.78f);
    if(!LitArc && Records.Arc())BaySound(TEXT("Static"),FVector(2421,-22,26),.94f);
}

void ADADesk::PoseArchive() {
    if(LastSlide!=Records.Carriage) {
        LastSlide=Records.Carriage;
        for(const auto& Part:FileBays)if(auto* Actor=Part.Actor.Get())
            Actor->SetActorLocation(Part.Rest.GetLocation()+FVector(0,Records.Carriage*100.,0));
        if(auto* Wheel=Landmark(TEXT("FileWheel")))
            Wheel->SetActorRotation(FRotator(0.,0.,Records.Carriage*445.));
    }
    auto Hide=[this](FName Id,bool Hidden) {
        if(auto* A=Landmark(Id);A && A->IsHidden()!=Hidden)A->SetActorHiddenInGame(Hidden);
    };
    auto Light=[this](FName Id,float Intensity) {
        if(auto* A=Landmark(Id))if(auto* C=A->FindComponentByClass<UPointLightComponent>())
            if(!FMath::IsNearlyEqual(C->Intensity,Intensity))C->SetIntensity(Intensity);
    };
    const int Phase=Records.Pulse();
    const bool Playing=Records.Listening && Phase<4 && FMath::Fmod(Records.Time,.92)<.69;
    static const FName Lamps[2][4]={
        {TEXT("FileSignalL0"),TEXT("FileSignalL1"),TEXT("FileSignalL2"),TEXT("FileSignalL3")},
        {TEXT("FileSignalR0"),TEXT("FileSignalR1"),TEXT("FileSignalR2"),TEXT("FileSignalR3")}};
    for(int Side:{-1,1}) {
        const int Slot=int(Records.Sample(Side,Phase));
        for(int J=0;J<4;++J)Hide(Lamps[Side>0][J],!Playing || J!=Slot);
    }
    const double Flicker=FMath::Square(FMath::Cos(Records.Time*18.1));
    const float ArcPower=Records.Arc()?float(886.+1169.*Flicker):Records.Amber()?219.f:0.f;
    Light(TEXT("FileArc"),ArcPower);
    Light(TEXT("FileFeedA"),Records.Dead?0.f:1540.f);
    Light(TEXT("FileFeedB"),Records.Dead?0.f:1370.f);
    Hide(TEXT("FileGlowA0"),Records.Dead);Hide(TEXT("FileGlowA1"),Records.Dead);
    Hide(TEXT("FileGlowB0"),Records.Dead);Hide(TEXT("FileGlowB1"),Records.Dead);
    Hide(TEXT("FileMeter"),!Records.Amber() && !Records.Arc());
    Light(TEXT("FileCoals"),Records.Dead?0.f:float(195.+76.*Flicker));
    static const TArray<FName> Sparks=[] {
        TArray<FName> Ids;
        for(int I=0;I<15;++I)Ids.Add(FName(*FString::Printf(TEXT("FileSignalSpark%d"),I)));
        return Ids;
    }();
    static const TArray<FName> Smoke=[] {
        TArray<FName> Ids;
        for(int I=0;I<7;++I)Ids.Add(FName(*FString::Printf(TEXT("FileSignalSmoke%d"),I)));
        return Ids;
    }();
    for(int I=0;I<Sparks.Num();++I)Hide(Sparks[I],!Records.Arc() || (I/5+int(Records.Time*21.))%3==0);
    for(FName Id:Smoke)Hide(Id,Records.Dead);
    // The licensed reel sits on its bottom edge. Rotate about the hub in world space.
    const FVector Hub(0.,0.,24.48);
    for(FName Id:{FName(TEXT("FileReelL")),FName(TEXT("FileReelR"))}) {
        const auto* Part=ErgParts.Find(Id);
        if(auto* Wheel=Part?Part->Actor.Get():nullptr) {
            const bool Feed=Id==TEXT("FileReelL");
            const FQuat Turn(FVector::XAxisVector,FMath::DegreesToRadians(Feed?Records.FeedAngle:Records.TakeAngle));
            DAReelBench::Wind(Wheel,Records.Diameter(Feed));
            Wheel->SetActorLocationAndRotation(Part->Rest.GetLocation()+Hub-Turn.RotateVector(Hub),
                                                Turn*Part->Rest.GetRotation());
        }
    }
    if(Records.Leader)if(auto* Copy=Landmark(ChannelPart(-Records.Original));Copy && !Copy->IsHidden()) {
        Copy->SetActorHiddenInGame(true);Copy->SetActorEnableCollision(false);
    }
    Hide(TEXT("FileLeader"),!Records.Spool || !Records.Leader || Records.Joined || Records.Copied);
    if(auto* Arm=Landmark(TEXT("FileNeedle")))Arm->SetActorRotation(FRotator(0.,0.,Records.Arm()*52.));
    if(InCrew() && IsValid(Signal) && FileBusy!=FGrip115::Reels) {
        Signal->FadeOut(.11f,0.f);Signal=nullptr;
    }
    if(InCrew() && FileBusy==FGrip115::Reels && !IsValid(Signal)) {
        if(auto* Sound=BayClips.FindRef(TEXT("DeckTape")).Get())
            Signal=UGameplayStatics::SpawnSoundAtLocation(this,Sound,FVector(3421,0,143),FRotator::ZeroRotator,
                    .59f,1.f,float(Records.Tape),Machinery);
    }
    if(InCrew() && Records.Spool)if(auto* Reel=Landmark(ChannelPart(Records.Original));Reel && !Reel->IsHidden()) {
        Reel->SetActorHiddenInGame(true);Reel->SetActorEnableCollision(false);
    }
    if((Records.Mode==FGrip115::Reels || FileBusy==FGrip115::Reels) && IsValid(Signal)) {
        Signal->SetPitchMultiplier(float(.8+.21*Records.Speed));
        Signal->SetVolumeMultiplier(float(.09+.47*FMath::Min(1.,Records.Speed)));
    }
    static const FName Bars[]={TEXT("FileSignalBar0"),TEXT("FileSignalBar1"),TEXT("FileSignalBar2"),
        TEXT("FileSignalBar3"),TEXT("FileSignalBar4"),TEXT("FileSignalBar5")};
    for(int I=0;I<6;++I)Hide(Bars[I],Records.Tape<(I+1)*2.);
    if(Records.Open)if(auto* Leaf=Landmark(TEXT("FileLeaf"))) {
        // The pivot stays on the hinge side. The push bar travels with the leaf.
        const double T=Records.Opening;
        const double Angle=-96.*T*T*(3.-2.*T);
        const FVector Radial(0.,62.75,0.);
        const FVector Hinge=ErgParts.FindRef(TEXT("FileLeaf")).Rest.GetLocation()-Radial;
        const FRotator Spin(0.,Angle,0.);
        Leaf->SetActorLocationAndRotation(Hinge+Spin.RotateVector(Radial),FRotator(0.,90.+Angle,0.));
    }
}

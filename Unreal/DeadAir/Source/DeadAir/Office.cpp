#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/CapsuleComponent.h"
#include "Components/LightComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/TextureRenderTarget2D.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using LabSite=DAOffice::Station;
using Progress=DAOffice::Stage;
using Outcome=DAOffice::Event;
FName LabNumber(const TCHAR* Base,int I) {
    return FName(FString::Printf(TEXT("Lab%s%d"),Base,I));
}
}

DAOffice::Action ADADesk::LabAction(const AActor* Target) const {
    if (!InOffice || (!InCrew() && Caught()) || !Target || Target->IsHidden() || Target->Tags.IsEmpty())return {};
    return LabInputs.FindRef(Target->Tags[0]);
}

DAOffice::Operator ADADesk::LabPosition() const {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto At=Agent->GetActorLocation();
    const double Z=IsLocalController()?Agent->Eye->GetComponentLocation().Z:At.Z+(Agent->bIsCrouched?47.:70.);
    return {At.X,At.Y,Z,bool(Agent->bIsCrouched),InCrew()?bool(Agent->Wear&8):Agent->Lit()};
}

const TCHAR* ADADesk::OfficePrompt(const AActor* Target) const {
    const auto A=LabAction(Target);
    const int I=A.Index;
    switch(A.At) {
    case LabSite::Pane:return Lab.Step==Progress::Windows && !Lab.Marked(I)?TEXT("检查窗玻璃"):nullptr;
    case LabSite::Cord:return Lab.Step==Progress::Windows?TEXT("落下百叶"):nullptr;
    case LabSite::Glass:return Lab.Step<=Progress::Exposure?TEXT("拍下倒影"):nullptr;
    case LabSite::File:return Lab.Step<=Progress::Files?TEXT("拉开底片柜"):nullptr;
    case LabSite::Bag:return !Lab.BagOpen?TEXT("拉开暗袋"):nullptr;
    case LabSite::Slot:return Lab.Step<=Progress::Loading?TEXT("装入底片"):nullptr;
    case LabSite::Shade:return Lab.Shaded?nullptr:TEXT("拉下遮光帘");
    case LabSite::Bath:return Lab.Step>Progress::Washing?nullptr:I==0?TEXT("清水"):I==1?TEXT("显影液"):TEXT("定影液");
    case LabSite::Phone:return Lab.Step<=Progress::Switchboard && !Lab.OffHook(I)?TEXT("接听"):nullptr;
    case LabSite::Spool:return Lab.Step>Progress::Tape?nullptr:Lab.Playing?TEXT("按停"):TEXT("放录音");
    case LabSite::Lens:return Lab.Step>Progress::Align?nullptr:TEXT("套印登机牌");
    case LabSite::Gate:return Lab.Step<Progress::Passage?TEXT("插入登机牌"):nullptr;
    case LabSite::Door:return Lab.Open[I]?TEXT("关门"):TEXT("移开门扇");
    case LabSite::Test:return Lab.Broadcast>0.?nullptr:TEXT("广播试音");
    default:return nullptr;
    }
}

void ADADesk::StartOffice() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=121;
    Echo.FalloffDistance=2270;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionVolumeAttenuation=.39f;
    Echo.OcclusionLowPassFilterFrequency=1630;
    for (auto Name:{TEXT("Relay"),TEXT("Pages"),TEXT("Snap"),TEXT("GlassHit"),TEXT("Static"),
        TEXT("DeckTape"),TEXT("Drape"),TEXT("Puddle"),TEXT("Bell"),TEXT("OpenLatch"),TEXT("ShutLatch"),
        TEXT("Buzz"),TEXT("DullerCry"),TEXT("Crank"),TEXT("Catch"),TEXT("Lift")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Name,Name);
        BayClips.Add(FName(Name),LoadObject<USoundBase>(nullptr,*Path));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty())continue;
        const FName Name=It->Tags[0];
        if (Name.ToString().StartsWith(TEXT("Lab"))) LabPieces.Add(Name,FMovingPart{*It,It->GetActorTransform()});
    }
    for (int I=0;I<4;++I) {
        LabInputs.Add(LabNumber(TEXT("Pane"),I),{LabSite::Pane,I});
        LabInputs.Add(LabNumber(TEXT("Door"),I),{LabSite::Door,I});
        for (int Side:{-1,1})for (auto Stem:{TEXT("DoorGrip"),TEXT("Press")})
            LabInputs.Add(FName(FString::Printf(TEXT("Lab%s%d_%d"),Stem,I,Side)),{LabSite::Door,I});
        if (I<3) {
            LabInputs.Add(LabNumber(TEXT("File"),I),{LabSite::File,I});
            LabInputs.Add(LabNumber(TEXT("Tray"),I),{LabSite::Bath,I});
            LabInputs.Add(LabNumber(TEXT("Phone"),I),{LabSite::Phone,I});
        }
        if (I<2)LabInputs.Add(LabNumber(TEXT("Drum"),I),{LabSite::Spool});
    }
    LabInputs.Add(TEXT("LabCord"),{LabSite::Cord});
    LabInputs.Add(TEXT("LabGlass"),{LabSite::Glass});
    LabInputs.Add(TEXT("LabCamera"),{LabSite::Glass});
    LabInputs.Add(TEXT("LabBag"),{LabSite::Bag});
    LabInputs.Add(TEXT("LabSlot"),{LabSite::Slot});
    for (auto Name:{TEXT("LabScreen"),TEXT("LabShade"),TEXT("LabShadeBack")})LabInputs.Add(Name,{LabSite::Shade});
    LabInputs.Add(TEXT("LabSpool"),{LabSite::Spool});
    LabInputs.Add(TEXT("LabLens"),{LabSite::Lens});
    LabInputs.Add(TEXT("LabView"),{LabSite::Lens});
    LabInputs.Add(TEXT("LabReader"),{LabSite::Gate});
    LabInputs.Add(TEXT("LabTest"),{LabSite::Test});
    Lab.Seed(FMath::RandRange(0,5),FMath::RandRange(0,2),FMath::RandRange(0,2));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) Lab.Seed(3,1,2);
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck")))Lab.Seed(2,2,0);
#endif
    // Sample the whole ring, including both sides of every moving partition.
    for (double& F:Lab.Panel)F=1.;
    Lab.Gate=Lab.Cover=1.;
    PoseOffice();
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (!Hunter || (HasAuthority() && !Hunter->StartOffice(GetPawn())))UE_LOG(LogTemp,Error,TEXT("Missing duller and film lab patrol"));
    for (double& F:Lab.Panel)F=0.;
    Lab.Gate=Lab.Cover=0.;
    Say(TEXT("Level 4    废弃办公室    /    查两扇黑窗。透光的别碰。"),6.f);
#if WITH_EDITOR
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw) {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        if (Shot==TEXT("Reception"))View({-362,-138,160},-2,13);
        else if (Shot==TEXT("BlindTest"))View({104,-1160,154},-4,-37);
        else {
            Lab.Stamped=Lab.Dark;
            Lab.Step=Progress::Files;Lab.Slat=1.;
            if (Shot==TEXT("GroundGlass"))View({1031,67,158},-2,-9);
            if (Shot==TEXT("Files"))View({1966,5,151},-4,0);
            if (Shot==TEXT("Safelight"))View({3445,-685,160},-7,-134);
            if (Shot==TEXT("DeskLamp") || Shot==TEXT("DeskPrinter") || Shot==TEXT("DeskFrame")) {
                Lab.Line=Shot==TEXT("DeskLamp")?0:Shot==TEXT("DeskPrinter")?1:2;
                Lab.Wash=3;Lab.Shaded=true;Lab.Cover=1.;
                Lab.Step=Progress::Switchboard;
                View({4693,-992,173},1.2,0);
            }
            if (Shot==TEXT("ContactSheet")) {
                Lab.Wash=3;Lab.Shaded=true;Lab.Cover=1.;
                Lab.Step=Progress::Switchboard;
                View({4411,-1254,162},-6,31);
            }
            if (Shot==TEXT("Switchboard")) {
                Lab.Step=Progress::Switchboard;
                NextPhone=Lab.Clock+3.4;
                View({3019,755,164},-3,69);
            }
            if (Shot==TEXT("HalfFrame")) {
                Lab.Step=Progress::Align;
                View({4664,1111,90},11.7,24);
            }
            if (Shot==TEXT("Duller")) {
                Lab.Panel[2]=.69;
                Hunter->Portrait({3186,225,0},FRotator(0,92,0));
                View({3158,735,151},-5,-87);
            }
            if (Shot==TEXT("Airside")) {
                Lab.Step=Progress::Passage;Lab.Gate=1.;
                View({5351,158,165},-4,14);
            }
        }
    }
#endif
    PoseOffice();
#if WITH_EDITOR
    // Wait until render proxies have seen the selected slats and bars.
    if (Portrait && (Shot==TEXT("GroundGlass") || Lab.Wash==3)) {
        FTimerHandle Warm;
        GetWorldTimerManager().SetTimer(Warm,this,&ADADesk::ExposeOffice,.47f,false);
        if (Lab.Wash==3) {
            FTimerHandle Fix;
            GetWorldTimerManager().SetTimer(Fix,this,&ADADesk::PrintOfficeDesk,.79f,false);
        }
    }
#endif
}

void ADADesk::ExposeOffice() {
    // Photograph the actual illuminated code from the registration camera.
    // Its texture is retained on both pieces of glass; no recursive reflection
    // or extra render pass runs in the normal exploration loop.
    if (!FApp::CanEverRender())return;
    if (!PlateCamera) {
        Negative=NewObject<UTextureRenderTarget2D>(this);
        Negative->InitCustomFormat(896,560,PF_FloatRGBA,true);
        Negative->ClearColor=FLinearColor::Black;
        Negative->UpdateResourceImmediate();
        PlateCamera=NewObject<USceneCaptureComponent2D>(this);
        PlateCamera->TextureTarget=Negative;
        PlateCamera->FOVAngle=22.f;
        PlateCamera->CaptureSource=ESceneCaptureSource::SCS_FinalColorHDR;
        PlateCamera->bCaptureEveryFrame=false;
        PlateCamera->bCaptureOnMovement=false;
        PlateCamera->SetWorldLocationAndRotation({1375,0,172},FRotator(3.1,180,0));
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)PlateCamera->HideActorComponents(*It);
        PlateCamera->RegisterComponent();
        for (auto Name:{TEXT("LabPhoto"),TEXT("LabPrint")}) {
            auto* A=LabPart(Name);
            if (auto* C=A?A->FindComponentByClass<UStaticMeshComponent>():nullptr)
                if (auto* Material=C->CreateDynamicMaterialInstance(0))
                    Material->SetTextureParameterValue(TEXT("Exposure"),Negative);
        }
    }
    PlateCamera->CaptureSceneDeferred();
}

void ADADesk::PrintOfficeDesk() {
    // A second exposure replaces just the emulsion in the fixing room. The
    // registration glass still shows the original negative. Never send pixels
    // over the network or let a waiting partner stand in front of the clue.
    if (!FApp::CanEverRender() || DeskPrint || Lab.Wash<3)return;
    auto* Sheet=LabPart(TEXT("LabPrint"));
    auto* Mesh=Sheet?Sheet->FindComponentByClass<UStaticMeshComponent>():nullptr;
    if (!Mesh)return;
    DeskPrint=NewObject<UTextureRenderTarget2D>(this);
    DeskPrint->InitCustomFormat(768,512,PF_FloatRGBA,true);
    DeskPrint->ClearColor=FLinearColor::Black;
    DeskPrint->UpdateResourceImmediate();
    auto* View=NewObject<USceneCaptureComponent2D>(this);
    View->TextureTarget=DeskPrint;
    View->CaptureSource=ESceneCaptureSource::SCS_FinalColorHDR;
    View->bCaptureEveryFrame=false;
    View->bCaptureOnMovement=false;
    View->FOVAngle=48.f;
    View->SetWorldLocationAndRotation({2929.+317.*Lab.Line,1606.,162.},FRotator(-19.,90.,0.));
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)View->HideActorComponents(*It);
    for(TActorIterator<ADAPursuer> It(GetWorld());It;++It)View->HideActorComponents(*It);
    View->RegisterComponent();
    auto* Ink=Cast<UMaterialInstanceDynamic>(Mesh->GetMaterial(0));
    if (!Ink)Ink=Mesh->CreateDynamicMaterialInstance(0);
    if (Ink)Ink->SetTextureParameterValue(TEXT("Exposure"),DeskPrint);
    View->CaptureSceneDeferred();
}

void ADADesk::RingOffice(int32 Extension,bool Crossed) {
    if (auto* Phone=LabPart(LabNumber(TEXT("Phone"),Extension)))
        BaySound(TEXT("Bell"),Phone->GetActorLocation(),Crossed?.76f:1.21f);
}

void ADADesk::PoseOffice() {
    auto Shift=[this](FName Key,FVector Delta) {
        const auto* Piece=LabPieces.Find(Key);
        if (auto* A=Piece?Piece->Actor.Get():nullptr) {
            const auto P=Piece->Rest.GetLocation()+Delta;
            if (!P.Equals(A->GetActorLocation(),.002))A->SetActorLocation(P);
        }
    };
    auto Reveal=[this](FName Key,bool Yes) {
        if (auto* A=LabPart(Key);A && A->IsHidden()==Yes)A->SetActorHiddenInGame(!Yes);
    };
    for (int I=0;I<5;++I) {
        const double Depth=DAOffice::Ease(I==4?Lab.Cover:Lab.Slat);
        const double Height=(I<4 && Lab.Black(I)?.079:.237);
        const auto Name=LabNumber(TEXT("Blind"),I);
        if (auto* A=LabPart(Name)) {
            const double Size=Height+(1.-Height)*Depth;
            const auto Scale=LabPieces.FindChecked(Name).Rest.GetScale3D()*FVector(1,1,Size);
            if (!A->GetActorScale3D().Equals(Scale,.0002))A->SetActorScale3D(Scale);
            Shift(Name,{0,0,(1.-Size)*215.});
        }
        const bool Sealed=I<4 && Lab.Black(I);
        if (auto* A=LabPart(LabNumber(TEXT("Sun"),I)))
            if (auto* L=A->FindComponentByClass<ULightComponent>()) {
                L->SetVisibility(!Sealed);
                L->SetIntensity(float((I==4?3760.:4370.)*3.8*(1.-.87*Depth)));
            }
        if (I==4)continue;
        Reveal(LabNumber(TEXT("Dark"),I),Sealed);
        Reveal(LabNumber(TEXT("Sky"),I),!Sealed);
        Reveal(LabNumber(TEXT("Day"),I),!Sealed && Depth<.92);
        Reveal(LabNumber(TEXT("Checked"),I),Lab.Marked(I));
        const FVector Door(219.*DAOffice::Ease(Lab.Panel[I]),0,0);
        Shift(LabNumber(TEXT("Door"),I),Door);
        for (int S:{-1,1})Shift(FName(FString::Printf(TEXT("LabDoorGrip%d_%d"),I,S)),Door);
        if (I==3)continue;
        Reveal(LabNumber(TEXT("Bar"),I),Lab.Step>=Progress::Exposure && I<=Lab.File);
        const FVector Pull(I==Lab.File && Lab.Step>=Progress::Loading?-21.:0.,0,0);
        Shift(LabNumber(TEXT("Slide"),I),Pull);
        Shift(LabNumber(TEXT("SlideFront"),I),Pull);
        for (int D:{-1,1}) {
            Shift(FName(FString::Printf(TEXT("LabSlidePin%d_%d"),I,14*D)),Pull);
            Shift(FName(FString::Printf(TEXT("LabSlideSide%d_%d"),I,49*D)),Pull);
        }
        const bool Ring=I==Lab.LitPhone(NextPhone-Lab.Clock);
        Reveal(LabNumber(TEXT("Ring"),I),Ring);
        if (auto* A=LabPart(LabNumber(TEXT("Bell"),I)))
            if (auto* L=A->FindComponentByClass<ULightComponent>())L->SetVisibility(Ring);
    }
    const FVector Curtain(0,0,155.*DAOffice::Ease(Lab.Cover));
    Shift(TEXT("LabScreen"),Curtain);Shift(TEXT("LabScreenGrip"),Curtain);
    Shift(TEXT("LabTab"),{0,Lab.BagOpen?29.:0.,0});
    Reveal(TEXT("LabPhoto"),Lab.Step>=Progress::Files);
    Reveal(TEXT("LabPrint"),Lab.Wash>0);
    Reveal(TEXT("LabBorder"),Lab.Wash>0);
    Reveal(TEXT("LabCrash"),Lab.Broken());
    Reveal(TEXT("LabGate"),Lab.Step>=Progress::Passage);
    const FVector Gate(0,0,276.*DAOffice::Ease(Lab.Gate));
    Shift(TEXT("LabPassGate"),Gate);
    for (int I=0;I<3;++I) Shift(LabNumber(TEXT("PassGateLine"),I),Gate);
    if (Lab.Playing)for (int I=0;I<2;++I) {
        const auto Key=LabNumber(TEXT("Drum"),I);
        if (auto* A=LabPart(Key)) {
            const auto Delta=FQuat(FVector::YAxisVector,-Lab.Reel*2.*PI*(I?1.:1.5));
            const FVector Centre=LabPieces.FindChecked(Key).Rest.GetLocation()+FVector(0,0,21.12);
            A->SetActorLocationAndRotation(Centre-Delta.RotateVector({0,0,21.12}),Delta*LabPieces.FindChecked(Key).Rest.GetRotation());
        }
    }
    if (Lab.Gate>0.)for (int I=0;I<19;++I)
        Shift(LabNumber(TEXT("Belt"),I),{-std::fmod(Lab.Clock*115.,120.),0,0});
}

void ADADesk::UseOffice(AActor* Target,ADADesk* Caller) {
    const auto A=LabAction(Target);
    if (!Target || !OfficePrompt(Target))return;
    const FVector At=Target->GetActorLocation();
    const auto E=Lab.Use(A,(Caller?Caller:this)->LabPosition());
    if(E==Outcome::None)return;
    const uint8 Device=uint8(Lab.Step)|((A.At==LabSite::Gate)<<4)|((Lab.Dark==Lab.Stamped)<<5)|
        (Lab.BagOpen<<6)|((A.At==LabSite::Door && Lab.Open[A.Index])<<7);
    const bool Personal=E==Outcome::Locked || E==Outcome::Light || E==Outcome::Low || E==Outcome::OffAxis;
    if(Personal && Caller && Caller!=this) {
        Caller->ClientScene(Device,uint8(E),At);
        return;
    }
    if(E==Outcome::Fix)NextPhone=Lab.Clock;
    OfficeCue(Device,E,At);
    if(!Personal)SceneCue(Device,uint8(E),At);
    PoseOffice();
    if(E==Outcome::Print)ExposeOffice();
    if(E==Outcome::Fix)PrintOfficeDesk();
    if(Hunter && (E==Outcome::Cover || E==Outcome::Slide || E==Outcome::Unlatch))Hunter->Reconsider();
}

void ADADesk::OfficeCue(uint8 Device,Outcome E,FVector At) {
    const auto Step=DAOffice::Stage(Device&15);
    auto Noise=[&](FName Sound,const TCHAR* Text,float Range=4980.f) {
        BaySound(Sound,At);
        if (HasAuthority() && Hunter) Hunter->Hear({At.X,At.Y,0},Range);
        Say(Text,3.f);
    };
    switch(E) {
    case Outcome::None:return;
    case Outcome::Locked:
        BaySound(TEXT("Relay"),At);
        if (Device&16) Say(TEXT("读卡器在等登机牌。"),2.f);
        else if (Step==Progress::Windows) Say((Device&32)?
            TEXT("前台的百叶开关通电了。"):TEXT("两扇黑窗上都要留个记号。"),2.5f);
        else if (Step==Progress::Exposure) Say(TEXT("前台的相机还没拍。"),2.1f);
        else if (Step==Progress::Files) Say(TEXT("柜门上的铜条和照片上对得上。"),2.2f);
        else if (Step==Progress::Loading) Say(TEXT("红灯那边有装片台。"),2.f);
        else if (Step==Progress::Washing) Say(TEXT("得先把照片洗出来。"),2.f);
        else if (Step==Progress::Switchboard) Say(TEXT("隔壁有电话在响。"),2.f);
        else if (Step==Progress::Tape) Say(TEXT("录音带还在机子上。"),2.f);
        return;
    case Outcome::Glare:Noise(TEXT("GlassHit"),TEXT("亮窗被敲响了。脚步声正往这边来。"),8750);break;
    case Outcome::Stamp:BaySound(TEXT("Snap"),At);Say(TEXT("窗框上亮了一点黄灯。还有一扇黑窗。"),2.9f);break;
    case Outcome::Both:BaySound(TEXT("Relay"),At);Say(TEXT("两处都亮了。回前台落帘。"),3.f);break;
    case Outcome::Lower:BaySound(TEXT("Drape"),At);Say(TEXT("百叶落下了。照相机的快门弹了出来。"),3.1f);break;
    case Outcome::Print:BaySound(TEXT("Snap"),At);
        Say(TEXT("玻璃上拍到了几道亮痕。看看隔断后面的底片柜。"),3.6f);break;
    case Outcome::Empty:Noise(TEXT("Catch"),TEXT("空的。看看柜锁上有几条铜片。"));break;
    case Outcome::Negative:BaySound(TEXT("Pages"),At);Say(TEXT("拿到原片了。红灯那边有暗袋。"),3.4f);break;
    case Outcome::Light:BaySound(TEXT("Relay"),At);Say(TEXT("手电照到片子了，先关掉。"),2.f);break;
    case Outcome::OpenBag:BaySound(TEXT("Drape"),At);Say(TEXT("拉链开了。装片口在桌下。"),2.7f);break;
    case Outcome::Low:Say((Device&64)?TEXT("蹲下才能把片盒推到底。"):TEXT("先拉开台上的暗袋。"),2.3f);break;
    case Outcome::Loaded:BaySound(TEXT("Crank"),At);Say(TEXT("装好了。去隔壁洗印间，过窗时小心漏光。"),4.f);break;
    case Outcome::Cover:BaySound(TEXT("Drape"),At);Say(TEXT("百叶遮住了光。隔板收上去了。"),2.6f);break;
    case Outcome::Spoil:Noise(TEXT("Puddle"),TEXT("相纸糊了。换一张，先显影。"));break;
    case Outcome::Image:BaySound(TEXT("Puddle"),At);Say(TEXT("影子出来了。冲掉药水。"),2.4f);break;
    case Outcome::Rinse:BaySound(TEXT("Puddle"),At);Say(TEXT("水清了。可以定影了。"),2.3f);break;
    case Outcome::Fix:BaySound(TEXT("Pages"),At);Say(TEXT("照片里有张办公桌。隔壁的电话响了。"),3.f);break;
    case Outcome::Static:Noise(TEXT("Static"),TEXT("串线了。听筒里全是杂音。"),3230);break;
    case Outcome::Live:BaySound(TEXT("DeckTape"),At);Say(TEXT("听筒里是倒带声。去旁边的录音间。"),3.5f);break;
    case Outcome::Start:BaySound(TEXT("DeckTape"),At);Say(TEXT("在玻璃碎的那一段按停。"),2.5f);break;
    case Outcome::Miss:BaySound(TEXT("Crank"),At);Say(TEXT("没录上。按播放键再来一遍。"),2.5f);break;
    case Outcome::Cut:BaySound(TEXT("Snap"),At);Say(TEXT("机子吐出一张相纸。去旁边的镜头下套印。"),3.6f);break;
    case Outcome::OffAxis:Say(TEXT("蹲在白十字上，让两个半圆合拢。"),3.f);break;
    case Outcome::Pass:Noise(TEXT("Crank"),TEXT("登机牌印好了。廊桥的读卡器就在门外。"),9300.f);break;
    case Outcome::Unlatch:BaySound(TEXT("Lift"),At);Say(TEXT("闸门开了。步道在往回走。"),3.1f);break;
    case Outcome::Slide:BaySound((Device&128)?TEXT("OpenLatch"):TEXT("ShutLatch"),At);break;
    case Outcome::Divert:Noise(TEXT("Static"),TEXT("广播在试音。"),9700.f);break;
    }
}

void ADADesk::ResetOffice() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Lab.Retry();
    const FVector Safe[]={{-337,-143,94},{943,118,94},{3096,-1441,94},{4339,-1179,94},{3339,1178,94},{4192,1061,94}};
    int I=Lab.Step>=Progress::Align?5:Lab.Step>=Progress::Tape?4:Lab.Step>=Progress::Switchboard?3:
          Lab.Step>=Progress::Washing?2:Lab.Step>=Progress::Files?1:0;
    if (Hunter) {
        Hunter->BreakOff();
        while (I>0 && FVector::Dist2D(Safe[I],Hunter->GetActorLocation())<915.)--I;
    }
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Agent->UnCrouch();
    Agent->SetActorLocation(Safe[I],false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-3,I==4?31:4,0));
    RetryAt=0.f;
    BeamPane=-1;
    BeamTime=0.;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.41f,FLinearColor::Black,true,false);
    PoseOffice();
}

void ADADesk::WatchPane(ADADesk* Reader,const DAOffice::Operator& P,float Dt) {
    auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
    const FVector Eye(P.X,P.Y,P.Eye);
    const auto Look=Reader->IsLocalController()?Agent->Eye->GetForwardVector():Reader->GetControlRotation().Vector();
    if (P.Lit && Lab.Step==Progress::Windows) {
        FHitResult Hit;
        GetWorld()->LineTraceSingleByChannel(Hit,Eye,Eye+Look*1290.,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
        const auto A=LabAction(Hit.GetActor());
        const int I=A.At==LabSite::Pane && Lab.Black(A.Index) && !Lab.Marked(A.Index)?A.Index:-1;
        if (Reader->BeamPane!=I)Reader->BeamTime=0.;
        Reader->BeamPane=I;
        if (I>=0 && (Reader->BeamTime+=Dt)>=.78)UseOffice(Hit.GetActor(),Reader);
    } else {Reader->BeamPane=-1;Reader->BeamTime=0.;}
}

void ADADesk::TickOffice(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || !(Dt>0.f) || Lab.Step==Progress::End)return;
    if (GetWorld()->GetTimeSeconds()>Until)Feedback.Reset();
    TArray<DAOffice::Visitor,TInlineAllocator<4>> Visitors;
    for(auto* Reader:LivingReaders()) {
        const auto Pose=Reader->LabPosition();
        Visitors.Add(DAOffice::Visitor{Pose,&Reader->Lab.Leak});
        WatchPane(Reader,Pose,Dt);
    }
    int Occupied=0;
    if (Hunter) {
        const auto H=Hunter->GetActorLocation();
        for (int I=0;I<4;++I)
            if (FMath::Abs(H.X-DAOffice::PortX(I))<157. && FMath::Abs(H.Y-DAOffice::PortY(I))<95.)Occupied|=1<<I;
    }
    const bool WasBroken=Lab.Broken();
    const double PreviousRing=NextPhone-Lab.Clock;
    // Static actors keep their last pose until an interaction or a moving
    // part needs them. Ordinary patrol ticks do not touch the five lights.
    bool Moving=Lab.Playing || Lab.Step==Progress::Passage ||
        (Lab.Step>Progress::Windows && Lab.Slat<1.) || (Lab.Shaded && Lab.Cover<1.);
    for (int I=0;I<4;++I)Moving|=Lab.Panel[I]!=(Lab.Open[I]?1.:0.);
    const int Leak=Lab.AdvanceGroup(Dt,Visitors.GetData(),Visitors.Num(),Occupied);
    if(Leak>=0) {
        const auto& Source=Visitors[Leak].Pose;
        const FVector Point(Source.X,Source.Y,Source.Eye);
        BaySound(TEXT("Crank"),Point);
        if(Hunter)Hunter->Hear({Point.X,Point.Y,0},5590.f);
        Say(TEXT("漏光了，卷片器在响。"),2.f);
        SceneCue(255,0,Point);
    }
    if (Lab.Step==Progress::Switchboard && Lab.Clock>=NextPhone) {
        RingOffice(Lab.Line,false);
        NextPhone=Lab.Clock+DAOffice::Route::Cycle;
    } else if (Lab.EchoBegins(PreviousRing,NextPhone-Lab.Clock))RingOffice(Lab.Crossed(),true);
    if (Moving || Lab.LitPhone(PreviousRing)!=Lab.LitPhone(NextPhone-Lab.Clock))PoseOffice();
    if (Lab.Step==Progress::End) {TravelTo(TEXT("/Game/Generated/L036"));return;}
    if (!WasBroken && Lab.Broken()) {
        if (auto* Deck=LabPart(TEXT("LabSpool")))BaySound(TEXT("GlassHit"),Deck->GetActorLocation());
    }
    if(InCrew()){HuntShift(Dt,Hunter,Quarry);return;}
    const auto P=LabPosition();
    const FVector Eye=Agent->Eye->GetComponentLocation();
    const FVector Look=Agent->Eye->GetForwardVector();
    if (Lab.Gate>.1 && DAOffice::OnWalk(P.X,P.Y) && Agent->GetCharacterMovement()->IsMovingOnGround()) {
        Agent->AddActorWorldOffset({-115.*Dt,0,0},true);
    }
    const auto Feet=Agent->GetActorLocation()-FVector(0,0,Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    if (Hunter && Hunter->Advance(Dt,{Feet,Eye,false,false,Look,P.Lit,Agent->GetVelocity().Size2D()})) {
        RetryAt=GetWorld()->GetTimeSeconds()+2.34f;
        Agent->GetCharacterMovement()->StopMovementImmediately();
        BaySound(TEXT("DullerCry"),Eye);
        Say(TEXT("背对它时，它跑得更快。"),2.1f);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.29f,FLinearColor::Black,true,true);
    }
}

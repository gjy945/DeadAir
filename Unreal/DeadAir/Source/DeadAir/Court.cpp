#include "DAStation.h"
#include "Components/BoxComponent.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/SceneCaptureComponent2D.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/TextureRenderTarget2D.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using YEvent=DACourt::Event;
using YView=DACourt::View;
FName YardId(const TCHAR* Prefix,int Index) {
    return FName(*FString::Printf(TEXT("Y%s%d"),Prefix,Index));
}
FVector PicturePoint(int i) {return FVector(-2214.,600.*(i-1),1533.);}
constexpr double ClockY=-2679.;
constexpr double ClockZ=1060.;

// The shipped room kit uses the same tag for every fill. Select only the
// practical sources over the desks, the trolley and the developing tray.
FName CourtPractical(AActor& Fixture,FName Key) {
    if(Key!=TEXT("Infirmary") && Key!=TEXT("DarkRed"))return NAME_None;
    auto* Light=Fixture.FindComponentByClass<UPointLightComponent>();
    if(!Light)return NAME_None;
    const FVector At=Fixture.GetActorLocation();
    const bool Phone=At.Equals(FVector(-1750,-2790,188),1.);
    const bool Desks=At.Equals(FVector(-1438,-2717,383),1.);
    const bool Trolley=At.Equals(FVector(-339,2521,1255),1.);
    if(!Phone && !Desks && !Trolley && Key!=TEXT("DarkRed"))return NAME_None;
    const bool Tube=Desks || Trolley;
    if(Tube)Light->SetWorldRotation(FRotator(90,Desks?90:0,0));
    Light->SetSourceLength(Tube?117.f:6.f);
    Light->SetSourceRadius(Tube?5.f:7.f);
    Light->SetSoftSourceRadius(Tube?12.f:9.f);
    Light->SetSpecularScale(Phone?.68f:.83f);
    Light->SetVolumetricScatteringIntensity(.42f);
    Light->SetCastShadows(true);
    Light->ContactShadowLengthInWS=true;
    Light->ContactShadowLength=12.f;
    if(Phone) {
        Light->SetIntensity(314.f);
        Light->SetAttenuationRadius(318.f);
    }
    Light->MarkRenderStateDirty();
    return FName(Phone?TEXT("YCallLight"):Desks?TEXT("YDeskLight"):
                 Trolley?TEXT("YBedLight"):TEXT("YTrayLight"));
}
}

void ADADesk::StartCourt() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    Yard.Phone=FMath::RandRange(0,2);
    const int Hours[]={2,5,9};
    Yard.Hour=Hours[FMath::RandRange(0,2)];
    Yard.Lights=FMath::RandRange(1,7);
    Yard.Flip=FMath::RandRange(0,2);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=144.f;
    Echo.FalloffDistance=2660.f;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionLowPassFilterFrequency=1820.f;
    Echo.OcclusionVolumeAttenuation=.63f;
    for(const auto Cue:{TEXT("DullerBreath"),TEXT("DullerCry"),TEXT("Bell"),TEXT("Crank"),TEXT("Snap"),
          TEXT("Chain"),TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("DeckTape"),TEXT("Drape"),TEXT("Pages"),
          TEXT("Runoff"),TEXT("Puddle"),TEXT("Tilt"),TEXT("Relay"),TEXT("GlassHit"),TEXT("Buzz")}) {
        auto Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        if(It->Tags.IsEmpty())continue;
        const FName Key=It->Tags[0];
        const FName Lamp=CourtPractical(**It,Key);
        if(!Lamp.IsNone())ErgParts.Add(Lamp,{*It,It->GetActorTransform()});
        if(Key!=TEXT("Torch") && !Key.ToString().StartsWith(TEXT("Y")))continue;
        ErgParts.Add(Key,{*It,It->GetActorTransform()});
        if(Key.ToString().StartsWith(TEXT("YHook"))) {
            // The receiver shakes up to 1.97 cm. Keep its use trace at the
            // cradle so network delay cannot move a thin edge off the ray.
            // This volume ignores feet and never reaches behind the desk.
            FVector Mid,Radius;
            It->GetActorBounds(true,Mid,Radius);
            auto* Cradle=NewObject<UBoxComponent>(*It);
            Cradle->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Cradle->SetGenerateOverlapEvents(false);
            Cradle->SetCanEverAffectNavigation(false);
            Cradle->SetCollisionResponseToAllChannels(ECR_Ignore);
            Cradle->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Cradle->SetBoxExtent(Radius+FVector(.5,.5,1.5));
            Cradle->SetupAttachment(It->GetRootComponent());
            Cradle->SetAbsolute(true,true,true);
            Cradle->SetWorldLocation(Mid+FVector(0,0,1));
            Cradle->RegisterComponent();
        }
    }
    SetControlRotation(FRotator(-8,-13,0));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Chain=FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"));
    if (Portrait || Chain || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) {
        Yard.Phone=Chain?0:2;
        Yard.Hour=Chain?9:2;
        Yard.Lights=Chain?6:2;
        Yard.Flip=Chain?0:2;
    }
    if(Portrait) {
        auto View=[&](FVector At,double Pitch,double Yaw) {
            Agent->SetActorLocation(At-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        if(Shot==TEXT("AtriumRain"))View({-1776,550,165},12.,-14.);
        if(Shot==TEXT("CloudPrint"))View({-1460,-683,160},1.,143.);
        if(Shot==TEXT("CallRoom")) {
            Yard.Camera=Yard.Image=true;Yard.Doors[0].Angle=1.;
            View({-886,-2612,158},-3.,-166.);
        }
        if(Shot==TEXT("WardStairs"))View({-872,-2698,160},19.,1.);
        if(Shot==TEXT("GlassWalk"))View({1168,-1733,1063},-4.,104.);
        if(Shot==TEXT("BorrowedTime")) {
            View({1200,0,1063},-7.,179.);
            CourtView(YView::Clock);
            Yard.Zoom=1.;
            Agent->Eye->SetFieldOfView(33.);
        }
        if(Shot==TEXT("BrakeFoot") || Shot==TEXT("WardCover")) {
            Yard.Bed=.499;Yard.Rolls=true;
            PaneVisitor.X=4.;
            if(Shot==TEXT("BrakeFoot"))View({139,2580,1014},-13.,-120.);
            else View({-211,2683,1062},-2.,-70.);
        }
        if(Shot==TEXT("Visitors")) {
            PaneVisitor.X=10.;PaneVisitor.Reach=.75;Yard.Bed=.863;
            View({169,2654,1060},2.,-112.);
        }
        if(Shot==TEXT("WardRed")) {
            Yard.Lights=0;Yard.Printed=true;Yard.Dark=1.;
            View({134,3156,1065},-10.,126.);
        }
        if(Shot==TEXT("MissingPane")) {
            Yard.Printed=true;Yard.Dark=1.;
            View({-1160,0,1512},-1.,172.);
            CourtView(YView::Compare);
        }
        if(Shot==TEXT("EveningTide")) {
            Yard.Solved=true;Yard.Reveal=1.;
            View({-1327,-2310,1510},-2.,-85.);
        }
    }
#endif
    BehindGlass=GetWorld()->SpawnActor<ADAPursuer>();
    Witness=GetWorld()->SpawnActor<ADAPursuer>();
    if(!BehindGlass || !BehindGlass->StartReflection(Agent,{PaneVisitor.X,2100,972},FRotator(0,90,0)) ||
       !Witness || !Witness->StartReflection(Agent,PicturePoint(Yard.Flip)+FVector(-64.,0.,-111.),FRotator::ZeroRotator)) {
        UE_LOG(LogTemp,Error,TEXT("Missing court window performances"));
        return;
    }
    Witness->SetActorHiddenInGame(true);
    PoseCourt(0);
#if WITH_EDITOR
    if(Portrait && Yard.Printed) {
        FTimerHandle Warm,Turn;
        GetWorldTimerManager().SetTimer(Warm,this,&ADADesk::CaptureCourt,.45f,false);
        GetWorldTimerManager().SetTimer(Turn,FTimerDelegate::CreateWeakLambda(this,[this](){
            Yard.Changed=true;
            PoseCourt(0.);
        }),1.14f,false);
    }
#endif
}

bool ADADesk::CourtFrame() const {
    const auto* Agent=Cast<ADAOperator>(GetPawn());
    return Agent && CourtExposure(Agent,Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

bool ADADesk::CourtExposure(const AActor* Agent,FVector Eye,FVector Sight)const {
    if(!Yard.Camera || Yard.Image || !Yard.Entry())return false;
    if(Eye.X>300 || Eye.X< -2135 || FMath::Abs(Eye.Y)>1250 || Eye.Z>410.)return false;
    const FVector Centre(-2174,0,185);
    if(FVector::DotProduct((Centre-Eye).GetSafeNormal(),Sight)<.983)return false;
    return !GetWorld()->LineTraceTestByChannel(Eye,Centre,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
}

static int YardHourAt(FVector From,FVector Axis) {
    if(Axis.X<.1)return -1;
    const auto Hit=From+Axis*((2030.-From.X)/Axis.X);
    return DACourt::Sector(Hit.Y-ClockY,Hit.Z-ClockZ);
}

static int YardPaneAt(FVector From,FVector Axis) {
    if(Axis.X>-.14)return -1;
    const auto Hit=From+Axis*((-2214.-From.X)/Axis.X);
    for(int i=0;i<3;++i) {
        const auto D=Hit-PicturePoint(i);
        if(FMath::Abs(D.Y)<122 && FMath::Abs(D.Z)<135)return i;
    }
    return -1;
}

int ADADesk::CourtHour()const {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    return YardHourAt(Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

int ADADesk::CourtPane()const {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    return YardPaneAt(Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

UTexture* ADADesk::CourtPrint() const {
    return InCourt && Yard.Mode==YView::Compare?Negative.Get():nullptr;
}

const TCHAR* ADADesk::CourtPrompt(const AActor* Target) const {
    if(!InCourt || Yard.Done)return nullptr;
    if(Yard.Mode==YView::Clock)return TEXT("放下镜头");
    if(Yard.Mode==YView::Compare)return CourtPane()>=0 && Yard.Changed?TEXT("选这扇窗"):TEXT("收起相片");
    if(CourtFrame())return TEXT("拍下云桥");
    if(!Target || Target->IsHidden() || Target->Tags.IsEmpty())return nullptr;
    const auto Key=Target->Tags[0];
    if(Key==TEXT("YCamera") && !Yard.Camera)return TEXT("拿相机");
    if(Key==TEXT("YProofSpare") && !Yard.Entry() && !Yard.Image)return Yard.Camera?TEXT("拿备用相片"):TEXT("查看相片");
    for(int i=0;i<2;++i)if(Key==YardId(TEXT("Leaf"),i))return Yard.Doors[i].Open?TEXT("关门"):TEXT("开门");
    for(int i=0;i<3;++i) {
        if(Key==YardId(TEXT("Hook"),i) && !Yard.Called)return TEXT("接听");
        if(Key==YardId(TEXT("Knob"),i) && !Yard.Printed)return TEXT("切换灯路");
    }
    if(Key==TEXT("YClockLens"))return TEXT("看庭院里的钟");
    if(Key==TEXT("YDial") && !Yard.Timed)return CourtHour()<0?TEXT("瞄准钟面刻度"):TEXT("拨到这里");
    if(Key==TEXT("YBed") || Key==TEXT("YBlanket") || Key==TEXT("YBar"))
        return Yard.Rolling()?TEXT("踩下刹车"):TEXT("松开推床刹车");
    if(Key==TEXT("YFilmTray") && !Yard.Printed)return TEXT("冲洗底片");
    if((Key==TEXT("YProbe") || Key==TEXT("YCase")) && !Yard.Solved)return TEXT("对照窗户");
    if(Key==TEXT("YSeaWindow") && Yard.Solved && Yard.Reveal>=.81)return TEXT("翻窗");
    if((Key==TEXT("YSeaBlind") || Key==TEXT("YSeaWindow")) && !Yard.Solved)return TEXT("掀窗帘");
    return nullptr;
}

FVector ADADesk::CourtOptics() const {
    // Both lenses are fixed to their tripods. View from the glass side
    // of the mount so the barrel, rail and player's hand cannot mask a clue.
    return Yard.Mode==YView::Clock?FVector(994,0,1042):FVector(-1406,0,1533);
}

void ADADesk::CourtView(YView Next) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    Move->StopMovementImmediately();
    Yard.Mode=Next;
    if(!IsLocalController()) {
        if(Next==YView::Walk)Move->SetMovementMode(MOVE_Walking);
        else Move->DisableMovement();
        return;
    }
    if(Next==YView::Walk) {
        Agent->SetActorHiddenInGame(false);
        SetControlRotation(CourtReturnAim);
        Agent->Eye->SetWorldLocationAndRotation(Agent->GetActorLocation()+FVector(0,0,Agent->bIsCrouched?47:70),CourtReturnAim);
        Agent->Eye->SetFieldOfView(83);
        Move->SetMovementMode(MOVE_Walking);
        Move->bForceNextFloorCheck=true;
        Yard.Zoom=0;
    } else {
        CourtReturnAim=GetControlRotation();
        CourtMoveReady=false;
        Move->DisableMovement();
        if(!InCrew())Agent->SetActorHiddenInGame(true);
        const FVector At=CourtOptics();
        const auto Aim=((Next==YView::Clock?FVector(0,0,19):PicturePoint(1))-At).Rotation();
        SetControlRotation(Aim);
        Agent->Eye->SetWorldLocationAndRotation(At,Aim);
        if(Next==YView::Compare)Agent->Eye->SetFieldOfView(88.f);
    }
}

void ADADesk::UseCourt(AActor* Target) {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    CourtOperate(Target,this,Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

void ADADesk::CourtOperate(AActor* Target,ADADesk* Reader,FVector Eye,FVector Sight) {
    if(Yard.Done)return;
    auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
    auto Act=[&](YEvent What){CourtEvent(What,Reader);};
    auto Tip=[&](const FString& Message,float Seconds=4.f){Reader->ClientInfo(Message,Seconds);};
    if(Reader->Yard.Mode==YView::Clock){Reader->CourtView(YView::Walk);return;}
    if(Reader->Yard.Mode==YView::Compare) {
        const int Index=YardPaneAt(Reader->CourtOptics(),Sight);
        if(Index<0 || !Yard.Changed){Reader->CourtView(YView::Walk);return;}
        const auto Result=Yard.CheckPrint(Index);
        if(Result==YEvent::Opened)for(auto* Peer:LivingReaders())
            if(Peer->Yard.Mode==YView::Compare)Peer->CourtView(YView::Walk);
        Act(Result);
        PoseCourt(0.);
        return;
    }
    if(CourtExposure(Agent,Eye,Sight)){Act(Yard.Picture(false));PoseCourt(0.);return;}
    if(!Target || Target->IsHidden() || Target->Tags.IsEmpty())return;
    const auto Key=Target->Tags[0];
    for(int i=0;i<2;++i)if(Key==YardId(TEXT("Leaf"),i)) {
        auto& Door=Yard.Doors[i];
        Door.Push(Agent->GetActorLocation().Y<ErgParts[Key].Rest.GetLocation().Y);
        JourneySound(Door.Open?TEXT("OpenLatch"):TEXT("ShutLatch"),Target->GetActorLocation(),.81f);
        return;
    }
    for(int i=0;i<3;++i) {
        if(Key==YardId(TEXT("Hook"),i)){Act(Yard.Answer(i));PoseCourt(0.);return;}
        if(Key==YardId(TEXT("Knob"),i)){Act(Yard.Switch(i));PoseCourt(0.);return;}
    }
    if(Key==TEXT("YCamera"))Act(Yard.Take());
    if(Key==TEXT("YProofSpare")) {
        if(Yard.Camera)Act(Yard.Picture(true));
        else Tip(TEXT("得拿上长凳上的相机，里面有胶卷。"));
    }
    if(Key==TEXT("YDial"))Act(Yard.SetClock(YardHourAt(Eye,Sight)));
    if(Key==TEXT("YClockLens")) {
        Reader->CourtView(YView::Clock);
        Tip(TEXT("从这里能看见木盘上的时针。"),3.f);
    }
    if(Key==TEXT("YBed") || Key==TEXT("YBlanket") || Key==TEXT("YBar"))Act(Yard.Brake());
    if(Key==TEXT("YFilmTray"))Act(Yard.Immerse());
    if(!Yard.Solved && (Key==TEXT("YProbe") || Key==TEXT("YCase"))) {
        if(!Yard.Printed)Tip(TEXT("相架是空的。楼下暗房有一盘显影液。"));
        else {
            Reader->CourtView(YView::Compare);
            Tip(TEXT("看看旧照片。哪一扇窗的帘子动过？"),4.);
        }
    }
    if((Key==TEXT("YSeaBlind") || Key==TEXT("YSeaWindow")) && !Yard.Solved)Tip(TEXT("拉绳连着桥上的三扇窗。"));
    if(Key==TEXT("YSeaWindow"))Act(Yard.Leave());
    PoseCourt(0.);
}

void ADADesk::CourtEvent(YEvent Result,ADADesk* Reader) {
    using E=YEvent;
    if(Result==E::None)return;
    if(!Reader)Reader=this;
    const auto Here=Reader->GetPawn()->GetActorLocation();
    auto Tell=[&](const FString& Message,float Seconds=4.f){
        if(!InCrew())Say(Message,Seconds);
        else if(Result==E::Before || Result==E::WrongPane || Result==E::DeadLine ||
                Result==E::Knock || Result==E::LightLeak)Reader->ClientInfo(Message,Seconds);
        else Announce(Message,Seconds);
    };
    auto Play=[&](FName Cue,float Amount=.76f){JourneySound(Cue,Here,Amount);};
    switch(Result) {
    case E::None:break;
    case E::Camera:
        Play(TEXT("Crank"));
        Tell(Yard.Entry()?TEXT("身后的窗里还有云。趁它没合上，拍下来。"):TEXT("云不见了。长桌上压着一张相片。"));break;
    case E::Negative:Play(TEXT("Snap"));Tell(TEXT("拍下来了。木门那边有电话在响。"));CourtRing=0;break;
    case E::Missed:Play(TEXT("Drape"));Tell(TEXT("窗里暗了。角落的长桌上还有张照片。"));break;
    case E::Spare:Play(TEXT("Pages"));Tell(TEXT("相纸上还能看见云桥。木门后有电话铃。"));CourtRing=0;break;
    case E::Before:
        if(!Yard.Image)Tell(TEXT("还缺一张入口的照片。"));
        else if(!Yard.Called)Tell(TEXT("楼下还有一部电话在响。"));
        else Tell(TEXT("楼梯口的钟还没对准。"));
        break;
    case E::DeadLine: {
        // The source file is a long electricity bed. Play only its tail
        // at the receiver so the next real ring remains audible.
        if(auto* Buzz=BayClips.FindRef(TEXT("Buzz")).Get())
            UGameplayStatics::PlaySoundAtLocation(this,Buzz,Here,.48f,1.f,FMath::Max(0.f,Buzz->GetDuration()-.54f),Machinery);
        Tell(TEXT("听筒里只有电流声。"),1.9);
        break;
    }
    case E::Line:
        if(auto* Cradle=Landmark(YardId(TEXT("Hook"),Yard.Phone)))JourneySound(TEXT("DeckTape"),Cradle->GetActorLocation(),.58f);
        Tell(TEXT("听筒下压着张纸条。把楼上的钟拨到院子里的时间。"),5.5);
        break;
    case E::WrongTime:Play(TEXT("Relay"));Tell(TEXT("时针卡住了。走到连廊中央，往下看。"),3.);break;
    case E::Clock:Play(TEXT("Chain"));Tell(TEXT("咔哒。桥对面的暗房通电了。"),3.5);break;
    case E::Wheel:
        Play(TEXT("OpenLatch"));
        if(Yard.Bed<=0. || Yard.Bed>=1.)Tell(TEXT("跟紧隔帘。再碰一下，床就停。"),3.);
        break;
    case E::Park:Play(TEXT("OpenLatch"));break;
    case E::Lamps:
        Play(TEXT("Snap"));
        Tell(!Yard.Lights?TEXT("白灯全熄了。红灯下面有药盘。"):TEXT("一只开关会牵动旁边的灯。"),2.35);break;
    case E::LightLeak:Play(TEXT("Pages"));Tell(TEXT("底片还没拆。得先关掉白灯。"),2.7);break;
    case E::Develop:
        CaptureCourt(); Play(TEXT("Puddle"));Tell(TEXT("三扇窗。把这张照片带到上层连廊的相架去。"),5.);break;
    case E::Swap:JourneySound(TEXT("Drape"),PicturePoint(Yard.Flip),.88f);break;
    case E::WrongPane:Play(TEXT("Pages"));Tell(TEXT("这扇窗跟照片上一样。"),2.);break;
    case E::Opened:Play(TEXT("Drape"));Tell(TEXT("走廊尽头的帘子卷起来了。能听见海浪。"));break;
    case E::Exit:TravelTo(TEXT("/Game/Generated/L048"));break;
    case E::Knock:
        JourneySound(TEXT("GlassHit"),BehindGlass->GetActorLocation(),.95f);Tell(TEXT("玻璃在响。看着它，往后退。"),1.75);break;
    case E::Retreat:JourneySound(TEXT("DullerBreath"),BehindGlass->GetActorLocation(),.91f);break;
    case E::Grab: {
        JourneySound(TEXT("DullerCry"),BehindGlass->GetActorLocation(),.91f);
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        if(InCrew()){DieHere(CastChecked<ADAOperator>(Reader->GetPawn()));break;}
        Agent->GetCharacterMovement()->StopMovementImmediately();
        if(PlayerCameraManager)PlayerCameraManager->StartCameraFade(1.f,0.f,.75f,FLinearColor(.018,.018,.017),true,false);
        Agent->SetActorLocation(FVector(1200,1980,993),false,nullptr,ETeleportType::TeleportPhysics);
        Agent->GetCharacterMovement()->bForceNextFloorCheck=true;
        Tell(TEXT("回到了连廊。让推床挡在窗户前面。"));
        break;
    }
    }
}

void ADADesk::CaptureCourt() {
    // The emulsion is exposed once. No second scene view is rendered in
    // the walking loop. The comparison frame retains the old blind heights.
    if(!FApp::CanEverRender() || PlateCamera)return;
    Negative=NewObject<UTextureRenderTarget2D>(this);
    Negative->InitCustomFormat(1080,675,PF_FloatRGBA,true);
    Negative->ClearColor=FLinearColor::Black;
    Negative->UpdateResourceImmediate();
    PlateCamera=NewObject<USceneCaptureComponent2D>(this);
    PlateCamera->TextureTarget=Negative;
    PlateCamera->FOVAngle=88.f;
    PlateCamera->CaptureSource=ESceneCaptureSource::SCS_FinalColorHDR;
    PlateCamera->bCaptureEveryFrame=false;
    PlateCamera->bCaptureOnMovement=false;
    PlateCamera->SetWorldLocationAndRotation({-1406,0,1533},FRotator(0,180,0));
    for(TActorIterator<ADAOperator> It(GetWorld());It;++It)PlateCamera->HideActorComponents(*It);
    PlateCamera->RegisterComponent();
    for(const auto Name:{TEXT("YPaper"),TEXT("YScreen")})if(auto* A=Landmark(Name))
        if(auto* M=A->FindComponentByClass<UStaticMeshComponent>())
            if(auto* Inst=M->CreateDynamicMaterialInstance(0))
                Inst->SetTextureParameterValue(TEXT("Exposure"),Negative);
    if(InCrew())PlateCamera->CaptureScene();
    else PlateCamera->CaptureSceneDeferred();
}

void ADADesk::PoseCourt(float Dt) {
    auto Hide=[&](FName Name,bool Hidden,bool Physical=false) {
        if(auto* A=Landmark(Name)) {
            if(A->IsHidden()!=Hidden)A->SetActorHiddenInGame(Hidden);
            if(Physical && A->GetActorEnableCollision()==Hidden)A->SetActorEnableCollision(!Hidden);
        }
    };
    auto MovePart=[&](FName Key,FVector Delta) {
        if(const auto* Part=ErgParts.Find(Key))if(auto* A=Part->Actor.Get())
            A->SetActorLocation(Part->Rest.GetLocation()+Delta);
    };
    Hide(TEXT("YCamera"),Yard.Camera,true);
    Hide(TEXT("YEntry"),!Yard.Entry(),true);
    Hide(TEXT("YProofSpare"),Yard.Entry() || Yard.Image,true);
    for(int i=0;i<2;++i) {
        const auto& D=Yard.Doors[i];
        const auto Key=YardId(TEXT("Leaf"),i);
        if(auto* Leaf=Landmark(Key)) {
            const auto Rest=ErgParts[Key].Rest.GetLocation();
            const FRotator Swing(0,103.*D.Direction*DACourt::Ease(D.Angle),0);
            const FVector Arm(63.8,0,0);
            Leaf->SetActorLocationAndRotation(Rest-Arm+Swing.RotateVector(Arm),Swing);
        }
    }
    const bool call=Yard.Image && !Yard.Called;
    // The bell lamp follows the live line even for a late join. Light the
    // phone and its surroundings for the whole call, without a strobe.
    if(auto* Source=Landmark(TEXT("YCallLight"))) {
        if(auto* Light=Source->FindComponentByClass<UPointLightComponent>()) {
            if(call) {
                if(const auto* Hook=ErgParts.Find(YardId(TEXT("Hook"),Yard.Phone))) {
                    const FVector At=Hook->Rest.GetLocation()+FVector(-78.,0.,131.);
                    if(!Source->GetActorLocation().Equals(At,.1))Source->SetActorLocation(At);
                }
            }
            if(Light->IsVisible()!=call)Light->SetVisibility(call);
        }
    }
    for(int i=0;i<3;++i) {
        const double beat=call && Yard.Phone==i && FMath::Fmod(Yard.Time,2.44)<1.19?1.:0.;
        MovePart(YardId(TEXT("Hook"),i),FVector(0,0,beat*(1.05+.92*FMath::Sin(42.*Yard.Time))));
        Hide(YardId(TEXT("Click"),i),!beat);
        const bool White=!!(Yard.Lights&(1<<i));
        Hide(YardId(TEXT("ClickStrip"),i),!White);
        const auto Lamp=YardId(TEXT("Safe"),i);
        if(auto* Fixture=Landmark(Lamp))
            if(auto* Light=Fixture->FindComponentByClass<ULightComponent>())
                if(Light->IsVisible()!=White)Light->SetVisibility(White);
        for(int j:{-1,1})Hide(FName(*(Lamp.ToString()+FString::FromInt(j))),!White);
        if(auto* Blind=Landmark(YardId(TEXT("Shutter"),i))) {
            const double Length=226.*Yard.Drop(i);
            Blind->SetActorScale3D(FVector(1.82,1.5,Length/111.5));
            Blind->SetActorLocation(FVector(-2246,(i-1)*600.,1646-Length));
        }
    }
    const double A=Yard.Hour*UE_PI/6.;
    if(auto* Short=Landmark(TEXT("YDiskHour")))
        Short->SetActorLocationAndRotation(FVector(-57.*FMath::Cos(A),-57.*FMath::Sin(A),19.),FRotator(0,30.*Yard.Hour,0));
    if(auto* Hand=Landmark(TEXT("YHand"))) {
        FQuat Rotate(FVector::ForwardVector,-Yard.SetTo*UE_PI/6.);
        Hand->SetActorLocationAndRotation(FVector(2020,ClockY,ClockZ)+Rotate.RotateVector(FVector(0,0,34)),Rotate);
    }
    for(const auto Tag:{TEXT("YBed"),TEXT("YBlanket"),TEXT("YBar")})
        MovePart(Tag,FVector(Yard.BedX()-1123.,0,0));
    Hide(TEXT("YPaper"),!Yard.Printed);
    MovePart(TEXT("YPaper"),FVector(0,0,DACourt::Ease(Yard.Dark)*5.));
    Hide(TEXT("YScreen"),!Yard.Printed);
    const double Raise=DACourt::Ease(Yard.Reveal);
    MovePart(TEXT("YSeaBlind"),FVector(0,0,Raise*219.));
    if(auto* End=Landmark(TEXT("YSeaBlind")))End->SetActorEnableCollision(Raise<.7);
    if(auto* Sun=Landmark(TEXT("YRevealLight")))
        if(auto* Light=Sun->FindComponentByClass<ULightComponent>())Light->SetIntensity(1400.f*Raise);
    if(BehindGlass) {
        const FVector At(PaneVisitor.X,2111.+31.*(InCrew()?VisitorArm:PaneVisitor.Reach),972.);
        const double Yaw=90.+FMath::Clamp((PaneVisitor.X-(InCrew()?VisitorFace:GetPawn()->GetActorLocation().X))*.17,-54.,54.);
        BehindGlass->InGlass(At,FRotator(0,Yaw,0),Dt);
    }
    if(Witness) {
        if(Witness->IsHidden()==Yard.Changed)Witness->SetActorHiddenInGame(!Yard.Changed);
        if(Yard.Changed)Witness->InGlass(PicturePoint(Yard.Flip)+FVector(-64,0,-111.),FRotator::ZeroRotator,Dt);
    }
}

void ADADesk::TickCourt(float Dt) {
    if(!GetPawn() || Dt<=0.f || Yard.Done)return;
    const auto Readers=LivingReaders();
    struct Observer {
        ADADesk* Reader;
        FVector Here,Eye,Forward;
        bool Within,Cover;
    };
    TArray<Observer,TInlineAllocator<4>> People;
    bool Watching=false,Occupied[2]={false,false};
    int Target=INDEX_NONE;
    double Best=DBL_MAX;
    for(auto* Reader:Readers) {
        auto* Agent=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto Here=Agent->GetActorLocation();
        const auto Eye=Reader->ViewingCourt()?Reader->CourtOptics():
            Here+FVector(0,0,Agent->bIsCrouched?47:70);
        const auto Forward=Reader->IsLocalController()?Agent->Eye->GetForwardVector():
            Yard.Time-Reader->LookAtTime<.4?Reader->GuestLook:Reader->GetControlRotation().Vector();
        for(int i=0;i<2;++i) {
            const auto D=Here-ErgParts[YardId(TEXT("Leaf"),i)].Rest.GetLocation();
            Occupied[i]|=FMath::Abs(D.Z)<268. && FMath::Abs(D.X)<109. && FMath::Abs(D.Y)<157.;
        }
        Watching|=Here.Z>1370 && FMath::Abs(Here.Y)<2110 && Reader->CanHoldEquipment() &&
            FVector::DotProduct(Forward,(PicturePoint(Yard.Flip)-Eye).GetSafeNormal())>.64;
        const bool Within=Here.Y>2245 && Here.Y<2741 && Here.Z>935 && Here.Z<1175;
        const bool Cover=Within && Yard.BehindScreen(Eye.X,Eye.Y,Eye.Z,PaneVisitor.X,2111.+31.*VisitorArm);
        const int Index=People.Add(Observer{Reader,Here,Eye,Forward,Within,Cover});
        const double Cost=FMath::Abs(Here.X-PaneVisitor.X)+(Cover?5000.:0.);
        if(Within && Cost<Best){Target=Index;Best=Cost;}
    }
    CourtEvent(Yard.Advance(Dt,Watching,Occupied[0],Occupied[1]));
    if(BehindGlass) {
        // One walker, one position. A stare through the glass can save a
        // second person, but a moving bed only shields the people behind it.
        VisitorFace=Target>=0?People[Target].Here.X:0.;
        PaneVisitor.Move(Dt,VisitorFace,Target>=0,Target>=0 && People[Target].Cover,Yard.BedX());
        const FVector Other(PaneVisitor.X,2111.+31.*VisitorArm,1117.);
        ADADesk* Victim=nullptr;
        ADADesk* Defender=nullptr;
        VisitorArm=0.;
        for(const auto& P:People) {
            const bool Facing=FVector::DotProduct(P.Forward,(Other-P.Eye).GetSafeNormal())>.84;
            const double Ratio=FMath::Clamp((P.Here.Y-2249.)/FMath::Max(1.,P.Here.Y-Other.Y),0.,1.);
            FCollisionQueryParams Sight(NAME_None,true,P.Reader->GetPawn());
            // The sheet's coarse collision hull includes the open space
            // below its hem. Walls and the trolley still use scene traces.
            if(auto* Sheet=Landmark(TEXT("YBlanket")))Sight.AddIgnoredActor(Sheet);
            const bool Blocked=P.Within && GetWorld()->LineTraceTestByChannel(P.Eye,FMath::Lerp(P.Eye,Other,Ratio),
                ECC_Visibility,Sight);
            const bool Screened=P.Within && Yard.BehindScreen(P.Eye.X,P.Eye.Y,P.Eye.Z,Other.X,Other.Y);
            auto& Risk=P.Reader->PaneVisitor;
            Risk.X=PaneVisitor.X;
            Risk.Shy=PaneVisitor.Shy;
            const auto Result=Risk.Inspect(Dt,P.Here.X,P.Within,Screened,Facing,!Blocked);
            VisitorArm=FMath::Max(VisitorArm,Risk.Reach);
            if(Result==YEvent::Retreat)Defender=P.Reader;
            else if(Result==YEvent::Grab && !Victim)Victim=P.Reader;
            else if(Result==YEvent::Knock)CourtEvent(Result,P.Reader);
        }
        if(Defender || Victim) {
            VisitorArm=0.;
            PaneVisitor.Shy=Defender?2.68:3.8;
            for(auto* Reader:Readers) {
                Reader->PaneVisitor.Reach=Reader->PaneVisitor.Focus=0.;
                Reader->PaneVisitor.Alarm=false;
            }
            CourtEvent(Defender?YEvent::Retreat:YEvent::Grab,Defender?Defender:Victim);
        }
    }
    CourtLocal(Dt);
    PoseCourt(Dt);
}

void ADADesk::CourtLocal(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent || Agent->Fallen)return;
    const FVector Here=Agent->GetActorLocation();
    const FVector Eye=Agent->Eye->GetComponentLocation();
    const FVector Forward=Agent->Eye->GetForwardVector();
    if(Yard.Mode!=YView::Walk) {
        const bool Moving=Held(TEXT("Forward")) || Held(TEXT("Back")) || Held(TEXT("Left")) || Held(TEXT("Right"));
        if(!Moving)CourtMoveReady=true;
        if(Moving && CourtMoveReady) {
            CourtMoveReady=false;
            if(HasAuthority())CourtView(YView::Walk);
            else ServerLowerLens();
        }
        else if(Yard.Mode==YView::Clock) {
            Agent->Eye->SetFieldOfView(FMath::Lerp(83.,33.,DACourt::Ease(Yard.Zoom)));
            if(!Yard.Read && FVector::DotProduct(Forward,(FVector(0,0,10)-Eye).GetSafeNormal())>.992) {
                Yard.Read=true;
                Say(TEXT("短的是时针。十二点那一格刻了三道。"),3.3);
            }
        }
    }
    if(Yard.Image && !Yard.Called && Yard.Time>=CourtRing) {
        if(auto* A=Landmark(YardId(TEXT("Hook"),Yard.Phone)))BaySound(TEXT("Bell"),A->GetActorLocation(),1.04f);
        CourtRing=Yard.Time+2.44;
    }
    if(Yard.Rolling() && Yard.Time>=NextSqueak) {
        BaySound(TEXT("Tilt"),FVector(Yard.BedX(),2361,937),.56f);
        NextSqueak=Yard.Time+.93;
    }
    const bool corridor=Here.Y>2245 && Here.Y<2741 && Here.Z>935 && Here.Z<1175;
    if(corridor && !ScreenNotice) {
        ScreenNotice=true;
        Say(TEXT("隔帘上印着手印。推床的刹车还踩着。"),3.9);
    }
    if(!ClockNotice && Here.X>850 && Here.Y< -2220 && Here.Z>950 && !Yard.Timed) {
        ClockNotice=true;
        Say(TEXT("连廊中央架着一台相机，镜头正对着院子。"),4.6);
    }
    if(!CompareNotice && Here.X< -940 && Here.Y>1770 && Here.Z>1410 && Yard.Printed) {
        CompareNotice=true;Say(TEXT("上面的相架正对着第三排窗。"),3.);
    }
    if(Yard.Solved && Yard.Time>StepBeat) {
        BaySound(TEXT("Runoff"),FVector(-1290,-3146,1480),.8f);
        StepBeat=Yard.Time+4.4;
    }

}

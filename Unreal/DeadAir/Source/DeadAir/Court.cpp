#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/AudioComponent.h"
#include "Components/LightComponent.h"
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
        if(Key!=TEXT("Torch") && !Key.ToString().StartsWith(TEXT("Y")))continue;
        ErgParts.Add(Key,{*It,It->GetActorTransform()});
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
    if(!Agent || !Yard.Camera || Yard.Image || !Yard.Entry())return false;
    const auto Eye=Agent->Eye->GetComponentLocation();
    if(Eye.X>300 || Eye.X< -2135 || FMath::Abs(Eye.Y)>1250 || Eye.Z>410.)return false;
    const FVector Centre(-2174,0,185);
    if(FVector::DotProduct((Centre-Eye).GetSafeNormal(),Agent->Eye->GetForwardVector())<.983)return false;
    return !GetWorld()->LineTraceTestByChannel(Eye,Centre,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
}

int ADADesk::CourtHour() const {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector From=Agent->Eye->GetComponentLocation(),Axis=Agent->Eye->GetForwardVector();
    if(Axis.X<.1)return -1;
    const auto Hit=From+Axis*((2030.-From.X)/Axis.X);
    return DACourt::Sector(Hit.Y-ClockY,Hit.Z-ClockZ);
}

int ADADesk::CourtPane() const {
    const auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const FVector From=Agent->Eye->GetComponentLocation(),Axis=Agent->Eye->GetForwardVector();
    if(Axis.X>-.14)return -1;
    const auto Hit=From+Axis*((-2214.-From.X)/Axis.X);
    for(int i=0;i<3;++i) {
        const auto D=Hit-PicturePoint(i);
        if(FMath::Abs(D.Y)<122 && FMath::Abs(D.Z)<135)return i;
    }
    return -1;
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
    if(Key==TEXT("YBed") || Key==TEXT("YBlanket"))return Yard.Rolling()?nullptr:TEXT("松开推床刹车");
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
        Agent->SetActorHiddenInGame(true);
        const FVector At=CourtOptics();
        const auto Aim=((Next==YView::Clock?FVector(0,0,19):PicturePoint(1))-At).Rotation();
        SetControlRotation(Aim);
        Agent->Eye->SetWorldLocationAndRotation(At,Aim);
        if(Next==YView::Compare)Agent->Eye->SetFieldOfView(88.f);
    }
}

void ADADesk::UseCourt(AActor* Target) {
    if(Yard.Mode==YView::Clock){CourtView(YView::Walk);return;}
    if(Yard.Mode==YView::Compare) {
        const int index=CourtPane();
        if(index<0 || !Yard.Changed){CourtView(YView::Walk);return;}
        const auto Result=Yard.Pick(index);
        if(Result==YEvent::Opened)CourtView(YView::Walk);
        CourtEvent(Result);
        return;
    }
    if(CourtFrame()) {CourtEvent(Yard.Picture(false));return;}
    if(!Target || !CourtPrompt(Target))return;
    const auto Key=Target->Tags[0];
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    for(int i=0;i<2;++i)if(Key==YardId(TEXT("Leaf"),i)) {
        auto& Door=Yard.Doors[i];
        Door.Push(Agent->GetActorLocation().Y<ErgParts[Key].Rest.GetLocation().Y);
        BaySound(Door.Open?TEXT("OpenLatch"):TEXT("ShutLatch"),Target->GetActorLocation(),.81f);
        return;
    }
    for(int i=0;i<3;++i) {
        if(Key==YardId(TEXT("Hook"),i)){CourtEvent(Yard.Answer(i));return;}
        if(Key==YardId(TEXT("Knob"),i)){CourtEvent(Yard.Switch(i));return;}
    }
    if(Key==TEXT("YCamera"))CourtEvent(Yard.Take());
    if(Key==TEXT("YProofSpare")) {
        if(Yard.Camera)CourtEvent(Yard.Picture(true));
        else Say(TEXT("得拿上长凳上的相机，里面有胶卷。"));
    }
    if(Key==TEXT("YDial"))CourtEvent(Yard.SetClock(CourtHour()));
    if(Key==TEXT("YClockLens")) {
        CourtView(YView::Clock);
        Say(TEXT("从这里能看见木盘上的时针。"),3.f);
    }
    if(Key==TEXT("YBed") || Key==TEXT("YBlanket"))CourtEvent(Yard.Brake());
    if(Key==TEXT("YFilmTray"))CourtEvent(Yard.Immerse());
    if(Key==TEXT("YProbe") || Key==TEXT("YCase")) {
        if(!Yard.Printed)Say(TEXT("相架是空的。楼下暗房有一盘显影液。"));
        else {
            CourtView(YView::Compare);
            Say(TEXT("看看旧照片。哪一扇窗的帘子动过？"),4.);
        }
    }
    if((Key==TEXT("YSeaBlind") || Key==TEXT("YSeaWindow")) && !Yard.Solved)Say(TEXT("拉绳连着桥上的三扇窗。"));
    if(Key==TEXT("YSeaWindow"))CourtEvent(Yard.Leave());
    PoseCourt(0.);
}

void ADADesk::CourtEvent(YEvent Result) {
    using E=YEvent;
    const auto Here=GetPawn()->GetActorLocation();
    auto Play=[&](FName Cue,float Amount=.76f){BaySound(Cue,Here,Amount);};
    switch(Result) {
    case E::None:break;
    case E::Camera:
        Play(TEXT("Crank"));
        Say(Yard.Entry()?TEXT("身后的窗里还有云。趁它没合上，拍下来。"):TEXT("云不见了。长桌上压着一张相片。"));break;
    case E::Negative:Play(TEXT("Snap"));Say(TEXT("拍下来了。木门那边有电话在响。"));CourtRing=0;break;
    case E::Missed:Play(TEXT("Drape"));Say(TEXT("窗里暗了。角落的长桌上还有张照片。"));break;
    case E::Spare:Play(TEXT("Pages"));Say(TEXT("相纸上还能看见云桥。木门后有电话铃。"));CourtRing=0;break;
    case E::Before:
        if(!Yard.Image)Say(TEXT("还缺一张入口的照片。"));
        else if(!Yard.Called)Say(TEXT("楼下还有一部电话在响。"));
        else Say(TEXT("楼梯口的钟还没对准。"));
        break;
    case E::DeadLine: {
        // The source file is a long electricity bed. Play only its tail
        // at the receiver so the next real ring remains audible.
        if(auto* Buzz=BayClips.FindRef(TEXT("Buzz")).Get())
            UGameplayStatics::PlaySoundAtLocation(this,Buzz,Here,.48f,1.f,FMath::Max(0.f,Buzz->GetDuration()-.54f),Machinery);
        Say(TEXT("听筒里只有电流声。"),1.9);
        break;
    }
    case E::Line:
        if(auto* Cradle=Landmark(YardId(TEXT("Hook"),Yard.Phone)))BaySound(TEXT("DeckTape"),Cradle->GetActorLocation(),.58f);
        Say(TEXT("听筒下压着张纸条。把楼上的钟拨到院子里的时间。"),5.5);
        break;
    case E::WrongTime:Play(TEXT("Relay"));Say(TEXT("时针卡住了。走到连廊中央，往下看。"),3.);break;
    case E::Clock:Play(TEXT("Chain"));Say(TEXT("咔哒。桥对面的暗房通电了。"),3.5);break;
    case E::Wheel:Play(TEXT("OpenLatch"));Say(TEXT("轮子动了。贴着隔帘往前走。"),3.3);break;
    case E::Lamps:
        Play(TEXT("Snap"));
        Say(!Yard.Lights?TEXT("白灯全熄了。红灯下面有药盘。"):TEXT("一只开关会牵动旁边的灯。"),2.35);break;
    case E::LightLeak:Play(TEXT("Pages"));Say(TEXT("底片还没拆。得先关掉白灯。"),2.7);break;
    case E::Develop:
        CaptureCourt(); Play(TEXT("Puddle"));Say(TEXT("三扇窗。把这张照片带到上层连廊的相架去。"),5.);break;
    case E::Swap:BaySound(TEXT("Drape"),PicturePoint(Yard.Flip),.88f);break;
    case E::WrongPane:Play(TEXT("Pages"));Say(TEXT("这扇窗跟照片上一样。"),2.);break;
    case E::Opened:Play(TEXT("Drape"));Say(TEXT("走廊尽头的帘子卷起来了。能听见海浪。"));break;
    case E::Exit:TravelTo(TEXT("/Game/Generated/L048"));break;
    case E::Knock:
        BaySound(TEXT("GlassHit"),BehindGlass->GetActorLocation(),.95f);Say(TEXT("玻璃在响。看着它，往后退。"),1.75);break;
    case E::Retreat:BaySound(TEXT("DullerBreath"),BehindGlass->GetActorLocation(),.91f);break;
    case E::Grab: {
        BaySound(TEXT("DullerCry"),BehindGlass->GetActorLocation(),.91f);
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        Agent->GetCharacterMovement()->StopMovementImmediately();
        if(PlayerCameraManager)PlayerCameraManager->StartCameraFade(1.f,0.f,.75f,FLinearColor(.018,.018,.017),true,false);
        Agent->SetActorLocation(FVector(1200,1980,993),false,nullptr,ETeleportType::TeleportPhysics);
        Agent->GetCharacterMovement()->bForceNextFloorCheck=true;
        Say(TEXT("回到了连廊。让推床挡在窗户前面。"));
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
    PlateCamera->HideActorComponents(GetPawn());
    PlateCamera->RegisterComponent();
    for(const auto Name:{TEXT("YPaper"),TEXT("YScreen")})if(auto* A=Landmark(Name))
        if(auto* M=A->FindComponentByClass<UStaticMeshComponent>())
            if(auto* Inst=M->CreateDynamicMaterialInstance(0))
                Inst->SetTextureParameterValue(TEXT("Exposure"),Negative);
    PlateCamera->CaptureSceneDeferred();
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
        const FVector At(PaneVisitor.X,2111.+31.*PaneVisitor.Reach,972.);
        const double Yaw=90.+FMath::Clamp((PaneVisitor.X-GetPawn()->GetActorLocation().X)*.17,-54.,54.);
        BehindGlass->InGlass(At,FRotator(0,Yaw,0),Dt);
    }
    if(Witness) {
        if(Witness->IsHidden()==Yard.Changed)Witness->SetActorHiddenInGame(!Yard.Changed);
        if(Yard.Changed)Witness->InGlass(PicturePoint(Yard.Flip)+FVector(-64,0,-111.),FRotator::ZeroRotator,Dt);
    }
}

void ADADesk::TickCourt(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if(!Agent || Dt<=0.f || Yard.Done)return;
    const FVector Here=Agent->GetActorLocation();
    const FVector Eye=Agent->Eye->GetComponentLocation();
    const FVector Forward=Agent->Eye->GetForwardVector();
    auto Occupied=[&](int i) {
        const auto Pos=ErgParts[YardId(TEXT("Leaf"),i)].Rest.GetLocation();
        const auto D=Here-Pos;
        return FMath::Abs(D.Z)<268. && FMath::Abs(D.X)<109. && FMath::Abs(D.Y)<157.;
    };
    // A blind is observed only through the upper gallery, never through a floor.
    const bool Watching=Here.Z>1370 && FMath::Abs(Here.Y)<2110 &&
        FVector::DotProduct(Forward,(PicturePoint(Yard.Flip)-Eye).GetSafeNormal())>.64;
    CourtEvent(Yard.Advance(Dt,Watching,Occupied(0),Occupied(1)));
    if(Yard.Mode!=YView::Walk) {
        const bool Moving=Held(TEXT("Forward")) || Held(TEXT("Back")) || Held(TEXT("Left")) || Held(TEXT("Right"));
        if(!Moving)CourtMoveReady=true;
        if(Moving && CourtMoveReady)CourtView(YView::Walk);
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
    if(BehindGlass) {
        const auto Other=BehindGlass->GetActorLocation()+FVector(0,0,145);
        const bool Facing=FVector::DotProduct(Forward,(Other-Eye).GetSafeNormal())>.84;
        // The obstruction test stops just inside the ward, before the pane
        // itself. A trolley off to the side is never global invulnerability.
        const double ratio=FMath::Clamp((Here.Y-2249.)/FMath::Max(1.,Here.Y-Other.Y),0.,1.);
        const bool Blocked=corridor && GetWorld()->LineTraceTestByChannel(Eye,FMath::Lerp(Eye,Other,ratio),
            ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent));
        const bool Cover=Yard.Rolling() && Here.Y>2392. && FMath::Abs(Here.X-Yard.BedX())<117.;
        CourtEvent(PaneVisitor.Advance(Dt,Here.X,corridor,Cover,Facing,!Blocked,Yard.BedX()));
    }
    if(Yard.Solved && Yard.Time>StepBeat) {
        BaySound(TEXT("Runoff"),FVector(-1290,-3146,1480),.8f);
        StepBeat=Yard.Time+4.4;
    }
    PoseCourt(Dt);
}

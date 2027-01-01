#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/BoxComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using SCue=DAThermal::Cue;
using SHold=DAThermal::Hold;
void SetBathCup(AActor* Cup) {
    // Dimensions in the source scan, before the actor's 1.54 scale. The
    // porcelain lip sits 7.79 cm high with a 4.22 cm inner radius.
    auto* Disc=LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    auto* Surface=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Shore/M_StillCup.M_StillCup"));
    if(!Cup || !Disc || !Surface)return;
    auto* Liquid=NewObject<UStaticMeshComponent>(Cup,TEXT("StillCoffee"));
    Liquid->SetMobility(EComponentMobility::Movable);
    Liquid->SetStaticMesh(Disc);
    Liquid->SetMaterial(0,Surface);
    Liquid->SetCastShadow(false);
    Liquid->SetCanEverAffectNavigation(false);
    Liquid->SetGenerateOverlapEvents(false);
    Liquid->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Liquid->SetupAttachment(Cup->GetRootComponent());
    Liquid->SetRelativeLocation(FVector(0,0,7.21));
    Liquid->SetRelativeScale3D(FVector(.0834,.0834,.0012));
    Liquid->RegisterComponent();
}
FName RillTag(const AActor* Item) {return Item && !Item->Tags.IsEmpty()?Item->Tags[0]:NAME_None;}
FVector RillPose(DAThermal::Point A,double Half) {return FVector(A.X*100.,A.Y*100.,A.Z*100.+Half);}
}

void ADADesk::StartThermal() {
    Spring.Flow=FMath::FRandRange(0.f,8.82f);
    Spring.SetPoint=FMath::FRandRange(.31f,.69f);
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Att=Machinery->Attenuation;
    Att.bSpatialize=true;Att.AttenuationShapeExtents.X=168.f;Att.FalloffDistance=1930.f;
    Att.bEnableOcclusion=true;Att.OcclusionLowPassFilterFrequency=1670.f;Att.OcclusionVolumeAttenuation=.41f;
    for(const auto* Cue:{TEXT("Puddle"),TEXT("Boots"),TEXT("Crank"),TEXT("Runoff"),TEXT("Sluice"),
            TEXT("Snap"),TEXT("Wind"),TEXT("DeckTape"),TEXT("Pages"),TEXT("BleedHiss"),TEXT("Drape"),
            TEXT("Crack"),TEXT("Chain"),TEXT("GlassHit"),TEXT("Relay"),TEXT("OpenLatch")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    for(TActorIterator<AActor> It(GetWorld());It;++It) {
        const auto Id=RillTag(*It);
        if(Id!=TEXT("Torch") && !Id.ToString().StartsWith(TEXT("Rill")))continue;
        ErgParts.Add(Id,FMovingPart{*It,It->GetActorTransform()});
        if(Id==TEXT("RillCoffee"))SetBathCup(*It);
        if(Id==TEXT("RillCliff"))
            if(auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>())
                OceanSkin=Mesh->CreateDynamicMaterialInstance(0);
        // The cup handles, reel and valve spokes are narrower than the reticle.
        // Expand only their use traces. Keep the native collision for feet.
        if(Id==TEXT("RillDial") || Id==TEXT("RillTape") || Id==TEXT("RillCoffee") ||
           Id==TEXT("RillExit") || Id==TEXT("RillGrip") || Id==TEXT("RillSurvey") || Id==TEXT("RillLine")) {
            if(Id==TEXT("RillGrip") || Id==TEXT("RillLine"))
                if(auto* Mesh=It->FindComponentByClass<UStaticMeshComponent>())Mesh->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
            FVector Mid,Half;It->GetActorBounds(false,Mid,Half);
            auto* Sense=NewObject<UBoxComponent>(*It);
            Sense->SetCollisionEnabled(ECollisionEnabled::QueryOnly);
            Sense->SetGenerateOverlapEvents(false);
            Sense->SetCollisionResponseToAllChannels(ECR_Ignore);
            Sense->SetCollisionResponseToChannel(ECC_Visibility,ECR_Block);
            Sense->SetBoxExtent(Half+FVector(Id==TEXT("RillGrip")?9.:6.));
            Sense->SetWorldLocation(Mid);Sense->RegisterComponent();
            Sense->AttachToComponent(It->GetRootComponent(),FAttachmentTransformRules::KeepWorldTransform);
        }
    }
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if(Portrait) {
        auto* Agent=CastChecked<ADAOperator>(GetPawn());
        Spring.Time=1.03;Spring.Flow=.18;Spring.SetPoint=.42;
        Agent->GetCharacterMovement()->DisableMovement();
        auto View=[&](FVector A,FVector B) {
            Agent->SetActorLocation(A*100.-FVector(0,0,70));
            SetControlRotation((B-A).Rotation());
        };
        if(Shot==TEXT("FirstBath"))View({-1.84,.94,1.62},{.88,-.42,1.18});
        if(Shot==TEXT("FlowDial"))View({-.38,-.32,1.64},{1.34,-1.27,1.29});
        if(Shot==TEXT("AboveVeil"))View({1.09,.69,2.81},{3.42,.71,4.27});
        if(Shot==TEXT("Feeder"))View({7.52,1.23,4.36},{10.61,1.96,4.15});
        if(Shot==TEXT("SilverPrint"))View({21.02,.71,6.97},{38.17,1.76,9.02});
        if(Shot==TEXT("Sulphur"))View({32.65,-1.69,7.99},{39.,4.37,7.4});
        if(Shot==TEXT("RopeEye"))View({46.92,4.02,9.09},{51.15,3.46,15.27});
        if(Shot==TEXT("Indigo"))View({58.52,2.22,20.75},{50.7,3.,17.32});
        if(Shot==TEXT("FaultLine") || Shot==TEXT("BlueHour")) {
            Spring.Outside=Spring.Sealed=true;
            Spring.Strike=Shot==TEXT("FaultLine")?1.81:2.39;
            View({60.34,-1.25,20.58},{63.31,1.06,19.49});
        }
        if(Shot==TEXT("EmptyChair")) {
            Spring.Outside=Spring.Sealed=true;
            View({62.56,1.08,20.65},{65.71,3.06,19.96});
        }
        if(Shot==TEXT("LastCup")) {
            Spring.Outside=Spring.Sealed=true;
            View({65.048,2.937,20.273},{65.28,3.11,19.917});
        }
        if(Shot==TEXT("Porcelain")) {
            Spring.Outside=Spring.Sealed=Spring.Coffee=Spring.Arch=true;
            View({70.41,1.18,20.61},{76.13,.15,20.37});
        }
    }
#endif
    PoseThermal();
}

const TCHAR* ADADesk::SpringPrompt(const AActor* Target) const {
    if(!InSpring || Caught() || Spring.Complete)return nullptr;
    if(Spring.Mode==SHold::Wheel)return TEXT("松开阀轮");
    if(Spring.Busy() || !Target || Target->IsHidden())return nullptr;
    const auto Id=RillTag(Target);
    if(Id==TEXT("RillTape") && !Spring.Recording)return TEXT("播放值班录音");
    if(Id==TEXT("RillDial") && !Spring.Diverted && !Spring.Upstream)return TEXT("握住分流阀");
    if(Id==TEXT("RillGrip") && !Spring.Upstream)return TEXT("抓横杆");
    if(Id==TEXT("RillSurvey") && Spring.Upstream && !Spring.Outside)return Spring.Film?TEXT("查看底片"):TEXT("给礁脊拍张照");
    if(Id==TEXT("RillLine") && Spring.Upstream && !Spring.Outside)return TEXT("扣上升器");
    if(Id==TEXT("RillCoffee") && Spring.Outside && !Spring.Coffee)return TEXT("端起咖啡");
    if(Id==TEXT("RillExit") && Spring.Arch)return TEXT("踏进浅池");
    return nullptr;
}

void ADADesk::UseThermal(AActor* Target) {
    if(!SpringPrompt(Target))return;
    const auto Id=RillTag(Target);
    if(Spring.Mode==SHold::Wheel || Id==TEXT("RillDial"))SpringEvent(Spring.Handle());
    else if(Id==TEXT("RillGrip"))SpringEvent(Spring.Fall());
    else if(Id==TEXT("RillTape"))SpringEvent(Spring.Read());
    else if(Id==TEXT("RillSurvey"))SpringEvent(Spring.Plate());
    else if(Id==TEXT("RillLine"))SpringEvent(Spring.Rescue());
    else if(Id==TEXT("RillCoffee"))SpringEvent(Spring.Cup());
    else if(Id==TEXT("RillExit"))SpringEvent(Spring.Cross());
    PoseThermal();
}

void ADADesk::SpringEvent(SCue State) {
    if(State==SCue::None)return;
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    const FVector Here=Agent->GetActorLocation();
    auto Key=[this](FName Name){return Binding(Name).GetDisplayName().ToString();};
    switch(State) {
    case SCue::Dial:
        Move->StopMovementImmediately();BaySound(TEXT("Crank"),Here);
        Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 转阀。中间那道刻痕是 32.2 ℃。"),7.f);
        break;
    case SCue::Released:BaySound(TEXT("Relay"),Here,.33f);Feedback.Reset();break;
    case SCue::Hush:
        BaySound(TEXT("Sluice"),FVector(165.,67.,31.));Say(TEXT("排水口通了，横杆上方的水变细了。"));break;
    case SCue::Play:
        BaySound(TEXT("DeckTape"),Here);
        Say(TEXT("磁带里有水声。「等水声小了，抓住第二道瀑布里的横杆。上面能摸到石沿。」"),6.6f);break;
    case SCue::Surge:BaySound(TEXT("Puddle"),Here);Say(TEXT("水流太急，抓不稳。"),2.f);break;
    case SCue::Grip:case SCue::Lift:
        Move->StopMovementImmediately();Move->DisableMovement();
        RideOffset=Here-RillPose(Spring.Hands(),Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        BaySound(State==SCue::Grip?TEXT("Puddle"):TEXT("Chain"),Here);
        NextGrip=Spring.Time+.81;
        Say(Key(TEXT("Forward"))+TEXT(" 往上爬    ")+Key(TEXT("Back"))+TEXT(" 退下来"),3.7f);break;
    case SCue::Dip:case SCue::Rim:case SCue::Sky:case SCue::Upstream:
        Move->SetMovementMode(MOVE_Walking);
        if(State==SCue::Upstream) {
            BaySound(TEXT("Runoff"),Here,.54f);
            Say(TEXT("前面只剩一条窄缝。按住 ")+Key(TEXT("Duck"))+TEXT(" 蹲着走。"));
        } else if(State==SCue::Sky) {
            BaySound(TEXT("Wind"),Here,.47f);Say(TEXT("风里有股咖啡味。"),2.8f);
        } else BaySound(State==SCue::Rim?TEXT("Drape"):TEXT("Puddle"),Here);
        break;
    case SCue::Exposed:case SCue::ReadBack:
        if(State==SCue::Exposed) {
            BaySound(TEXT("OpenLatch"),Here,.65f);SpringFlash=Spring.Time+.17;
        } else BaySound(TEXT("Pages"),Here,.51f);
        Say(TEXT("底片上有两排发亮的裂缝。冒白汽之前，石头先变黄。"),5.3f);break;
    case SCue::Shade:
        BaySound(TEXT("BleedHiss"),Here,.55f);Say(TEXT("烫！到另一侧去。"),1.9f);break;
    case SCue::Recovered:Feedback.Reset();break;
    case SCue::Hot:
        if(Caught())return;
        RetryAt=GetWorld()->GetTimeSeconds()+1.54f;
        BaySound(TEXT("BleedHiss"),Here,.83f);
        PlayerCameraManager->StartCameraFade(0.f,1.f,.42f,FLinearColor::Black,true,true);
        break;
    case SCue::Closed:
        BaySound(TEXT("Crack"),FVector(5070,300,1910),1.05f);Say(TEXT("身后的水声停了。"),2.95f);break;
    case SCue::Coffee:
        BaySound(TEXT("GlassHit"),Here,.32f);
        Say(TEXT("杯里映着一道白瓷拱门。桌边的地上却什么也没有。"),4.8f);break;
    case SCue::Developed:
        BaySound(TEXT("Sluice"),FVector(7550,17,1920),1.1f);Say(TEXT("背后传来踩水声。"),2.99f);break;
    case SCue::Through:BaySound(TEXT("Puddle"),Here,.59f);TravelTo(TEXT("/Game/Generated/L037"));break;
    default:break;
    }
}

void ADADesk::ResetThermal() {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    RetryAt=0.;Spring.Restore();
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    const FVector Spot=Spring.Outside?FVector(5984,273,2011):AboveFeed?FVector(2310,60,632):
                       Spring.Upstream?FVector(381,69,431):FVector(-125,30,106);
    Agent->SetActorLocation(Spot,false,nullptr,ETeleportType::TeleportPhysics);
    PoseThermal();
    PlayerCameraManager->StartCameraFade(1.f,0.f,.46f,FLinearColor::Black,true,false);
    Say(AboveFeed?TEXT("退回了相机旁。"):TEXT("又摸到石沿了。"),2.53f);
}

void ADADesk::TickThermal(float Dt) {
    const double Along=double(Held(TEXT("Forward")))-double(Held(TEXT("Back")));
    const double Across=double(Held(TEXT("Right")))-double(Held(TEXT("Left")));
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*67.f));
    for(int32 I=0;I<Steps && !Caught() && Screen==Page::Play;++I)StepThermal(Dt/Steps,Along,Across);
    PoseThermal();
}

void ADADesk::StepThermal(double Dt,double Along,double Across) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const auto Last=Spring.Mode;
    const auto Change=Spring.Tick(Dt,Along,Across);
    const double Half=Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
    if(Last==SHold::Climb || Last==SHold::Ascend) {
        const bool Short=Last==SHold::Climb;
        const auto Mix=1.-DAThermal::Smooth(Spring.Grip*(Short?3.4:7.3));
        const auto Goal=RillPose(Spring.Hands(Short),Half)+RideOffset*Mix;
        FHitResult Hit;
        Agent->SetActorLocation(Goal,true,&Hit);
        if(Hit.IsValidBlockingHit() && FVector::Dist(Goal,Agent->GetActorLocation())>17.) {
            UE_LOG(LogTemp,Warning,TEXT("Thermal mantle stopped at %s by %s toward %s"),
                   *Hit.ImpactPoint.ToString(),*GetNameSafe(Hit.GetActor()),*Goal.ToString());
            Spring.Upstream=!Short;Spring.Outside=false;
            SpringEvent(SCue::Hot);return;
        }
        if(Along!=0. && Spring.Time>NextGrip) {
            NextGrip=Spring.Time+.96;
            BaySound(Short?TEXT("Puddle"):TEXT("Drape"),Goal,.34f);
        }
    }
    SpringEvent(Change);
    const auto Here=Agent->GetActorLocation();
    const FVector Feet=(Here-FVector(0,0,Half))*.01;
    if(!Spring.Busy()) {
        if(Spring.Upstream && !Spring.Outside && Feet.X>=22.3 && Feet.Z>5.)AboveFeed=true;
        if((Spring.Upstream && Feet.Z<2.85) || (Spring.Outside && Feet.Z<18.1) || Feet.Z< -1.4) {
            SpringEvent(SCue::Hot);return;
        }
        SpringEvent(Spring.Exposure(Dt,{Feet.X,Feet.Y,Feet.Z}));
    }
    if(!Spring.Outside && Spring.Time>NextFlow && Feet.X<9.) {
        NextFlow=Spring.Time+(Spring.Slack()?2.96:1.74);
        BaySound(TEXT("Runoff"),FVector(181.,66.,63.),Spring.Slack()?.14f:.65f);
        BaySound(TEXT("Sluice"),FVector(-80.,-175.,63.),.19f);
    }
    if(Spring.Upstream && !Spring.Outside && Feet.X>26. && Feet.X<46. && Spring.Time>NextHiss) {
        const int Side=Spring.Plume(1)>.36?1:Spring.Plume(-1)>.36?-1:0;
        if(Side) {
            NextHiss=Spring.Time+2.21;
            BaySound(TEXT("BleedHiss"),FVector(3610.,100.*DAThermal::Shoal(36.1)+79.*Side,669.),.5f);
        }
    }
    if(!Spring.Outside || Spring.Complete)return;
    const DAThermal::Point Foot{Feet.X,Feet.Y,Feet.Z};
    if(Spring.Stamp(Foot,Agent->GetVelocity().Size2D()*.01,Agent->GetCharacterMovement()->IsMovingOnGround())) {
        BaySound(TEXT("BleedHiss"),{6245.,45.,1910.},1.f);
        Say(TEXT("脚下在冒火花，快离开！"),1.61f);
    }
    if(Spring.Discharge(Dt)) {
        BaySound(TEXT("Crack"),{6245.,45.,1910.},1.1f);
        if(Spring.WithinBlast(Foot)){SpringEvent(SCue::Hot);return;}
        Say(TEXT("石缝里有水声。回头看看。"),2.8f);
    }
    // Spare the entire visible rim, even when looking over one's shoulder.
    const FVector Eye=Agent->Eye->GetComponentLocation()*.01;
    const FVector Sight=GetControlRotation().Vector();
    const FVector ToPit=FVector(50.7,3.,19.07)-Eye,ToArch=FVector(75.,.15,20.48)-Eye;
    const FVector ToStay=FVector(61.28,3.21,19.41)-Eye;
    const bool RigVisible=FVector::DotProduct(Sight,ToPit.GetSafeNormal())>-.33 ||
        ToStay.Size2D()<1.65 || FVector::DotProduct(Sight,ToStay.GetSafeNormal())>-.44;
    SpringEvent(Spring.Turn(ToPit.Size2D(),RigVisible));
    SpringEvent(Spring.Develop(FVector::DotProduct(Sight,ToArch.GetSafeNormal())>-.23,ToArch.Size2D()));
    if(Spring.Arch && Feet.X>76.56 && Feet.X<79.87 && FMath::Abs(Feet.Y-.08)<1.47)
        SpringEvent(Spring.Cross());
}

void ADADesk::PoseThermal() {
    auto ShowPart=[this](FName Id,bool On,bool Solid=false) {
        if(auto* Item=Landmark(Id)) {
            if(Item->IsHidden()==On)Item->SetActorHiddenInGame(!On);
            if(Item->GetActorEnableCollision()!=(On && Solid))Item->SetActorEnableCollision(On && Solid);
        }
    };
    auto Shine=[this](FName Id,float Intensity) {
        if(auto* Item=Landmark(Id))
            if(auto* Light=Item->FindComponentByClass<UPointLightComponent>())Light->SetIntensity(Intensity);
    };
    const double T=Spring.Strike,After=T-DAThermal::Spring::Delay;
    const double Arc=Spring.Charged()?(.14+.13*FMath::Cos(14.*T))*FMath::Square(.71+.62*T):
        After>=0.?2.93*FMath::Exp(-After*7.):0.;
    Shine(TEXT("RillGlow"),float(Arc*1820.));
    for(int I=0;I<9;++I) {
        const FName Id(*FString::Printf(TEXT("RillFlake%d"),I));
        if(const auto* Part=ErgParts.Find(Id))if(auto* Rock=Part->Actor.Get()) {
            const double U=FMath::Clamp(After/.63,0.,1.);
            const double Hop=(1.7+.19*I)*U*(1.-U);
            const FVector Rim=Part->Rest.GetLocation()-FVector(6245.,45.,1906.);
            const double Z=Spring.Charged()?2.*FMath::Sin(25.*T+I)*T:100.*Hop;
            const FVector Delta=Rim.GetSafeNormal2D()*((40.+9.*I)*U)+FVector(0.,0.,Z);
            if(!Rock->GetActorLocation().Equals(Part->Rest.GetLocation()+Delta,.001))
                Rock->SetActorLocation(Part->Rest.GetLocation()+Delta);
        }
    }
    if(auto* Item=Landmark(TEXT("RillDial"))) {
        const FQuat Initial=ErgParts.FindChecked(TEXT("RillDial")).Rest.GetRotation();
        Item->SetActorRotation(FRotator(0.,0.,Spring.Valve*455.).Quaternion()*Initial);
    }
    if(auto* Item=Landmark(TEXT("RillNeedle")))
        Item->SetActorRotation(FRotator(0.,0.,(Spring.Temperature()-32.2)*10.));
    if(auto* Item=Landmark(TEXT("RillSpout"))) {
        const double Width=Spring.Diverted?.13:.14+.89*Spring.Pulse();
        Item->SetActorScale3D(FVector(1.,Width,1.));
        Item->SetActorLocation({0.,67.*(1.-Width),0.});
    }
    for(int Side:{-1,1}) {
        const double IntensityScale=Spring.Plume(Side);
        const TCHAR Face=Side<0?TEXT('A'):TEXT('B');
        const double Start=DAThermal::Smooth((.22+Side*FMath::Sin(1.27*Spring.Time+.57))*1.22);
        if(OceanSkin)OceanSkin->SetScalarParameterValue(Side<0?TEXT("WestHeat"):TEXT("EastHeat"),
            float(Start*(Spring.Film?1.39:.89)));
        Shine(Side<0?TEXT("RillWarnA"):TEXT("RillWarnB"),float((Spring.Film?760.:415.)*Start));
        for(int I=0;I<6;++I) {
            const FName Id(*FString::Printf(TEXT("RillSteam%c%d"),Face,I));
            if(auto* Item=Landmark(Id)) {
                const auto& Rest=ErgParts.FindChecked(Id).Rest;
                const double Billow=FMath::Sin(2.83*Spring.Time+I);
                Item->SetActorLocation(Rest.GetLocation()+FVector(7.*Billow,Side*12.*Billow,IntensityScale*(42.+9.*Billow)-31.));
                Item->SetActorScale3D(Rest.GetScale3D()*FVector(.06+.94*IntensityScale,.04+.96*IntensityScale,1.));
            }
        }
    }
    Shine(TEXT("RillFlash"),float(FMath::Clamp((SpringFlash-Spring.Time)*6.,0.,1.)*3820.));
    ShowPart(TEXT("RillSeal"),Spring.Sealed,true);
    for(const TCHAR* Name:{TEXT("RillLead0"),TEXT("RillLead1"),TEXT("RillArm"),TEXT("RillPylon")})
        ShowPart(Name,!Spring.Sealed);
    for(int I=0;I<11;++I)
        ShowPart(FName(*FString::Printf(TEXT("RillStay%d"),I)),!Spring.Sealed);
    ShowPart(TEXT("RillCoffee"),!Spring.Coffee,true);
    for(const TCHAR* Name:{TEXT("RillArch"),TEXT("RillRecess0"),TEXT("RillRecess1")})
        ShowPart(Name,Spring.Arch,true);
    for(const TCHAR* Name:{TEXT("RillJamb0"),TEXT("RillJamb1"),TEXT("RillLid"),TEXT("RillEnd"),TEXT("RillEndHigh")})
        ShowPart(Name,Spring.Arch);
    ShowPart(TEXT("RillExit"),Spring.Arch,true);
    for(const TCHAR* Name:{TEXT("RillTile0"),TEXT("RillTile1"),TEXT("RillTile2"),TEXT("RillTile3"),TEXT("RillBasin")})
        ShowPart(Name,Spring.Arch);
    Shine(TEXT("RillBeyond"),Spring.Arch?767.f:0.f);
}

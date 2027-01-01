#include "DAStation.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Engine/ExponentialHeightFog.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "EngineUtils.h"
#include "Materials/MaterialInterface.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using AirStage=DAAir::Phase;
using AirKey=DAAir::Device;
using AirReply=DAAir::Result;
FName AirId(const TCHAR* Kind,int Index) {
    return FName(FString::Printf(TEXT("Air%s%d"),Kind,Index));
}
const TCHAR* AirTail(int I) {return I==0?TEXT("B-702"):I==1?TEXT("B-207"):TEXT("B-720");}
const TCHAR* AirLetter(int I) {return I==0?TEXT("A"):I==1?TEXT("F"):TEXT("K");}
const TCHAR* AirSide(int I) {return I?TEXT("W"):TEXT("C");}
const TCHAR* Strap(int I) {return (I%3)==0?TEXT("青带"):I%3==1?TEXT("红带"):TEXT("黄带");}
const TCHAR* StrapMark(int I) {return (I%3)==0?TEXT("T"):I%3==1?TEXT("R"):TEXT("Y");}
}

DAAir::Place ADADesk::AirportPosition() const {
    const auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent)return {};
    auto P=Agent->GetActorLocation();
    return {P.X,P.Y,P.Z-Agent->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()};
}

DAAir::Action ADADesk::AirportAction(const AActor* Target) const {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!InAirport || !Agent)return {};
    return TerminalRay(Target,Agent,Air.Viewing,Agent->Eye->GetComponentLocation(),Agent->Eye->GetForwardVector());
}

DAAir::Action ADADesk::TerminalRay(const AActor* Target,ADAOperator* Agent,bool Viewing,FVector From,FVector Look)const {
    if (Target && !Target->IsHidden() && !Target->Tags.IsEmpty()) {
        const auto Act=AirInputs.FindRef(Target->Tags[0]);
        if (!Viewing || Act.Key==AirKey::Scope)return Act;
    }
    // The second exposure traces beyond ordinary reach. The glass blocks
    // the capsule, but the boarding bridge and building can occlude a photo.
    if (!Viewing)return {};
    for (int I=0;I<3;++I) {
        auto* Plate=AirPart(AirId(TEXT("Tail"),I));
        if (!Plate)continue;
        const auto To=Plate->GetActorLocation();
        if ((To-From).GetSafeNormal().Dot(Look)<.998)continue;
        if (!GetWorld()->LineTraceTestByChannel(From,To,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Agent)))
            return {AirKey::Photo,I};
    }
    return {AirKey::Photo,-1};
}

const TCHAR* ADADesk::AirportPrompt(const AActor* Target) const {
    if (!InAirport)return nullptr;
    if (Air.Viewing)return Target && Target->ActorHasTag(AirId(TEXT("Scope"),Air.Wing))?TEXT("放下取景器"):TEXT("核对机号");
    const auto Action=AirportAction(Target);
    switch(Action.Key) {
    case AirKey::Stub:return TEXT("看行李小票");
    case AirKey::Case:
        if (Air.CanDispatch(Action.Index))return TEXT("让箱子先过安检");
        return Air.Step==AirStage::Claim?TEXT("核对行李"):nullptr;
    case AirKey::Lost:return TEXT("失物招领");
    case AirKey::Desk:return TEXT("查行李去向");
    case AirKey::CheckIn:return TEXT("办理值机");
    case AirKey::Directory:return TEXT("看改签通知");
    case AirKey::Brake:return TEXT("停住分针");
    case AirKey::Scope:return TEXT("看取景器");
    case AirKey::Reverse:return TEXT("步道换向");
    case AirKey::Press:return TEXT("盖改签章");
    case AirKey::Reader:return TEXT("验票");
    default:return nullptr;
    }
}

void ADADesk::StartAirport() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Echo=Machinery->Attenuation;
    Echo.bSpatialize=true;
    Echo.AttenuationShapeExtents.X=142;
    Echo.FalloffDistance=2370;
    Echo.bEnableOcclusion=true;
    Echo.OcclusionVolumeAttenuation=.31f;
    Echo.OcclusionLowPassFilterFrequency=1700;
    for (auto Cue:{TEXT("Relay"),TEXT("Pages"),TEXT("Snap"),TEXT("DeckTape"),TEXT("Crank"),
                   TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Lift"),TEXT("Catch")}) {
        const FString Path=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Path));
    }
    Air.Seed(FMath::RandRange(0,5),FMath::RandRange(0,2),FMath::RandRange(0,1),FMath::RandRange(0,2),FMath::RandRange(0,5));
#if WITH_EDITOR
    FString Shot;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck")))Air.Seed(1,2,0,1,3);
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck")))Air.Seed(5,0,1,0,4);
#endif
    // Window and conveyor pieces originally shared materials with other
    // maps. Give only the airport's tagged parts the terminal finishes.
    auto* Pane=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Crossing/M_ConcourseGlass.M_ConcourseGlass"));
    auto* Conveyor=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Crossing/M_MovingTread.M_MovingTread"));
    auto* Caution=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Imported/Surfaces/Crossing/M_AttentionTread.M_AttentionTread"));
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        // Extend the skylight shafts across the gallery. Keep the local
        // ground-level air clear enough to read the small baggage labels.
        if(auto* Haze=Cast<AExponentialHeightFog>(*It)) {
            auto* Mist=Haze->GetComponent();
            Mist->SetFogDensity(.032f);
            Mist->SetFogHeightFalloff(.121f);
            Mist->SetStartDistance(515.f);
            Mist->SetVolumetricFogStartDistance(98.f);
            Mist->SetVolumetricFogNearFadeInDistance(277.f);
            Mist->SetVolumetricFogDistance(11900.f);
            Mist->SetVolumetricFogExtinctionScale(1.29f);
            Mist->SetVolumetricFogScatteringDistribution(.434f);
            Mist->SetVolumetricFogAlbedo(FColor(216,209,196));
            Mist->SetFogMaxOpacity(.68f);
            Mist->SetFogInscatteringColor(FLinearColor(.641,.549,.44));
        }
        if (It->Tags.IsEmpty())continue;
        const FName Tag=It->Tags[0];
        auto Key=Tag.ToString();
        if (Key.StartsWith(TEXT("AirWindow"))) {
            if (auto* Glass=It->FindComponentByClass<UStaticMeshComponent>()) {
                Glass->SetCollisionResponseToChannel(ECC_Visibility,ECR_Ignore);
                if(Pane)Glass->SetMaterial(0,Pane);
            }
        } else if (Key.StartsWith(TEXT("Air")) || Key==TEXT("Torch"))
            AirParts.Add(Tag,FMovingPart{*It,It->GetActorTransform()});
    }
    // Absolute scale keeps the type legible on thin, non-uniformly scaled
    // panels. All signs are attached in the scene and inherit its depth.
    auto Type=[&](FName Tag,FString Caption,float Size,double Yaw=180.,FVector Offset=FVector(-8,0,0),
                  FColor Tint=FColor(255,215,156),double Pitch=0.)->UTextRenderComponent* {
        AActor* Parent=AirPart(Tag);
        if (!Parent) {UE_LOG(LogTemp,Error,TEXT("Missing airport marker %s"),*Tag.ToString());return nullptr;}
        auto* T=NewObject<UTextRenderComponent>(Parent);
        Parent->AddInstanceComponent(T);
        T->SetupAttachment(Parent->GetRootComponent());
        T->SetAbsolute(false,false,true);
        T->SetHorizontalAlignment(EHTA_Center);
        T->SetVerticalAlignment(EVRTA_TextCenter);
        T->SetText(FText::FromString(Caption));
        T->SetWorldSize(Size);
        T->SetTextRenderColor(Tint);
        T->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        T->SetCastShadow(false);
        T->RegisterComponent();
        T->SetWorldLocationAndRotation(Parent->GetActorLocation()+Offset,FRotator(Pitch,Yaw,0));
        return T;
    };
    AirInputs.Add(TEXT("AirStub"),{AirKey::Stub});
    AirInputs.Add(TEXT("AirDesk"),{AirKey::Desk});
    AirInputs.Add(TEXT("AirLost"),{AirKey::Lost});
    AirInputs.Add(TEXT("AirMap"),{AirKey::Directory});
    AirInputs.Add(TEXT("AirReader"),{AirKey::Reader});
    Type(TEXT("AirBeltNo"),TEXT("03     BAGGAGE"),49);
    Type(TEXT("AirPanel0"),TEXT("<   LOST + FOUND"),17,180,{-10,0,0});
    Type(TEXT("AirPanel1"),TEXT("CHECK-IN   >"),20,180,{-10,0,0});
    Type(TEXT("AirLeft"),TEXT("LOST + FOUND"),26,90,{0,8,0});
    DirectorySign=Type(TEXT("AirDirectory"),TEXT(""),36,153,{-8,4,0});
    Type(TEXT("AirUp"),TEXT("DEPARTURES     2F"),39);
    StubSign=Type(TEXT("AirStub"),TEXT(""),8,71,{0,0,2},FColor(34,29,18),90);
    WingSign=Type(TEXT("AirFlip"),TEXT("C         /         W"),58);
    Type(TEXT("AirM17"),TEXT("M 17"),82);
    BoardSign=Type(TEXT("AirTime"),TEXT("- - - -"),36,180,{-13,0,0});
    StampSign=Type(TEXT("AirPlate"),TEXT(""),177,90,{0,0,3},FColor(255,204,118),90);
    for (int I=0;I<3;++I) {
        DeskSigns[I]=Type(AirId(TEXT("Flight"),I),TEXT(""),43,-90,{0,-8,0});
        Type(AirId(TEXT("Tail"),I),AirTail(I),130,180,{-21,0,0});
        AirInputs.Add(AirId(TEXT("Check"),I),{AirKey::CheckIn,I});
    }
    for (int I=0;I<2;++I) {
        Type(AirId(TEXT("Wing"),I),FString::Printf(TEXT("%s     01 - 06"),AirSide(I)),50);
        Type(AirId(TEXT("Bank"),I),TEXT("TRANSFER     /     A      F      K"),33,I?-90:90,{0,I?-9.:9.,0});
        AirInputs.Add(AirId(TEXT("Brake"),I),{AirKey::Brake,I});
        AirInputs.Add(AirId(TEXT("Switch"),I),{AirKey::Brake,I});
        AirInputs.Add(AirId(TEXT("Reverse"),I),{AirKey::Reverse,I});
        AirInputs.Add(AirId(TEXT("Scope"),I),{AirKey::Scope,I});
    }
    for (int I=0;I<6;++I) {
        AirInputs.Add(AirId(TEXT("Case"),I),{AirKey::Case,I});
        AirInputs.Add(AirId(TEXT("Press"),I),{AirKey::Press,I});
        if (auto* Item=AirPart(AirId(TEXT("Case"),I)))
            if (auto* Mesh=Item->FindComponentByClass<UStaticMeshComponent>())
                Mesh->SetCollisionResponseToChannel(ECC_Pawn,ECR_Ignore);
        Type(AirId(TEXT("Press"),I),AirLetter(I%3),31,I>=3?-90:90,{0,I>=3?-10.:10.,0},FColor(33,29,18));
        for (int J=0;J<2;++J)Type(AirId(TEXT("Mark"),2*I+J),
            FString::Printf(TEXT("%s %d"),StrapMark(I),DAAir::Number(I)),17,J?-90:90,{0,J?-2.:2.,0});
    }
    for (int I=0;I<64;++I)Treads.Add(AirPart(AirId(TEXT("Step"),I)));
    for(int I=0;I<53;++I) {
        auto* Plate=AirPart(AirId(TEXT("Walk"),I));
        WalkTiles.Add(Plate);
        if(I<16 || !Plate || !Conveyor || !Caution)continue;
        if(auto* Tile=Plate->FindComponentByClass<UStaticMeshComponent>())
            Tile->SetMaterial(0,(I-16)%5?Conveyor:Caution);
    }
    if(HasAuthority())FlightSigns();
#if WITH_EDITOR
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw) {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation(Eye-FVector(0,0,70));
            Agent->GetCharacterMovement()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Air.Time=2.2;
        if (Shot==TEXT("StepRide")) {
            auto* Agent=CastChecked<ADAOperator>(GetPawn());
            Agent->SetActorLocation({2805,-DAAir::Rail,93.});
            Agent->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
            SetControlRotation(FRotator(12,1,0));
            Air.Step=AirStage::Ascent;
        }
        if (Shot==TEXT("ClaimHall")) View({-485,-167,163},4,1);
        if (Shot==TEXT("Carousel")) View({183,-847,142},-5,39);
        if (Shot==TEXT("Departures")) View({-133,912,161},1,19);
        if (Shot==TEXT("Escalators")) View({1947,405,156},11,-17);
        if (Shot==TEXT("Concourse")) View({4182,-966,668},4,7);
        if (Shot==TEXT("GateClock")) {Air.Step=AirStage::Meeting;Air.Arm=1.94;View({4395,-1862,657},3,-16);}
        if (Shot==TEXT("Flightline")) View({7834,-2410,670},5,23);
        if (Shot==TEXT("Walkway")) {Air.Step=AirStage::Endorse;Air.Revealed=true;View({7255,-2009,655},-6,87);}
        if (Shot==TEXT("BagDrop") || Shot==TEXT("BlueLane")) {
            Air.Step=AirStage::Cross;Air.Wing=0;Air.Direction=1;Air.Time=1.;
            if (Shot==TEXT("BlueLane")) {
                Air.Use({AirKey::Case,Air.Bag});Air.AdvanceCargo(3.71);
                View({7227,-1570,641},-10,77);
            } else View({7204,-2569,637},-18,67);
        }
        if (Shot==TEXT("Boarding")) {Air.Step=AirStage::Depart;Air.Countdown=638;Air.Revealed=true;View({7498,333,668},1,-23);}
        if (Shot==TEXT("Sandfall")) {Air.Step=AirStage::Tunnel;Air.Open=1;View({10010,-43,656},-7,4);}
        if (Shot==TEXT("JetBridge")) {Air.Step=AirStage::Tunnel;Air.Open=1;View({8548,20,666},0,-2);}
    }
#endif
    PoseAirport();
}

void ADADesk::FlightSigns() {
    if(DirectorySign.IsValid())DirectorySign->SetText(FText::FromString(FString::Printf(
        TEXT("DA %d      DA %d\nDA %d     /    03"),Air.Flight(0),Air.Flight(1),Air.Flight(2))));
    if(StubSign.IsValid())StubSign->SetText(FText::FromString(FString::Printf(
        TEXT("03   %s%02d"),StrapMark(Air.Bag),DAAir::Number(Air.Bag))));
    if(StampSign.IsValid())StampSign->SetText(FText::FromString(AirLetter(Air.Code())));
    for(int I=0;I<3;++I)if(DeskSigns[I].IsValid())
        DeskSigns[I]->SetText(FText::FromString(FString::Printf(TEXT("0%d    DA %d"),I+1,Air.Flight(I))));
    if(Air.Step==AirStage::Claim && !Air.InLost)
        Say(FString::Printf(TEXT("Level 36    永恒机场    /    3 号转盘，%s，尾号 %02d。"),
            Strap(Air.Bag),DAAir::Number(Air.Bag)),7.f);
    else if(Air.Step<AirStage::Tunnel)AirportNotice(AirReply::Need,GetPawn()->GetActorLocation(),this);
    else Say(TEXT("登机口 M17 已开放。廊桥里有沙子。"));
}

void ADADesk::PoseAirport() {
    auto MovePart=[&](FName Tag,FVector Pos,FRotator Rot,bool Hide=false) {
        if (auto* Piece=AirPart(Tag)) {
            if (Piece->IsHidden()!=Hide)Piece->SetActorHiddenInGame(Hide);
            if (!Hide)Piece->SetActorLocationAndRotation(Pos,Rot);
        }
    };
    for (int I=0;I<6;++I) {
        const bool Outbound=Air.OnPier(I);
        const auto Bag=Outbound?Air.Cargo():DAAir::Suitcase(I,Air.Time);
        const FVector Pos(Bag.X,Bag.Y,Outbound?502.:72.);
        const FRotator Rot(0,Bag.Yaw,0);
        const bool Hide=!Outbound && (Air.Gone(I) || Air.Lost(I));
        const FName Body=AirId(TEXT("Case"),I);
        MovePart(Body,Pos,Rot,Hide);
        if (auto* Mesh=AirPart(Body);Mesh && Mesh->GetActorEnableCollision()==Hide)Mesh->SetActorEnableCollision(!Hide);
        MovePart(AirId(TEXT("Band"),I),Pos+Rot.RotateVector({-23,0,24}),Rot,Hide);
        for (int J=0;J<2;++J)
            MovePart(AirId(TEXT("Mark"),2*I+J),Pos+Rot.RotateVector({13,J?-16.:16.,24}),Rot,Hide);
    }
    if (auto* Found=AirPart(TEXT("AirFound")))Found->SetActorHiddenInGame(!Air.InLost || Air.Step!=AirStage::Claim);
    for (int I=0;I<Treads.Num();++I) {
        const int Lane=I<32?1:-1;
        const double X=DAAir::Pan(Lane,I%32,Air.Time);
        if (auto* Tread=Treads[I].Get())Tread->SetActorLocation({X,-Lane*DAAir::Rail,DAAir::Deck(X)-22.});
    }
    for (int I=0;I<WalkTiles.Num();++I) {
        if (auto* Tile=WalkTiles[I].Get()) {
            const double Y=(I<16?(I+.5)*(4440./16.)-2220.:(I-16)*120.-2160.)+Air.Walk;
            Tile->SetActorLocation({7270,FMath::Fmod(Y+6660.,4440.)-2220.,I<16?503.:501.6});
        }
    }
    for (int I=0;I<2;++I) {
        const double A=Air.Arm*PI/3.;
        // Origin is on the exported base. The pivot lies 3.2 cm above it.
        const FVector Hub(5064,DAAir::Sector(I)*2130.,706);
        const auto Turn=FQuat(FVector::ForwardVector,-A)*FRotator(0,90,0).Quaternion();
        MovePart(AirId(TEXT("Hand"),I),Hub-Turn.RotateVector({0,0,22.08}),Turn.Rotator());
        const bool Red=Air.Sweeping() && (Air.Step==AirStage::Cross || Air.Step==AirStage::Endorse) && Air.Wing==I;
        if (auto* Beam=AirPart(AirId(TEXT("Beam"),I)))Beam->SetActorHiddenInGame(!Red);
        if (auto* Glow=AirPart(AirId(TEXT("Glow"),I)))Glow->SetActorHiddenInGame(Red);
    }
    auto Offset=[&](FName Tag,FVector Delta) {
        if (auto* Piece=AirParts.Find(Tag);Piece && Piece->Actor.IsValid())
            Piece->Actor->SetActorLocation(Piece->Rest.GetLocation()+Delta);
    };
    for (int I=0;I<14;++I)
        Offset(AirId(TEXT("Gate"),I),{0,DAAir::Sector(I%2)*228.*Air.Open*Air.Open*(3.-2.*Air.Open),0});
    Offset(AirId(TEXT("Seal"),(1-Air.Wing)*3+Air.Code()),{0,0,-23.*FMath::Sin(Air.Seal*PI)});
    if (StampSign.IsValid())StampSign->SetVisibility(Air.Revealed);
    if (WingSign.IsValid() && !AirBoardFlipped && Air.Step>=AirStage::Meeting) {
        const auto Notice=Air.Wing?TEXT("W    > >"):TEXT("< <    C");
        WingSign->SetText(FText::FromString(Notice));
        AirBoardFlipped=true;
    }
    const int Clock=Air.Step==AirStage::Depart?FMath::CeilToInt(Air.Countdown/26.):Air.Step>=AirStage::Tunnel?0:-1;
    if (BoardSign.IsValid() && Clock!=LastAirTime) {
        LastAirTime=Clock;
        BoardSign->SetText(FText::FromString(Clock==0?FString(TEXT("OPEN")):FString::Printf(TEXT("%02d:%02d"),Clock/60,Clock%60)));
    }
}

void ADADesk::AirportNotice(AirReply Event,FVector At,ADADesk* Reader) {
    using R=AirReply;
    const bool Private=Reader && (Event==R::Need || Event==R::Stub || Event==R::OtherBag ||
        Event==R::WrongFlight || Event==R::Empty || Event==R::WrongWing || Event==R::Clock ||
        Event==R::Observe || Event==R::Cancel || Event==R::WrongTail || Event==R::WrongStamp);
    auto Tell=[&](const FString& Text,float Seconds=4.f) {
        if(!InCrew() || !HasAuthority())Say(Text,Seconds);
        else if(Private)Reader->ClientInfo(Text,Seconds);
        else Announce(Text,Seconds);
    };
    auto Sound=[&](const TCHAR* Name){JourneySound(Name,At,.83f);};
    auto Info=[&]() {
        switch(Air.Step) {
        case AirStage::Claim:
            if (Air.InLost)Tell(TEXT("行李已送到转盘尽头的失物招领柜。"));
            else Tell(FString::Printf(TEXT("三号转盘    /    %s %s，尾号 %02d。"),Strap(Air.Bag),StrapMark(Air.Bag),DAAir::Number(Air.Bag)));
            break;
        case AirStage::Directory:Tell(TEXT("箱扣里夹着一张改签单。去长柜台查行李去向。"));break;
        case AirStage::CheckIn:Tell(FString::Printf(TEXT("行李票尾号 %02d，和航班的末两位一样。"),DAAir::Number(Air.Bag)));break;
        case AirStage::Ascent:Tell(TEXT("到二楼看改签牌。"));break;
        case AirStage::Meeting:Tell(FString::Printf(TEXT("改到 %s 区。分针过 %02d 分时，按一下钟下的开关。"),AirSide(Air.Wing),Air.Minute*10+5),6);break;
        case AirStage::Survey:Tell(FString::Printf(TEXT("%s 区窗边有取景器。找 %s，别看错了。"),AirSide(Air.Wing),AirTail(Air.Tail)),6);break;
        case AirStage::Cross:Tell(TEXT("改签章在步道中段的玻璃下。红灯亮了就蹲下，或让箱子先过。"),6);break;
        case AirStage::Endorse:Tell(FString::Printf(TEXT("去 %s 区盖章。对照步道中段玻璃下的字母。"),AirSide(1-Air.Wing)),5);break;
        case AirStage::Depart:Tell(TEXT("登机口 M17，在两排窗户中间。"));break;
        default:break;
        }
    };
    switch(Event) {
    case R::Need:case R::WrongWing:case R::OtherBag:Info();break;
    case R::Stub:case R::Manifest:Sound(TEXT("Pages"));Info();break;
    case R::Empty:Tell(TEXT("寄存柜是空的。还没转够十圈。"));break;
    case R::Luggage:Sound(TEXT("Catch"));Info();break;
    case R::WrongFlight:Sound(TEXT("ShutLatch"));Info();break;
    case R::Pass:Sound(TEXT("DeckTape"));Tell(FString::Printf(TEXT("DA %d 已值机。票面写着 %s 区，楼上有块改签牌。"),
        Air.Flight(Air.Row),AirSide(1-Air.Wing)),6);break;
    case R::Directions:Sound(TEXT("Relay"));Info();break;
    case R::Clock:Sound(TEXT("Catch"));Tell(FString::Printf(TEXT("还没对上 %02d 分。站到黑垫上，分针会慢下来。"),Air.Minute*10+5));break;
    case R::Hold:Sound(TEXT("Crank"));Info();break;
    case R::Observe:Sound(TEXT("Relay"));Tell(FString::Printf(TEXT("对准停机位上方的 %s，再拍一次。"),AirTail(Air.Tail)),5);break;
    case R::Cancel:Tell(TEXT("取景器已放下。"),1.5f);break;
    case R::WrongTail:Sound(TEXT("Snap"));Tell(FString::Printf(TEXT("照片上看不清 %s。"),AirTail(Air.Tail)));break;
    case R::Rebook:Sound(TEXT("Snap"));Info();break;
    case R::Dispatch:Sound(TEXT("Lift"));Tell(TEXT("让箱子先过。站稳，等灯变蓝。"));break;
    case R::Screened:Sound(TEXT("Relay"));Tell(TEXT("安检在读行李牌，蓝灯亮了。"),2.6f);break;
    case R::Dropped:Sound(TEXT("ShutLatch"));Tell(TEXT("步道倒转了。等灯变蓝，或者蹲着通过。"));break;
    case R::Reverse:Sound(TEXT("Lift"));Tell(FString::Printf(TEXT("步道换向，开往 %s 区。"),AirSide(Air.Direction>0)),2.8f);break;
    case R::Message:Sound(TEXT("Relay"));Info();break;
    case R::WrongStamp:Sound(TEXT("Catch"));Tell(TEXT("章不对。去步道中段再看一眼。"));break;
    case R::Stamped:Sound(TEXT("Catch"));Info();break;
    case R::Boarding:Sound(TEXT("DeckTape"));Tell(TEXT("航班提前了。现在可以验票。"));break;
    case R::Admit:Sound(TEXT("OpenLatch"));Tell(TEXT("M17 打开了。廊桥尽头全是沙子。"));break;
    case R::Lost:Sound(TEXT("Lift"));Info();break;
    case R::Call:Sound(TEXT("Relay"));Tell(TEXT("M17 开始登机。"));break;
    case R::Missed:Sound(TEXT("DeckTape"));Tell(TEXT("没赶上。原票顺延到下一班，还在 M17。"));break;
    case R::Arrived:TravelTo(TEXT("/Game/Generated/L046"));break;
    default:break;
    }
}

void ADADesk::UseAirport(AActor* Target) {
    const auto Act=AirportAction(Target);
    if (Act.Key==AirKey::None)return;
    AirportOperate(Act,this,Target?Target->GetActorLocation():GetPawn()->GetActorLocation());
}

void ADADesk::AirportOperate(DAAir::Action Act,ADADesk* Reader,FVector At) {
    if(Act.Key==AirKey::None)return;
    const auto Result=Air.Operate(Act,Reader->AirportPosition(),Reader->Air.Viewing);
    if(Result==AirReply::Rebook)for(auto* Person:LivingReaders())Person->Air.Viewing=false;
    AirportNotice(Result,At,Reader);
    PoseAirport();
}

void ADADesk::TickAirport(float Dt) {
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent || !(Dt>0) || Air.Step==AirStage::End)return;
    if(InCrew()) {
        TArray<DAAir::Traveller,TInlineAllocator<4>> Seats;
        for(auto* Reader:LivingReaders()) {
            const auto Feet=Reader->AirportPosition();
            if(Reader->Air.Viewing && !Air.AtScope(Feet)) {
                Reader->Air.Viewing=false;
                AirportNotice(AirReply::Cancel,Reader->GetPawn()->GetActorLocation(),Reader);
            }
            Seats.Add({Feet,CastChecked<ADAOperator>(Reader->GetPawn())->bIsCrouched!=0});
        }
        const auto Status=Air.AdvanceParty(Dt,Seats.GetData(),Seats.Num());
        if(Status!=AirReply::None)AirportNotice(Status,(Status==AirReply::Dropped || Status==AirReply::Screened)?
            FVector(DAAir::XWalk,DAAir::Sector(Air.Wing)*DAAir::EyeLine,600):FVector(8040,0,630));
        AirportAmbience(Dt);
        return;
    }
    auto* Movement=Agent->GetCharacterMovement();
    // Apply platform motion in short swept steps. Airborne players keep
    // their own trajectory, and the view never borrows the stair pitch.
    const int Steps=FMath::Max(1,FMath::CeilToInt(Dt*32.));
    const double Delta=Dt/Steps;
    for (int I=0;I<Steps && Air.Step!=AirStage::End;++I) {
        const auto P=AirportPosition();
        const auto Status=Air.Advance(Delta,P,Agent->bIsCrouched);
        if (Status!=AirReply::None)AirportNotice(Status,Status==AirReply::Screened?
            FVector(DAAir::XWalk,DAAir::Sector(Air.Wing)*DAAir::EyeLine,600):Agent->GetActorLocation());
        if (!Movement->IsMovingOnGround())continue;
        if (int Lane=DAAir::Escalator(P)) {
            const double DX=Lane*DAAir::Speed*Delta;
            const double DZ=DAAir::Deck(P.X+9.+DX)-DAAir::Deck(P.X+9.);
            Agent->AddActorWorldOffset({DX,0,DZ},true);
            Movement->bForceNextFloorCheck=true;
        } else if (DAAir::OnWalk(P))
            Agent->AddActorWorldOffset({0,Air.Direction*DAAir::CrossSpeed*Delta,0},true);
    }
    AirportAmbience(Dt);
}

void ADADesk::AirportAmbience(float Dt) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    if (Air.Time>NextRoller) {
        NextRoller=Air.Time+4.2;
        const auto P=AirportPosition();
        if (P.X<2380)BaySound(TEXT("Crank"),{670,-230,84},.28f);
        if (P.X>2000 && P.X<5180)BaySound(TEXT("Lift"),{3420,0,260},.26f);
    }
    Agent->Eye->SetFieldOfView(FMath::FInterpTo(Agent->Eye->FieldOfView,Air.Viewing?48.f:83.f,Dt,8.f));
    PoseAirport();
}

#if WITH_EDITOR
void ADADesk::QueueStepSample(int32 Count,bool Done) {
    if (!Done && Count>0) {RideSampleStep=1240.f/(DAAir::Speed*Count);return;}
    const auto Feet=AirportPosition();
    const double Travel=Feet.X-2805.;
    const bool Passed=InAirport && RideSamples==Count && FMath::Abs(Travel-1240.)<.05 &&
        FMath::Abs(Feet.Y+DAAir::Rail)<1. && FMath::Abs(Feet.Z-DAAir::Rise)<10. &&
        FMath::Abs(PlayerCameraManager->GetCameraLocation().X-Feet.X)<2.;
    UE_LOG(LogTemp,Display,TEXT("StepRide steps=%d travel=%.1f %s"),RideSamples,Travel,Passed?TEXT("PASS"):TEXT("FAIL"));
}
#endif

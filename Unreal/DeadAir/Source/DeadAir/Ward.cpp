#include "DAStation.h"
#include "DAPursuer.h"
#include "Camera/PlayerCameraManager.h"
#include "Components/LightComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/LocalFogVolumeComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"

namespace {
using WUse=DAWard::Use;
using WEvent=DAWard::Event;
FName WardTag(const TCHAR* Base,int I) {
    return FName(*FString::Printf(TEXT("Ward%s%d"),Base,I));
}
struct FWardTrack {
    FName L,R;
    FVector Mid,Along;
    FWardTrack(const TMap<FName,FVector>& Parts,int I):L(WardTag(TEXT("L_"),I)),R(WardTag(TEXT("R_"),I)) {
        const FVector A=Parts.FindRef(L),B=Parts.FindRef(R);
        Mid=(A+B)*.5;
        Along=(B-A).GetSafeNormal2D();
    }
};
}

DAWard::Device ADADesk::WardDevice(const AActor* Target) {
    if (!Target || Target->Tags.IsEmpty()) return {};
    // Both jamb switches use the same tag. Only the recessed leaves move.
    static const auto Index=[] {
        TMap<FName,DAWard::Device> Table;
        auto Group=[&](const TCHAR* Name,int Count,WUse Kind) {
            for (int I=0;I<Count;++I) Table.Add(WardTag(Name,I),{Kind,I});
        };
        for (auto Id:{TEXT("L_"),TEXT("R_"),TEXT("Pad_")}) Group(Id,DAWard::Route::Doors,WUse::Door);
        for (auto Id:{TEXT("Mattress"),TEXT("Bed"),TEXT("Stand"),TEXT("Clip")}) Group(Id,4,WUse::Bed);
        Group(TEXT("Phone"),2,WUse::Phone); Group(TEXT("Call"),2,WUse::Call);
        Table.Add(TEXT("WardDesk"),{WUse::Desk});
        Table.Add(TEXT("WardViewer"),{WUse::Viewer});
        Table.Add(TEXT("WardRotary"),{WUse::Turn});
        Table.Add(TEXT("WardSlide"),{WUse::Slide});
        Table.Add(TEXT("WardCart"),{WUse::Cart});
        Table.Add(TEXT("WardVan"),{WUse::Rescue});
        Table.Add(TEXT("WardRadio"),{WUse::Rescue});
        Table.Add(TEXT("WardBus"),{WUse::Bus});
        return Table;
    }();
    return Index.FindRef(Target->Tags[0]);
}
const TCHAR* ADADesk::WardPrompt(const AActor* Focus) const {
    if (!InWard || Caught() || !Focus) return nullptr;
    const auto D=WardDevice(Focus);
    switch (D.Kind) {
    case WUse::Door:return Ward.Door[D.Index].Open?TEXT("关门"):TEXT("开门");
    case WUse::Desk:return TEXT("查交班记录");
    case WUse::Bed:return Ward.Film?nullptr:TEXT("翻看床卡");
    case WUse::Call:
        if (!Ward.Page) return TEXT("呼叫对面值班室");
        return D.Index==Ward.Receiving()?TEXT("接听，停铃"):TEXT("合上对面两扇门");
    case WUse::Viewer:return Ward.Mounted?nullptr:Ward.Film?TEXT("夹入底片"):TEXT("检查灯箱");
    case WUse::Turn:return Ward.Read?nullptr:TEXT("旋转");
    case WUse::Slide:return Ward.Read?nullptr:TEXT("横移");
    case WUse::Phone:return Ward.Called?nullptr:TEXT("接分机");
    case WUse::Cart:return Ward.Across?TEXT("移开推床"):TEXT("推到过道");
    case WUse::Rescue:return Ward.Beacon?nullptr:TEXT("接通车台");
    case WUse::Bus:return Ward.Shutter<1.?nullptr:TEXT("接电话");
    default:return nullptr;
    }
}
void ADADesk::StartWard() {
    Machinery=NewObject<USoundAttenuation>(this);
    auto& Field=Machinery->Attenuation;
    Field.bSpatialize=true;
    Field.AttenuationShapeExtents.X=94;
    Field.FalloffDistance=2110;
    Field.bEnableOcclusion=true;
    Field.OcclusionVolumeAttenuation=.29f;
    Field.OcclusionLowPassFilterFrequency=1430;
    for (auto Cue:{TEXT("OpenLatch"),TEXT("ShutLatch"),TEXT("Bell"),TEXT("Snap"),TEXT("Pages"),
            TEXT("CallBell"),TEXT("Crank"),TEXT("Drive"),TEXT("ClumpPalm"),TEXT("Relay"),
            TEXT("Static"),TEXT("Lift"),TEXT("Chain"),TEXT("Tilt"),TEXT("Catch")}) {
        const FString Ref=FString::Printf(TEXT("/Game/Imported/Audio/%s.%s"),Cue,Cue);
        BayClips.Add(FName(Cue),LoadObject<USoundBase>(nullptr,*Ref));
    }
    for (TActorIterator<AActor> It(GetWorld());It;++It) {
        if (It->Tags.IsEmpty()) continue;
        const FName Key=It->Tags[0];
        if(Key==TEXT("Neon") || Key==TEXT("Mains")) {
            const FVector At=It->GetActorLocation();
            const bool Aisle=FMath::Abs(FMath::Abs(At.Y)-533.)<1.;
            const bool Phone=FMath::Abs(FMath::Abs(At.Y)-1188.)<1. && FMath::Abs(At.X-2800.)<1.;
            // The lab and supply room are separated by two working doors.
            // Keep the actual ceiling tubes as the key lights so the creature,
            // trolley and door jambs all cast into the same pool.
            if (FMath::Abs(FMath::Abs(At.Y)-1188.)<1. && FMath::Abs(At.X-1393.)<1.) {
                if (auto* Tube=It->FindComponentByClass<UPointLightComponent>()) {
                    if (FMath::Abs(At.Z-335.)<2.) {
                        Tube->SetSourceRadius(7.f);
                        Tube->SetSoftSourceRadius(12.f);
                        Tube->SetSourceLength(92.f);
                        Tube->SetWorldRotation(FRotator(0.,0.,0.));
                        Tube->SetCastShadows(true);
                        Tube->ContactShadowLengthInWS=true;
                        Tube->ContactShadowLength=16.f;
                        Tube->MarkRenderStateDirty();
                    } else if (FMath::Abs(At.Z-242.)<2.)Tube->SetIntensity(82.f);
                }
            }
            if(auto* Lamp=It->FindComponentByClass<UPointLightComponent>(); Lamp && (Aisle || Phone)) {
                if(FMath::Abs(At.Z-335.)<2.) {
                    // Shape the specular streak along the tube. Keep the
                    // existing downward spot at the far end of the hall.
                    if(Key==TEXT("Neon")) {
                        Lamp->SetWorldRotation(FRotator(Phone?0.:90.,0.,Phone?90.:0.));
                        Lamp->SetSourceLength(106.f);
                    }
                    Lamp->SetSourceRadius(6.4f);
                    Lamp->SetSoftSourceRadius(14.f);
                    Lamp->SetAttenuationRadius(Phone?708.f:846.f);
                    Lamp->SetTemperature(Phone?6580.f:At.X==1770.?4210.f:5820.f);
                    Lamp->SetVolumetricScatteringIntensity(Phone?.77f:.49f);
                    if(Phone || At.X==1770. || At.X==2312.) {
                        Lamp->SetCastShadows(true);
                        Lamp->ContactShadowLengthInWS=true;
                        Lamp->ContactShadowLength=11.f;
                        Lamp->MarkRenderStateDirty();
                    }
                    if(Phone)Lamp->SetIntensity(At.Y<0?637.f:709.f);
                } else if(FMath::Abs(At.Z-242.)<2.) {
                    // The lower bounce has no reflection of its own.
                    Lamp->SetIntensity(Phone?74.f:108.f);
                }
            }
        }
        if (!Key.ToString().StartsWith(TEXT("Ward"))) continue;
        WardParts.Add(Key,*It);
        WardOrigin.Add(Key,It->GetActorLocation());
    }
    // Only the cold end of the service corridor catches the mist.
    if(auto* GateActor=Clinic(TEXT("WardGate"))) {
        auto* Mist=NewObject<ULocalFogVolumeComponent>(GateActor);
        Mist->SetMobility(EComponentMobility::Movable);
        Mist->SetWorldLocation({2880,-524,149});
        Mist->SetWorldScale3D(FVector(.82));
        Mist->SetHeightFogExtinction(0.f);
        Mist->SetRadialFogExtinction(.39f);
        Mist->SetFogAlbedo(FLinearColor(.61,.74,.78));
        Mist->RegisterComponent();
    }
    Ward.Set(FMath::RandRange(0,3),FMath::RandRange(0,1),FMath::RandRange(1,3),FMath::RandBool()?1:-1);
#if WITH_EDITOR
    FString Frame;
    Portrait=FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Frame);
    if (Portrait || FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck"))) Ward.Set(1,0,1,-1);
    if (FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck"))) Ward.Set(2,1,3,1);
#endif
    // Build with connected floors once. Every edge near a sliding leaf,
    // moving trolley or shutter is checked against live collision on use.
    for (auto& Leaf:Ward.Door) Leaf.Travel=1.;
    Ward.Gate=Ward.Shutter=1.;
    PoseWard(true);
    auto* Cart=Clinic(TEXT("WardCart"));
    if (Cart) Cart->SetActorEnableCollision(false);
    Hunter=GetWorld()->SpawnActor<ADAPursuer>();
    if (HasAuthority() && Hunter && Hunter->Prepare(GetPawn(),false,false,false,false,false,Ward.Line)) {
        for (int I=0;I<Ward.Doors;++I) {
            const FWardTrack Track(WardOrigin,I);
            const FVector E=FVector(119,119,165)+Track.Along.GetAbs()*144;
            Hunter->Changing(FBox(Track.Mid-E,Track.Mid+E));
        }
        Hunter->Changing(FBox(FVector(2580,-265,-15),FVector(3050,704,245)));
        Hunter->Changing(FBox(FVector(3270,-315,-15),FVector(3550,315,330)));
        Hunter->Changing(FBox(FVector(7760,-376,-285),FVector(8040,376,73)));
    } else if(!Hunter || HasAuthority()) UE_LOG(LogTemp,Error,TEXT("Ward has no connected hunting path"));
    if (Cart) Cart->SetActorEnableCollision(true);
    for (auto& Leaf:Ward.Door) Leaf.Travel=0.;
    Ward.Gate=Ward.Shutter=0.;
    Say(TEXT("Level 109    霓虹医院    /    四张床都空着，呼叫灯还在闪。"),5.f);
#if WITH_EDITOR
    if (Portrait) {
        auto View=[&](FVector Eye,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Eye-FVector(0,0,70));
            GetPawn()->FindComponentByClass<UCharacterMovementComponent>()->DisableMovement();
            SetControlRotation(FRotator(Pitch,Yaw,0));
        };
        Ward.Time=2.49;
        Ward.Door[0].Travel=Ward.Door[2].Travel=Ward.Door[4].Travel=1.;
        if (Frame==TEXT("Callback")) {
            Ward.Page=1;Ward.HangUp=Ward.Time+15.;
            View({1428,-1131,153},-7,-128);
        }
        if (Frame==TEXT("Isolation")) {
            Ward.Page=1;Ward.HangUp=Ward.Time+15.;Ward.Door[8].Travel=1.;
            View({1522,-423,152},-8,-99);
            if (Hunter && Hunter->Ready())Hunter->Portrait({1420,-1050,0},FRotator(0,-135,0));
        }
        if (Frame==TEXT("BedRail")) View({-302,-365,151},-7,-92);
        if (Frame==TEXT("Admit")) View({-625,-160,163},-4,15);
        if (Frame==TEXT("Infusion")) View({82,-285,149},-6,-144);
        if (Frame==TEXT("NightShift")) View({1035,-446,154},-6,-7);
        if (Frame==TEXT("Lightbox")) {
            Ward.Mounted=Ward.Film=true;
            View({1970,-16,161},4,96);
        }
        if (Frame==TEXT("Dispensary")) View({1390,-935,158},-12,-106);
        if (Frame==TEXT("RedLine")) View({3002,-1010,159},-8,-51);
        if (Frame==TEXT("Ramp") || Frame==TEXT("MotorCourt") || Frame==TEXT("BusStop")) {
            Ward.Called=true;Ward.Gate=1.;
            if (Frame==TEXT("Ramp")) View({3471,0,151},-12,1);
            if (Frame==TEXT("MotorCourt")) View({5143,40,-97},-3,-11);
            if (Frame==TEXT("BusStop")) {Ward.Beacon=true;Ward.Shutter=1.;View({8040,0,-102},-2,-30);}
        }
        if (Hunter && Hunter->Ready()) {
            if (Frame==TEXT("Threshold")) {
                Ward.Door[6].Travel=1.;
                View({2871,-532,135},-9,-98);
                Hunter->Portrait({2800,-967,0},{0,85,0});
            }
            if (Frame==TEXT("Reach")) {
                Ward.Door[6].Travel=1.;
                View({2476,-366,141},-8,-16);
                Hunter->StrikeFrame({2820,-577,0},103,.6);
            }
        }
    }
#endif
    PoseWard(true);
}

bool ADADesk::WardObstructed(int Index) const {
    const FWardTrack Track(WardOrigin,Index);
    auto Inside=[&](const AActor* Actor,double Radius) {
        if (!Actor) return false;
        const FVector D=Actor->GetActorLocation()-Track.Mid;
        return FMath::Abs(D.Z)<232 && FMath::Abs(D.Dot(Track.Along))<112+Radius &&
            FMath::Abs(D.X*Track.Along.Y-D.Y*Track.Along.X)<17+Radius;
    };
    if(Inside(Hunter,57))return true;
    for(auto* Reader:LivingReaders())if(Inside(Reader->GetPawn(),34))return true;
    return false;
}

void ADADesk::UseWard(AActor* Target) {
    if (!Target) return;
    const auto Device=WardDevice(Target);
    const bool Closing=Device.Kind==WUse::Call && Ward.Page && Device.Index!=Ward.Receiving();
    const int Receiver=Ward.Page?Ward.Receiving():1-Device.Index;
    const bool Blocked=Closing?(WardObstructed(4+Receiver) || WardObstructed(8+Receiver)):
        Device.Kind==WUse::Door && WardObstructed(Device.Index);
    const auto Result=Ward.Touch(Device,Blocked);
    if(Result==WEvent::Quiet)return;
    if(Result==WEvent::End){TravelTo(TEXT("/Game/Generated/L011"));return;}
    const FVector Here=(Result==WEvent::Ring || Result==WEvent::Seal)?
        WardOrigin.FindRef(WardTag(TEXT("Call"),Receiver)):Target->GetActorLocation();
    WardCue(Result,Here,Device.Kind==WUse::Call?uint8(Receiver):Ward.Line|(Ward.Film<<1));
    PoseWard(true);
}

void ADADesk::WardCue(DAWard::Event Result,FVector Here,uint8 Detail) {
    SceneCue(Detail,uint8(Result),Here);
    auto Ring=[&](float Range) {
        BaySound(TEXT("Bell"),Here,.87f);
        if (HasAuthority() && Hunter) Hunter->Provoke({Here.X,Here.Y,0},Range);
    };
    switch (Result) {
    case WEvent::Opening:case WEvent::Closing:
        BaySound(Result==WEvent::Opening?TEXT("OpenLatch"):TEXT("ShutLatch"),Here,.67f);
        if (HasAuthority() && Hunter) Hunter->Reconsider();
        break;
    case WEvent::Blocked:BaySound(TEXT("Catch"),Here);Say(TEXT("门口有东西，合不上。"),1.6f);break;
    case WEvent::ReadDesk:
        BaySound(TEXT("Pages"),Here);Say(TEXT("交班记录    每滴一下，灯就亮一次。有一床慢了半拍。"),5.f);break;
    case WEvent::FalseCall:Ring(6150.f);Say(TEXT("铃响了。床头那盏灯跟滴管对得上。"),2.8f);break;
    case WEvent::Film:
        BaySound(TEXT("Pages"),Here);
        Say(TEXT("床卡背后夹着一张底片。走廊中间有间阅片室。"),4.1f);break;
    case WEvent::NoFilm:
        BaySound(TEXT("Snap"),Here);Say((Detail&2)?TEXT("先把底片夹上去。"):TEXT("灯箱上空着。病房里还有几张床卡。"));break;
    case WEvent::Mounted:
        BaySound(TEXT("Snap"),Here);Say(TEXT("左边移，右边转。把两个黄十字对上黑印。"),4.3f);break;
    case WEvent::Move:BaySound(TEXT("Crank"),Here,.75f);break;
    case WEvent::Aligned:
        BaySound(TEXT("Relay"),Here);
        Say((Detail&1)?TEXT("底片上透出一个十字。东头有扇门也印着十字。"):
            TEXT("底片上透出一个三角。东头有扇门也印着三角。"),4.f);
        NextTone=Ward.Time+.31;
        break;
    case WEvent::Ring:
        Ring(5950.f);
        Say(Detail?TEXT("供应间响了。等它进去，再按一次关门。"):
                   TEXT("化验室响了。等它进去，再按一次关门。"),3.2f);
        break;
    case WEvent::Echo:Ring(5950.f);break;
    case WEvent::PickedUp:BaySound(TEXT("Relay"),Here,.54f);Say(TEXT("铃停了。"),1.2f);break;
    case WEvent::TwoShut:
        BaySound(TEXT("Static"),Here,.53f);
        Say(TEXT("对面两扇门都关着。它进不去。"),2.2f);break;
    case WEvent::Seal:
        for (int I:{4,8}) BaySound(TEXT("ShutLatch"),FWardTrack(WardOrigin,I+Detail).Mid,.67f);
        if (HasAuthority() && Hunter) Hunter->Reconsider();
        Say(Detail?TEXT("供应间的门在合上。"):TEXT("化验室的门在合上。"),1.9f);break;
    case WEvent::NoLine:BaySound(TEXT("Static"),Here);Say(TEXT("听筒里只有杂音。得先去阅片室。"));break;
    case WEvent::WrongLine:Ring(4700.f);Say(TEXT("这条线打不通。门上的记号和底片不一样。"));break;
    case WEvent::Dispatch:
        Ring(5870.f);
        BaySound(TEXT("Lift"),{3400,0,129});
        Say(TEXT("电话接通了。外面在拉卷帘。"),2.1f);break;
    case WEvent::Rolling:
        BaySound(TEXT("Tilt"),Here);
        if (HasAuthority() && Hunter) {Hunter->Reconsider();Hunter->Provoke(Here,1660.f);}
        break;
    case WEvent::Beacon:
        BaySound(TEXT("Drive"),Here);BaySound(TEXT("Chain"),{7909,0,-138});
        Say(TEXT("车台有回应了。街口的铁闸在升。"),3.2f);break;
    case WEvent::Out:Say(TEXT("卷帘开了。顺坡下去，找闪警灯的救护车。"),4.f);break;
    case WEvent::City:Say(TEXT("街口通了。站牌边的电话在响。"),3.2f);break;
    default:return;
    }
}

void ADADesk::PoseWard(bool Mechanisms) {
    // The ward pulses even when the player is not using a mechanism.
    // Avoid building strings for every bedside lamp on every frame.
    struct FDripSet {
        FName Drop,Feed,Pulse,Paper;
        explicit FDripSet(int I):Drop(WardTag(TEXT("Drop"),I)),Feed(WardTag(TEXT("Feed"),I)),
            Pulse(WardTag(TEXT("Pulse"),I)),Paper(WardTag(TEXT("Paper"),I)) {}
    };
    static const FDripSet Stations[]={FDripSet(0),FDripSet(1),FDripSet(2),FDripSet(3)};
    static const FName Strobes[]={TEXT("WardStrobe0"),TEXT("WardStrobe1")};
    static const FName Flashes[]={TEXT("WardFlash0"),TEXT("WardFlash1")};
    auto Move=[&](FName Id,FVector Delta) {
        if (auto* A=Clinic(Id)) A->SetActorLocation(WardOrigin.FindRef(Id)+Delta);
    };
    auto ShowPart=[&](FName Id,bool Visible) {
        if (auto* A=Clinic(Id); A && A->IsHidden()==Visible) A->SetActorHiddenInGame(!Visible);
    };
    auto SetLamp=[&](FName Id,float Intensity) {
        if (auto* A=Clinic(Id)) if (auto* L=A->FindComponentByClass<ULightComponent>())
            if (L->Intensity!=Intensity) L->SetIntensity(Intensity);
    };
    for (int I=0;I<4;++I) {
        const auto& Station=Stations[I];
        const bool On=Ward.Lamp(I);
        Move(Station.Drop,{0,0,-53.*Ward.Drip(I)});
        ShowPart(Station.Feed,On);
        SetLamp(Station.Pulse,On?195:8);
        if (Mechanisms) ShowPart(Station.Paper,!Ward.Film || Ward.Bed!=I);
    }
    const double Cycle=FMath::Fmod(Ward.Time,Ward.Beacon?.84:2.05);
    for (int I=0;I<2;++I) {
        const double Phase=Cycle-I*(Ward.Beacon?.42:.53);
        const bool On=Phase>=0 && (Phase<.15 || (Phase>.22 && Phase<.31));
        ShowPart(Strobes[I],On);
        SetLamp(Flashes[I],On?(Ward.Beacon?2130:1275):18);
    }
    SetLamp(TEXT("WardDrive"),Ward.Called?490:112);
    static const FName Returns[]={TEXT("WardReturn0"),TEXT("WardReturn1")};
    static const FName Bells[]={TEXT("WardBell0"),TEXT("WardBell1")};
    for (int I=0;I<2;++I) {
        const bool To=Ward.Page && Ward.Receiving()==I;
        const float Lamp=To?float(312.+214.*FMath::Cos(Ward.Time*6.4)):Ward.Page?151.f:16.f;
        SetLamp(Returns[I],Lamp);
        SetLamp(Bells[I],To?Lamp*1.22f:8.f);
    }
    if (!Mechanisms) return;
    for (int I=0;I<Ward.Doors;++I) {
        const FWardTrack Track(WardOrigin,I);
        const FVector Offset=Track.Along*(84.*Ward.Door[I].Gap());
        Move(Track.L,-Offset); Move(Track.R,Offset);
    }
    Move(TEXT("WardCart"),{0,-403*FMath::SmoothStep(0.,1.,Ward.Cart),0});
    for (auto Tag:{TEXT("WardGate"),TEXT("WardGateSill")}) Move(Tag,{0,0,320*Ward.Gate});
    Move(TEXT("WardShutter"),{0,0,330*Ward.Shutter});
    const FVector Centre(1940,262,187);
    const FRotator Rotation(90.*Ward.Angle,0,0);
    for (int I=0;I<14;++I) {
        const FName Id=WardTag(TEXT("Pin"),I);
        ShowPart(Id,Ward.Mounted);
        if (auto* Part=Clinic(Id); Part && Ward.Mounted) {
            const FVector Mark=WardOrigin.FindRef(Id)-Centre;
            Part->SetActorLocationAndRotation(Centre+Rotation.RotateVector(Mark)+FVector(21.*Ward.Offset,0,0),Rotation);
        }
    }
    if (auto* A=Clinic(TEXT("WardRotary"))) A->SetActorRotation(FRotator(0,90,90.*Ward.Angle));
    if (auto* A=Clinic(TEXT("WardSlide"))) A->SetActorRotation(FRotator(0,90,120.*Ward.Offset));
    for (int I=0;I<3;++I) ShowPart(WardTag(TEXT("Contact0"),I),Ward.Read && Ward.Line==0);
    for (int I=0;I<2;++I) ShowPart(WardTag(TEXT("Contact1"),I),Ward.Read && Ward.Line==1);
}

void ADADesk::ResetWard() {
    Ward.Page=0;
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (!Agent) return;
    FVector Place=Ward.Called?FVector(3650,0,93):Ward.Film?FVector(1130,0,93):FVector(-549,0,93);
    if (Hunter) {
        Hunter->BreakOff();
        if (FVector::Dist2D(Place,Hunter->GetActorLocation())<850)
            Place=Place.X>800?FVector(-549,0,93):FVector(609,311,93);
    }
    Agent->GetCharacterMovement()->StopMovementImmediately();
    Agent->SetActorLocation(Place,false,nullptr,ETeleportType::TeleportPhysics);
    SetControlRotation(FRotator(-5,0,0));
    RetryAt=0;
    PlayerCameraManager->StartCameraFade(1.f,0.f,.45f,FLinearColor::Black,true,false);
    Say(Ward.Called?TEXT("救护车道还开着。"):TEXT("它不会开门。记得把门合上。"),3.f);
}

void ADADesk::TickWard(float Dt) {
    bool Moving=false,Replan=false;
    for (int I=0;I<Ward.Doors;++I) {
        auto& Leaf=Ward.Door[I];
        if (Leaf.Travel==(Leaf.Open?1.:0.)) continue;
        Moving=true;
        const double Before=Leaf.Gap();
        if (Leaf.Advance(Dt,!Leaf.Open && WardObstructed(I))) {
            WardCue(WEvent::Blocked,FWardTrack(WardOrigin,I).Mid,0);
            Replan=true;
        }
        Replan|=(Before>.72)!=(Leaf.Gap()>.72) || Leaf.Travel==0 || Leaf.Travel==1;
    }
    const double Gate=Ward.Gate,Shutter=Ward.Shutter,Cart=Ward.Cart;
    auto InWay=[&](const AActor* Actor,double Radius) {
        if (!Actor) return false;
        const FVector P=Actor->GetActorLocation();
        const double Dy=P.Y-403*(1.-FMath::SmoothStep(0.,1.,Cart));
        return FMath::Abs(P.X-2783)<56+Radius && FMath::Abs(Dy)<131+Radius && (Ward.Across?Dy<0:Dy>0);
    };
    const auto Players=LivingReaders();
    const bool Blocked=InWay(Hunter,58) || Players.ContainsByPredicate([&](ADADesk* Person) {
        return InWay(Person->GetPawn(),36);
    });
    const int Page=Ward.Receiving();
    const double BeforeStep=Ward.Time;
    const auto Event=Ward.Advance(Dt,Blocked);
    const auto CallPulse=Ward.CheckBell(BeforeStep);
    if (CallPulse!=WEvent::Quiet)WardCue(CallPulse,WardOrigin.FindRef(WardTag(TEXT("Call"),Page)),uint8(Page));
    Moving|=Cart!=Ward.Cart || Gate!=Ward.Gate || Shutter!=Ward.Shutter;
    Replan|=Event!=WEvent::Quiet || (Cart!=Ward.Cart && (Ward.Cart==0 || Ward.Cart==1 ||
        FMath::FloorToInt(Cart*5)!=FMath::FloorToInt(Ward.Cart*5)));
    PoseWard(Moving);
    if (Hunter && Replan) Hunter->Reconsider();
    if(Event!=WEvent::Quiet)WardCue(Event,{},0);
    WardAmbience();
    if(InCrew())HuntCrew(Dt);
    else TickHunt(Dt);
    if (GetWorld()->GetTimeSeconds()>=Until) Feedback.Reset();
}

void ADADesk::WardAmbience() {
    if (Ward.Time>=NextTone) {
        if (Ward.Beacon) BaySound(TEXT("Bell"),WardOrigin.FindRef(TEXT("WardBus")),.82f);
        else if (Ward.Read && !Ward.Called) BaySound(TEXT("Bell"),WardOrigin.FindRef(WardTag(TEXT("Phone"),Ward.Line)),.74f);
        else if (!Ward.Film) BaySound(TEXT("CallBell"),WardOrigin.FindRef(TEXT("WardDesk")),.44f);
        NextTone=Ward.Time+(Ward.Beacon?4.2:6.4);
    }
    if (Hunter && Ward.Time>=NextScrape && !Hunter->Pursuing()) {
        BaySound(TEXT("ClumpPalm"),Hunter->GetActorLocation()+FVector(0,0,25),.57f);
        NextScrape=Ward.Time+FMath::FRandRange(4.5f,7.9f);
    }
}

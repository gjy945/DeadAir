#include "DAStation.h"
#include "CrewClock.h"
#include "Components/StaticMeshComponent.h"
#include "EngineUtils.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using KCue=DAKarst::Event;
using KMode=DAKarst::Ride;
using KFlight=DAKarst::Moth;
constexpr double CaveLane(int Pin) {return 48.45+Pin*.47;}
}

void ADADesk::SaveKarst(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Cave;
    const auto& K=Reader->Karst;
    F.Bits=uint32(K.Mode) | (uint32(Karst.Wing)<<3) | ((Karst.Pocket>0)<<6) |
        (Karst.Clip<<7) | (Karst.Coil<<8) | (Karst.Heard<<9) | (Karst.Broken<<10) |
        (Karst.Pinned<<11) | (Karst.Moored<<12) | (K.Camp<<13) | (K.Across<<14) |
        (Karst.Done<<15) | ((K.Pin+1)<<16) | ((int(Karst.Pump)+1)<<18) |
        (Reader->WingFocus<<20) | (Reader->AtRoots<<21) | (UsedPins<<22) | (Survey<<24) | (Karst.RungCode()<<26);
    F.Time=Karst.Time;
    F.Height=FMath::RoundToInt(Karst.Height*1000.);
    F.Depth=FMath::RoundToInt(K.Depth*1000.);
    F.Across=FMath::RoundToInt(K.Offset*1000.);
    F.Slide=EncodeTravel<uint8>(K.Slide);
    F.Echo=EncodeTravel<uint8>(Karst.Echo/1.12);
    F.Tar=EncodeTravel<uint8>(K.Tar);
    F.Wash=EncodeTravel<uint8>(K.Wet);
    F.Beacon=EncodeTravel<uint8>(Karst.Beacon/23.);
    F.Dust=EncodeTravel<uint8>((DustUntil-Karst.Time)/3.9);
    F.Split=Karst.Broken?EncodeTravel<uint8>((Karst.Time-Karst.Pitch)/1.4):0;
    F.Landing=Reader->CaveLanding;
    F.Yaw=FRotator::CompressAxisToShort(MothYaw);
    F.Moth=MothHere*100.;
    F.Origin=K.Busy()?Reader->RopeFrom*100.:Reader->CaveSafe;
}

void ADADesk::CaveHarness(bool Active) {
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    auto* Move=Agent->GetCharacterMovement();
    if(Active) {
        Agent->UnCrouch();Move->StopMovementImmediately();Move->DisableMovement();
        Agent->RopeSide=Karst.OnLine()?Karst.Pin:0;
        NextRopeInput=GripTimeout=0.;
        if(Karst.OnLine() && IsLocalController()) {
            Say(Binding(TEXT("Forward")).GetDisplayName().ToString()+TEXT(" 放绳    ")+
                Binding(TEXT("Back")).GetDisplayName().ToString()+TEXT(" 收绳    ")+
                Binding(TEXT("Left")).GetDisplayName().ToString()+TEXT(" / ")+
                Binding(TEXT("Right")).GetDisplayName().ToString()+TEXT(" 横移"),6.f);
        }
    } else {
        Agent->RopeSide=0;DownRope=AcrossRope=0;
        Move->SetMovementMode(MOVE_Walking);
        if(HasAuthority()) {CaveSafe=Agent->GetActorLocation();++CaveLanding;}
    }
    Agent->ForceNetUpdate();
}

void ADADesk::ReceiveKarst(float Dt) {
    const auto& F=Shared.Cave;
    const uint32 S=F.Bits;
    auto& K=Karst;
    const bool Busy=K.Busy();
    const auto Before=K.Mode;
    K.Time=DACrewClock::LocalClock(K.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Transit=FMath::Clamp(K.Time-F.Time,0.,.15);
    K.Mode=KMode(S&7);K.Wing=KFlight((S>>3)&7);K.Pocket=(S&64)?1:-1;
    K.ReceiveRungs(S>>26,Transit);
    K.Clip=S&128;K.Coil=S&256;K.Heard=S&512;K.Broken=S&1024;
    K.Pinned=S&2048;K.Moored=S&4096;K.Camp=S&8192;K.Across=S&16384;K.Done=S&32768;
    K.Pin=int((S>>16)&3)-1;K.Pump=int((S>>18)&3)-1;
    WingFocus=S&(1<<20);AtRoots=S&(1<<21);UsedPins=(S>>22)&3;Survey=(S>>24)&3;
    K.Height=F.Height*.001;
    if(K.Pump)K.Height=FMath::Clamp(K.Height+Transit*K.Pump*(K.Pump>0.?.79:1.23),0.,8.49);
    K.Tar=F.Tar/255.;K.Wet=F.Wash/255.;
    K.Echo=FMath::Max(0.,F.Echo*(1.12/255.)-Transit);
    K.Beacon=FMath::Max(0.,F.Beacon*(23./255.)-Transit);
    DustUntil=F.Time+F.Dust*(3.9/255.);
    K.Pitch=K.Broken?F.Time-F.Split*(1.4/255.):0.;
    const double Alpha=HasFrame?1.-FMath::Exp(-25.*Dt):1.;
    MothHere=FMath::Lerp(MothHere,FVector(F.Moth)*.01,Alpha);
    MothYaw+=Alpha*FMath::FindDeltaAngleDegrees(MothYaw,double(FRotator::DecompressAxisFromShort(F.Yaw)));
    if(!Fallen()) {
        if(!Busy && K.Busy())CaveHarness(true);
        if(K.Busy()) {
            RopeFrom=FVector(F.Origin)*.01;
            K.Slide=FMath::Clamp(F.Slide/255.+Transit*(K.Mode==KMode::Clipping?.68:K.Mode==KMode::Leaving?-.68:0.),0.,1.);
            // Only predict the cable path. Grip loss and dismount are host decisions.
            const double Blend=Before==KMode::Descent && K.Mode==Before?Alpha:1.;
            K.Depth=FMath::Lerp(K.Depth,FMath::Clamp(F.Depth*.001+Transit*DownRope*(DownRope>0?2.32:1.56),0.,64.),Blend);
            K.Offset=FMath::Lerp(K.Offset,FMath::Clamp(F.Across*.001+Transit*AcrossRope*1.84,-2.42,2.42),Blend);
            PlaceClimber(K.Mode==KMode::Lifting,false);
        } else if(Busy || CaveLanding!=F.Landing) {
            GetPawn()->SetActorLocation(F.Origin,false,nullptr,ETeleportType::TeleportPhysics);
            CaveHarness(false);
        }
    }
    CaveLanding=F.Landing;
    PoseKarst();
}

void ADADesk::KarstInput() {
    if(!Karst.OnLine())return;
    auto Axis=[this](FName A,FName B){return Screen==Page::Play?int8(int(Held(A))-int(Held(B))):int8(0);};
    const auto Down=Axis(TEXT("Forward"),TEXT("Back")),Side=Axis(TEXT("Right"),TEXT("Left"));
    if(Down==DownRope && Side==AcrossRope && Karst.Time<NextRopeInput)return;
    NextRopeInput=Karst.Time+.065;DownRope=Down;AcrossRope=Side;
    ServerKarstGrip(Down,Side);
}

void ADADesk::ServerKarstGrip_Implementation(int8 Down,int8 Side) {
    if(!InKarst || !Briefed || !GetPawn() || Fallen() || !Karst.OnLine() ||
       Down< -1 || Down>1 || Side< -1 || Side>1)return;
    DownRope=Down;AcrossRope=Side;GripTimeout=Karst.Time+.32;
}

bool ADADesk::PlaceClimber(bool Lift,bool Sweep) {
    APawn* Agent=GetPawn();
    FVector Goal=RopeFrom+FVector(0,0,Karst.Height);
    if(!Lift) {
        // Clear the steel cleat on the way out. In co-op each anchor has
        // its own plane, so both climbers can swing to the same dry side.
        const FVector Edge(InCrew()?CaveLane(Karst.Pin):48.45,Karst.Offset,1.03-Karst.Depth);
        const double PinY=Karst.Pin*1.72;
        const FVector Bypass(RopeFrom.X,PinY+(RopeFrom.Y<PinY?-1.14:1.14),FMath::Max(1.09,RopeFrom.Z));
        const double T=Karst.Slide;
        Goal=T<.29?FMath::Lerp(RopeFrom,Bypass,DAKarst::Ease(T/.29)):
                    FMath::Lerp(Bypass,Edge,DAKarst::Ease((T-.29)/.71));
    }
    FHitResult Hit;
    Agent->SetActorLocation(Goal*100.,Sweep,&Hit);
    if(Hit.IsValidBlockingHit() && FVector::Dist(Agent->GetActorLocation(),Goal*100.)>18.) {
        UE_LOG(LogTemp,Warning,TEXT("Pitch obstructed by %s at %s"),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
        return false;
    }
    return true;
}

void ADADesk::PoseCaveLines() {
    auto* Tail=Landmark(TEXT("PitTail"));
    if(!Tail)return;
    auto* Mesh=Cast<UStaticMeshComponent>(Tail->GetRootComponent());
    if(!Mesh)return;
    if(!SpareTail.IsValid()) {
        auto* Copy=NewObject<UStaticMeshComponent>(Tail);
        Copy->SetMobility(EComponentMobility::Movable);
        Copy->SetStaticMesh(Mesh->GetStaticMesh());Copy->SetMaterial(0,Mesh->GetMaterial(0));
        Copy->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Copy->RegisterComponent();SpareTail=Copy;
    }
    auto Stretch=[](USceneComponent* Part,FVector A,FVector B) {
        const auto Axis=B-A;
        Part->SetWorldTransform(FTransform(FQuat::FindBetweenNormals(FVector::UpVector,Axis.GetSafeNormal()),
            (A+B)*50.,FVector(.043,.043,Axis.Size())));
    };
    ADAOperator* Riders[2]={};
    if(UsedPins)for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
        if(It->RopeSide && !It->Fallen)Riders[It->RopeSide>0]=*It;
    for(int I=0;I<2;++I) {
        auto* Top=Landmark(I?TEXT("PitLineR"):TEXT("PitLineL"));
        if(!Top)continue;
        const bool Set=(UsedPins&(1<<I))!=0;
        const int Pin=I?1:-1;
        auto* Piece=I?SpareTail.Get():Mesh;
        Piece->SetVisibility(Set);
        Top->SetActorHiddenInGame(!Set);
        if(!Set)continue;
        const double X=CaveLane(Pin)+.44;
        const FVector Start(48.89,1.72*Pin,1.3);
        FVector Knot(X,Start.Y,1.22);
        if(Riders[I]) {
            const auto Where=Riders[I]->GetActorLocation()*.01;
            if(Where.X>47.35)Knot=FVector(X,Where.Y,FMath::Min(1.22,Where.Z+.4));
        }
        Stretch(Top->GetRootComponent(),Start,Knot);
        Stretch(Piece,Knot,FVector(X,1.72*Pin,-63.98));
    }
}

// Advance a checkpoint only after everyone left alive has reached it.
// On a wipe the same level is reloaded with the party's bags at this post.
void ADADesk::SaveSurvey(uint8 Post) {
    if(Post<=Survey)return;
    auto* Shift=GetGameInstance<UDANightShift>();
    Survey=Shift->SurveyPost=Post;
    Shift->Checkpoint.Reset();
    for(auto* Peer:LivingReaders())Shift->Checkpoint.Add(Peer->CrewTicket,FDAEntry{Peer->Satchel,Peer->RoomLamp});
    if(Post==1)Announce(TEXT("人齐了。在测绘站留个记号。"),2.5f);
    if(Post==2)Announce(TEXT("全员过河。前面是浮台。"),2.5f);
}

void ADADesk::JoinKarst(ADADesk* Reader) {
    if(Reader==this) {
        Survey=GetGameInstance<UDANightShift>()->SurveyPost;
        if(Survey)Karst.Clip=Karst.Coil=true;
        if(Survey==3){Karst.Height=7.6;Karst.Pinned=Karst.Moored=true;}
    }
    auto& K=Reader->Karst;
    if(Reader!=this)K.ReadWorld(Karst);
    if(!Survey)return;
    K.Camp=true;K.Across=Survey>=2;
    APawn* Person=Reader->GetPawn();
    const bool Riding=Karst.RunningLift();
    const auto Base=Riding?FVector(12420,-16,-6308):Karst.Moored?FVector(13520,0,-5536):
                    K.Across?FVector(11100,0,-6292):FVector(5700,0,-6292);
    auto Point=Base+FVector(0,0,100.*Karst.Height);
    if(!Riding)Point=Base;
    for(double Offset:{0.,-102.,102.,-197.,197.}) {
        auto Candidate=Point+FVector(0,Offset,0);
        bool Taken=false;
        for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
            if(*It!=Person && !It->Fallen && FVector::Dist(Candidate,It->GetActorLocation())<82.){Taken=true;break;}
        if(!Taken){Point=Candidate;break;}
    }
    Person->SetActorLocation(Point,false,nullptr,ETeleportType::TeleportPhysics);
    if(!Reader->IsLocalController())Reader->ClientSetLocation(Point,FRotator::ZeroRotator);
    if(Riding) {
        Reader->RopeFrom=Point*.01-FVector(0,0,K.Height);
        K.Mode=KMode::Lifting;Reader->CaveHarness(true);
    }
}

void ADADesk::KarstOperate(ADADesk* Reader,AActor* Target) {
    auto& K=Reader->Karst;
    if(Reader!=this)K.ReadWorld(Karst);
    if(Karst.Done || K.OnLine() || Reader->AtRoots)return;
    const auto At=Reader->GetPawn()->GetActorLocation();
    const FName Id=Target && !Target->IsHidden() && Target->Tags.Num()?Target->Tags[0]:NAME_None;
    if(K.Mode==KMode::Lifting) {
        // Any rider can stop the raft. Two F presses arriving together
        // must not open the valve and immediately reverse the same stroke.
        if(Karst.Pump>0. && Karst.Time-ValveAt>.42)KarstOutcome(Reader,Karst.OperateLift());
    } else if(Id==TEXT("PitCase") && !Karst.Clip) {
        Karst.Clip=true;JourneySound(TEXT("OpenLatch"),At,1.f);
        Announce(Karst.Coil?TEXT("安全扣拿到了。去井边挂绳。"):TEXT("有安全扣。箱子里没绳子。"),2.4f);
    } else if(Id==TEXT("PitChime") && !Karst.Coil && Karst.Strike()==KCue::Click) {
        JourneySound(TEXT("Crack"),At,.65f);
    } else if(Id==(Karst.Pocket<0?TEXT("PitCoilL"):TEXT("PitCoilR")) && !Karst.Coil) {
        Karst.Coil=true;JourneySound(TEXT("Drape"),At,.91f);
        Announce(Karst.Clip?TEXT("绳子找到了。井边有两个挂点。"):TEXT("绳子找到了。岸上的箱子里有扣子吗？"),3.f);
    } else if(Id==TEXT("PitPinL") || Id==TEXT("PitPinR")) {
        const int Pin=Id==TEXT("PitPinL")?-1:1;
        const int Slot=Pin<0?1:2;
        if((UsedPins&Slot)!=0){Reader->ClientInfo(TEXT("这根绳有人。看看另一边。"),1.8f);return;}
        const auto ActionCue=K.Attach(Pin);
        if(ActionCue==KCue::Short)Reader->ClientInfo(K.Clip?TEXT("缺绳子。回岔洞找找。"):TEXT("还缺安全扣，回岸边找箱子。"),2.8f);
        if(ActionCue!=KCue::Tie)return;
        UsedPins|=Slot;
        Reader->RopeFrom=At*.01;
        Reader->CaveHarness(true);JourneySound(TEXT("Chain"),At,.76f);
    } else if(Id==TEXT("PitLadder") && K.Camp && !K.Busy() && Karst.PushLadder()) {
        Reader->Clack=Karst.Time+.65;
        JourneySound(TEXT("Rattle"),FVector(8450,476,-6390),.84f);
    } else if(Id==TEXT("PitSend") && K.Camp && !K.Across && Karst.Beacon<=0.) {
        if(K.Send()!=KCue::Line)return;
        Karst.Beacon=K.Beacon;Karst.Wing=K.Wing;Karst.Pursuit=Karst.Search=0.;
        WingTarget.Reset();
        JourneySound(TEXT("Crank"),At,.82f);
        Announce(TEXT("灯滑出去了。蛾子正跟着它。"),2.1f);
    } else if(Id==TEXT("PitValve") && !Karst.Moored && !Karst.RunningLift()) {
        const auto People=LivingReaders();
        for(auto* Peer:People) {
            const auto Feet=Peer->GetPawn()->GetActorLocation()*.01;
            if(!Peer->Karst.Across || Peer->Karst.Busy() || CastChecked<ADAOperator>(Peer->GetPawn())->GetCharacterMovement()->IsFalling() ||
               !DAKarst::Passage::Aboard(Feet.X,Feet.Y,Feet.Z)) {
                Reader->ClientInfo(Peer==Reader?TEXT("站到浮台中间再拧。"):TEXT("还有人没上浮台。"),2.1f);
                return;
            }
        }
        if(Karst.OperateLift()!=KCue::Draw)return;
        ValveAt=Karst.Time;
        for(auto* Peer:People) {
            Peer->RopeFrom=Peer->GetPawn()->GetActorLocation()*.01;
            Peer->Karst.Mode=KMode::Lifting;
            Peer->CaveHarness(true);
        }
        JourneySound(TEXT("Sluice"),At,.84f);
        Announce(TEXT("进水了。两道黄线齐了就压棘爪。"),4.f);
    }
    PoseKarst();
}

void ADADesk::KarstOutcome(ADADesk* Reader,KCue E) {
    if(E==KCue::None)return;
    auto* Person=CastChecked<ADAOperator>(Reader->GetPawn());
    const auto At=Person->GetActorLocation();
    switch(E) {
    case KCue::Long:
        JourneySound(TEXT("Rattle"),FVector(1810,Karst.Pocket*581,162),1.f);
        DustUntil=Karst.Time+3.9;
        Announce(Karst.Pocket<0?TEXT("左边还有回声。"):TEXT("右边还有回声。"),2.1f);break;
    case KCue::Grip:JourneySound(TEXT("Runoff"),At,.76f);Reader->ClientInfo(TEXT("绳子打滑，往干的那边荡！"),2.4f);break;
    case KCue::Dry:JourneySound(TEXT("Drape"),At,.45f);break;
    case KCue::Foot:case KCue::Lip:
        Reader->CaveHarness(false);JourneySound(TEXT("Boots"),At,.65f);
        if(E==KCue::Foot)Reader->ClientInfo(TEXT("井底还有盏灯挂在滑索上。"),2.5f);
        break;
    case KCue::Crack:JourneySound(TEXT("OakCreak"),At,.88f);Reader->ClientInfo(TEXT("踩裂了，慢点！"),1.5f);break;
    case KCue::Break:JourneySound(TEXT("Snap"),FVector(8860,540,-6400),1.f);Announce(TEXT("桥断了！下游还有条石脊。"),2.6f);break;
    case KCue::Sink:JourneySound(TEXT("ClumpPalm"),At,.84f);Reader->ClientInfo(TEXT("脚下有东西！踩回浅色石头上。"),2.4f);break;
    case KCue::Loose:JourneySound(TEXT("Puddle"),At,.65f);break;
    case KCue::Lock:JourneySound(TEXT("Relay"),At,.9f);break;
    case KCue::Braked:JourneySound(TEXT("Chain"),FVector(12708,103,-5534),.94f);Announce(TEXT("卡住了。能上岸了。"),2.4f);break;
    case KCue::Overflow:JourneySound(TEXT("Runoff"),FVector(12708,103,-6294+Karst.Height*100.),.84f);
        Announce(TEXT("没咬住。等水退下去，再拧一次。"),3.f);break;
    case KCue::Alarm:JourneySound(TEXT("Rasp"),MothHere*100.,1.22f);break;
    case KCue::Taken:case KCue::Sting:case KCue::Fall:
        UE_LOG(LogTemp,Display,TEXT("Cave casualty source=%d at=%s clock=%.2f light=%.3f clack=%.3f moth=%s"),int(E),*At.ToString(),Karst.Time,Karst.Beacon,Reader->Clack,*MothHere.ToString());
        JourneySound(E==KCue::Taken?TEXT("ClumpHit"):E==KCue::Sting?TEXT("Rasp"):TEXT("Sluice"),At,1.f);
        Person->RopeSide=0;Reader->Karst.Mode=KMode::Free;
        Reader->WingFocus=false;DieHere(Person);break;
    case KCue::End:
        if(!Reader->AtRoots)Reader->ClientInfo(TEXT("到 74 号桩了。等后面的人过来。"),3.f);
        Reader->AtRoots=true;break;
    default:break;
    }
}

void ADADesk::KarstHunt(double Dt,const FReaders& Players) {
    ADADesk* Chosen=nullptr;
    ADADesk* Heard=nullptr;
    double Best=1.e9,Range=1.e9,NearestSound=1.e9;
    bool Light=false,Noise=false;
    const auto Direction=FRotator(0,MothYaw,0).Vector();
    for(auto* Peer:Players) {
        const auto& K=Peer->Karst;
        if(Peer->Fallen() || !K.Camp || K.Busy())continue;
        auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
        const auto Here=Body->GetActorLocation()*.01;
        if(Here.X>119.)continue;
        const auto Ray=Here-MothHere;
        const double Dist=Ray.Size();
        const bool Loud=Peer->Clack>Karst.Time;
        if(Loud && Dist<NearestSound){Heard=Peer;NearestSound=Dist;}
        if(Dist>=19.5)continue;
        const bool Shine=(Body->Wear&8) && Peer->GetControlRotation().Vector().Dot(-Ray.GetSafeNormal())>.88;
        const bool Ahead=Direction.Dot(Ray.GetSafeNormal2D())>-.08;
        const bool Marked=WingTarget.Get()==Peer && Karst.Hunting();
        // A splash behind the wings draws a search to that sound, never
        // a through-wall attack or a live position through solid stone.
        if((!Ahead && !Shine) || !(Loud || Shine || Marked || (Dist<2.55 && Karst.Beacon<=0.)))continue;
        const auto Chest=Here*100.+FVector(0,0,Body->bIsCrouched?16.:31.);
        if(GetWorld()->LineTraceTestByChannel(MothHere*100.,Chest,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Body)))continue;
        const double Rating=Dist-(Marked?2.:0.)-(Shine?3.4:0.)-(Dist<1.08?40.:0.);
        if(Rating>=Best)continue;
        Best=Rating;Chosen=Peer;Range=Dist;Light=Shine;Noise=Loud;
    }
    const auto Was=Karst.Wing;
    const auto Action=Karst.Track(Dt,Chosen!=nullptr,Chosen?Noise:Heard!=nullptr,Light,Range,
                                   FVector::Dist(MothLast,MothHere),FVector::Dist(MothHere,MothPerch));
    if(Chosen && Karst.Hunting()) {
        WingTarget=Chosen;
        MothLast=Chosen->GetPawn()->GetActorLocation()*.01+FVector(0,0,.32);
    } else if(Heard && Was!=Karst.Wing && Karst.Wing==KFlight::Search) {
        MothLast=FVector(Heard->GetPawn()->GetActorLocation().X*.01,5.4,-62.8);
        WingTarget=Heard;
    }
    if(!Karst.Hunting())WingTarget.Reset();
    if(Chosen)KarstOutcome(Chosen,Action);
    if(Action==KCue::Sting) {
        WingTarget.Reset();Karst.Wing=KFlight::Return;Karst.Search=Karst.Pursuit=0.;
    }
    FlyToMark(Dt,nullptr);
}

void ADADesk::TickKarstCrew(float Dt) {
    if(!GetPawn() || Karst.Done)return;
    const auto People=LivingReaders();
    for(double Left=Dt;Left>1.e-6;) {
        const double Step=FMath::Min(Left,1./60.);
        Left-=Step;
        KarstOutcome(this,Karst.ClockStep(Step));
        const double Before=Karst.Height;
        const auto Winch=Karst.LiftStep(Step);
        if(Before<7.05 && Karst.Band() && Karst.Pump>0.) {
            JourneySound(TEXT("Relay"),FVector(12708,103,-5570),.86f);
            Announce(TEXT("两道黄线齐了！"),1.18f);
        }
        KarstOutcome(this,Winch);
        ADADesk* Runner=nullptr;
        for(auto* Peer:People) {
            if(Peer->Fallen())continue;
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            auto& K=Peer->Karst;
            if(Peer!=this)K.ReadWorld(Karst);
            if(K.OnLine()) {
                const bool Fresh=Peer->GripTimeout>=Karst.Time;
                const auto ActionCue=K.LineStep(Step,Fresh?Peer->DownRope:0,Fresh?Peer->AcrossRope:0);
                if(K.Mode==KMode::Descent && Fresh && Peer->DownRope && K.Time>Peer->Drip) {
                    Peer->Drip=K.Time+.81;
                    JourneySound(K.Wash()?TEXT("Runoff"):TEXT("Drape"),Body->GetActorLocation(),K.Wash()?.64f:.27f);
                }
                KarstOutcome(Peer,Peer->PlaceClimber(false,true)?ActionCue:KCue::Fall);
                continue;
            }
            if(K.Mode==KMode::Lifting) {
                if(!Peer->PlaceClimber(true,true)){KarstOutcome(Peer,KCue::Fall);continue;}
                if(!Karst.RunningLift()) {K.Mode=KMode::Free;Peer->CaveHarness(false);}
                continue;
            }
            const auto At=Body->GetActorLocation()*.01;
            const bool Airborne=Body->GetCharacterMovement()->IsFalling();
            if(K.OnBoards(At.X,At.Y) && !Airborne) {
                if(Body->GetVelocity().Size2D()>371.)Runner=Peer;
                if(Peer->LastAir || Runner==Peer)Peer->Clack=Karst.Time+.72;
            }
            Peer->LastAir=Airborne;
            const auto StepResult=K.Footing(Step,At.X,At.Y,At.Z,Airborne);
            if(StepResult!=KCue::End)Peer->AtRoots=false;
            KarstOutcome(Peer,StepResult);
        }
        KarstOutcome(Runner?Runner:this,Karst.BridgeStep(Step,Runner!=nullptr));
        KarstHunt(Step,People);
    }
    int Alive=0,Bottom=0,Bank=0,Through=0;
    UsedPins=0;
    for(auto* Peer:People) {
        if(Peer->Fallen())continue;
        Peer->WingFocus=WingTarget.Get()==Peer && Karst.Hunting();
        const auto& K=Peer->Karst;
        if(K.OnLine())UsedPins|=K.Pin<0?1:2;
        ++Alive;
        if(K.Camp)++Bottom;
        if(K.Across)++Bank;
        if(Peer->AtRoots)++Through;
    }
    if(Alive && Bottom==Alive)SaveSurvey(Bank!=Alive?1:Karst.Moored?3:2);
    if(Alive && Through==Alive) {
        Karst.Done=true;
        TravelTo(TEXT("/Game/Generated/L023"));
    }
    PoseKarst();
}

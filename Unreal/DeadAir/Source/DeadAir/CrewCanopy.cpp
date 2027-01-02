#include "DAStation.h"
#include "CrewClock.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using GSignal=DACanopy::Call;
using Stop=DACanopy::Landing;
FVector CrownSeat(DACanopy::Point P,int Slot=0) {
    const auto Q=DACanopy::Seat(P,Slot);
    return FVector(Q.X*100.,Q.Y*100.,Q.Z*100.+109.6);
}
}

void ADADesk::SaveGrove(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    using DACrewClock::EncodeTravel;
    auto& F=Frame.Garden;
    const auto& R=Reader->Grove;
    F.Flags=(Grove.Wet>0) | ((Grove.Choice>0)<<1) | ((Grove.Arm>0)<<2) | (uint32(Grove.Direction+1)<<3) |
        (Grove.Pipe<<5) | (Grove.Restored<<6) | (Grove.Complete<<7) | (R.Aboard<<8) |
        (R.Ladle<<9) | ((R.Stream>=0.)<<10) | (uint32(R.Lens+1)<<11) | (Reader->GroveFear<<13) |
        (SnowDog.Pursuit<<14) | (JarHand.IsValid()<<15) | (GlassHand.IsValid()<<16);
    F.Time=Grove.Time;
    F.Cable=EncodeTravel<uint16>(Grove.T);
    F.Stream=EncodeTravel<uint16>(R.Stream);
    F.Slot=Reader->BasketSlot;
    F.AimY=FMath::RoundToInt(Grove.SpotY*1000.);
    F.AimZ=FMath::RoundToInt(Grove.SpotZ*1000.);
    F.Heat=EncodeTravel<uint8>(Grove.Heat);
    F.Pressure=EncodeTravel<uint8>(Grove.Pressure);
    F.Drip=EncodeTravel<uint8>(Grove.Drip);
    F.Chorus=EncodeTravel<uint8>(Grove.Chorus/3.3);
    F.Lure=EncodeTravel<uint8>(Grove.Lure/11.4);
    F.Offset=Reader->RideOffset;
    F.Landed=Reader->GroveLanded;
    F.Landing=Reader->GroveLanding;
}

void ADADesk::HoldGrove(bool Engage) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    auto* Motion=Body->GetCharacterMovement();
    GlassPitch=GlassSide=0;GlassUntil=NextGlassInput=0.;
    if(Engage) {
        Body->UnCrouch();
        Motion->StopMovementImmediately();Motion->DisableMovement();
        if(Grove.Lens && IsLocalController())
            Say(Binding(TEXT("Left")).GetDisplayName().ToString()+TEXT(" / ")+
                Binding(TEXT("Right")).GetDisplayName().ToString()+TEXT(" 横转    ")+
                Binding(TEXT("Forward")).GetDisplayName().ToString()+TEXT(" / ")+
                Binding(TEXT("Back")).GetDisplayName().ToString()+TEXT(" 俯仰。照绳圈里的树脂。"),6.8f);
    } else {
        Motion->SetMovementMode(MOVE_Walking);
        if(HasAuthority()) {GroveLanding=Body->GetActorLocation();++GroveLanded;}
    }
    Body->ForceNetUpdate();
}

void ADADesk::ReceiveGrove(float Dt) {
    const auto& F=Shared.Garden;
    const uint32 S=F.Flags;
    const bool HeldBefore=Grove.Heavy();
    const int OldDirection=Grove.Direction;
    const double OldStream=Grove.Stream;
    Grove.Time=DACrewClock::LocalClock(Grove.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Transit=FMath::Clamp(Grove.Time-F.Time,0.,.15);
    const double Alpha=HasFrame?1.-FMath::Exp(-25.*Dt):1.;
    Grove.Wet=(S&1)?1:-1;Grove.Choice=(S&2)?1:-1;Grove.Arm=(S&4)?1:-1;
    Grove.Direction=int((S>>3)&3)-1;
    Grove.Pipe=S&32;Grove.Restored=S&64;Grove.Complete=S&128;
    Grove.Aboard=S&256;Grove.Ladle=S&512;Grove.Lens=int((S>>11)&3)-1;
    GroveFear=S&(1<<13);SnowDog.Pursuit=S&(1<<14);
    JarOut=S&(1<<15);GlassBusy=S&(1<<16);
    BasketSlot=F.Slot;
    const double Track=FMath::Clamp(F.Cable/65535.+Transit*Grove.Direction/DACanopy::Water::Duration,0.,1.);
    Grove.T=Grove.Direction && OldDirection==Grove.Direction?FMath::Lerp(Grove.T,Track,Alpha):Track;
    const double Water=FMath::Min(1.,F.Stream/65535.+Transit/6.55);
    Grove.Stream=(S&1024)?(OldStream<0.?Water:FMath::Lerp(OldStream,Water,Alpha)):-1.;
    Grove.SpotY=FMath::Lerp(Grove.SpotY,.001*F.AimY,Alpha);
    Grove.SpotZ=FMath::Lerp(Grove.SpotZ,.001*F.AimZ,Alpha);
    Grove.Heat=F.Heat/255.;Grove.Pressure=F.Pressure/255.;Grove.Drip=F.Drip/255.;
    Grove.Chorus=F.Chorus*(3.3/255.);Grove.Lure=F.Lure*(11.4/255.);
    if(Hunter) {
        SnowDog.Feet=FMath::Lerp(SnowDog.Feet,FVector(Shared.Threat),Alpha);
        const double Heading=FRotator::DecompressAxisFromByte(Shared.Facing);
        SnowDog.Angle+=Alpha*FMath::FindDeltaAngleDegrees(SnowDog.Angle,Heading);
        Hunter->ClimbTo(SnowDog.Feet,FRotator(0.,SnowDog.Angle,0.),Dt);
    }
    if(!Fallen()) {
        if(Grove.Heavy() && !HeldBefore)HoldGrove(true);
        if(Grove.Aboard || Grove.Stream>=0.) {
            RideOffset=F.Offset;
            MoveGroveRider(!Grove.Aboard,false,false);
        } else if(!Grove.Heavy() && (HeldBefore || F.Landed!=GroveLanded)) {
            GetPawn()->SetActorLocation(F.Landing,false,nullptr,ETeleportType::TeleportPhysics);
            HoldGrove(false);
        }
    }
    GroveLanded=F.Landed;
    PoseGrove();
}

void ADADesk::GroveInput() {
    if(!Grove.Lens)return;
    auto Axis=[this](FName A,FName B){return Screen==Page::Play?int8(int(Held(A))-int(Held(B))):int8(0);};
    const auto Along=Axis(TEXT("Forward"),TEXT("Back")),Side=Axis(TEXT("Right"),TEXT("Left"));
    if(GlassPitch==Along && GlassSide==Side && NextGlassInput>Grove.Time)return;
    GlassPitch=Along;GlassSide=Side;NextGlassInput=Grove.Time+.055;
    ServerTurnGlass(Along,Side);
}
void ADADesk::ServerTurnGlass_Implementation(int8 Along,int8 Across) {
    if(!InGrove || !Briefed || !GetPawn() || Fallen() || !Grove.Lens ||
       Along< -1 || Along>1 || Across< -1 || Across>1)return;
    GlassPitch=Along;GlassSide=Across;GlassUntil=Grove.Time+.26;
}

bool ADADesk::MoveGroveRider(bool Chute,bool Landing,bool Sweep) {
    const double CablePhase=Landing?1.:Chute?Grove.Stream:Grove.Direction<0?1.-Grove.T:Grove.T;
    const double Mix=1.-DACanopy::Ease(FMath::Clamp(CablePhase*(Chute?8.2:17.),0.,1.));
    const auto Position=Chute?(Landing?DACanopy::Point{27.5,0.,.05}:Grove.Chute()):Grove.Basket();
    const auto Target=CrownSeat(Position,Chute?0:BasketSlot)+RideOffset*Mix;
    FHitResult Hit;
    GetPawn()->SetActorLocation(Target,Sweep,&Hit);
    if(!Sweep || !Hit.IsValidBlockingHit() || FVector::Dist(Target,GetPawn()->GetActorLocation())<16.)return true;
    UE_LOG(LogTemp,Warning,TEXT("Garden crossing caught on %s at %s"),*GetNameSafe(Hit.GetActor()),*Hit.ImpactPoint.ToString());
    return false;
}

void ADADesk::SeatGarden(ADADesk* Caller) {
    // F on the handle boards the caller and people already on the deck.
    // Leave an explorer on the bank or the root stair in full control.
    FReaders Riders{Caller};
    const auto Centre=CrownSeat(Grove.Basket());
    for(auto* Peer:LivingReaders())if(Peer!=Caller && Peer->CanHoldEquipment() && !Peer->Grove.Heavy()) {
        const auto Delta=(Peer->GetPawn()->GetActorLocation()-Centre).GetAbs();
        if(Delta.X<143. && Delta.Y<116. && Delta.Z<58.)Riders.Add(Peer);
    }
    for(int Index=0;Index<Riders.Num();++Index) {
        auto* Peer=Riders[Index];
        Peer->Grove.ReadRiver(Grove);
        Peer->Grove.Aboard=true;Peer->BasketSlot=Riders.Num()>1?Index+1:0;
        Peer->RideOffset=Peer->GetPawn()->GetActorLocation()-CrownSeat(Grove.Basket(),Peer->BasketSlot);
        Peer->HoldGrove(true);
    }
    JourneySound(TEXT("Chain"),Centre,.87f);
    NextPail=Grove.Time+.84;
}

void ADADesk::GroveOperate(ADADesk* Reader,AActor* Target) {
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || Grove.Complete)return;
    auto& R=Reader->Grove;
    R.ReadRiver(Grove);
    const FVector Here=Reader->GetPawn()->GetActorLocation();
    if(R.Lens && GlassHand.Get()==Reader) {
        R.Focus(0);GlassHand.Reset();GlassBusy=false;Grove.Heat=0.;
        Reader->HoldGrove(false);JourneySound(TEXT("Drape"),Here,.43f);
        Reader->ClientInfo(TEXT("松开了反光盘。"),1.4f);
        return;
    }
    if(R.Heavy() || !Target || Target->IsHidden() || !Target->Tags.Num())return;
    const FName Id=Target->Tags[0];
    auto Tell=[&](const TCHAR* Text){Reader->ClientInfo(Text,2.5f);};
    if(Id==TEXT("BudGateA") || Id==TEXT("BudGateB")) {
        if(Grove.Direction)return Tell(TEXT("篮子还在索道上。"));
        const auto Action=R.SetSluice(Id==TEXT("BudGateA")?-1:1);
        Grove.ReadRiver(R);
        JourneySound(TEXT("Crank"),Here,.81f);
        Announce(Action==GSignal::Recall?TEXT("空篮往下走了。"):Grove.Choice<0?TEXT("挂上了左索。"):TEXT("挂上了右索。"),1.95f);
    } else if(Id==TEXT("BudCar") || Id==TEXT("BudHandle")) {
        if(Grove.Direction || R.Ride(Grove.AtBasin()?Stop::Basin:Grove.Bank(Grove.Arm))==GSignal::None)return;
        Grove.ReadRiver(R);SeatGarden(Reader);
    } else if(Id==TEXT("BudTapeA") || Id==TEXT("BudTapeB")) {
        if(Grove.Spool()!=GSignal::Cry)return;
        JourneySound(TEXT("DeckTape"),Target->GetActorLocation(),.86f);
        JourneySound(TEXT("Lament"),{7020.,0.,2150.},1.29f);
        SnowDog.Search=SnowDog.NextPath=0.;SnowDog.Trail.Reset();
        SnowDog.Seen=SnowDog.Pursuit=false;GroveTarget.Reset();
        Announce(TEXT("树皮底下有声音。狗往那边去了。"),2.42f);
    } else if(Id==TEXT("BudLensA") || Id==TEXT("BudLensB")) {
        if(Grove.Pipe)return;
        if(GlassHand.IsValid())return Tell(TEXT("有人握着反光盘。"));
        if(R.Focus(Id==TEXT("BudLensA")?-1:1)!=GSignal::Sight) {
            JourneySound(TEXT("OakCreak"),Here,.56f);
            return Tell(TEXT("盘底积满了灰。去另一边听听水声。"));
        }
        GlassHand=Reader;GlassBusy=true;Reader->HoldGrove(true);
        JourneySound(TEXT("Crank"),Here,.65f);
    } else if(Id==TEXT("BudCup")) {
        if(JarHand.IsValid() || R.Restored)return;
        if(R.CatchRain()!=GSignal::Sip)return Tell(Grove.Pipe?TEXT("水还没流到壶口。"):TEXT("水断了。去飞虫聚着的拱门看看。"));
        JarHand=Reader;JarOut=true;
        JourneySound(TEXT("Puddle"),Here,.75f);
        Tell(TEXT("壶满了。沿水槽下去就到树心。"));
    } else if(Id==TEXT("BudRun")) {
        if(!Grove.Pipe || Grove.Pressure<.72)return Tell(TEXT("先让上面的水流进槽里。"));
        for(auto* Peer:LivingReaders())if(Peer->Grove.Stream>=0. && Peer->Grove.Stream<.23)
            return Tell(TEXT("等前面的人滑开。"));
        R.Stream=0.;Reader->RideOffset=Here-CrownSeat(R.Chute());
        Reader->HoldGrove(true);JourneySound(TEXT("Sluice"),Here,.96f);
    } else if(Id==TEXT("BudHeart")) {
        if(Grove.Restored)return;
        if(JarHand.Get()!=Reader || R.Share()!=GSignal::Pour)
            return Tell(JarHand.IsValid()?TEXT("水壶在队友手上。"):TEXT("树心干裂了。上面有接雨的陶壶。"));
        Grove.ReadRiver(R);JarHand.Reset();JarOut=false;
        JourneySound(TEXT("Runoff"),Here,.86f);
        Announce(TEXT("树根松开了。去冒热气的泉眼集合。"),3.35f);
    } else if(Id==TEXT("BudWell")) {
        if(!Grove.Restored || Grove.Drip<1.)return Tell(TEXT("泉眼还被树根缠着。"));
        for(auto* Peer:LivingReaders()) {
            if(!Peer->CanHoldEquipment())continue;
            const auto Delta=Peer->GetPawn()->GetActorLocation()-Target->GetActorLocation();
            if(Peer->Grove.Heavy() || Delta.Size2D()>540. || FMath::Abs(Delta.Z)>331.)
                return Announce(TEXT("泉眼能下去了，等人到齐。"),2.5f);
        }
        if(Grove.Dive()!=GSignal::Spring)return;
        JourneySound(TEXT("Sluice"),Here,.7f);TravelTo(TEXT("/Game/Generated/L027"));
    }
    PoseGrove();
}

void ADADesk::TickGroveCrew(float Dt) {
    const auto People=LivingReaders();
    if(People.IsEmpty())return;
    // The network driver keeps a silent connection alive for much longer
    // than a turn of the mirror. Release held objects on the same four
    // second acknowledgement gap used by the lighthouse and diving gear.
    auto Present=[&](ADADesk* Rider) {
        return Rider && People.Contains(Rider) && Rider->CanHoldEquipment();
    };
    if(GlassBusy && !Present(GlassHand.Get())) {
        if(auto* Former=GlassHand.Get()) {
            Former->Grove.Lens=0;
            if(People.Contains(Former))Former->HoldGrove(false);
        }
        GlassHand.Reset();GlassBusy=false;Grove.Heat=0.;
        Announce(TEXT("反光盘空出来了。"),1.96f);
    }
    if(JarOut && !Present(JarHand.Get())) {
        if(auto* Former=JarHand.Get())Former->Grove.Ladle=false;
        JarHand.Reset();JarOut=false;
        Announce(TEXT("水壶掉了。回到树冠的出水口重新接水。"),3.35f);
    }
    const int Steps=FMath::Max(1,FMath::CeilToInt(Dt*60.));
    const double Slice=Dt/Steps;
    for(int I=0;I<Steps;++I) {
        const auto Flow=Grove.FlowStep(Slice);
        const auto CarAt=CrownSeat(Grove.Basket());
        if(Flow==GSignal::Dock)JourneySound(TEXT("OakCreak"),CarAt,.82f);
        if(Flow==GSignal::Lure)JourneySound(TEXT("Lament"),{7020.,0.,2150.},.83f);
        if(Flow==GSignal::Quiet)SnowDog.NextPath=0.;
        if(Flow==GSignal::Full)JourneySound(TEXT("BleedHiss"),{4280.,0.,0.},.75f);
        if(Grove.Direction && Grove.Time>NextPail) {
            JourneySound(TEXT("OakCreak"),CarAt,.46f);NextPail=Grove.Time+2.26;
        }
        if(Grove.Time>NextWhisper) {
            JourneySound(TEXT("Wings"),{1270.,179.*Grove.Wet,307.},.41f);
            JourneySound(TEXT("Wings"),{6700.,1550.*Grove.Wet,2180.},.44f);
            if(Grove.Time>3.)JourneySound(TEXT("PassengerClose"),{6700.,1550.*Grove.Wet,2180.},.115f);
            NextWhisper=Grove.Time+5.21;
        }
        for(auto* Peer:People) {
            if(Peer->Fallen())continue;
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            auto& R=Peer->Grove;
            R.ReadRiver(Grove);
            if(R.Aboard || R.Stream>=0.) {
                const bool Slide=!R.Aboard;
                const bool StopNow=Slide?R.SlideStep(Slice)==GSignal::Shore:Flow==GSignal::Dock;
                if(!Peer->MoveGroveRider(Slide,StopNow,true)) {DieHere(Body);continue;}
                if(StopNow) {
                    R.Aboard=false;Peer->BasketSlot=0;
                    Peer->HoldGrove(false);
                    if(Slide)JourneySound(TEXT("Sluice"),Body->GetActorLocation(),.79f);
                    else if(R.AtTop())Peer->ClientInfo(R.Arm==R.Wet?TEXT("这一边有滴水声。"):TEXT("这里是干的。听，水在对面。"),2.27f);
                }
            } else if(R.Lens && GlassHand.Get()==Peer) {
                const bool Fresh=Peer->GlassUntil>=Grove.Time;
                const auto Action=R.Aim(Slice,Fresh?Peer->GlassPitch:0.,Fresh?Peer->GlassSide:0.);
                Grove.ReadRiver(R);
                if(Grove.Heat>0. && LastHeat<=0.)JourneySound(TEXT("BleedHiss"),Body->GetActorLocation(),.72f);
                LastHeat=Grove.Heat;
                if(Action==GSignal::Drain) {
                    GlassHand.Reset();GlassBusy=false;Peer->HoldGrove(false);
                    JourneySound(TEXT("Snap"),{7230.,1550.*Grove.Wet,2030.},1.02f);
                    JourneySound(TEXT("Runoff"),{5918.,1550.*Grove.Wet,1940.},.88f);
                    Announce(TEXT("树脂裂开了！中间的陶壶开始接水了。"),3.12f);
                    if(Grove.Lure<=0.) {
                        GroveTarget=Peer;SnowDog.Pursuit=true;SnowDog.Search=4.12;
                        SnowDog.Last=Body->GetActorLocation();SnowDog.NextPath=SnowDog.NextCry=0.;
                    }
                }
            }
            if(Body->GetActorLocation().Z< -345. || (!R.Heavy() && Body->GetVelocity().Z< -1470. &&
               Body->GetCharacterMovement()->IsFalling()))DieHere(Body);
        }
        GardenThreat(Slice,People);
    }
    for(auto* Peer:People) {
        Peer->GroveFear=GroveTarget.Get()==Peer && SnowDog.Pursuit;
        Peer->Grove.ReadRiver(Grove);
    }
    PoseGrove();
}

// Hearing gives the dog a last position. Only unobstructed frontal vision
// can trigger a bite. The two flashes can come from different people.
void ADADesk::GardenThreat(double Dt,const FReaders& People) {
    if(!Hunter || !Hunter->Ready())return;
    auto& Dog=SnowDog;
    const double Now=Grove.Time;
    const auto Head=Dog.Feet+FVector(0,0,61);
    const auto Forward=FRotator(0.,Dog.Angle,0.).Vector();
    double Best=1.e9;
    bool Spotted=false,Running=false;
    ADADesk* Chosen=nullptr;
    for(auto* Peer:People) {
        if(Peer->Fallen())continue;
        auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
        const FVector Here=Body->GetActorLocation();
        if(Here.Z<=1880. || Here.X<=5294. || Now<Peer->Protection)continue;
        const double Range=FVector::Dist2D(Here,Dog.Feet);
        const FVector Eyes=Here+FVector(0,0,Body->bIsCrouched?47.:70.);
        const FCollisionQueryParams Test(NAME_None,true,Body);
        auto Free=[&](FVector To) {
            return !Grove.CrossesWater({Head.X*.01,Head.Y*.01,Head.Z*.01},{To.X*.01,To.Y*.01,To.Z*.01}) &&
                !GetWorld()->LineTraceTestByChannel(Head,To,ECC_Visibility,Test);
        };
        const bool Seen=Range<1850. && Forward.Dot((Here-Dog.Feet).GetSafeNormal2D())>.18 &&
            (Free(Eyes) || Free(Here+FVector(0,0,19)));
        const bool Noise=Body->GetVelocity().Size2D()>360. && Body->GetCharacterMovement()->IsMovingOnGround() &&
            Range<1250. && Range<100.*Grove.Hearing({Here.X*.01,Here.Y*.01,Here.Z*.01},Free(Here));
        if(Peer->RoomLamp && !Peer->LastFlash && GetWorld()->GetTimeSeconds()-Peer->FlashTime<.20) {
            Peer->LastFlash=true;
            if(Now>=RetreatUntil && Range<1330. && (Head-Eyes).GetSafeNormal().Dot(Peer->LampDirection)>.962 && Free(Eyes)) {
                if(Now<BeamUntil) {
                    RetreatUntil=Now+5.7;BeamUntil=-1.;
                    Dog.Seen=Dog.Pursuit=false;Dog.NextPath=0.;Dog.Trail.Reset();
                    Dog.Last={6690.,Here.Y>0.?-1860.:1860.,1900.};
                    GroveTarget.Reset();JourneySound(TEXT("HoundSnarl"),Head,.71f);
                } else {
                    BeamUntil=Now+4.6;JourneySound(TEXT("HoundBark"),Head,.56f);
                }
            }
        }
        if(!(Seen || Noise))continue;
        const double Score=Range+(Seen?0.:640.)-(Peer==GroveTarget.Get()?121.:0.)-(Seen && Range<112.?2000.:0.);
        if(Score<Best) {Best=Score;Chosen=Peer;Spotted=Seen;Running=Noise;}
    }
    const bool Afraid=Now<RetreatUntil;
    const bool Lured=!Afraid && Grove.Lure>0. &&
        !(Spotted && FVector::Dist2D(Chosen->GetPawn()->GetActorLocation(),Dog.Feet)<235.);
    if(Afraid || Lured) {
        Dog.Seen=Dog.Pursuit=false;
        GroveTarget.Reset();Spotted=Running=false;
    } else {
        if(Chosen) {
            auto* Body=CastChecked<ADAOperator>(Chosen->GetPawn());
            const auto Here=Body->GetActorLocation();
            if(!Dog.Pursuit || (!Dog.Seen && Spotted) || Chosen!=GroveTarget.Get()) {
                Dog.NextPath=0.;Dog.NextCry=0.;
            }
            GroveTarget=Chosen;Dog.Last=Here;Dog.Pursuit=true;Dog.Search=4.12;
            if(Spotted && FVector::Dist2D(Here,Dog.Feet)<112. && FMath::Abs(Here.Z-Dog.Feet.Z-91.)<93. &&
               !GetWorld()->LineTraceTestByChannel(Head,Here,ECC_Visibility,FCollisionQueryParams(NAME_None,true,Body))) {
                Snatch(Body,Hunter);GroveTarget.Reset();
                Dog.Seen=Dog.Pursuit=false;Dog.NextPath=0.;Dog.Trail.Reset();
                return;
            }
        }
        Dog.Seen=Spotted;
        if(Dog.Pursuit && Now>=Dog.NextCry) {
            JourneySound(Dog.NextCry==0.?TEXT("HoundBark"):TEXT("HoundSnarl"),Head,.97f);
            Dog.NextCry=Now+2.36;
        }
    }
    GuideGardenHound(Dt,Afraid,Lured,Spotted,Running);
    if(!Dog.Pursuit)GroveTarget.Reset();
}

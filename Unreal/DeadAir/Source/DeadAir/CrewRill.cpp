#include "DAStation.h"
#include "CrewClock.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using RCue=DAThermal::Cue;
using RMode=DAThermal::Hold;
FVector ClimbPoint(const DAThermal::Spring& Water,bool Short,ADAOperator* Body) {
    const auto At=Water.Hands(Short);
    return FVector(At.X*100.,At.Y*100.,At.Z*100.+Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
}
}

void ADADesk::JoinRill(ADADesk* Reader) {
    Reader->Spring.CopyBasin(Spring);
    // The shaft vanishes behind the party. Never spawn a late arrival below
    // a closed ceiling. Before that happens the undiverted route stays open.
    if(!Spring.Sealed || Reader->Spring.Outside)return;
    Reader->Spring.Upstream=Reader->Spring.Outside=true;
    Reader->Spring.Mode=RMode::Free;
    // The original player may still be looking at the table. The other
    // three seats are on bare stone, clear of the chair and the tile path.
    const auto Group=LivingReaders();
    for(int32 Index=0;Index<4;++Index) {
        const FVector Spot(6450.,116.-180.*Index,2041.);
        bool Empty=true;
        for(const auto* Peer:Group)if(Peer!=Reader &&
              FVector::DistSquared2D(Peer->GetPawn()->GetActorLocation(),Spot)<85.*85.) {
            Empty=false;break;
        }
        if(Empty){Reader->RillLanding=Spot;break;}
    }
    Reader->GetPawn()->SetActorLocation(Reader->RillLanding,false,nullptr,ETeleportType::TeleportPhysics);
    Reader->RillGrip(false);
    Reader->ClientSetLocation(Reader->RillLanding,FRotator::ZeroRotator);
}

void ADADesk::SaveRill(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    auto& F=Frame.Bathhouse;
    const auto& R=Reader->Spring;
    F.Time=Spring.Time;F.Phase=Spring.Flow;
    F.Bits=uint16(R.Mode) | (R.Upstream<<2) | (R.Outside<<3) | (Spring.Film<<4) | (Spring.Diverted<<5) |
           (Spring.Recording<<6) | (Spring.Coffee<<7) | (Spring.Sealed<<8) | (Spring.Arch<<9) |
           (Spring.Complete<<10) | (RillClaimed<<11) | (Spring.StrikeBits()<<12);
    F.Grip=DACrewClock::EncodeTravel<uint16>(R.Grip);
    F.Valve=DACrewClock::EncodeTravel<uint16>(Spring.Valve);
    F.Target=DACrewClock::EncodeTravel<uint16>(Spring.SetPoint);
    F.Steam=DACrewClock::EncodeTravel<uint8>(R.Steam);
    F.Direction=Reader->RillUntil>=Spring.Time?Reader->RillDrive:0;
    F.Offset=Reader->RideOffset;F.Landing=Reader->RillLanding;F.Landed=Reader->RillLanded;
}

void ADADesk::RillGrip(bool Grab) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    auto* Motion=Body->GetCharacterMovement();
    RillDrive=0;NextRillInput=RillUntil=0.;
    if(Grab) {
        Body->UnCrouch();Motion->StopMovementImmediately();Motion->DisableMovement();
        if(IsLocalController()) {
            auto Key=[this](FName Id){return Binding(Id).GetDisplayName().ToString();};
            if(Spring.Mode==RMode::Wheel)Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+TEXT(" 转阀。中间是 32.2 ℃。"),6.2f);
            else Say(Key(TEXT("Forward"))+TEXT(" 往上爬    ")+Key(TEXT("Back"))+TEXT(" 退下来"),3.6f);
        }
    } else {
        Motion->SetMovementMode(MOVE_Walking);
        if(HasAuthority()){RillLanding=Body->GetActorLocation();++RillLanded;}
    }
    Body->ForceNetUpdate();
}

bool ADADesk::RillTravel(bool Short,bool Sweep) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    const auto Goal=ClimbPoint(Spring,Short,Body)+RideOffset*(1.-DAThermal::Smooth(Spring.Grip*(Short?3.4:7.3)));
    FHitResult Hit;
    Body->SetActorLocation(Goal,Sweep,&Hit);
    return !Sweep || !Hit.IsValidBlockingHit() || FVector::Dist(Goal,Body->GetActorLocation())<=17.;
}

void ADADesk::ReceiveRill(float Dt) {
    const auto& F=Shared.Bathhouse;
    const uint16 S=F.Bits;
    const auto Previous=Spring.Mode;
    Spring.Time=DACrewClock::LocalClock(Spring.Time,F.Time,Dt,!HasFrame,PlayerState);
    Spring.Flow=F.Phase;
    Spring.FromStrike(S>>12,FMath::Clamp(Spring.Time-F.Time,0.,.15));
    Spring.Mode=RMode(S&3);Spring.Upstream=S&4;Spring.Outside=S&8;
    if(!Spring.Film && (S&16) && HasFrame)SpringFlash=Spring.Time+.17;
    Spring.Film=S&16;Spring.Diverted=S&32;Spring.Recording=S&64;Spring.Coffee=S&128;
    Spring.Sealed=S&256;Spring.Arch=S&512;Spring.Complete=S&1024;RillClaimed=S&2048;
    Spring.Steam=F.Steam/255.;Spring.SetPoint=F.Target/65535.;Spring.Valve=F.Valve/65535.;
    const bool Short=Spring.Mode==RMode::Climb;
    const double Travel=FMath::Clamp(Spring.Time-F.Time,0.,.15);
    const double Grip=FMath::Clamp(F.Grip/65535.+Travel*F.Direction/(Short?4.75:12.6),0.,1.);
    Spring.Grip=Spring.Mode==Previous && HasFrame?FMath::Lerp(Spring.Grip,Grip,1.-FMath::Exp(-30.*Dt)):Grip;
    if(!Fallen()) {
        if(Spring.Busy() && Previous!=Spring.Mode)RillGrip(true);
        if(Short || Spring.Mode==RMode::Ascend) {
            RideOffset=F.Offset;RillTravel(Short,false);
        } else if(!Spring.Busy() && (Previous!=RMode::Free || RillLanded!=F.Landed)) {
            GetPawn()->SetActorLocation(F.Landing,false,nullptr,ETeleportType::TeleportPhysics);
            RillGrip(false);
        }
    }
    RillLanded=F.Landed;
    PoseThermal();
}

void ADADesk::RillInput() {
    if(!HasAuthority() && Spring.Outside && !Spring.Arch && Spring.Time>=NextRillInput) {
        ServerCourtGaze(GetControlRotation().Vector());NextRillInput=Spring.Time+.07;
    }
    if(!Spring.Busy())return;
    const bool Dial=Spring.Mode==RMode::Wheel;
    const int8 Dir=Screen==Page::Play?int(Held(Dial?TEXT("Right"):TEXT("Forward")))-
        int(Held(Dial?TEXT("Left"):TEXT("Back"))):0;
    if(Dir==RillDrive && NextRillInput>Spring.Time)return;
    RillDrive=Dir;NextRillInput=Spring.Time+.052;
    ServerRillDrive(Dir);
}
void ADADesk::ServerRillDrive_Implementation(int8 Direction) {
    if(!InSpring || !Briefed || !GetPawn() || Fallen() || !Spring.Busy() || Direction< -1 || Direction>1)return;
    RillDrive=Direction;RillUntil=Spring.Time+.26;
}

void ADADesk::RillOperate(ADADesk* Reader,AActor* Target) {
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || Spring.Complete)return;
    auto& R=Reader->Spring;
    R.CopyBasin(Spring);
    auto* Body=CastChecked<ADAOperator>(Reader->GetPawn());
    const FVector Here=Body->GetActorLocation();
    if(R.Mode==RMode::Wheel && RillHandle.Get()==Reader) {
        R.Handle();RillClaimed=false;RillHandle.Reset();Spring.Charge=0.;
        Reader->RillGrip(false);JourneySound(TEXT("Relay"),Here,.38f);return;
    }
    if(R.Busy() || !Target || Target->IsHidden() || Target->Tags.IsEmpty())return;
    const FName Key=Target->Tags[0];
    const FVector Spot=Target->GetActorLocation();
    if(Key==TEXT("RillTape") && Spring.Read()==RCue::Play) {
        JourneySound(TEXT("DeckTape"),Spot,.77f);
        Announce(TEXT("「水声小的时候，第二道瀑布里有根横杆。抓牢了再往上爬。」"),5.62f);
    } else if(Key==TEXT("RillDial")) {
        if(RillClaimed)return Reader->ClientInfo(TEXT("阀轮有人在转。"),1.7f);
        if(R.Handle()!=RCue::Dial)return;
        RillClaimed=true;RillHandle=Reader;Reader->RillGrip(true);
        JourneySound(TEXT("Crank"),Spot,.83f);
    } else if(Key==TEXT("RillLine") || Key==TEXT("RillGrip")) {
        const bool Short=Key==TEXT("RillGrip");
        const auto Mode=Short?RMode::Climb:RMode::Ascend;
        for(const auto* Peer:LivingReaders())if(Peer!=Reader && Peer->Spring.Mode==Mode && Peer->CanHoldEquipment())
            return Reader->ClientInfo(Short?TEXT("等队友松开横杆。"):TEXT("绳子上还有人。"),1.84f);
        const auto Change=Short?R.Fall():R.Rescue();
        if(Change==RCue::Surge)return Reader->ClientInfo(TEXT("水太急，等下一次退水。"),2.f);
        if(Change!=RCue::Grip && Change!=RCue::Lift)return;
        Reader->RillGrip(true);
        Reader->RideOffset=Here-ClimbPoint(R,Short,Body);
        Reader->NextGrip=Spring.Time+.64;
        JourneySound(Short?TEXT("Puddle"):TEXT("Chain"),Spot,.72f);
    } else if(Key==TEXT("RillSurvey")) {
        const auto Change=R.Plate();
        if(Change==RCue::Exposed) {
            Spring.Film=true;SpringFlash=Spring.Time+.17;JourneySound(TEXT("OpenLatch"),Spot,.82f);
            Announce(TEXT("底片上有两排裂缝。石头一发黄，就往另一边躲。"),4.86f);
        } else if(Change==RCue::ReadBack)Reader->ClientInfo(TEXT("先变黄，再冒白汽。"),2.86f);
    } else if(Key==TEXT("RillCoffee") && R.Cup()==RCue::Coffee) {
        Spring.Coffee=true;
        JourneySound(TEXT("GlassHit"),Spot,.32f);
        Announce(TEXT("杯里映着一道白瓷拱门。抬头又看不见了。"),4.12f);
    } else if(Key==TEXT("RillExit") && R.Outside && Spring.Arch) {
        // The same muster check handles walking through the opening and F.
        NextRillWait=0.;
        RillCall=Spring.Time+.48;
    }
    PoseThermal();
}

void ADADesk::TickRillCrew(float Dt) {
    const auto People=LivingReaders();
    if(People.IsEmpty())return;
    auto* Operator=RillHandle.Get();
    if(RillClaimed && (!Operator || !People.Contains(Operator) || !Operator->CanHoldEquipment())) {
        if(Operator && People.Contains(Operator)) {
            Operator->Spring.Restore();Operator->RillGrip(false);
        }
        RillClaimed=false;RillHandle.Reset();Spring.Charge=0.;
        Announce(TEXT("阀轮松开了。"),1.87f);
    }
    const int Steps=FMath::Max(1,FMath::CeilToInt(Dt*60.));
    const double Slice=Dt/Steps;
    for(int I=0;I<Steps && !Spring.Complete;++I) {
        Spring.Time+=Slice;
        const bool Blast=Spring.Discharge(Slice);
        if(Blast) {
            JourneySound(TEXT("Crack"),{6245.,45.,1910.},1.1f);
            Announce(TEXT("石缝里有水声。回头看看。"),2.8f);
        }
        DAThermal::Spring::Witnesses Views;
        bool NearBath=false,AtShoal=false,Entering=RillCall>Spring.Time;
        for(auto* Peer:People) {
            if(Peer->Fallen())continue;
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            auto& R=Peer->Spring;
            R.CopyBasin(Spring);
            if(!Peer->CanHoldEquipment())continue;
            if(Spring.Sealed && !R.Outside)JoinRill(Peer);
            const auto Before=R.Mode;
            const double Input=Peer->RillUntil>=Spring.Time?Peer->RillDrive:0.;
            const auto Change=R.Operate(Slice,Input,Input);
            if(Before==RMode::Wheel) {
                Spring.CopyBasin(R);
                if(Change==RCue::Hush) {
                    RillClaimed=false;RillHandle.Reset();Peer->RillGrip(false);
                    JourneySound(TEXT("Sluice"),{165.,67.,31.},.83f);
                    Announce(TEXT("排水口通了，横杆露出来了。"),2.8f);
                }
            } else if(Before!=RMode::Free) {
                const bool Short=Before==RMode::Climb;
                if(!Peer->RillTravel(Short,true)) {DieHere(Body);continue;}
                if(R.Mode==RMode::Free) {
                    Peer->RillGrip(false);
                    JourneySound(Short?TEXT("Puddle"):TEXT("Drape"),Body->GetActorLocation(),.58f);
                    if(Change==RCue::Upstream)Peer->ClientInfo(TEXT("前面很窄，蹲着走。"),2.86f);
                    if(Change==RCue::Sky)Peer->ClientInfo(TEXT("风里有股咖啡味。"),2.23f);
                } else if(Input!=0. && Spring.Time>Peer->NextGrip) {
                    Peer->NextGrip=Spring.Time+.96;
                    JourneySound(Short?TEXT("Puddle"):TEXT("Drape"),Body->GetActorLocation(),.38f);
                }
            }
            const FVector Here=Body->GetActorLocation();
            const double Half=Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
            const FVector Feet=(Here-FVector(0,0,Half))*.01;
            if(R.Outside && !R.Busy()) {
                const DAThermal::Point Foot{Feet.X,Feet.Y,Feet.Z};
                if(Blast && Spring.WithinBlast(Foot)) {DieHere(Body);continue;}
                if(Spring.Stamp(Foot,Body->GetVelocity().Size2D()*.01,Body->GetCharacterMovement()->IsMovingOnGround())) {
                    JourneySound(TEXT("BleedHiss"),{6245.,45.,1910.},1.f);
                    Announce(TEXT("黑石在冒火花，离远点！"),1.61f);
                }
            }
            NearBath|=Feet.X<9.;
            AtShoal|=Feet.X>26. && Feet.X<46.;
            if(!R.Busy()) {
                const auto Scald=R.Exposure(Slice,{Feet.X,Feet.Y,Feet.Z});
                if(Scald==RCue::Hot || Feet.Z< -1.4 || (R.Upstream && Feet.Z<2.85) || (R.Outside && Feet.Z<18.1)) {
                    JourneySound(TEXT("BleedHiss"),Here,.83f);DieHere(Body);continue;
                }
                if(Scald==RCue::Shade)Peer->ClientInfo(TEXT("烫！换一边。"),1.64f);
            }
            const auto Eye=(Here+FVector(0,0,Body->bIsCrouched?47.:70.))*.01;
            const auto Sight=Peer->GetControlRotation().Vector();
            const auto View=Peer!=this && Spring.Time-Peer->LookAtTime<.42?Peer->GuestLook:Sight;
            const auto Pit=FVector(50.7,3.,19.07)-Eye,Post=FVector(61.28,3.21,19.41)-Eye;
            const auto Arch=FVector(75.,.15,20.48)-Eye;
            const bool Rim=Pit.Size2D()<5.6 || Post.Size2D()<1.65 ||
                View.Dot(Pit.GetSafeNormal())>-.33 || View.Dot(Post.GetSafeNormal())>-.44;
            const bool Tile=Arch.Size2D()<4.5 || View.Dot(Arch.GetSafeNormal())>-.23;
            const bool AtGate=R.Outside && Feet.X>72.2 && Feet.X<81. && FMath::Abs(Feet.Y-.08)<3.86;
            Views.Include(R.Outside && !R.Busy(),Rim,Tile,AtGate);
            Entering|=Spring.Arch && R.Outside && Feet.X>76.56 && Feet.X<79.87 && FMath::Abs(Feet.Y-.08)<1.47;
        }
        if(NearBath && Spring.Time>NextFlow) {
            NextFlow=Spring.Time+(Spring.Slack()?2.96:1.74);
            JourneySound(TEXT("Runoff"),{181.,66.,63.},Spring.Slack()?.14f:.65f);
            JourneySound(TEXT("Sluice"),{-80.,-175.,63.},.19f);
        }
        if(AtShoal && Spring.Time>NextHiss) {
            const int Side=Spring.Plume(1)>.36?1:Spring.Plume(-1)>.36?-1:0;
            if(Side) {
                NextHiss=Spring.Time+2.21;
                JourneySound(TEXT("BleedHiss"),{3610.,100.*DAThermal::Shoal(36.1)+79.*Side,669.},.5f);
            }
        }
        // Debounce one late camera packet. Both changes require the whole
        // surviving party to have climbed out and turned away together.
        RillCoverTime=Views.Cover()?RillCoverTime+Slice:0.;
        if(!Spring.Sealed && RillCoverTime>.23) {
            Spring.Sealed=true;
            JourneySound(TEXT("Crack"),{5070.,300.,1910.},1.05f);
            Announce(TEXT("身后的水声停了。"),2.9f);
        }
        RillTileTime=Spring.ExposedGate() && Spring.Sealed && Views.Develop()?RillTileTime+Slice:0.;
        if(!Spring.Arch && RillTileTime>.23) {
            Spring.Arch=true;JourneySound(TEXT("Sluice"),{7550.,17.,1920.},1.1f);
            Announce(TEXT("背后有人踩进了水里。"),2.8f);
        }
        if(Spring.Arch && Entering && Views.Cross()) {
            Spring.Complete=true;JourneySound(TEXT("Puddle"),{7760.,8.,1920.},.66f);
            TravelTo(TEXT("/Game/Generated/L037"));
        } else if(Spring.Arch && Entering && Spring.Time>NextRillWait) {
            NextRillWait=Spring.Time+3.27;Announce(TEXT("白瓷拱门开了，等人到齐。"),2.5f);
        }
    }
    for(auto* Peer:People)Peer->Spring.CopyBasin(Spring);
    PoseThermal();
}

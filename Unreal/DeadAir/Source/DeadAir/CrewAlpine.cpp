#include "DAStation.h"
#include "CrewClock.h"
#include "DAPursuer.h"
#include "Camera/CameraComponent.h"
#include "Camera/PlayerCameraManager.h"
#include "Engine/NetConnection.h"
#include "Engine/NetDriver.h"
#include "GameFramework/CharacterMovementComponent.h"

using DACrewClock::EncodeTravel;
using DACrewClock::LocalClock;

// A dropped link can outlive a pull by an entire net driver timeout.
// Keep the player in the room, but let another reader take over. Idle
// connected players still send acknowledgments, even while standing still.
bool ADADesk::CanHoldEquipment() const {
    if(!InCrew() || IsLocalController())return true;
    const auto* Link=GetNetConnection();
    const auto* Driver=Link?Link->GetDriver():nullptr;
    return Driver && Driver->GetElapsedTime()-Link->LastReceiveTime<=4.;
}

void ADADesk::SaveSummit(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    auto& F=Frame.Alpine;
    F.Time=Rescue.Time;
    F.State=uint32(Rescue.At)|(Rescue.Pocket<<4)|(Rescue.GoodAnchor<<6)|((Rescue.Channel-140)<<7)|
        ((Rescue.Dial-140)<<11)|((Rescue.Azimuth>0)<<15)|(Rescue.Occupied<<16)|(Rescue.Disturbed<<17)|
        (SnowDog.Pursuit<<18)|((Rescue.Aiming && DishHand.Get()==Reader)<<19)|(Reader->Rescue.ShortBreath<<20)|Rescue.StayBits();
    F.Slide=FMath::RoundToInt(FMath::Min(12.,Rescue.SlideAge)*1000.);
    F.Bearing=FRotator::CompressAxisToShort(Rescue.DishYaw);
    F.DogAge=EncodeTravel<uint8>(Rescue.HoundAge/15.);
    F.Arrest=EncodeTravel<uint8>(Reader->Rescue.Arrest/1.4);
    F.Air=EncodeTravel<uint8>(Reader->Rescue.Hypoxia);
    Frame.Incline=FMath::RoundToInt(SnowDog.Rise*4.);
}

void ADADesk::ReceiveSummit(float Dt) {
    const auto& F=Shared.Alpine;
    const uint32 S=F.State;
    Rescue.At=DASummit::Stage(S&15);
    Rescue.Pocket=(S>>4)&3;Rescue.GoodAnchor=(S>>6)&1;
    Rescue.Channel=140+((S>>7)&15);Rescue.Dial=140+((S>>11)&15);
    Rescue.Azimuth=(S&(1<<15))?34:-31;
    Rescue.Occupied=S&(1<<16);Rescue.Disturbed=S&(1<<17);
    SnowDog.Pursuit=S&(1<<18);Rescue.Aiming=S&(1<<19);
    Rescue.ShortBreath=S&(1<<20);
    Rescue.ReadStay(S,F.Time);
    Rescue.Time=LocalClock(Rescue.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double TransitDelay=FMath::Clamp(Rescue.Time-F.Time,0.,.15);
    Rescue.SlideAge=F.Slide*.001+(Rescue.At==DASummit::Stage::Slide?TransitDelay:0.);
    Rescue.HoundAge=F.DogAge*(15./255.);
    Rescue.Hypoxia=F.Air/255.;
    Rescue.Arrest=FMath::Max(0.,F.Arrest*(1.4/255.)-TransitDelay);
    Rescue.DishYaw=FRotator::NormalizeAxis(FRotator::DecompressAxisFromShort(F.Bearing));
    if(Hunter) {
        if(!Hunter->Ready())Hunter->StartGuide(GetPawn(),SnowDog.Home);
        const double Alpha=HasFrame?1.-FMath::Exp(-24.*Dt):1.;
        SnowDog.Feet=FMath::Lerp(SnowDog.Feet,FVector(Shared.Threat),Alpha);
        const double Heading=FRotator::DecompressAxisFromByte(Shared.Facing);
        SnowDog.Angle+=Alpha*FMath::FindDeltaAngleDegrees(SnowDog.Angle,Heading);
        SnowDog.Rise=Shared.Incline*.25;
        if(Rescue.Disturbed && Rescue.Occupied)
            Hunter->ClimbTo(SnowDog.Feet,FRotator(SnowDog.Rise,SnowDog.Angle,0),Dt);
    }
    if(!HasFrame && Rescue.At!=DASummit::Stage::Camp)SummitNotice(DASummit::Event::Hint);
    SummitAmbience();
}

void ADADesk::SaveAerie(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    auto& F=Frame.Aerie;
    F.Time=Crossing.Time;
    F.State=uint32(Crossing.Order)|(Crossing.Weave<<3)|(Crossing.Outlet<<6)|((Crossing.Calm>0)<<8)|
        (Crossing.LadderDown<<9)|((Crossing.HeldLine+1)<<10)|(Crossing.Progress<<12)|(Crossing.Swinging<<14)|
        (Crossing.Across<<15)|(Crossing.Heard<<16)|(Reader->Crossing.Saw<<17)|(int(Reader->CloudRide)<<18)|
        (Reader->Returning<<21)|(Reader->MyLine<<22)|(Crossing.Done<<23)|(Crossing.GustSample()<<24);
    F.Travel=Crossing.Rotation<0.?0:1+FMath::RoundToInt(Crossing.Rotation*30000.);
    F.Pull=EncodeTravel<uint8>(Crossing.Pull);
    F.Grip=KnotPosition;
    F.Landing=Reader->LandingSerial;
    F.Origin=Reader->Bridging()?Reader->RideStart:Reader->SafePlank;
    F.Elapsed=Reader->Bridging()?FMath::RoundToInt(FMath::Min(60.,Reader->SeatAge)*1000.):0;
}

void ADADesk::ReceiveAerie(float Dt) {
    const auto& F=Shared.Aerie;
    const uint32 S=F.State;
    Crossing.Time=LocalClock(Crossing.Time,F.Time,Dt,!HasFrame,PlayerState);
    Crossing.Order=S&7;Crossing.Weave=(S>>3)&7;Crossing.Outlet=(S>>6)&3;
    Crossing.Calm=S&(1<<8)?1:-1;Crossing.LadderDown=S&(1<<9);
    Crossing.HeldLine=int((S>>10)&3)-1;Crossing.Progress=(S>>12)&3;
    Crossing.Swinging=S&(1<<14);Crossing.Across=S&(1<<15);
    Crossing.Heard=S&(1<<16);Crossing.Saw=S&(1<<17);
    Crossing.Rotation=F.Travel?(F.Travel-1)/30000.:-1.;
    Crossing.Pull=F.Pull/255.;KnotPosition=F.Grip;
    MyLine=S&(1<<22);Returning=S&(1<<21);Crossing.Done=S&(1<<23);
    Crossing.ReceiveGust(S>>24,F.Time);
    if(!HasFrame)AerieLamps();
    const auto Ride=DAAerie::Ride((S>>18)&7);
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    if(Ride!=CloudRide) {
        if(Bridging())StopTraverse();
        CloudRide=Ride;
        if(Bridging()) {
            RideStart=F.Origin;
            Agent->UnCrouch();
            Agent->GetCharacterMovement()->StopMovementImmediately();
            Agent->GetCharacterMovement()->DisableMovement();
            SeatAge=0.;
            NextLook=0.;
            RiseSent=false;
        }
    }
    if(Bridging()) {
        // The owning client follows the same curve between samples, without
        // applying a delayed server position as a fresh teleport every tick.
        const double Target=F.Elapsed*.001+FMath::Clamp(Crossing.Time-F.Time,0.,.15);
        if(Target-SeatAge>.10)SeatAge=Target-Dt;
        Traverse(Dt);
    } else if(F.Landing!=LandingSerial) {
        const bool Fall=Agent->GetActorLocation().Z<F.Origin.Z-210.;
        StopTraverse();
        Agent->SetActorLocation(F.Origin,false,nullptr,ETeleportType::TeleportPhysics);
        if(Fall && PlayerCameraManager)PlayerCameraManager->StartCameraFade(.92f,0,.42f,FLinearColor(.77f,.87f,.94f),false,false);
    }
    LandingSerial=F.Landing;
    AerieAmbience();
}

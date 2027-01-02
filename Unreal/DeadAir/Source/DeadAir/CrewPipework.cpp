#include "DAStation.h"
#include "DAPursuer.h"
#include "CrewClock.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"

using DACrewClock::LocalClock;
using DACrewClock::EncodeTravel;

void ADADesk::SaveUtility(FDAWatchFrame& Frame)const {
    auto& F=Frame.Utility;
    F.Clock=Utility.Clock;
    F.State=Utility.Live|(Utility.Office<<1)|(Utility.Vented<<2)|(Utility.Released<<3)|
        (Utility.Sent<<4)|(Utility.Outbound<<5)|(Utility.Connected<<6)|(Utility.Done<<7)|
        (int(Utility.Open[0])<<8)|(int(Utility.Open[1])<<9)|(Utility.Safe<<10);
    F.Cart=FMath::RoundToInt((Utility.Cart-Utility.Start)*10.);
    F.Beacon=FMath::RoundToInt((Utility.Beacon-Utility.Home)*10.);
    F.Speed=FMath::RoundToInt(Utility.Speed*10.);
    F.FeedMs=Utility.Weighted?-1:FMath::RoundToInt(FMath::Max(0.,Utility.ReturnAt-Utility.Clock)*1000.);
    F.Tread=EncodeTravel<uint8>(Utility.Pedal);
    F.Bridge=EncodeTravel<uint8>(Utility.Bridge);
    F.Beam=EncodeTravel<uint8>(Utility.Beam);
    F.Bleed=EncodeTravel<uint8>(Utility.Bleed);
    F.Rattle=EncodeTravel<uint8>(Utility.Rattle);
    for(int I=0;I<2;++I)F.Panel[I]=EncodeTravel<uint8>(Utility.Panels[I]);
    if(SecondSmile) {
        F.Second=SecondSmile->GetActorLocation();
        F.Yaw=FRotator::CompressAxisToByte(SecondSmile->GetActorRotation().Yaw);
        if(SecondSmile->Pursuing())F.State|=4096;
    }
}

void ADADesk::ReceiveUtility(float Dt) {
    const auto Old=Utility;
    const auto& F=Shared.Utility;
    const uint16 S=F.State;
    Utility.Clock=LocalClock(Old.Clock,F.Clock,Dt,!HasFrame,PlayerState);
    Utility.Live=S&1;Utility.Office=(S>>1)&1;Utility.Vented=S&4;Utility.Released=S&8;
    Utility.Sent=S&16;Utility.Outbound=S&32;Utility.Connected=S&64;Utility.Done=S&128;
    Utility.Safe=(S>>10)&3;
    Utility.Speed=F.Speed*.1;
    const double Age=FMath::Clamp(Utility.Clock-F.Clock,0.,.12);
    const double Cart=Utility.Start+F.Cart*.1;
    // Only predict free travel. A stopped bumper belongs at the authoritative
    // position, and the bridge cannot unlock early because of extrapolation.
    Utility.Cart=Cart>=Utility.End?Utility.End:FMath::Min(Cart+Age*Utility.Speed,Utility.End-.01);
    const double Lamp=Utility.Home+F.Beacon*.1;
    Utility.Weighted=F.FeedMs<0;
    Utility.ReturnAt=F.FeedMs==0?-1.:F.Clock+(Utility.Weighted?Utility.Delay:F.FeedMs*.001);
    Utility.Pedal=F.Tread/255.;
    const double Active=Utility.Weighted?0.:FMath::Max(0.,Age-F.FeedMs*.001);
    Utility.Beacon=DAUtility::Approach(Lamp,Utility.Outbound?Utility.Far:Utility.Home,365.*Active);
    Utility.Bridge=F.Bridge/255.;Utility.Beam=F.Beam/255.;
    Utility.Bleed=F.Bleed/255.;Utility.Rattle=F.Rattle/255.;
    for(int I=0;I<2;++I) {
        Utility.Open[I]=(S>>(8+I))&1;
        Utility.Panels[I]=F.Panel[I]/255.;
    }
    if(SecondSmile)SecondSmile->Mirror(GetPawn(),ECastRole::Passenger,F.Second,
        FRotator::DecompressAxisFromByte(F.Yaw),S&4096,Dt,0,0);
    PoseUtility();
    UtilityAmbience(Old);
}

void ADADesk::SaveOffice(FDAWatchFrame& Frame)const {
    auto& F=Frame.Lab;
    F.Clock=Lab.Clock;
    F.State=Lab.Dark|(Lab.Stamped<<4)|(Lab.File<<8)|(Lab.Line<<10)|(Lab.Wash<<12)|
        (uint32(Lab.Step)<<14)|(Lab.BagOpen<<18)|(Lab.Shaded<<19)|(Lab.Playing<<20)|(uint32(Lab.Disconnected)<<25);
    for(int I=0;I<4;++I) {
        F.State|=Lab.Open[I]<<(21+I);
        F.Panel[I]=EncodeTravel<uint8>(Lab.Panel[I]);
    }
    F.Reel=FMath::RoundToInt(Lab.Reel*1000.);
    F.Broadcast=FMath::RoundToInt(Lab.Broadcast*1000.);
    F.Phone=FMath::RoundToInt(FMath::Max(0.,NextPhone-Lab.Clock)*1000.);
    F.Gate=EncodeTravel<uint8>(Lab.Gate);
    F.Slat=EncodeTravel<uint8>(Lab.Slat);
    F.Cover=EncodeTravel<uint8>(Lab.Cover);
}

void ADADesk::ReceiveOffice(float Dt) {
    using StageID=DAOffice::Stage;
    const auto Old=Lab;
    const double PreviousRing=NextPhone-Old.Clock;
    const auto& F=Shared.Lab;
    const uint32 S=F.State;
    Lab.Clock=LocalClock(Old.Clock,F.Clock,Dt,!HasFrame,PlayerState);
    Lab.Dark=S&15;Lab.Stamped=(S>>4)&15;Lab.File=(S>>8)&3;Lab.Line=(S>>10)&3;
    Lab.Wash=(S>>12)&3;Lab.Step=StageID((S>>14)&15);
    Lab.BagOpen=S&(1<<18);Lab.Shaded=S&(1<<19);Lab.Playing=S&(1<<20);Lab.Disconnected=(S>>25)&7;
    Lab.Slat=F.Slat/255.;Lab.Cover=F.Cover/255.;Lab.Gate=F.Gate/255.;
    const double Age=FMath::Clamp(Lab.Clock-F.Clock,0.,.12);
    Lab.Broadcast=FMath::Max(0.,F.Broadcast*.001-Age);
    Lab.Reel=std::fmod(F.Reel*.001+(Lab.Playing?Age:0.),7.);
    bool Changed=!HasFrame || Old.Step!=Lab.Step || Old.Dark!=Lab.Dark || Old.Stamped!=Lab.Stamped ||
        Lab.Slat!=Old.Slat || Lab.Cover!=Old.Cover || Lab.BagOpen!=Old.BagOpen || Old.Wash!=Lab.Wash ||
        Lab.Playing || Old.Playing || Lab.Gate>0. || Lab.Disconnected!=Old.Disconnected;
    for(int I=0;I<4;++I) {
        Lab.Open[I]=S&(1<<(21+I));
        Lab.Panel[I]=F.Panel[I]/255.;
        Changed|=Old.Panel[I]!=Lab.Panel[I];
    }
    if(Lab.Step==StageID::Switchboard) {
        const double Next=F.Clock+F.Phone*.001;
        if(Next>NextPhone+.5 && F.Phone>0 && (HasFrame || F.Phone>2000))
            RingOffice(Lab.Line,false);
        else if (HasFrame && Lab.EchoBegins(PreviousRing,Next-Lab.Clock))RingOffice(Lab.Crossed(),true);
        NextPhone=Next;
        Changed|=Old.LitPhone(PreviousRing)!=Lab.LitPhone(NextPhone-Lab.Clock);
    }
    if(Changed)PoseOffice();
    if(Lab.Step>=StageID::Files && Old.Step<StageID::Files)ExposeOffice();
    if(Lab.Wash==3 && Old.Wash!=3)PrintOfficeDesk();
    if(HasFrame && !Old.Broken() && Lab.Broken())
        if(auto* Deck=LabPart(TEXT("LabSpool")))BaySound(TEXT("GlassHit"),Deck->GetActorLocation());
}

// Evaluate all live eyes before advancing each patrol exactly once.
// A switch of players cannot be mistaken for a long step backwards.
void ADADesk::HuntShift(float Dt,ADAPursuer* Patrol,TWeakObjectPtr<ADAOperator>& Target) {
    if(!Patrol || !Patrol->Ready())return;
    const auto Here=Patrol->GetActorLocation();
    const auto Team=LivingReaders();
    ADADesk* Chosen=nullptr;
    FPrey Candidate{};
    double Best=DBL_MAX;
    FVector Bait=FVector::ZeroVector;
    double Nearest=3240.;
    for(auto* Reader:Team) {
        auto* Who=CastChecked<ADAOperator>(Reader->GetPawn());
        const auto At=Who->GetActorLocation();
        const auto Feet=At-FVector(0,0,Who->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
        const auto Eyes=Reader==this?Who->Eye->GetComponentLocation():At+FVector(0,0,Who->bIsCrouched?47.:70.);
        const auto View=Reader->GetControlRotation().Vector();
        FPrey Query{Feet,Eyes,false,false,View,bool(Who->Wear&8),Who->GetVelocity().Size2D()};
        const double Distance=FVector::Distance(Here,Feet);
        const bool Seen=Patrol->Sees(Query);
        double Score=Distance+(Seen?0.:100000.);
        if(Target.Get()==Who)Score-=Seen?134.:30000.;
        if(Seen && Distance<120.)Score-=5000.;
        if(InOffice && DAOffice::Unwatched(FVector::DotProduct(View.GetSafeNormal2D(),
           (Here-Feet).GetSafeNormal2D()),Seen))Score-=305.;
        if(InUtility) {
            if(Seen && (Query.Lamp || Query.TravelSpeed>=323.))Score-=350.;
            const FVector Light=Reader->LightBait();
            const double Gap=FVector::Dist2D(Here,Light);
            if(!Light.IsZero() && Gap<Nearest && Patrol->CanSeeBait(Light)) {Bait=Light;Nearest=Gap;}
        }
        if(Score<Best){Chosen=Reader;Candidate=Query;Best=Score;}
    }
    if(!Chosen)return;
    auto* Who=CastChecked<ADAOperator>(Chosen->GetPawn());
    if(Target.Get()!=Who)Patrol->ChangeObserver();
    Target=Who;
    Candidate.Portable=Bait;
    if(InUtility) {
        const auto Source=Utility.Bait();
        Candidate.Relay=FVector(Source.X,Source.Y,Source.Z);
    }
    if(Patrol->Advance(Dt,Candidate)) {
        Snatch(Who,Patrol);
        Chosen->ClientScene(255,1,Candidate.Eyes);
    } else if(InUtility && Patrol->HoldingGaze() && !Chosen->WarnedStare) {
        Chosen->WarnedStare=true;
        Chosen->ClientInfo(TEXT("它停了。看着它，慢慢往后退。"),2.f);
    }
}

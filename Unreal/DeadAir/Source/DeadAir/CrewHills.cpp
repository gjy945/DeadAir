#include "DAStation.h"
#include "Engine/World.h"

ADADesk::FReaders ADADesk::LivingReaders()const {
    FReaders Result;
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Reader=Cast<ADADesk>(It->Get());Reader && (Reader->Briefed || !InCrew()) &&
            Reader->GetPawn() && !Reader->Fallen())Result.Add(Reader);
    return Result;
}

// Transient sounds and lines are delivered once, separately from the
// durable world state. Late joiners do not replay a whole chapter of cues.
void ADADesk::SceneCue(uint8 Device,uint8 Event,const FVector& Where) {
    if(!HasAuthority() || !InCrew())return;
    for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
            Peer->ClientScene(Device,Event,Where);
}

void ADADesk::ClientScene_Implementation(uint8 Device,uint8 Event,FVector_NetQuantize Where) {
    if(InDesert && Device==254){SandSpray(Where);return;}
    if(InUtility && Device==255) {
        BaySound(Event?TEXT("PassengerClose"):TEXT("ImpactCar"),Where);
        Say(Event?TEXT("关灯，盯住它，慢慢退。"):TEXT("等桥面放平再走。"),2.1f);
        return;
    }
    if(InOffice && Device==255) {
        if(Event){BaySound(TEXT("DullerCry"),Where);Say(TEXT("背对它时，它跑得更快。"),2.1f);}
        else {BaySound(TEXT("Crank"),Where);Say(TEXT("漏光了，卷片器在响。"),2.f);}
        return;
    }
    if(InDrain && Device==1){DrainLoss(DACulvert::Wave(Event),Where);return;}
    if(InDrain && Device==2){BaySound(TEXT("Sluice"),Where);Say(TEXT("水在往回冲！"),1.62f);return;}
    if(HasAuthority())return;
    if(InFarm)FarmEvent(DAHarvest::Event(Event),DAHarvest::Device(Device),Where);
    if(InTown)TownEvent(DATown::Event(Event),Where);
    if(InStage)StageCue(DAStage::Event(Event),Where);
    if(InHotel)HotelSound(DAHotel::Result(Event),Where);
    if(InTide)TideCue(DATide::Result(Event),Where,Device);
    if(InWard)WardCue(DAWard::Event(Event),Where,Device);
    if(InUtility)UtilityCue(Device,DAUtility::Result(Event),Where);
    if(InOffice)OfficeCue(Device,DAOffice::Event(Event),Where);
    if(InCity)CityCue(DACity::Result(Event),Where,Device);
    if(InDrain)DrainCue(DACulvert::Action(Event),Where);
}

namespace {
uint8 Unit(double V){return FMath::Clamp(FMath::RoundToInt(V*255.),0,255);}
}

void ADADesk::SaveFarm(FDAWatchFrame& Out)const {
    auto& F=Out.Field;
    F.Time=Farm.Time;
    F.State=int(Farm.Door) | (Farm.HasBelt<<1) | (Farm.Pumping<<2) | (Farm.Draining<<3) |
        (Farm.Carry<<4) | (Farm.Dry<<5) | (Farm.Sync<<6) | (Farm.Playing<<7) |
        (Farm.Finished<<8) | (uint16(Burrow.Mode)<<9) | (Farm.Relief()<<11);
    F.Settings=Farm.Wind | Farm.Low<<2 | Farm.Head<<3 | Farm.Track<<5;
    F.Shed=Unit(Farm.Store);F.Barn=Unit(Farm.Doors);F.Drain=Unit(Farm.Drain);
    F.Screen=Unit(Farm.Screen);F.Pressure=Unit(Farm.Pressure/4.);
    F.Timer=FMath::RoundToInt(Farm.Drying*1000.);
    F.Rotor=FRotator::CompressAxisToShort(Farm.Spin);
    F.Head=FRotator::CompressAxisToShort(HeadYaw);
    F.Warning=Unit(Burrow.Warning/1.12);F.Cooldown=Unit(Burrow.Cooldown/2.8);
    Out.Threat=FVector(Burrow.At.X*100.,Burrow.At.Y*100.,0);
}

void ADADesk::ReceiveFarm(float Dt) {
    const auto& F=Shared.Field;
    const auto Before=Burrow.Mode;
    const int S=F.State;
    Farm.Time=F.Time;
    Farm.ReadRelief(S>>11);
    Farm.Door=S&1;Farm.HasBelt=S&2;Farm.Pumping=S&4;Farm.Draining=S&8;
    Farm.Carry=S&16;Farm.Dry=S&32;Farm.Sync=S&64;Farm.Playing=S&128;Farm.Finished=S&256;
    Farm.Wind=F.Settings&3;Farm.Low=(F.Settings>>2)&1;Farm.Head=(F.Settings>>3)&3;Farm.Track=(F.Settings>>5)&3;
    Farm.Store=F.Shed/255.;Farm.Doors=F.Barn/255.;Farm.Drain=F.Drain/255.;
    Farm.Screen=F.Screen/255.;Farm.Pressure=F.Pressure*(4./255.);
    Farm.Drying=F.Timer*.001;
    const double Spin=FRotator::DecompressAxisFromShort(F.Rotor);
    Farm.Spin=HasFrame?FMath::FixedTurn(Farm.Spin,Spin,Dt*260.):Spin;
    HeadYaw=FRotator::DecompressAxisFromShort(F.Head);
    Burrow.Mode=DAHarvest::Threat((S>>9)&3);
    Burrow.Warning=F.Warning*(1.12/255.);Burrow.Cooldown=F.Cooldown*(2.8/255.);
    const double Alpha=HasFrame && Burrow.Mode==DAHarvest::Threat::Following?1.-FMath::Exp(-30.*Dt):1.;
    Burrow.At.X+=Alpha*(Shared.Threat.X*.01-Burrow.At.X);
    Burrow.At.Y+=Alpha*(Shared.Threat.Y*.01-Burrow.At.Y);
    for(FName Id:{TEXT("FarmBelt"),TEXT("FarmFilm")}) {
        const bool Gone=Id==TEXT("FarmBelt")?Farm.HasBelt:Farm.Carry;
        if(auto* Part=FarmPieces.FindRef(Id).Get();Part && Gone && !Part->IsHidden()) {
            Part->SetActorHiddenInGame(true);
            Part->SetActorEnableCollision(false);
        }
    }
    PresentFarm(Before,Dt);
}

void ADADesk::SaveTown(FDAWatchFrame& Out,ADADesk* Reader)const {
    auto& F=Out.Town;
    F.Time=Town.Time;
    F.State=int(Town.Right) | (Town.Found<<1) | (Town.Music<<2) | (Town.Exposed<<3) |
        (Town.Bridge<<4) | (Town.Stopped<<5) | (Town.Set<<6) | (Town.Invited<<7) |
        (Town.Open<<8) | (Town.Finished<<9) | (Reader->Aiming<<10) | (Reader->Concealed<<11) | (Town.Plate()<<12);
    F.Clock=FMath::FloorToInt(Town.Clock*250.);
    F.Gate=Unit(Town.Gate);F.Curtain=Unit(Town.Opening);
    F.Ride=FRotator::CompressAxisToShort(Town.Roundabout);
    F.Decoy=Unit(Town.Decoy/14.);
    F.Scale=FMath::RoundToInt(Town.Scale*10000.);
    F.Bearing=Town.Bearing | (Town.Target<<2);
    auto Capture=[](const FTownPatrol& Figure,FDAFigureFrame& Sample) {
        Sample.Feet=Figure.Feet;
        Sample.Angle=FRotator::CompressAxisToByte(Figure.Angle);
        Sample.Chasing=Figure.Chase;
        Sample.Walk=uint16(FMath::FloorToInt(FMath::Fmod(Figure.Distance,65536.)));
    };
    Capture(Doll,F.Doll);Capture(Guard,F.Guard);
    SaveDoors(Out.Convoy,0);
}

void ADADesk::ReceiveTown(float Dt) {
    const auto& F=Shared.Town;
    const int S=F.State;
    const bool HadPrint=Town.Found;
    Town.Time=F.Time;Town.Clock=F.Clock*.004;
    Town.Right=S&1;Town.Found=S&2;Town.Music=S&4;Town.Exposed=S&8;
    Town.Bridge=S&16;Town.Stopped=S&32;Town.Set=S&64;Town.Invited=S&128;
    Town.Open=S&256;Town.Finished=S&512;Town.ReadPlate(S>>12);
    Aiming=S&1024;Concealed=S&2048;
    Town.Gate=F.Gate/255.;Town.Opening=F.Curtain/255.;
    Town.Roundabout=FRotator::DecompressAxisFromShort(F.Ride);
    Town.Decoy=F.Decoy*(14./255.);Town.Scale=F.Scale*.0001;
    Town.Bearing=F.Bearing&3;Town.Target=F.Bearing>>2;
    if(Town.Found && !HadPrint)if(auto* Print=Toy(TEXT("TownPrint"))) {
        Print->SetActorEnableCollision(false);Print->SetActorHiddenInGame(true);
    }
    ReceiveDoors(Shared.Convoy,0);
    auto Follow=[&](FTownPatrol& Figure,const FDAFigureFrame& Sample) {
        const double Alpha=HasFrame?1.-FMath::Exp(-26.*Dt):1.;
        Figure.Feet=FMath::Lerp(Figure.Feet,FVector(Sample.Feet),Alpha);
        const double Yaw=FRotator::DecompressAxisFromByte(Sample.Angle);
        Figure.Angle+=Alpha*FMath::FindDeltaAngleDegrees(Figure.Angle,Yaw);
        Figure.Chase=Sample.Chasing;
        const double Before=Figure.Distance;
        const auto Step=uint16(Sample.Walk-uint16(FMath::FloorToInt(FMath::Fmod(Before,65536.))));
        if(!HasFrame)Figure.Distance=Sample.Walk;
        else if(Step<32768)Figure.Distance+=Step;
        if(!HasFrame || Figure.Distance>Figure.NextFoot) {
            Figure.NextFoot=Figure.Distance+(Figure.Guard?78.:101.);
            if(HasFrame && Before!=Figure.Distance)
                BaySound(Figure.Guard?TEXT("Chain"):TEXT("Stride"),Figure.Feet,(Figure.Chase?.94f:.62f)*FieldPrefs.FootVolume);
        }
    };
    Follow(Doll,F.Doll);Follow(Guard,F.Guard);
    TownBeat();
    PoseTown();
}

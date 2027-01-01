#include "DAStation.h"
#include "CrewClock.h"
#include "Components/CapsuleComponent.h"
#include "GameFramework/CharacterMovementComponent.h"

namespace {
using FileMode=DAArchive::Control;
using FileCue=DAArchive::Cue;
}

void ADADesk::SaveArchive(FDAWatchFrame& Frame,const ADADesk* Reader)const {
    const auto& A=Vault.Master;
    auto& F=Frame.Files;
    F.Time=A.Time;F.Rail=FMath::RoundToInt(A.Carriage*20000.);
    F.Tape=DACrewClock::EncodeTravel<uint16>(A.Tape/12.);
    F.Drum=DACrewClock::EncodeTravel<uint16>(A.TakeAngle/360.);
    F.SupplyDrum=DACrewClock::EncodeTravel<uint16>(A.FeedAngle/360.);
    F.Speed=FMath::RoundToInt(A.Speed*30000.);
    F.Heat=DACrewClock::EncodeTravel<uint8>(Reader->Records.Heat);
    F.Fault=DACrewClock::EncodeTravel<uint8>(A.Fault);
    F.Leaf=DACrewClock::EncodeTravel<uint8>(A.Opening);
    F.Flags=uint16(Reader->Records.Mode)|(uint16(A.Mode)<<2)|((A.Original<0)<<4)|(A.Listening<<5)|
        (A.Spool<<6)|(A.Dead<<7)|(A.Copied<<8)|(A.Open<<9)|(A.Done<<10)|(Reader->Records.Alarm<<11)|
        (A.Leader<<12)|(A.Joined<<13)|(A.Braked<<14);
}

void ADADesk::ArchiveGrip(FileMode Mode) {
    auto* Body=CastChecked<ADAOperator>(GetPawn());
    auto* Motion=Body->GetCharacterMovement();
    Records.Mode=Mode;FileDrive=0;FileUntil=NextFileInput=0.;
    if(Mode==FileMode::Free) {
        Motion->SetMovementMode(MOVE_Walking);
        if(IsLocalController() && Feedback==FileInstructions)Feedback.Reset();
        FileInstructions.Reset();
    } else {
        if(HasAuthority())FileUntil=Records.Time+.62;
        Body->UnCrouch();Motion->StopMovementImmediately();Motion->DisableMovement();
        if(IsLocalController()) {
            auto Key=[this](FName Id){return Binding(Id).GetDisplayName().ToString();};
            if(Mode==FileMode::Shelves)Say(Key(TEXT("Left"))+TEXT(" / ")+Key(TEXT("Right"))+
                TEXT(" 移架    ")+Key(TEXT("Use"))+TEXT(" 松手。母带里只关了一次门。"),5.4f);
            else Say(Key(TEXT("Forward"))+TEXT(" 收紧    ")+Key(TEXT("Back"))+
                TEXT(" 放松    ")+Key(TEXT("Use"))+TEXT(" 换人。指针要留在两根铜柱之间。"),6.1f);
            FileInstructions=Feedback;
        }
    }
    Body->ForceNetUpdate();
}

void ADADesk::ReceiveArchive(float Dt) {
    const auto& F=Shared.Files;
    const uint16 B=F.Flags;
    const double Old=Records.Carriage;
    const bool Amber=Records.Amber(),Lit=Records.Arc();
    Records.Time=DACrewClock::LocalClock(Records.Time,F.Time,Dt,!HasFrame,PlayerState);
    const double Extra=FMath::Clamp(Records.Time-F.Time,0.,.15);
    FileBusy=FileMode((B>>2)&3);
    Records.Original=(B&16)?-1:1;Records.Listening=B&32;Records.Spool=B&64;Records.Dead=B&128;
    Records.Copied=B&256;Records.Open=B&512;Records.Done=B&1024;Records.Alarm=B&2048;
    Records.Leader=B&4096;Records.Joined=B&8192;Records.Braked=B&16384;
    Records.Heat=F.Heat/255.;Records.Fault=F.Fault/255.;
    Records.Opening=FMath::Min(1.,F.Leaf/255.+(Records.Open?Extra*1.4:0.));
    Records.Tape=F.Tape*12./65535.;Records.Speed=F.Speed/30000.;
    const double Blend=HasFrame?1.-FMath::Exp(-36.*Dt):1.;
    Records.Carriage=FMath::Lerp(Old,F.Rail/20000.,Blend);
    const auto Drum=[&](uint16 Sample,bool Feed,double Prior) {
        const double Expected=Sample*360./65535.+244.*.382*Records.Speed*Extra/Records.Diameter(Feed);
        return FMath::Fmod(Prior+360.+FMath::FindDeltaAngleDegrees(Prior,Expected)*Blend,360.);
    };
    Records.FeedAngle=Drum(F.SupplyDrum,true,Records.FeedAngle);
    Records.TakeAngle=Drum(F.Drum,false,Records.TakeAngle);
    if(!Fallen() && Records.Mode!=FileMode(B&3))ArchiveGrip(FileMode(B&3));
    PlayArchiveCues(Old,Amber,Lit);PoseArchive();
}

void ADADesk::ArchiveInput() {
    if(!Records.Hands())return;
    const bool Wheel=Records.Mode==FileMode::Shelves;
    const int8 Direction=Screen==Page::Play?int(Held(Wheel?TEXT("Right"):TEXT("Forward")))-
        int(Held(Wheel?TEXT("Left"):TEXT("Back"))):0;
    if(Direction==FileDrive && NextFileInput>Records.Time)return;
    FileDrive=Direction;NextFileInput=Records.Time+.048;
    ServerArchiveDrive(Direction);
}
void ADADesk::ServerArchiveDrive_Implementation(int8 Direction) {
    if(!InArchive || !Briefed || !GetPawn() || Fallen() || !Records.Hands() || Direction< -1 || Direction>1)return;
    FileDrive=Direction;FileUntil=Records.Time+.26;
}

void ADADesk::ArchiveOperate(ADADesk* Reader,AActor* Target) {
    auto& A=Vault.Master;
    if(!Reader || !Reader->GetPawn() || Reader->Fallen() || A.Done)return;
    const FVector Here=Reader->GetPawn()->GetActorLocation();
    if(Reader->Records.Hands()) {
        A.Mode=FileMode::Free;Reader->ArchiveGrip(FileMode::Free);
        JourneySound(TEXT("Snap"),Here,.56f);return;
    }
    if(!Target || Target->Tags.IsEmpty() || Target->IsHidden())return;
    const FName Id=Target->Tags[0];
    if(Id==TEXT("FileWheel") || Id==TEXT("FileDeck")) {
        const bool Wheel=Id==TEXT("FileWheel");
        if(Wheel && A.Spool)return;
        if(!Wheel && !A.Spool)return Reader->ClientInfo(TEXT("卷盘是空的。母带在前面的架子上。"),3.2f);
        if(!Wheel && A.Feather()) {
            JourneySound(TEXT("Snap"),Target->GetActorLocation(),.61f);
            Announce(TEXT("放带轮稳住了，慢点摇。"),1.75f);return;
        }
        if(A.Hands())return Reader->ClientInfo(Wheel?TEXT("队友在移架。"):TEXT("等队友松手再接。"),1.9f);
        if(Vault.Grip(Wheel?FileMode::Shelves:FileMode::Reels)==FileCue::None)return;
        Reader->ArchiveGrip(A.Mode);JourneySound(TEXT("Crank"),Here,.56f);
    } else if(Id==TEXT("FilePhone") && !A.Spool) {
        A.Listening=true;JourneySound(TEXT("OpenLatch"),Here,.52f);
        Announce(TEXT("听筒上贴着纸条。母带里，门只关了一次。"),5.1f);
    } else if(Id==TEXT("FileTakeL") || Id==TEXT("FileTakeR")) {
        const auto Result=Vault.Take(Id==TEXT("FileTakeL")?-1:1);
        if(Result==FileCue::Latched)return Reader->ClientInfo(TEXT("卡扣还没松。再把过道摇宽一点。"),2.6f);
        if(Result==FileCue::Copy) {
            JourneySound(TEXT("ShutLatch"),Here,.86f);Announce(TEXT("关了两次门。留段带头备用，母带在另一排。"),2.98f);
        } else if(Result==FileCue::Master) {
            for(auto* Peer:LivingReaders())if(Peer->Records.Mode==FileMode::Shelves)Peer->ArchiveGrip(FileMode::Free);
            JourneySound(TEXT("Snap"),Here,.76f);
            Announce(A.Dead?TEXT("母带拿到了，转录机得用手摇。"):TEXT("母带拿到了。隔壁的转录机还通着电。"),3.64f);
        }
    } else if(Id==TEXT("FileSwitch") && Vault.Breaker()!=FileCue::None) {
        JourneySound(A.Dead?TEXT("Relay"):TEXT("Alarm"),Here,.69f);
        Announce(A.Dead?TEXT("火花停了。转录机也断电了。"):TEXT("又来电了，别踩地上的电缆。"),3.2f);
    } else if(Id==TEXT("FileLeaf")) {
        if(!A.Copied)return Reader->ClientInfo(TEXT("推杆锁住了。插销接着转录机。"),2.4f);
        if(A.Latch()==FileCue::Door)JourneySound(TEXT("OpenLatch"),Here,.93f);
    }
}

void ADADesk::TickArchiveCrew(float Dt) {
    const auto People=LivingReaders();
    auto& A=Vault.Master;
    const int32 Steps=FMath::Max(1,FMath::CeilToInt(Dt*64.));
    const double Slice=Dt/Steps;
    for(int32 I=0;I<Steps && !A.Done;++I) {
        ADADesk* Driver=nullptr;
        for(auto* Peer:People)if(!Peer->Fallen() && Peer->Records.Hands()) {
            // Direction packets double as a dead-man switch. Stop the motor
            // before a lost controller can create a spurious tape slip.
            if(Peer->CanHoldEquipment() && Peer->Records.Mode==A.Mode && A.Time<=Peer->FileUntil+.23)
                Driver=Peer;
            else Peer->ArchiveGrip(FileMode::Free);
        }
        const int Drive=Driver && Driver->FileUntil>=A.Time?int(Driver->FileDrive):0;
        bool Blocked=false;
        if(A.Mode==FileMode::Shelves && Drive!=0)for(auto* Peer:People)if(!Peer->Fallen()) {
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            const FVector At=Body->GetActorLocation()*.01;
            Blocked|=A.Obstructed(At.X,At.Y,Slice,Drive,Body->GetCapsuleComponent()->GetScaledCapsuleRadius()*.01);
        }
        const double Old=A.Carriage;
        const bool Amber=A.Amber(),Lit=A.Arc();
        const auto Result=Vault.Step(Slice,Drive,Blocked,Driver!=nullptr);
        if(Driver && !A.Hands()) {
            Driver->ArchiveGrip(FileMode::Free);
            if(Result==FileCue::Blocked) {
                JourneySound(TEXT("Snap"),FVector(822,0,106),.74f);
                Announce(TEXT("架子停了，过道里有人。"),2.28f);
            } else if(Result==FileCue::Splice) {
                JourneySound(TEXT("Snap"),FVector(3421,0,134),.81f);
                Announce(TEXT("备用的带头接上了，接着卷。"),2.4f);
            } else if(Result==FileCue::Slip) {
                JourneySound(TEXT("Snap"),FVector(3421,0,134),.82f);
                Announce(TEXT("带子滑了。从接头往下卷。"),2.59f);
            } else if(Result==FileCue::Recorded) {
                JourneySound(TEXT("Relay"),FVector(4000,0,122),.91f);
                Announce(TEXT("录好了。防火门的锁开了。"),3.5f);
            }
        }
        bool All=true,Exit=false;
        for(auto* Peer:People) {
            if(Peer->Fallen() || !Peer->CanHoldEquipment())continue;
            auto* Body=CastChecked<ADAOperator>(Peer->GetPawn());
            const auto Here=Body->GetActorLocation();
            const auto At=Here*.01;
            auto& P=Peer->Records;
            Vault.Read(P);
            const auto Risk=P.Exposure(Slice,At.X,At.Y,At.Z-Body->GetCapsuleComponent()->GetScaledCapsuleHalfHeight()*.01);
            if(Risk==FileCue::Failure) {
                JourneySound(TEXT("Static"),Here,.85f);DieHere(Body);continue;
            }
            if(Risk==FileCue::Warn)Peer->ClientInfo(At.X>26.05?TEXT("烟太呛，贴另一边走。"):TEXT("脚底发烫，快离开电缆。"),2.5f);
            All&=At.X>38.4 && FMath::Abs(At.Y)<2.3;
            Exit|=At.X>41.7 && FMath::Abs(At.Y)<.98;
        }
        if(Exit && A.Opening>.98) {
            if(All && A.Leave()==FileCue::Exit) {
                JourneySound(TEXT("Drape"),FVector(4170,0,103),.66f);
                TravelTo(TEXT("/Game/Generated/L006"));
            } else if(A.Time>NextFileWait) {
                NextFileWait=A.Time+3.;Announce(TEXT("等人到齐，再进停电的走廊。"),2.55f);
            }
        }
        Vault.Read(Records);PlayArchiveCues(Old,Amber,Lit);
    }
    FileBusy=A.Mode;PoseArchive();
}

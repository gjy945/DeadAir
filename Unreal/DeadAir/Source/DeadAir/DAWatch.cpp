#include "DAWatch.h"
#include "GameMapsSettings.h"
#include "DAStation.h"
#include "Engine/Engine.h"
#include "Engine/NetDriver.h"
#include "Engine/World.h"
#include "GameFramework/PlayerStart.h"
#include "GameFramework/PlayerState.h"
#include "Components/CapsuleComponent.h"
#include "Kismet/GameplayStatics.h"
#include "EngineUtils.h"
#include "SocketSubsystem.h"
#include "IPAddress.h"
#include "HAL/PlatformApplicationMisc.h"

FString UDALineUser::GetGameLoginOptions()const {
    return TEXT("Crew=")+CrewTicket.ToString(EGuidFormats::Digits);
}

void UDANightShift::Init() {
    Super::Init();
    // The front desk is built from cooked props in its own transient world.
    // This also changes the default destination for a failed network browse.
    if(!IsRunningDedicatedServer() && !IsRunningCommandlet() && !GIsEditor)
        UGameMapsSettings::SetGameDefaultMap(DACampaign::Lobby);
    GEngine->OnNetworkFailure().AddUObject(this,&UDANightShift::Failure);
}
void UDANightShift::PreloadContentForURL(FURL InURL) {
    Super::PreloadContentForURL(InURL);
    if(InURL.Map!=DACampaign::Lobby || FindPackage(nullptr,DACampaign::Lobby))return;
    // UEngine::LoadMap will own the world and run InitWorld after this hook.
    UPackage* Package=CreatePackage(DACampaign::Lobby);
    Package->SetFlags(RF_Transient);
    UWorld::CreateWorld(EWorldType::Game,false,TEXT("NightShift"),Package,false,ERHIFeatureLevel::Num,nullptr,true);
}
void UDANightShift::Shutdown() {
    if(GEngine)GEngine->OnNetworkFailure().RemoveAll(this);
    Super::Shutdown();
}
void UDANightShift::ClearRoom() {
    HostArrival.Reset(); Campaign={};
    Checkpoint.Reset(); SurveyPost=0; MasterTrack=1; Calling=false; Moving=false;
}
void UDANightShift::Failure(UWorld* W,UNetDriver* Driver,ENetworkFailure::Type Code,const FString& Text) {
    if(Closing || (W && W->GetGameInstance()!=this))return;
    // UE can report ConnectionLost immediately after a more precise rejection.
    if(!Message.IsEmpty() && Code==ENetworkFailure::ConnectionLost)return;
    if(Driver && !Calling && Driver->GetNetMode()!=NM_Client && Code!=ENetworkFailure::NetDriverListenFailure)return;
    if(Code==ENetworkFailure::NetDriverListenFailure)Message=TEXT("房间没能建好。检查 7777 端口是否被占用。");
    else if(Text.Contains(TEXT("FullShift")))Message=TEXT("房间已满，最多四人。");
    else if(Code==ENetworkFailure::OutdatedClient || Code==ENetworkFailure::OutdatedServer)
        Message=TEXT("版本不一致，请和房主用同一版游戏。");
    else if(Calling)Message=TEXT("连不上房主。检查 IP、房间和防火墙。");
    else Message=TEXT("与房主的连接已断开。");
    UE_LOG(LogTemp,Display,TEXT("Room exit reason %d, full=%d"),int(Code),int(Text.Contains(TEXT("FullShift"))));
    ClearRoom();
}

// Accept a numeric IPv4 endpoint only. In particular do not let a pasted
// address add Unreal map names, URL options or console arguments.
bool UDANightShift::Endpoint(const FString& Text,FString& Host) {
    Host.Reset();
    auto Value=Text.TrimStartAndEnd();
    if(Value.Len()<7 || Value.Len()>21)return false;
    FString Port;
    int32 Split;
    if(Value.FindChar(':',Split)) {
        Port=Value.Mid(Split+1);
        Value.LeftInline(Split);
        if(Port.IsEmpty() || Port.Len()>5)return false;
        for(TCHAR C:Port)if(C<'0'||C>'9')return false;
        if(FCString::Atoi(*Port)<1 || FCString::Atoi(*Port)>65535)return false;
    }
    TArray<FString> Bytes;
    if(Value.ParseIntoArray(Bytes,TEXT("."),false)!=4 || Value.EndsWith(TEXT(".")))return false;
    for(int32 I=0;I<4;++I) {
        auto& Part=Bytes[I];
        if(Part.IsEmpty() || Part.Len()>3)return false;
        for(TCHAR C:Part)if(C<'0'||C>'9')return false;
        int32 N=FCString::Atoi(*Part);
        if(N>255 || (I==0 && (!N || N>=224)))return false;
        Part=FString::FromInt(N);
    }
    Host=FString::Join(Bytes,TEXT("."))+TEXT(":")+(Port.IsEmpty()?TEXT("7777"):FString::FromInt(FCString::Atoi(*Port)));
    return true;
}
FString UDANightShift::Addresses(int32 Slot) {
    TArray<TSharedPtr<FInternetAddr>> All;
    auto* Net=ISocketSubsystem::Get(PLATFORM_SOCKETSUBSYSTEM);
    if(Net)Net->GetLocalAdapterAddresses(All);
    TArray<FString> Results;
    for(const auto& IP:All)if(IP) {
        FString V=IP->ToString(false),Parsed;
        if(!Endpoint(V,Parsed) || V.StartsWith(TEXT("127.")) || V.StartsWith(TEXT("169.254.")))continue;
        if(Results.Contains(V))continue;
        if(V.StartsWith(TEXT("172.16.")))Results.Insert(V,0);
        else if(V.StartsWith(TEXT("10.")) || V.StartsWith(TEXT("192.168.")))Results.Add(V);
        else if(V.StartsWith(TEXT("172."))) {
            const int32 Second=FCString::Atoi(*V+4);
            if(Second>=17 && Second<=31)Results.Add(V);
        }
    }
    if(Slot==DARoomLink::Host || DARoomLink::Guest(Slot)) {
        const FString Tunnel=FString::Printf(TEXT("10.79.0.%d"),Slot);
        Results.Remove(Tunnel);
        Results.Insert(Tunnel,0);
    }
    if(Results.Num()>3)Results.SetNum(3);
    return FString::Join(Results,TEXT("    "));
}

void ADADesk::ReadRoomLink(int32 Slot,bool Refresh) {
    RoomLink=Slot;
    PhoneList=UDANightShift::Addresses(Slot);
    if(AutoRoom)RoomAddress.Reset();
    AutoRoom=false;
    if(Refresh)Feedback.Reset();
    if(DARoomLink::Guest(Slot) && (RoomAddress.IsEmpty() || Refresh)) {
        RoomAddress=TEXT("10.79.0.2");
        AutoRoom=true;
        Editing=false;
        SelectRow(2);
    } else if(Slot==DARoomLink::Host && Refresh) {
        Editing=false;
        SelectRow(0);
    } else if(Slot==DARoomLink::Conflict) {
        Feedback=TEXT("同时启用了多份配置，请只保留自己的那一份，再按 F5。");
    } else if(Refresh && Slot==DARoomLink::None) {
        Feedback=TEXT("没找到组队配置。请先激活 WireGuard 隧道，再按 F5。");
    }
}

void ADADesk::CallRoom() {
    auto* Shift=GetGameInstance<UDANightShift>();
    if(!Shift || InCrew() || Shift->Calling)return;
    if(!Row) {Editing=false;BrowseFiles(true);return;}
    FString Host;
    if(AutoRoom) {
        const int32 Current=DARoomLink::Active();
        if(Current!=RoomLink) {
            ReadRoomLink(Current,true);
            Feedback=TEXT("隧道已切换。请确认配置后再连接。");
            return;
        }
    }
    if(!UDANightShift::Endpoint(RoomAddress,Host)) {
        Editing=true;SelectRow(1);Feedback=TEXT("填房主的 IPv4 地址。用蒲公英时，填房主的虚拟 IP。");
        return;
    }
    Shift->ClearRoom();Shift->Closing=false;Shift->Calling=true;Shift->Message.Reset();
    Editing=false;
    Feedback=TEXT("正在连接…    Esc  取消");
    if(!AutoRoom)Shift->LastAddress=RoomAddress;
    ClientTravel(Host,TRAVEL_Absolute);
}
bool ADADesk::PhoneKey(FKey Key) {
    if(!InRoom())return false;
    if(auto* Shift=GetGameInstance<UDANightShift>();Shift && Shift->Calling) {
        if(Key==EKeys::Escape) {
            Shift->Closing=true;
            GEngine->CancelPending(GetWorld());
            Shift->Calling=false;
            Feedback.Reset();
        }
        return true;
    }
    if(Key==EKeys::Escape || Key==EKeys::RightMouseButton) {
        if(Editing) {Editing=false;Feedback.Reset();}
        else MenuBack();
        return true;
    }
    if(Key==EKeys::F5) {
        ReadRoomLink(DARoomLink::Active(),true);
        return true;
    }
    if(Key==EKeys::BackSpace || Key==EKeys::Delete) {
        AutoRoom=false;
        SelectRow(1);Editing=true;
        if(Key==EKeys::Delete)RoomAddress.Reset();
        else if(RoomAddress.Len())RoomAddress.LeftChopInline(1);
        Feedback.Reset();return true;
    }
    if(Key==EKeys::V && (IsInputKeyDown(EKeys::LeftControl)||IsInputKeyDown(EKeys::RightControl))) {
        FString Raw,Address;
        FPlatformApplicationMisc::ClipboardPaste(Raw);
        if(UDANightShift::Endpoint(Raw,Address)) {
            RoomAddress=Raw.TrimStartAndEnd();SelectRow(2);Editing=AutoRoom=false;Feedback.Reset();
        } else Feedback=TEXT("剪贴板里没有可用的 IPv4 地址。");
        return true;
    }
    static const FKey Digits[]={EKeys::Zero,EKeys::One,EKeys::Two,EKeys::Three,EKeys::Four,EKeys::Five,
        EKeys::Six,EKeys::Seven,EKeys::Eight,EKeys::Nine,EKeys::NumPadZero,EKeys::NumPadOne,EKeys::NumPadTwo,
        EKeys::NumPadThree,EKeys::NumPadFour,EKeys::NumPadFive,EKeys::NumPadSix,EKeys::NumPadSeven,EKeys::NumPadEight,EKeys::NumPadNine};
    TCHAR Ch=Key==EKeys::Period || Key==EKeys::Decimal ? '.':0;
    for(int I=0;I<UE_ARRAY_COUNT(Digits);++I)if(Key==Digits[I])Ch='0'+I%10;
    if(Ch) {
        if(!Editing || AutoRoom)RoomAddress.Reset();
        AutoRoom=false;
        Editing=true;SelectRow(1);
        if(RoomAddress.Len()<21)RoomAddress.AppendChar(Ch);
        Feedback.Reset();return true;
    }
    if(Key==EKeys::Enter && Row==1) {
        if(Editing || !RoomAddress.IsEmpty())CallRoom();
        else Editing=true;
        return true;
    }
    if(Key==EKeys::Up || Key==EKeys::Down || Key==EKeys::LeftMouseButton)Editing=false;
    return false;
}
void ADADesk::HangUp() {
    if(auto* Shift=GetGameInstance<UDANightShift>()) {
        Shift->Closing=true;Shift->ClearRoom();
    }
    FrontDoor();
}

void ADAStationMode::PreLogin(const FString& Options,const FString& Address,const FUniqueNetIdRepl& Id,FString& Error) {
    Super::PreLogin(Options,Address,Id,Error);
    if(!Error.IsEmpty())return;
    FGuid Ticket;
    if(GetNumPlayers()>=4)Error=TEXT("FullShift");
    else if(!FGuid::ParseExact(UGameplayStatics::ParseOption(Options,TEXT("Crew")),EGuidFormats::Digits,Ticket) || !Ticket.IsValid())
        Error=TEXT("MissingShift");
    else for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* D=Cast<ADADesk>(It->Get());D && D->CrewTicket==Ticket)Error=TEXT("AlreadyHere");
}
FString ADAStationMode::InitNewPlayer(APlayerController* NewPlayer,const FUniqueNetIdRepl& Id,const FString& Options,const FString& Portal) {
    // Pending handshakes can pass PreLogin together. Recheck the actual
    // number of committed seats when creating the controller.
    if(GetNetMode()==NM_ListenServer && NewPlayer && !NewPlayer->IsLocalController()) {
        int Seats=0;
        const FString Ticket=UGameplayStatics::ParseOption(Options,TEXT("Crew"));
        for(FConstPlayerControllerIterator It=GetWorld()->GetPlayerControllerIterator();It;++It) {
            auto* Existing=Cast<ADADesk>(It->Get());
            if(!Existing || Existing==NewPlayer || !Existing->CrewTicket.IsValid())continue;
            if(Existing->CrewTicket.ToString(EGuidFormats::Digits).Equals(Ticket,ESearchCase::IgnoreCase))return TEXT("AlreadyHere");
            ++Seats;
        }
        if(Seats>=4)return TEXT("FullShift");
    }
    const FString Error=Super::InitNewPlayer(NewPlayer,Id,Options,Portal);
    if(auto* P=Cast<ADADesk>(NewPlayer);P && P->InCrew()) {
        FGuid::ParseExact(UGameplayStatics::ParseOption(Options,TEXT("Crew")),EGuidFormats::Digits,P->CrewTicket);
        if(!P->CrewTicket.IsValid() && P->IsLocalController())P->CrewTicket=FGuid(1,0,0,1);
        if(!P->CrewTicket.IsValid())return TEXT("MissingShift");
        if(auto* Shift=GetGameInstance<UDANightShift>()) {
            P->Difficulty=Shift->Campaign.Difficulty;
            if(P->IsLocalController() && Shift->HostArrival.IsSet()) {
                Shift->Checkpoint.Add(P->CrewTicket,Shift->HostArrival.GetValue());
                Shift->HostArrival.Reset();
            }
        }
        P->RestoreBag();
    }
    return Error;
}

void ADAStationMode::RestartPlayer(AController* Player) {
    // A single authored PlayerStart is shared by all players. Check the
    // standing volume and the entire approach, including thin partitions.
    if(GetNetMode()==NM_ListenServer && Player && !Player->IsLocalController() && !Player->GetPawn()) {
        if(UGameplayStatics::GetCurrentLevelName(this)==TEXT("L007")) {
            // The sitting room rests on its side. Supporting surfaces are
            // along -X, not -Z. Reserve standing space in the YZ plane.
            for(double Z:{1112.,1196.,1028.})for(double Y:{8.,-86.,102.,-180.,196.}) {
                const FVector At(0,Y,Z);
                bool Used=false;
                for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
                    if(FVector::Dist(It->GetActorLocation(),At)<79.) {Used=true;break;}
                if(Used || GetWorld()->OverlapBlockingTestByChannel(At,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeSphere(34)))continue;
                RestartPlayerAtTransform(Player,FTransform(FRotator(-8,0,0),At));
                if(Player->GetPawn())return;
            }
        }
        AActor* Mark=FindPlayerStart(Player);
        if(Mark) {
            // Teammates intentionally ignore ECC_Pawn while walking. Their
            // actual feet still reserve a place at the entrance on join.
            TArray<FVector> Taken;
            for(TActorIterator<ADAOperator> It(GetWorld());It;++It)
                if(!It->Fallen)Taken.Add(It->GetActorLocation());
            FCollisionQueryParams Query;
            for(float Radius:{106.f,173.f,240.f})for(int I=0;I<12;++I) {
                const FVector Origin=Mark->GetActorLocation();
                const FVector At=Origin+FRotator(0,(I*150)%360,0).Vector()*Radius;
                if(Taken.ContainsByPredicate([&](const FVector& Other){
                    return FMath::Abs(Other.Z-At.Z)<180. && FVector::DistSquared2D(Other,At)<FMath::Square(90.);
                }))continue;
                FHitResult Hit;
                if(GetWorld()->OverlapBlockingTestByChannel(At,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(36,91),Query) ||
                    GetWorld()->LineTraceTestByChannel(Origin,At,ECC_Visibility,Query) ||
                    !GetWorld()->LineTraceSingleByChannel(Hit,At,At-FVector(0,0,122),ECC_Visibility,Query) || Hit.Normal.Z<.71)continue;
                RestartPlayerAtTransform(Player,FTransform(Mark->GetActorRotation(),At));
                if(Player->GetPawn())return;
            }
        }
    }
    Super::RestartPlayer(Player);
}
void ADADesk::PreClientTravel(const FString& PendingURL,ETravelType TravelType,bool Seamless) {
    if(InCrew() && !Seamless) {
        Departing=true;
        if(auto* Agent=Cast<ADAOperator>(GetPawn())) {
            // During hard travel the old map can tick while its net driver
            // has already been closed. Never queue more predicted moves.
            Agent->GetCharacterMovement()->StopMovementImmediately();
            Agent->GetCharacterMovement()->SetComponentTickEnabled(false);
            Agent->SetActorTickEnabled(false);
        }
    }
    Super::PreClientTravel(PendingURL,TravelType,Seamless);
}

void ADADesk::PawnLeavingGame() {
    auto* Shift=GetGameInstance<UDANightShift>();
    if(Shift && GetNetMode()==NM_ListenServer && !Shift->Moving && !Shift->Closing && !GetWorld()->bIsTearingDown) {
        if(auto* Lead=FloorDesk();Lead && Lead!=this)
            if(auto* Agent=Cast<ADAOperator>(GetPawn());Agent && !Agent->Fallen && !Lead->Driving())Lead->Spill(this,Agent);
    }
    Super::PawnLeavingGame();
}
void ADAStationMode::Logout(AController* Exiting) {
    auto* Person=Cast<ADADesk>(Exiting);
    auto* Shift=GetGameInstance<UDANightShift>();
    if(Person && Shift && GetNetMode()==NM_ListenServer && !Shift->Moving && !Shift->Closing && !GetWorld()->bIsTearingDown) {
        if(auto* Lead=Person->FloorDesk();Lead && Lead!=Person) {
            // No luggage can be collected from a moving car. Reserve it
            // until the traveller returns or the crew disembarks.
            if(!Lead->Driving())Shift->Checkpoint.Remove(Person->CrewTicket);
            Lead->Announce(TEXT("一名队友离线了。"));
        }
    }
    Super::Logout(Exiting);
}

namespace {
class FStrideMove : public FSavedMove_Character {
public:
    bool Sprint=false;
    virtual void Clear()override {FSavedMove_Character::Clear();Sprint=false;}
    virtual uint8 GetCompressedFlags()const override {return FSavedMove_Character::GetCompressedFlags()|(Sprint?FLAG_Custom_0:0);}
    virtual bool CanCombineWith(const FSavedMovePtr& Other,ACharacter* Agent,float Limit)const override {
        return Sprint==static_cast<const FStrideMove*>(Other.Get())->Sprint && FSavedMove_Character::CanCombineWith(Other,Agent,Limit);
    }
    virtual void SetMoveFor(ACharacter* Agent,float Dt,const FVector& Acc,FNetworkPredictionData_Client_Character& Data)override {
        FSavedMove_Character::SetMoveFor(Agent,Dt,Acc,Data);
        Sprint=CastChecked<UDAStride>(Agent->GetCharacterMovement())->Sprint;
    }
    virtual void PrepMoveFor(ACharacter* Agent)override {
        FSavedMove_Character::PrepMoveFor(Agent);
        auto* Move=CastChecked<UDAStride>(Agent->GetCharacterMovement());
        Move->Sprint=Sprint;
        Move->MaxWalkSpeed=Sprint?537.f:298.f;
    }
};
class FStrideData : public FNetworkPredictionData_Client_Character {
public:
    explicit FStrideData(const UCharacterMovementComponent& Move):FNetworkPredictionData_Client_Character(Move){}
    virtual FSavedMovePtr AllocateNewMove()override {return FSavedMovePtr(new FStrideMove);}
};
}
FNetworkPredictionData_Client* UDAStride::GetPredictionData_Client()const {
    if(!ClientPredictionData)const_cast<UDAStride*>(this)->ClientPredictionData=new FStrideData(*this);
    return ClientPredictionData;
}
void UDAStride::UpdateFromCompressedFlags(uint8 Flags) {
    Super::UpdateFromCompressedFlags(Flags);
    if(GetNetMode()==NM_Standalone)return;
    const auto* Agent=Cast<ADAOperator>(CharacterOwner);
    Sprint=(Flags&FSavedMove_Character::FLAG_Custom_0) && Agent && Agent->Dashing();
    const auto* Reader=Agent?Cast<ADADesk>(Agent->GetController()):nullptr;
    if(Reader && Reader->InBeacon && Reader->CapeHeld()) {
        MaxWalkSpeed=MaxWalkSpeedCrouched=0.f;
        return;
    }
    if(Reader && Reader->InBeacon)MaxWalkSpeedCrouched=158.f;
    if(Reader && Reader->InSummit) {
        if(Reader->ThinAir() && !Reader->Hunted())Sprint=false;
        MaxWalkSpeedCrouched=Reader->Tethered()?85.f:158.f;
        if(Reader->Tethered()){MaxWalkSpeed=85.f;return;}
    }
    MaxWalkSpeed=Sprint?537.f:298.f;
    if(Reader && (Reader->InStrand || Reader->InKarst)) {
        MaxWalkSpeed*=Reader->CoastPace();
        MaxWalkSpeedCrouched=158.f*Reader->CoastPace();
    }
}

// Include the conveyor in the saved walking move. Both server corrections
// and local replays must integrate it once, never once per render tick.
void UDAStride::PhysWalking(float DeltaTime,int32 Iterations) {
    Super::PhysWalking(DeltaTime,Iterations);
    if(!CharacterOwner || !UpdatedComponent || !IsMovingOnGround() ||
       CharacterOwner->GetLocalRole()==ROLE_SimulatedProxy || GetNetMode()==NM_Standalone)return;
    const auto* Reader=Cast<ADADesk>(CharacterOwner->GetController());
    if(!Reader || (!Reader->InOffice && !Reader->InAirport && !Reader->InAerie && !Reader->InStrand) || Reader->Fallen())return;
    const auto* Lead=Reader->HasAuthority()?Reader->FloorDesk():Reader;
    const auto At=UpdatedComponent->GetComponentLocation();
    if(Lead && Reader->InStrand) {
        const double Heel=At.Z-CharacterOwner->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Depth=Lead->Strand.Level()-Heel*.01;
        if(Depth>.52 && !Reader->Bridging()) {
            const bool Cut=FMath::Abs(At.X)<2800. && At.Y>440. && At.Y<1700.;
            const FVector Flow=Cut?FVector(At.X<0.?-1.:1.,-.052,0.):FVector(0,-1.,0.);
            FHitResult Hit;
            SafeMoveUpdatedComponent(Flow*(DeltaTime*274.*FMath::Min(1.,(Depth-.52)*5.)),UpdatedComponent->GetComponentQuat(),true,Hit);
            bForceNextFloorCheck=true;
        }
        return;
    }
    if(Lead && Reader->InAerie) {
        const double Half=CharacterOwner->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const double Wind=Lead->Crossing.Wind({At.X*.01,At.Y*.01,(At.Z-Half)*.01},CharacterOwner->bIsCrouched);
        if(Wind!=0. && !Reader->Bridging()) {
            FHitResult Hit;
            SafeMoveUpdatedComponent(FVector(0,Wind*DeltaTime*100.,0),UpdatedComponent->GetComponentQuat(),true,Hit);
        }
        return;
    }
    if(Lead && Reader->InAirport) {
        const double Half=CharacterOwner->GetCapsuleComponent()->GetScaledCapsuleHalfHeight();
        const int Steps=FMath::Max(1,FMath::CeilToInt(DeltaTime*32.));
        for(int I=0;I<Steps;++I) {
            const auto Here=UpdatedComponent->GetComponentLocation();
            const DAAir::Place Feet{Here.X,Here.Y,Here.Z-Half};
            FVector Delta=FVector::ZeroVector;
            if(const int Lane=DAAir::Escalator(Feet)) {
                Delta.X=Lane*DAAir::Speed*DeltaTime/Steps;
                Delta.Z=DAAir::Deck(Feet.X+9.+Delta.X)-DAAir::Deck(Feet.X+9.);
            } else if(DAAir::OnWalk(Feet))Delta.Y=Lead->Air.Direction*DAAir::CrossSpeed*DeltaTime/Steps;
            else break;
            FHitResult Hit;
            SafeMoveUpdatedComponent(Delta,UpdatedComponent->GetComponentQuat(),true,Hit);
            bForceNextFloorCheck=true;
        }
        return;
    }
    if(Lead && Lead->Lab.Gate>.1 && DAOffice::OnWalk(At.X,At.Y)) {
        FHitResult Hit;
        SafeMoveUpdatedComponent(FVector(-115.*DeltaTime,0,0),UpdatedComponent->GetComponentQuat(),true,Hit);
    }
}

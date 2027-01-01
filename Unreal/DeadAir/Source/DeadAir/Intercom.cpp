#include "DAStation.h"
#include "Components/AudioComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "Engine/Font.h"
#include "CanvasItem.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/PlayerInput.h"
#include "Sound/SoundWaveProcedural.h"
#include "Widgets/Input/SEditableText.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/SOverlay.h"
#include "Kismet/GameplayStatics.h"
#include "Styling/CoreStyle.h"
#include "VoiceModule.h"
#include "Misc/App.h"
#include "Misc/CoreDelegates.h"
THIRD_PARTY_INCLUDES_START
#include "opus.h"
THIRD_PARTY_INCLUDES_END

namespace DAIntercom {
// 40 ms of mono speech per unreliable packet. Discard old audio rather than
// letting delayed speech compete with movement or a reliable interaction.
constexpr int Rate=16000, Samples=640, Bytes=Samples*2, MaxPacket=216;
constexpr int Letters=72, MaxLines=12;
FString Clean(const FString& Text) {
    FString Out;
    bool Space=false;
    for(TCHAR C:Text) {
        if(C<=32 || FChar::IsWhitespace(C)) {Space=!Out.IsEmpty();continue;}
        if((C>=0x7f && C<=0x9f) || (C>=0x200b && C<=0x200f) ||
           (C>=0x202a && C<=0x202e) || (C>=0x2060 && C<=0x206f) || C==0xfeff)continue;
        if(Out.Len()+(Space?2:1)>Letters)break;
        if(Space)Out.AppendChar(' ');
        Out.AppendChar(C);Space=false;
    }
    if(!Out.IsEmpty() && uint32(Out[Out.Len()-1])>=0xd800 && uint32(Out[Out.Len()-1])<=0xdbff)
        Out.LeftChopInline(1);
    return Out;
}
FString Handle(uint8 Id) {
    if(Id==0)return TEXT("笔记");
    return Id==1 ? FString(TEXT("房主")):FString::Printf(TEXT("队友 %d"),Id);
}
struct Letter {FString Text;double At;};
struct Encoder {
    OpusEncoder* Codec=nullptr;
    ~Encoder() {if(Codec)opus_encoder_destroy(Codec);}
    bool Encode(const int16* Frames,TArray<uint8>& Packet) {
        if(!Codec) {
            int Error=0;
            Codec=opus_encoder_create(Rate,1,OPUS_APPLICATION_VOIP,&Error);
            if(!Codec)return false;
            opus_encoder_ctl(Codec,OPUS_SET_BITRATE(20000));
            opus_encoder_ctl(Codec,OPUS_SET_COMPLEXITY(5));
            opus_encoder_ctl(Codec,OPUS_SET_DTX(1));
        }
        Packet.SetNumUninitialized(MaxPacket);
        const int Count=opus_encode(Codec,Frames,Samples,Packet.GetData(),MaxPacket);
        if(Count<=0)return false;
        Packet.SetNum(Count,EAllowShrinking::No);return true;
    }
};
bool SpeechPacket(const TArray<uint8>& Packet) {
    return Packet.Num()>=1 && Packet.Num()<=MaxPacket &&
        opus_packet_get_nb_channels(Packet.GetData())==1 &&
        opus_packet_get_nb_samples(Packet.GetData(),Packet.Num(),Rate)==Samples;
}
struct Feed {
    OpusDecoder* Codec=nullptr;
    TWeakObjectPtr<UAudioComponent> Source;
    TStrongObjectPtr<USoundWaveProcedural> Wave;
    double At=0.;
    uint16 Last=0;
    int Decoded=0;
    ~Feed(){Stop();if(Codec)opus_decoder_destroy(Codec);}
    void Stop() {
        if(Source.IsValid())Source->Stop();
        Source.Reset();Wave.Reset();
    }
    void Read(UWorld* World,uint16 Serial,const TArray<uint8>& Packet) {
        const double Now=FPlatformTime::Seconds();
        if(!SpeechPacket(Packet))return;
        if(!Codec) {
            int Error=0;
            Codec=opus_decoder_create(Rate,1,&Error);
            if(!Codec)return;
        }
        const int16 Step=int16(uint16(Serial-Last));
        const bool Continuous=At>0. && Now-At<.45;
        if(Continuous && Step<=0)return;
        if(!Continuous)opus_decoder_ctl(Codec,OPUS_RESET_STATE);
        int16 Buffer[Samples*2];
        // A single missing frame is concealed by the same decoder. Do not
        // fill a long pause or an intentional release with old samples.
        int Lost=0;
        if(Continuous && Step==2 && opus_decode(Codec,nullptr,0,Buffer,Samples,0)==Samples)Lost=Samples;
        if(opus_decode(Codec,Packet.GetData(),Packet.Num(),Buffer+Lost,Samples,0)!=Samples)return;
        Last=Serial;At=Now;++Decoded;
        if(!World->AllowAudioPlayback())return;
        if(!Wave.IsValid()) {
            Wave.Reset(NewObject<USoundWaveProcedural>());
            Wave->SetSampleRate(Rate);
            Wave->NumChannels=1;
            Wave->Duration=INDEFINITELY_LOOPING_DURATION;
            Wave->SoundGroup=SOUNDGROUP_Voice;
            Wave->bLooping=false;
        }
        if(Wave->GetAvailableAudioByteCount()>Bytes*5)Wave->ResetAudio();
        Wave->QueueAudio(reinterpret_cast<const uint8*>(Buffer),(Samples+Lost)*2);
        if(!Source.IsValid() && Wave->GetAvailableAudioByteCount()>=Bytes*2)
            Source=UGameplayStatics::SpawnSound2D(World,Wave.Get(),1.f,1.f,0.f,nullptr,false,true);
    }
};
}

struct FDAIntercom {
    TArray<DAIntercom::Letter> Log;
    TSharedPtr<SWidget> Overlay;
    FDelegateHandle Deactivate;
    TSharedPtr<IVoiceCapture> Mic;
    TUniquePtr<DAIntercom::Encoder> Uplink;
    TArray<uint8> ReadBuffer,Pending;
    TMap<uint8,TSharedPtr<DAIntercom::Feed>> Feeds;
    uint16 Serial=0;
    float Meter=0.f;
    void CloseMic() {
        if(Deactivate.IsValid()) {
            FCoreDelegates::ApplicationWillDeactivateDelegate.Remove(Deactivate);
            Deactivate.Reset();
        }
        if(Mic)Mic->Stop();
        Mic.Reset();Pending.Reset();ReadBuffer.Reset();Uplink.Reset();Meter=0.f;
    }
    ~FDAIntercom(){CloseMic();}
};

uint8 ADADesk::RadioNumber() {
    if(RadioSeat)return RadioSeat;
    if(IsLocalController())return RadioSeat=1;
    uint32 Busy=0;
    for(auto It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get()))Busy|=1u<<Peer->RadioSeat;
    for(uint8 Seat=2;Seat<=4;++Seat)if(!(Busy&(1u<<Seat)))return RadioSeat=Seat;
    return 0;
}
void ADADesk::ClientLetter_Implementation(uint8 Sender,const FString& Text) {
    if(!Radio)Radio=MakeShared<FDAIntercom>();
    if(Radio->Log.Num()>=DAIntercom::MaxLines)Radio->Log.RemoveAt(0);
    Radio->Log.Add({DAIntercom::Handle(Sender)+TEXT("    ")+Text,FPlatformTime::Seconds()});
}
void ADADesk::ServerLetter_Implementation(const FString& Text) {
    if(!InCrew() || !Briefed || Text.Len()>DAIntercom::Letters)return;
    const double Now=FPlatformTime::Seconds();
    const FString Clean=DAIntercom::Clean(Text);
    const uint8 Seat=RadioNumber();
    if(!Seat || Clean.IsEmpty())return;
    if(Now<NextLetter){ClientInfo(TEXT("发得太快，稍等一下。"),1.3f);return;}
    NextLetter=Now+.45;
    for(auto It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer->Briefed)Peer->ClientLetter(Seat,Clean);
}
void ADADesk::SendLetter(const FString& Text) {
    FString Clean=DAIntercom::Clean(Text);
    if(Clean.IsEmpty())return;
    if(InCrew())ServerLetter(Clean);
    else ClientLetter_Implementation(0,Clean);
}
void ADADesk::OpenLetter() {
    auto* View=GetWorld()->GetGameViewport();
    if(!View || Writing || !FSlateApplication::IsInitialized())return;
    RadioStop();
    if(!Radio)Radio=MakeShared<FDAIntercom>();
    Writing=true;
    if(PlayerInput)PlayerInput->FlushPressedKeys();
    const auto Weak=TWeakObjectPtr<ADADesk>(this);
    const float K=FMath::Clamp(View->Viewport?View->Viewport->GetSizeXY().Y/900.f:1.f,.75f,2.5f);
    TSharedPtr<SEditableText> Edit;
    auto Target=MakeShared<TWeakPtr<SEditableText>>();
    Radio->Overlay=SNew(SOverlay)
        +SOverlay::Slot().HAlign(HAlign_Left).VAlign(VAlign_Bottom).Padding(46*K,0,0,175*K)
        [
            SNew(SBox).WidthOverride(432*K)
            [
                SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush"))
                .BorderBackgroundColor(FLinearColor(.012f,.017f,.013f,.66f)).Padding(FMargin(9*K,5*K))
                [
                    SAssignNew(Edit,SEditableText)
                    .Font(FSlateFontInfo(GEngine->GetMediumFont(),FMath::RoundToInt(16*K),TEXT("Regular")))
                    .ColorAndOpacity(FLinearColor(.95,.88,.73))
                    .HintText(FText::FromString(InCrew()?TEXT("发给队友    回车发送    Esc 取消"):TEXT("记在本机    回车确认    Esc 取消")))
                    .OnTextChanged_Lambda([Target](const FText& Text) {
                        const auto& Raw=Text.ToString();
                        if(Raw.Len()<=DAIntercom::Letters)return;
                        if(auto Entry=Target->Pin()) {
                            int Len=DAIntercom::Letters;
                            const auto Tail=uint32(Raw[Len-1]);
                            if(Tail>=0xd800 && Tail<=0xdbff)--Len;
                            Entry->SetText(FText::FromString(Raw.Left(Len)));
                        }
                    })
                    .OnKeyDownHandler_Lambda([Weak](const FGeometry&,const FKeyEvent& Key){
                        if(Weak.IsValid() && Key.GetKey()==EKeys::Escape) {
                            Weak->FinishLetter({});return FReply::Handled();
                        }
                        return FReply::Unhandled();
                    })
                    .OnTextCommitted_Lambda([Weak](const FText& Text,ETextCommit::Type Kind){
                        if(Weak.IsValid() && Weak->Writing)
                            Weak->FinishLetter(Kind==ETextCommit::OnEnter?Text.ToString():FString());
                    })
                ]
            ]
        ];
    *Target=Edit;
    View->AddViewportWidgetContent(Radio->Overlay.ToSharedRef(),30);
    FInputModeUIOnly Mode;
    Mode.SetWidgetToFocus(Edit).SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
    SetInputMode(Mode);
}
void ADADesk::FinishLetter(const FString& Text,bool Restore) {
    if(!Writing)return;
    Writing=false;FinishWritingFrame=GFrameCounter;
    if(Radio && Radio->Overlay) {
        if(auto* V=GetWorld()->GetGameViewport())V->RemoveViewportWidgetContent(Radio->Overlay.ToSharedRef());
        Radio->Overlay.Reset();
    }
    if(Restore) {
        if(PlayerInput)PlayerInput->FlushPressedKeys();
        SetInputMode(FInputModeGameOnly().SetConsumeCaptureMouseDown(false));
        SendLetter(Text);
    }
}

void ADADesk::ServerSpeech_Implementation(uint16 Serial,const TArray<uint8>& Packet) {
    if(!Briefed || !InCrew() || !DAIntercom::SpeechPacket(Packet))return;
    const double Now=FPlatformTime::Seconds();
    VoiceBudget=FMath::Min(8.,VoiceBudget+FMath::Max(0.,Now-VoiceAt)*27.);
    VoiceAt=Now;
    if(VoiceBudget<1.)return;
    VoiceBudget-=1.;
    const uint8 Seat=RadioNumber();
    if(!Seat)return;
    for(auto It=GetWorld()->GetPlayerControllerIterator();It;++It)
        if(auto* Peer=Cast<ADADesk>(It->Get());Peer && Peer!=this && Peer->Briefed)
            Peer->ClientSpeech(Seat,Serial,Packet);
}
void ADADesk::ClientSpeech_Implementation(uint8 Sender,uint16 Serial,const TArray<uint8>& Packet) {
    if(RadioMode==2 || Sender<1 || Sender>4)return;
    if(!Radio)Radio=MakeShared<FDAIntercom>();
    auto& Feed=Radio->Feeds.FindOrAdd(Sender);
    if(!Feed)Feed=MakeShared<DAIntercom::Feed>();
    Feed->Read(GetWorld(),Serial,Packet);
}
void ADADesk::RadioStop(bool End) {
    VoicePressed=false;
    if(Writing)FinishLetter({},false);
    if(!Radio)return;
    Radio->CloseMic();
    if(End || RadioMode==2)Radio->Feeds.Reset();
    if(End)Radio.Reset();
}
void ADADesk::PressTalk() {
    if(RadioMode==2){Say(TEXT("语音已关，可在按键设置中开启。"),2.f);return;}
    if(VoicePressed){if(RadioMode==1)RadioStop();return;}
    if(!FApp::HasFocus() || !IsLocalController() || Writing || Screen!=Page::Play)return;
    if(!Radio)Radio=MakeShared<FDAIntercom>();
    // Never open an input device when joining, on remote speech or in an automated run.
#if WITH_EDITOR
    if(NoSave || FParse::Param(FCommandLine::Get(),TEXT("DACrewProbe")))return;
#endif
    auto& Module=FVoiceModule::Get();
    if(Module.IsVoiceEnabled())Radio->Mic=Module.CreateVoiceCapture(FString(),DAIntercom::Rate,1);
    if(!Radio->Mic || !Radio->Mic->Start()) {
        RadioStop();Say(TEXT("没有接通麦克风。检查默认录音设备和麦克风权限。"),3.4f);return;
    }
    VoicePressed=true;
    Radio->Deactivate=FCoreDelegates::ApplicationWillDeactivateDelegate.AddWeakLambda(this,[this](){
        RadioStop();
    });
    if(InCrew())Radio->Uplink=MakeUnique<DAIntercom::Encoder>();
}
void ADADesk::RadioTick() {
    if(!Radio)return;
    const double Now=FPlatformTime::Seconds();
    for(auto& It:Radio->Feeds)
        if(Now-It.Value->At>.65 && It.Value->Wave.IsValid())It.Value->Stop();
    if(Writing && !FApp::HasFocus())FinishLetter({});
    if(!VoicePressed)return;
    if(!FApp::HasFocus() || Screen!=Page::Play || Writing || RadioMode==2 ||
       (RadioMode==0 && !Held(TEXT("Transmit"))) || !Radio->Mic) {
        RadioStop();return;
    }
    using namespace DAIntercom;
    uint32 Ready=0,Got=0;
    const auto State=Radio->Mic->GetCaptureState(Ready);
    Radio->Meter*=.83f;
    if(State==EVoiceCaptureState::NoData || (State==EVoiceCaptureState::Ok && !Ready))return;
    if(State!=EVoiceCaptureState::Ok || Ready>uint32(Rate*4)) {
        RadioStop();Say(TEXT("麦克风连接中断。"),2.f);return;
    }
    // Leave enough headroom for the audio callback between the size query and the copy.
    Radio->ReadBuffer.SetNumUninitialized(Rate*4);
    const auto Read=Radio->Mic->GetVoiceData(Radio->ReadBuffer.GetData(),Radio->ReadBuffer.Num(),Got);
    if(Read!=EVoiceCaptureState::Ok || Got>uint32(Radio->ReadBuffer.Num()) || Got<2)return;
    const int Count=int(Got)&~1;
    Radio->Pending.Append(Radio->ReadBuffer.GetData(),Count);
    const int Available=Radio->Pending.Num();
    const int Complete=Available/Bytes;
    for(int I=FMath::Max(0,Complete-5);I<Complete;++I) {
        const int16* Data=reinterpret_cast<const int16*>(Radio->Pending.GetData()+I*Bytes);
        int Peak=0;
        for(int J=0;J<Samples;++J)Peak=FMath::Max(Peak,FMath::Abs(int(Data[J])));
        Radio->Meter=FMath::Max(Radio->Meter,FMath::Min(1.f,Peak/14700.f));
        if(!Radio->Uplink || !InCrew())continue;
        TArray<uint8> Packet;
        if(!Radio->Uplink->Encode(Data,Packet)) {
            RadioStop();Say(TEXT("语音编码器不可用。"),2.f);return;
        }
        if(Packet.Num()>2)ServerSpeech(++Radio->Serial,Packet);
    }
    if(Complete)Radio->Pending.RemoveAt(0,Complete*Bytes,EAllowShrinking::No);
}
void ADADesk::RadioPaint(UCanvas* Surface) {
    if(!Radio)return;
    const double Now=FPlatformTime::Seconds();
    const float K=FMath::Clamp(Surface->SizeY/900.f,.75f,2.5f);
#if WITH_EDITOR
    // Keep the sample visible while the still renderer warms up. Live chat
    // uses wall clock time even if the player changes frame rate.
    static const bool KeepForStill=FParse::Param(FCommandLine::Get(),TEXT("RenderOffscreen")) &&
        FCString::Strifind(FCommandLine::Get(),TEXT("-DAStill=Messages"));
#else
    constexpr bool KeepForStill=false;
#endif
    const float X=46.f*K;
    const FSlateFontInfo Font(GEngine->GetMediumFont(),FMath::Max(11,FMath::RoundToInt(15*K)),TEXT("Regular"));
    auto Draw=[&](const FString& Caption,float XPos,float YPos,FLinearColor Ink) {
        FCanvasTextItem Item(FVector2D(XPos,YPos),FText::FromString(Caption),Font,Ink);
        Item.EnableShadow(FLinearColor(0.f,0.f,0.f,.86f*Ink.A),FVector2D(1,1));
        Surface->DrawItem(Item);
    };
    float Y=Surface->SizeY-(Writing?242.f:225.f)*K;
    int Rows=Writing ? 9:4;
    for(int I=Radio->Log.Num()-1;I>=0 && Rows>0;--I) {
        const auto& L=Radio->Log[I];
        const float A=(Writing || KeepForStill)?1.f:FMath::Clamp(float((8.-Now+L.At)/1.5),0.f,1.f);
        if(A<=0.f)break;
        TArray<FString> Parts;
        FString Part;
        int Width=0;
        for(TCHAR C:L.Text) {
            if(Width>=48 && !(uint32(C)>=0xdc00 && uint32(C)<=0xdfff)) {
                Parts.Add(Part);Part=TEXT("    ");Width=4;
            }
            Part.AppendChar(C);Width+=uint32(C)<128?1:2;
        }
        Parts.Add(Part);
        if(Parts.Num()>Rows)break;
        for(int J=Parts.Num()-1;J>=0;--J) {
            Draw(Parts[J],X,Y,FLinearColor(.93f,.88f,.75f,.97f*A));
            Y-=22*K;--Rows;
        }
    }
    float YMic=78*K;
    if(VoicePressed) {
        FString Text=InCrew()?(RadioMode==1?TEXT("麦克风常开"):TEXT("正在说话")):TEXT("本机试麦");
        for(int I=0;I<8;++I)Text+=I<Radio->Meter*8.f?TEXT(" |"):TEXT(" ·");
        Draw(Text,X,YMic,FLinearColor(.63f,.95f,.83f));YMic+=23*K;
    }
    for(auto& It:Radio->Feeds)
        if(Now-It.Value->At<.36) {
            Draw(DAIntercom::Handle(It.Key)+TEXT("    通话中"),X,YMic,FLinearColor(.73f,.85f,.82f));
            YMic+=23*K;
        }
}
#if WITH_EDITOR
#include "Misc/FileHelper.h"
#include "IntercomCheck.inl"
#endif

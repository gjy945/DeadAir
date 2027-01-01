// Private profiles only. Use a recorded latch as the codec fixture and never
// request a microphone in unattended runs.
void ADADesk::TestIntercom() {
    auto Require=[](bool Ok,const TCHAR* Step) {
        if(Ok)return true;
        UE_LOG(LogTemp,Error,TEXT("DeskCheck failed radio %s"),Step);
        FPlatformMisc::RequestExitWithStatus(false,1);
        return false;
    };
    if(!Require(!Radio && !VoicePressed && !Writing,TEXT("quiet start")))return;
    if(!Require(DAIntercom::Clean(TEXT("  台阶\t在\n\u202e左边  "))==TEXT("台阶 在 左边") &&
                DAIntercom::Clean(FString::ChrN(90,'a')).Len()==72,TEXT("plain text")))return;
    Press(Binding(TEXT("Message")));
    if(!Require(Writing && Radio && Radio->Overlay && !Held(TEXT("Forward")),TEXT("edit focus")))return;
    Press(Binding(TEXT("Pack")));
    if(!Require(Screen==Page::Play && Writing && !VoicePressed,TEXT("no pack")))return;
    FinishLetter(TEXT("  阀门关了。 "));
    if(!Require(!Writing && Radio->Log.Num()==1 && Radio->Log[0].Text.EndsWith(TEXT("阀门关了。")),TEXT("local note")))return;
    for(int I=0;I<30;++I)SendLetter(FString::FromInt(I));
    if(!Require(Radio->Log.Num()==DAIntercom::MaxLines && Radio->Log.Last().Text.EndsWith(TEXT("29")),TEXT("bounded list")))return;
    OpenLetter();FinishLetter({});
    if(!Require(Radio->Log.Last().Text.EndsWith(TEXT("29")) && !Radio->Mic,TEXT("escape")))return;
    VoicePressed=true;RadioMode=0;RadioTick();
    if(!Require(!VoicePressed,TEXT("release")))return;
    RadioMode=1;VoicePressed=true;PressTalk();
    if(!Require(!VoicePressed,TEXT("toggle")))return;
    VoicePressed=true;Show(Page::Title);
    if(!Require(!VoicePressed && !Writing,TEXT("menu stop")))return;
    Show(Page::Play);RadioStop(true);
    FinishWritingFrame=~uint64(0);
    UE_LOG(LogTemp,Display,TEXT("DeskCheck local notes, focus, release and radio gate PASS"));
}

void ADADesk::ProbeIntercom(bool Guest) {
    using namespace DAIntercom;
    auto Fail=[](const TCHAR* Step) {
        UE_LOG(LogTemp,Error,TEXT("CrewCheck failed radio %s"),Step);
        FPlatformMisc::RequestExitWithStatus(false,1);
    };
    static TArray<uint8> Pcm;
    static double SentAt=0.;
    static int Frames=0;
    static Encoder Unit;
    const double Now=FPlatformTime::Seconds();
    if(ProbePhase==2) {
        FString File;
        if(!FParse::Value(FCommandLine::Get(),TEXT("DACrewClip="),File) ||
           !FFileHelper::LoadFileToArray(Pcm,*File) || Pcm.Num()!=Bytes*8)return Fail(TEXT("fixture"));
        SendLetter(Guest?TEXT("  货梯\n到了。"):TEXT("在灯下等。"));
        ProbePhase=3;ProbeAt=Now;return;
    }
    if(ProbePhase==3 && Now-ProbeAt>.5 && Now-SentAt>.052 && Frames<16) {
        TArray<uint8> Packet;
        if(!Unit.Encode(reinterpret_cast<const int16*>(Pcm.GetData())+Samples*(Frames%8),Packet) ||
           !SpeechPacket(Packet))return Fail(TEXT("encode"));
        if(Frames==0) {
            Feed Trial;
            Trial.Read(GetWorld(),65535,Packet);Trial.Read(GetWorld(),0,Packet);
            Trial.Read(GetWorld(),0,Packet);Trial.Read(GetWorld(),65534,Packet);
            Trial.Read(GetWorld(),2,Packet);
            if(Trial.Decoded!=3 || SpeechPacket({}))return Fail(TEXT("sequence"));
            RadioMode=2;RadioStop();
            ClientSpeech_Implementation(4,1,Packet);
            if(Radio && Radio->Feeds.Num())return Fail(TEXT("muted stream"));
            RadioMode=0;
        }
        ServerSpeech(++Frames,Packet);
        SentAt=Now;
    }
    if(ProbePhase!=3 || Frames<16 || !Radio || Now-SentAt<.5)return;
    const auto* Other=Radio->Feeds.Find(Guest?1:2);
    if(!Other || (*Other)->Decoded<10 || Radio->Log.Num()<2)return;
    if(Radio->Feeds.Num()!=1 || Radio->Log.Num()!=2 || Radio->Mic || VoicePressed)return Fail(TEXT("loopback"));
    if(!Radio->Log.ContainsByPredicate([](const Letter& L){return L.Text==TEXT("队友 2    货梯 到了。");}) ||
       !Radio->Log.ContainsByPredicate([](const Letter& L){return L.Text==TEXT("房主    在灯下等。");}))return Fail(TEXT("sender"));
    UE_LOG(LogTemp,Display,TEXT("CrewCheck two letters PASS"));
    UE_LOG(LogTemp,Display,TEXT("CrewCheck duplex codec PASS received=%d/16, 16 kHz, 40 ms"),(*Other)->Decoded);
    UE_LOG(LogTemp,Display,TEXT("CrewCheck mute and order PASS"));
    ProbePhase=4;
}

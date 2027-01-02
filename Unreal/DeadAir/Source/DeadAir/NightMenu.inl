#include "DeskLayout.h"

void ADADesk::ReadDesk(const FString& Map) {
    ChapterIndex=DATape::Find(Map);
#if WITH_EDITOR
    FString Shot;
    NoSave=FParse::Param(FCommandLine::Get(),TEXT("DAStationCheck")) ||
        FParse::Param(FCommandLine::Get(),TEXT("DATransferCheck")) ||
        FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
    const bool Verify=FParse::Param(FCommandLine::Get(),TEXT("DAArrivalCheck"));
    if (Verify || FParse::Param(FCommandLine::Get(),TEXT("DADeskCheck"))) {
        SlotPrefix=FString::Printf(TEXT("DeskCheck-%u-"),FPlatformProcess::GetCurrentProcessId());
        if (Verify && DATape::PrivateProfile())NoSave=false;
    }
#endif
    GConfig->GetFloat(Section,TEXT("Sensitivity"),LookSpeed,GGameUserSettingsIni);
    LookSpeed=FMath::IsFinite(LookSpeed)?FMath::Clamp(LookSpeed,.2f,3.f):1.f;
    GConfig->GetBool(Section,TEXT("ReverseY"),ReverseY,GGameUserSettingsIni);
    GConfig->GetInt(Section,TEXT("RadioMode"),RadioMode,GGameUserSettingsIni);
    if(RadioMode<0 || RadioMode>2)RadioMode=0;
    const AGameModeBase* Mode=GetWorld()->GetAuthGameMode();
    LibraryRoot=SlotPrefix;
    const auto* Shift=GetGameInstance<UDANightShift>();
    if(Shift && Shift->Campaign.Active() && HasAuthority() && ChapterIndex>=0) {
        SlotPrefix=Shift->Campaign.Prefix;
        Difficulty=Shift->Campaign.Difficulty;
    }
    if(InCrew()) {
        if(!HasAuthority() || !IsLocalController() || !Shift || !Shift->Campaign.Active() || NoSave || ChapterIndex<0)return;
        Story=true;
        Arrivals=DATape::Read(SlotPrefix);
        uint8 Bits=0;
        if(Satchel.Find(DABag::Lamp)>=0)Bits=DATape::Torch | (RoomLamp?DATape::Lit:0) |
            (Satchel.Held()==DABag::Lamp?0:DATape::Stowed);
        if(ChapterIndex==DATape::Count-1)Bits|=Shift->MasterTrack<0?DATape::Left:DATape::Right;
        if(Arrivals.Reach(ChapterIndex,Bits,Satchel))WriteDesk();
        return;
    }
    if (Mode && ChapterIndex>0)Satchel=DATape::ArrivalBag(ChapterIndex,Mode->OptionsString);
    if (NoSave || ChapterIndex<0) return;
    Story=Mode && UGameplayStatics::HasOption(Mode->OptionsString,TEXT("OnTape"));
    if (!Story && ChapterIndex!=0) return;
    Arrivals=DATape::Read(SlotPrefix);
    if (Story && Arrivals.Reach(ChapterIndex,DATape::Incoming(Mode->OptionsString),Satchel))WriteDesk();
}

void ADADesk::WriteDesk() {
    if (NoSave) return;
    RecordingError=!DATape::Write(SlotPrefix,Arrivals);
    if (RecordingError) UE_LOG(LogTemp,Warning,TEXT("Failed to verify arrival %d"),ChapterIndex);
}

void ADADesk::LoadReel(int32 Index) {
    if (!Arrivals.Known(Index))return;
    SetPause(false);
    const FString Path=TEXT("/Game/Generated/")+DATape::Code(Index);
    UGameplayStatics::OpenLevel(this,FName(*Path),true,DATape::Travel(Arrivals.Entry[Index])+TEXT("?")+DATape::PackOption(Arrivals.Loadouts[Index])+TEXT("?Retry"));
}

void ADADesk::Show(Page Next) {
    // A crew can finish the chapter while someone is comparing settings.
    if(Next!=Page::NewFile)CloseName();
    if(Screen==Page::Options && Next!=Page::Options)Picture.Close(false);
    if(Screen!=Page::Options && Next==Page::Options)Picture.Open();
    if(Next!=Page::Play)RadioStop();
    if(PlayMeter && Next!=Page::Play)PlayMeter->Cut(Next==Page::End?TEXT("ending"):TEXT("menu"));
    Capturing=false;
    FirstRow=Row=0;
    if (Next==Page::End)AtEnd=true;
    if (Next==Page::Play) {
        if (NightLens.IsValid()) {
            SetViewTarget(GetPawn());
            NightLens->Destroy();
            NightLens.Reset();
        }
        Started=true;
    }
    Screen=Next;
    Feedback.Reset();
    bShowMouseCursor=Next!=Page::Play && !NoSave;
    if (bShowMouseCursor) {
        FInputModeGameAndUI Input;
        Input.SetLockMouseToViewportBehavior(EMouseLockMode::DoNotLock);
        Input.SetHideCursorDuringCapture(false);
        SetInputMode(Input);
    } else SetInputMode(FInputModeGameOnly().SetConsumeCaptureMouseDown(false));
    if(!InCrew())SetPause(Started && Next!=Page::Play);
    if(Next==Page::Room) {
        Editing=AutoRoom=false;
        RoomAddress.Reset();
        if(auto* Shift=GetGameInstance<UDANightShift>())RoomAddress=Shift->LastAddress;
        ReadRoomLink(DARoomLink::Active(),false);
    }
    float X,Y;
    LastPointer=GetMousePosition(X,Y)?FVector2D(X,Y):FVector2D(-1,-1);
    if (Next==Page::Reels)SelectRow(Arrivals.Reached-1);
}

// Work the desk immediately. This tape has no puzzle state and no mandatory
// detour. Listening to it can draw the patrol to a place the player just left.
void ADADesk::PlayNote(AActor* Deck) {
    const float Now=GetWorld()->GetTimeSeconds();
    if (Now<TapeReady)return;
    TapeReady=Now+4.f;
    FVector At=Deck->GetActorLocation();
    if (Rewind)UGameplayStatics::PlaySoundAtLocation(this,Rewind,At,.87f);
    if (Hunter) {At.Z=0;Hunter->Hear(At,3300);}
    if (Line.Open)Say(TEXT("“那道缝以前没这么宽。能挤过去了。”"));
    else if (Line.Patched)Say(TEXT("“最后那声在墙里。把墙纸撕开看看。”"));
    else if (Line.Heard && Line.Quiet)Say(TEXT("“分机跟灯走一路电。用完记得合闸。”"));
    else if (Line.Heard)Say(Line.East?TEXT("“响了两声。双灯底下那部。”"):TEXT("“只响一声。去单灯底下接。”"));
    else if (Line.Answered)Say(Line.Quiet?TEXT("“灯一灭，就能听清大盘带了。”"):TEXT("“那排灯太响。先把墙上的闸拉了。”"));
    else Say(TEXT("“电话一响就接。别让它替你接。”"));
}

bool ADADesk::CanCheckUpdates() const {
    return !UpdateEntry.IsEmpty() && Screen==Page::Title && !Started && !InCrew() && !Departing;
}

void ADADesk::OpenUpdateWindow() {
    if (!CanCheckUpdates())return;
    if (!UpdateWindow.IsValid()) {
        const FString Folder=FPaths::GetPath(UpdateEntry);
        UpdateWindow=FPlatformProcess::CreateProc(*UpdateEntry,TEXT("--da-menu"),true,false,false,
            nullptr,0,*Folder,nullptr);
    }
    Feedback=UpdateWindow.IsValid()?TEXT("更新窗口已打开。按 Alt + Tab 可以切换。"):
        TEXT("没能打开更新窗口。请检查游戏文件夹里的「检查更新.exe」。");
}

bool ADADesk::PollUpdateWindow() {
    int32 Result=0;
    if (!FPlatformProcess::GetProcReturnCode(UpdateWindow,&Result))return false;
    FPlatformProcess::CloseProc(UpdateWindow);
    // A player who moved on to a chapter or a room must never be kicked out.
    if (!CanCheckUpdates())return false;
    Feedback.Reset();
    if (Result!=42)return false; // See readyToRestart in the Windows launcher.
    UKismetSystemLibrary::QuitGame(this,this,EQuitPreference::Quit,false);
    return true;
}

TArray<FString> ADADesk::Lines() const {
    if(Screen==Page::Library) {
        TArray<FString> Rows{TEXT("新建存档")};
        for(const auto& File:Files)Rows.Add(File.Name);
        Rows.Add(TEXT("返回"));
        return Rows;
    }
    if(Screen==Page::NewFile)return {TEXT("存档名称"),TEXT("难度"),HostFile?TEXT("创建并开房"):TEXT("创建并开始"),TEXT("返回")};
    if(Screen==Page::File)return {HostFile?TEXT("从这里开房"):TEXT("继续游戏"),TEXT("章节回放"),TEXT("删除存档"),TEXT("返回")};
    if(Screen==Page::DeleteFile)return {TEXT("取消"),TEXT("确认删除")};
    if (Screen==Page::Room)return {TEXT("创建房间"),FString(TEXT("地址    "))+(RoomAddress.IsEmpty()&&!Editing?TEXT("房主的 IPv4"):RoomAddress)+(Editing?TEXT("▏"):TEXT("")),TEXT("加入房间"),TEXT("返回")};
    if (Screen==Page::End)return {TEXT("回到主菜单"),TEXT("退出游戏")};
    if (Screen==Page::Leave)return {TEXT("继续游戏"),TEXT("回到主菜单")};
    if (Screen==Page::Quit)return {TEXT("取消"),TEXT("退出游戏")};
    TArray<FString> Menu;
    if (Screen==Page::Title) {
        Menu.Add(Started?TEXT("继续游戏"):TEXT("开始游戏"));
        if(!Started)Menu.Add(TEXT("局域网联机"));
        Menu.Add(TEXT("画面设置"));
        Menu.Add(TEXT("操作设置"));
        if(CanCheckUpdates())Menu.Add(TEXT("检查更新"));
        if(Started)Menu.Add(InCrew() ? (HasAuthority()?TEXT("解散房间"):TEXT("离开房间")):TEXT("回到主菜单"));
        Menu.Add(TEXT("退出游戏"));
        return Menu;
    }
    if (Screen==Page::Reels) {
        for(int I=0;I<Arrivals.Reached;++I)
            Menu.Add(FString::Printf(TEXT("%02d      "),I+1)+DATape::Caption(I));
    } else if (Screen==Page::Controls) {
        for (int I=0;I<Names.Num();++I)
            Menu.Add(Names[I]+TEXT("\t")+(Capturing && I==Row?FString(TEXT("请按新键")):KeyCaption(Keys[I])));
        Menu.Add(FString::Printf(TEXT("鼠标灵敏度\t%.0f%%"),LookSpeed*100.f));
        Menu.Add(ReverseY?TEXT("反转鼠标纵轴\t开"):TEXT("反转鼠标纵轴\t关"));
        Menu.Add(FString(TEXT("队内语音\t"))+(RadioMode==0?TEXT("按住说话"):RadioMode==1?TEXT("按键开关"):TEXT("关闭收发")));
        Menu.Add(TEXT("恢复默认操作"));
    } else if (Screen==Page::Options)return Picture.Rows();
    Menu.Add(TEXT("返回"));
    return Menu;
}

void ADADesk::SelectRow(int32 Index) {
    const int32 Total=Lines().Num(),Visible=FDeskLayout::Capacity(Screen);
    Row=FMath::Clamp(Index,0,Total-1);
    FirstRow=FMath::Clamp(FirstRow,FMath::Max(0,Row-Visible+1),FMath::Min(Row,FMath::Max(0,Total-Visible)));
}

bool ADADesk::PointMenu(float X,float Y,float Width,float Height,bool Click) {
    if ((InRoom() && Editing && !Click) || NameOverlay)return false;
    if (Capturing || Screen==Page::Play || Width<=0 || Height<=0)return false;
    if (Screen==Page::Options && IsInputKeyDown(EKeys::SpaceBar))return false;
    const FVector2D Point(X,Y);
    if (!Click && LastPointer.Equals(Point,.5))return false;
    LastPointer=Point;
    const int32 Count=Lines().Num();
    const FDeskLayout Layout(Screen,Width,Height,Count);
    const int32 Hit=Layout.Hit(X,Y,FirstRow,Count);
    if (Hit==INDEX_NONE)return false;
    SelectRow(Hit);
    if (Click)ActivateRow(X<Layout.Split && X>Layout.Split-111*Layout.Scale?-1:1);
    return true;
}

void ADADesk::MenuBack() {
    if(Screen==Page::DeleteFile) {Show(Page::File);SelectRow(2);return;}
    if(Screen==Page::Reels && Files.IsValidIndex(FileRow)) {Show(Page::File);SelectRow(1);return;}
    if(Screen==Page::NewFile || Screen==Page::File) {
        const int32 Focus=Screen==Page::NewFile?0:FileRow+1;
        Show(Page::Library);SelectRow(Focus);return;
    }
    if(Screen==Page::Library) {
        Arrivals={};
        Show(HostFile?Page::Room:Page::Title);
        SelectRow(0);
        return;
    }
    if(InRoom())if(auto* Shift=GetGameInstance<UDANightShift>())Shift->Message.Reset();
    if (Screen==Page::Title) {
        if(Started)Show(Page::Play);
    } else if (Screen!=Page::End) {
        Show(AtEnd?Page::End:Page::Title);
        SelectRow(ParentRow);
    }
}

void ADADesk::ConfirmPicture() {
    Picture.Close(true);
    MenuBack();
}

void ADADesk::ActivateRow(int32 Step) {
    if(FileAction(Step))return;
    const int32 Last=Lines().Num()-1;
    if(InRoom()) {
        if(Row==Last)MenuBack();
        else if(Row==1) {Editing=true;Feedback.Reset();}
        else CallRoom();
        return;
    }
    if (Screen==Page::Title || Screen==Page::End) {
        ParentRow=Row;
        if (Row==Last)Show(Page::Quit);
        else if (Screen==Page::End) {
            if(InCrew())HangUp();else FrontDoor();
        } else if(Row==0) {
            if(Started)Show(Page::Play);else BrowseFiles(false);
        } else if(!Started && Row==1)Show(Page::Room);
        else if(Started && Row==Last-1)Show(Page::Leave);
        else if(Row==Last-1 && CanCheckUpdates())OpenUpdateWindow();
        else Show(Row==(Started?1:2)?Page::Options:Page::Controls);
        return;
    }
    if (Screen==Page::Quit) {
        if (Row==0)MenuBack();
        else UKismetSystemLibrary::QuitGame(this,this,EQuitPreference::Quit,false);
    } else if (Screen==Page::Leave) {
        if (Row==0)Show(Page::Play);
        else if(InCrew())HangUp();
        else FrontDoor();
    } else if (Screen==Page::Options) {
        if(Row==Last)ConfirmPicture();
        else Picture.Change(Row,Step);
    } else if (Row==Last)MenuBack();
    else if (Screen==Page::Reels && Files.IsValidIndex(FileRow))OpenFile(Files[FileRow],Row);
    else if (Screen==Page::Controls) {
        if (Row<Keys.Num()) {Capturing=true;Feedback.Reset();return;}
        if (Row==Keys.Num())LookSpeed=FMath::Clamp(LookSpeed+.1f*Step,.2f,3.f);
        else if (Row==Keys.Num()+1)ReverseY=!ReverseY;
        else if (Row==Keys.Num()+2) {RadioMode=(RadioMode+Step+3)%3;RadioStop();}
        else {
            for (int I=0;I<Keys.Num();++I)Assign(I,Defaults()[I].Key);
            LookSpeed=1.f;
            ReverseY=false;RadioMode=0;RadioStop();
        }
        GConfig->SetFloat(Section,TEXT("Sensitivity"),LookSpeed,GGameUserSettingsIni);
        GConfig->SetBool(Section,TEXT("ReverseY"),ReverseY,GGameUserSettingsIni);
        GConfig->SetInt(Section,TEXT("RadioMode"),RadioMode,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
    }
}

void ADADesk::MenuKey(FKey Key) {
    if(PhoneKey(Key))return;
    if(Screen==Page::Options) {
        if(IsInputKeyDown(EKeys::SpaceBar) && Key!=EKeys::Escape)return;
        if(Key==EKeys::F) {ConfirmPicture();return;}
    }
    if (Capturing) {
        if (Key!=EKeys::Escape) {
            if (Key.IsGamepadKey() || Key.IsAxis1D() || !Key.IsValid())return;
            if ((Row<6 || Actions[Row]==TEXT("Transmit")) && (Key==EKeys::MouseScrollUp || Key==EKeys::MouseScrollDown)) {
                Feedback=TEXT("这个动作需要按住，请用键盘或鼠标按钮。");
                return;
            }
            const int Existing=Keys.IndexOfByKey(Key);
            if (Existing!=INDEX_NONE && Existing!=Row) {
                Feedback=TEXT("这个键已用于「")+Names[Existing]+TEXT("」，请换一个键。");
                return;
            }
            Assign(Row,Key);
            GConfig->Flush(false,GGameUserSettingsIni);
        }
        Capturing=false;
        Feedback.Reset();
        return;
    }
    if (Key==EKeys::LeftMouseButton) {
        float X,Y;
        int32 W,H;
        GetViewportSize(W,H);
        if (GetMousePosition(X,Y))PointMenu(X,Y,W,H,true);
        return;
    }
    if (Key==EKeys::Escape || Key==EKeys::RightMouseButton){MenuBack();return;}
    const int Count=Lines().Num(),PageSize=FDeskLayout::Capacity(Screen);
    if (Key==EKeys::Down)SelectRow((Row+1)%Count);
    else if (Key==EKeys::Up)SelectRow((Row+Count-1)%Count);
    else if (Key==EKeys::MouseScrollDown)SelectRow(Row+1);
    else if (Key==EKeys::MouseScrollUp)SelectRow(Row-1);
    else if (Key==EKeys::PageDown)SelectRow(Row+PageSize);
    else if (Key==EKeys::PageUp)SelectRow(Row-PageSize);
    else if (Key==EKeys::Home)SelectRow(0);
    else if (Key==EKeys::End)SelectRow(Count-1);
    else if (Key==EKeys::Enter)ActivateRow(1);
    else if (Key==EKeys::Left || Key==EKeys::Right) {
        const int Step=Key==EKeys::Right?1:-1;
        if (Screen==Page::Reels)SelectRow(Row+PageSize*Step);
        if ((Screen==Page::NewFile && Row==1) || (Screen==Page::Options && Row<Count-1) ||
            (Screen==Page::Controls && (Row>=Keys.Num() && Row<=Keys.Num()+2)))ActivateRow(Step);
    }
}
#if WITH_EDITOR
#include "DeskCheck.inl"
#endif

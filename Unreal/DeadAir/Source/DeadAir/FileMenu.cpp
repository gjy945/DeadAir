#include "DAStation.h"
#include "DeskLayout.h"
#include "TapeStore.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/PlayerInput.h"
#include "Widgets/Input/SEditableText.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/SOverlay.h"

void ADADesk::FrontDoor() {
    if(auto* Shift=GetGameInstance<UDANightShift>())Shift->ClearRoom();
    SetPause(false);
    ClientTravel(DACampaign::Lobby,TRAVEL_Absolute);
}

void ADADesk::BrowseFiles(bool Host) {
    HostFile=Host;
    Files=DACampaign::List(LibraryRoot);
    Show(Page::Library);
    SelectRow(Files.IsEmpty()?0:1);
}
void ADADesk::OpenFile(const DACampaign::Record& File,int32 Chapter) {
    auto* Shift=GetGameInstance<UDANightShift>();
    if(!Shift || Shift->Calling || NoSave || InCrew())return;
    const DATape::Index Snapshot=DATape::Read(File.Prefix);
    if(!Snapshot.Known(Chapter)) {
        Feedback=TEXT("这份存档暂时读不出来。");
        return;
    }
    Shift->ClearRoom();
    Shift->Campaign=File;
    Shift->Closing=false;
    Shift->Message.Reset();
    SlotPrefix=File.Prefix;
    Arrivals=Snapshot;
    Feedback=TEXT("正在进入  ")+DATape::Caption(Chapter);
    if(!HostFile) {LoadReel(Chapter);return;}
    const uint8 Flags=Snapshot.Entry[Chapter];
    Shift->MasterTrack=(Flags&DATape::Left)?-1:1;
    Shift->HostArrival=FDAEntry{Snapshot.Loadouts[Chapter],bool(Flags&DATape::Lit)};
    Shift->Calling=true;
    const FString Path=TEXT("/Game/Generated/")+DATape::Code(Chapter);
    UGameplayStatics::OpenLevel(this,FName(*Path),true,TEXT("listen"));
}

bool ADADesk::FileAction(int32 Step) {
    if(!IsLibrary())return false;
    const int32 Last=Lines().Num()-1;
    if(Screen==Page::Library) {
        if(Row==Last)MenuBack();
        else if(!Row) {
            NewName.Reset();
            NewDifficulty=1;
            Show(Page::NewFile);
            EditName();
        } else if(Files.IsValidIndex(Row-1)) {
            FileRow=Row-1;
            Arrivals=DATape::Read(Files[FileRow].Prefix);
            if(Arrivals.Reached)Show(Page::File);
            else Feedback=TEXT("这份存档暂时读不出来。");
        }
    } else if(Screen==Page::NewFile) {
        if(Row==0)EditName();
        else if(Row==1) {NewDifficulty=(NewDifficulty+Step+3)%3;Feedback.Reset();}
        else if(Row==Last)MenuBack();
        else {
            if(NewName.IsEmpty()) {SelectRow(0);Feedback=TEXT("先给存档起个名字。");EditName();return true;}
            for(const auto& File:Files)if(File.Name.Equals(NewName,ESearchCase::IgnoreCase)) {
                SelectRow(0);Feedback=TEXT("已经有同名存档了，换个名字试试。");return true;
            }
            DACampaign::Record Created;
            if(NoSave || !DACampaign::Create(LibraryRoot,NewName,NewDifficulty,Created))
                Feedback=TEXT("没能建立存档，请检查磁盘空间和写入权限。");
            else OpenFile(Created,0);
        }
    } else if(Files.IsValidIndex(FileRow)) {
        const auto File=Files[FileRow];
        if(Screen==Page::DeleteFile) {
            if(!Row)MenuBack();
            else {
                if(!DACampaign::Erase(LibraryRoot,File)) {Feedback=TEXT("删除失败，请检查存档文件的写入权限。");return true;}
                BrowseFiles(HostFile);
                Feedback=TEXT("已删除「")+File.Name+TEXT("」。");
            }
        } else if(!Row)OpenFile(File,Arrivals.Reached-1);
        else if(Row==1)Show(Page::Reels);
        else if(Row==2)Show(Page::DeleteFile);
        else MenuBack();
    }
    return true;
}

void ADADesk::CloseName() {
    if(!NameOverlay)return;
    auto Removed=MoveTemp(NameOverlay);
    if(auto* View=GetWorld()->GetGameViewport())View->RemoveViewportWidgetContent(Removed.ToSharedRef());
}
void ADADesk::EditName() {
    auto* View=GetWorld()->GetGameViewport();
    if(!View || NameOverlay || !FSlateApplication::IsInitialized())return;
    int32 W,H;
    GetViewportSize(W,H);
    const FDeskLayout L(Screen,W,H);
    const float K=L.Scale;
    TSharedPtr<SEditableText> Edit;
    const TWeakObjectPtr<ADADesk> Weak(this);
    if(PlayerInput)PlayerInput->FlushPressedKeys();
    NameOverlay=SNew(SOverlay)
        .Visibility(EVisibility::SelfHitTestInvisible)
        +SOverlay::Slot().HAlign(HAlign_Left).VAlign(VAlign_Top)
        .Padding(L.Left+158*K,L.Top+K*13,0,0)
        [
            SNew(SBox).WidthOverride(387*K).HeightOverride(39*K)
            [
                SAssignNew(Edit,SEditableText)
                .Font(FSlateFontInfo(GEngine->GetMediumFont(),FMath::Max(8.f,19.f*K),TEXT("Regular")))
                .Text(FText::FromString(NewName))
                .HintText(FText::FromString(TEXT("输入存档名")))
                .ColorAndOpacity(FLinearColor(.98f,.79f,.48f))
                .SelectAllTextWhenFocused(true)
                .OnKeyDownHandler_Lambda([Weak](const FGeometry&,const FKeyEvent& Event){
                    if(Weak.IsValid() && Event.GetKey()==EKeys::Escape) {
                        Weak->CloseName();
                        FSlateApplication::Get().SetAllUserFocusToGameViewport();
                        return FReply::Handled();
                    }
                    return FReply::Unhandled();
                })
                .OnTextCommitted_Lambda([Weak](const FText& Text,ETextCommit::Type Kind){
                    if(!Weak.IsValid() || !Weak->NameOverlay || Weak->Screen!=Page::NewFile)return;
                    const FString Raw=Text.ToString().TrimStartAndEnd();
                    Weak->NewName=DACampaign::Clean(Raw);
                    Weak->CloseName();
                    Weak->Feedback=Weak->NewName==Raw?TEXT(""):TEXT("已去掉特殊字符，最多保留 12 个字。");
                    if(Kind==ETextCommit::OnEnter) {
                        Weak->SelectRow(Weak->NewName.IsEmpty()?0:1);
                        FSlateApplication::Get().SetAllUserFocusToGameViewport();
                    }
                })
            ]
        ];
    View->AddViewportWidgetContent(NameOverlay.ToSharedRef(),30);
    FSlateApplication::Get().SetKeyboardFocus(Edit,EFocusCause::SetDirectly);
}

#if WITH_EDITOR
bool ADADesk::ProbeName() {
    if(!NameOverlay || !FSlateApplication::IsInitialized())return false;
    auto& App=FSlateApplication::Get();
    for(TCHAR Ch:FString(TEXT("西楼夜班")))
        App.ProcessKeyCharEvent(FCharacterEvent(Ch,FModifierKeysState(),0,false));
    App.ProcessKeyDownEvent(FKeyEvent(EKeys::Enter,FModifierKeysState(),0,false,13,13));
    App.ProcessKeyUpEvent(FKeyEvent(EKeys::Enter,FModifierKeysState(),0,false,13,13));
    return !NameOverlay && Screen==Page::NewFile && Row==1 && NewName==TEXT("西楼夜班");
}
#endif

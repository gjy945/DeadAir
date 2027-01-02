#include "DAStation.h"
#include "DeskLayout.h"
#include "TapeStore.h"
#include "CanvasItem.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "Fonts/CompositeFont.h"

void ADAScope::PaintDesk(ADADesk* P) {
    using Page=ADADesk::Page;
    const float W=Canvas->SizeX,H=Canvas->SizeY;
    const bool Options=P->Screen==Page::Options;
    if(Options) {
        P->Picture.Sample({Canvas->SizeX,Canvas->SizeY});
        if(P->IsInputKeyDown(EKeys::SpaceBar))return;
    }
    const auto Rows=P->Lines();
    const FDeskLayout L(P->Screen,W,H,Rows.Num());
    const float K=L.Scale,Left=L.Left,Origin=(H-900*K)*.5f;
    float MouseX,MouseY;
    if (P->bShowMouseCursor && P->GetMousePosition(MouseX,MouseY))
        P->PointMenu(MouseX,MouseY,W,H,false);
    const bool Main=P->Screen==Page::Title,Reels=P->Screen==Page::Reels;
    const bool Library=P->Screen==Page::Library,New=P->Screen==Page::NewFile;
    const bool File=P->Screen==Page::File,Delete=P->Screen==Page::DeleteFile;
    const bool Front=Main && !P->Started;
    const bool Short=Main || L.Visible==6;
    const bool Network=P->InCrew();
    const bool Room=P->InRoom();
    const FLinearColor Cream(.96,.88,.72),Muted(.55,.52,.46),Amber(.97,.207,.07);
    const float Span=FMath::Min(W,Left+K*(P->IsLibrary()?915.f:Short?622.f:847.f));
    for(int I=0;I<160;++I) {
        const float X=FMath::RoundToFloat(Span*I/160);
        const float Right=FMath::RoundToFloat(Span*(I+1)/160);
        const float Shade=1.f-FMath::SmoothStep(Short && !P->IsLibrary()?.20f:.53f,1.f,I/159.f);
        DrawRect(FLinearColor(.003f,.003f,.002f,.95f*Shade),X,0,Right-X,H);
    }
    if(Options) {
        // The instrument readout needs to survive against snow and water, too.
        const float Bottom=Origin+900*K;
        for(int I=0;I<52;++I) {
            const float Y=FMath::RoundToFloat(Bottom-(220.f-4*I)*K);
            const float Y2=FMath::RoundToFloat(Bottom-(216.f-4*I)*K);
            DrawRect(FLinearColor(.003f,.003f,.002f,.79f*FMath::SmoothStep(0.f,35.f,float(I))),
                0,Y,W,I==51?H-Y:Y2-Y);
        }
    }
    // FCanvasTextItem needs a UObject-backed typeface, even with runtime caching.
    if (!Ink) {
        Ink=NewObject<UFont>(this);
        Ink->FontCacheType=EFontCacheType::Runtime;
        Ink->GetMutableInternalCompositeFont()=FCompositeFont(FName(TEXT("Regular")),
            FPaths::ProjectContentDir()/TEXT("Lettering/ZCOOLXiaoWei-Regular.ttf"),
            EFontHinting::Default,EFontLoadingPolicy::LazyLoad);
    }
    auto Type=[&](FString Text,float X,float Y,float Points,FLinearColor Color,bool Letter=false,int Align=0) {
        const float Size=FMath::Max(8.f,Points*K);
        const auto Face=Letter?FSlateFontInfo(Ink.Get(),Size,TEXT("Regular")):FSlateFontInfo(GEngine->GetMediumFont(),Size,TEXT("Regular"));
        FCanvasTextItem Item(FVector2D(FMath::RoundToFloat(Left+X*K),FMath::RoundToFloat(Origin+Y*K)),FText::FromString(Text),Face,Color);
        Item.EnableShadow(FLinearColor(0,0,0,.68f),FVector2D(1,1));
        Item.bCentreX=Align!=0;
        if (Align==2)Item.Position.X-=36*K;
        Canvas->DrawItem(Item);
    };
    auto Stroke=[&](float A,float B,float X,float Y,FLinearColor Color,float Weight=1.f) {
        DrawLine(Left+A*K,Origin+B*K,Left+X*K,Origin+Y*K,Color,FMath::Max(1.f,Weight*K));
    };
    auto Chevron=[&](float X,float Y,float Sign,FLinearColor Tint){
        Stroke(X-5*Sign,Y-6,X,Y,Tint,1.8f);
        Stroke(X,Y,X-5*Sign,Y+6,Tint,1.8f);
    };
    // A short-wave dial. The scale and labels stay put while the needle
    // drifts, with an occasional sweep as the unattended receiver retunes.
    if(Front) {
        const float T=P->GetWorld()->GetTimeSeconds();
        Type(TEXT("失"),-8,111,113,Cream,true);
        Type(TEXT("频"),157,111,113,Cream,true);
        Type(TEXT("D  E  A  D       A  I  R"),2,282,15,Cream);
        const float Needle=151+77*FMath::Sin(.38f*T)+31*FMath::Sin(.84f*T)+1.8f*FMath::Sin(5.17f*T);
        for(int I=0;I<65;++I) {
            const float X=2+I*4.75f;
            const float Size=I%8==0?12.f:I%4==0?8.f:4.f;
            const float Reception=1.f-FMath::Min(1.f,FMath::Abs(Needle-X)/43.f);
            Stroke(X,340,X,340-Size,FLinearColor(.59,.51,.41,.36f+.53f*Reception));
        }
        Stroke(Needle,321,Needle,345,Amber,2.3f);
        Type(TEXT("03"),278,285,12,Muted);
    } else {
        Stroke(1,82,28,82,Amber,2.f);
        Type(P->AtEnd?TEXT("E N D"):Network?TEXT("O N    A I R"):P->Started?TEXT("P A U S E"):TEXT("D E A D    A I R"),45,72,13,Cream);
    }
    if (Main) {
        if(P->Started) {
            Type(TEXT("失"),-6,138,112,Cream,true);
            Type(TEXT("频"),164,138,112,Cream,true);
        }
        if(Network && P->HasAuthority() && !P->PhoneList.IsEmpty())
            Type(P->RoomLink==DARoomLink::Host?FString(TEXT("WireGuard    10.79.0.2")):P->PhoneList,2,356,12.5f,Muted);
        if (P->Started && P->ChapterIndex!=INDEX_NONE)
            Type(DATape::Caption(P->ChapterIndex)+TEXT("    /    ")+DACampaign::Mode(P->Difficulty),2,325,16.5f,Cream);
    } else {
        const FString Title=Network && P->Screen==Page::End?P->ReelTitle():
            Library?FString(P->HostFile?TEXT("选择房主存档"):TEXT("选择存档")):
            New?FString(TEXT("新建存档")):File?FString(TEXT("读取存档")):Delete?FString(TEXT("删除这份存档？")):
            Room?FString(TEXT("局域网联机")):
            (Network && P->Screen==Page::Leave)?FString(P->HasAuthority()?TEXT("解散房间？"):TEXT("离开房间？")):
            P->Screen==Page::Options?FString(TEXT("画面设置")):
            P->Screen==Page::View?FString(TEXT("鼠标与镜头")):
            P->Screen==Page::Controls?FString(TEXT("操作设置")):Reels?FString(TEXT("章节回放")):
            P->Screen==Page::Quit?FString(TEXT("退出游戏？")):P->Screen==Page::Leave?FString(TEXT("回到主菜单？")):P->ReelTitle();
        // Keep the display face on the two title glyphs. Its 回 counter fills
        // in at small sizes on the runtime font atlas.
        Type(Title,-1,Short?214:116,Short?33:28,Cream);
        if(Library) {
            Type(P->HostFile?TEXT("从房主的进度出发。队友的存档保持不变。"):TEXT("单人和联机共用存档。进度保存在每关入口。"),0,181,14,Muted);
        } else if(New) {
            Type(P->HostFile?TEXT("联机房主    /    Level 0    黄厅"):TEXT("单人游戏    /    Level 0    黄厅"),0,300,16,Cream);
            Type(DACampaign::Detail(P->NewDifficulty),0,345,14,Muted);
        } else if((File || Delete) && P->Files.IsValidIndex(P->FileRow)) {
            const auto& Save=P->Files[P->FileRow];
            Type(Save.Name,0,289,21,Cream);
            Type(DATape::Caption(Save.Reached-1)+TEXT("    /    ")+DACampaign::Mode(Save.Difficulty),0,335,15,Muted);
            Type(Delete?TEXT("删除后，单人和联机都无法再读取这份进度。"):TEXT("从上次到达的关卡入口继续。"),0,369,13,Delete?Amber:Muted);
        } else if(Room) {
            if(P->RoomLink==DARoomLink::Host) {
                Type(TEXT("WireGuard     房主    /    DA-Host"),1,292,15,Cream);
                Type(TEXT("创建房间后选择存档，或新建一份。"),1,328,14,Muted);
                Type(TEXT("队友用各自的配置加入 10.79.0.2。"),1,355,14,Muted);
            } else if(DARoomLink::Guest(P->RoomLink)) {
                Type(FString::Printf(TEXT("WireGuard     队友    /    DA-%d"),P->RoomLink-1),1,292,15,Cream);
                Type(TEXT("等房主进入关卡，再加入房间。"),1,328,14,Muted);
                Type(P->AutoRoom?TEXT("已填入房主的隧道地址。"):TEXT("按 F5 可填回房主的隧道地址。"),1,355,14,Muted);
            } else {
                Type(TEXT("1 — 4 人     进度保存在房主的存档里"),1,292,15,Cream);
                Type(TEXT("加入时填房主的局域网或蒲公英地址。"),1,328,14,Muted);
                Type(TEXT("用 WireGuard 时，激活隧道后按 F5。"),1,355,14,Muted);
            }
            if(!P->PhoneList.IsEmpty())Type(TEXT("本机    ")+P->PhoneList,0,693,13,Muted);
        } else if(Network && Short && !P->AtEnd)Type(P->HasAuthority()?TEXT("房主退出，所有人会与房间断开。"):TEXT("队友可以继续游戏。"),1,310,15,Muted);
        else if (Short && P->Started && !P->AtEnd)
            Type(P->Story?TEXT("下次从本关起点继续。"):TEXT("本次关卡进度不会保存。"),1,310,15,Muted);
        if (!Short) {
            if (Reels)Type(TEXT("从进入这一关时重新开始。"),0,181,13,Muted);
            if (Rows.Num()>L.Visible)
                Type(FString::Printf(TEXT("%02d  /  %02d"),Reels?P->Arrivals.Reached:P->Row+1,
                    Reels?DATape::Count:Rows.Num()),L.Width/K-8,137,13,Muted,false,2);
        }
    }
    const float Pitch=L.Pitch/K,Start=(L.Top-Origin)/K;
    const int32 End=FMath::Min(Rows.Num(),P->FirstRow+L.Visible);
    for (int32 I=P->FirstRow;I<End;++I) {
        const bool Selected=I==P->Row;
        const float Center=Start+(I-P->FirstRow+.5f)*Pitch;
        const auto Tint=Selected?Cream:Muted;
        const float Size=Short?21:Reels?17:16;
        if (Selected) {
            Stroke(-29,Center,-10,Center,Amber,2.6f);
            Stroke(-10,Center,-15,Center-4,Amber,1.7f);
        }
        FString Key,Value;
        if (!Rows[I].Split(TEXT("\t"),&Key,&Value))Key=Rows[I];
        Type(Key,0,Center-Size*.8f,Size,Options && I==DAPicture::Return && P->Picture.Dirty()?Amber:Tint);
        if(Options && !P->Picture.Current.SameRow(P->Picture.Original,I))
            Stroke(286,Center,294,Center,Amber,2.f);
        if(Library && P->Files.IsValidIndex(I-1)) {
            const auto& Save=P->Files[I-1];
            Type(DATape::Caption(Save.Reached-1),320,Center-12,15,Tint);
            Type(DACampaign::Mode(Save.Difficulty),546,Center-12,14,Selected?Amber:Muted);
            Stroke(0,Center+34,601,Center+34,FLinearColor(.53f,.45f,.33f,.25f));
        }
        if(New && I==0) {
            if(!P->NameOverlay)Type(P->NewName.IsEmpty()?TEXT("输入存档名"):P->NewName,158,Center-15,19,P->NewName.IsEmpty()?Muted:Cream);
            Stroke(158,Center+22,544,Center+22,Selected?Amber:Muted);
        }
        if(New && I==1) {
            Chevron(340,Center,-1,Selected?Amber:Muted);
            Type(DACampaign::Mode(P->NewDifficulty),437,Center-15,19,Cream,false,1);
            Chevron(531,Center,1,Selected?Amber:Muted);
        }
        if (!Value.IsEmpty()) {
            const bool Adjust=P->Screen==Page::Options || P->Screen==Page::View || I>=P->Keys.Num();
            if (Selected && Adjust) {
                Chevron(333,Center,-1,Amber);
                Chevron(515,Center,1,Amber);
            }
            Type(Value,424,Center-12,15,Selected?Amber:Tint,false,1);
        }
    }
    if (Rows.Num()>L.Visible) {
        const float Height=Pitch*L.Visible,X=L.Width/K+13;
        Stroke(X,Start,X,Start+Height,FLinearColor(.17,.15,.12,.6));
        Stroke(X,Start+Height*P->FirstRow/Rows.Num(),X,Start+Height*End/Rows.Num(),Muted,2);
    }
    if(Options) {
        const auto& Panel=P->Picture;
        const auto& Sample=Panel.Meter;
        Type(Panel.Explain(P->Row),0,758,14,Cream);
        Type(Panel.Dirty()?TEXT("← →  调节     按住空格看全景     F  保存     Esc  撤销"):
            TEXT("← →  调节     按住空格看全景     Esc  返回"),0,809,13,Muted);
        // Physical display size and the internal render scale are separate.
        const float X=(W-2*Left)/K-547.f;
        const float Y=754.f;
        Stroke(X,Y+3,X+17,Y+3,Amber,1.5f);
        Stroke(X,Y+3,X,Y+20,Amber,1.5f);
        Stroke(X+547,Y+80,X+530,Y+80,Amber,1.5f);
        Stroke(X+547,Y+80,X+547,Y+63,Amber,1.5f);
        const FString Rate=Sample.Fps>0?FString::Printf(TEXT("%.1f FPS"),Sample.Fps):FString(TEXT("采样中"));
        Type(Rate,X+24,Y+11,21,Cream);
        Type(FString::Printf(TEXT("%d × %d     渲染 %.0f%%"),Canvas->SizeX,Canvas->SizeY,Panel.Current.Image.Scale),
            X+260,Y+17,14,Muted);
        const FString Preview=Sample.Previous>0?FString::Printf(TEXT("调整前  %.1f FPS"),Sample.Previous):FString(TEXT("当前画面预览"));
        Type(Preview,X+25,Y+50,13,Muted);
        if(Panel.Video.Reads)
            Type(FString::Printf(TEXT("显存  %.0f / %.0f MiB"),Panel.Video.Peak/1048576.,Panel.Video.MinimumBudget/1048576.),
                X+260,Y+50,13,Panel.Video.Over?Amber:Muted);
        else if(Sample.Fps>0)Type(FString::Printf(TEXT("每帧  %.1f ms"),1000./Sample.Fps),X+260,Y+50,13,Muted);
        return;
    }
    if(P->Screen==Page::View) {
        const TCHAR* Tips[]={
            TEXT("调整所有视角的转动速度，横向和纵向可再单独微调。"),TEXT("左右转身的速度。"),TEXT("抬头和低头的速度。"),
            TEXT("使用望远镜和取景器时的转动速度。"),TEXT("坐进车后，自由观察的转动速度。"),TEXT("数值越大，左右两侧能看到的范围越宽。"),
            TEXT("开启后，向前推鼠标会低头。"),TEXT("探头时镜头跟随肩膀倾斜。调到零可保持画面水平。"),
            TEXT("调到零可单独关掉准星。"),TEXT("调节追击者落脚的音量，不改变它听到你的距离。"),
            TEXT("恢复本页初始值，保留按键和画面设置。"),TEXT("改动已自动保存。")};
        static_assert(UE_ARRAY_COUNT(Tips)==DAField::Back+1);
        if(P->Row>=0 && P->Row<=DAField::Back)Type(Tips[P->Row],0,759,14,Cream);
    }
    const FString Help=P->Screen==Page::View?TEXT("←  →  调整      点击两侧箭头      Esc  返回"):Library?TEXT("↑  ↓  选择      Enter  打开      Esc  返回"):
        New?TEXT("最多 12 个字      ←  →  难度      Esc  返回"):
        File || Delete?TEXT("Enter  确认      Esc  返回"):Room?TEXT("Ctrl + V  粘贴地址     Enter  确认     Esc  返回"):P->Capturing?TEXT("按下新键     Esc  取消"):P->Screen==Page::Controls?TEXT("滚轮  翻看      点击改键      Esc  返回"):
        Reels?TEXT("滚轮  翻看      Enter  播放      Esc  返回"):
        Main && P->Started?TEXT("Esc  继续游戏"):TEXT("↑  ↓  选择      Enter  确认");
    if (P->RecordingError)Type(TEXT("存档写入失败，请检查剩余磁盘空间。"),0,765,14,Amber);
    Type(P->Feedback.IsEmpty()?Help:P->Feedback,0,803,13,P->Feedback.IsEmpty()?Muted:Amber);
}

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
    const bool Short=Main || L.Visible==6;
    const bool Network=P->InCrew();
    const bool Room=P->InRoom();
    const FLinearColor Cream(.982,.879,.674),Muted(.562,.526,.445),Amber(.996,.294,.075);
    const float Span=FMath::Min(W,Left+K*(Short?586.f:847.f));
    for(int I=0;I<160;++I) {
        const float X=FMath::RoundToFloat(Span*I/160);
        const float Right=FMath::RoundToFloat(Span*(I+1)/160);
        const float Shade=1.f-FMath::SmoothStep(Short?.21f:.50f,1.f,I/159.f);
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
    const auto Time=FPlatformTime::Seconds();
    // Two take-up hubs and the tape between them. The transport freezes on pause.
    const float Phase=P->Started?0.f:FMath::Fmod(Time*1.27,2.*PI);
    for (float X:{9.f,37.f}) {
        for(int I=0;I<20;++I) {
            const float A=I*PI/10,B=(I+1)*PI/10;
            Stroke(X+9*FMath::Cos(A),83+9*FMath::Sin(A),X+9*FMath::Cos(B),83+9*FMath::Sin(B),Amber,1.6f);
        }
        for(int I=0;I<3;++I) {
            const float R=Phase+I*(2*PI/3);
            Stroke(X+FMath::Cos(R)*2,83+FMath::Sin(R)*2,X+FMath::Cos(R)*5,83+FMath::Sin(R)*5,Amber,2.1f);
        }
    }
    Stroke(9,92,37,92,Amber,1.6f);
    Type(P->AtEnd?TEXT("E N D"):Network?TEXT("O N    A I R"):P->Started?TEXT("P A U S E"):TEXT("D E A D    A I R"),65,73,12.5f,Cream);
    if (Main) {
        Type(TEXT("失"),-6,138,112,Cream,true);
        Type(TEXT("频"),164,138,112,Cream,true);
        if(Network && P->HasAuthority() && !P->PhoneList.IsEmpty())
            Type(P->RoomLink==DARoomLink::Host?FString(TEXT("WireGuard    10.79.0.2")):P->PhoneList,2,375,12.5f,Muted);
        if (P->Started?P->ChapterIndex!=INDEX_NONE:P->Arrivals.Reached>0)
            Type(DATape::Caption(P->Started?P->ChapterIndex:P->Arrivals.Reached-1),2,342,16.5f,Cream);
    } else {
        const FString Title=Network && P->Screen==Page::End?P->ReelTitle():
            Room?FString(TEXT("局域网联机")):
            (Network && P->Screen==Page::Leave)?FString(P->HasAuthority()?TEXT("解散房间？"):TEXT("离开房间？")):
            P->Screen==Page::Options?FString(TEXT("画面设置")):
            P->Screen==Page::Controls?FString(TEXT("操作设置")):Reels?FString(TEXT("章节回放")):
            P->Screen==Page::Quit?FString(TEXT("退出游戏？")):P->Screen==Page::Leave?FString(TEXT("回到主菜单？")):P->ReelTitle();
        // Keep the display face on the two title glyphs. Its 回 counter fills
        // in at small sizes on the runtime font atlas.
        Type(Title,-1,Short?214:116,Short?33:28,Cream);
        if(Room) {
            if(P->RoomLink==DARoomLink::Host) {
                Type(TEXT("WireGuard     房主    /    DA-Host"),1,292,15,Cream);
                Type(TEXT("创建房间，等黄厅的灯亮起来。"),1,328,14,Muted);
                Type(TEXT("队友用各自的配置加入 10.79.0.2。"),1,355,14,Muted);
            } else if(DARoomLink::Guest(P->RoomLink)) {
                Type(FString::Printf(TEXT("WireGuard     队友    /    DA-%d"),P->RoomLink-1),1,292,15,Cream);
                Type(TEXT("等房主进入黄厅，再加入房间。"),1,328,14,Muted);
                Type(P->AutoRoom?TEXT("已填入房主的隧道地址。"):TEXT("按 F5 可填回房主的隧道地址。"),1,355,14,Muted);
            } else {
                Type(TEXT("1 — 4 人     从黄厅出发"),1,292,15,Cream);
                Type(TEXT("填房主的局域网或蒲公英地址。"),1,328,14,Muted);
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
        if (!Value.IsEmpty()) {
            const bool Adjust=P->Screen==Page::Options || I>=P->Keys.Num();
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
    const FString Help=Room?TEXT("Ctrl + V  粘贴地址     Enter  确认     Esc  返回"):P->Capturing?TEXT("按下新键     Esc  取消"):P->Screen==Page::Controls?TEXT("滚轮  翻看      点击改键      Esc  返回"):
        Reels?TEXT("滚轮  翻看      Enter  播放      Esc  返回"):
        Main && P->Started?TEXT("Esc  继续游戏"):TEXT("↑  ↓  选择      Enter  确认");
    if (P->RecordingError)Type(TEXT("存档写入失败，请检查剩余磁盘空间。"),0,765,14,Amber);
    Type(P->Feedback.IsEmpty()?Help:P->Feedback,0,803,13,P->Feedback.IsEmpty()?Muted:Amber);
}

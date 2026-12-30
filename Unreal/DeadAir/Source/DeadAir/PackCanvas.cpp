#include "DAStation.h"
#include "DAKeyCaption.h"
#include "PackLayout.h"
#include "TapeStore.h"
#include "Engine/Texture2D.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/Font.h"
#include "CanvasItem.h"

int ADADesk::FindPocket()const {
    float X,Y;
    int32 W,H;
    GetViewportSize(W,H);
    return bShowMouseCursor && GetMousePosition(X,Y)?FPackLayout(W,H).Hit(X,Y):INDEX_NONE;
}

void ADADesk::PackRelease() {
    if(Screen!=Page::Pack || !DraggingPack)return;
    DraggingPack=false;
    const int To=FindPocket();
    if(InCrew() && To>=0 && PackFrom>=0) {RoomPress(1,PackFrom,To);PackFocus=To;}
    else if(Satchel.Move(PackFrom,To)) {
        PackFocus=To;
        SyncPack();
        PackSound(TEXT("Crank"),.24f);
    }
    PackFrom=-1;
}

void ADADesk::PackKey(FKey Key) {
    using Grid=FPackLayout;
    if(Key==Binding(TEXT("Pack")) || Key==EKeys::Escape) {
        PackFrom=-1;
        DraggingPack=false;
        Show(Page::Play);
        return;
    }
    if(Key==EKeys::LeftMouseButton) {
        PackFrom=FindPocket();
        DraggingPack=PackFrom>=0 && Satchel.Item[PackFrom]!=DABag::Empty;
        if(PackFrom>=0)PackFocus=PackFrom;
        if(!DraggingPack)PackFrom=-1;
        return;
    }
    if(DraggingPack)return;
    if(Key==EKeys::RightMouseButton || Key==EKeys::SpaceBar) {
        const int I=Key==EKeys::RightMouseButton?FindPocket():PackFocus;
        if(InCrew() && I>=0) {RoomPress(2,I);PackFrom=-1;return;}
        if(I>=0 && (Satchel.Hand==I && I<DABag::Quick ? Satchel.Select(I) : Satchel.Equip(I))) {
            SyncPack();
            PackSound(TEXT("Crank"),.32f);
            PackFrom=-1;
        }
        return;
    }
    if(Key==EKeys::Enter) {
        if(PackFrom<0) {
            if(Satchel.Item[PackFocus]!=DABag::Empty)PackFrom=PackFocus;
        } else {
            if(InCrew())RoomPress(1,PackFrom,PackFocus);
            else if(Satchel.Move(PackFrom,PackFocus)) {SyncPack();PackSound(TEXT("Crank"),.24f);}
            PackFrom=-1;
        }
        return;
    }
    const int DX=Key==EKeys::Left?-1:Key==EKeys::Right?1:0;
    const int DY=Key==EKeys::Up?-1:Key==EKeys::Down?1:0;
    if(DX || DY)PackFocus=Grid::Index((Grid::Col(PackFocus)+4+DX)%4,(Grid::Row(PackFocus)+3+DY)%3);
}

void ADAScope::PaintPack(ADADesk* P) {
    using Grid=FPackLayout;
    const float W=Canvas->SizeX,H=Canvas->SizeY;
    const Grid L(W,H);
    const float S=L.Scale;
    const auto& Bag=P->Satchel;
    float MX=0,MY=0;
    const bool Cursor=P->bShowMouseCursor && P->GetMousePosition(MX,MY);
    if(Cursor && !FVector2D(MX,MY).Equals(P->LastPointer,.25)) {
        P->LastPointer=FVector2D(MX,MY);
        int Hover=L.Hit(MX,MY);
        if(Hover>=0)P->PackFocus=Hover;
    }
    const FLinearColor Paper(.96,.854,.68),Soft(.64,.598,.506),Hot(1.,.327,.091),
        Veil(.006,.007,.006,.75),Thread(.80,.72,.54,.37);
    auto Rect=[&](float X,float Y,float A,float B,FLinearColor C) {
        DrawRect(C,L.Left+X*S,L.Origin+Y*S,A*S,FMath::Max(1.f,B*S));
    };
    auto Type=[&](const FString& Caption,float X,float Y,float Size,FLinearColor C,bool Center=false) {
        const FSlateFontInfo Face(GEngine->GetMediumFont(),FMath::Max(8.f,Size*S),TEXT("Regular"));
        FCanvasTextItem Word(FVector2D(FMath::RoundToFloat(L.Left+X*S),FMath::RoundToFloat(L.Origin+Y*S)),
            FText::FromString(Caption),Face,C);
        Word.bCentreX=Center;
        Word.EnableShadow(FLinearColor(0,0,0,.72f),FVector2D(1,1));
        Canvas->DrawItem(Word);
    };
    auto Photo=[&](DABag::Kind Kind,float X,float Y,float Size,float Alpha=1.f) {
        if(Kind==DABag::Empty || !P->GearPhotos.IsValidIndex(Kind) || !P->GearPhotos[Kind])return;
        const float Side=Size*S,A=L.Left+X*S-Side*.5f,B=L.Origin+Y*S-Side*.5f;
        auto* Tex=P->GearPhotos[Kind].Get();
        DrawTexture(Tex,A+4*S,B+7*S,Side,Side,0,0,1,1,FLinearColor(0,0,0,.48f*Alpha));
        DrawTexture(Tex,A,B,Side,Side,0,0,1,1,FLinearColor(.96,.91,.82,Alpha));
    };
    auto Frame=[&](float X,float Y,float Size,FLinearColor C) {
        for(int I=0;I<2;++I)for(int J=0;J<2;++J) {
            Rect(X+(Size-17)*I,Y+(Size-2)*J,17,2,C);
            Rect(X+(Size-2)*I,Y+(Size-17)*J,2,17,C);
        }
    };
    DrawRect(FLinearColor(.0025,.004,.004,.65),0,0,W,H);
    Rect(170,100,6,40,Hot);
    Type(TEXT("随身物品"),196,91,32,Paper);
    Type(DATape::Caption(P->ChapterIndex),1138,109,15,Soft);
    Rect(170,167,1257,1,Thread);
    Type(TEXT("快捷位"),235,202,18,Paper);
    Type(TEXT("背包"),491,202,18,Paper);
    int Used=0;
    for(int I=3;I<DABag::Slots;++I)if(Bag.Item[I]!=DABag::Empty)++Used;
    Type(FString::Printf(TEXT("%d  /  9"),Used),861,207,14,Soft);
    const FName Actions[]={TEXT("Equip"),TEXT("Second"),TEXT("Third")};
    for(int I=0;I<DABag::Slots;++I) {
        const float X=Grid::X(I),Y=Grid::Y(I),D=Grid::Cell;
        const bool Equipped=I<3 && I==Bag.Hand;
        const bool Pick=I==P->PackFocus;
        const bool Lift=I==P->PackFrom;
        if(I<3) {
            const FString Caption=KeyCaption(P->Binding(Actions[I]));
            Type(Caption,193,Y+56,Caption.Len()>3?10:17,Equipped?Hot:Soft,true);
        }
        Rect(X,Y,D,D,Pick?FLinearColor(.09,.07,.046,.84):Veil);
        Rect(X,Y,D,1,Pick?Hot:Thread);
        if(Pick || Lift)Frame(X,Y,D,Lift?Paper:Hot);
        if(Bag.Item[I]!=DABag::Empty)Photo(Bag.Item[I],X+D*.5f,Y+(Equipped?61:69),Equipped?98:111,Lift?.38f:1.f);
        else {
            Rect(X+64,Y+69,11,1,Thread);
            Rect(X+69,Y+64,1,11,Thread);
        }
        if(Equipped) {
            Rect(X+14,Y+115,4,10,Hot);
            Type(TEXT("手持"),X+25,Y+110,11,Paper);
        }
    }
    Rect(1011,210,1,486,Thread);
    const int Inspect=P->PackFrom>=0?P->PackFrom:P->PackFocus;
    const DABag::Kind What=Bag.Item[Inspect];
    const TCHAR* Desc1=TEXT("把物品拖到这里。");
    const TCHAR* Desc2=TEXT("");
    switch(What) {
    case DABag::Lamp:Desc1=TEXT("照亮前方。猎犬逼近时，");Desc2=TEXT("对准眼睛，连闪几次。");break;
    case DABag::Water:Desc1=TEXT("喝下后恢复体力。");Desc2=TEXT("沙漠里能降温，登山时能缓气。");break;
    case DABag::Apple:Desc1=TEXT("跑之前吃。");Desc2=TEXT("接下来 25 秒不消耗体力。");break;
    case DABag::Clock:Desc1=TEXT("扔出去，落地后响 8 秒。");Desc2=TEXT("趁它过去找声音，绕开走。");break;
    case DABag::Signal:Desc1=TEXT("落地后亮 13 秒。");Desc2=TEXT("能引开逐光的飞蛾和笑魇。");break;
    case DABag::Empty:break;
    }
    if(What!=DABag::Empty) {
        Frame(1110,216,270,Thread);
        Photo(What,1245,352,246);
        Type(ADADesk::ItemName(What),1087,523,26,Paper);
        const TCHAR* Verb=What==DABag::Lamp?TEXT("开关"):What==DABag::Water?TEXT("喝下"):
            What==DABag::Apple?TEXT("吃掉"):TEXT("投掷");
        Type(KeyCaption(P->Binding(TEXT("Switch")))+TEXT("   ")+Verb,1087,672,14,Hot);
    } else Type(Inspect<3?TEXT("空快捷位"):TEXT("空格"),1087,523,24,Soft);
    Type(Desc1,1087,589,16,Paper);
    Type(Desc2,1087,624,16,Paper);
    Rect(170,747,1257,1,Thread);
    Type(TEXT("拖动换位      右键装备或收起"),170,779,14.5,Paper);
    Type(TEXT("方向键选择      回车移动      空格装备"),640,779,13,Soft);
    Type(KeyCaption(P->Binding(TEXT("Pack")))+TEXT("    关闭"),1317,779,14.5,Paper);
    if(P->DraggingPack && P->PackFrom>=0 && Cursor)
        Photo(Bag.Item[P->PackFrom],(MX-L.Left)/S,(MY-L.Origin)/S,106,.93f);
}

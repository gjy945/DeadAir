#pragma once
#include "DAStation.h"

// Single set of logical coordinates shared by Slate input and the film overlay.
struct FDeskLayout {
    using Page=ADADesk::Page;
    float Scale,Left,Top,Pitch,Width,Split;
    int32 Visible;
    static int32 Capacity(Page Sheet) {
        if(Sheet==Page::View)return DAField::Back+1;
        if(Sheet==Page::Options)return DAPicture::Return+1;
        return Sheet==Page::Library?7:Sheet==Page::Controls?12:Sheet==Page::Reels?9:Sheet==Page::Title?7:6;
    }
    FDeskLayout(Page Sheet,float W,float H,int32 Rows=0) {
        Scale=FMath::Max(.001f,FMath::Min(W/1600.f,H/900.f));
        Left=W*.073f;
        const bool Long=Sheet==Page::Options || Sheet==Page::Controls || Sheet==Page::View;
        const bool List=Sheet==Page::Reels || Sheet==Page::Library;
        Top=(H-900*Scale)*.5f+Scale*(Sheet==Page::Options?189.f:Long?202.f:List?226.f:Sheet==Page::Title?382.f:410.f);
        Pitch=Scale*(Sheet==Page::Options?43.f:Long?45.f:Sheet==Page::Library?73.f:List?58.f:Sheet==Page::NewFile?64.f:57.f);
        if(Sheet==Page::Title && Rows==7)Pitch=49.f*Scale;
        Width=(Sheet==Page::Library?605.f:Sheet==Page::NewFile?560.f:Long?536.f:List || Sheet==Page::Room?487.f:332.f)*Scale;
        Split=Left+Width-112*Scale;
        Visible=Capacity(Sheet);
    }
    int32 Hit(float X,float Y,int32 First,int32 Count)const {
        if(X<Left-31*Scale || X>Left+Width || Y<Top)return INDEX_NONE;
        const int32 Local=FMath::FloorToInt((Y-Top)/Pitch);
        return Local<Visible && First+Local<Count?First+Local:INDEX_NONE;
    }
};

#pragma once
#include "CoreMinimal.h"
#include "Picture.h"
#include "VideoBudget.h"

struct FPictureDesk {
    DAPicture::Settings Original,Current;
    DAPicture::Meter Meter;
    DAMemory::FWindow Video;
    FIntPoint Viewport=FIntPoint::ZeroValue;
    bool Dirty()const {return Current!=Original;}
    void Open();
    void Change(int32 Row,int32 Direction);
    void Close(bool Save);
    void Sample(FIntPoint Size);
    TArray<FString> Rows() const;
    const TCHAR* Explain(int32 Row) const;
};

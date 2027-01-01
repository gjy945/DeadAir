#pragma once
#include "CoreMinimal.h"
#include "InputCoreTypes.h"

inline FString KeyCaption(FKey Key) {
    if (Key==EKeys::LeftMouseButton)return TEXT("鼠标左键");
    if (Key==EKeys::RightMouseButton)return TEXT("鼠标右键");
    if (Key==EKeys::MiddleMouseButton)return TEXT("鼠标中键");
    if (Key==EKeys::ThumbMouseButton)return TEXT("鼠标侧键 1");
    if (Key==EKeys::ThumbMouseButton2)return TEXT("鼠标侧键 2");
    if (Key==EKeys::Enter)return TEXT("回车");
    if (Key==EKeys::SpaceBar)return TEXT("空格");
    if (Key==EKeys::LeftShift)return TEXT("左 Shift");
    if (Key==EKeys::LeftControl)return TEXT("左 Ctrl");
    return Key.GetDisplayName().ToString();
}

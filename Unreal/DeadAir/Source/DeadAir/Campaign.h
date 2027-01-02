#pragma once
#include "CoreMinimal.h"
#include "TapeIndex.h"

// All paths come from a local GUID or the original two slots. Neither a
// player-supplied label nor a remote travel option is ever a filename.
namespace DACampaign {
inline constexpr TCHAR Lobby[]=TEXT("/Game/NightShift");
inline constexpr int MaxName=12;
struct Record {
    FString Prefix,Name;
    uint8 Difficulty=1;
    int32 Reached=0;
    FDateTime Modified{};
    bool Active() const {return !Prefix.IsEmpty();}
};
inline const TCHAR* Mode(uint8 D) {return D==0?TEXT("简单"):D==2?TEXT("困难"):TEXT("标准");}
inline const TCHAR* Detail(uint8 D) {
    return D==0?TEXT("追兵慢一些，平时冲刺也更省力。"):
        D==2?TEXT("追兵更快，冲刺消耗更多体力。"):TEXT("正常的追击速度与体力消耗。");
}
inline float Pursuit(uint8 D) {return D==0?.83f:D==2?1.095f:1.f;}
inline float Drain(uint8 D) {return D==0?.041f:D==2?.082f:.06f;}
FString Clean(const FString& Input);
TArray<Record> List(const FString& Root);
bool Create(const FString& Root,const FString& Name,uint8 Difficulty,Record& Result);
bool Erase(const FString& Root,const Record& File);
}

#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/Crc.h"
#include "TapeIndex.h"

namespace DATape {
#if WITH_EDITOR
inline bool PrivateProfile() {
    FString Directory;
    return FParse::Value(FCommandLine::Get(),TEXT("userdir="),Directory) && !Directory.IsEmpty() &&
        FPaths::IsUnderDirectory(FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()),
            FPaths::ConvertRelativePathToFull(Directory));
}
#endif
inline FString Code(int I) { return FString::Printf(TEXT("L%03d"),Order[I].Number); }
inline FString Caption(int I) {
    return FString::Printf(TEXT("Level %d    %s"),Order[I].Number,UTF8_TO_TCHAR(Order[I].Name));
}
inline int Find(const FString& Map) {
    for(int I=0;I<Count;++I)if(Code(I)==Map)return I;
    return INDEX_NONE;
}
inline FString Travel(uint8 Bits) {
    FString Query(TEXT("OnTape"));
    if(Bits&Torch)Query+=TEXT("?Torch");
    if(Bits&Lit)Query+=TEXT("?Lit");
    if(Bits&Stowed)Query+=TEXT("?Packed");
    if(Bits&Left)Query+=TEXT("?MasterLeft");
    if(Bits&Right)Query+=TEXT("?MasterRight");
    return Query;
}
inline uint8 Incoming(const FString& Query) {
    auto Has=[&](const TCHAR* Key){return UGameplayStatics::HasOption(Query,Key);};
    return (Has(TEXT("Torch"))?Torch:0)|(Has(TEXT("Lit"))?Lit:0)|(Has(TEXT("Packed"))?Stowed:0)|
           (Has(TEXT("MasterLeft"))?Left:0)|(Has(TEXT("MasterRight"))?Right:0);
}

// Only entry snapshots are stored. There is no object deserialization and a
// damaged save can never supply an arbitrary asset path or travel option.
inline TArray<uint8> Encode(const Index& Tape) {
    TArray<uint8> Data{'D','A',1,static_cast<uint8>(Tape.Reached)};
    for(int I=0;I<Count;++I) {
        Data.Add(static_cast<uint8>(Order[I].Number));
        Data.Add(Tape.Entry[I]);
    }
    const uint32 Check=FCrc::MemCrc32(Data.GetData(),Data.Num());
    for(int Shift=0;Shift<32;Shift+=8)Data.Add(uint8(Check>>Shift));
    return Data;
}
inline bool Decode(const TArray<uint8>& Data,Index& Tape) {
    if(Data.Num()!=8+Count*2 || Data[0]!='D' || Data[1]!='A' || Data[2]!=1)return false;
    Index Test;
    Test.Reached=Data[3];
    for(int I=0;I<Count;++I)Test.Entry[I]=Data[5+2*I];
    if(!Test.Valid() || Encode(Test)!=Data)return false;
    Tape=Test;
    return true;
}
// The last intact arrival remains available while the next slot is written.
// Checkpoint count increases monotonically. Replays never demote progress.
inline Index Read(const FString& Prefix) {
    Index Best;
    for(const TCHAR* Suffix:{TEXT("A"),TEXT("B")}) {
        TArray<uint8> Bytes;
        Index Test;
        const FString Slot=Prefix+Suffix;
        if(UGameplayStatics::DoesSaveGameExist(Slot,0) && UGameplayStatics::LoadDataFromSlot(Bytes,Slot,0) &&
            Decode(Bytes,Test) && Test.Reached>Best.Reached)Best=Test;
    }
    return Best;
}
inline bool Write(const FString& Prefix,const Index& Tape) {
    if(!Tape.Valid())return false;
    const auto Slot=Prefix+(Tape.Reached%2 ? TEXT("A") : TEXT("B"));
    const auto Bytes=Encode(Tape);
    TArray<uint8> Verify;
    return UGameplayStatics::SaveDataToSlot(Bytes,Slot,0) &&
        UGameplayStatics::LoadDataFromSlot(Verify,Slot,0) && Verify==Bytes;
}
}

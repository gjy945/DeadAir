#include "Campaign.h"
#include "TapeStore.h"
#include "HAL/FileManager.h"
#include "PlatformFeatures.h"
#include "SaveGameSystem.h"

namespace DACampaign {
FString Clean(const FString& Input) {
    FString Text;
    for(TCHAR C:Input) {
        if(Text.Len()>=MaxName)break;
        // Reject control characters, bidi overrides, zero-width text and lone
        // surrogates. Names round-trip between UTF-16 Windows and Linux.
        const uint32 N=uint32(C);
        if((N>=0x21 && N<=0x7e) || (N>=0xa1 && N<=0x1fff) || (N>=0x3040 && N<0xd800) ||
           (N>=0xf900 && N<=0xffef) || (N==32 && !Text.IsEmpty()))Text.AppendChar(C);
    }
    return Text.TrimEnd();
}
static bool IsId(const FString& Root,const FString& Prefix) {
    FGuid Id;
    return Prefix.StartsWith(Root,ESearchCase::CaseSensitive) && Prefix.Len()==Root.Len()+33 && Prefix.EndsWith(TEXT("-")) &&
        FGuid::ParseExact(Prefix.Mid(Root.Len(),32),EGuidFormats::Digits,Id) && Id.IsValid();
}
static TArray<uint8> Label(const Record& File) {
    TArray<uint8> Data{'D','P',1,File.Difficulty};
    for(TCHAR C:File.Name) {Data.Add(uint8(C));Data.Add(uint8(uint32(C)>>8));}
    const uint32 Crc=FCrc::MemCrc32(Data.GetData(),Data.Num());
    for(int I=0;I<4;++I)Data.Add(uint8(Crc>>(8*I)));
    return Data;
}
static bool ReadLabel(Record& File) {
    TArray<uint8> Data;
    if(!UGameplayStatics::LoadDataFromSlot(Data,File.Prefix+TEXT("Name"),0) ||
       Data.Num()<10 || Data.Num()>8+MaxName*2 || Data.Num()%2 || Data[3]>2)return false;
    File.Difficulty=Data[3];
    for(int I=4;I<Data.Num()-4;I+=2)File.Name.AppendChar(TCHAR(uint32(Data[I])+(uint32(Data[I+1])<<8)));
    return !File.Name.IsEmpty() && Clean(File.Name)==File.Name && Label(File)==Data;
}
TArray<Record> List(const FString& Root) {
    TArray<Record> Files;
    auto Add=[&](Record File) {
        File.Reached=DATape::Read(File.Prefix).Reached;
        if(!File.Reached)return;
        const FString Path=FPaths::ProjectSavedDir()/TEXT("SaveGames")/(File.Prefix+(File.Reached%2?TEXT("A.sav"):TEXT("B.sav")));
        File.Modified=IFileManager::Get().GetTimeStamp(*Path);
        Files.Add(MoveTemp(File));
    };
    Add({Root,TEXT("原有存档")});
    TArray<FString> Slots;
    if(auto* Store=IPlatformFeaturesModule::Get().GetSaveGameSystem())Store->GetSaveGameNames(Slots,0);
    for(const FString& Slot:Slots) {
        if(!Slot.EndsWith(TEXT("-Name")))continue;
        Record File;
        File.Prefix=Slot.LeftChop(4);
        if(IsId(Root,File.Prefix) && ReadLabel(File))Add(MoveTemp(File));
    }
    Files.Sort([](const Record& A,const Record& B){
        return A.Modified!=B.Modified?A.Modified>B.Modified:A.Prefix<B.Prefix;
    });
    return Files;
}
bool Erase(const FString& Root,const Record& File) {
    if(Root.IsEmpty() || (Root!=File.Prefix && !IsId(Root,File.Prefix)))return false;
    // Keep the current checkpoint readable if removing the older copy fails.
    const bool Odd=DATape::Read(File.Prefix).Reached%2!=0;
    const auto Remove=[&](const TCHAR* Key) {
        FString Path=File.Prefix+Key;
        return !UGameplayStatics::DoesSaveGameExist(Path,0) ||
            (UGameplayStatics::DeleteGameInSlot(Path,0) && !UGameplayStatics::DoesSaveGameExist(Path,0));
    };
    return Remove(Odd?TEXT("B"):TEXT("A")) && Remove(Odd?TEXT("A"):TEXT("B")) &&
        (Root==File.Prefix || Remove(TEXT("Name")));
}
bool Create(const FString& Root,const FString& Name,uint8 Difficulty,Record& Result) {
    if(Root.IsEmpty() || Difficulty>2 || Name.IsEmpty() || Clean(Name)!=Name)return false;
    for(const auto& File:List(Root))if(File.Name.Equals(Name,ESearchCase::IgnoreCase))return false;
    Record File{Root+FGuid::NewGuid().ToString(EGuidFormats::Digits)+TEXT("-"),Name,Difficulty,1};
    DATape::Index Tape;
    const auto Bytes=Label(File);
    Record Check;
    Check.Prefix=File.Prefix;
    if(!Tape.Reach(0,0) || !DATape::Write(File.Prefix,Tape) ||
       !UGameplayStatics::SaveDataToSlot(Bytes,File.Prefix+TEXT("Name"),0) ||
       !ReadLabel(Check) || Check.Name!=Name || Check.Difficulty!=Difficulty) {
        Erase(Root,File);
        return false;
    }
    Result=File;
    return true;
}
}

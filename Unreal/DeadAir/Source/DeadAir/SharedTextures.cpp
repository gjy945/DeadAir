#include "MapAuthor.h"

#if WITH_EDITOR
#include "Engine/Texture2D.h"
#include "Materials/Material.h"
#include "Materials/MaterialInstanceConstant.h"
#include "Materials/MaterialExpressionTextureBase.h"
#include "UObject/UnrealType.h"
#if WITH_DEV_AUTOMATION_TESTS
#include "Misc/AutomationTest.h"
#endif

namespace DAImages {
using FSlot=TObjectPtr<UTexture>;

// Importing a multi-part prop can give every part a copy of the same image.
// Restrict sharing to regular 2D images owned by this project's importer.
// UI, mutable textures, cubemaps, engine defaults and external assets stay out.
static UTexture2D* Candidate(UTexture* Texture) {
    if(!Texture || Texture->GetClass()!=UTexture2D::StaticClass())return nullptr;
    auto* T=CastChecked<UTexture2D>(Texture);
    const FString Path=T->GetOutermost()->GetName();
    if(!Path.StartsWith(TEXT("/Game/Imported/")) ||
       !(Path.StartsWith(TEXT("/Game/Imported/Surfaces/")) || Path.Contains(TEXT("/Textures/"))))
        return nullptr;
    auto& Source=T->Source;
    if(!Source.IsValid() || !Source.HasPayloadData() || !Source.GetId().IsValid() ||
       Source.GetNumLayers()!=1 || Source.GetNumBlocks()!=1 || Source.GetNumSlices()!=1 ||
       Source.GetNumMips()<1)return nullptr;
    return T;
}

// The source ID is only an index. A mask, a normal map and a colour map
// can originate from the same image and must keep their own settings.
static bool Identical(UTexture2D* A,UTexture2D* B) {
    for(TFieldIterator<FProperty> It(UTexture2D::StaticClass());It;++It) {
        const FProperty* Field=*It;
        if(Field->HasAnyPropertyFlags(CPF_Transient | CPF_DuplicateTransient))continue;
        const FName Key=Field->GetFName();
        if(Key==TEXT("Source") || Key==TEXT("AssetImportData") ||
           Key==TEXT("LightingGuid") || Key==TEXT("ThumbnailInfo"))continue;
        if(!Field->Identical_InContainer(A,B))return false;
    }
    auto& Left=A->Source;
    auto& Right=B->Source;
    if(Left.GetSizeX()!=Right.GetSizeX() || Left.GetSizeY()!=Right.GetSizeY() ||
       Left.GetFormat()!=Right.GetFormat() || Left.GetNumMips()!=Right.GetNumMips())return false;
    for(int32 Level=0;Level<Left.GetNumMips();++Level) {
        TArray64<uint8> L,R;
        if(!Left.GetMipData(L,Level) || !Right.GetMipData(R,Level) || L.IsEmpty() || L!=R)
            return false;
    }
    return true;
}

static void Slots(UMaterialInterface* Owner,TFunctionRef<void(FSlot&)> Visit) {
    if(!Owner || !Owner->GetOutermost()->GetName().StartsWith(TEXT("/Game/Imported/")))return;
    if(auto* Mat=Cast<UMaterial>(Owner)) {
        for(UMaterialExpression* Node:Mat->GetExpressions()) {
            if(auto* Sample=Cast<UMaterialExpressionTextureBase>(Node))Visit(Sample->Texture);
        }
    } else if(auto* Instance=Cast<UMaterialInstanceConstant>(Owner)) {
        for(auto& Override:Instance->TextureParameterValues)Visit(Override.ParameterValue);
    }
}
}

TArray<UMaterialInterface*> UDAMapAuthor::ShareImportedTextures(const TArray<UMaterialInterface*>& Materials,bool Apply) {
    using namespace DAImages;
    TSet<UTexture2D*> Seen;
    for(auto* Owner:Materials)Slots(Owner,[&](FSlot& Entry) {
        if(auto* Texture=Candidate(Entry.Get()))Seen.Add(Texture);
    });
    auto Images=Seen.Array();
    // A stable order is important when the OS enumerates files differently.
    Images.Sort([](const UTexture2D& A,const UTexture2D& B){return A.GetPathName()<B.GetPathName();});
    TMap<FGuid,TArray<UTexture2D*>> Groups;
    TMap<UTexture*,UTexture*> Remap;
    for(auto* T:Images) {
        auto& Matches=Groups.FindOrAdd(T->Source.GetId());
        auto* Hit=Matches.FindByPredicate([T](UTexture2D* Other){return Identical(T,Other);});
        if(Hit)Remap.Add(T,*Hit);
        else Matches.Add(T);
    }
    TArray<UMaterialInterface*> Changed;
    int32 Count=0;
    for(auto* Owner:Materials) {
        bool Replace=false;
        Slots(Owner,[&](FSlot& Entry){Replace|=Remap.Contains(Entry.Get());});
        if(!Replace)continue;
        Changed.Add(Owner);
        if(!Apply)continue;
        Owner->PreEditChange(nullptr);
        Slots(Owner,[&](FSlot& Entry) {
            if(auto* Replacement=Remap.Find(Entry.Get())) {
                Entry=*Replacement;
                ++Count;
            }
        });
        Owner->PostEditChange();
        Owner->MarkPackageDirty();
    }
    UE_LOG(LogTemp,Display,TEXT("SharedTextures candidates=%d aliases=%d materials=%d bindings=%d apply=%d"),
           Images.Num(),Remap.Num(),Changed.Num(),Count,int32(Apply));
    return Changed;
}

#if WITH_DEV_AUTOMATION_TESTS
IMPLEMENT_SIMPLE_AUTOMATION_TEST(FDAImportedTextureTest, "DeadAir.Import.TextureSharing",
    EAutomationTestFlags::EditorContext | EAutomationTestFlags::EngineFilter)

bool FDAImportedTextureTest::RunTest(const FString&) {
    // Exercise the actual engine properties and include a second source mip.
    // No asset is created on disk.
    uint8 Pixels[(4 * 4 + 2 * 2) * 4] = {};
    auto Make = [&Pixels]() {
        auto* Texture = NewObject<UTexture2D>(GetTransientPackage(), NAME_None, RF_Transient);
        Texture->Source.Init(4, 4, 1, 2, TSF_BGRA8, Pixels);
        return Texture;
    };
    auto* A = Make();
    auto* B = Make();
    TestTrue(TEXT("Matching imports"), DAImages::Identical(A,B));
    TestNull(TEXT("Never share transient objects"), DAImages::Candidate(A));
    B->SRGB = !A->SRGB;
    TestFalse(TEXT("Linear and sRGB"), DAImages::Identical(A,B));
    B->SRGB = A->SRGB;
    B->CompressionSettings = TC_Normalmap;
    TestFalse(TEXT("Normal and colour"), DAImages::Identical(A,B));
    B->CompressionSettings = A->CompressionSettings;
    B->AddressX = TA_Clamp;
    TestFalse(TEXT("Clamp and wrap"), DAImages::Identical(A,B));
    B->AddressX = A->AddressX;
    B->LODBias = A->LODBias + 1;
    TestFalse(TEXT("Mipmap bias"), DAImages::Identical(A,B));
    B->LODBias = A->LODBias;
    TestTrue(TEXT("Restored properties"), DAImages::Identical(A,B));
    Pixels[sizeof(Pixels)-1] = 1;
    TestFalse(TEXT("One byte differs in the smaller mip"), DAImages::Identical(A,Make()));
    return true;
}
#endif
#endif

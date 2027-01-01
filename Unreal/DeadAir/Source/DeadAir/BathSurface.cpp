#include "BathSurface.h"
#include "DAStation.h"
#include "Components/CapsuleComponent.h"
#include "Engine/Texture2D.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/App.h"
#include "RHI.h"

namespace {
using FWaterField=DABath::Surface;

// Render commands may outlive this level. Keep both the source bytes and the
// region descriptor alive until the RHI consumes the update. Never flush the
// render thread, including on exit or immediately after travelling.
struct FPoolUpload {
    FUpdateTextureRegion2D Rectangle{0,0,0,0,FWaterField::Width,FWaterField::Height};
    TArray<uint8> Pixels;
    FPoolUpload() {Pixels.Init(128,4*FWaterField::Pixels);}
};
}

struct FDABathWater {
    FWaterField Field;
    TSharedPtr<FPoolUpload,ESPMode::ThreadSafe> Slots[2];
    int NextFoot=-1;
    bool Pending=false;
#if WITH_EDITOR
    bool Traversal=false;
    int32 Uploads=0,Contacts=0;
#endif

    void Publish(UTexture2D* Texture) {
        if(!Pending || !IsValid(Texture) || !Texture->GetResource())return;
        for(auto& Slot:Slots) {
            if(!Slot)Slot=MakeShared<FPoolUpload,ESPMode::ThreadSafe>();
            if(!Slot.IsUnique())continue;
            FMemory::Memset(Slot->Pixels.GetData(),128,Slot->Pixels.Num());
            Field.Pack(Slot->Pixels.GetData());
            Texture->UpdateTextureRegions(0,1,&Slot->Rectangle,4*FWaterField::Width,4,Slot->Pixels.GetData(),
                [Keep=Slot](uint8*,const FUpdateTextureRegion2D*){(void)Keep;});
            Pending=false;
#if WITH_EDITOR
            ++Uploads;
#endif
            break;
        }
    }
};

void ADADesk::ConnectBathWater(UMaterialInstanceDynamic* Material) {
    BathSheet=Material;
    if(!Material || !FApp::CanEverRender() || GUsingNullRHI || !IsLocalController())return;
    WaterSurface=MakeShared<FDABathWater>();
    auto& Slot=WaterSurface->Slots[0];
    Slot=MakeShared<FPoolUpload,ESPMode::ThreadSafe>();
    WakeTexture=UTexture2D::CreateTransient(FWaterField::Width,FWaterField::Height,PF_B8G8R8A8,
        NAME_None,TConstArrayView64<uint8>(Slot->Pixels.GetData(),Slot->Pixels.Num()));
    if(!WakeTexture) {WaterSurface.Reset();return;}
    WakeTexture->NeverStream=true;
    WakeTexture->SRGB=false;
    WakeTexture->Filter=TF_Bilinear;
    WakeTexture->AddressX=WakeTexture->AddressY=TA_Clamp;
    WakeTexture->UpdateResource();
    Material->SetTextureParameterValue(TEXT("BasinResponse"),WakeTexture);
    Material->SetScalarParameterValue(TEXT("ResponseWeight"),1.f);
}

void ADADesk::DisturbBath(const ADAOperator* Walker,bool Running,bool Landing,int Foot) {
    if(!WaterSurface || !Walker || Walker->Fallen)return;
    if(!Foot) {
        Foot=WaterSurface->NextFoot;
        WaterSurface->NextFoot=-Foot;
    }
    // Reconstructed companion footsteps use the same stride crossing as
    // their sound. There are no extra network messages or replicated grids.
    const auto Boots=Walker->GetActorLocation()-FVector(0,0,Walker->GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    const auto Contact=(Boots+(Landing?FVector::ZeroVector:Walker->GetActorRightVector()*(Foot*13.)))*.01;
    WaterSurface->Field.Foot(Pool,{Contact.X,Contact.Y,Contact.Z},Running,Landing,Walker->bIsCrouched);
#if WITH_EDITOR
    if(WaterSurface->Traversal)++WaterSurface->Contacts;
#endif
}

void ADADesk::RefreshBathWater() {
    if(!WaterSurface)return;
    auto& Simulation=WaterSurface->Field;
#if WITH_EDITOR
    // A still normally freezes the clock as soon as the pawn enters. Walk
    // the same trajectories up to the shutter time so moving props retain
    // their wake. This path never runs in a player's game.
    if(Portrait && !WaterSurface->Traversal) {
        FString Shot;
        FParse::Value(FCommandLine::Get(),TEXT("DAStill="),Shot);
        if(Shot==TEXT("WakeRun")) {
            WaterSurface->Traversal=true;
            Simulation.Advance(Pool);
            return;
        }
        const bool StepShot=Shot==TEXT("FootPool");
        for(int I=84;I>=0;--I) {
            const double Age=I*FWaterField::Step;
            auto Moment=Pool;
            Moment.Time-=Age;
            if(Moment.Ball>=0.)Moment.Ball=FMath::Max(0.,Moment.Ball-Age);
            if(Moment.Ride>0.)Moment.Ride=FMath::Max(0.,Moment.Ride-Age/11.8);
            if(Moment.PaperTime>=0.)Moment.PaperTime=FMath::Max(0.,Moment.PaperTime-Age);
            if(StepShot && I==20)DisturbBath(Cast<ADAOperator>(GetPawn()),true,false);
            WaterSurface->Pending|=Simulation.Advance(Moment);
        }
        WaterSurface->Publish(WakeTexture);
        UE_LOG(LogTemp,Display,TEXT("BathSurface %s %dx%d material=%d uploaded=%d"),*Shot,
            FWaterField::Width,FWaterField::Height,BathSheet->K2_GetTextureParameterValue(TEXT("BasinResponse"))==WakeTexture,
            !WaterSurface->Pending);
        return;
    }
#endif
    WaterSurface->Pending|=Simulation.Advance(Pool);
    WaterSurface->Publish(WakeTexture);
}

#if WITH_EDITOR
void ADADesk::WalkBathSample(int32 Count) {
    // The sweep follows the existing shallow aisle next to the first pier.
    // Use actual stride contacts and changes in the real water material.
    auto* Agent=CastChecked<ADAOperator>(GetPawn());
    const double Prior=900.*RideSamples/Count,Distance=900.*(RideSamples+1)/Count;
    Agent->SetActorLocation(FVector(35.+Distance,-265.,92.),true);
    if(int(Prior/104.)!=int(Distance/104.))Footstep(false,false);
    Pool.Tick(4.5/Count,0.,0.);
    PoseBath();
}

void ADADesk::QueueBathSample(int32 Count,bool Done) {
    if(!Done && Count>0) {RideSampleStep=1.f;return;}
    const double Travel=GetPawn()->GetActorLocation().X-35.;
    const int32 Hits=WaterSurface?WaterSurface->Contacts:0;
    const int32 Frames=WaterSurface?WaterSurface->Uploads:0;
    const bool Passed=InBath && RideSamples==Count && FMath::Abs(Travel-900.)<.01 &&
        Hits==8 && Frames>=FMath::Min(Count,216)*.85 && FMath::IsNearlyEqual(Pool.Ball,4.5,.0001) &&
        BathSheet && WakeTexture && BathSheet->K2_GetTextureParameterValue(TEXT("BasinResponse"))==WakeTexture;
    UE_LOG(LogTemp,Display,TEXT("WakeRun contacts=%d uploads=%d"),Hits,Frames);
    UE_LOG(LogTemp,Display,TEXT("WakeRun steps=%d travel=%.1f %s"),RideSamples,Travel,Passed?TEXT("PASS"):TEXT("FAIL"));
}
#endif

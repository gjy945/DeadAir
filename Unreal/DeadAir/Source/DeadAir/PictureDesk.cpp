#include "PictureDesk.h"
#include "Engine/Engine.h"
#include "GameFramework/GameUserSettings.h"
#include "HAL/PlatformApplicationMisc.h"
#include "Misc/CommandLine.h"

namespace {
// Keep the same ordering for labels, reading the active engine settings and
// applying them. Leave foliage, shading and landscape overrides alone.
struct FPictureTier {
    const TCHAR* Caption;
    int32 Scalability::FQualityLevels::*Value;
    const TCHAR* Hint;
};
using FLevels=Scalability::FQualityLevels;
constexpr FPictureTier PictureTiers[]={
    {TEXT("全局光照"),&FLevels::GlobalIlluminationQuality,TEXT("看墙角的反光。帧率偏低时，可先试试「极高」。")},
    {TEXT("阴影"),&FLevels::ShadowQuality,TEXT("影响灯下的投影和雾里的光束。")},
    {TEXT("反射"),&FLevels::ReflectionQuality,TEXT("看积水、玻璃和金属里映出的灯光。")},
    {TEXT("纹理"),&FLevels::TextureQuality,TEXT("影响近处的细节。显存吃紧时可以调低一档。")},
    {TEXT("视距"),&FLevels::ViewDistanceQuality,TEXT("影响远处物件在多远时出现。")},
    {TEXT("抗锯齿"),&FLevels::AntiAliasingQuality,TEXT("看远处的细线和金属边缘是否闪烁。")},
    {TEXT("特效"),&FLevels::EffectsQuality,TEXT("影响粒子、半透明材质和表面细节。")},
    {TEXT("后期处理"),&FLevels::PostProcessQuality,TEXT("影响灯光泛晕、景深和画面颗粒。")}
};
static_assert(UE_ARRAY_COUNT(PictureTiers)==DAPicture::Post-DAPicture::Indirect+1);

DAPicture::Settings ReadPicture(const UGameUserSettings& Settings) {
    DAPicture::Settings Result;
    for(int32 I=0;I<UE_ARRAY_COUNT(PictureTiers);++I)
        Result.Image.Tiers[I]=Settings.ScalabilityQuality.*PictureTiers[I].Value;
    Result.Image.Scale=Settings.ScalabilityQuality.ResolutionQuality;
    Result.Cap=Settings.GetFrameRateLimit();
    Result.Sync=Settings.IsVSyncEnabled();
    return Result;
}

void ApplyPicture(UGameUserSettings& Settings,const DAPicture::Settings& Values) {
    for(int32 I=0;I<UE_ARRAY_COUNT(PictureTiers);++I)
        Settings.ScalabilityQuality.*PictureTiers[I].Value=Values.Image.Tiers[I];
    if(Settings.ScalabilityQuality.ResolutionQuality!=Values.Image.Scale)
        Settings.SetResolutionScaleValueEx(Values.Image.Scale);
    Settings.SetFrameRateLimit(Values.Cap);
    Settings.SetVSyncEnabled(Values.Sync);
    Settings.ApplyNonResolutionSettings();
}
}

void FPictureDesk::Open() {
    *this=FPictureDesk{};
    Original=Current=ReadPicture(*GEngine->GetGameUserSettings());
}

void FPictureDesk::Change(int32 Row,int32 Direction) {
    UGameUserSettings& Settings=*GEngine->GetGameUserSettings();
    float Normalized,Scale,Low,High;
    Settings.GetResolutionScaleInformationEx(Normalized,Scale,Low,High);
    DAPicture::Settings Next=Current;
    Next.Adjust(Row,Direction,Low,High);
    if(Next==Current)return;
    ApplyPicture(Settings,Next);
    Current=ReadPicture(Settings);
    Meter.Changed();
    Video={};
}

void FPictureDesk::Close(bool Save) {
    if(!Dirty() || !GEngine)return;
    if(UGameUserSettings* Settings=GEngine->GetGameUserSettings()) {
        if(Save)Settings->SaveSettings();
        else ApplyPicture(*Settings,Original);
    }
    if(Save)Original=Current;
    else Current=Original;
}

void FPictureDesk::Sample(FIntPoint Size) {
    static const bool Offscreen=FParse::Param(FCommandLine::Get(),TEXT("RenderOffscreen"));
    if(Size!=Viewport || (!Offscreen && !FPlatformApplicationMisc::IsThisApplicationForeground())) {
        Viewport=Size;
        Meter={};
        Video={};
        return;
    }
    if(Meter.Push(FPlatformTime::Seconds())) {
#if PLATFORM_WINDOWS
        Video={};
        DAMemory::Poll(Video);
#endif
    }
}

TArray<FString> FPictureDesk::Rows() const {
    static constexpr const TCHAR* Profiles[]={TEXT("流畅"),TEXT("均衡"),TEXT("电影"),TEXT("自定义")};
    static constexpr const TCHAR* Tiers[]={TEXT("低"),TEXT("中"),TEXT("高"),TEXT("极高"),TEXT("电影")};
    TArray<FString> Result;
    Result.Reserve(DAPicture::Return+1);
    Result.Add(FString(TEXT("画质预设\t"))+Profiles[Current.Profile()]);
    for(int32 I=0;I<UE_ARRAY_COUNT(PictureTiers);++I)
        Result.Add(FString(PictureTiers[I].Caption)+TEXT("\t")+Tiers[FMath::Clamp(Current.Image.Tiers[I],0,4)]);
    Result.Add(FString::Printf(TEXT("渲染比例\t%.0f%%"),Current.Image.Scale));
    Result.Add(Current.Cap>0?FString::Printf(TEXT("帧率上限\t%.0f"),Current.Cap):FString(TEXT("帧率上限\t不限")));
    Result.Add(Current.Sync?TEXT("垂直同步\t开"):TEXT("垂直同步\t关"));
    Result.Add(Dirty()?TEXT("保存并返回"):TEXT("返回"));
    return Result;
}

const TCHAR* FPictureDesk::Explain(int32 Row) const {
    using namespace DAPicture;
    if(Row>=Indirect && Row<=Post)return PictureTiers[Row-Indirect].Hint;
    if(Row==Resolution)return TEXT("100% 按原分辨率渲染。调低后由引擎放大画面。");
    if(Row==Limit)return TEXT("限制最高帧率。选一个平时能维持的数值。");
    if(Row==VSync)return TEXT("画面有横向撕裂时可以开启，操作响应可能稍慢。");
    if(Row==Return)return Dirty()?TEXT("下次启动沿用这组设置。"):TEXT("返回上一页。");
    switch(Current.Profile()) {
    case Cinema:return TEXT("原生分辨率，光照、反射和阴影均为电影档。");
    case Balanced:return TEXT("原生分辨率，光照和阴影降一档，保留电影档反射。");
    case Smooth:return TEXT("以 75% 渲染，保留远景、纹理和动态光照。");
    default:return TEXT("已单独调节。选择预设会替换当前画质。");
    }
}

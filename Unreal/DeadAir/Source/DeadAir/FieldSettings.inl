// Preserve the existing Sensitivity and ReverseY keys on upgrades.
void ADADesk::FieldConfig(bool Write) {
    auto Number=[&](const TCHAR* Key,float& Value) {
        if(Write)GConfig->SetFloat(Section,Key,Value,GGameUserSettingsIni);
        else GConfig->GetFloat(Section,Key,Value,GGameUserSettingsIni);
    };
    Number(TEXT("Sensitivity"),FieldPrefs.Gain);
    Number(TEXT("Horizontal"),FieldPrefs.X);
    Number(TEXT("Vertical"),FieldPrefs.Y);
    Number(TEXT("Optics"),FieldPrefs.Zoom);
    Number(TEXT("DriveLook"),FieldPrefs.Car);
    Number(TEXT("WalkFOV"),FieldPrefs.Fov);
    Number(TEXT("Reticle"),FieldPrefs.Reticle);
    Number(TEXT("PursuerSteps"),FieldPrefs.FootVolume);
    if(Write) {
        GConfig->SetBool(Section,TEXT("ReverseY"),FieldPrefs.Reverse,GGameUserSettingsIni);
        GConfig->SetInt(Section,TEXT("LeanDegrees"),FieldPrefs.Roll,GGameUserSettingsIni);
        GConfig->Flush(false,GGameUserSettingsIni);
    } else {
        GConfig->GetBool(Section,TEXT("ReverseY"),FieldPrefs.Reverse,GGameUserSettingsIni);
        GConfig->GetInt(Section,TEXT("LeanDegrees"),FieldPrefs.Roll,GGameUserSettingsIni);
        FieldPrefs.Validate();
    }
}

static TArray<FString> FieldChoices(const DAField::Settings& FieldPrefs) {
    auto Percent=[](const TCHAR* Title,float Value) {
        return FString::Printf(TEXT("%s\t%.0f%%"),Title,Value*100.f);
    };
    return {
        Percent(TEXT("鼠标灵敏度"),FieldPrefs.Gain),Percent(TEXT("横向灵敏度"),FieldPrefs.X),
        Percent(TEXT("纵向灵敏度"),FieldPrefs.Y),Percent(TEXT("望远镜灵敏度"),FieldPrefs.Zoom),
        Percent(TEXT("驾驶视角灵敏度"),FieldPrefs.Car),
        FString::Printf(TEXT("视野范围\t%.0f°"),FieldPrefs.Fov),
        FieldPrefs.Reverse?TEXT("反转纵轴\t开"):TEXT("反转纵轴\t关"),
        FString::Printf(TEXT("探头倾角\t%d°"),FieldPrefs.Roll),Percent(TEXT("准星大小"),FieldPrefs.Reticle),
        Percent(TEXT("怪物脚步音量"),FieldPrefs.FootVolume),TEXT("恢复本页默认值"),TEXT("返回")
    };
}

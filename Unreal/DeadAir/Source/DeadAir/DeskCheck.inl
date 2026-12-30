// Only invoked by the editor's still capture and isolated arrival test.
void ADADesk::PoseDesk(const FString& Shot) {
    if (Shot==TEXT("Title"))return;
    if (Shot==TEXT("TitleResume") || Shot==TEXT("Recordings")) {
        for (int I=0;I<18;++I)Arrivals.Reach(I,I?DATape::Torch:0);
        if (Shot==TEXT("Recordings"))Show(Page::Reels);
    } else if (Shot==TEXT("PictureMenu"))Show(Page::Options);
    else if (Shot==TEXT("KeyMenu") || Shot==TEXT("KeyListening")) {
        Show(Page::Controls); SelectRow(7);
        Capturing=Shot==TEXT("KeyListening");
    } else {
        Show(Page::Play);
        if (Shot==TEXT("PauseDesk"))Show(Page::Title);
        if (Shot==TEXT("DeskTape")) {
            auto* PawnHere=Cast<ADAOperator>(GetPawn());
            if (PawnHere) {
                PawnHere->SetActorLocation(FVector(245,3078,91),false,nullptr,ETeleportType::TeleportPhysics);
                SetControlRotation((FVector(249,3165,87)-FVector(245,3078,161)).Rotation());
            }
        }
    }
}

void ADADesk::CheckDesk() {
    // Consistency with normal play matters. Check a private -userdir using the
    // normal GameUserSettings path. Never run the input test on player settings.
    if(!DATape::PrivateProfile()) {
        UE_LOG(LogTemp,Error,TEXT("DeskCheck requires a private user directory"));
        FPlatformMisc::RequestExitWithStatus(false,1);
        return;
    }
    bool Valid=true;
    auto Check=[&](bool Ok,const TCHAR* What){
        if (!Ok) {UE_LOG(LogTemp,Error,TEXT("DeskCheck failed: %s"),What); Valid=false;}
    };
    auto Cleanup=[&](){
        for(const TCHAR* Suffix:{TEXT("A"),TEXT("B")})UGameplayStatics::DeleteGameInSlot(SlotPrefix+Suffix,0);
    };
    auto* Agent=Cast<ADAOperator>(GetPawn());
    if (ChapterIndex==0 && Agent) {
        Cleanup();
        Arrivals=DATape::Index{};
        Check(Screen==Page::Title && !Started && NightLens.IsValid(),TEXT("live title"));
        Press(EKeys::Escape);
        Check(!Started,TEXT("escape cannot skip arrival"));
        for (const auto Size:{FVector2D(800,600),FVector2D(1920,1080),FVector2D(3440,1440)}) {
            FDeskLayout Title(Page::Title,Size.X,Size.Y);
            Check(!PointMenu(1,1,Size.X,Size.Y,true),TEXT("outside hit"));
            PointMenu(Title.Left+10,Title.Top+Title.Pitch*2.5f,Size.X,Size.Y,true);
            Check(Screen==Page::Controls,TEXT("pointer at aspect ratio"));
            Press(EKeys::Escape);
        }
        Press(EKeys::Enter);
        Press(EKeys::Enter);
        Press(EKeys::MouseScrollUp);
        Check(Capturing && Binding(TEXT("Forward"))==EKeys::W,TEXT("no wheel on held actions"));
        Press(EKeys::Escape);
        SelectRow(7);
        Press(EKeys::Enter);
        Press(EKeys::W);
        Check(Capturing && !Feedback.IsEmpty() && Binding(TEXT("Use"))==EKeys::F,TEXT("binding conflict"));
        Press(EKeys::Escape);
        Press(EKeys::Enter);
        Press(EKeys::MiddleMouseButton);
        Check(!Capturing && Binding(TEXT("Use"))==EKeys::MiddleMouseButton,TEXT("mouse assignment"));
        Press(EKeys::End);
        Check(FirstRow>0 && Row==Keys.Num()+3,TEXT("scroll to back"));
        SelectRow(Keys.Num());Press(EKeys::Right);
        Press(EKeys::Down);Press(EKeys::Right);
        Check(ReverseY && LookSpeed>1.f,TEXT("look controls"));
        FString DiskText;
        const FString Ini=FPaths::GeneratedConfigDir()/FPlatformProperties::PlatformName()/TEXT("GameUserSettings.ini");
        Check(FFileHelper::LoadFileToString(DiskText,*Ini) && DiskText.Contains(TEXT("Use=MiddleMouseButton")) &&
              DiskText.Contains(TEXT("ReverseY=")) && DiskText.Contains(TEXT("Sensitivity=")),TEXT("input written to disk"));
        Press(EKeys::Escape);
        Press(EKeys::Home);
        Press(EKeys::Enter);
        Check(Story && Screen==Page::Play && !NightLens.IsValid() && GetViewTarget()==Agent &&
            DATape::Read(SlotPrefix).Reached==1,TEXT("first arrival"));
        TArray<AActor*> Decks;
        UGameplayStatics::GetAllActorsWithTag(this,TEXT("ShiftPlayer"),Decks);
        Check(Decks.Num()==1 && Rewind,TEXT("working tape and reel"));
        if (Decks.Num()==1) {
            const FVector Stand(245,3078,91);
            Check(Agent->SetActorLocation(Stand,true),TEXT("standing at bench"));
            const auto AimAt=(Decks[0]->GetActorLocation()+FVector(0,0,8)-Agent->Eye->GetComponentLocation()).Rotation();
            SetControlRotation(AimAt);
            Agent->Eye->SetWorldRotation(AimAt);
            Check(Agent->Aim()==Decks[0],TEXT("deck visible past desk lip"));
            Press(Binding(TEXT("Use")));
            Check(!Feedback.IsEmpty() && TapeReady>0 && !Line.Answered,TEXT("on-demand listening"));
        }
        Press(EKeys::Escape);
        Check(Screen==Page::Title && Started && UGameplayStatics::IsGamePaused(this),TEXT("pause"));
        Press(EKeys::End);Press(EKeys::Enter);
        Check(Screen==Page::Quit,TEXT("quit confirmation"));
        Press(EKeys::Escape);Press(EKeys::Escape);
        Check(Screen==Page::Play && !UGameplayStatics::IsGamePaused(this),TEXT("resume"));
        for (int I=1;I<DATape::Count-1;++I)Check(Arrivals.Reach(I,DATape::Torch),TEXT("visit"));
        WriteDesk();
        Check(Arrivals.Reach(DATape::Count-1,DATape::Torch|DATape::Stowed|DATape::Lit|DATape::Left),TEXT("final arrival"));
        auto Data=DATape::Encode(Arrivals);
        Data[9]^=1;
        UGameplayStatics::SaveDataToSlot(Data,SlotPrefix+TEXT("B"),0);
        Check(DATape::Read(SlotPrefix).Reached==DATape::Count-1,TEXT("corrupt newest copy"));
        WriteDesk();
        Check(DATape::Read(SlotPrefix).Reached==DATape::Count,TEXT("restore newest"));
        Started=false;
        Show(Page::Title);
        Press(EKeys::Down);Press(EKeys::Enter);
        Check(Screen==Page::Reels && Row==DATape::Count-1 && FirstRow>0,TEXT("latest visible"));
        Press(EKeys::PageUp);Press(EKeys::Home);
        Check(Row==0 && FirstRow==0,TEXT("first visible"));
        Press(EKeys::Escape);Press(EKeys::Home);
        if (Valid) {
            UE_LOG(LogTemp,Display,TEXT("DeskCheck L000 PASS"));
            Press(EKeys::Enter);return;
        }
    } else if (ChapterIndex==DATape::Count-1 && Agent) {
        Check(Story && Screen==Page::Play && Arrivals.Reached==DATape::Count && Booth.Source==-1,TEXT("continue master"));
        Check(Agent->Carrying() && !Agent->Equipped() && Agent->LampSwitchOn(),TEXT("continue gear"));
        Check(Binding(TEXT("Use"))==EKeys::MiddleMouseButton && ReverseY && LookSpeed>1.f,TEXT("persist input"));
        Show(Page::Controls);SelectRow(Keys.Num()+2);Press(EKeys::Enter);
        Check(Binding(TEXT("Use"))==EKeys::F && !ReverseY && LookSpeed==1.f,TEXT("reset input"));
        if (Valid) {
            UE_LOG(LogTemp,Display,TEXT("DeskCheck L006 PASS"));
            LoadReel(1);return;
        }
    } else if (ChapterIndex==1 && Agent) {
        Check(Story && Arrivals.Reached==DATape::Count && Agent->Carrying() && Agent->Equipped() &&
              !Agent->LampSwitchOn() && DATape::Read(SlotPrefix).Reached==DATape::Count,TEXT("replay with original gear"));
        Check(Binding(TEXT("Use"))==EKeys::F && !ReverseY && LookSpeed==1.f,TEXT("reset persists"));
    } else Check(false,TEXT("unexpected chapter"));
    Cleanup();
    if(Valid)UE_LOG(LogTemp,Display,TEXT("DeskCheck L001 PASS"));
    FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}

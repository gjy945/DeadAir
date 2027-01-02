// Only invoked by the editor's still capture and isolated arrival test.
void ADADesk::PoseDesk(const FString& Shot) {
    if (Shot==TEXT("Title"))return;
    if (Shot==TEXT("FieldView")) {Show(Page::View);SelectRow(DAField::Angle);return;}
    if (Shot==TEXT("RadioKeys")) {Show(Page::Controls);SelectRow(Keys.Num());return;}
    if (Shot==TEXT("LocalRoom") || Shot==TEXT("RelayHost") || Shot==TEXT("RelayGuest")) {
        Show(Page::Room);
        const int32 Slot=Shot==TEXT("LocalRoom")?0:Shot==TEXT("RelayHost")?2:3;
        ReadRoomLink(Slot,true);
        Feedback.Reset();
        PhoneList=Slot?FString::Printf(TEXT("10.79.0.%d"),Slot):FString();
        if(!Slot)SelectRow(1);
        return;
    }
    if (Shot==TEXT("TitleResume") || Shot==TEXT("Recordings")) {
        for (int I=0;I<18;++I)Arrivals.Reach(I,I?DATape::Torch:0);
        if (Shot==TEXT("Recordings"))Show(Page::Reels);
        else {
            Files={{TEXT("Demo1"),TEXT("西楼夜班"),1,18},{TEXT("Demo2"),TEXT("周五联机"),2,4},{TEXT("Demo3"),TEXT("原有存档"),1,1}};
            Show(Page::Library);SelectRow(1);
        }
    } else if (Shot==TEXT("NewCampaign")) {
        NewName=TEXT("西楼夜班");NewDifficulty=2;Show(Page::NewFile);SelectRow(1);
    } else if (Shot==TEXT("PictureMenu"))Show(Page::Options);
    else if (Shot==TEXT("KeyMenu") || Shot==TEXT("KeyListening")) {
        Show(Page::Controls); SelectRow(7);
        Capturing=Shot==TEXT("KeyListening");
    } else {
        Show(Page::Play);
        // All viewpoints stay inside the playable footprint at normal eye height.
        auto HallView=[this](FVector Position,double Pitch,double Yaw) {
            GetPawn()->SetActorLocation(Position,false,nullptr,ETeleportType::TeleportPhysics);
            SetControlRotation(FRotator(Pitch,Yaw,0.));
        };
        if(Shot==TEXT("ReceiverWall"))HallView({836.,2702.,92.},-3.,-51.);
        if(Shot==TEXT("CeilingRun"))HallView({593.,2654.,92.},22.,-4.);
        if(Shot==TEXT("ExtensionPair"))HallView({3974.,1228.,92.},5.,-3.);
        if(Shot==TEXT("TapeIdle") || Shot==TEXT("TapePulse")) {
            HallView({2566.,2592.,92.},-23.,21.);
            Line.Answered=true;
            Line.Quiet=true;
            ApplyExchangePower();
            if(Shot==TEXT("TapePulse"))Use(ExchangeStations.FindRef(TEXT("Recorder")).Get());
        }
        if(Shot==TEXT("CarpetEdge"))HallView({513.,3128.,92.},-27.,-35.);
        if(Shot==TEXT("SleeperAisle"))HallView({699.,2637.,92.},-3.,.7);
        if(Shot==TEXT("Partner") || Shot==TEXT("PartnerLow")) {
            auto* Person=GetWorld()->SpawnActor<ADAOperator>(FVector(609,3076,93),FRotator(0,145,0));
            if(Person) {
                Person->Wear=Shot==TEXT("PartnerLow")?9:0;
                Person->StandIn();
                if(Shot==TEXT("PartnerLow")) {
                    Person->GetCharacterMovement()->bRunPhysicsWithNoController=true;
                    Person->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
                    Person->GetCharacterMovement()->bCrouchMaintainsBaseLocation=true;
                    Person->Crouch();
                    Person->GetCharacterMovement()->Crouch(false);
                }
                GetPawn()->SetActorLocation(FVector(365,3120,92));
                SetControlRotation(FRotator(-12,-8,0));
            }
        }
        if (Shot==TEXT("Backpack") || Shot.StartsWith(TEXT("Held"))) {
            for(auto Item:{DABag::Lamp,DABag::Clock,DABag::Water,DABag::Apple,DABag::Signal,DABag::Water})
                Satchel.Put(Item);
            const auto Kind=Shot==TEXT("HeldWater")?DABag::Water:Shot==TEXT("HeldApple")?DABag::Apple:
                Shot==TEXT("HeldSignal")?DABag::Signal:Shot==TEXT("HeldClock")?DABag::Clock:DABag::Lamp;
            Satchel.Equip(Satchel.Find(Kind));
            SyncPack(false);
            if (Shot==TEXT("Backpack")) {Show(Page::Pack);PackFocus=1;}
        }
        if(Shot==TEXT("Messages")) {
            // The screenshot exercises the live HUD, including line wrapping.
            ClientLetter_Implementation(1,TEXT("听见电话了，我去接。"));
            ClientLetter_Implementation(2,TEXT("我在靠窗的走廊等你。"));
        }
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
    // This state belongs only to this one private editor test process. Cross
    // real map and listen-server boundaries with the normal player actions.
    static int32 Pass=0;
    static FString SoloPrefix,HostPrefix;
    const auto Lobby=NightLens.IsValid();
    if(Lobby && Pass==0) {
        Cleanup();
        Arrivals=DATape::Index{};
        Check(Screen==Page::Title && !Started && NightLens.IsValid(),TEXT("live title"));
        Press(EKeys::Escape);
        Check(!Started,TEXT("escape cannot skip arrival"));
        FString Parsed;
        Check(UDANightShift::Endpoint(TEXT(" 172.16.0.163 "),Parsed) && Parsed==TEXT("172.16.0.163:7777"),TEXT("virtual LAN IP"));
        Check(UDANightShift::Endpoint(TEXT("192.168.002.01:34781"),Parsed) && Parsed==TEXT("192.168.2.1:34781"),TEXT("explicit port"));
        for(auto* Value:{TEXT(""),TEXT("127.0.0.1?listen"),TEXT("0.0.0.0"),TEXT("127.0.0.1:"),TEXT("172.16.999.5"),
            TEXT("172.16..5"),TEXT("224.1.1.1"),TEXT("10.0.0.1:65536"),TEXT("192.168.0.1/L000"),TEXT("127.0.0.1:0")})
            Check(!UDANightShift::Endpoint(Value,Parsed),TEXT("reject bad destination"));
        SelectRow(1);Press(EKeys::Enter);
        Check(InRoom() && !Started && !InCrew(),TEXT("private LAN page"));
        ReadRoomLink(DARoomLink::None,false);
        ReadRoomLink(3,false);
        Check(AutoRoom && Row==2 && RoomAddress==TEXT("10.79.0.2") && PhoneList.StartsWith(TEXT("10.79.0.3")),
            TEXT("guest sees a ready address, no automatic travel"));
        SelectRow(1);Press(EKeys::Enter);Press(EKeys::One);
        Check(!AutoRoom && Editing && RoomAddress==TEXT("1"),TEXT("typing replaces a suggested endpoint"));
        ReadRoomLink(4,false);
        Check(RoomAddress==TEXT("1") && !AutoRoom,TEXT("manual endpoint retained"));
        ReadRoomLink(4,true);
        Check(AutoRoom && !Editing && Row==2 && RoomAddress==TEXT("10.79.0.2"),TEXT("explicit tunnel refresh"));
        ReadRoomLink(DARoomLink::Conflict,true);
        Check(!AutoRoom && RoomAddress.IsEmpty() && !Feedback.IsEmpty(),TEXT("conflicting profiles cannot autojoin"));
        ReadRoomLink(DARoomLink::Host,true);
        Check(Row==0 && !AutoRoom && PhoneList.StartsWith(TEXT("10.79.0.2")),TEXT("host selection and room IP"));
        ReadRoomLink(5,true);
        ReadRoomLink(DARoomLink::None,true);
        Check(!AutoRoom && RoomAddress.IsEmpty() && !GetGameInstance<UDANightShift>()->Calling,
            TEXT("lost tunnel clears suggestion without dialing"));
        Press(EKeys::F5);
        Check(RoomLink==DARoomLink::Active() && InRoom(),TEXT("refresh reads local interfaces"));
        ReadRoomLink(DARoomLink::None,false);
        for(FKey Key:{EKeys::One,EKeys::Seven,EKeys::Two,EKeys::Period,EKeys::NumPadOne,EKeys::NumPadSix,
            EKeys::Decimal,EKeys::Zero,EKeys::Period,EKeys::One,EKeys::Six,EKeys::Five,EKeys::BackSpace,EKeys::Three})Press(Key);
        Check(Editing && RoomAddress==TEXT("172.16.0.163"),TEXT("address entry and correction"));
        Press(EKeys::Delete);Press(EKeys::Enter);
        Check(!Feedback.IsEmpty() && InRoom(),TEXT("no travel to malformed address"));
        Press(EKeys::Escape);Press(EKeys::Escape);Press(EKeys::Home);
        // Probe both title layouts without starting the external program.
        {
            const FString PriorEntry=UpdateEntry;
            const DATape::Index PriorArrivals=Arrivals;
            Arrivals.Reach(0,0);
            UpdateEntry=TEXT("MenuLayoutProbe");
            const auto UpdatedRows=Lines();
            Check(UpdatedRows.Num()==7 && UpdatedRows[5]==TEXT("检查更新") &&
                UpdatedRows[1]==TEXT("局域网联机") && UpdatedRows[6]==TEXT("退出游戏"),TEXT("update row preserves room and quit"));
            for (const auto Size:{FVector2D(800,600),FVector2D(1920,1080),FVector2D(3440,1440)}) {
                const FDeskLayout Title(Page::Title,Size.X,Size.Y,UpdatedRows.Num());
                for(int I=0;I<UpdatedRows.Num();++I) {
                    PointMenu(Title.Left+10,Title.Top+Title.Pitch*(I+.5f),Size.X,Size.Y,false);
                    Check(Row==I,TEXT("title update pointer alignment"));
                }
            }
            UpdateEntry=PriorEntry;
            Arrivals=PriorArrivals;
            SelectRow(0);
        }
        for (const auto Size:{FVector2D(800,600),FVector2D(1920,1080),FVector2D(3440,1440)}) {
            FDeskLayout Title(Page::Title,Size.X,Size.Y);
            Check(!PointMenu(1,1,Size.X,Size.Y,true),TEXT("outside hit"));
            PointMenu(Title.Left+10,Title.Top+Title.Pitch*3.5f,Size.X,Size.Y,true);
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
        Check(FirstRow>0 && Row==Keys.Num()+2,TEXT("scroll to back"));
        Press(EKeys::Escape);SelectRow(4);Press(EKeys::Enter);
        Check(Screen==Page::View && Lines().Num()==DAField::Back+1,TEXT("camera page from title"));
        for(int I=0;I<DAField::Reset;++I) {SelectRow(I);Press(EKeys::Right);}
        Check(FieldPrefs.Reverse && FieldPrefs.Gain>1.f && FieldPrefs.X>1.f && FieldPrefs.Y>1.f && FieldPrefs.Zoom>1.f &&
            FieldPrefs.Car>1.f && FieldPrefs.Fov==84 && FieldPrefs.Roll==14 && FieldPrefs.Reticle>1.f && FieldPrefs.FootVolume>1.f,TEXT("camera controls"));
        const FDeskLayout CameraPage(Page::View,1600,900);
        PointMenu(CameraPage.Left+333,CameraPage.Top+CameraPage.Pitch*(DAField::Horizontal+.5f),1600,900,true);
        Check(FMath::IsNearlyEqual(FieldPrefs.X,1.f) && FieldPrefs.Y>1.f,TEXT("left arrow only affects horizontal"));
        Press(EKeys::Escape);SelectRow(3);Press(EKeys::Enter);
        SelectRow(Keys.Num());
        Check(Binding(TEXT("Message"))==EKeys::Enter && Binding(TEXT("Transmit"))==EKeys::V,TEXT("radio defaults"));
        Press(EKeys::Right);Check(RadioMode==1,TEXT("hands free"));
        Press(EKeys::Right);Check(RadioMode==2,TEXT("quiet radio"));
        Press(EKeys::Left);Check(RadioMode==1,TEXT("restore hands free"));
        FString DiskText;
        const FString Ini=FPaths::GeneratedConfigDir()/FPlatformProperties::PlatformName()/TEXT("GameUserSettings.ini");
        Check(FFileHelper::LoadFileToString(DiskText,*Ini) && DiskText.Contains(TEXT("Use=MiddleMouseButton")) &&
              DiskText.Contains(TEXT("ReverseY=")) && DiskText.Contains(TEXT("Sensitivity=")),TEXT("input written to disk"));
        Press(EKeys::Escape);
        SelectRow(2);Press(EKeys::Enter);
        UGameUserSettings* Settings=GEngine->GetGameUserSettings();
        const auto Opening=Settings->ScalabilityQuality;
        const bool OriginalSync=Settings->IsVSyncEnabled();
        const float OriginalCap=Settings->GetFrameRateLimit();
        Check(Screen==Page::Options && !Picture.Dirty() && Lines().Num()==DAPicture::Return+1,
            TEXT("all picture controls visible"));
        for(const auto Size:{FVector2D(800,600),FVector2D(1920,1080),FVector2D(3440,1440)}) {
            const FDeskLayout Layout(Page::Options,Size.X,Size.Y);
            const float HitY=Layout.Top+Layout.Pitch*.5f;
            const auto Before=Picture.Current;
            PointMenu(Layout.Left+333*Layout.Scale,HitY,Size.X,Size.Y,true);
            Check(Row==0 && Picture.Current!=Before,TEXT("left preset arrow"));
            PointMenu(Layout.Left+515*Layout.Scale,HitY,Size.X,Size.Y,true);
            Check(Layout.Hit(Layout.Left,HitY+Layout.Pitch*int(DAPicture::Return),0,Lines().Num())==DAPicture::Return,
                  TEXT("save row inside viewport"));
        }
        for(int I=0;I<3 && Picture.Current.Profile()!=DAPicture::Cinema;++I)Press(EKeys::Right);
        Press(EKeys::Left);
        Check(Picture.Current.Profile()==DAPicture::Balanced && Settings->GetGlobalIlluminationQuality()==3 &&
            Settings->GetShadowQuality()==3 && Settings->GetReflectionQuality()==4 &&
            Settings->ScalabilityQuality.ResolutionQuality==100,TEXT("native balanced preview"));
        Press(EKeys::Left);
        Check(Picture.Current.Profile()==DAPicture::Smooth && Settings->GetViewDistanceQuality()==4 &&
            Settings->ScalabilityQuality.ResolutionQuality==75,TEXT("voluntary performance preview"));
        SelectRow(DAPicture::Limit);Press(EKeys::Right);
        SelectRow(DAPicture::VSync);Press(EKeys::Enter);
        Check(Picture.Dirty() && Settings->IsVSyncEnabled()!=OriginalSync && Settings->GetFrameRateLimit()!=OriginalCap,
            TEXT("frame pacing preview"));
        FString PreviewDisk;
        Check(FFileHelper::LoadFileToString(PreviewDisk,*Ini) && PreviewDisk==DiskText,TEXT("preview leaves profile on disk untouched"));
        Press(EKeys::Escape);
        Check(Screen==Page::Title && Row==2 && Settings->ScalabilityQuality==Opening &&
            Settings->IsVSyncEnabled()==OriginalSync && Settings->GetFrameRateLimit()==OriginalCap,TEXT("cancel preview"));
        Press(EKeys::Enter);
        for(int I=0;I<3 && Picture.Current.Profile()!=DAPicture::Balanced;++I)Press(EKeys::Left);
        SelectRow(DAPicture::Resolution);Press(EKeys::Left);
        Check(Picture.Current.Profile()==DAPicture::Custom && Settings->ScalabilityQuality.ResolutionQuality==95,TEXT("adjust scale independently"));
        Press(EKeys::F);
        Check(Screen==Page::Title && FFileHelper::LoadFileToString(PreviewDisk,*Ini) &&
            PreviewDisk.Contains(TEXT("sg.ResolutionQuality=95")) && PreviewDisk.Contains(TEXT("Use=MiddleMouseButton")),
            TEXT("confirm writes quality and keeps input"));
        Press(EKeys::Enter);Press(EKeys::Right);
        Check(Picture.Dirty(),TEXT("preview from a custom profile"));
        Show(Page::Title);
        Check(Settings->ScalabilityQuality.ResolutionQuality==95 && Settings->GetShadowQuality()==3,TEXT("interrupted menu restores preview"));
        Press(EKeys::Home);
        Press(EKeys::Enter);
        Check(Screen==Page::Library && Files.IsEmpty() && !Started,TEXT("start opens an empty shelf"));
        DATape::Index OriginalTape;
        OriginalTape.Reach(0,0);
        Check(DATape::Write(LibraryRoot,OriginalTape),TEXT("legacy save"));
        DACampaign::Record Temp;
        Check(!DACampaign::Create(LibraryRoot,TEXT("  "),0,Temp) &&
            !DACampaign::Create(LibraryRoot,TEXT("非法"),4,Temp),TEXT("invalid names and difficulty"));
        Check(DACampaign::Create(LibraryRoot,TEXT("临时档"),0,Temp) &&
            !DACampaign::Create(LibraryRoot,TEXT("临时档"),1,Temp),TEXT("duplicate rejected"));
        Check(!DACampaign::Erase(LibraryRoot,{TEXT("../"),TEXT("invalid")}),TEXT("reject a foreign prefix"));
        BrowseFiles(false);
        const int32 Entry=Files.IndexOfByPredicate([&](const auto& F){return F.Prefix==Temp.Prefix;});
        Check(Files.Num()==2 && Entry>=0,TEXT("legacy and named saves"));
        SelectRow(Entry+1);Press(EKeys::Enter);SelectRow(2);Press(EKeys::Enter);
        Check(Screen==Page::DeleteFile && !Row,TEXT("cancel by default"));
        Press(EKeys::Enter);
        Check(Screen==Page::File && DATape::Read(Temp.Prefix).Reached==1,TEXT("cancel leaves save intact"));
        SelectRow(2);Press(EKeys::Enter);Press(EKeys::Down);Press(EKeys::Enter);
        Check(Screen==Page::Library && Files.Num()==1 && Files[0].Prefix==LibraryRoot &&
            !DATape::Read(Temp.Prefix).Reached,TEXT("delete selected only"));
        Press(EKeys::Home);Press(EKeys::Enter);
        Check(Screen==Page::NewFile && NewDifficulty==1,TEXT("new file"));
        Check(ProbeName(),TEXT("Slate commits a Chinese name without activating another row"));
        SelectRow(1);Press(EKeys::Right);
        Check(NewDifficulty==2,TEXT("difficulty right"));
        Press(EKeys::Down);
        if(Valid) {Pass=1;Press(EKeys::Enter);return;}
    } else if (ChapterIndex==0 && Agent && Pass==1) {
        SoloPrefix=SlotPrefix;
        Check(Difficulty==2 && SlotPrefix!=LibraryRoot && DATape::Read(LibraryRoot).Reached==1,TEXT("named difficulty and legacy unaffected"));
        Check(Story && Screen==Page::Play && !NightLens.IsValid() && GetViewTarget()==Agent &&
            DATape::Read(SlotPrefix).Reached==1,TEXT("first arrival"));
        TestIntercom();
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
        using Gear=DABag::Kind;
        Check(Supplies.Num()==3 && GearAudio.Num()==5 && GearModels.Num()==6 && GearPhotos.Num()==6,
              TEXT("real bench supplies, sounds and icons"));
        for(int I=1;I<GearModels.Num();++I)Check(GearModels[I] && GearPhotos[I],TEXT("loaded gear"));
        Check(Binding(TEXT("Pack"))==EKeys::B && Binding(TEXT("Second"))==EKeys::Two &&
              Binding(TEXT("Third"))==EKeys::Three,TEXT("pack defaults"));
        for(auto Which:{Gear::Water,Gear::Apple,Gear::Clock}) {
            AActor* Item=nullptr;
            for(auto& Pair:Supplies)if(Pair.Value==Which)Item=Pair.Key.Get();
            Check(Item!=nullptr,TEXT("desk pickup exists"));
            if(!Item)continue;
            const FVector Mid=Item->GetActorLocation()+FVector(0,0,GearModels[Which]->GetBounds().Origin.Z);
            const auto LookAt=(Mid-Agent->Eye->GetComponentLocation()).Rotation();
            SetControlRotation(LookAt);
            Agent->Eye->SetWorldRotation(LookAt);
            Check(Agent->Aim()==Item,ItemName(Which));
            Press(Binding(TEXT("Use")));
            SetControlRotation(FRotator(-19,-90,0));
            Agent->Eye->SetWorldRotation(GetControlRotation());
            Check(Item->IsHidden() && Satchel.Find(Which)>=0,TEXT("single press pickup"));
        }
        TArray<AActor*> Lamps;
        UGameplayStatics::GetAllActorsWithTag(this,TEXT("Torch"),Lamps);
        if(Lamps.Num()==1) {
            const auto Before=Satchel;
            while(Satchel.Put(Gear::Water)>=0) {}
            Use(Lamps[0]);
            Check(!Lamps[0]->IsHidden() && Lamps[0]->GetActorEnableCollision() &&
                Satchel.Find(Gear::Lamp)<0,TEXT("full pack leaves pickup"));
            Satchel=Before;
            Use(Lamps[0]);
        }
        Check(Satchel.Item[3]==Gear::Lamp && Agent->Carrying() && !Agent->Equipped(),TEXT("overflow to bag"));
        Press(EKeys::B);
        Check(Screen==Page::Pack && UGameplayStatics::IsGamePaused(this),TEXT("bag opens"));
        Press(EKeys::Right);Press(EKeys::Enter);Press(EKeys::Left);Press(EKeys::Enter);
        Press(EKeys::SpaceBar);Press(EKeys::B);
        Check(Screen==Page::Play && Agent->Equipped() && Satchel.Item[3]==Gear::Water,TEXT("swap from grid"));
        Press(Binding(TEXT("Switch")));
        Check(Agent->Lit(),TEXT("real torch"));
        Press(EKeys::Two);Press(Binding(TEXT("Switch")));
        Check(!Agent->Lit() && Satchel.Item[1]==Gear::Empty && Fed==25,TEXT("apple consumed"));
        Press(EKeys::B);Press(EKeys::Right);Press(EKeys::SpaceBar);Press(EKeys::Escape);
        Agent->Stamina=.12f;
        Press(Binding(TEXT("Switch")));
        Check(Agent->Stamina==1 && Satchel.Item[1]==Gear::Empty,TEXT("drink"));
        Press(EKeys::Three);
        Check(Agent->Prop->GetStaticMesh()==GearModels[Gear::Clock] && !Agent->Lit(),TEXT("held clock"));
        Press(Binding(TEXT("Switch")));
        TickGear(1.9f);
        Check(Ringer.Landed && Ringer.NextRing>0 && Satchel.Item[2]==Gear::Empty,TEXT("clock landing and ring"));
        Satchel.Put(Gear::Signal);Press(EKeys::Two);Press(Binding(TEXT("Switch")));
        TickGear(1.65f);
        Check(!LightBait().IsZero() && BeaconLight.Light.IsValid() && Satchel.Item[1]==Gear::Empty,
              TEXT("signal lights only after landing"));
        TickGear(26.f);
        Check(!Ringer.Body.IsValid() && LightBait().IsZero() && Fed==0,TEXT("effects expire"));
        DATape::Index Original,Imported;
        Original.Reach(0,0);
        Original.Reach(1,DATape::Torch|DATape::Lit|DATape::Stowed);
        Check(DATape::Decode(DATape::Encode(Original,1),Imported) &&
            Imported.Loadouts[1].Item[0]==Gear::Lamp && Imported.Loadouts[1].Held()==Gear::Empty,TEXT("v1 save migration"));
        auto Invalid=Original;
        Invalid.Loadouts[1].Item[4]=Gear::Lamp;
        Check(!DATape::Decode(DATape::Encode(Invalid),Imported),TEXT("reject duplicate serialized lamp"));
        Check(DATape::ArrivalBag(1,TEXT("?Torch?Kit=0056000000000"))==DABag::State::Legacy(true,false),
            TEXT("invalid travel byte"));
        if(Valid)UE_LOG(LogTemp,Display,TEXT("PackCheck L000 PASS"));
        Press(EKeys::Escape);
        Check(Screen==Page::Title && Started && UGameplayStatics::IsGamePaused(this),TEXT("pause"));
        SelectRow(3);Press(EKeys::Enter);
        Check(Screen==Page::View && FieldPrefs.Roll==14 && FieldPrefs.Fov==84,TEXT("camera from pause"));
        FMinimalViewInfo Actual;
        Agent->CalcCamera(0.f,Actual);
        Check(Actual.FOV==84.f && Agent->GetCharacterMovement()->GravityScale==DAField::Gravity &&
            Agent->GetCharacterMovement()->JumpZVelocity==DAField::Launch,TEXT("gameplay camera and jump settings"));
        Press(EKeys::Escape);Press(EKeys::End);Press(EKeys::Enter);
        Check(Screen==Page::Quit,TEXT("quit confirmation"));
        Press(EKeys::Escape);Press(EKeys::Escape);
        Check(Screen==Page::Play && !UGameplayStatics::IsGamePaused(this),TEXT("resume"));
        for (int I=1;I<DATape::Count-1;++I)Check(Arrivals.Reach(I,DATape::Torch),TEXT("visit"));
        WriteDesk();
        DABag::State FinalBag;
        FinalBag.Item[2]=Gear::Signal;
        FinalBag.Item[9]=Gear::Lamp;
        FinalBag.Item[11]=Gear::Apple;
        FinalBag.Hand=2;
        Check(Arrivals.Reach(DATape::Count-1,DATape::Torch|DATape::Stowed|DATape::Lit|DATape::Left,FinalBag),TEXT("final arrival"));
        auto Data=DATape::Encode(Arrivals);
        Data[9]^=1;
        UGameplayStatics::SaveDataToSlot(Data,SlotPrefix+TEXT("B"),0);
        Check(DATape::Read(SlotPrefix).Reached==DATape::Count-1,TEXT("corrupt newest copy"));
        WriteDesk();
        Check(DATape::Read(SlotPrefix).Reached==DATape::Count,TEXT("restore newest"));
        if(Valid) {Pass=2;FrontDoor();return;}
    } else if(Lobby && Pass==2) {
        Press(EKeys::Enter);
        SelectRow(Files.IndexOfByPredicate([](const auto& F){return F.Prefix==SoloPrefix;})+1);
        Press(EKeys::Enter);
        Check(Screen==Page::File && Arrivals.Reached==DATape::Count,TEXT("reopened named save"));
        Press(EKeys::Down);Press(EKeys::Enter);
        Check(Screen==Page::Reels && Row==DATape::Count-1 && FirstRow>0,TEXT("latest visible"));
        Press(EKeys::PageUp);Press(EKeys::Home);
        Check(Row==0 && FirstRow==0,TEXT("first visible"));
        Press(EKeys::Escape);Press(EKeys::Home);
        if (Valid) {
            Pass=3;
            UE_LOG(LogTemp,Display,TEXT("DeskCheck L000 PASS"));
            Press(EKeys::Enter);
            // A travel request is already pending. A final uncommitted change
            // must not leak to the next controller or override the saved one.
            Show(Page::Options);Press(EKeys::Right);
            return;
        }
    } else if (ChapterIndex==DATape::Count-1 && Agent && Pass==3) {
        Check(Story && Screen==Page::Play && Arrivals.Reached==DATape::Count && Booth.Source==-1,TEXT("continue master"));
        Check(Agent->Carrying() && !Agent->Equipped() && Agent->LampSwitchOn() &&
              Satchel.Held()==DABag::Signal && Satchel.Item[9]==DABag::Lamp && Satchel.Item[11]==DABag::Apple &&
              Agent->Prop->IsVisible(),TEXT("continue grid, switch and right hand"));
        Check(Binding(TEXT("Use"))==EKeys::MiddleMouseButton && FieldPrefs.Reverse && FieldPrefs.Gain>1.f && FieldPrefs.Roll==14 && FieldPrefs.Fov==84 && FieldPrefs.FootVolume>1.f,TEXT("persist input"));
        Show(Page::Options);
        Check(Picture.Current.Profile()==DAPicture::Custom && Picture.Current.Image.Scale==95 &&
            GEngine->GetGameUserSettings()->GetGlobalIlluminationQuality()==3,TEXT("travel rolls back unsaved picture"));
        Press(EKeys::Right);Press(EKeys::End);Press(EKeys::Enter);
        Check(Screen==Page::Title && GEngine->GetGameUserSettings()->GetShadowQuality()==4 &&
            GEngine->GetGameUserSettings()->ScalabilityQuality.ResolutionQuality==100,TEXT("save from last row"));
        UE_LOG(LogTemp,Display,TEXT("DeskCheck live picture, rollback, travel and save PASS"));
        Show(Page::Controls);Check(RadioMode==1,TEXT("persist radio"));SelectRow(Keys.Num()+1);Press(EKeys::Enter);
        Check(RadioMode==0 && FieldPrefs.Reverse,TEXT("reset radio keeps camera"));
        Show(Page::View);SelectRow(DAField::Reset);Press(EKeys::Enter);
        Check(FieldPrefs.Roll==13 && FieldPrefs.Fov==83 && FieldPrefs.FootVolume==1,TEXT("restore camera defaults"));
        Check(Binding(TEXT("Use"))==EKeys::F && !FieldPrefs.Reverse && FieldPrefs.Gain==1.f && FieldPrefs.Roll==13 && FieldPrefs.Fov==83,TEXT("reset input"));
        if (Valid) {
            UE_LOG(LogTemp,Display,TEXT("DeskCheck L006 PASS"));
            LoadReel(1);return;
        }
    } else if (ChapterIndex==1 && Agent && Pass==3) {
        Check(Story && Arrivals.Reached==DATape::Count && Agent->Carrying() && Agent->Equipped() &&
              !Agent->LampSwitchOn() && DATape::Read(SlotPrefix).Reached==DATape::Count,TEXT("replay with original gear"));
        Check(Binding(TEXT("Use"))==EKeys::F && !FieldPrefs.Reverse && FieldPrefs.Gain==1.f && FieldPrefs.Roll==13 && FieldPrefs.Fov==83,TEXT("reset persists"));
        if(Valid) {Pass=4;FrontDoor();return;}
    } else if(Lobby && Pass==4) {
        SelectRow(1);Press(EKeys::Enter);
        SelectRow(0);Press(EKeys::Enter);
        Check(Screen==Page::Library && HostFile && Files.Num()==2,TEXT("host sees same saves"));
        SelectRow(Files.IndexOfByPredicate([](const auto& F){return F.Prefix==SoloPrefix;})+1);
        Press(EKeys::Enter);SelectRow(1);Press(EKeys::Enter);
        if(Valid) {Pass=5;SelectRow(1);Press(EKeys::Enter);return;}
    } else if(Pass==5 && ChapterIndex==1) {
        Check(GetNetMode()==NM_ListenServer && HasAuthority() && Story && SlotPrefix==SoloPrefix &&
            Difficulty==2 && Satchel.Held()==DABag::Lamp && Arrivals.Reached==DATape::Count,TEXT("single to host restores kit"));
        if(Valid) {Pass=6;HangUp();return;}
    } else if(Lobby && Pass==6) {
        BrowseFiles(true);SelectRow(0);ActivateRow(1);
        CloseName();NewName=TEXT("联机 A");NewDifficulty=0;SelectRow(2);
        if(Valid) {Pass=7;ActivateRow(1);return;}
    } else if(Pass==7 && ChapterIndex==0) {
        HostPrefix=SlotPrefix;
        Check(InCrew() && Difficulty==0 && HostPrefix!=SoloPrefix && Story,TEXT("fresh host"));
        Satchel.Put(DABag::Water);
        if(Valid) {Pass=8;ShiftTo(TEXT("/Game/Generated/L001"));return;}
    } else if(Pass==8 && ChapterIndex==1) {
        Check(InCrew() && DATape::Read(HostPrefix).Reached==2 && Satchel.Find(DABag::Water)>=0,TEXT("host checkpoint"));
        if(Valid) {Pass=9;HangUp();return;}
    } else if(Lobby && Pass==9) {
        Press(EKeys::Enter);
        SelectRow(Files.IndexOfByPredicate([](const auto& F){return F.Prefix==HostPrefix;})+1);
        Press(EKeys::Enter);
        if(Valid) {Pass=10;Press(EKeys::Enter);return;}
    } else if(Pass==10 && ChapterIndex==1) {
        Check(!InCrew() && Story && Difficulty==0 && Satchel.Find(DABag::Water)>=0 &&
            DATape::Read(SoloPrefix).Reached==DATape::Count && DATape::Read(LibraryRoot).Reached==1,
            TEXT("host to single and independent progress"));
        for(const auto& File:DACampaign::List(LibraryRoot))
            Check(DACampaign::Erase(LibraryRoot,File),TEXT("delete campaign"));
        Check(DACampaign::List(LibraryRoot).IsEmpty(),TEXT("empty shelf after clean"));
        if(Valid)UE_LOG(LogTemp,Display,TEXT("CampaignCheck single-host-single PASS"));
    } else Check(false,TEXT("unexpected chapter"));
    Cleanup();
    if(Valid)UE_LOG(LogTemp,Display,TEXT("DeskCheck L001 PASS"));
    FPlatformMisc::RequestExitWithStatus(false,Valid?0:1);
}

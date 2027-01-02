#include "DAPursuer.h"
#include "ExchangeBays.h"

#if WITH_EDITOR
#include "Components/PoseableMeshComponent.h"

// Fixtures use the real generated maps. Only the test starts are placed by
// hand. Pursuit, turning, hearing and all subsequent movement use game code.
bool ADAPursuer::Exercise() {
    if (!Ready()) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* What) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("HuntCheck failure: %s"),What);
        Valid&=Pass;
    };
    auto At=[](FVector Feet){return FPrey{Feet,Feet+FVector(0,0,160)};};
    const FPrey Hidden=At(FVector(10000,10000,0));
    const FVector Start=bStair ? FVector(1200,1200,-1440) : bTheatre ? FVector(655,-904,0) : bStreet ? FVector(2440,0,0) : bHound ? FVector(1660,2160,0) : bKeeper ? FVector(1760,2060,0) : FVector(930,2640,0);
    auto Reset=[&](FVector Position, double Yaw=0) {
        SetActorLocationAndRotation(Position,FRotator(0,Yaw,0));
        Speed=TimeLeft=Replan=0;
        Warnings.Reset();bBracing=false;Approach=0;
        RoarDelay=VoiceDelay=1000;
        Hold=Resolve=Flight=FlashWindow=0;
        PreviousLight=false;
        Mode=ETrack::Patrol;
        Goal=Circuit[1];
        Stop=1;
        bDirty=true;
    };
    Reset(Start);
    const FPrey Front=At(Start+FVector(450,0,0));
    Require(Sees(Front),TEXT("forward sight"));
    Require(!Sees(At(Start-FVector(290,0,0))),TEXT("rear blind spot"));
    if (bStair) {
        Require(!Sees(At({1290,1200,-480})),TEXT("upper landing hides the player"));
        Require(!Route.Free({1200,1200,-1440},{1200,1200,-480}),TEXT("shaft is not a climbable shortcut"));
        Require(!Route.Free({0,0,-1920},{-432,0,-1920}),TEXT("grille excludes the hound"));
        TArray<FVector> Bridge;
        FVector Previous(0,0,-960);
        const FVector Across(1200,1200,-1440);
        bool Crossing=Route.Path(Previous,Across,Bridge);
        double Length=0.;
        for (const auto& P:Bridge) {
            Length+=FVector::Dist(Previous,P);
            Previous=P;
        }
        UE_LOG(LogTemp,Display,TEXT("HuntCheck crossing length=%.2f last=%s"),Length,*Previous.ToString());
        if (Length>=1860.) {
            for (int J=0;J<=30;++J) {
                const double D=J*40.;
                FVector P(D,D,-960.-FMath::Clamp(D-200.,0.,800.)*.6);
                const bool Supported=Route.Floor(P);
                if (!Supported || !Route.Free(P,P)) UE_LOG(LogTemp,Display,TEXT("HuntCheck obstruction %s floor=%d"),*P.ToString(),Supported);
            }
        }
        Require(Crossing && Length>1700. && Length<1860. && Previous.Equals(Across,5.),TEXT("shorter suspended route"));
    } else if (bTheatre) {
        auto Far=At(Start+FVector(1090,0,0));
        Require(!Sees(Far),TEXT("dark aisle"));
        Far.Lamp=true;
        Require(Sees(Far),TEXT("torch exposes player in aisle"));
        Reset({940,-896,0},-90);
        Require(!Sees(At({940,-1320,0})),TEXT("closed auditorium door blocks sight"));
        Require(!Route.Free({940,-895,0},{940,-1250,0}),TEXT("closed auditorium door blocks pursuit"));
    } else if (bStreet) {
        FPrey Far=At(Start+FVector(1250,0,0));
        Far.Dark=true;
        Require(!Sees(Far),TEXT("shadow conceals distant player"));
        Far.Lamp=true;
        Require(Sees(Far),TEXT("torch exposes distant player"));
        Reset({2050,-830,3},-90);
        Require(!Sees(At({2050,-1490,40})),TEXT("facade occludes street"));
        Require(!Route.Free({1980,-1040,3},{1980,-1500,40}),TEXT("closed threshold"));
    } else if (bHound) {
        Reset({2450,2150,0});
        Require(!Sees(At({3020,2150,0})),TEXT("firewall blocks sight"));
        Require(Route.Free({2360,3080,0},{3180,3080,0}),TEXT("low duct fits hound"));
        Require(!Route.Free({2400,2120,0},{3190,2120,0}),TEXT("cannot cross firewall"));
    } else if (bKeeper) {
        Reset({2630,2050,0},90);
        Require(Sees(At({2630,2530,0})),TEXT("head above workbench"));
        Reset({1510,1410,0},90);
        Require(!Sees(At({1510,1740,0})),TEXT("masonry blocks sight"));
        const FVector Fork(1950,2100,0);
        Reset({3000,2100,0},180);
        Hear(Fork,2280.f);
        Require(Mode==ETrack::Listen && Goal.Equals(Fork,1.),TEXT("heard the chain"));
        bool Walked=true;
        int Frames=0;
        while(Mode==ETrack::Listen && Frames++<480) {
            const auto Prev=GetActorLocation();
            Advance(1.f/60,Hidden);
            Walked&=FVector::Dist2D(Prev,GetActorLocation())<=262./60.+.01;
        }
        const double Miss=FVector::Dist2D(Fork,GetActorLocation());
        Require(Mode==ETrack::Search && Miss<135. && Walked,TEXT("walk to unloaded fork and search"));
        UE_LOG(LogTemp,Display,TEXT("GantryCheck chain heard, approach in %d frames, offset %.1f cm"),Frames,Miss);
        Reset(Start);
        Advance(1.f/60,Front);
        const FVector Chase=Goal;
        Hear(Fork,2280.f);
        Require(Pursuing() && Goal.Equals(Chase,1.),TEXT("chain cannot pull keeper off a visible target"));
    } else {
        Reset({960,2640,0},-90);
        Require(!Sees(At({960,2160,0})),TEXT("partition blocks sight"));
    }
    if(bExchange) {
        int Count=0;
        for(auto Bay:DAExchange::Recesses) {
            FVector P(Bay.X*240.,Bay.Y*240.,0);
            TArray<FVector> Steps;
            if(Route.Floor(P) && FMath::Abs(P.Z)<1. && Route.Free(P,P) &&
               Route.Path(Start,P,Steps) && Steps.Num() && FVector::Dist(Steps.Last(),P)<70.)++Count;
            else UE_LOG(LogTemp,Error,TEXT("Exchange inaccessible bay %d,%d"),Bay.X,Bay.Y);
        }
        Require(Count==int(UE_ARRAY_COUNT(DAExchange::Recesses)),TEXT("playable corner bays"));
        Require(Route.Free({720,2640,0},{720,2400,0}) && Route.Free({1200,2640,0},{1200,2400,0}),
            TEXT("entry phone lateral escape lanes"));
        Require(!Route.Free({4320,240,0},{4800,240,0}),TEXT("no bypass through paper lift"));
        UE_LOG(LogTemp,Display,TEXT("HuntCheck new bays reachable %d"),Count);

        // Follow the actual capsule around the circuit, including the paths
        // between stops. Checking waypoint distances alone misses shortcuts
        // through the entrance after a corner has been widened.
        Reset(Circuit[0],(Circuit[1]-Circuit[0]).Rotation().Yaw);
        const FPrey Arrival=At({480,3120,0});
        const FVector Phone(960,2640,0);
        const FVector PhoneLane[]={{480,2890,0},{675,2690,0},{835,2650,0},Phone};
        double Nearest=DBL_MAX;
        int Laps=0;
        bool Clear=true;
        for(int Frame=0;Frame<2400 && Clear;++Frame) {
            const int Previous=Stop;
            Clear=!Advance(.05f,Arrival) && Mode==ETrack::Patrol;
            if(Previous==0 && Stop==1)++Laps;
            for(const FVector& Spot:PhoneLane) {
                Nearest=FMath::Min(Nearest,FVector::Dist2D(GetActorLocation(),Spot));
                if(Sees(At(Spot)))Clear=false;
            }
            Hear(Phone,1150.f);
            Clear&=Mode==ETrack::Patrol;
        }
        UE_LOG(LogTemp,Display,TEXT("HuntCheck first call laps=%d closest=%.1f clear=%d at %s"),
            Laps,Nearest,Clear,*GetActorLocation().ToString());
        Require(Clear && Laps>=1,TEXT("unprovoked patrol clears spawn and handset for two minutes"));
        Reset({1440,2640,0},180);
        Require(Sees(At(Phone)),TEXT("no immunity at handset"));
        Reset({1440,2640,0});
        Hear(Phone,1830.f);
        Require(Investigating(),TEXT("the entrance carries sprint noise"));
    }
    int32 Excursions=0;
    for (int32 I=0;I<Circuit.Num();++I) {
        const FVector To=Circuit[(I+1)%Circuit.Num()];
        TArray<FVector> Plan;
        FVector From=Circuit[I];
        bool Pass=Route.Path(From,To,Plan) && !Plan.IsEmpty();
        for(const FVector& Step:Plan) {
            Pass&=Route.Free(From,Step);
            From=Step;
        }
        Pass&=FVector::Dist(From,To)<90;
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("RouteCheck leg %d ends at %s, target %s"),I,*From.ToString(),*To.ToString());
        Require(Pass,TEXT("patrol circuit including ramp"));
        if (Plan.Num()>1) ++Excursions;
    }
    Require(Excursions>0,TEXT("obstacle detour"));
    for (const float Dt:{1.f/30,1.f/60,1.f/144}) {
        if(bExchange) {
            const auto Near=At(Start+FVector(88.,0,0));
            Reset(Start);
            float Time=0;
            bool Touch=false;
            while(Time<1.25f && !Touch) {
                Touch=Advance(Dt,Near);
                if(Time==0)Require(!Touch && Pursuing(),TEXT("instant detection, no instant catch"));
                Time+=Dt;
            }
            Require(Touch && Time>=.90f && Time<1.02f,TEXT("close warning before capture"));
            Reset(Start);
            bool Dodge=!Advance(Dt,Near);
            for(int I=0;I<.4f/Dt;++I)Dodge&=!Advance(Dt,Near);
            for(int I=0;I<1.f/Dt;++I)Dodge&=!Advance(Dt,At(Start-FVector(87.,0,0)));
            Require(Dodge,TEXT("passing behind cancels the grab"));
            UE_LOG(LogTemp,Display,TEXT("HuntCheck corner %.0f Hz stationary %.3f evade=%d"),1.f/Dt,Time,Dodge);
            // A player can break sideways with a human reaction delay. Use
            // continuous ground sweeps rather than jumping past the attacker.
            auto Escape=[&](FVector Feet,FVector From,FVector Direction) {
                Reset(From,(Feet-From).Rotation().Yaw);
                if(!Sees(At(Feet)) || !Route.Free(Feet,Feet+Direction*240.))return false;
                double Travel=0.;
                for(double Age=0.;Age<1.045;Age+=Dt) {
                    const double Run=FMath::Max(0.,Age-.30);
                    const double AccelTime=FMath::Min(Run,537./2048.);
                    const double Distance=1024.*AccelTime*AccelTime+537.*(Run-AccelTime);
                    const FVector NextFeet=Feet+Direction*Distance;
                    if(!Route.Free(Feet+Direction*Travel,NextFeet) || Advance(Dt,At(NextFeet)))return false;
                    Travel=Distance;
                }
                return Travel>290.;
            };
            const bool Across=Escape({2160,2400,0},{2160,2210,0},{-1,0,0});
            const bool AtTape=Escape({2360,2400,0},{2360,2210,0},{1,0,0});
            const bool AtPair=Escape({4560,1200,0},{4370,1200,0},{0,-1,0});
            UE_LOG(LogTemp,Display,TEXT("HuntCheck lanes %.0f Hz aisle=%d tape=%d pair=%d"),1.f/Dt,Across,AtTape,AtPair);
            Require(Across && AtTape && AtPair,TEXT("lateral exits during a live charge"));
        }
        if (bStair) {
            Reset({1200,0,-1200},90);
            auto Lower=At({1200,1160,-1440});
            bool Caught=false,Clear=true;
            for(int I=0;I<4./Dt && !Caught;++I) {
                const FVector Before=GetActorLocation();
                Caught=Advance(Dt,Lower);
                const FVector Now=GetActorLocation();
                if (FVector::Dist(Before,Now)>510.*Dt+.25 || !Route.Free(Before,Now)) Clear=false;
            }
            UE_LOG(LogTemp,Display,TEXT("HuntCheck descent %.0f Hz end=%s clear=%d hit=%d"),
                1./Dt,*GetActorLocation().ToString(),Clear,Caught);
            Require(Clear && Caught && GetActorLocation().Z<-1430,TEXT("track down the steps without warping"));
        }
        if (bHound && !bStreet && !bStair) {
            // The crane is 7 m overhead. Follow its sound on the floor
            // through one of the two actual passages, in both directions.
            for (int End=0;End<2;++End) {
                const FVector West(1570,1130,0),East(4385,1130,0);
                const FVector From=End?East:West,To=End?West:East;
                Reset(From);
                Hear(To,6700.f);
                bool Clear=Investigating() && Goal.Equals(To,.1);
                bool Crossed=false;
                int Blocked=0;
                float Travel=0;
                for(int Step=0;Step<28.f/Dt && Investigating();++Step) {
                    const FVector Before=GetActorLocation();
                    Advance(Dt,Hidden);
                    const FVector Now=GetActorLocation();
                    const float Moved=FVector::Dist(Before,Now);
                    Travel+=Moved;
                    if (Moved>262*Dt+.25 || !Route.Free(Before,Now)) {
                        if(Clear)UE_LOG(LogTemp,Display,TEXT("HuntCheck fast %.3f %s -> %s"),Moved,*Before.ToString(),*Now.ToString());
                        Clear=false;
                    }
                    Blocked=Moved<.01f?Blocked+1:0;
                    if(Blocked>12) {
                        UE_LOG(LogTemp,Display,TEXT("HuntCheck stuck %s next=%s dirty=%d"),
                            *Now.ToString(),Waypoints.IsValidIndex(Next)?*Waypoints[Next].ToString():TEXT("none"),bDirty);
                        break;
                    }
                    if (FMath::Abs(Now.X-2740.)<10.)
                        Crossed|=(Now.Z>280. && Now.Y<850.) || (Now.Y>2825. && Now.Y<3335.);
                }
                const bool Arrived=Mode==ETrack::Search && FVector::Dist(GetActorLocation(),To)<70.;
                UE_LOG(LogTemp,Display,TEXT("HuntCheck crane %.0f Hz end=%d cm=%.1f clear=%d crossed=%d arrived=%d"),
                       1./Dt,End,Travel,Clear,Crossed,Arrived);
                Require(Clear && Crossed && Arrived,TEXT("crane sound across firewall without warping"));
            }
            Reset(Start);
            Advance(Dt,Front);
            const auto PlayerGoal=Goal;
            Hear({4385,1130,0},6700.f);
            Require(Pursuing() && Goal.Equals(PlayerGoal,.1),TEXT("crane cannot cancel an active chase"));
        }
        Reset(Start);
        Require(!Advance(Dt,Front) && Pursuing(),TEXT("first frame detection"));
        bool Hit=false;
        double Distance=0;
        for (int32 I=0;I<3/Dt && !Hit;++I) {
            const FVector Before=GetActorLocation();
            Hit=Advance(Dt,Front);
            const double Step=FVector::Dist(Before,GetActorLocation());
            Require(Step<510*Dt+.01,TEXT("speed bound"));
            Distance+=Step;
        }
        Require(Hit && Distance>325,TEXT("contact only after physical approach"));
        Reset(Start);
        Advance(Dt,Front);
        const FVector Last=Goal;
        for (int32 I=0;I<3/Dt && Pursuing();++I) Advance(Dt,Hidden);
        Require(Mode==ETrack::Search && Goal.Equals(Last,1.) &&
                FVector::Dist(Last,GetActorLocation())<8,TEXT("reach last sighting"));
        float Seconds=0;
        while (Mode==ETrack::Search && Seconds<6) { Advance(Dt,Hidden); Seconds+=Dt; }
        Require(Seconds>=3 && Seconds<=5 && Mode==ETrack::Retreat,TEXT("search duration"));
        for (int I=0;I<2/Dt;++I) Advance(Dt,Hidden);
        Require(FVector::Dist2D(GetActorLocation(),Last)>140,TEXT("leave hiding spot"));
        Reset(Start);
        Hear(Start-FVector(280,0,0),100);
        Require(Mode==ETrack::Patrol,TEXT("out of hearing range"));
        Hear(Start-FVector(280,0,0),680);
        Require(Mode==ETrack::Listen,TEXT("turn toward audible source"));
        if (bHound) {
            Reset(Start);
            auto Stare=Front;
            Stare.Look=(Start+FVector(52,0,52)-Stare.Eyes).GetSafeNormal();
            Stare.Lamp=true;
            Advance(Dt,Stare);
            Require(Hesitates() && !Repelled() && GetActorLocation().Equals(Start,.01),TEXT("gaze arrests lunge"));
            for (int I=0;I<2.12f/Dt;++I) Advance(Dt,Stare);
            Require(!Hesitates() && !Repelled() && FVector::Dist(Start,GetActorLocation())>6,TEXT("held light counts once, gaze expires"));
            Reset(Start);
            Advance(Dt,Stare);
            Stare.Lamp=false;
            for (int I=0;I<.35f/Dt;++I) Advance(Dt,Stare);
            Stare.Lamp=true;
            const bool Bitten=Advance(Dt,Stare);
            Require(!Bitten && Repelled() && !Pursuing(),TEXT("two flashes break pursuit"));
            for (int I=0;I<1.5f/Dt;++I) {
                const FVector Before=GetActorLocation();
                if (Advance(Dt,Stare) || FVector::Dist(Before,GetActorLocation())>384.*Dt+.1) {
                    Require(false,TEXT("retreat movement bound"));
                    break;
                }
            }
            Require(Repelled() && FVector::Dist(Start,GetActorLocation())>255,TEXT("physical retreat"));
            Reset(Start);
            Stare.Look=FVector::UpVector;
            for (int I=0;I<4;++I) {Stare.Lamp=!Stare.Lamp;Advance(Dt,Stare);}
            Require(!Repelled() && Pursuing() && !Hesitates(),TEXT("off-target flashes ignored"));
        } else if (bKeeper) {
            Reset(Start);
            Advance(Dt,Front);
            FPrey Safe=At(Start+FVector(68,0,0));
            Safe.InAmber=Safe.Dark=true;
            Require(!Advance(Dt,Safe) && Mode==ETrack::Retreat,TEXT("break contact under work light"));
        }
    }
    // Verify actual translating animation tracks, not only the imported duration.
    int32 Ankle=Body->GetBoneIndex(bTheatre?TEXT("mixamorig_LeftFoot_057"):bKeeper?TEXT("L_ankle_04"):TEXT("CATRigLLegAnkle_04"));
    if (bHound) {
        for (int I=0;I<Body->BoneSpaceTransforms.Num();++I)
            if (Body->GetBoneName(I).ToString().EndsWith(TEXT("_22"))) Ankle=I;
    }
    Require(Ankle!=INDEX_NONE,TEXT("ankle joint"));
    if (Ankle!=INDEX_NONE) {
        auto Joint=[&](int32 Frame) {
            const auto& Ref=Body->GetSkinnedAsset()->GetRefSkeleton();
            FTransform WorldPose=FTransform::Identity;
            for(int32 J=Ankle;J!=INDEX_NONE;J=Ref.GetParentIndex(J))
                WorldPose*=Keys[Frame*Ref.GetNum()+J];
            return WorldPose.GetTranslation();
        };
        Require(FVector::Dist(Joint(93),Joint(108))>40,TEXT("walking stride"));
        Require(FVector::Dist(Joint(126),Joint(138))>40,TEXT("chasing stride"));
        Require(FVector::Dist(Joint(93),Joint(123))<1,TEXT("walking loop"));
        Require(FVector::Dist(Joint(126),Joint(156))<1,TEXT("chasing loop"));
    }
    UE_LOG(LogTemp,Display,TEXT("HuntCheck %s patrol=%d detours=%d rates=30/60/144 %s"),
        bStair?TEXT("TideHound"):bTheatre?TEXT("Understudy"):bHound?TEXT("Hound"):bKeeper?TEXT("Keeper"):TEXT("Wire"),Circuit.Num(),Excursions,Valid?TEXT("PASS"):TEXT("FAIL"));
    return Valid;
}
#endif

#if WITH_EDITOR
bool ADAPursuer::CheckWardHunt(TFunctionRef<void(int,bool)> Door) {
    if (!bClump || !Ready()) return false;
    bool Valid=true;
    auto Require=[&](bool Pass,const TCHAR* What) {
        if (!Pass) UE_LOG(LogTemp,Error,TEXT("WardHunt failure %s"),What);
        Valid&=Pass;
    };
    const FVector Den=Circuit[0],Outside(2800,-525,0);
    auto At=[](FVector Feet) {return FPrey{Feet,Feet+FVector(0,0,160)};};
    const FPrey Far=At({-549,0,0});
    auto Reset=[&](FVector P,double Yaw) {
        SetActorLocationAndRotation(P,FRotator(0,Yaw,0));
        Reach={};Speed=Roused=TimeLeft=Replan=MoveWeight=RunWeight=ArmTake=0;
        Mode=ETrack::Patrol;
        Goal=Circuit[1];
        Stop=1;bDirty=true;
    };
    Reset(Den,90);
    TArray<FVector> Path;
    Require(!Route.Path(Den,Outside,Path) && !Sees(At(Outside)),TEXT("closed room blocks sight and path"));
    Provoke(Outside,2240);
    Require(Investigating(),TEXT("ring behind door"));
    for (int I=0;I<160;++I) Advance(.02f,At(Outside));
    Require(GetActorLocation().Y<-857 && !Pursuing(),TEXT("cannot open doors"));
    Door(6,true);
    Require(Route.Path(Den,Outside,Path) && Sees(At(Outside)),TEXT("opening releases creature"));
    Door(6,false);Door(8,true);Door(4,true);
    bool Detour=Route.Path(Den,Outside,Path);
    double Travel=0;
    FVector Prev=Den;
    for (const FVector& To:Path) {
        Detour&=Route.Free(Prev,To);
        Travel+=FVector::Dist(Prev,To); Prev=To;
    }
    UE_LOG(LogTemp,Display,TEXT("WardHunt detour %.1f cm"),Travel);
    Require(Detour && Travel>2500 && Travel<4050 && Prev.Equals(Outside,2.),TEXT("escape via adjoining lab"));
    Door(4,false);Door(8,false);
    // Close a real sliding pair during the wind-up. Neither the wrist
    // nor the damage test is allowed to pass through the closed leaves.
    for (int Rate:{30,60,144}) {
        Door(6,true);
        Reset({2800,-918,0},90);
        const auto Runner=At({2800,-685,0});
        Provoke(Runner.Feet,1000);
        Advance(1.f/Rate,Runner);
        Require(Striking(),TEXT("wind-up at threshold"));
        Door(6,false);
        bool Safe=true;
        double Furthest=-1000;
        for (int I=0;I<Rate;++I) {
            Safe&=!Advance(1.f/Rate,Runner);
            Body->RefreshBoneTransforms();
            Furthest=FMath::Max(Furthest,Body->GetBoneLocation(TEXT("IndexFinger3_L_71")).Y);
        }
        UE_LOG(LogTemp,Display,TEXT("WardHunt door rate=%d fingertip y=%.2f safe=%d"),Rate,Furthest,Safe);
        Require(Safe && Furthest<-808,TEXT("closed threshold stops fingertips"));
    }
    const FVector Place(1690,-513,0);
    const auto Front=At(Place+FVector(570,0,0));
    for (int Hz:{30,60,144}) {
        const float Dt=1.f/Hz;
        Reset(Place,0);
        Require(Sees(Front) && !Sees(At(Place-FVector(245,0,0))),TEXT("frontal sight"));
        Advance(Dt,Front);
        Require(!Wakeful() && !Pursuing() && GetActorLocation().Equals(Place,.01),TEXT("quiet passage"));
        FPrey Beam=Front;
        Beam.Lamp=true;
        Beam.Look=(Place+FVector(0,0,91)-Beam.Eyes).GetSafeNormal();
        Advance(Dt,Beam);
        Require(Pursuing(),TEXT("direct beam provokes"));
        for (int I=0;I<Hz*2 && !Striking();++I) {
            const FVector Before=GetActorLocation();
            Advance(Dt,Front);
            Require(FVector::Dist(Before,GetActorLocation())<493*Dt+.1,TEXT("continuous pursuit"));
        }
        Require(Striking(),TEXT("commit at range"));
        // The frame that committed the swing already advanced its clock.
        const double Started=Reach.Time;
        int Touches=0;
        for (int I=1;I<=Hz;++I) if (Advance(Dt,Front)) {
            ++Touches;
            Require(Started+I*Dt>=.599 && Started+I*Dt<.601+Dt,TEXT("contact at extension"));
        }
        Require(Touches==1,TEXT("one contact"));
        Reset(Place,0);
        const auto Near=At(Place+FVector(199,0,0));
        Provoke(Near.Feet,650);
        Advance(Dt,Near);
        Require(Striking(),TEXT("noise provokes"));
        for (int I=0;I<Hz;++I)
            Require(!Advance(Dt,At(Near.Feet+FVector(0,119,0))),TEXT("lateral dodge"));
        Reset(Place,0);
        Provoke(Front.Feet,830);
        Advance(Dt,Front);
        Advance(Dt,Far);
        Require(Pursuing(),TEXT("last sight kept"));
        for (int I=0;I<Hz*3 && Mode!=ETrack::Search;++I) Advance(Dt,Far);
        Require(Mode==ETrack::Search,TEXT("search at last sight"));
        for (int I=0;I<Hz*4;++I) Advance(Dt,Far);
        Require(Mode==ETrack::Search,TEXT("four seconds at last sight"));
        for (int I=0;I<Hz;++I) Advance(Dt,Far);
        Require(Mode==ETrack::Retreat,TEXT("break search"));
    }
    // Read the actual skinned fingertip in actor space, independently of
    // the hit corridor. A mirrored import would otherwise pass the AI test.
    StrikeFrame(Place,0,.6);
    bool Extended=false;
    for (int I=0;I<Body->GetNumBones();++I) {
        FName Joint=Body->GetBoneName(I);
        FString Name=Joint.ToString();
        if (!Name.EndsWith(TEXT("_71")) && !Name.EndsWith(TEXT("_90")) && !Name.EndsWith(TEXT("_30"))) continue;
        const auto Local=GetActorTransform().InverseTransformPosition(Body->GetBoneLocation(Joint));
        UE_LOG(LogTemp,Display,TEXT("WardHunt %s %s"),*Name,*Local.ToString());
        Extended|=Name.EndsWith(TEXT("_71")) && Local.X>227. && Local.X<258. && FMath::Abs(Local.Y)<35 && FMath::Abs(Local.Z-90.)<28.;
    }
    Require(Extended,TEXT("fingertip at contact"));
    Reset(Den,90);
    UE_LOG(LogTemp,Display,TEXT("WardHunt rates 30/60/144 %s"),Valid?TEXT("PASS"):TEXT("FAIL"));
    return Valid;
}
#endif

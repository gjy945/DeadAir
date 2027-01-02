"""Check build.py's generated launch commands without starting the editor."""
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
from pathlib import Path
import ast
import re
import runpy
import shutil
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

project=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(project/"Tools"))

# A shared camera name makes --only capture a different chapter too, and
# overwrites the first PNG even if every requested level loads successfully.
tree=ast.parse((project/"Tools/build.py").read_text())
views=[tuple(v.value for v in node.elts) for node in ast.walk(tree)
       if isinstance(node,ast.Tuple) and len(node.elts)==2
       and all(isinstance(v,ast.Constant) and isinstance(v.value,str) for v in node.elts)
       and re.fullmatch(r"L\d{3}|Review\w+",node.elts[0].value)]
assert len(views)>100
assert ("L001","BayCalling") in views and ("L001","BayBeam") in views
assert all(("L035", stage) in views for stage in ("AxleWait", "AxlePass", "AxleGreen"))
assert all(("L003", stage) in views for stage in ("VentCold", "VentOpen", "OnTread", "VentLatch", "VentRoad"))
assert len({name.casefold() for _,name in views})==len(views)
assert ("L048","Undertow") in views and ("L037","DriftBall") in views

with TemporaryDirectory() as temp:
    root=Path(temp)/"Dead Air"
    engine=Path(temp)/"UE 5.9"
    for relative in ("Tools","Config","Content/Generated","Saved/Transfer"):
        (root/relative).mkdir(parents=True)
    build=root/"Tools/build.py"
    config=root/"Config/DefaultGame.ini"
    shutil.copyfile(project/"Tools/build.py",build)
    shutil.copyfile(project/"Config/DefaultGame.ini",config)
    maps=re.findall(r'FilePath="/Game/Generated/(L\d{3})"',config.read_text(encoding="utf8"))
    transfer=root/"Saved/Transfer"
    kit=root/"Content/Imported/Kit"
    (transfer/"assets.json").write_text("{}")
    for key in ("Orchard","RedSignal"):
        (transfer/(key+".glb")).touch()
        dest=kit/key/key/"StaticMeshes"
        dest.mkdir(parents=True)
        (dest/(key+".uasset")).touch()
    (kit.parent/"Audio").mkdir()
    for key in ("AppleBite","WaterSip"):
        (transfer/(key+".wav")).touch()
        (kit.parent/"Audio"/(key+".uasset")).touch()
    (kit/"Pictures").mkdir()
    for key in ("Clock","Signal","Apple","Lamp","Bottle"):
        (kit/"Pictures"/("Pack"+key+".uasset")).touch()
    for code in maps+["ReviewBath","ReviewCave","ReviewNight"]:
        (root/"Content/Generated"/(code+".umap")).touch()
        (root/"Saved/Transfer"/(code+".ready")).write_text("/Game/Generated/"+code)
    for path in ("Build/BatchFiles/Linux/Build.sh","Build/BatchFiles/Build.bat",
                 "Build/BatchFiles/RunUAT.sh","Build/BatchFiles/RunUAT.bat",
                 "Binaries/Win64/UnrealEditor-Cmd.exe","Binaries/Linux/UnrealEditor"):
        exe=engine/"Engine"/path
        exe.parent.mkdir(parents=True,exist_ok=True)
        exe.touch()

    version=engine/"Engine/Build/Build.version"
    version.write_text('{"MajorVersion":5,"MinorVersion":7}')
    with patch.object(sys,"argv",[str(build),"--engine",str(engine),"--launch"]),patch("subprocess.run") as invoked:
        output=StringIO()
        with redirect_stderr(output):
            try: runpy.run_path(str(build),run_name="__main__")
            except SystemExit as exc: assert exc.code==2 and "5.9" in output.getvalue()
            else: raise AssertionError("Old UE build accepted")
        invoked.assert_not_called()
    version.write_text('{"MajorVersion":5,"MinorVersion":9}')
    import imported_materials as cast
    finishes=dict()
    for key,path in cast.pipe_instances():
        assert path not in finishes and path.startswith("Imported/Surfaces/MI_"),path
        finishes[path]=key
    assert set(finishes.values())==set(cast.PIPEWORK)
    assert not set(finishes).intersection(path for _,path in cast.city_instances())
    for key,path in cast.terminal_instances():
        assert path not in finishes and path not in dict((p,k) for k,p in cast.city_instances())
        finishes[path]=key
    assert set(finishes)<=set(cast.assets())
    photos=root/"Scans/Crossing"
    photos.mkdir(parents=True)
    for name in cast.crossing_sources():
        (photos/name).touch()
    snow=root/"Scans/Alpine"
    snow.mkdir(parents=True)
    for name in ("sources.json",*(k+".jpg" for k in cast.ALPINE)):
        (snow/name).touch()
    exchange=root/"Scans/Exchange"
    exchange.mkdir(parents=True)
    for name in cast.EXCHANGE_FILES:(exchange/name).touch()
    mill=root/"Scans/Mill"
    mill.mkdir(parents=True)
    for name in cast.MILL_FILES:(mill/name).touch()
    quiet=root/"Scans/QuietRoom"
    filing=root/"Scans/RecordRoom"
    glaze=root/"Scans/Glaze"
    caldera=root/"Scans/Caldera"
    crown=root/"Scans/Crown"
    fissure=root/"Scans/Fissure"
    hadal=root/"Scans/Hadal"
    keeper=root/"Scans/Keeper"
    shallows=root/"Scans/Shallows"
    sickbay=root/"Scans/Sickbay"
    stillness=root/"Scans/Stillness"
    whiteout=root/"Scans/Whiteout"
    wadi=root/"Scans/Wadi"
    concourse=root/"Scans/Concourse"
    contact=root/"Scans/ContactDesk"
    feed=root/"Scans/Feedline"
    outfall=root/"Scans/Outfall"
    dispatch=root/"Scans/Crosswalk"
    orderly=root/"Scans/Orderly"
    shoal=root/"Scans/Shoal"
    ballast=root/"Scans/Ballast"
    porter=root/"Scans/Porter"
    footlights=root/"Scans/Footlights"
    toytown=root/"Scans/Toytown"
    furrow=root/"Scans/Furrow"
    verge=root/"Scans/Verge"
    cutting=root/"Scans/Cutting"
    glass=root/"Scans/Windscreen"
    for folder,files in ((cutting,cast.CUTTING_FILES),(glass,cast.GLASS_FILES),(verge,cast.VERGE_FILES),(furrow,cast.FURROW_FILES),(toytown,cast.TOYTOWN_FILES),(footlights,cast.FOOTLIGHT_FILES),(porter,cast.PORTER_FILES),
                         (ballast,cast.BALLAST_FILES),(shoal,cast.SHOAL_FILES),(orderly,cast.ORDERLY_FILES),(dispatch,cast.DISPATCH_FILES),
                         (outfall,cast.OUTFALL_FILES),(feed,cast.FEEDLINE_FILES),(contact,cast.CONTACT_FILES),(concourse,cast.CONCOURSE_FILES),(wadi,cast.WADI_FILES),(whiteout,cast.WHITEOUT_FILES),(stillness,cast.STILLNESS_FILES),(sickbay,cast.SICKBAY_FILES),(shallows,cast.SHALLOWS_FILES),(keeper,cast.KEEPER_FILES),(hadal,cast.HADAL_FILES),(fissure,cast.FISSURE_FILES),(crown,cast.CROWN_FILES),(caldera,cast.CALDERA_FILES),(glaze,cast.GLAZE_FILES),(filing,cast.FOLIO_FILES),(quiet,cast.QUIET_FILES)):
        folder.mkdir(parents=True)
        for name in files:(folder/name).touch()
    station=root/"Scans/Switchroom"
    station.mkdir(parents=True)
    for name in cast.SWITCH_FILES:(station/name).touch()
    parking=root/"Scans/CallPoint"
    parking.mkdir(parents=True)
    for name in cast.PARK_FILES:(parking/name).touch()
    gantry=root/"Scans/Gantry"
    gantry.mkdir(parents=True)
    for name in cast.GANTRY_FILES:(gantry/name).touch()
    shore=root/"Scans/Shore"
    shore.mkdir(parents=True)
    for name in ("sources.json",*(k+".jpg" for k in cast.SHORE)):
        (shore/name).touch()
    shader=root/"Content/Python/infirmary_finish.py"
    shader.parent.mkdir(parents=True,exist_ok=True)
    for filename in cast.FINISH_FILES:
        shutil.copyfile(project/"Content/Python"/filename,shader.parent/filename)
    for path in cast.assets():
        model=root/"Content"/(path+".uasset")
        model.parent.mkdir(parents=True,exist_ok=True)
        model.touch()
    assert cast.update_mode(root)=="repair"
    cast.stamp(root).write_text(cast.graph_signature(root))
    assert cast.update_mode(root)=="share" and not cast.ready(root)
    cast.stamp(root).write_text("shared-textures-v1\n"+cast.graph_signature(root))
    assert cast.update_mode(root)=="share" and not cast.ready(root)
    cast.stamp(root).write_text(cast.signature(root))
    assert cast.update_mode(root)=="verify"
    for sample in (photos/(cast.CROSSING[0]+".jpg"),snow/"TracksColor.jpg",snow/"sources.json",
                   exchange/"ExchangeLamp.glb",exchange/"ExchangeHandset.glb",exchange/"sources.json",
                   *(gantry/name for name in cast.GANTRY_FILES),
                   *(mill/name for name in cast.MILL_FILES),
                   *(ballast/name for name in cast.BALLAST_FILES),root/"Content/Generated/L054.umap",
                   *(quiet/name for name in cast.QUIET_FILES),root/"Content/Generated/L006.umap",
                   *(filing/name for name in cast.FOLIO_FILES),root/"Content/Generated/L115.umap",
                   *(glaze/name for name in cast.GLAZE_FILES),root/"Content/Generated/L037.umap",
                   *(caldera/name for name in cast.CALDERA_FILES),root/"Content/Generated/L027.umap",
                   *(crown/name for name in cast.CROWN_FILES),
                   *(fissure/name for name in cast.FISSURE_FILES),root/"Content/Generated/L008.umap",
                   *(hadal/name for name in cast.HADAL_FILES),root/"Content/Generated/L007.umap",
                   *(keeper/name for name in cast.KEEPER_FILES),root/"Content/Generated/L097.umap",
                   *(shallows/name for name in cast.SHALLOWS_FILES),root/"Content/Generated/L048.umap",
                   *(sickbay/name for name in cast.SICKBAY_FILES),root/"Content/Generated/L188.umap",
                   *(stillness/name for name in cast.STILLNESS_FILES),root/"Content/Generated/L063.umap",
                   *(whiteout/name for name in cast.WHITEOUT_FILES),root/"Content/Generated/L093.umap",
                   *(wadi/name for name in cast.WADI_FILES),root/"Content/Generated/L046.umap",
                   *(concourse/name for name in cast.CONCOURSE_FILES),root/"Content/Generated/L036.umap",
                   *(contact/name for name in cast.CONTACT_FILES),root/"Content/Generated/L004.umap",
                   *(feed/name for name in cast.FEEDLINE_FILES),root/"Content/Generated/L002.umap",
                   *(outfall/name for name in cast.OUTFALL_FILES),root/"Content/Generated/L034.umap",
                   *(dispatch/name for name in cast.DISPATCH_FILES),root/"Content/Generated/L011.umap",
                   *(orderly/name for name in cast.ORDERLY_FILES),root/"Content/Generated/L109.umap",
                   *(shoal/name for name in cast.SHOAL_FILES),
                   *(porter/name for name in cast.PORTER_FILES),root/"Content/Generated/L005.umap",
                   *(footlights/name for name in cast.FOOTLIGHT_FILES),root/"Content/Generated/L074.umap",
                   *(toytown/name for name in cast.TOYTOWN_FILES),root/"Content/Generated/L094.umap",
                   *(furrow/name for name in cast.FURROW_FILES),root/"Content/Generated/L010.umap",
                   *(verge/name for name in cast.VERGE_FILES),root/"Content/Generated/L009.umap",
                   *(cutting/name for name in cast.CUTTING_FILES),
                   *(glass/name for name in cast.GLASS_FILES),root/"Content/Generated/L069.umap",
                   *(station/name for name in cast.SWITCH_FILES),root/"Content/Generated/L003.umap",
                   *(parking/name for name in cast.PARK_FILES),root/"Content/Generated/L035.umap",
                   root/"Content/Generated/L000.umap",root/"Content/Generated/L001.umap",
                   root/"Content/Generated/L023.umap"):
        sample.write_bytes(b"new scan")
        assert not cast.ready(root)
        sample.write_bytes(b"")
        assert cast.ready(root)

    for filename in cast.FINISH_FILES:
        current=shader.parent/filename
        original=current.read_bytes()
        current.write_bytes(original+b"\n# revised coating\n")
        assert not cast.ready(root)
        current.write_bytes(original)
        assert cast.ready(root)

    def bindings(system,asset):
        argv=[str(build),"--engine",str(engine),"--launch"]
        model=root/"Content"/(asset+".uasset")
        model.write_bytes(model.read_bytes()+b"reimport")
        assert not cast.ready(root)
        with patch.object(sys,"argv",argv),patch("platform.system",return_value=system),patch("subprocess.run") as run:
            try:
                runpy.run_path(str(build),run_name="__main__")
            except SystemExit as error:
                assert str(error).startswith("Imported materials incomplete") and run.call_count==2
                assert "-ExecutePythonScript="+str(root/"Tools/imported_materials.py") in run.call_args.args[0]
            else:
                raise AssertionError("Game launched despite a failed material repair")
        cast.stamp(root).write_text(cast.signature(root))
        assert cast.ready(root)

    def check_package(system):
        # Emulate an old checkout, then verify repair, a fresh read and only
        # then RunUAT. Repeated launches with the same assets skip the repair.
        cast.stamp(root).unlink()
        argv=[str(build),"--engine",str(engine),"--package"]
        cooked=root/"Saved/Cooked"/system/"DeadAir/Content"
        def stub(args,**kwargs):
            if "-ExecutePythonScript="+str(root/"Tools/imported_materials.py") in args:
                cast.stamp(root).write_text(cast.signature(root))
            if "BuildCookRun" in args:
                cooked.mkdir(parents=True,exist_ok=True)
                (cooked/"sample.uasset").write_bytes(b"x")
        with patch.object(sys,"argv",argv),patch("platform.system",return_value=system), \
             patch("subprocess.run",side_effect=stub) as run,patch("cook_audit.check") as audit:
            runpy.run_path(str(build),run_name="__main__")
            assert run.call_count==4
            audit.assert_called_once_with(root,cooked)
            for call in run.call_args_list[1:3]:
                assert "-ExecutePythonScript="+str(root/"Tools/imported_materials.py") in call.args[0]
            assert "BuildCookRun" in run.call_args.args[0]
            assert ("-prereqs" in run.call_args.args[0])==(system=="Windows")
            assert ("-AdditionalCookerOptions=-ShaderWorkingDir=Intermediate/CookSCW "
                    "-ini:Engine:[DevOptions.Shaders]:WorkerTimeToLive=1200") in run.call_args.args[0]

    def command(system,args,want):
        argv=[str(build),"--engine",str(engine),*args]
        with patch.object(sys,"argv",argv),patch("platform.system",return_value=system), \
             patch("subprocess.run") as run,redirect_stderr(StringIO()):
            try:
                runpy.run_path(str(build),run_name="__main__")
            except SystemExit as error:
                assert want is None and error.code==2 and not run.called,(args,error)
                return
            assert want is not None and run.call_count==2
            launch=run.call_args.args[0]
            editor="UnrealEditor.exe" if system=="Windows" else "UnrealEditor"
            assert Path(launch[0]).name==editor
            path="/Game/NightShift" if want=="NightShift" else "/Game/Generated/"+want
            assert launch[2:]==[path,"-game","-log"],launch

    def campaign(system,interrupted=False):
        from benchmark import campaign_views
        expected=campaign_views(maps)
        visited=[]
        def stub(args, **kwargs):
            if "-game" not in args:
                return
            assert "-DAHighest" in args and "-DAFrames=300" in args and "-ForceRes" in args
            assert "-ResX=1920" in args and "-ResY=1080" in args
            name=next(x[9:] for x in args if x.startswith("-DAStill="))
            visited.append((args[2].split("/")[-1],name))
            target=Path(next(x[8:] for x in args if x.startswith("-abslog=")))
            target.parent.mkdir(parents=True,exist_ok=True)
            target.write_text(f'HoundFrame {name} visible PASS\\nFilmMeasure {name} test\\nTracing Screenshot "{name}" taken')
            if interrupted:
                with target.open("a") as file:
                    file.write("\nLogDerivedDataCache: Display: ZenLocal: Error response received from GetCacheValues RPC: Failed to connect to ::1 port 8558")
        argv=[str(build),"--engine",str(engine),"--campaign","--width","1920","--height","1080"]
        with patch.object(sys,"argv",argv), patch("platform.system",return_value=system), \
             patch("subprocess.run",side_effect=stub), patch("benchmark.Benchmark") as suite:
            if interrupted:
                try:runpy.run_path(str(build),run_name="__main__")
                except SystemExit as e:
                    assert "Local asset cache interrupted" in str(e),e
                    assert visited==expected[:1]
                    suite.return_value.add.assert_not_called()
                    suite.return_value.finish.assert_not_called()
                    return
                raise AssertionError("Accepted a screenshot with an interrupted texture read")
            runpy.run_path(str(build),run_name="__main__")
            assert visited==expected and len(visited)==36 and ("L069","RoadRun") in visited and ("L037","WakeRun") in visited
            assert suite.return_value.add.call_count==len(visited)
            suite.return_value.finish.assert_called_once_with(expected)

    def arrivals(system,missing=None):
        # The editor tests must use disposable user directories on either OS.
        profiles=[]
        def stub(args,**kwargs):
            if "-game" not in args:
                return
            log=Path(next(x[8:] for x in args if x.startswith("-abslog=")))
            log.parent.mkdir(parents=True,exist_ok=True)
            if "-DADeskCheck" in args or "-DAArrivalCheck" in args:
                profile=Path(next(x[9:] for x in args if x.startswith("-userdir=")))
                assert profile.is_dir() and profile not in profiles
                profiles.append(profile)
            if "-DADeskCheck" in args:
                assert args[2]=="/Game/NightShift" and "-nowrite" not in args
                text="".join(f"DeskCheck {code} PASS\n" for code in ("L000","L006","L001") if not (missing=="desk" and code=="L001"))
                if missing!="campaign":text+="CampaignCheck single-host-single PASS\n"
                if missing!="gear":text+="PackCheck L000 PASS\n"
                if missing!="picture":text+="DeskCheck live picture, rollback, travel and save PASS\n"
            elif "-DAStationCheck" in args:
                text="StationCheck "+args[2].split("/")[-1]+" PASS"
            elif "-DAArchiveLeft" in args:
                text="TransferCheck L115 PASS\nTransferCheck L006 PASS\nEchoCheck erase master track -1"
            else:
                assert "-DATransferCheck" in args and "-DAArrivalCheck" in args
                assert args[2]=="/Game/NightShift" and "-nowrite" not in args
                text="" if missing=="start" else "ArrivalCheck named campaign PASS\n"
                text+="".join(f"TransferCheck {code} PASS\n" for code in maps)
                text+="".join(f"ArrivalCheck {code} PASS\n" for code in maps if not (missing=="save" and code=="L010"))
                text+="".join(f"SupplyCheck {code} PASS count={3 if code in ('L000','L069') else 1}\n"
                              for code in maps if not (missing=="reach" and code=="L007"))
            if missing=="cache" and "-DAArrivalCheck" in args:
                text+="\nLogDerivedDataCache: Display: ZenLocal: Error response received from GetCacheValues RPC: Failed to connect to ::1 port 8558"
            if missing=="chunk" and "-DAArrivalCheck" in args:
                text+="\nLogAudio: Warning: FAudioChunkCache::KickOffAsyncLoad -> DDCTask.OnLoadComplete: Request Failed. ChunkIdx: 1"
            if missing=="seek" and "-DAArchiveLeft" in args:
                text+="\nLogOutputDevice: Error: Ensure condition failed: FStreamedAudioChunkSeekTable::Parse(data)"
            if missing=="decode" and "-DAStationCheck" in args:
                text+="\nLogAudio: Error: Decoder error: invalid chunk"
            log.write_text(text)
        argv=[str(build),"--engine",str(engine),"--check"]
        with redirect_stdout(StringIO()), patch.object(sys,"argv",argv), patch("platform.system",return_value=system), patch("subprocess.run",side_effect=stub):
            try:
                runpy.run_path(str(build),run_name="__main__")
                assert missing is None and len(profiles)==2
            except SystemExit as error:
                assert missing and str(error).startswith({"save":"Lost entry saves","desk":"Missing menu","campaign":"Missing campaign transfer",
                        "gear":"Missing gear","picture":"Missing graphics preview","start":"Missing initial campaign creation",
                        "reach":"Missing supply","cache":"Local asset cache interrupted",
                        "chunk":"Audio stream failure",
                        "seek":"Audio stream failure","decode":"Audio stream failure"}[missing]),error
        assert all(not p.exists() for p in profiles)

    def missing_asset(system,asset,before_import):
        asset.unlink()
        argv=[str(build),"--engine",str(engine),"--launch"]
        with patch.object(sys,"argv",argv),patch("platform.system",return_value=system), \
             patch("subprocess.run") as run:
            try:
                runpy.run_path(str(build),run_name="__main__")
            except SystemExit as error:
                expected="Run Tools/prepare.py" if before_import else "Map import incomplete"
                assert str(error).startswith(expected),error
                assert run.call_count==(0 if before_import else 2)
            else:
                raise AssertionError("Game launched with missing asset "+str(asset))
        asset.touch()

    for os_name in ("Linux","Windows"):
        for key in (cast.mesh_path("Passenger"),cast.ATLAS,"Imported/Surfaces/M_Orchard",
                    "Imported/Surfaces/M_Linoleum","Imported/Tide/Pier/Pier/StaticMeshes/Pier",
                    cast.sewer_asset("BarrelVault"),"Imported/Surfaces/M_TransitSeat",
                    "Imported/Surfaces/MI_Asphalt_1600_9280","Imported/Surfaces/WetArc/soot-n",
                    "Imported/Surfaces/Crossing/PaneNormalDX","Imported/Surfaces/M_Sandbar",
                    "Imported/Surfaces/Shore/PierMasks","Imported/Surfaces/Shore/M_TidalDeck",
                    "Imported/Surfaces/M_WardRunoff","Imported/Surfaces/M_Intertidal",
                    "Imported/Surfaces/Alpine/PowderNormalDX","Imported/Surfaces/M_NorthFace",
                    "Imported/Surfaces/M_SpanOak","Imported/Surfaces/M_SilverRail","Imported/Surfaces/M_Bower_Ivy",
                    "Imported/Desert/Flysheet/Flysheet/StaticMeshes/Flysheet"):
            bindings(os_name,key)
        check_package(os_name)
        missing_asset(os_name,transfer/"Orchard.glb",True)
        missing_asset(os_name,transfer/"WaterSip.wav",True)
        missing_asset(os_name,kit/"Pictures/PackApple.uasset",False)
        missing_asset(os_name,kit/"RedSignal/RedSignal/StaticMeshes/RedSignal.uasset",False)
        missing_asset(os_name,kit.parent/"Audio/AppleBite.uasset",False)
        for invalid in (None,"desk","campaign","start","save","gear","picture","reach","cache","chunk","seek","decode"):
            arrivals(os_name,invalid)
        campaign(os_name)
        campaign(os_name,interrupted=True)
        command(os_name,["--campaign","--only","Hall"],None)
        command(os_name,["--campaign","--frames","31"],None)
        command(os_name,["--launch"],"NightShift")
        command(os_name,["--launch","--level","0"],"L000")
        command(os_name,["--launch","--level","7"],"L007")
        command(os_name,["--launch","--level",str(int(maps[-1][1:]))],maps[-1])
        command(os_name,["--launch","--level","8"],"L008")
        command(os_name,["--launch","--level","23"],"L023")
        command(os_name,["--launch","--level","27"],"L027")
        command(os_name,["--launch","--level","37"],"L037")
        command(os_name,["--launch","--level","115"],"L115")
        command(os_name,["--launch","--level","6"],"L006")
        command(os_name,["--level","7"],None)
        command(os_name,["--launch","--level","999"],None)
print("Launch arguments, private saves, incomplete checks, cache loss, failed audio reads and campaign simulation passed on both platforms.")

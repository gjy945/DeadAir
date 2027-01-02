"""Exercise the Windows wrapper without executing UAT or installing packages."""
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import hashlib
import json
import os
import struct
import subprocess
import sys
import zipfile

PROJECT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(PROJECT/"Tools"))
import windows_release as release


def rejected(action):
    try:action()
    except SystemExit:return
    raise AssertionError("Incomplete distribution was accepted")


def stub(path,data=b"x"):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_bytes(data)
    return path


def check():
    repo=PROJECT.parents[1]
    icon=(PROJECT/"Build/Windows/Application.ico").read_bytes()
    assert hashlib.sha256(icon).hexdigest()=="557f971dd7c10ffe0a0307ce9b0d51d7fac2ffaedfb92d534c306d879c77254f"
    reserved,kind,count=struct.unpack_from("<HHH",icon)
    assert (reserved,kind)==(0,1)
    sizes=set()
    for i in range(count):
        width,height,_,_,_,_,length,offset=struct.unpack_from("<BBBBHHII",icon,6+i*16)
        assert length>0 and offset+length<=len(icon) and width==height
        sizes.add(width or 256)
    assert {16,32,48,256}<=sizes
    script=(PROJECT/"Build-Windows.cmd").read_text(encoding="ascii")
    assert 'pushd "%~dp0"' in script and r'py.exe -3.11 -u "Tools\windows_release.py"' in script
    assert script.count("exit /b")==1 and script.index(" pause")<script.index("exit /b")
    assert 'goto badpath' in script and 'goto incomplete' in script and "DA_BUILD_LOG" in script
    assert 'py.exe -3.11 -c' in script and 'set "exe=python.exe"' in script
    assert "FullscreenMode=0" in (PROJECT/"Config/DefaultGameUserSettings.ini").read_text().splitlines()
    with TemporaryDirectory(prefix="UE 失频 ") as tmp:
        home=Path(tmp)
        out=home/"Windows"
        release.notices(repo,out)
        docs=out/"Notices"
        assert "Epic Games, Inc." in (docs/"CREDITS.md").read_text(encoding="utf-8")
        assert (docs/"Unreal/DeadAir/Notices/Engine-Runtime.txt").is_file()
        opus=Path("Unreal/DeadAir/Notices/Opus.txt")
        assert (docs/opus).read_bytes()==(repo/opus).read_bytes() and b"Xiph.Org" in (docs/opus).read_bytes()
        assert (docs/"CREDITS.md").read_bytes()==(repo/"CREDITS.md").read_bytes()
        assert (docs/"Unreal/DeadAir/SourceAssets/audio/KENNEY-LICENSE.txt").is_file()
        assert (docs/"Unreal/DeadAir/Content/Lettering/OFL.txt").is_file()
        assert (docs/"Unreal/DeadAir/Scans/Hotel/sources.json").is_file()
        assert (docs/"Unreal/DeadAir/Scans/Exchange/sources.json").is_file()
        assert (docs/"Unreal/DeadAir/Scans/Mill/sources.json").read_bytes()==(repo/"Unreal/DeadAir/Scans/Mill/sources.json").read_bytes()
        assert (docs/"Unreal/DeadAir/Scans/Switchroom/sources.json").read_bytes()==(repo/"Unreal/DeadAir/Scans/Switchroom/sources.json").read_bytes()
        for group in ("Cutting","Windscreen","Verge","Furrow","Toytown","Footlights","Porter","Ballast","Shoal","Orderly","Crosswalk","Outfall","Feedline","ContactDesk","Concourse","Wadi","Whiteout","Stillness","Sickbay","Shallows","Keeper","Hadal","Fissure","Crown","Caldera","Glaze","RecordRoom","QuietRoom"):
            scan=Path("Unreal/DeadAir/Scans")/group/"sources.json"
            assert (docs/scan).read_bytes()==(repo/scan).read_bytes()
        assert (docs/"Unreal/DeadAir/Scans/Gantry/sources.json").is_file()
        for name in ("sources.json","stencil.json","Saira-OFL.txt"):
            assert (docs/"Unreal/DeadAir/Scans/CallPoint"/name).is_file()
        assert (docs/"Unreal/DeadAir/Scans/Crossing/sources.json").is_file()
        assert (docs/"Unreal/DeadAir/Scans/Alpine/sources.json").is_file()
        shore=Path("Unreal/DeadAir/Scans/Shore/sources.json")
        assert (docs/shore).read_bytes()==(repo/shore).read_bytes()
        assert (docs/"Unreal/DeadAir/Scans/Swell/LICENSE").is_file()
        total=sum(p.is_file() for p in docs.rglob("*"))
        engine=home/"Epic Games/UE_5.9"
        env={"ProgramFiles":str(home)}
        rejected(lambda:release.locate_engine(env))
        for name in ("Build/BatchFiles/Build.bat","Build/BatchFiles/RunUAT.bat",
                     "Binaries/Win64/UnrealEditor-Cmd.exe"):
            stub(engine/"Engine"/name)
        assert release.locate_engine(env)==engine
        assert "未能读取" in release.version_note(engine)
        version=engine/"Engine/Build/Build.version"
        for invalid in (b"bad json",b"{}",b"null",b'{"MajorVersion":5,"MinorVersion":7,"PatchVersion":"4"}'):
            stub(version,invalid)
            assert "未能读取" in release.version_note(engine)
        for minor,patch_no,message in ((9,1,"尚未验证"),(7,4,"UE_ROOT"),(9,0,"5.9.0")):
            version.write_text(json.dumps(dict(MajorVersion=5,MinorVersion=minor,PatchVersion=patch_no)),encoding="utf-8-sig")
            note=release.version_note(engine)
            assert f"5.{minor}.{patch_no}" in note and message in note
            if minor!=9:
                rejected(lambda:release.version_note(engine,strict=True))
            if (minor,patch_no)==(9,0):
                assert "未" not in note
        assert release.locate_engine({"UE_ROOT":f'"{engine}"'})==engine
        assert release.locate_engine({"UE_ROOT":str(engine/"Engine")})==engine
        programs=home/"Other Disk"
        data=home/"ProgramData"
        manifest=data/"Epic/UnrealEngineLauncher/LauncherInstalled.dat"
        probe={"ProgramData":str(data),"ProgramFiles":str(programs)}
        stub(manifest,b"bad json")
        rejected(lambda:release.locate_engine(probe))
        manifest.write_text(json.dumps({"InstallationList":[{"AppName":"UE_5.9","InstallLocation":str(engine)}]}))
        assert release.locate_engine(probe)==engine
        log=home/"Build-Windows.log"
        text="import sys; print('first line'); print('错误消息',file=sys.stderr); sys.exit(23)"
        assert release.logged_run([sys.executable,"-u","-c",text],dict(os.environ,PYTHONIOENCODING="utf-8"),log)==23
        assert log.read_text(encoding="utf8").splitlines()==["first line","错误消息"]
        project=home/"Source/Unreal/DeadAir"
        stub(project/"Build/Windows/Application.ico",icon)
        folder=project/"Saved/Builds/Windows"
        test=lambda:release.validate(folder)
        rejected(test)
        exe=stub(folder/"DeadAir.exe",b"MZfixture")
        rejected(test)
        stub(folder/"DeadAir/Binaries/Win64/DeadAir.exe",b"MZfixture")
        rejected(test)
        paks=folder/"DeadAir/Content/Paks"
        stub(paks/"game.pak")
        stub(paks/"game.utoc")
        rejected(test)
        stub(paks/"game.ucas",b"")
        rejected(test)
        stub(paks/"game.ucas")
        assert test()==exe
        with patch.object(release,"prepare") as prep,patch.object(release,"notices") as docs_copy, \
             patch.object(subprocess,"run") as run:
            assert release.build(project,engine,env)==exe
            compat=(folder/"Start-4GB.cmd").read_bytes()
            assert b"-dx11 -sm5" in compat and b"pending.json" in compat and b"DeadAir-UE.exe" in compat
            assert b"\n" not in compat.replace(b"\r\n",b"")
            script=(folder/"Playtest.cmd").read_bytes()
            report=(folder/"Playtest-Reports.cmd").read_bytes()
            assert b"explorer.exe" in report and b"%LOCALAPPDATA%" in report and b"run-*.txt" in report
            assert b'pushd "%~dp0"' in script
            assert script.splitlines().count(b'"DeadAir.exe" -DAPlayStats')==1
            assert b'\n' not in script.replace(b'\r\n',b'')
            assert b'-DAHighest' not in script and b'-userdir' not in script
            prep.assert_called_once_with(project,env)
            args=run.call_args.args[0]
            assert args[-4:]==["--engine",engine,"--transfer","--package"]
            assert run.call_args.kwargs["check"] and run.call_args.kwargs["cwd"]==project
            docs_copy.assert_called_once_with(project.parents[1],folder)
            # Simulate UAT's separate stage. A previously launched archive may
            # contain user data or binaries that did not ship this time.
            stage=project/"Saved/StagedBuilds/Windows"
            stub(stage/"NOTICES.txt",b"engine runtime notice")
            for key in ("DeadAir.exe","DeadAir/Binaries/Win64/DeadAir.exe","DeadAir/Content/Paks/game.pak",
                        "DeadAir/Content/Paks/game.utoc","DeadAir/Content/Paks/game.ucas"):
                stub(stage/key,(folder/key).read_bytes())
            stub(stage/"DeadAir/Binaries/Win64/DeadAir.pdb")
            stub(stage/"DeadAir/Saved/SaveGames/test.sav")
            stub(stage/"DeadAir/Saved/Logs/game.log")
            stub(folder/"DeadAir/Content/Paks/stale.pak")
            stub(folder/"Notices/CREDITS.md")
            rejected(lambda:release.player_zip(stage,folder))
            redist="Engine/Extras/Redist/en-us/vc_redist.x64.exe"
            stub(stage/redist,b"MZfixture")
            # Exercise ZIP64 with small fixtures, then read every entry back.
            with patch.object(zipfile,"ZIP64_LIMIT",4):
                bundle=release.verify_and_zip(project,engine,env,folder)
            assert run.call_args.args[0][1:]==[project/"Tests/staged.py","--engine",engine,"--folder",stage,"--launch"]
            assert run.call_args.kwargs["check"]
            with zipfile.ZipFile(bundle) as z:
                assert not z.testzip()
                names=set(z.namelist())
                assert z.read("DeadAir/Start-4GB.cmd")==compat
                assert "DeadAir/Check-4GB.cmd" not in names
                assert z.read("DeadAir/NOTICES.txt")==b"engine runtime notice"
                assert {"DeadAir/DeadAir.exe","DeadAir/DeadAir/Binaries/Win64/DeadAir.exe","DeadAir/"+redist,
                        "DeadAir/Notices/CREDITS.md","DeadAir/开始游戏.txt","DeadAir/Playtest.cmd",
                        "DeadAir/DeadAir/Content/Paks/game.ucas"}<=names
                assert not any(k.endswith((".pdb",".log",".sav","stale.pak")) for k in names)
                assert z.getinfo("DeadAir/DeadAir.exe").extract_version>=45
            before=bundle.read_bytes()
            assert bundle.with_suffix(".zip.sha256").read_text().split()==[hashlib.sha256(before).hexdigest(),bundle.name]
            with patch.object(subprocess,"run",side_effect=subprocess.CalledProcessError(1,"staged.py")):
                try:release.verify_and_zip(project,engine,env,folder)
                except subprocess.CalledProcessError:pass
                else:raise AssertionError("Should stop on failed map launch")
            with patch.object(zipfile.ZipFile,"testzip",return_value="bad.pak"):
                rejected(lambda:release.player_zip(stage,folder))
            assert bundle.read_bytes()==before
            for key in ("assets.json","Orchard.glb","RedSignal.glb","AppleBite.wav","WaterSip.wav"):
                stub(project/"Saved/Transfer"/key)
            prep.reset_mock()
            release.build(project,engine,env)
            prep.assert_not_called()
            release.build(project,engine,env,True)
            assert "--regenerate" in run.call_args.args[0]
            prep.assert_called_once_with(project,env)
            docs_copy.reset_mock()
            run.side_effect=subprocess.CalledProcessError(1,"build.py")
            try:release.build(project,engine,env)
            except subprocess.CalledProcessError:pass
            else:raise AssertionError("Failed build reported a stale executable")
            docs_copy.assert_not_called()
    print(f"Windows wrapper simulation: {count} icon sizes, {total} notices, optional playtest, fresh/cached imports, missing files and failed build passed.")


if __name__=="__main__":check()

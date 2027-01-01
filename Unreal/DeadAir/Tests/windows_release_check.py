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
        engine=home/"Epic Games/UE_5.7"
        env={"ProgramFiles":str(home)}
        rejected(lambda:release.locate_engine(env))
        for name in ("Build/BatchFiles/Build.bat","Build/BatchFiles/RunUAT.bat",
                     "Binaries/Win64/UnrealEditor-Cmd.exe"):
            stub(engine/"Engine"/name)
        assert release.locate_engine(env)==engine
        assert release.locate_engine({"UE_ROOT":f'"{engine}"'})==engine
        assert release.locate_engine({"UE_ROOT":str(engine/"Engine")})==engine
        programs=home/"Other Disk"
        data=home/"ProgramData"
        manifest=data/"Epic/UnrealEngineLauncher/LauncherInstalled.dat"
        probe={"ProgramData":str(data),"ProgramFiles":str(programs)}
        stub(manifest,b"bad json")
        rejected(lambda:release.locate_engine(probe))
        manifest.write_text(json.dumps({"InstallationList":[{"AppName":"UE_5.7","InstallLocation":str(engine)}]}))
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

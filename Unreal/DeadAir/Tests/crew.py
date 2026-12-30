"""Run separate, private UE listen and client processes over loopback."""
from pathlib import Path
import argparse
import os
import socket
import subprocess
import tempfile
import time

project=Path(__file__).resolve().parents[1]

def main():
    args=argparse.ArgumentParser()
    args.add_argument("--engine",type=Path,default=os.environ.get("UE_ROOT"))
    args.add_argument("--four",action="store_true",help="join two late guests and check a fifth player cannot enter")
    args.add_argument("--lag",action="store_true",help="simulate 35–55 ms per outgoing link and 1%% packet loss")
    args.add_argument("--road",action="store_true",help="start the paired probe at the motorway")
    args.add_argument("--rejoin",action="store_true",help="leave the cabin and rejoin with the same local player")
    args.add_argument("--alarm",action="store_true",help="leave the street alarm connected")
    args.add_argument("--convoy",action="store_true",help="four people in the same car, continue to the street")
    hills=args.add_mutually_exclusive_group()
    hills.add_argument("--field",action="store_true",help="start at the wheat field and continue to town")
    hills.add_argument("--town",action="store_true",help="start at the clockwork town")
    hills.add_argument("--soil",action="store_true",help="verify a burrow strike, spectating and a team wipe")
    hills.add_argument("--stage",action="store_true",help="enter the theatre and continue through the hotel")
    hills.add_argument("--hotel",action="store_true",help="enter the hotel and take both lifts")
    hills.add_argument("--boiler",action="store_true",help="share one car and finish after the host is scalded")
    hills.add_argument("--tide",action="store_true",help="enter at the flooded staircase and continue to the ward")
    hills.add_argument("--ward",action="store_true",help="enter at the emergency ward")
    hills.add_argument("--undertow",action="store_true",help="lose one player at the missing span, then wipe")
    hills.add_argument("--swipe",action="store_true",help="cross a committed clump swing with a second player")
    hills.add_argument("--busload",action="store_true",help="two passengers join the bus in motion and alight with the first pair")
    hills.add_argument("--city",action="store_true",help="change buses and climb down to the culvert")
    hills.add_argument("--drain",action="store_true",help="start at the measuring line in the culvert")
    hills.add_argument("--latebell",action="store_true",help="miss the illuminated water tower and release the doors")
    hills.add_argument("--crosswalk",action="store_true",help="test a collision and guest interaction after loss of host")
    hills.add_argument("--backwash",action="store_true",help="separate water damage and recover after a full wipe")
    opt=args.parse_args()
    if opt.busload or opt.latebell or opt.crosswalk:opt.city=True
    if opt.backwash:opt.drain=True
    if opt.undertow:opt.tide=True
    if opt.swipe:opt.ward=True
    if opt.boiler:opt.hotel=True
    if opt.soil:opt.field=True
    if (opt.city or opt.drain or opt.field or opt.town or opt.stage or opt.hotel or opt.tide or opt.ward) and (opt.road or opt.rejoin or opt.four or opt.convoy):
        args.error("Choose only one starting map")
    if opt.convoy and opt.rejoin:args.error("Use --convoy or --rejoin separately")
    if opt.convoy:opt.road=True
    if opt.rejoin:opt.road=True
    if opt.road and opt.four:args.error("Use --road or --four separately")
    if not opt.engine:args.error("Set UE_ROOT or pass --engine")
    editor=opt.engine/"Engine/Binaries"/("Win64/UnrealEditor.exe" if os.name=="nt" else "Linux/UnrealEditor")
    if not editor.is_file():args.error("UnrealEditor not found")
    output=project/"Saved/Logs"
    output.mkdir(parents=True,exist_ok=True)
    scenario=next((key.title()+"-" for key in ("crosswalk","backwash","latebell","busload","city","drain","undertow","swipe","tide","ward","boiler","hotel","stage","soil","field","town","four",
        "convoy","rejoin","road") if getattr(opt,key)),"")
    prefix="Crew-"+scenario+("Lag-" if opt.lag else "")
    with socket.socket(socket.AF_INET,socket.SOCK_DGRAM) as probe:
        probe.bind(("127.0.0.1",0))
        port=probe.getsockname()[1]
    with tempfile.TemporaryDirectory(prefix="dead-air-crew-") as home:
        running={}
        def start(role,*extra):
            log=output/(prefix+role+".log")
            path=Path(home)/role
            path.mkdir()
            flags=[str(editor),str(project/"DeadAir.uproject"),"/Game/Generated/L000","-game",
                "-NullRHI","-unattended","-nosplash","-notraceserver","-NoLiveCoding","-NoAnalytics","-NoSound",
                "-stdout","-FullStdOutLogOutput","-nocrashreports","-MULTIHOME=127.0.0.1","-DACrewProbe",
                "-userdir="+str(path),"-abslog="+str(path/"ue.log"),"-ExecCmds=t.MaxFPS 60",*extra]
            if opt.road:flags.append("-DACrewRoad")
            for flag in ("tide","ward","undertow","swipe","city","drain","crosswalk","backwash","latebell","busload"):
                if getattr(opt,flag):flags.append("-DACrew"+flag.title())
            if opt.stage:flags.append("-DACrewStage")
            if opt.hotel:flags.append("-DACrewHotel")
            if opt.boiler:flags.append("-DACrewBoiler")
            if opt.field:flags.append("-DACrewField")
            if opt.soil:flags.append("-DACrewSoil")
            if opt.town:flags.append("-DACrewTown")
            if opt.convoy:flags.append("-DACrewConvoy")
            if opt.alarm:flags.append("-DACrewAlarm")
            if opt.rejoin:flags.append("-DACrewRejoin")
            if opt.four:flags.append("-DACrewFour")
            if opt.lag:flags.extend(["-PktLagMin=35","-PktLagMax=55","-PktLoss=1"])
            with log.open("wb") as target:
                child=subprocess.Popen(flags,cwd=project,stdout=target,stderr=subprocess.STDOUT)
            running[role]=(child,log)
            print(role,child.pid,log,flush=True)
        def wait_for(role,text,seconds=98):
            until=time.monotonic()+seconds
            while time.monotonic()<until:
                for name,(child,log) in running.items():
                    data=log.read_text(encoding="utf8",errors="replace")
                    if "CrewCheck failed" in data or "Fatal error:" in data or "Assertion failed:" in data:
                        raise RuntimeError("CrewCheck error in "+str(log))
                    if "CreateSavedMove: Hit Limit" in data or "CreateSavedMove: Hit limit" in data:
                        raise RuntimeError(f"{name} exceeded unacked movement limit, see {log}")
                    if name==role and text in data:
                        print(role,text,flush=True)
                        return
                    if child.poll() is not None:raise RuntimeError(f"{name} exited {child.returncode}, see {log}")
                time.sleep(.15)
            raise RuntimeError(f"Timeout waiting for {role} {text}")
        try:
            start("host",f"-port={port}")
            wait_for("host",f"IpNetDriver listening on port {port}")
            endpoint=f"-DAJoin=127.0.0.1:{port}"
            start("guest",endpoint)
            if opt.lag:
                for role in ("host","guest"):
                    for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                        wait_for(role,setting)
            if opt.busload:
                # Preload the menu on both extra clients. Connect only once
                # the first pair has left the stop, even on a slow editor.
                for name in ("third","fourth"):
                    start(name,endpoint,"-DALatePassenger")
                for name in ("third","fourth"):
                    wait_for(name,"CrewCheck waiting for bus PASS")
                (Path(home)/"host/passengers-ready").touch()
                for name in ("host","guest"):
                    wait_for(name,"CrewCheck bus departed PASS")
                for name in ("third","fourth"):
                    (Path(home)/name/"join-bus").touch()
                # The net driver applies simulated network parameters only at join.
                if opt.lag:
                    for name in ("third","fourth"):
                        for setting in ("PktLoss set to 1","PktLagMin set to 35","PktLagMax set to 55"):
                            wait_for(name,setting)
                for check in ("four passengers","four alight"):
                    for name in ("host","guest","third","fourth"):
                        wait_for(name,"CrewCheck "+check+" PASS")
                return
            if opt.convoy:
                start("third",endpoint)
                start("fourth",endpoint)
                seats,radios=set(),set()
                for name in ("host","guest","third","fourth"):
                    wait_for(name,"CrewCheck four exits PASS")
                    lines=running[name][1].read_text(encoding="utf8",errors="replace").splitlines()
                    marker=next(line for line in lines if "CrewCheck four exits PASS" in line)
                    seat,radio=marker.split()[-2:]
                    seats.add(seat)
                    radios.add(radio)
                    print(name,seat,radio)
                if seats!={"seat=0","seat=1","seat=2","seat=3"} or len(radios)!=1:
                    raise RuntimeError("Different tunnels or overlapping seats")
                for name in ("host","guest","third","fourth"):
                    wait_for(name,"CrewCheck four street PASS")
                return
            if opt.four:
                wait_for("guest","CrewCheck first claim PASS")
                start("third",endpoint,"-DALate")
                start("fourth",endpoint,"-DALate")
                for role in ("host","guest","third","fourth"):
                    wait_for(role,"CrewCheck full room PASS")
                start("extra",endpoint,"-DAFullRoom")
                wait_for("extra","CrewCheck no vacancy PASS")
                (Path(home)/"guest/leave-room").touch()
                wait_for("guest","CrewCheck returned to menu PASS")
                for role in ("host","third","fourth"):
                    wait_for(role,"CrewCheck departure loot PASS")
                return
            for name in ("host","guest"):
                wait_for(name,"CrewCheck handshake PASS")
            def both(*checks):
                for check in checks:
                    for name in ("host","guest"):wait_for(name,"CrewCheck "+check+" PASS")
            if opt.soil:
                both("burrow loss","field restart")
                return
            if opt.undertow:
                both("span loss","span restart")
                return
            if opt.swipe:
                both("committed sweep","crossing hit")
                return
            if opt.crosswalk:
                both("car impact","survivor ticket")
                return
            if opt.backwash:
                both("one washed away","culvert restart")
                return
            if not (opt.city or opt.drain or opt.tide or opt.ward):
                if not (opt.field or opt.town or opt.stage or opt.hotel):
                    if not opt.road:hall_checks(wait_for)
                    if opt.rejoin:both("cabin rejoin")
                    both("passenger switches","service bay","shared road","street arrival",
                         "shared hinges","street tuning","shared tape","shared suburb")
                if not (opt.town or opt.stage or opt.hotel):
                    both("field escape","shared vane","shared granary","shared projector")
                if not (opt.stage or opt.hotel):
                    both("shared cottage","tripod shutter","town sight","bell diversion","shared curtain")
                if not opt.hotel:
                    both("playbill","spotlight","truck clearance","stage descent")
                both("luggage","scout lure","lift reversal","shared cab" if opt.boiler else "split cabs",
                     "nest search","steam loss" if opt.boiler else "valve handoff","hotel stairs")
            if not (opt.city or opt.drain):
                if not opt.ward:
                    both("bridge stop","anchor fall","shared water","flood gate")
                both("ward clearance","shared film","cart obstruction","ward line","ambulance bay")
            if not opt.drain:
                both("shared ticket","all aboard","riding together","emergency release" if opt.latebell else "shared stop",
                     "pressure release","open shaft")
            both("shared float","rat diversion","water switch","paired glare","steam return","service ladder")
        finally:
            for child,_ in running.values():
                if child.poll() is None:child.terminate()
            for child,_ in running.values():
                try:child.wait(timeout=12)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()

def hall_checks(wait_for):
    wait_for("guest","CrewCheck client kit PASS")
    wait_for("host","CrewCheck replicated movement PASS")
    wait_for("host","CrewCheck crouch PASS")
    for name in ("host","guest"):
        wait_for(name,"CrewCheck shared hall PASS")
        wait_for(name,"CrewCheck server travel PASS")
    wait_for("guest","CrewCheck spectate PASS")
    wait_for("host","CrewCheck recovered loot PASS")
    for name in ("host","guest"):
        wait_for(name,"CrewCheck team restore PASS")
        wait_for(name,"CrewCheck shared bay PASS")
    for name in ("host","guest"):wait_for(name,"CrewCheck shared park PASS")
    wait_for("host","CrewCheck partner flash PASS")
    for name in ("host","guest"):wait_for(name,"CrewCheck shared power PASS")

if __name__=="__main__":main()

"""Generate actual monochrome review sheets and luma histograms from UE captures."""
from pathlib import Path
import argparse
import json
import os
import re
import subprocess
import struct
from collections import Counter

project=Path(__file__).resolve().parents[1]
saved=project/"Saved"
parser=argparse.ArgumentParser()
parser.add_argument("--labels",nargs="+",default=["Hall","Wire","Warehouse","Keeper","Torch","Bath","Cave","Night"])
parser.add_argument("--baseline",type=Path,default=saved/"LookBefore")
parser.add_argument("--out",type=Path,default=saved/"Review")
options=parser.parse_args()
out=options.out
out.mkdir(parents=True,exist_ok=True)
ffmpeg=os.environ.get("FFMPEG","ffmpeg")
def ff(*args):
    return subprocess.run([ffmpeg,"-loglevel","error","-y",*map(str,args)],check=True,stdout=subprocess.PIPE).stdout

def histogram(path,mono):
    # FFmpeg performs the colour conversion. Measure the resulting full-range
    # luminance rather than the limited-range Y plane of a video codec.
    ff("-i",path,"-vf","format=gray","-frames:v","1",mono)
    raw=ff("-i",mono,"-f","rawvideo","-pix_fmt","gray","-")
    hist=Counter(raw)
    def pct(lo,hi):
        return round(100*sum(hist[x] for x in range(lo,hi+1))/len(raw),2)
    def percentile(q):
        target=len(raw)*q
        for x in range(256):
            target-=hist[x]
            if target<=0:return x
    with mono.open("rb") as handle:
        w,h=struct.unpack(">II",handle.read(24)[16:24])
    dx,dy=max(1,w*15//100),max(1,h*15//100)
    def corner(x,y):
        patch=b"".join(raw[row*w+x:row*w+x+dx] for row in range(y,y+dy))
        return round(sum(patch)/len(patch),1)
    return dict(dark0to5=pct(0,5),clip250to255=pct(250,255),p10=percentile(.1),median=percentile(.5),p90=percentile(.9),
                corners=[corner(x,y) for y in (0,h-dy) for x in (0,w-dx)])

def sheet(rows,target):
    # Match the two sources without cropping, gamma changes or retouching.
    inputs=[]
    graph=[]
    for i,(a,b) in enumerate(rows):
        inputs.extend(["-i",a,"-i",b])
        graph.extend([f"[{2*i}:v]scale=768:432:flags=lanczos,format=rgb24[a{i}]",
                      f"[{2*i+1}:v]scale=768:432:flags=lanczos,format=rgb24[b{i}]",
                      f"[a{i}][b{i}]hstack=inputs=2[p{i}]"])
    graph.append("".join(f"[p{i}]" for i in range(len(rows)))+f"vstack=inputs={len(rows)}")
    ff(*inputs,"-filter_complex",";".join(graph),"-frames:v","1",target)


report={}
shots={}
for label in options.labels:
    shot=max((saved/"Screenshots").glob("*/"+label+".png"),key=lambda p:p.stat().st_mtime)
    log=(saved/"Logs"/("Still-"+label+".log")).read_text(encoding="utf8",errors="replace")
    size=re.search(r'Tracing Screenshot "'+re.escape(label)+r'" taken with size: (\d+) x (\d+)',log)
    with shot.open("rb") as handle:
        dimensions=struct.unpack(">II",handle.read(24)[16:24])
    if not size or tuple(map(int,size.groups()))!=dimensions:
        raise RuntimeError("Unverified screenshot: "+label)
    if re.search("Failed to compile Material|LogShaderCompilers: Error|LogMaterial: Error",log,re.I):
        raise RuntimeError("Review the failed shaders in Still-"+label+".log")
    shots[label]=shot
    info={"now":histogram(shot,out/(label+"-mono.png")),"size":dimensions}
    if info["now"]["dark0to5"]>98 or info["now"]["clip250to255"]>80:
        raise RuntimeError("Empty or overexposed frame: "+label)
    old=options.baseline/(label+".png")
    if old.is_file():
        info["before"]=histogram(old,out/(label+"-before-mono.png"))
        ff("-i",old,"-i",shot,"-filter_complex",
           "[0:v]scale=960:540[left];[1:v]scale=960:540[right];[left][right]hstack=inputs=2",
           "-frames:v","1",out/(label+"-pair.png"))
    gpu=re.findall(r"Total Allocated .*?Peak ([0-9.]+) MB",log)
    if gpu:info["vulkanAllocatorPeakMB"]=max(map(float,gpu))
    metrics=re.search(r"FilmMeasure "+re.escape(label)+r" (.+)",log)
    if metrics: info["sample"]=metrics[1]
    report[label]=info
    print(label,json.dumps(info,ensure_ascii=False))
five=("Hall","Bath","Warehouse","Cave","Night")
if all(label in shots for label in five):
    sheet([(shots[name],out/(name+"-mono.png")) for name in five],out/"five-looks.png")
    if all("before" in report[name] for name in five):
        sheet([(options.baseline/(name+".png"),shots[name]) for name in five],out/"five-changes.png")
if all("before" in report.get(name,{}) for name in ("Wire","Keeper","Torch")):
    sheet([(options.baseline/(name+".png"),shots[name]) for name in ("Wire","Keeper","Torch")],out/"subjects.png")
(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")

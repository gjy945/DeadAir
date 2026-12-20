"""Regenerate original dialogue with Kokoro v1.0, offline. See CREDITS.md for model and voice links.

python3.11 -m venv .work/studio-voice/toolpy
.work/studio-voice/toolpy/bin/pip install 'misaki[zh]' onnxruntime scipy soundfile
.work/studio-voice/toolpy/bin/python scripts/radio.py .work/studio-voice public/audio
"""
import re
import argparse
import json
import subprocess
from pathlib import Path

from misaki import zh
import numpy as np
import onnxruntime as ort
from scipy import signal
import soundfile as sf

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument("models", type=Path)
parser.add_argument("destination", type=Path)
args=parser.parse_args()
args.destination.mkdir(parents=True,exist_ok=True)
modeldir=args.models
vocab=json.loads((modeldir/"tokenizer.json").read_text())["model"]["vocab"]
cfg=ort.SessionOptions()
cfg.intra_op_num_threads=3
cfg.inter_op_num_threads=1
inference=ort.InferenceSession(str(modeldir/"model.onnx"),sess_options=cfg,providers=["CPUExecutionProvider"])
g2p=zh.ZHG2P()
rate=24000
text=json.loads(subprocess.check_output([
    "node","--input-type=module","-e",
    "import {levels} from './public/levels.js';console.log(JSON.stringify(levels.map(l=>l.note.split('　／　')[1])))"
],cwd=root))
calls=json.loads(subprocess.check_output([
    "node","--input-type=module","-e",
    "import {calls} from './public/dialogue.js';console.log(JSON.stringify(calls))"
],cwd=root))
def say(phrase,speaker,speed):
    phones,_=g2p(phrase.replace("“","").replace("”",""))
    assert all(x in vocab for x in phones),repr(phones)
    words=[vocab[x] for x in phones]
    assert 3<len(words)<510
    style=np.fromfile(modeldir/(speaker+".bin"),dtype=np.float32).reshape(-1,256)[len(words)]
    sentence=np.array([[0,*words,0]],dtype=np.int64)
    waveform=inference.run(None,{"input_ids":sentence,"style":style.reshape(1,256),"speed":np.array([speed],dtype=np.float32)})[0][0]
    active=np.where(np.abs(waveform)>.005)[0]
    return waveform[max(0,active[0]-1500):min(len(waveform),active[-1]+2780)]
def filt(x,lo,hi):
    return signal.sosfilt(signal.butter(3,[lo,hi],fs=rate,btype="bandpass",output="sos"),x)
# 每组保留相连的短句。字段为短句数、语速、重音、尾停顿毫秒、表演和换气。
# 电话与磁带上的换气片段只取已授权 mikeask 的 Breathing Tired 中无声带振动的部分。
takes = [
    ("zf_xiaobei", [(2, 1.04, .95, 198), (2, 1.00, .89, 0, "fade")]),
    ("zm_yunxi", [(1,1.08,1.13,104,"burst"), (1,.92,.62,635,"hush",0),
                  (1,.98,.73,185,"hush"), (1,1.06,1.02,405,"panic",1), (1,.96,.75,0,"break")]),
    ("zf_xiaoxiao", [(2,1.05,1,216,"panic"), (1,1.10,.91,321,"rush",1),
                     (2,1.12,1.07,468,"break",2), (1,.92,.73,0,"hush")]),
    ("zf_xiaobei", [(1,1.02,.91,173), (1,.91,.52,521,"hush",0),
                    (1,1.04,.66,251,"hush"), (1,1.06,1.14,0,"burst")]),
    ("zm_yunxi", [(1,.98,.86,401,"fade"), (1,1.10,1,207), (2,.97,.86,0,"fade")]),
    ("zf_xiaoxiao", [(1,1.02,.97,105), (1,1.04,.94,312), (1,1.07,.84,546,"break",2),
                     (1,.95,1,0,"panic")]),
]
logs = [
    [(1,1.01,1,302),(2,.95,.89,0,"fade")],
    [(1,1.04,.92,238),(2,1.02,.89,0,"hush")],
    [(1,1.01,1,345),(2,1,.90,0,"break")],
    [(1,1.07,1,206),(1,.97,.89,0,"fade")],
    [(1,1.04,.96,340,"rush",1),(2,.95,.84,0,"break")],
    [(1,.99,.96,604,"fade",2),(1,.91,.77,0,"hush")],
    [(1,1.09,.96,123),(1,1.06,.97,413,"rush",0),(1,.96,.84,0,"break")],
    [(2,1.04,.96,316),(1,1.03,.95,0,"rush")],
    [(1,1.01,.97,376),(2,.92,.77,0,"fade")],
    [(2,.94,.91,377),(1,.96,.88,305),(1,.88,.76,0,"fade")],
]
# 用非等距时间点调节短语内的速度和力度，急促起音、突然收声和迟疑留给不同句子。
curves = {
    "burst": ([1.054, 1.063, 1.025, .988, .953], [1.1, 1.16, 1, .89, .59]),
    "panic": ([1.012, 1.065, 1.026, 1.049, 1.012], [.88, 1.08, .87, 1.15, .74]),
    "break": ([1.022, .997, 1.041, 1.008, .976], [.99, .82, 1.02, .77, .46]),
    "rush": ([1, 1.015, 1.029, 1.043, .984], [.92, .97, 1.07, 1, .81]),
    "hush": ([1, 1.017, 1.008, .988, .966], [.84, 1, .91, .81, .48]),
    "fade": ([1, 1.013, 1, .99, .98], [1, 1, .97, .9, .69]),
}
breath, br = sf.read(root / 'public/audio/field/breath.ogg')
def inhale(which, gap, phone):
    start, stop = [(.155,.488),(1.308,1.60),(2.466,2.774)][which]
    clip = breath[round(start*br):round(stop*br)]
    n = min(int(gap*.83),round(len(clip)*rate/br))
    clip = filt(signal.resample(clip,n), 410, 7400)
    clip *= signal.windows.tukey(n,.44)
    return clip * ((.28 if phone else .17) / max(.01,np.max(np.abs(clip))))

def perform(clip, mode):
    if not mode:
        return clip
    speed, amplitude = curves[mode]
    t = np.linspace(0,1,len(clip))
    knots = [0,.18,.46,.73,1]
    pos = np.cumsum(1 / np.interp(t,knots,speed))
    voice = np.interp(np.arange(round(pos[-1])),pos,clip*np.interp(t,knots,amplitude))
    if mode == 'hush':
        voice = .67*voice + .53*filt(voice,1150,7660)
    return voice

def record(name,phrase,speaker,phone,performance):
    lines=re.findall(r"[^，。！？…]+[，。！？…]*",phrase)
    assert sum(take[0] for take in performance)==len(lines),(name,lines)
    parts=[]
    for count,speed,level,pause,*delivery in performance:
        line=''.join(lines[:count])
        lines=lines[count:]
        # 间隔由剪辑控制，保留句内标点，让一次换气里的连读和声调完整。
        clip=say(line.replace("……","，").replace("、","，"),speaker,speed)
        clip=perform(clip,delivery[0] if delivery else None)
        clip*=signal.windows.tukey(len(clip),min(.1,384/len(clip)))
        clip*=level/max(.025,np.percentile(abs(clip),99.6))
        space=np.zeros(round(pause*rate/1000))
        if len(delivery)>1:
            air=inhale(delivery[1],len(space),phone)
            begin=(len(space)-len(air))*2//3
            space[begin:begin+len(air)]=air
        parts.extend([clip,space])
    dry=np.concatenate(parts)
    voice=filt(dry,172 if phone else 85,5220 if phone else 8550)
    data=np.tanh(.77*voice)
    rms=np.sqrt(np.mean(data**2))
    data*=min(.134/rms,.91/np.max(abs(data)))
    duration=len(data)/rate
    print(name,speaker,round(duration,2),flush=True)
    assert np.isfinite(data).all() and 3<duration<(9.5 if phone else 10)
    sf.write(args.destination/(name+".ogg"),data,rate,format="OGG",subtype="VORBIS")

assert len(calls)==len(takes)==6 and len(text)==len(logs)==10
for i in [1,2,3,5,0,4]:
    record("call"+str(i+1),calls[i],takes[i][0],True,takes[i][1])
for i,c in enumerate(text):
    record("log"+str(i+1),c,"zf_xiaoxiao" if i==9 else "zm_yunxi",False,logs[i])

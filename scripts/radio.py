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
# 断句处的停顿、相对语速和音量由每句台词单独指定。对白之外不加入合成音效。
takes = [
    ("zf_xiaobei", [(1.08, .97, 190), (1.1, 1, 135), (1.06, .94, 60), (.9, .88, 0)]),
    ("zm_yunxi", [(1.19, 1, 20), (1.08, 1.08, 250), (.87, .68, 440), (1.03, .78, 160), (.9, .68, 0)]),
    ("zf_xiaoxiao", [(.98, 1, 255), (1, .86, 105), (1.12, 1.09, 0)]),
    ("zf_xiaobei", [(1.05, .92, 55), (1.03, .96, 196), (.99, .88, 110), (.84, .73, 0)]),
    ("zm_yunxi", [(.95, .93, 286), (1.1, 1, 112), (.92, .83, 0)]),
    ("zf_xiaoxiao", [(1.12, 1.07, 135), (1.04, .94, 272), (.9, .72, 185), (.93, 1, 0)]),
]
# 磁带前九段是哥哥的自述，末段换妹妹。保留句中标点，让声调自然连贯。
log_takes = [
    [(1,1,312),(.96,.91,144),(.87,.82,0)],
    [(1.12,.94,162),(1.06,1,142),(.94,.85,0)],
    [(.97,.93,240),(1.09,1,184),(.88,.81,0)],
    [(1.02,1,310),(.96,.87,0)],
    [(1.06,.94,300),(.87,.82,170),(1.01,.96,0)],
    [(.96,.97,463),(.84,.77,0)],
    [(1.07,.95,152),(1.12,1,211),(.91,.8,0)],
    [(1.04,.98,118),(.92,.84,264),(1.02,.91,0)],
    [(.98,.96,292),(.96,.88,157),(.84,.74,0)],
    [(.85,.82,330),(.97,.94,228),(1.04,1,254),(.84,.78,0)],
]
def record(name,phrase,speaker,phone,performance):
    lines=re.findall(r"[^，。！？…]+[，。！？…]*",phrase)
    assert len(lines)==len(performance),(name,lines)
    parts=[]
    for line,(speed,level,pause) in zip(lines,performance):
        clip=say(line.replace("……","，"),speaker,speed)
        n=min(200,len(clip)//4)
        clip[:n]*=np.linspace(0,1,n)
        clip[-n:]*=np.linspace(1,0,n)
        clip*=level/max(.025,np.percentile(abs(clip),99.6))
        parts.extend([clip,np.zeros(round(pause*rate/1000))])
    dry=np.concatenate(parts)
    # 电话收窄频带，磁带保留气声。只有声线经处理，不生成电流、噪声或敲击。
    voice=filt(dry,195 if phone else 92,4530 if phone else 8080)
    data=np.tanh(.94*voice)
    rms=np.sqrt(np.mean(data**2))
    data*=min(.137/rms,.92/np.max(abs(data)))
    assert np.isfinite(data).all() and rate<len(data)<rate*(7.3 if phone else 12)
    sf.write(args.destination/(name+".ogg"),data,rate,format="OGG",subtype="VORBIS")
    print(name,speaker,round(len(data)/rate,2),flush=True)
for i,(c,cast) in enumerate(zip(calls,takes)):
    record("call"+str(i+1),c,cast[0],True,cast[1])
for i,c in enumerate(text):
    record("log"+str(i+1),c,"zf_xiaoxiao" if i==9 else "zm_yunxi",False,log_takes[i])

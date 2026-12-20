"""Regenerate original dialogue with Kokoro v1.0, offline. See CREDITS.md for model and voice links.

python3.11 -m venv .work/studio-voice/toolpy
.work/studio-voice/toolpy/bin/pip install 'misaki[zh]' onnxruntime scipy soundfile
.work/studio-voice/toolpy/bin/python scripts/radio.py .work/studio-voice public/audio
"""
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
def record(name,phrase,speaker,phone,speed):
    random=np.random.default_rng(9127+sum(map(ord,name)))
    voice=say(phrase,speaker,speed)
    t=np.arange(len(voice))/rate
    # Walkman wow, head flutter and very slight mains pickup. Keep the spoken consonants above the noise.
    drift=.00041*np.sin(2*np.pi*t*1.54)+.000048*np.sin(2*np.pi*t*14.6)+.00023*np.sin(2*np.pi*t*.69)
    dry=np.interp(t+drift,t,voice)
    dry=dry/(.0001+np.percentile(abs(dry),99.77))
    dry=np.tanh(dry*1.31)
    band=filt(dry,258 if phone else 134,3660 if phone else 5640)
    air=filt(dry,1770,3290)
    tone=band+.176*air
    n=int(.187*rate)
    data=np.pad(tone,(n,int(rate*.61)))
    # An early reflection in the receiver, a dim second head, and crosstalk on the unanswered extension.
    for delay,amt in [(.017,.069),(.089,.083),(.211,.037)]:
        sample=int(rate*delay)
        data[sample:sample+len(tone)]+=tone*amt
    stopwatch=np.arange(len(data))/rate
    hiss=filt(random.normal(0,1,len(data)),547,6800)
    data+=hiss*(.0071 if phone else .0098)
    data+=.0042*np.sin(stopwatch*2*np.pi*99.8)+.002*np.sin(stopwatch*2*np.pi*50.05)
    for sec in [.013,stopwatch[-1]-.234]:
        tau=np.maximum(0,stopwatch-sec)
        data+=.116*np.exp(-104*tau)*np.sin(2*np.pi*(1821-3150*tau)*tau)
    # Bring the separate telephone recordings to a similar perceived level before the game mixer.
    rms=np.mean(data**2)**.5
    data=.91*np.tanh((data/rms)*.1475)
    data=data*min(.118/np.mean(data**2)**.5,.871/np.max(abs(data)))
    data[:204]*=np.linspace(0,1,204)
    data[-2877:]*=np.linspace(1,0,2877)
    assert np.isfinite(data).all() and len(data)>rate
    target=args.destination/(name+".ogg")
    sf.write(target,data,rate,format="OGG",subtype="VORBIS")
    print(name,speaker,f"{len(data)/rate:.2f}s",f"rms {20*np.log10(np.mean(data**2)**.5):.1f}dB",flush=True)
for i,c in enumerate(calls):
    cast=["zm_yunxi","zf_xiaobei","zf_xiaoxiao","zf_xiaobei","zm_yunxi","zf_xiaoxiao"]
    record("call"+str(i+1),c,cast[i],True,[.929,.859,.878,.879,.92,.856][i])
for i,c in enumerate(text):
    record("log"+str(i+1),c,"zf_xiaoxiao" if i==9 else "zm_yunxi",False,.916 if i!=9 else .882)

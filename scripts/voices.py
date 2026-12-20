"""离线制作失真电话录音。运行时无需语音库或网络。"""
from ctypes import (
    CDLL, CFUNCTYPE, POINTER, Structure, byref, c_char_p, c_int, c_int64,
    c_short, c_float, c_void_p
)
from array import array
import math
import random
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
voice = CDLL("libespeak-ng.so.1")
snd = CDLL("libsndfile.so.1")

class Audio(Structure):
    _fields_ = [("frames",c_int64),("samplerate",c_int),("channels",c_int),
                ("format",c_int),("sections",c_int),("seekable",c_int)]

snd.sf_open.restype=c_void_p
snd.sf_open.argtypes=[c_char_p,c_int,POINTER(Audio)]
snd.sf_write_float.argtypes=[c_void_p,POINTER(c_float),c_int64]
snd.sf_close.argtypes=[c_void_p]
rate=voice.espeak_Initialize(2, 0, None, 0)
if rate<8000:
    raise RuntimeError("缺少 eSpeak NG 语音数据")
buffer=array("h")

@CFUNCTYPE(c_int,POINTER(c_short),c_int,c_void_p)
def capture(data,n,events):
    if data and n:
        buffer.extend(data[:n])
    return 0

voice.espeak_SetSynthCallback(capture)
texts=json.loads(subprocess.check_output([
    "node","--input-type=module","-e",
    "import {levels} from './public/levels.js';console.log(JSON.stringify(levels.map(l=>l.note.split('　／　')[1])))"
],cwd=ROOT))
calls=json.loads(subprocess.check_output([
    "node","--input-type=module","-e",
    "import {calls} from './public/dialogue.js';console.log(JSON.stringify(calls))"
],cwd=ROOT))
def record(name,text,female):
    buffer.clear()
    assert voice.espeak_SetVoiceByName(b"cmn+f3" if female else b"cmn+m3")==0
    voice.espeak_SetParameter(1,151 if female else 147,0)
    voice.espeak_SetParameter(3,39 if female else 31,0)
    msg=text.encode()
    assert voice.espeak_Synth(msg,len(msg)+1,0,1,0,1,None,None)==0
    assert len(buffer)>rate
    # 话带限频、轻度饱和、线路串音、底噪和磁带走速波动。
    rng=random.Random(name)
    data=array('f',[0.0])*int(rate*.14)
    lp=dc=0.
    for i,sample in enumerate(buffer):
        x=sample/21000
        lp+=.58*(x-lp)
        dc+=.088*(lp-dc)
        delayed=data[-int(rate*.147)] if len(data)>int(rate*.147) else 0
        v=math.tanh(2.7*(lp-dc))*.64+.12*delayed+rng.uniform(-.008,.008)
        data.append(v)
    samples=(c_float*len(data))(*data)
    info=Audio(0,rate,1,0x200060,0,0)
    out=ROOT/'public'/'audio'/(name+'.ogg')
    file=snd.sf_open(str(out).encode(),0x20,byref(info))
    if not file:raise IOError(out)
    assert snd.sf_write_float(file,samples,len(data))==len(data)
    snd.sf_close(file)
    print(name,round(len(data)/rate,1),'s')
for n,t in enumerate(texts):record('log'+str(n+1),t,n==9)
for n,t in enumerate(calls):record('call'+str(n+1),t, n in (1,2,3,5))
voice.espeak_Terminate()

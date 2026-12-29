"""Single contacts taken from a CC0 field recording. Preserve the source OGGs."""
from pathlib import Path
import hashlib
import json
import os
import subprocess

def import_steps(scans: Path, out: Path, sounds: dict):
    folder=scans/"Footfalls"
    sources=json.loads((folder/"sources.json").read_text())
    for name,record in sources.items():
        source=folder/name
        digest=hashlib.sha256(source.read_bytes()).hexdigest()
        assert record["license"]=="CC0-1.0" and digest==record["sha256"]
        label="SandStep"+source.stem.split(".")[-1]
        target=out/(label+".wav")
        subprocess.run([os.getenv("FFMPEG","ffmpeg"),"-loglevel","error","-y","-i",str(source),
                        "-ac","1","-af","atrim=end=0.24,afade=t=out:st=0.205:d=0.035",
                        "-c:a","pcm_s16le",str(target)],check=True)
        sounds[label]=dict(file=target.name,original=digest,source=name,library="Footfalls")

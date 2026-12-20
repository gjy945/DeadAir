#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
mkdir -p .work
version=$(node -p 'require("./package.json").version')
export version
(cd dist && sha256sum -c SHA256SUMS.txt)
base=$PWD
check=$(mktemp -d)
pid=0
finish(){ if (( pid > 0 )); then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi; rm -rf -- "$check"; }
trap finish EXIT
tar xzf dist/DeadAir-$version-Linux-x64.tar.gz -C "$check"
python3 - "$check" <<'PY'
from zipfile import ZipFile
from hashlib import sha256
from pathlib import Path
import os,sys
version=os.environ["version"]
base=Path(sys.argv[1])
zipfile=Path(f"dist/DeadAir-{version}-Windows-x64.zip")
with ZipFile(zipfile) as z:
    assert z.testzip() is None
    z.extractall(base)
w=base/zipfile.stem
l=base/f"DeadAir-{version}-Linux-x64"
assert (w/'启动游戏.cmd').read_bytes() == (w/'Start.cmd').read_bytes() == Path('启动游戏.cmd').read_bytes()
assert (w/'打包游戏.cmd').read_bytes() == Path('打包游戏.cmd').read_bytes()
assert (l/'启动游戏.sh').read_bytes() == Path('启动游戏.sh').read_bytes()
for bundle,cache,binary in ((l,"linux","node"),(w,"windows","node.exe")):
    assert sha256((bundle/'runtime'/binary).read_bytes()).hexdigest()=={'linux':'243fd8938011479f41b3de101842150fa990f33fbbb3f7aabd330857f2d79e1d','windows':'923a41f268ab49ede2e3363fbdd9e790609e385c6f3ca880b4ee9a56a8133e5a'}[cache]
    assert (bundle/'runtime'/'LICENSE').stat().st_size>130000
    for s in ['public', 'src', 'scripts', 'desktop', 'docs', 'tests', 'node_modules/ws']:
        for f in Path(s).rglob('*'):
            if f.is_file(): assert f.read_bytes()==(bundle/f).read_bytes(), str(f)
    for f in ['server.mjs','launch.mjs','README.md','CREDITS.md','package.json','package-lock.json']:
        assert (bundle/f).read_bytes()==Path(f).read_bytes(),f
    print(bundle.name, len([p for p in bundle.rglob('*') if p.is_file()]), 'files checked')
PY
file "$check"/DeadAir-$version-Windows-x64/runtime/node.exe
cd "$check/DeadAir-$version-Linux-x64"
./runtime/node --version
./runtime/node --test tests/*.test.mjs > "$base/.work/packed-test.log" 2>&1
tail -10 "$base/.work/packed-test.log"
checkport=$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')
export checkport
NO_BROWSER=1 HOST=127.0.0.1 PORT="$checkport" ./启动游戏.sh > "$base/.work/packed-server.log" 2>&1 &
pid=$!
for attempt in $(seq 1 60); do
  if curl --noproxy '*' -sf http://127.0.0.1:$checkport/ > "$check/index.html"; then break; fi
  sleep .1
done
cmp "$check/index.html" public/index.html
curl --noproxy '*' -fsS http://127.0.0.1:$checkport/tex/porcelain.png | cmp - public/tex/porcelain.png
curl --noproxy '*' -fsS http://127.0.0.1:$checkport/audio/the-hive.mp3 | cmp - public/audio/the-hive.mp3
./runtime/node --input-type=module <<'NODE'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const local='127.0.0.1:'+process.env.checkport
const spec=[[local,local]]
for (const [a,b] of spec) {
 const opened=[]
 const connect=(addr,obj,ready)=>new Promise((resolve,reject)=>{
   const s=new WebSocket('ws://'+addr+'/link',{origin:'http://'+addr})
   opened.push(s)
   const tm=setTimeout(()=>reject(new Error('ws negotiation timeout')),3000)
   s.on('error',reject)
   s.on('open',()=>s.send(JSON.stringify(obj)))
   s.on('message',d=>{const snap=JSON.parse(d); if(ready(snap)){clearTimeout(tm);resolve([s,snap])}})
 })
 const [host,state]=await connect(a,{type:'create',name:'主机'},m=>m.phase==='lobby')
 const [join,room]=await connect(b,{type:'join',name:'队友',code:state.code},m=>m.players?.length===2)
 assert.equal(room.code,state.code)
 const check=new Promise((resolve,reject)=>{
   const tm=setTimeout(()=>reject(new Error('start timeout')),3000)
   join.on('message',m=>{const msg=JSON.parse(m);if(msg.phase==='play'){clearTimeout(tm);resolve(msg)}})
 })
 host.send(JSON.stringify({type:'start'}))
 const start=await check
 assert.equal(start.players.length,2)
 assert.equal(start.level,0)
 for(const s of opened)s.close()
 console.log(a,'→',b,'联机组队开局通过')
 await wait(100)
}
NODE
./runtime/node tests/offline.mjs "http://127.0.0.1:$checkport/"
if [[ "${PACKED_BROWSER:-0}" == 1 ]];then
  ./runtime/node "$base/tests/bundle.mjs" "http://127.0.0.1:$checkport/" "$base/.work/bundle.png"
fi
echo "Rechecking duplicate launch"
NO_BROWSER=1 HOST=127.0.0.1 PORT="$checkport" ./启动游戏.sh
cat "$base/.work/packed-server.log"

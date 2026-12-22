import { callsigns } from '../public/cries.js'
import { score, trackName } from '../public/score.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const base = new URL('../public/', import.meta.url)
const file = (name) => readFileSync(new URL(name, base))
const list = (name) => readdirSync(new URL(name, base))
const credits = file('../CREDITS.md').toString()
const hash = (data) => createHash('sha256').update(data).digest('hex')
test('56 个本地 GLB 均有实际网格、嵌入材质和出处，不会请求站外缓冲区', () => {
  const names = list('models').filter((n) => n.endsWith('.glb'))
  assert.equal(names.length, 56)
  const hashes = new Set()
  for (const name of names) {
    assert.ok(credits.includes('https://polyhaven.com/a/' + name.slice(0, -4) + ')'), name)
    const b = file('models/' + name)
    assert.equal(b.readUInt32LE(0), 0x46546c67)
    assert.equal(b.readUInt32LE(4), 2)
    assert.equal(b.readUInt32LE(8), b.length)
    assert.equal(b.readUInt32LE(16), 0x4e4f534a)
    const jsonEnd = 20 + b.readUInt32LE(12)
    const gltf = JSON.parse(b.subarray(20, jsonEnd).toString())
    assert.equal(b.readUInt32LE(jsonEnd + 4), 0x004e4942)
    assert.ok(gltf.buffers.length === 1 && !gltf.buffers[0].uri)
    assert.ok(gltf.meshes.some((m) => m.primitives.length > 0))
    assert.ok(
      gltf.images.length > 0 && gltf.images.every((v) => v.uri == null && Number.isInteger(v.bufferView)),
      name,
    )
    for (const view of gltf.bufferViews)
      assert.ok((view.byteOffset || 0) + view.byteLength <= gltf.buffers[0].byteLength)
    hashes.add(hash(b))
  }
  assert.equal(hashes.size, names.length)
})
test('28 套 PBR 文件齐全，80 张现场照片无占位图或重复底片，封面和瓷面可用', () => {
  const mats = list('tex').filter((a) => a.endsWith('.jpg') && !/-arm\.jpg|-n\.jpg/.test(a))
  assert.equal(mats.length, 28)
  for (const name of mats) {
    const id = name.slice(0, -4)
    assert.ok(credits.includes('https://polyhaven.com/a/' + id + ')'), name)
    for (const suffix of ['', '-arm', '-n']) {
      const image = file('tex/' + id + suffix + '.jpg')
      assert.equal(image.readUInt16BE(0), 0xffd8)
      assert.ok(image.length > 4500)
    }
  }
  assert.equal(
    hash(file('autumn-park.jpg')),
    '57fab029aa63df91853cac91381fbf300f26c1ceddebf82f194a9af1340b4de3',
  )
  assert.ok(credits.includes('https://polyhaven.com/a/autumn_park)'))
  const frames = new Set()
  for (let level = 0; level < 10; level++)
    for (let z = 0; z < 8; z++) {
      const image = file('prints/' + level + '-' + z + '.jpg')
      assert.equal(image.readUInt16BE(0), 0xffd8)
      assert.ok(image.length > 2500)
      frames.add(hash(image))
    }
  assert.equal(frames.size, 80)
  for (const name of ['tex/porcelain.png', 'exchange.png']) assert.equal(file(name).readUInt32BE(0), 0x89504e47)
})
test('音乐、电话、值班录音和交互音效均已离线打包', () => {
  assert.equal(score.length, 29)
  const songs = score.map((_, i) => file('audio/' + trackName(i) + '.mp3'))
  const sources = { ...JSON.parse(file('audio/sources.txt')), ...JSON.parse(file('audio/bonus-sources.txt')) }
  for (const [i, [, title]] of score.entries()) {
    const track = sources[trackName(i)]
    assert.equal(track.title, title)
    assert.ok(track.seconds >= 30 && track.offset === 0)
    assert.equal(hash(songs[i]), track.renderedSha256)
  }
  assert.equal(new Set(songs.map(hash)).size, 29)
  const files = list('audio').filter((f) => f.endsWith('.ogg'))
  assert.equal(files.length, 36)
  for (const f of files) assert.equal(file('audio/' + f).toString('latin1', 0, 4), 'OggS')
  const spoken = files.filter((s) => /^(log|call)/.test(s))
  assert.equal(spoken.length, 16)
  assert.equal(new Set(spoken.map((f) => hash(file('audio/' + f)))).size, 16)
  for (const name of ['long-note-two', 'the-hive']) assert.ok(file('audio/' + name + '.mp3').length > 8000000)
})
test('极高画质的 37 套原生 2K 材质都有颜色、法线、ARM 和高度图', () => {
  const names = list('tex/hd').filter((n) => n.endsWith('.jpg'))
  assert.equal(names.length, 148)
  const keys = names.filter((n) => !/-arm\.jpg|-n\.jpg|-height\.jpg/.test(n))
  assert.equal(keys.length, 37)
  for (const key of keys) {
    const name = key.slice(0, -4)
    assert.ok(credits.includes('https://polyhaven.com/a/' + name + ')'))
    for (const suffix of ['', '-n', '-arm', '-height']) {
      const jpg = file('tex/hd/' + name + suffix + '.jpg')
      assert.equal(jpg.readUInt16BE(0), 0xffd8)
      let cursor = 2
      while (cursor < jpg.length - 9) {
        const flag = jpg.readUInt16BE(cursor)
        if (flag === 0xffc0 || flag === 0xffc2) break
        assert.ok(flag >= 0xff00)
        cursor += 2 + jpg.readUInt16BE(cursor + 2)
      }
      assert.equal(jpg.readUInt16BE(cursor + 7), 2048, name + suffix)
      assert.ok(jpg.readUInt16BE(cursor + 5) >= 2048)
    }
  }
})

test('授权采样与曲目逐文件核验，十二种发现声各不相同', () => {
  const sources = { ...JSON.parse(file('audio/sources.txt')), ...JSON.parse(file('audio/bonus-sources.txt')) }
  assert.equal(Object.keys(sources).length, 96)
  const field = list('audio/field')
  assert.equal(field.length, 50)
  assert.deepEqual(
    field.sort(),
    Object.values(sources)
      .map((x) => x.file)
      .filter((x) => x.startsWith('field/'))
      .map((x) => x.slice(6))
      .sort(),
  )
  for (const s of Object.values(sources)) {
    if (s.file === 'level-69.mp3' || s.file === 'level-10.mp3' || s.file === 'level-94.mp3' || s.file === 'level-11.mp3' || s.file === 'level-36.mp3' || s.file === 'level-46.mp3' || s.file === 'level-93.mp3' || s.file === 'level-63.mp3' || s.file === 'level-188.mp3' || s.file === 'level-48.mp3' || s.file === 'level-97.mp3' || s.file === 'level-27.mp3' || s.file === 'level-23.mp3' || s.file === 'level-8.mp3' || s.file === 'level-7.mp3') {
      assert.equal(s.page, 'https://incompetech.com/music/royalty-free/licenses/')
      assert.equal(s.author, 'Kevin MacLeod')
      assert.equal(s.license, 'CC BY 4.0')
      assert.ok(credits.includes(s.download))
      assert.equal(hash(file('audio/' + s.file)), s.sha256)
      assert.equal(s.sha256, s.renderedSha256)
      continue
    }
    assert.match(s.page, /^https:\/\/opengameart\.org\/content\//)
    assert.ok(s.author && ['CC-BY 3.0', 'CC0'].includes(s.license))
    assert.match(s.sha256, /^[a-f0-9]{64}$/)
    assert.equal(hash(file('audio/' + s.file)), s.renderedSha256, s.file)
  }
  assert.equal(new Set(callsigns.map((_, i) => sources['cry' + i].renderedSha256)).size, 12)
  for (const name of ['audio', 'soundscape', 'cries', 'afterimage', 'bench-view', 'footing'])
    assert.doesNotMatch(file(name + '.js').toString(), /createOscillator|createPeriodicWave/)
})
test('两套压花墙纸、吸音板、地毯和五金的全部 26 张原始 JPEG 符合来源校验值', () => {
  const sources = JSON.parse(file('tex/trim/sources.json'))
  const all = new Set()
  for (const key of [
    'Plastic018B',
    'Metal032',
    'Carpet015',
    'Carpet016',
    'OfficeCeiling001',
    'Wallpaper6',
    'Wallpaper10',
  ]) {
    const a = sources[key]
    assert.ok(credits.includes(a.source))
    assert.equal(a.license, 'CC0-1.0')
    const resolution = key === 'OfficeCeiling001' ? '4K' : '2K'
    const channels = key.startsWith('Wallpaper')
      ? ['diffuse', 'specular', 'normal', 'displacement']
      : ['Color', 'Roughness', 'NormalGL', ...(/^(Carpet|Office)/.test(key) ? ['Displacement'] : [])]
    for (const channel of channels) {
      const name = key + '_' + resolution + '-JPG_' + channel + '.jpg'
      const image = file('tex/trim/' + name)
      assert.equal(image.readUInt16BE(0), 0xffd8)
      assert.equal(hash(image), a.files[name])
      all.add(name)
    }
  }
  assert.equal(all.size, 26)
  assert.deepEqual(all, new Set(list('tex/trim').filter((n) => n.endsWith('.jpg'))))
})

test('郊区的 24 款模型、树木远景、两幅实拍天空与地表贴图一致', () => {
  const entries = Object.values(JSON.parse(file('tex/hd/suburb.json')))
  assert.equal(entries.length, 31)
  const names = new Set()
  for (const entry of entries) {
    assert.equal(entry.license, 'CC0-1.0')
    assert.ok(credits.includes(entry.source) && entry.authors.length)
    for (const [path, digest] of Object.entries(entry.files)) {
      assert.equal(hash(file(path)), digest, path)
      names.add(path)
    }
  }
  assert.equal(names.size, 47)
  for (const name of ['moon', 'clouds'])
    assert.match(
      file('tex/hd/' + name + '.hdr')
        .subarray(0, 500)
        .toString('ascii'),
      /-Y 1024 \+X 2048/,
    )
})
test('Level 54、37 的六套扫描和海窗 HDR 与授权下载一致', () => {
  const scans = ['spiral', 'natatorium'].flatMap((name) => JSON.parse(file('tex/hd/' + name + '.json')))
  assert.equal(scans.length, 6)
  for (const scan of scans) {
    assert.ok(credits.includes(scan.source))
    assert.equal(Object.keys(scan.maps).length, 4)
    for (const [name, map] of Object.entries(scan.maps)) {
      assert.ok(map.url.startsWith('https://dl.polyhaven.org/'))
      assert.equal(hash(file('tex/hd/' + name)), map.sha256)
    }
  }
  assert.equal(
    createHash('md5').update(file('tex/hd/secluded_beach.hdr')).digest('hex'),
    '3ecac05563374d2939e9585e678de834',
  )
})
test('慢起的录音只在设置页提前试听，进关仍从头播放', async () => {
  const { Sound } = await import('../public/audio.js')
  const bus = new Sound({})
  bus.ctx = {}
  bus.music = { src: '', currentTime: 0, play: async () => {} }
  for (const [i, [level]] of score.entries()) {
    bus.track(i, true)
    const start = level === 69 ? 10 : level === 10 ? 12 : level === 48 ? 104 : level === 97 ? 53 : level === 8 ? 8 : 0
    assert.equal(bus.music.currentTime, start)
    bus.track(i)
    assert.equal(bus.music.currentTime, 0)
    assert.equal(bus.music.src, '/audio/level-' + level + '.mp3')
  }
})

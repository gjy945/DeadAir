// 将 Poly Haven 的官方 glTF 2.0 与 1K JPEG 按原字节封装为独立 GLB，游戏运行不访问 CDN。
import { createHash } from 'node:crypto'
import { readFile, writeFile, mkdir, access } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const list = [
  'barrel_03',
  'wheelchair_01',
  'old_gas_mask',
  'vintage_video_camera',
  'vintage_flashlight',
  'chinese_sofa',
  'chinese_armchair',
  'chinese_chandelier',
  'vintage_grandfather_clock_01',
  'vintage_suitcase',
  'metal_office_desk',
  'portable_generator',
  'industrial_storage_cart',
  'cassette_player',
  'security_camera_01',
  'utility_box_01',
  'power_box_01',
  'cardboard_box_01',
  'medical_box',
  'industrial_caged_sconce',
  'old_military_compressor',
  'vintage_radio_transceiver',
  'worn_metal_rack',
  'metal_toolbox',
  'tool_cart',
  'drawer_cabinet',
  'industrial_microscope',
  'wooden_bookshelf_worn',
  'lantern_chandelier_01',
  'vintage_telephone_wall_clock',
  'industrial_wall_sconce',
]
const pending = process.argv.length > 2 ? process.argv.slice(2) : list.slice()
const dir = 'public/models',
  cache = '.work/props'
const run = promisify(execFile)
await Promise.all([mkdir(cache, { recursive: true }), mkdir(dir, { recursive: true })])
const get = async (file, source) => {
  const load = async () => {
    const buf = await readFile(file)
    if (source.size && buf.length !== source.size) throw Error('size')
    if (source.md5 && createHash('md5').update(buf).digest('hex') !== source.md5) throw Error('checksum')
    return buf
  }
  try {
    return await load()
  } catch {
    await run('curl', [
      '-fsSL',
      '--max-time',
      '45',
      '--retry',
      '2',
      '-A',
      'DeadAirGame/2.0 local game assets',
      source.url,
      '-o',
      file,
    ])
    return await load()
  }
}
function uint(...values) {
  const data = Buffer.alloc(4 * values.length)
  for (const [i, value] of values.entries()) data.writeUInt32LE(value, i * 4)
  return data
}
const pad = (b, c = 0) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)])
async function build(name) {
  if (!/^[a-z0-9_]+$/.test(name)) throw Error('bad asset key')
  const path = dir + '/' + name + '.glb'
  try {
    await access(path)
    return
  } catch {}
  const api = JSON.parse(await get(cache + '/' + name + '.json', { url: 'https://api.polyhaven.com/files/' + name }))
  const source = api.gltf['1k'].gltf
  const json = JSON.parse(await get(cache + '/' + name + '.gltf', source))
  let base = 0
  const parts = [],
    offsets = []
  const pack = async (uri) => {
    const ref = source.include[decodeURIComponent(uri)]
    if (!ref || !ref.url.startsWith('https://dl.polyhaven.org/')) throw Error('Missing resource ' + uri)
    const b = await get(cache + '/' + name + '-' + uri.replace(/[^a-zA-Z0-9_.-]/g, '_'), ref)
    const chunk = pad(b)
    const meta = { buffer: 0, byteOffset: base, byteLength: b.length }
    parts.push(chunk)
    base += chunk.length
    return meta
  }
  for (const item of json.buffers) offsets.push(await pack(item.uri))
  for (const v of json.bufferViews) {
    v.byteOffset = (v.byteOffset || 0) + offsets[v.buffer].byteOffset
    v.buffer = 0
  }
  for (const im of json.images || []) {
    if (!im.uri) continue
    im.bufferView = json.bufferViews.length
    json.bufferViews.push(await pack(im.uri))
    im.mimeType = im.uri.endsWith('.png') ? 'image/png' : 'image/jpeg'
    delete im.uri
  }
  json.buffers = [{ byteLength: base }]
  json.asset.extras = { source: 'https://polyhaven.com/a/' + name, license: 'CC0-1.0' }
  const scene = pad(Buffer.from(JSON.stringify(json)), 32),
    bin = Buffer.concat(parts)
  const file = Buffer.concat([
    uint(0x46546c67, 2, 28 + scene.length + bin.length, scene.length, 0x4e4f534a),
    scene,
    uint(bin.length, 0x004e4942),
    bin,
  ])
  await writeFile(path, file)
  console.log('OK', name, file.length, json.meshes.length, json.materials.length)
}
async function fetchSet() {
  while (pending.length) {
    const name = pending.shift()
    try {
      await build(name)
    } catch (e) {
      console.error('FAILED', name, e.message.slice(0, 420))
      process.exitCode = 1
    }
  }
}
await Promise.all(Array.from({ length: 4 }, fetchSet))
